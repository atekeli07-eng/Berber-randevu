-- Müşteri hesapları ve salon davet kodu.
-- SMS kaydı kapalı (auth.sms.enable_signup = false, Twilio yok).
-- Müşteri, telefon + şifre ile girer. Supabase e-postası
-- 05xxxxxxxxx@musteri.berberimrandevu.app biçimindedir ve ekranda gösterilmez.
-- Yetki kararı user_metadata'dan değil customers satırından okunur.

-- ---------------------------------------------------------------------------
-- Davet kodu
-- ---------------------------------------------------------------------------

create function public.generate_referral_code()
returns text
language plpgsql
volatile
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  raw bytea;
  result text := '';
  i integer;
begin
  begin
    raw := extensions.gen_random_bytes(6);
  exception
    when undefined_function or invalid_schema_name then
      raw := public.gen_random_bytes(6);
  end;
  -- 32 karakter 256'yı böler; modulo sapması yoktur.
  for i in 0..5 loop
    result := result || substr(alphabet, 1 + (get_byte(raw, i) % length(alphabet)), 1);
  end loop;
  return result;
end;
$$;

revoke all on function public.generate_referral_code() from public;

alter table public.salons
  add column referral_code text;

do $$
declare
  salon_row record;
  next_code text;
  tries integer;
begin
  for salon_row in select id from public.salons where referral_code is null loop
    tries := 0;
    loop
      tries := tries + 1;
      next_code := public.generate_referral_code();
      exit when not exists (select 1 from public.salons where referral_code = next_code);
      if tries > 20 then
        raise exception 'Davet kodu üretilemedi';
      end if;
    end loop;
    update public.salons set referral_code = next_code where id = salon_row.id;
  end loop;
end;
$$;

alter table public.salons
  alter column referral_code set not null;

alter table public.salons
  add constraint salons_referral_code_check
  check (referral_code ~ '^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$');

alter table public.salons
  add constraint salons_referral_code_key unique (referral_code);

create function public.assign_referral_code()
returns trigger
language plpgsql
as $$
declare
  tries integer := 0;
begin
  if new.referral_code is not null then
    return new;
  end if;
  loop
    tries := tries + 1;
    new.referral_code := public.generate_referral_code();
    exit when not exists (select 1 from public.salons where referral_code = new.referral_code);
    if tries > 20 then
      raise exception 'Davet kodu üretilemedi';
    end if;
  end loop;
  return new;
end;
$$;

create trigger salons_referral_code
  before insert on public.salons
  for each row execute function public.assign_referral_code();

revoke all on function public.assign_referral_code() from public;

-- ---------------------------------------------------------------------------
-- Müşteri ve salon bağı
-- ---------------------------------------------------------------------------

create table public.customers (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  phone text not null,
  created_at timestamptz not null default now(),
  constraint customers_name_check check (char_length(trim(name)) between 2 and 80),
  constraint customers_phone_check check (phone ~ '^05[0-9]{9}$'),
  constraint customers_phone_key unique (phone)
);

create table public.customer_salons (
  customer_id uuid not null references public.customers (id) on delete cascade,
  salon_id uuid not null references public.salons (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (customer_id, salon_id)
);

create index customer_salons_salon_idx on public.customer_salons (salon_id);

alter table public.appointments
  add column customer_id uuid references public.customers (id) on delete set null;

create index appointments_customer_idx on public.appointments (customer_id)
  where customer_id is not null;

-- Uygulama randevusu, oturumdaki müşteriye bağlanır. Web anon kaydı boş kalır.
create function public.attach_customer_to_appointment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.customer_id is null and auth.uid() is not null and exists (
    select 1
    from public.customer_salons cs
    where cs.customer_id = auth.uid()
      and cs.salon_id = new.salon_id
  ) then
    new.customer_id := auth.uid();
  end if;
  return new;
end;
$$;

create trigger appointments_attach_customer
  before insert on public.appointments
  for each row execute function public.attach_customer_to_appointment();

revoke all on function public.attach_customer_to_appointment() from public;

-- Müşteri e-postasıyla açılan hesap salon sahibi olmaz.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_slug text;
  v_suffix text;
begin
  if new.email ilike '%@musteri.berberimrandevu.app' then
    return new;
  end if;

  v_name := trim(coalesce(new.raw_user_meta_data ->> 'salon_name', ''));
  if char_length(v_name) < 2 then
    v_name := 'Salonum';
  end if;
  if char_length(v_name) > 80 then
    v_name := left(v_name, 80);
  end if;

  v_slug := public.slugify(v_name);
  if exists (select 1 from public.salons where slug = v_slug) then
    v_suffix := substr(replace(gen_random_uuid()::text, '-', ''), 1, 4);
    v_slug := public.slugify(v_name || '-' || v_suffix);
  end if;

  begin
    insert into public.salons (owner_id, name, slug)
    values (new.id, v_name, v_slug);
  exception
    when unique_violation then
      insert into public.salons (owner_id, name, slug)
      values (
        new.id,
        v_name,
        public.slugify(v_name || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))
      );
  end;

  return new;
end;
$$;

create function public.guard_customer_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email ilike '%@musteri.berberimrandevu.app'
     and coalesce(current_setting('app.customer_register', true), '') <> '1' then
    raise exception 'Müşteri hesabı yalnızca uygulama kaydından açılır' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger guard_customer_email
  before insert on auth.users
  for each row execute function public.guard_customer_email();

revoke all on function public.guard_customer_email() from public;

-- ---------------------------------------------------------------------------
-- Kayıt, kod, iptal, silme
-- ---------------------------------------------------------------------------

create function public.lookup_referral_code(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_salon public.salons%rowtype;
  v_code text := upper(trim(coalesce(p_code, '')));
begin
  if v_code !~ '^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$' then
    return null;
  end if;
  select * into v_salon from public.salons where referral_code = v_code;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'name', v_salon.name,
    'slug', v_salon.slug,
    'logo_path', v_salon.logo_path,
    'updated_at', v_salon.updated_at,
    'description', v_salon.description,
    'referral_code', v_salon.referral_code
  );
end;
$$;

create function public.bcrypt_password(p_password text)
returns text
language plpgsql
as $$
begin
  return extensions.crypt(p_password, extensions.gen_salt('bf', 10));
exception
  when undefined_function or invalid_schema_name then
    return public.crypt(p_password, public.gen_salt('bf', 10));
end;
$$;

revoke all on function public.bcrypt_password(text) from public;

create function public.register_customer(
  p_name text,
  p_phone text,
  p_password text,
  p_code text
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_name text := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v_phone text := public.normalize_tr_mobile(p_phone);
  v_code text := upper(trim(coalesce(p_code, '')));
  v_salon public.salons%rowtype;
  v_email text;
  v_user uuid := gen_random_uuid();
  v_hash text;
begin
  if char_length(v_name) < 2 or char_length(v_name) > 80 or v_name ~ '[0-9<>{}]' then
    raise exception 'Ad soyad 2 ile 80 karakter arasında olmalı' using errcode = '22023';
  end if;
  if v_phone is null then
    raise exception 'Geçerli bir cep telefonu girin (05xx)' using errcode = '22023';
  end if;
  if p_password is null or char_length(p_password) < 8 or char_length(p_password) > 72 then
    raise exception 'Şifre 8 ile 72 karakter arasında olmalı' using errcode = '22023';
  end if;
  if v_code !~ '^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$' then
    raise exception 'Davet kodu geçersiz' using errcode = '22023';
  end if;

  select * into v_salon from public.salons where referral_code = v_code;
  if not found then
    raise exception 'Bu koda ait salon yok' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.customers where phone = v_phone) then
    raise exception 'Bu telefonla kayıt var. Giriş yapın' using errcode = '23505';
  end if;

  v_email := v_phone || '@musteri.berberimrandevu.app';
  v_hash := public.bcrypt_password(p_password);
  perform set_config('app.customer_register', '1', true);

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
  ) values (
    '00000000-0000-0000-0000-000000000000',
    v_user,
    'authenticated',
    'authenticated',
    v_email,
    v_hash,
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('account_role', 'customer'),
    now(),
    now(),
    '',
    '',
    '',
    ''
  );

  insert into auth.identities (
    id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  ) values (
    gen_random_uuid(),
    v_user::text,
    v_user,
    jsonb_build_object('sub', v_user::text, 'email', v_email, 'email_verified', true),
    'email',
    now(),
    now(),
    now()
  );

  insert into public.customers (id, name, phone) values (v_user, v_name, v_phone);
  insert into public.customer_salons (customer_id, salon_id) values (v_user, v_salon.id);

  return jsonb_build_object(
    'salon_name', v_salon.name,
    'salon_slug', v_salon.slug,
    'referral_code', v_salon.referral_code
  );
end;
$$;

create function public.link_customer_salon(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(trim(coalesce(p_code, '')));
  v_salon public.salons%rowtype;
begin
  if v_uid is null then
    raise exception 'Giriş yapın' using errcode = '28000';
  end if;
  if not exists (select 1 from public.customers where id = v_uid) then
    raise exception 'Bu hesap müşteri hesabı değil' using errcode = '42501';
  end if;
  if v_code !~ '^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$' then
    raise exception 'Davet kodu geçersiz' using errcode = '22023';
  end if;
  select * into v_salon from public.salons where referral_code = v_code;
  if not found then
    raise exception 'Bu koda ait salon yok' using errcode = 'P0002';
  end if;
  insert into public.customer_salons (customer_id, salon_id)
  values (v_uid, v_salon.id)
  on conflict do nothing;
  return public.lookup_referral_code(v_code);
end;
$$;

create function public.cancel_my_appointment(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_appt public.appointments%rowtype;
  v_cutoff integer;
begin
  if auth.uid() is null then
    raise exception 'Giriş yapın' using errcode = '28000';
  end if;
  select * into v_appt
  from public.appointments
  where id = p_id and customer_id = auth.uid() and status = 'booked';
  if not found then
    raise exception 'İptal edilecek randevu bulunamadı' using errcode = 'P0002';
  end if;
  select cancellation_cutoff_hours into v_cutoff from public.salons where id = v_appt.salon_id;
  if v_appt.starts_at < now() + make_interval(hours => coalesce(v_cutoff, 3)) then
    raise exception 'Bu randevu için iptal süresi doldu' using errcode = '22023';
  end if;
  update public.appointments set status = 'cancelled' where id = v_appt.id;
end;
$$;

create function public.delete_customer_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Giriş yapın' using errcode = '28000';
  end if;
  if not exists (select 1 from public.customers where id = v_uid) then
    raise exception 'Bu hesap müşteri hesabı değil' using errcode = '42501';
  end if;
  update public.appointments
  set customer_id = null,
      customer_name = 'Silinmiş müşteri',
      customer_phone = null
  where customer_id = v_uid;
  delete from public.customers where id = v_uid;
  delete from auth.users where id = v_uid;
end;
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.customers enable row level security;
alter table public.customer_salons enable row level security;

create policy customers_select_self on public.customers
  for select to authenticated
  using ((select auth.uid()) = id);

create policy customers_select_owner on public.customers
  for select to authenticated
  using (
    exists (
      select 1
      from public.customer_salons cs
      join public.salons s on s.id = cs.salon_id
      where cs.customer_id = customers.id
        and s.owner_id = (select auth.uid())
    )
  );

create policy customer_salons_select_self on public.customer_salons
  for select to authenticated
  using ((select auth.uid()) = customer_id);

create policy customer_salons_select_owner on public.customer_salons
  for select to authenticated
  using (
    exists (
      select 1
      from public.salons s
      where s.id = customer_salons.salon_id
        and s.owner_id = (select auth.uid())
    )
  );

drop policy if exists appointments_select on public.appointments;
create policy appointments_select on public.appointments
  for select to authenticated
  using (
    public.is_salon_owner(salon_id)
    or staff_id = public.current_staff_id()
    or customer_id = (select auth.uid())
  );

grant select on public.customers to authenticated;
grant select on public.customer_salons to authenticated;
revoke insert, update, delete on public.customers from anon, authenticated;
revoke all on public.customer_salons from anon;
revoke insert, update, delete on public.customer_salons from authenticated;

revoke all on function public.lookup_referral_code(text) from public;
revoke all on function public.register_customer(text, text, text, text) from public;
revoke all on function public.link_customer_salon(text) from public;
revoke all on function public.cancel_my_appointment(uuid) from public;
revoke all on function public.delete_customer_account() from public;

grant execute on function public.lookup_referral_code(text) to anon, authenticated;
grant execute on function public.register_customer(text, text, text, text) to anon, authenticated;
grant execute on function public.link_customer_salon(text) to authenticated;
grant execute on function public.cancel_my_appointment(uuid) to authenticated;
grant execute on function public.delete_customer_account() to authenticated;
