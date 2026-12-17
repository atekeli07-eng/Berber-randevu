-- Personel bazlı kısmi gün kapalı saatler ve randevu erteleme.
-- days_off tam gün iznidir. Kapalı saat randevusu (status = blocked) takvim satırıdır;
-- öğle arası gibi tarihli bir aralık için ayrı, geriye uyumlu bir tablo gerekir.
-- İptal satırı silinmez: hatırlatma ve bildirim kayıtları appointment_id ile durur.
-- Çakışma kısıtı iptal dışındaki satırları zaten yok sayar, saat yeniden açılır.

create table public.staff_blocked_hours (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff (id) on delete cascade,
  block_date date not null,
  start_minute smallint not null,
  end_minute smallint not null,
  reason text,
  created_at timestamptz not null default now(),
  constraint staff_blocked_hours_range_check check (
    start_minute >= 0
    and end_minute <= 1440
    and end_minute > start_minute
    and start_minute % 15 = 0
    and end_minute % 15 = 0
  ),
  constraint staff_blocked_hours_reason_check check (reason is null or char_length(reason) <= 80),
  constraint staff_blocked_hours_no_overlap exclude using gist (
    staff_id with =,
    block_date with =,
    int4range(start_minute, end_minute, '[)') with &&
  )
);

comment on table public.staff_blocked_hours is
  'Personelin belirli bir gündeki kısmi kapalı aralığı. Tam gün izin days_off tablosundadır.';

create index staff_blocked_hours_staff_date_idx
  on public.staff_blocked_hours (staff_id, block_date);

alter table public.staff_blocked_hours enable row level security;

create policy staff_blocked_hours_select on public.staff_blocked_hours
  for select to authenticated
  using (
    public.is_salon_owner(public.staff_salon_id(staff_id))
    or staff_id = public.current_staff_id()
  );

create policy staff_blocked_hours_insert on public.staff_blocked_hours
  for insert to authenticated
  with check (public.is_salon_owner(public.staff_salon_id(staff_id)));

create policy staff_blocked_hours_update on public.staff_blocked_hours
  for update to authenticated
  using (public.is_salon_owner(public.staff_salon_id(staff_id)))
  with check (public.is_salon_owner(public.staff_salon_id(staff_id)));

create policy staff_blocked_hours_delete on public.staff_blocked_hours
  for delete to authenticated
  using (public.is_salon_owner(public.staff_salon_id(staff_id)));

revoke all on public.staff_blocked_hours from anon;
grant select, insert, update, delete on public.staff_blocked_hours to authenticated;

-- Yeni randevu, kapalı aralıkla çakışamaz. Fonksiyon SECURITY INVOKER'dır;
-- book_appointment gibi tanımlayıcı işlevler sahibi olarak çalıştığı için satırı görür.
create function public.reject_staff_block_overlap()
returns trigger
language plpgsql
as $$
declare
  v_tz text;
  v_local timestamp;
  v_start integer;
  v_end integer;
begin
  if new.status = 'cancelled' then
    return new;
  end if;

  select s.timezone into v_tz from public.salons s where s.id = new.salon_id;
  if v_tz is null then
    return new;
  end if;

  v_local := new.starts_at at time zone v_tz;
  v_start := extract(hour from v_local)::integer * 60 + extract(minute from v_local)::integer;
  v_end := v_start + round(extract(epoch from (new.ends_at - new.starts_at)) / 60.0)::integer;

  if exists (
    select 1
    from public.staff_blocked_hours b
    where b.staff_id = new.staff_id
      and b.block_date = v_local::date
      and int4range(b.start_minute, b.end_minute, '[)') && int4range(v_start, v_end, '[)')
  ) then
    raise exception 'Bu saat personelin kapalı aralığına denk geliyor' using errcode = '22023';
  end if;

  return new;
end;
$$;

revoke all on function public.reject_staff_block_overlap() from public, anon;
grant execute on function public.reject_staff_block_overlap() to authenticated;

create trigger appointments_reject_staff_block
  before insert or update of starts_at, ends_at, staff_id, status
  on public.appointments
  for each row execute function public.reject_staff_block_overlap();

-- Herkese açık dolu saatler, kapalı aralıkları da müşteri adı olmadan döndürür.
create or replace function public.get_salon_busy_ranges(
  p_slug text,
  p_from date,
  p_to date
)
returns table (staff_id uuid, starts_at timestamptz, ends_at timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_salon public.salons%rowtype;
  v_today date;
begin
  if p_from is null or p_to is null or p_to < p_from or p_to > p_from + 61 then
    return;
  end if;

  select * into v_salon from public.salons where slug = p_slug;
  if not found then
    return;
  end if;

  v_today := (now() at time zone v_salon.timezone)::date;
  if p_from < v_today - 1 or p_to > v_today + 60 then
    return;
  end if;

  return query
  select a.staff_id, a.starts_at, a.ends_at
  from public.appointments a
  join public.staff st on st.id = a.staff_id
  where st.salon_id = v_salon.id
    and st.active
    and a.status <> 'cancelled'
    and a.starts_at < ((p_to + 1)::timestamp at time zone v_salon.timezone)
    and a.ends_at > (p_from::timestamp at time zone v_salon.timezone)
  union all
  select b.staff_id,
    (b.block_date::timestamp + make_interval(mins => b.start_minute)) at time zone v_salon.timezone,
    (b.block_date::timestamp + make_interval(mins => b.end_minute)) at time zone v_salon.timezone
  from public.staff_blocked_hours b
  join public.staff st on st.id = b.staff_id
  where st.salon_id = v_salon.id
    and st.active
    and b.block_date between p_from and p_to;
end;
$$;

-- Erteleme yalnızca bu işlem bayrağı açıkken zamanı değiştirebilir.
create or replace function public.guard_appointment_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reschedule boolean := coalesce(current_setting('berber.reschedule', true), '') = '1';
begin
  if new.salon_id is distinct from old.salon_id
    or new.created_at is distinct from old.created_at
    or new.manage_token is distinct from old.manage_token
  then
    raise exception 'Randevu kaydı değiştirilemez';
  end if;

  if not v_reschedule and (
    new.staff_id is distinct from old.staff_id
    or new.service_id is distinct from old.service_id
    or new.starts_at is distinct from old.starts_at
    or new.ends_at is distinct from old.ends_at
  ) then
    raise exception 'Randevu zamanı değiştirilemez. İptal edip yeniden oluşturun';
  end if;

  if v_reschedule and old.status is distinct from new.status then
    raise exception 'Erteleme sırasında durum değişmez';
  end if;

  if not v_reschedule and old.status is distinct from new.status then
    if old.status = 'booked' and new.status in ('done', 'cancelled') then
      if new.status = 'cancelled' then
        perform public.enqueue_booking_notification(new.id, 'booking_cancelled');
      end if;
    elsif old.status = 'blocked' and new.status = 'cancelled' then
      null;
    else
      raise exception 'Bu randevunun durumu değiştirilemez';
    end if;
  end if;

  return new;
end;
$$;

create function public.reschedule_my_appointment(
  p_id uuid,
  p_staff_id uuid,
  p_service_id uuid,
  p_starts_at timestamptz
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_appt public.appointments%rowtype;
  v_staff public.staff%rowtype;
  v_service public.services%rowtype;
  v_salon public.salons%rowtype;
  v_local timestamp;
  v_date date;
  v_today date;
  v_start integer;
  v_end integer;
  v_dow integer;
  v_ends timestamptz;
  v_cutoff integer;
begin
  if auth.uid() is null then
    raise exception 'Giriş yapın' using errcode = '28000';
  end if;
  if p_starts_at is null then
    raise exception 'Saat seçin' using errcode = '22023';
  end if;

  select * into v_appt
  from public.appointments
  where id = p_id and customer_id = auth.uid() and status = 'booked';
  if not found then
    raise exception 'Ertelenecek randevu bulunamadı' using errcode = 'P0002';
  end if;

  select cancellation_cutoff_hours into v_cutoff from public.salons where id = v_appt.salon_id;
  if v_appt.starts_at < now() + make_interval(hours => coalesce(v_cutoff, 3)) then
    raise exception 'Bu randevu için değişiklik süresi doldu' using errcode = '22023';
  end if;

  select * into v_salon from public.salons where id = v_appt.salon_id;
  select * into v_staff
  from public.staff
  where id = p_staff_id and salon_id = v_salon.id and active;
  if not found then
    raise exception 'Berber bulunamadı' using errcode = 'P0002';
  end if;
  select * into v_service
  from public.services
  where id = p_service_id and salon_id = v_salon.id and active;
  if not found then
    raise exception 'Hizmet bulunamadı' using errcode = 'P0002';
  end if;

  if p_starts_at < now() + make_interval(mins => 15) then
    raise exception 'Bu saat için çok geç. Daha ileri bir saat seçin' using errcode = '22023';
  end if;

  v_local := p_starts_at at time zone v_salon.timezone;
  v_date := v_local::date;
  v_today := (now() at time zone v_salon.timezone)::date;
  if v_date > v_today + 60 then
    raise exception 'En fazla 60 gün sonrasına randevu alınabilir' using errcode = '22023';
  end if;
  if date_trunc('minute', v_local) <> v_local then
    raise exception 'Geçersiz saat' using errcode = '22023';
  end if;
  v_start := extract(hour from v_local)::integer * 60 + extract(minute from v_local)::integer;
  if v_start % 15 <> 0 then
    raise exception 'Saat 15 dakikalık aralıklara uymalı' using errcode = '22023';
  end if;
  v_end := v_start + v_service.duration_minutes;
  v_dow := extract(dow from v_date)::integer;
  v_ends := p_starts_at + make_interval(mins => v_service.duration_minutes);

  if exists (
    select 1 from public.days_off d
    where d.staff_id = v_staff.id and d.off_date = v_date
  ) then
    raise exception 'Berber bu gün izinli' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.working_hours wh
    where wh.staff_id = v_staff.id
      and wh.day_of_week = v_dow
      and wh.start_minute <= v_start
      and wh.end_minute >= v_end
  ) then
    raise exception 'Seçilen saat çalışma saatlerinin dışında' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.staff_blocked_hours b
    where b.staff_id = v_staff.id
      and b.block_date = v_date
      and int4range(b.start_minute, b.end_minute, '[)') && int4range(v_start, v_end, '[)')
  ) then
    raise exception 'Bu saat personelin kapalı aralığına denk geliyor' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.appointments a
    where a.staff_id = v_staff.id
      and a.id <> v_appt.id
      and a.status <> 'cancelled'
      and tstzrange(a.starts_at, a.ends_at, '[)') && tstzrange(p_starts_at, v_ends, '[)')
  ) then
    raise exception 'Bu saat dolu' using errcode = '23P01';
  end if;

  if v_appt.starts_at is distinct from p_starts_at then
    delete from public.appointment_reminders where appointment_id = v_appt.id;
  end if;

  perform set_config('berber.reschedule', '1', true);
  update public.appointments
  set staff_id = v_staff.id,
      service_id = v_service.id,
      starts_at = p_starts_at,
      ends_at = v_ends
  where id = v_appt.id;
end;
$$;

create function public.update_salon_appointment(
  p_id uuid,
  p_staff_id uuid,
  p_service_id uuid,
  p_starts_at timestamptz,
  p_customer_name text,
  p_customer_phone text,
  p_notes text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_appt public.appointments%rowtype;
  v_staff public.staff%rowtype;
  v_service public.services%rowtype;
  v_salon public.salons%rowtype;
  v_name text;
  v_phone text;
  v_notes text;
  v_local timestamp;
  v_date date;
  v_today date;
  v_start integer;
  v_end integer;
  v_dow integer;
  v_ends timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Giriş yapın' using errcode = '28000';
  end if;

  select * into v_appt from public.appointments where id = p_id and status = 'booked';
  if not found then
    raise exception 'Düzenlenecek randevu bulunamadı' using errcode = 'P0002';
  end if;
  if not public.can_manage_staff(v_appt.staff_id) or not public.can_manage_staff(p_staff_id) then
    raise exception 'Bu takvimi düzenleyemezsiniz' using errcode = '42501';
  end if;

  select * into v_salon from public.salons where id = v_appt.salon_id;
  select * into v_staff
  from public.staff
  where id = p_staff_id and salon_id = v_salon.id and active;
  if not found then
    raise exception 'Berber bulunamadı' using errcode = 'P0002';
  end if;
  select * into v_service
  from public.services
  where id = p_service_id and salon_id = v_salon.id and active;
  if not found then
    raise exception 'Hizmet bulunamadı' using errcode = 'P0002';
  end if;

  v_name := regexp_replace(trim(coalesce(p_customer_name, '')), '\s+', ' ', 'g');
  if char_length(v_name) < 2 or char_length(v_name) > 80 then
    raise exception 'Ad soyad 2 ile 80 karakter arasında olmalı' using errcode = '22023';
  end if;
  if p_customer_phone is null or btrim(p_customer_phone) = '' then
    v_phone := null;
  else
    v_phone := public.normalize_tr_mobile(p_customer_phone);
    if v_phone is null then
      raise exception 'Telefon boş bırakılabilir veya 05xx biçiminde olmalıdır' using errcode = '22023';
    end if;
  end if;
  v_notes := nullif(trim(coalesce(p_notes, '')), '');
  if v_notes is not null and char_length(v_notes) > 500 then
    raise exception 'Not 500 karakteri geçemez' using errcode = '22023';
  end if;

  v_local := p_starts_at at time zone v_salon.timezone;
  v_date := v_local::date;
  v_today := (now() at time zone v_salon.timezone)::date;
  if v_date < v_today or v_date > v_today + 60 then
    raise exception 'Tarih bugün ile 60 gün arasında olmalı' using errcode = '22023';
  end if;
  if date_trunc('minute', v_local) <> v_local then
    raise exception 'Geçersiz saat' using errcode = '22023';
  end if;
  v_start := extract(hour from v_local)::integer * 60 + extract(minute from v_local)::integer;
  if v_start % 15 <> 0 then
    raise exception 'Saat 15 dakikalık aralıklara uymalı' using errcode = '22023';
  end if;
  v_end := v_start + v_service.duration_minutes;
  v_dow := extract(dow from v_date)::integer;
  v_ends := p_starts_at + make_interval(mins => v_service.duration_minutes);

  if exists (
    select 1 from public.days_off d where d.staff_id = v_staff.id and d.off_date = v_date
  ) then
    raise exception 'Berber bu gün izinli' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.working_hours wh
    where wh.staff_id = v_staff.id
      and wh.day_of_week = v_dow
      and wh.start_minute <= v_start
      and wh.end_minute >= v_end
  ) then
    raise exception 'Seçilen saat çalışma saatlerinin dışında' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.staff_blocked_hours b
    where b.staff_id = v_staff.id
      and b.block_date = v_date
      and int4range(b.start_minute, b.end_minute, '[)') && int4range(v_start, v_end, '[)')
  ) then
    raise exception 'Bu saat personelin kapalı aralığına denk geliyor' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.appointments a
    where a.staff_id = v_staff.id
      and a.id <> v_appt.id
      and a.status <> 'cancelled'
      and tstzrange(a.starts_at, a.ends_at, '[)') && tstzrange(p_starts_at, v_ends, '[)')
  ) then
    raise exception 'Bu saat dolu' using errcode = '23P01';
  end if;

  if v_appt.starts_at is distinct from p_starts_at then
    delete from public.appointment_reminders where appointment_id = v_appt.id;
  end if;

  perform set_config('berber.reschedule', '1', true);
  update public.appointments
  set staff_id = v_staff.id,
      service_id = v_service.id,
      starts_at = p_starts_at,
      ends_at = v_ends,
      customer_name = v_name,
      customer_phone = v_phone,
      notes = v_notes
  where id = v_appt.id;
end;
$$;

revoke all on function public.reschedule_my_appointment(uuid, uuid, uuid, timestamptz) from public, anon;
revoke all on function public.update_salon_appointment(uuid, uuid, uuid, timestamptz, text, text, text) from public, anon;
grant execute on function public.reschedule_my_appointment(uuid, uuid, uuid, timestamptz) to authenticated;
grant execute on function public.update_salon_appointment(uuid, uuid, uuid, timestamptz, text, text, text) to authenticated;
