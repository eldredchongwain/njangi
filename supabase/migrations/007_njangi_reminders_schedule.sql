-- Daily reminders: a pg_cron job calls the nj-reminders edge function at 08:00 UTC (09:00 in Cameroon).
-- Secrets live in Supabase Vault (never in this repo):
--   nj_cron_secret, nj_reminders_url, nj_vapid_public, nj_vapid_private, nj_vapid_subject
-- Create them once with:  select vault.create_secret('<value>', '<name>');
create extension if not exists pg_net with schema extensions;

-- The edge function reads its settings through this server-only function.
create or replace function public.nj_server_secrets() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform nj_require(coalesce(auth.role(),'') = 'service_role', 'service_only');
  return (select coalesce(jsonb_object_agg(name, decrypted_secret), '{}') from vault.decrypted_secrets where name like 'nj\_%');
end $$;
revoke execute on function public.nj_server_secrets() from public, anon, authenticated;
grant execute on function public.nj_server_secrets() to service_role;

select cron.unschedule('nj-daily-reminders') where exists (select 1 from cron.job where jobname = 'nj-daily-reminders');
select cron.schedule('nj-daily-reminders', '0 8 * * *', $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'nj_reminders_url'),
    headers := jsonb_build_object('Content-Type', 'application/json',
                                  'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'nj_cron_secret')),
    body := '{}'::jsonb)
$job$);
