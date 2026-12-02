-- JOB-05 (FR-NOTIF-02): send notification emails every 5 minutes through the app's internal job
-- endpoint, the same way as JOB-01…04 (private.call_job reads app_base_url / cron_secret from Vault
-- and skips the call until both are set). Re-runnable.
select cron.schedule('carikosan-send-emails', '*/5 * * * *',
  $$select private.call_job('/api/v1/internal/jobs/send-emails')$$);

-- The job looks up recent notifications that still need an email decision.
create index if not exists notifications_email_pending_idx
  on public.notifications (created_at)
  where email_sent_at is null;
