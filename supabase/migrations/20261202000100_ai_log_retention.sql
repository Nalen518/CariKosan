-- OI-7 (decided by Nalen, 2 Dec 2026): AI query logs are kept for 90 days, then deleted by a daily job.
-- A guest block (ADM-09) lasts 7 days, so any block that still points at a log this old has long
-- expired; its log reference is cleared first so the delete is not stopped by the foreign key.

create or replace function private.prune_ai_logs()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cutoff timestamptz := now() - interval '90 days';
  v_deleted integer;
begin
  update public.ai_guest_blocks b
     set log_id = null
    from public.ai_query_logs l
   where b.log_id = l.id
     and l.created_at < v_cutoff;

  delete from public.ai_query_logs where created_at < v_cutoff;
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;
revoke execute on function private.prune_ai_logs() from public, anon, authenticated;

-- 03:40 WIB (20:40 UTC), after the storage sweep and the rate-limit prune. Re-runnable.
select cron.schedule('carikosan-prune-ai-logs', '40 20 * * *',
  $$select private.prune_ai_logs()$$);
