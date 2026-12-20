-- Anlık randevu bildirimi. Salon sahibi, personel ve müşteri Expo anahtarını
-- user_push_tokens tablosuna yazar. customer_push_tokens hatırlatma için durur.
-- Üretimde bu dosyayı db push ile elle çalıştırmayın; main dalındaki GitHub Action yollar.

create table public.user_push_tokens (
  user_id uuid not null references auth.users (id) on delete cascade,
  expo_push_token text not null,
  platform text not null default 'unknown',
  updated_at timestamptz not null default now(),
  primary key (user_id, expo_push_token),
  constraint user_push_tokens_platform_check check (platform in ('ios', 'android', 'unknown')),
  constraint user_push_tokens_token_check check (char_length(trim(expo_push_token)) between 8 and 200)
);

alter table public.user_push_tokens enable row level security;

create policy user_push_tokens_select_own on public.user_push_tokens
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy user_push_tokens_insert_own on public.user_push_tokens
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy user_push_tokens_update_own on public.user_push_tokens
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy user_push_tokens_delete_own on public.user_push_tokens
  for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.user_push_tokens to authenticated;
grant select, insert, update, delete on public.user_push_tokens to service_role;
revoke all on public.user_push_tokens from anon;

create table public.appointment_push_log (
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  event text not null,
  sent_at timestamptz not null default now(),
  primary key (appointment_id, event),
  constraint appointment_push_log_event_check check (
    event in ('created', 'confirmed', 'cancelled_by_salon', 'cancelled_by_customer')
  )
);

alter table public.appointment_push_log enable row level security;

revoke all on public.appointment_push_log from public, anon, authenticated;
grant select, insert, update, delete on public.appointment_push_log to service_role;

-- Konuk iptalinde bildirim için randevu kimliği gerekir. Jeton zaten kaydı açar.
create or replace function public.get_public_appointment(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_row record;
begin
  if p_token is null or char_length(p_token) < 20 then
    return null;
  end if;
  select
    a.id, a.starts_at, a.ends_at, a.status, a.customer_name,
    s.name as salon_name, s.cancellation_cutoff_hours, s.timezone,
    st.name as staff_name, sv.name as service_name
  into v_row
  from public.appointments a
  join public.salons s on s.id = a.salon_id
  join public.staff st on st.id = a.staff_id
  left join public.services sv on sv.id = a.service_id
  where a.manage_token = p_token
    and a.status <> 'blocked';
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'id', v_row.id,
    'starts_at', v_row.starts_at,
    'ends_at', v_row.ends_at,
    'status', v_row.status,
    'customer_name', v_row.customer_name,
    'salon_name', v_row.salon_name,
    'staff_name', v_row.staff_name,
    'service_name', v_row.service_name,
    'timezone', v_row.timezone,
    'cancellation_cutoff_hours', v_row.cancellation_cutoff_hours
  );
end;
$$;
