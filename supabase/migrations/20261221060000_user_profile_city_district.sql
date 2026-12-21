-- Müşteri profiline isteğe bağlı il ve ilçe.
-- Mevcut hesaplar boş kalır. Üretimde bu dosyayı db push ile elle çalıştırmayın; main dalındaki GitHub Action yollar.

alter table public.user_profiles
  add column if not exists city text,
  add column if not exists district text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'user_profiles_city_check'
      and conrelid = 'public.user_profiles'::regclass
  ) then
    alter table public.user_profiles
      add constraint user_profiles_city_check
      check (city is null or char_length(btrim(city)) between 2 and 80);
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'user_profiles_district_check'
      and conrelid = 'public.user_profiles'::regclass
  ) then
    alter table public.user_profiles
      add constraint user_profiles_district_check
      check (district is null or char_length(btrim(district)) between 2 and 80);
  end if;
end $$;

create or replace function public.optional_place_name(p_value text)
returns text
language plpgsql
immutable
set search_path = public
as $$
declare
  v_value text := nullif(btrim(regexp_replace(coalesce(p_value, ''), '\s+', ' ', 'g')), '');
begin
  if v_value is null then
    return null;
  end if;
  if char_length(v_value) < 2 or char_length(v_value) > 80 then
    raise exception 'İl ve ilçe 2 ile 80 karakter arasında olmalı' using errcode = '22023';
  end if;
  return v_value;
end;
$$;

revoke all on function public.optional_place_name(text) from public, anon, authenticated;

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
  v_city text;
  v_district text;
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

  begin
    v_city := public.optional_place_name(new.raw_user_meta_data ->> 'salon_city');
    v_district := public.optional_place_name(new.raw_user_meta_data ->> 'salon_district');
  exception
    when others then
      v_city := null;
      v_district := null;
  end;
  if v_city is null then
    v_district := null;
  end if;

  v_slug := public.slugify(v_name);
  if exists (select 1 from public.salons where slug = v_slug) then
    v_suffix := substr(replace(gen_random_uuid()::text, '-', ''), 1, 4);
    v_slug := public.slugify(v_name || '-' || v_suffix);
  end if;

  begin
    insert into public.salons (owner_id, name, slug, city, district)
    values (new.id, v_name, v_slug, v_city, v_district);
  exception
    when unique_violation then
      insert into public.salons (owner_id, name, slug, city, district)
      values (
        new.id,
        v_name,
        public.slugify(v_name || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
        v_city,
        v_district
      );
  end;

  return new;
end;
$$;

drop function if exists public.register_customer(text, text, text, text);

create function public.register_customer(
  p_name text,
  p_phone text,
  p_password text,
  p_code text,
  p_city text default null,
  p_district text default null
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
  v_city text := public.optional_place_name(p_city);
  v_district text := public.optional_place_name(p_district);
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
  if v_district is not null and v_city is null then
    raise exception 'İlçe için önce il seçin' using errcode = '22023';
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

  insert into public.user_profiles (user_id, display_name, city, district)
  values (v_user, public.safe_author_display_name(v_name), v_city, v_district)
  on conflict (user_id) do update
    set display_name = excluded.display_name,
        city = excluded.city,
        district = excluded.district,
        updated_at = now();

  return jsonb_build_object(
    'salon_name', v_salon.name,
    'salon_slug', v_salon.slug,
    'referral_code', v_salon.referral_code
  );
end;
$$;

create function public.register_customer(
  p_name text,
  p_phone text,
  p_password text,
  p_code text
)
returns jsonb
language sql
security definer
set search_path = public, auth, extensions
as $$
  select public.register_customer(p_name, p_phone, p_password, p_code, null, null);
$$;

revoke all on function public.register_customer(text, text, text, text) from public;
revoke all on function public.register_customer(text, text, text, text, text, text) from public;
grant execute on function public.register_customer(text, text, text, text) to anon, authenticated;
grant execute on function public.register_customer(text, text, text, text, text, text) to anon, authenticated;

drop function if exists public.update_customer_profile(text, text);

create function public.update_customer_profile(
  p_name text,
  p_phone text,
  p_city text default null,
  p_district text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_name text;
  v_phone text;
  v_city text;
  v_district text;
  v_set_location boolean := p_city is not null or p_district is not null;
begin
  if v_uid is null then
    raise exception 'Giriş yapın' using errcode = '42501';
  end if;
  if not exists (select 1 from public.customers c where c.id = v_uid) then
    raise exception 'Bu hesap müşteri hesabı değil' using errcode = '42501';
  end if;

  v_name := nullif(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), '');
  if v_name is null or char_length(v_name) < 2 or char_length(v_name) > 80 then
    raise exception 'Ad soyad en az 2 harf olmalı.' using errcode = '22023';
  end if;
  if v_name ~ '@' or v_name ~ '[0-9]{10,}' then
    raise exception 'Ad soyad geçersiz.' using errcode = '22023';
  end if;

  v_phone := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  if v_phone ~ '^90[0-9]{10}$' then
    v_phone := '0' || substr(v_phone, 3);
  elsif v_phone ~ '^5[0-9]{9}$' then
    v_phone := '0' || v_phone;
  end if;
  if v_phone !~ '^05[0-9]{9}$' then
    raise exception 'Cep telefonunu 05xx xxx xx xx biçiminde girin.' using errcode = '22023';
  end if;

  if v_set_location then
    v_city := public.optional_place_name(p_city);
    v_district := public.optional_place_name(p_district);
    if v_district is not null and v_city is null then
      raise exception 'İlçe için önce il seçin' using errcode = '22023';
    end if;
  end if;

  update public.customers
  set name = v_name,
      phone = v_phone
  where id = v_uid;

  insert into public.user_profiles (user_id, display_name, city, district)
  values (
    v_uid,
    public.safe_author_display_name(v_name),
    case when v_set_location then v_city else null end,
    case when v_set_location then v_district else null end
  )
  on conflict (user_id) do update
    set display_name = excluded.display_name,
        city = case when v_set_location then excluded.city else public.user_profiles.city end,
        district = case when v_set_location then excluded.district else public.user_profiles.district end,
        updated_at = now();

  return jsonb_build_object('name', v_name, 'phone', v_phone, 'city', v_city, 'district', v_district);
exception
  when unique_violation then
    raise exception 'Bu telefon başka bir hesapta kayıtlı.' using errcode = '23505';
end;
$$;

create function public.update_customer_profile(p_name text, p_phone text)
returns jsonb
language sql
security definer
set search_path = public
as $$
  select public.update_customer_profile(p_name, p_phone, null, null);
$$;

revoke all on function public.update_customer_profile(text, text) from public, anon;
revoke all on function public.update_customer_profile(text, text, text, text) from public, anon;
grant execute on function public.update_customer_profile(text, text) to authenticated;
grant execute on function public.update_customer_profile(text, text, text, text) to authenticated;
