-- anon kurucu fonksiyonlarını çağıramaz; misafir randevu ve kurucu gövdesi durur.
-- Migrasyon uygulandıktan sonra çalışır. Üretim verisini değiştirmez: işlem geri alınır.
-- Yerel deneme: supabase/tests çalıştırma notu PR açıklamasındadır.

begin;

do $grants$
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
    'public.report_bank_transfer(text)',
    'public.admin_list_content_reports()',
    'public.admin_resolve_content_report(uuid, text, boolean)',
    'public.list_post_likers(uuid)'
  ];
  open_to_anon text[] := array[
    'public.book_appointment(text, uuid, uuid, timestamptz, text, text, boolean, text)',
    'public.get_salon_busy_ranges(text, date, date)',
    'public.get_public_appointment(text)',
    'public.cancel_public_appointment(text)',
    'public.get_public_plan()',
    'public.preview_staff_invite(text)'
  ];
  owner_fns text[] := array[
    'public.create_manual_appointment(uuid, uuid, timestamptz, text, text)',
    'public.create_blocked_time(uuid, timestamptz, integer)',
    'public.erase_customer_data(text)',
    'public.delete_owner_account()',
    'public.replace_working_hours(uuid, jsonb)',
    'public.accept_staff_invite(text)',
    'public.report_bank_transfer(text)'
  ];
  cfg text[];
begin
  foreach fn in array blocked loop
    if has_function_privilege('anon', fn, 'execute') then
      raise exception 'anon hâlâ çalıştırabiliyor: %', fn;
    end if;
    if not has_function_privilege('authenticated', fn, 'execute') then
      raise exception 'kurucu paneli yetkisi kayboldu: %', fn;
    end if;
  end loop;

  foreach fn in array open_to_anon loop
    if not has_function_privilege('anon', fn, 'execute') then
      raise exception 'misafir akışı kapandı: %', fn;
    end if;
  end loop;

  foreach fn in array owner_fns loop
    if has_function_privilege('anon', fn, 'execute') then
      raise exception 'anon salon panelini çalıştırabiliyor: %', fn;
    end if;
    if not has_function_privilege('authenticated', fn, 'execute') then
      raise exception 'salon paneli yetkisi kayboldu: %', fn;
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
  if to_regprocedure('public.link_customer_salon(text)') is not null
     and has_function_privilege('anon', 'public.link_customer_salon(text)', 'execute') then
    raise exception 'anon link_customer_salon çalıştırabiliyor';
  end if;

  foreach fn in array array[
    'public.generate_referral_code()',
    'public.assign_referral_code()',
    'public.bcrypt_password(text)',
    'public.touch_updated_at()',
    'public.guard_salon_owner()',
    'public.slugify(text)',
    'public.normalize_tr_mobile(text)',
    'public.normalize_salon_phone(text)',
    'public.request_client_ip()',
    'public.salon_subscription_status(timestamptz, timestamptz, boolean, timestamptz)',
    'public.extend_paid_until(timestamptz, integer, timestamptz)'
  ] loop
    if to_regprocedure(fn) is null then
      continue;
    end if;
    select p.proconfig into cfg
    from pg_proc p
    where p.oid = to_regprocedure(fn);
    if cfg is null or not exists (
      select 1 from unnest(cfg) c where c like 'search_path=%'
    ) then
      raise exception 'search_path boş: %', fn;
    end if;
  end loop;
end
$grants$;

-- anon çağrısı izin hatası verir; gövdeye girmez.
set local role anon;
do $anon_call$
begin
  begin
    perform public.admin_dashboard();
    raise exception 'anon admin_dashboard çalıştırdı';
  exception
    when insufficient_privilege then
      if sqlerrm ilike '%kurucuya%' then
        raise exception 'anon gövdeye girdi: %', sqlerrm;
      end if;
  end;

  begin
    perform public.book_appointment(
      'yok-boyle-salon',
      '00000000-0000-0000-0000-000000000001'::uuid,
      '00000000-0000-0000-0000-000000000002'::uuid,
      now() + interval '2 days',
      'Ali Veli',
      '5551112233',
      false,
      null
    );
    raise exception 'onaysız randevu kabul edildi';
  exception
    when insufficient_privilege then
      raise exception 'anon book_appointment çağıramıyor: %', sqlerrm;
    when others then
      if sqlerrm not like '%Aydınlatma metnini onaylamanız gerekir%' then
        raise exception 'beklenen onay hatası değil: %', sqlerrm;
      end if;
  end;
end
$anon_call$;
reset role;

-- Girişli ama kurucu olmayan kullanıcı gövdede reddedilir.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000099', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-000000000099","role":"authenticated"}',
  true
);
set local role authenticated;
do $stranger$
begin
  begin
    perform public.admin_dashboard();
    raise exception 'kurucu olmayan admin_dashboard çalıştırdı';
  exception
    when insufficient_privilege then
      if sqlerrm not like '%kurucuya%' then
        raise exception 'gövde kontrolü değil, yetki hatası: %', sqlerrm;
      end if;
  end;
end
$stranger$;
reset role;

-- Gerçek kurucu paneli açılır.
insert into auth.users (id, email, raw_user_meta_data)
values (
  '00000000-0000-0000-0000-0000000000aa',
  'kurucu@berberimrandevu.test',
  '{"salon_name":"Kontrol Salonu"}'::jsonb
);
insert into public.platform_admins (user_id, email)
values ('00000000-0000-0000-0000-0000000000aa', 'kurucu@berberimrandevu.test');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000aa', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-0000000000aa","role":"authenticated"}',
  true
);
set local role authenticated;
do $founder$
declare
  v_total integer;
begin
  select (public.admin_dashboard() ->> 'total')::integer into v_total;
  if v_total is null or v_total < 1 then
    raise exception 'kurucu paneli boş döndü';
  end if;
end
$founder$;
reset role;

-- Misafir, onaylı ve çalışma saatinde randevu yazar.
do $book$
declare
  v_slug text;
  v_staff uuid;
  v_service uuid;
  v_start timestamptz;
  v_result jsonb;
  v_count integer;
begin
  select s.slug into v_slug
  from public.salons s
  where s.owner_id = '00000000-0000-0000-0000-0000000000aa';

  select st.id into v_staff
  from public.staff st
  join public.salons s on s.id = st.salon_id
  where s.slug = v_slug
  limit 1;

  if v_staff is null then
    insert into public.staff (salon_id, name)
    select id, 'Deneme Berber'
    from public.salons
    where slug = v_slug
    returning id into v_staff;
  end if;

  insert into public.services (salon_id, name, duration_minutes, price_kurus)
  select id, 'Sac', 30, 10000
  from public.salons
  where slug = v_slug
  returning id into v_service;

  select ((timezone('Europe/Istanbul', now()))::date + d + time '10:00') at time zone 'Europe/Istanbul'
  into v_start
  from generate_series(1, 8) as d
  where extract(dow from (timezone('Europe/Istanbul', now()))::date + d) between 1 and 6
  order by d
  limit 1;

  execute 'set local role anon';
  v_result := public.book_appointment(
    v_slug,
    v_staff,
    v_service,
    v_start,
    'Ayse Demir',
    '05551112233',
    true,
    null
  );
  execute 'reset role';

  if v_result ->> 'customer_name' is distinct from 'Ayse Demir' then
    raise exception 'misafir randevusu yazılmadı: %', v_result;
  end if;

  select count(*) into v_count
  from public.appointments
  where id = (v_result ->> 'id')::uuid
    and status = 'booked';
  if v_count <> 1 then
    raise exception 'randevu satırı yok';
  end if;
end
$book$;

rollback;
