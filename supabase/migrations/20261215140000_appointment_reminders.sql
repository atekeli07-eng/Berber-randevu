-- Giriş yapmış müşterinin randevu hatırlatması. SMS yoktur.
-- Konuk web randevusunda customer_id boştur; bu yüzden hatırlatma seçilmez.

create table public.customer_push_tokens (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers (id) on delete cascade,
  expo_push_token text not null,
  created_at timestamptz not null default now(),
  constraint customer_push_tokens_token_key unique (expo_push_token)
);

create index customer_push_tokens_customer_idx on public.customer_push_tokens (customer_id);

create table public.appointment_reminders (
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  kind text not null,
  sent_at timestamptz not null default now(),
  primary key (appointment_id, kind),
  constraint appointment_reminders_kind_check check (kind in ('day', 'hour'))
);

alter table public.customer_push_tokens enable row level security;
alter table public.appointment_reminders enable row level security;

create policy customer_push_tokens_self on public.customer_push_tokens
  for all to authenticated
  using ((select auth.uid()) = customer_id)
  with check ((select auth.uid()) = customer_id);

grant select, insert, update, delete on public.customer_push_tokens to authenticated;
revoke all on public.appointment_reminders from anon, authenticated;

-- Zamanı gelen hatırlatmalar. Yalnızca zamanlanmış iş çağırır.
create function public.list_due_reminders(p_now timestamptz default now())
returns table (
  appointment_id uuid,
  kind text,
  expo_push_token text,
  customer_name text,
  salon_name text,
  service_name text,
  starts_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select a.id, due.kind, t.expo_push_token, c.name, s.name, sv.name, a.starts_at
  from public.appointments a
  join public.customers c on c.id = a.customer_id
  join public.salons s on s.id = a.salon_id
  left join public.services sv on sv.id = a.service_id
  join public.customer_push_tokens t on t.customer_id = c.id
  join lateral (
    select kind
    from (
      values
        ('day'::text, a.starts_at - interval '24 hours', a.starts_at - interval '2 hours'),
        ('hour'::text, a.starts_at - interval '1 hour', a.starts_at)
    ) as window(kind, opens_at, closes_at)
    where p_now >= window.opens_at
      and p_now < window.closes_at
  ) due on true
  where a.status = 'booked'
    and a.starts_at > p_now
    and not exists (
      select 1
      from public.appointment_reminders r
      where r.appointment_id = a.id
        and r.kind = due.kind
    );
$$;

create function public.mark_reminder_sent(p_appointment_id uuid, p_kind text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_kind not in ('day', 'hour') then
    raise exception 'Geçersiz hatırlatma' using errcode = '22023';
  end if;
  insert into public.appointment_reminders (appointment_id, kind)
  values (p_appointment_id, p_kind)
  on conflict do nothing;
end;
$$;

revoke all on function public.list_due_reminders(timestamptz) from public, anon, authenticated;
revoke all on function public.mark_reminder_sent(uuid, text) from public, anon, authenticated;
