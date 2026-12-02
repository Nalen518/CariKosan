-- OI-7: AI query logs older than 90 days are deleted by private.prune_ai_logs() (daily cron).
-- Run with: npx supabase test db --linked
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
do $$
declare s text;
begin
  select n.nspname into s from pg_extension e join pg_namespace n on n.oid = e.extnamespace
  where e.extname = 'pgtap';
  perform set_config('search_path', format('%I, public, extensions', s), true);
end $$;
select plan(5);

insert into public.ai_query_logs (id, anon_session_id, endpoint, query_text, created_at) values
  ('00000000-0000-4000-8000-0000000000a1', gen_random_uuid(), 'search', 'old', now() - interval '91 days'),
  ('00000000-0000-4000-8000-0000000000a2', gen_random_uuid(), 'search', 'recent', now() - interval '89 days');
insert into public.ai_guest_blocks (anon_session_id, blocked_until, log_id, created_at)
values (gen_random_uuid(), now() - interval '84 days', '00000000-0000-4000-8000-0000000000a1', now() - interval '91 days');

select ok(private.prune_ai_logs() >= 1, 'prune deletes at least the old test log');
select is((select count(*)::int from public.ai_query_logs where id = '00000000-0000-4000-8000-0000000000a1'), 0, 'log older than 90 days is gone');
select is((select count(*)::int from public.ai_query_logs where id = '00000000-0000-4000-8000-0000000000a2'), 1, 'log inside 90 days is kept');
select is((select count(*)::int from public.ai_guest_blocks where log_id is null and blocked_until < now() - interval '80 days'), 1, 'expired guest block keeps its row, loses the log link');
select is((select count(*)::int from cron.job where jobname = 'carikosan-prune-ai-logs'), 1, 'daily job is scheduled');

select * from finish();
rollback;
