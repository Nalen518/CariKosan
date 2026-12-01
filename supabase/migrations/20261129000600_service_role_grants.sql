-- The service-role client (admin endpoints, jobs, OCR, ME-05; API_Contract.md §1.2) needs explicit
-- table privileges: this project does not grant new public tables to service_role by default.
-- It bypasses RLS, but not GRANTs.

grant usage on schema public, private to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Audit trail stays append-only even for the service role (FR-MOD-04).
revoke update, delete, truncate on public.audit_log from service_role;

-- Same for tables added by later migrations.
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;
