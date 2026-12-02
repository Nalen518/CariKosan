-- Security fix (Nalen's audit, issue #5 item 3): chat messages and reports are written only by the
-- API. Logged-in users could insert into these tables directly with the public anon key and their
-- own token, which skipped the contact-detail flag (D-8: contains_contact) and the API rate limits
-- (§1.9). The API now inserts with the service role after its checks; reads still go through RLS,
-- so Realtime (§5) is unchanged.

revoke insert on public.inquiry_messages from authenticated, anon;
drop policy if exists inquiry_messages_insert on public.inquiry_messages;

revoke insert on public.reports from authenticated, anon;
drop policy if exists reports_insert_tenant on public.reports;
