-- Geçmiş veya iptal randevuyu listeden gizlemek.
-- Satır silinmez: diğer tarafın geçmişi, rapor ve bildirim bağları durur.
-- Müşteri gizlemesi salon listesini, salon gizlemesi müşteri listesini etkilemez.
-- Şemada durumlar booked, done, cancelled, blocked. completed / no_show yoktur.

alter table public.appointments
  add column hidden_by_customer_at timestamptz,
  add column hidden_by_salon_at timestamptz;

comment on column public.appointments.hidden_by_customer_at is
  'Müşteri bu randevuyu kendi listesinden gizledi. Satır durur.';
comment on column public.appointments.hidden_by_salon_at is
  'Salon bu randevuyu kendi listesinden gizledi. Satır durur.';

create index appointments_customer_visible_idx
  on public.appointments (customer_id, starts_at desc)
  where customer_id is not null
    and hidden_by_customer_at is null;

create index appointments_salon_visible_idx
  on public.appointments (salon_id, starts_at)
  where hidden_by_salon_at is null;

-- İstemci gizleme sütununu doğrudan yazamaz. RPC SECURITY DEFINER ile yazar.
revoke update (hidden_by_customer_at, hidden_by_salon_at) on public.appointments from authenticated;

create or replace function public.guard_appointment_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reschedule boolean := coalesce(current_setting('berber.reschedule', true), '') = '1';
  v_hide boolean := coalesce(current_setting('berber.hide_appointment', true), '') = '1';
begin
  if new.salon_id is distinct from old.salon_id
    or new.created_at is distinct from old.created_at
    or new.manage_token is distinct from old.manage_token
  then
    raise exception 'Randevu kaydı değiştirilemez';
  end if;

  if not v_hide and (
    new.hidden_by_customer_at is distinct from old.hidden_by_customer_at
    or new.hidden_by_salon_at is distinct from old.hidden_by_salon_at
  ) then
    raise exception 'Randevu gizleme yalnızca listeden silme ile yapılır';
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

create function public.appointment_is_hideable(p_status text, p_starts_at timestamptz)
returns boolean
language sql
stable
as $$
  select p_status = 'cancelled'
      or p_status = 'done'
      or p_starts_at < now();
$$;

revoke all on function public.appointment_is_hideable(text, timestamptz) from public, anon, authenticated;

create function public.hide_appointment_for_customer(p_appointment_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_appt public.appointments%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Giriş yapın' using errcode = '28000';
  end if;
  if not exists (select 1 from public.customers where id = auth.uid()) then
    raise exception 'Bu hesap müşteri hesabı değil' using errcode = '42501';
  end if;

  select * into v_appt
  from public.appointments
  where id = p_appointment_id
    and customer_id = auth.uid();
  if not found then
    raise exception 'Randevu bulunamadı' using errcode = 'P0002';
  end if;

  if v_appt.hidden_by_customer_at is not null then
    return;
  end if;

  if not public.appointment_is_hideable(v_appt.status, v_appt.starts_at) then
    raise exception 'Yaklaşan aktif randevu silinemez, önce iptal edin.' using errcode = '22023';
  end if;

  perform set_config('berber.hide_appointment', '1', true);
  update public.appointments
  set hidden_by_customer_at = now()
  where id = v_appt.id;
end;
$$;

create function public.hide_appointment_for_salon(p_appointment_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_appt public.appointments%rowtype;
  v_allowed boolean;
begin
  if auth.uid() is null then
    raise exception 'Giriş yapın' using errcode = '28000';
  end if;

  select * into v_appt
  from public.appointments
  where id = p_appointment_id;
  if not found then
    raise exception 'Randevu bulunamadı' using errcode = 'P0002';
  end if;

  v_allowed := public.is_salon_owner(v_appt.salon_id)
    or exists (
      select 1
      from public.staff s
      where s.salon_id = v_appt.salon_id
        and s.user_id = auth.uid()
    );
  if not v_allowed then
    raise exception 'Randevu bulunamadı' using errcode = 'P0002';
  end if;

  if v_appt.hidden_by_salon_at is not null then
    return;
  end if;

  if not public.appointment_is_hideable(v_appt.status, v_appt.starts_at) then
    raise exception 'Yaklaşan aktif randevu silinemez, önce iptal edin.' using errcode = '22023';
  end if;

  perform set_config('berber.hide_appointment', '1', true);
  update public.appointments
  set hidden_by_salon_at = now()
  where id = v_appt.id;
end;
$$;

revoke all on function public.hide_appointment_for_customer(uuid) from public, anon;
revoke all on function public.hide_appointment_for_salon(uuid) from public, anon;
grant execute on function public.hide_appointment_for_customer(uuid) to authenticated;
grant execute on function public.hide_appointment_for_salon(uuid) to authenticated;
