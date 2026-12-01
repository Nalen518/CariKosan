-- Schedules for JOB-01…04 (API_Contract.md §3.14): Supabase pg_cron + pg_net call the internal job
-- endpoints with `Authorization: Bearer ${CRON_SECRET}`.
--
-- No secret lives in this file. The app URL and the cron secret are read from Supabase Vault at
-- run time; until both are set the calls are skipped. Set them once per environment:
--   select vault.create_secret('https://<app domain>', 'app_base_url');
--   select vault.create_secret('<same value as CRON_SECRET>', 'cron_secret');

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

create or replace function private.call_job(p_path text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_base text;
  v_secret text;
begin
  select decrypted_secret into v_base from vault.decrypted_secrets where name = 'app_base_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'cron_secret';
  if coalesce(v_base, '') = '' or coalesce(v_secret, '') = '' then
    raise notice 'call_job %: vault secrets app_base_url / cron_secret are not set, skipped', p_path;
    return;
  end if;
  perform net.http_post(
    url := rtrim(v_base, '/') || p_path,
    body := '{}'::jsonb,
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret, 'Content-Type', 'application/json'),
    timeout_milliseconds := 60000
  );
end;
$$;
revoke execute on function private.call_job(text) from public, anon, authenticated;

-- cron.schedule with a job name replaces an existing job of that name, so this is re-runnable.
select cron.schedule('carikosan-viewing-reminders', '*/15 * * * *',
  $$select private.call_job('/api/v1/internal/jobs/viewing-reminders')$$);      -- JOB-01
select cron.schedule('carikosan-unconfirmed-viewings', '*/15 * * * *',
  $$select private.call_job('/api/v1/internal/jobs/unconfirmed-viewings')$$);   -- JOB-02
select cron.schedule('carikosan-storage-sweep', '0 20 * * *',
  $$select private.call_job('/api/v1/internal/jobs/storage-sweep')$$);          -- JOB-03, 03:00 WIB (20:00 UTC)
select cron.schedule('carikosan-complete-viewings', '*/15 * * * *',
  $$select private.call_job('/api/v1/internal/jobs/complete-viewings')$$);      -- JOB-04

-- Housekeeping for rate-limit windows and expired idempotency keys (§1.8, §1.9).
select cron.schedule('carikosan-prune-rate-limits', '30 20 * * *',
  $$select private.prune_rate_limits()$$);
