-- Hatırlatma zamanlayıcısı üretimde uygulanmış durumda. Bu dosya yeniden çalıştırılabilir.
-- Cron işi ve sır değeri kasada durur; repoda yoktur.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

grant execute on function public.list_due_reminders(timestamptz) to service_role;
grant execute on function public.mark_reminder_sent(uuid, text) to service_role;

create or replace function public.check_cron_secret(p_secret text) returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets
    where name = 'send_reminders_cron_secret' and decrypted_secret = p_secret);
$$;

revoke all on function public.check_cron_secret(text) from public, anon, authenticated;
grant execute on function public.check_cron_secret(text) to service_role;
