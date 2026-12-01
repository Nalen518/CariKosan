-- Row Level Security on every table (NFR-SEC-02) + column-level grants.
-- Route Handlers use the session client (RLS applies) by default; the service-role client
-- (bypasses RLS) is used only for admin endpoints, jobs, OCR and storage signing (§1.2).

grant usage on schema private to anon, authenticated;
grant execute on function private.is_admin(), private.my_role(), private.can_write() to anon, authenticated;

-- Helpers that must not be called directly by clients.
revoke execute on function public.hit_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;
revoke execute on function public.choose_role(public.app_role) from public, anon;
grant execute on function public.choose_role(public.app_role) to authenticated;

alter table public.profiles enable row level security;
alter table public.campuses enable row level security;
alter table public.areas enable row level security;
alter table public.listings enable row level security;
alter table public.listing_photos enable row level security;
alter table public.owner_availability enable row level security;
alter table public.inquiries enable row level security;
alter table public.viewings enable row level security;
alter table public.reviews enable row level security;
alter table public.favorites enable row level security;
alter table public.inquiry_messages enable row level security;
alter table public.inquiry_reads enable row level security;
alter table public.reports enable row level security;
alter table public.owner_verifications enable row level security;
alter table public.ai_query_logs enable row level security;
alter table public.ai_guest_blocks enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_log enable row level security;
alter table public.rate_limits enable row level security;
alter table public.idempotency_keys enable row level security;

-- Start from nothing for client roles, then grant exactly what the API needs.
revoke all on all tables in schema public from anon, authenticated;

-- ---------------------------------------------------------------------------
-- profiles: own row only. Other users see public.profile_cards instead.
-- ---------------------------------------------------------------------------
grant select on public.profiles to authenticated;
grant update (display_name, phone, notification_prefs) on public.profiles to authenticated;
grant select on public.profile_cards to anon, authenticated;

create policy profiles_select_own on public.profiles
  for select to authenticated using (id = auth.uid() or private.is_admin());
create policy profiles_update_own on public.profiles
  for update to authenticated using (id = auth.uid() and deleted_at is null)
  with check (id = auth.uid());

-- ---------------------------------------------------------------------------
-- Reference data: public read
-- ---------------------------------------------------------------------------
grant select on public.campuses, public.areas to anon, authenticated;
create policy campuses_read on public.campuses for select to anon, authenticated using (true);
create policy areas_read on public.areas for select to anon, authenticated using (true);

-- ---------------------------------------------------------------------------
-- listings: public sees active only (BR-02); owners see and edit their own.
-- ---------------------------------------------------------------------------
grant select on public.listings to anon, authenticated;
grant insert (
  owner_id, kos_name, title, description, area_id, address, location, gender, total_rooms,
  available_rooms, rent, electricity_mode, electricity_amount, water_mode, water_amount,
  wifi_mode, wifi_amount, cleaning_mode, cleaning_amount, deposit, facilities,
  cooking_allowed, curfew, guest_policy, pets_allowed
) on public.listings to authenticated;
grant update (
  status, kos_name, title, description, area_id, address, location, gender, total_rooms,
  available_rooms, rent, electricity_mode, electricity_amount, water_mode, water_amount,
  wifi_mode, wifi_amount, cleaning_mode, cleaning_amount, deposit, facilities,
  cooking_allowed, curfew, guest_policy, pets_allowed
) on public.listings to authenticated;

create policy listings_read on public.listings
  for select to anon, authenticated
  using (status = 'active' or owner_id = auth.uid() or private.is_admin());
create policy listings_insert_owner on public.listings
  for insert to authenticated
  with check (owner_id = auth.uid() and private.my_role() = 'owner' and private.can_write());
create policy listings_update_owner on public.listings
  for update to authenticated
  using (owner_id = auth.uid() and private.my_role() = 'owner')
  with check (owner_id = auth.uid());

-- ---------------------------------------------------------------------------
-- listing_photos: approved photos of active listings are public (FR-LST-04).
-- ---------------------------------------------------------------------------
grant select on public.listing_photos to anon, authenticated;
grant insert (listing_id, storage_path, sort_order) on public.listing_photos to authenticated;
grant update (sort_order) on public.listing_photos to authenticated;
grant delete on public.listing_photos to authenticated;

create policy listing_photos_read on public.listing_photos
  for select to anon, authenticated
  using (
    (approved and exists (select 1 from public.listings l where l.id = listing_id and l.status = 'active'))
    or exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid())
    or private.is_admin()
  );
create policy listing_photos_write_owner on public.listing_photos
  for all to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid()))
  with check (
    exists (select 1 from public.listings l where l.id = listing_id and l.owner_id = auth.uid())
    and private.my_role() = 'owner'
  );

-- ---------------------------------------------------------------------------
-- owner_availability: weekly hours are not personal data; VW-01 is public.
-- ---------------------------------------------------------------------------
grant select on public.owner_availability to anon, authenticated;
grant insert (owner_id, slot_minutes, weekly, blocked_dates) on public.owner_availability to authenticated;
grant update (slot_minutes, weekly, blocked_dates) on public.owner_availability to authenticated;

create policy owner_availability_read on public.owner_availability
  for select to anon, authenticated using (true);
create policy owner_availability_write_own on public.owner_availability
  for insert to authenticated
  with check (owner_id = auth.uid() and private.my_role() = 'owner');
create policy owner_availability_update_own on public.owner_availability
  for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- ---------------------------------------------------------------------------
-- viewings: participants only (+ admin read).
-- ---------------------------------------------------------------------------
grant select on public.viewings to authenticated;
grant insert (listing_id, tenant_id, start_at, end_at, note, inquiry_id) on public.viewings to authenticated;
grant update (
  status, start_at, end_at, pending_reschedule, cancel_reason, cancelled_by,
  stay_confirmed, stay_from, stay_to
) on public.viewings to authenticated;

create policy viewings_read on public.viewings
  for select to authenticated
  using (tenant_id = auth.uid() or owner_id = auth.uid() or private.is_admin());
create policy viewings_insert_tenant on public.viewings
  for insert to authenticated
  with check (tenant_id = auth.uid() and private.my_role() = 'tenant' and private.can_write());
create policy viewings_update_participant on public.viewings
  for update to authenticated
  using (tenant_id = auth.uid() or owner_id = auth.uid())
  with check (tenant_id = auth.uid() or owner_id = auth.uid());

-- Busy times for VW-01 slot generation, without revealing who booked (no identities returned).
create or replace function public.owner_busy_times(p_owner uuid, p_from timestamptz, p_to timestamptz)
returns table (start_at timestamptz, end_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select v.start_at, v.end_at from public.viewings v
  where v.owner_id = p_owner
    and v.status in ('requested', 'confirmed')
    and v.start_at < p_to and v.end_at > p_from;
$$;
grant execute on function public.owner_busy_times(uuid, timestamptz, timestamptz) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- reviews: published are public (BR-04); authors see their own.
-- ---------------------------------------------------------------------------
grant select on public.reviews to anon, authenticated;
grant insert (listing_id, tenant_id, viewing_id, rating, text) on public.reviews to authenticated;

create policy reviews_read on public.reviews
  for select to anon, authenticated
  using (status = 'published' or tenant_id = auth.uid() or private.is_admin());
create policy reviews_insert_tenant on public.reviews
  for insert to authenticated
  with check (tenant_id = auth.uid() and private.my_role() = 'tenant' and private.can_write());

-- ---------------------------------------------------------------------------
-- favorites: own only (tenant).
-- ---------------------------------------------------------------------------
grant select, insert, delete on public.favorites to authenticated;
create policy favorites_own on public.favorites
  for all to authenticated
  using (tenant_id = auth.uid())
  with check (tenant_id = auth.uid() and private.my_role() = 'tenant');

-- ---------------------------------------------------------------------------
-- inquiries + messages + reads: participants only (Realtime relies on this, §5).
-- ---------------------------------------------------------------------------
grant select on public.inquiries to authenticated;
grant insert (listing_id, tenant_id) on public.inquiries to authenticated;

create policy inquiries_read on public.inquiries
  for select to authenticated
  using (tenant_id = auth.uid() or owner_id = auth.uid() or private.is_admin());
create policy inquiries_insert_tenant on public.inquiries
  for insert to authenticated
  with check (tenant_id = auth.uid() and private.my_role() = 'tenant' and private.can_write());

create or replace function private.is_inquiry_participant(p_inquiry uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.inquiries i
    where i.id = p_inquiry and (i.tenant_id = auth.uid() or i.owner_id = auth.uid())
  );
$$;
grant execute on function private.is_inquiry_participant(uuid) to authenticated;

grant select on public.inquiry_messages to authenticated;
grant insert (inquiry_id, sender_id, body, contains_contact) on public.inquiry_messages to authenticated;

create policy inquiry_messages_read on public.inquiry_messages
  for select to authenticated
  using (private.is_inquiry_participant(inquiry_id) or private.is_admin());
create policy inquiry_messages_insert on public.inquiry_messages
  for insert to authenticated
  with check (sender_id = auth.uid() and private.is_inquiry_participant(inquiry_id) and private.can_write());

grant select, insert, update (last_read_at) on public.inquiry_reads to authenticated;
create policy inquiry_reads_own on public.inquiry_reads
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and private.is_inquiry_participant(inquiry_id));

-- ---------------------------------------------------------------------------
-- reports: tenants open and read their own; admins resolve via service role.
-- ---------------------------------------------------------------------------
grant select on public.reports to authenticated;
grant insert (reporter_id, target_type, target_id, reason, details) on public.reports to authenticated;

create policy reports_read on public.reports
  for select to authenticated using (reporter_id = auth.uid() or private.is_admin());
create policy reports_insert_tenant on public.reports
  for insert to authenticated
  with check (reporter_id = auth.uid() and private.my_role() = 'tenant' and private.can_write());

-- ---------------------------------------------------------------------------
-- owner_verifications: owners see their own status only. NIK/name/DOB/path/confidence are never
-- granted to client roles (FR-VER-07); ADM-04 reads them with the service role.
-- Rows are written by VER-02 / ADM-05 with the service role.
-- ---------------------------------------------------------------------------
grant select (id, owner_id, status, ocr_status, submitted_at, decided_at, rationale)
  on public.owner_verifications to authenticated;
create policy owner_verifications_read_own on public.owner_verifications
  for select to authenticated using (owner_id = auth.uid());

-- ---------------------------------------------------------------------------
-- ai_query_logs: write-only for the caller (FR-AILOG-01); admins read via service role.
-- ---------------------------------------------------------------------------
grant insert (
  user_id, anon_session_id, ip_hash, endpoint, query_text, response_text, response_type,
  parsed_filters, result_ids, classification, flag_reasons, model, latency_ms
) on public.ai_query_logs to anon, authenticated;
create policy ai_query_logs_insert on public.ai_query_logs
  for insert to anon, authenticated
  with check (
    (auth.uid() is not null and user_id = auth.uid())
    or (auth.uid() is null and user_id is null and anon_session_id is not null)
  );
-- ai_guest_blocks: service role only (no grants, no policies).

-- ---------------------------------------------------------------------------
-- notifications: own only; users can only flip read_at (NTF-02/03).
-- ---------------------------------------------------------------------------
grant select, update (read_at) on public.notifications to authenticated;
create policy notifications_own_read on public.notifications
  for select to authenticated using (user_id = auth.uid());
create policy notifications_own_update on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- audit_log, rate_limits, idempotency_keys: service role only.
-- ---------------------------------------------------------------------------
revoke update, delete, truncate on public.audit_log from service_role;
