-- Kurucu fonksiyonlarındaki açık uç.
-- Postgres yeni fonksiyona PUBLIC EXECUTE verir. anon bu gruptadır.
-- admin_* gövdesi kurucuyu kontrol ediyordu ama anon fonksiyonu çağırabiliyordu.
-- Bu dosya anon (ve PUBLIC) EXECUTE yetkisini alır, gövdeyi kapalı tutar.
-- Misafir randevu, salon paneli, müşteri kaydı ve kurucu paneli kendi rollerinde kalır.
-- 20261215140000 hatırlatma migrasyonundan sonra çalışsın diye zaman damgası daha büyüktür.
-- btree_gist public şemada ve sahibi supabase_admin. Taşımak bu migrasyonu düşürebilir;
-- exclusion kısıtları ona bağlı. Burada taşınmaz.

-- ---------------------------------------------------------------------------
-- Kurucu kimliği. Yalnızca platform_admins. user_metadata kullanılmaz.
-- ---------------------------------------------------------------------------

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null
     and exists (
       select 1
       from public.platform_admins
       where user_id = auth.uid()
     );
$$;

-- ---------------------------------------------------------------------------
-- Her kurucu fonksiyonu, gövdesinde aynı kontrolü yapar. Değilse 42501.
-- ---------------------------------------------------------------------------

create or replace function public.admin_update_billing_settings(
  p_monthly_price_kurus integer,
  p_iban text,
  p_account_holder text,
  p_bank_name text,
  p_trial_days integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_iban text := upper(regexp_replace(coalesce(p_iban, ''), '\s', '', 'g'));
  v_holder text := btrim(coalesce(p_account_holder, ''));
  v_bank text := btrim(coalesce(p_bank_name, ''));
begin
  -- Giriş yoksa veya platform_admins satırı yoksa kapanır. user_metadata okunmaz.
  if auth.uid() is null
     or not exists (
       select 1
       from public.platform_admins
       where user_id = auth.uid()
     )
  then
    raise exception 'Bu işlem yalnızca kurucuya açıktır' using errcode = '42501';
  end if;
  if p_monthly_price_kurus is null or p_monthly_price_kurus < 0 or p_monthly_price_kurus > 100000000 then
    raise exception 'Aylık ücret geçersiz' using errcode = '22023';
  end if;
  if p_trial_days is null or p_trial_days < 0 or p_trial_days > 365 then
    raise exception 'Deneme süresi 0 ile 365 gün arasında olmalı' using errcode = '22023';
  end if;
  if v_iban <> '' and v_iban !~ '^TR[0-9]{24}$' then
    raise exception 'IBAN TR ile başlamalı ve 26 karakter olmalı' using errcode = '22023';
  end if;
  if char_length(v_holder) > 120 or char_length(v_bank) > 80 then
    raise exception 'Banka bilgisi çok uzun' using errcode = '22023';
  end if;
  update public.platform_settings
  set monthly_price_kurus = p_monthly_price_kurus,
      iban = v_iban,
      account_holder = v_holder,
      bank_name = v_bank,
      trial_days = p_trial_days,
      updated_at = now()
  where id = 1;
end;
$$;

create or replace function public.approve_salon_payment(p_payment_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_payment public.payments%rowtype;
begin
  -- Giriş yoksa veya platform_admins satırı yoksa kapanır. user_metadata okunmaz.
  if auth.uid() is null
     or not exists (
       select 1
       from public.platform_admins
       where user_id = auth.uid()
     )
  then
    raise exception 'Bu işlem yalnızca kurucuya açıktır' using errcode = '42501';
  end if;
  select * into v_payment from public.payments where id = p_payment_id and status = 'pending';
  if not found then
    raise exception 'Bekleyen ödeme bulunamadı' using errcode = 'P0002';
  end if;
  update public.payments
  set status = 'approved',
      reviewed_at = now(),
      reviewed_by = auth.uid()
  where id = p_payment_id;
  update public.salons
  set paid_until = public.extend_paid_until(paid_until, v_payment.period_months)
  where id = v_payment.salon_id;
end;
$$;

create or replace function public.admin_extend_salon(
  p_salon_id uuid,
  p_months integer,
  p_amount_kurus integer,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_salon public.salons%rowtype;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_id uuid;
begin
  -- Giriş yoksa veya platform_admins satırı yoksa kapanır. user_metadata okunmaz.
  if auth.uid() is null
     or not exists (
       select 1
       from public.platform_admins
       where user_id = auth.uid()
     )
  then
    raise exception 'Bu işlem yalnızca kurucuya açıktır' using errcode = '42501';
  end if;
  if p_months is null or p_months < 1 or p_months > 24 then
    raise exception 'Ay sayısı 1 ile 24 arasında olmalı' using errcode = '22023';
  end if;
  if p_amount_kurus is null or p_amount_kurus < 0 then
    raise exception 'Tutar geçersiz' using errcode = '22023';
  end if;
  select * into v_salon from public.salons where id = p_salon_id;
  if not found then
    raise exception 'Salon bulunamadı' using errcode = 'P0002';
  end if;
  insert into public.payments (
    salon_id, method, amount_kurus, period_months, status, reference, note, reported_at, reviewed_at, reviewed_by
  ) values (
    v_salon.id, 'bank_transfer', p_amount_kurus, p_months, 'approved', v_salon.payment_code,
    v_note, now(), now(), auth.uid()
  )
  returning id into v_id;
  update public.salons
  set paid_until = public.extend_paid_until(paid_until, p_months)
  where id = v_salon.id;
  return v_id;
end;
$$;

create or replace function public.admin_set_suspended(p_salon_id uuid, p_suspended boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Giriş yoksa veya platform_admins satırı yoksa kapanır. user_metadata okunmaz.
  if auth.uid() is null
     or not exists (
       select 1
       from public.platform_admins
       where user_id = auth.uid()
     )
  then
    raise exception 'Bu işlem yalnızca kurucuya açıktır' using errcode = '42501';
  end if;
  update public.salons
  set suspended = coalesce(p_suspended, false)
  where id = p_salon_id;
  if not found then
    raise exception 'Salon bulunamadı' using errcode = 'P0002';
  end if;
end;
$$;

create or replace function public.admin_dashboard()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, auth
as $$
declare
  v_month_start timestamptz;
begin
  -- Giriş yoksa veya platform_admins satırı yoksa kapanır. user_metadata okunmaz.
  if auth.uid() is null
     or not exists (
       select 1
       from public.platform_admins
       where user_id = auth.uid()
     )
  then
    raise exception 'Bu işlem yalnızca kurucuya açıktır' using errcode = '42501';
  end if;
  v_month_start := date_trunc('month', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul';
  return jsonb_build_object(
    'total', (select count(*) from public.salons),
    'trial', (
      select count(*) from public.salons s
      where public.salon_subscription_status(s.trial_ends_at, s.paid_until, s.suspended) = 'trial'
    ),
    'active', (
      select count(*) from public.salons s
      where public.salon_subscription_status(s.trial_ends_at, s.paid_until, s.suspended) = 'active'
    ),
    'past_due', (
      select count(*) from public.salons s
      where public.salon_subscription_status(s.trial_ends_at, s.paid_until, s.suspended) = 'past_due'
    ),
    'suspended', (
      select count(*) from public.salons s
      where public.salon_subscription_status(s.trial_ends_at, s.paid_until, s.suspended) = 'suspended'
    ),
    'pending_payments', (select count(*) from public.payments where status = 'pending'),
    'month_revenue_kurus', (
      select coalesce(sum(amount_kurus), 0)
      from public.payments
      where status = 'approved' and reviewed_at >= v_month_start
    )
  );
end;
$$;

create or replace function public.admin_salon_rows()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, auth
as $$
begin
  -- Giriş yoksa veya platform_admins satırı yoksa kapanır. user_metadata okunmaz.
  if auth.uid() is null
     or not exists (
       select 1
       from public.platform_admins
       where user_id = auth.uid()
     )
  then
    raise exception 'Bu işlem yalnızca kurucuya açıktır' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.created_at desc)
    from (
      select
        s.id,
        s.name,
        s.slug,
        s.phone,
        s.payment_code,
        s.created_at,
        s.trial_ends_at,
        s.paid_until,
        s.suspended,
        u.email as owner_email,
        public.salon_subscription_status(s.trial_ends_at, s.paid_until, s.suspended) as status,
        (
          select max(p.reviewed_at)
          from public.payments p
          where p.salon_id = s.id and p.status = 'approved'
        ) as last_payment_at,
        (
          select count(*)::integer
          from public.payments p
          where p.salon_id = s.id and p.status = 'pending'
        ) as pending_count
      from public.salons s
      left join auth.users u on u.id = s.owner_id
    ) x
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_salon_payments(p_salon_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  -- Giriş yoksa veya platform_admins satırı yoksa kapanır. user_metadata okunmaz.
  if auth.uid() is null
     or not exists (
       select 1
       from public.platform_admins
       where user_id = auth.uid()
     )
  then
    raise exception 'Bu işlem yalnızca kurucuya açıktır' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(p) order by p.created_at desc)
    from (
      select id, method, provider, amount_kurus, period_months, status, reference, note,
             reported_at, reviewed_at, created_at
      from public.payments
      where salon_id = p_salon_id
    ) p
  ), '[]'::jsonb);
end;
$$;


-- PUBLIC grant anon'a da geçer. REVOKE FROM anon tek başına onu silmez.
revoke all on function public.admin_update_billing_settings(integer, text, text, text, integer) from public, anon;
revoke all on function public.approve_salon_payment(uuid) from public, anon;
revoke all on function public.admin_extend_salon(uuid, integer, integer, text) from public, anon;
revoke all on function public.admin_set_suspended(uuid, boolean) from public, anon;
revoke all on function public.admin_dashboard() from public, anon;
revoke all on function public.admin_salon_rows() from public, anon;
revoke all on function public.admin_salon_payments(uuid) from public, anon;
revoke all on function public.is_platform_admin() from public, anon;
revoke all on function public.report_bank_transfer(text) from public, anon;

-- Kurucu paneli girişli kullanıcıdır (authenticated). Gövde kurucu olmayanı reddeder.
grant execute on function public.admin_update_billing_settings(integer, text, text, text, integer) to authenticated;
grant execute on function public.approve_salon_payment(uuid) to authenticated;
grant execute on function public.admin_extend_salon(uuid, integer, integer, text) to authenticated;
grant execute on function public.admin_set_suspended(uuid, boolean) to authenticated;
grant execute on function public.admin_dashboard() to authenticated;
grant execute on function public.admin_salon_rows() to authenticated;
grant execute on function public.admin_salon_payments(uuid) to authenticated;
grant execute on function public.is_platform_admin() to authenticated;
grant execute on function public.report_bank_transfer(text) to authenticated;

-- Supabase'in RLS tetikleyicisi. API'den çağrılmaz.
do $lock$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    execute 'revoke all on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end
$lock$;

-- search_path boş olan SECURITY DEFINER fonksiyonlar.
-- Bilinen şema: public. auth ve extensions zaten nitelikli çağrılıyor.
do $path$
declare
  fn regprocedure;
begin
  for fn in
    select p.oid::regprocedure
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prokind = 'f'
      and p.prosecdef
      and not exists (
        select 1 from unnest(coalesce(p.proconfig, array[]::text[])) cfg
        where cfg like 'search_path=%'
      )
  loop
    execute format('alter function %s set search_path = public', fn);
  end loop;
end
$path$;

-- Danışmanın işaretlediği, SECURITY DEFINER olmayan fonksiyonlar.
-- Müşteri migrasyonu (20261215112230) henüz yoksa atlanır; varsa path sabitlenir.
do $named$
declare
  item record;
begin
  for item in
    select *
    from (values
      ('public.generate_referral_code()', 'public, extensions'),
      ('public.assign_referral_code()', 'public'),
      ('public.bcrypt_password(text)', 'public, extensions'),
      ('public.touch_updated_at()', 'public'),
      ('public.guard_salon_owner()', 'public'),
      ('public.slugify(text)', 'public'),
      ('public.normalize_tr_mobile(text)', 'public'),
      ('public.normalize_salon_phone(text)', 'public'),
      ('public.request_client_ip()', 'public'),
      ('public.salon_subscription_status(timestamptz, timestamptz, boolean, timestamptz)', 'public'),
      ('public.extend_paid_until(timestamptz, integer, timestamptz)', 'public')
    ) as v(signature, path)
  loop
    if to_regprocedure(item.signature) is not null then
      execute format('alter function %s set search_path = %s', item.signature, item.path);
    end if;
  end loop;
end
$named$;

-- Misafir randevu ve kurucu kapısı bu migrasyonun içinde de doğrulanır.
do $check$
declare
  fn text;
  blocked text[] := array[
    'public.admin_dashboard()',
    'public.admin_extend_salon(uuid, integer, integer, text)',
    'public.admin_salon_payments(uuid)',
    'public.admin_salon_rows()',
    'public.admin_set_suspended(uuid, boolean)',
    'public.admin_update_billing_settings(integer, text, text, text, integer)',
    'public.approve_salon_payment(uuid)',
    'public.is_platform_admin()',
    'public.report_bank_transfer(text)'
  ];
  kept text[] := array[
    'public.book_appointment(text, uuid, uuid, timestamptz, text, text, boolean, text)',
    'public.get_salon_busy_ranges(text, date, date)',
    'public.get_public_appointment(text)',
    'public.cancel_public_appointment(text)',
    'public.get_public_plan()',
    'public.preview_staff_invite(text)'
  ];
begin
  foreach fn in array blocked loop
    if has_function_privilege('anon', fn, 'execute') then
      raise exception 'anon hâlâ çalıştırabiliyor: %', fn;
    end if;
    if not has_function_privilege('authenticated', fn, 'execute') then
      raise exception 'authenticated yetkisi kayboldu: %', fn;
    end if;
  end loop;
  foreach fn in array kept loop
    if to_regprocedure(fn) is null then
      raise exception 'fonksiyon yok: %', fn;
    end if;
    if not has_function_privilege('anon', fn, 'execute') then
      raise exception 'anon misafir akışını kaybetti: %', fn;
    end if;
    if not has_function_privilege('authenticated', fn, 'execute') then
      raise exception 'authenticated misafir akışını kaybetti: %', fn;
    end if;
  end loop;
  if to_regprocedure('public.register_customer(text, text, text, text)') is not null
     and not has_function_privilege('anon', 'public.register_customer(text, text, text, text)', 'execute') then
    raise exception 'anon register_customer çalıştıramıyor';
  end if;
  if to_regprocedure('public.lookup_referral_code(text)') is not null
     and not has_function_privilege('anon', 'public.lookup_referral_code(text)', 'execute') then
    raise exception 'anon lookup_referral_code çalıştıramıyor';
  end if;
end
$check$;
