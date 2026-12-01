-- Helpers, signup trigger and guard triggers.
-- Route Handlers do the friendly checks (and return the contract's error codes); these triggers are
-- the safety net so a direct PostgREST call can't skip a business rule (NFR-SEC-02).
-- Errors raised here use SQLSTATE P0001 with the contract code as the message (e.g. 'INVALID_STATE').

-- ---------------------------------------------------------------------------
-- Caller helpers
-- ---------------------------------------------------------------------------

-- True for the service-role client, migrations and SECURITY DEFINER helpers owned by postgres.
create or replace function private.is_service()
returns boolean
language sql
stable
set search_path = ''
as $$
  select current_user in ('service_role', 'postgres', 'supabase_admin');
$$;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin' and p.deleted_at is null
  );
$$;

-- Role of the caller, but only once they have chosen it (ME-03 gate).
create or replace function private.my_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role from public.profiles p
  where p.id = auth.uid() and p.role_chosen and p.deleted_at is null;
$$;

-- BR-06 / D-2: restricted and suspended users cannot do the gated write actions.
create or replace function private.can_write()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role_chosen and p.deleted_at is null
      and p.status in ('active', 'warned')
  );
$$;

create or replace function private.raise_code(code text, detail text default null)
returns void
language plpgsql
as $$
begin
  raise exception using errcode = 'P0001', message = code, detail = coalesce(detail, code);
end;
$$;

create or replace function private.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Signup: create the profile row (API_Contract.md §1.3, FR-AUTH-02/03)
-- ---------------------------------------------------------------------------

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested text := new.raw_user_meta_data ->> 'role';
  chosen boolean;
  r public.app_role;
begin
  if requested is null then
    r := 'tenant';      -- Google sign-up: picks the role on onboarding (ME-03)
    chosen := false;
  elsif requested in ('tenant', 'owner') then
    r := requested::public.app_role;
    chosen := true;
  else
    -- Never allow self-assigning admin (or anything else) at signup.
    raise exception using errcode = 'P0001', message = 'VALIDATION_FAILED', detail = 'invalid role';
  end if;

  insert into public.profiles (id, role, role_chosen, display_name)
  values (
    new.id,
    r,
    chosen,
    left(coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
      split_part(new.email, '@', 1)
    ), 80)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ME-03: one-time role pick after Google sign-up.
create or replace function public.choose_role(p_role public.app_role)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  result public.profiles;
begin
  if auth.uid() is null then
    perform private.raise_code('UNAUTHENTICATED');
  end if;
  if p_role not in ('tenant', 'owner') then
    perform private.raise_code('VALIDATION_FAILED', 'role must be tenant or owner');
  end if;
  update public.profiles
     set role = p_role, role_chosen = true
   where id = auth.uid() and not role_chosen and deleted_at is null
  returning * into result;
  if result.id is null then
    perform private.raise_code('INVALID_STATE', 'role already chosen');
  end if;
  return result;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profiles guard: users may only change display_name, phone, notification_prefs (ME-02).
-- Column grants enforce this too (see RLS migration); this also covers choose_role.
-- ---------------------------------------------------------------------------

create or replace function private.profiles_guard()
returns trigger
language plpgsql
as $$
begin
  if private.is_service() then
    return new;
  end if;
  if new.id is distinct from old.id
     or new.status is distinct from old.status
     or new.verified is distinct from old.verified
     or new.verified_at is distinct from old.verified_at
     or new.deleted_at is distinct from old.deleted_at
     or new.role is distinct from old.role
     or new.role_chosen is distinct from old.role_chosen then
    perform private.raise_code('FORBIDDEN', 'field cannot be changed');
  end if;
  return new;
end;
$$;

create trigger profiles_guard before update on public.profiles
  for each row execute function private.profiles_guard();
create trigger profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Listings guard (FR-OWN-03/04/05, OWN-05/06 state rules)
-- ---------------------------------------------------------------------------

create or replace function private.listing_photo_count(p_listing uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int from public.listing_photos where listing_id = p_listing;
$$;

create or replace function private.listings_guard()
returns trigger
language plpgsql
as $$
declare
  content_changed boolean;
begin
  if private.is_service() then
    if tg_op = 'UPDATE' and new.status = 'pending_review' and old.status <> 'pending_review' then
      new.submitted_at := now();
    end if;
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- OWN-02: always created as a draft by the caller.
    new.status := 'draft';
    new.moderation_note := null;
    new.submitted_at := null;
    new.rating_avg := null;
    new.rating_count := 0;
    return new;
  end if;

  if new.owner_id is distinct from old.owner_id
     or new.rating_avg is distinct from old.rating_avg
     or new.rating_count is distinct from old.rating_count
     or new.moderation_note is distinct from old.moderation_note
     or new.submitted_at is distinct from old.submitted_at
     or new.created_at is distinct from old.created_at then
    perform private.raise_code('FORBIDDEN', 'field cannot be changed');
  end if;

  if new.status is distinct from old.status then
    if not (
      (old.status in ('draft', 'rejected') and new.status = 'pending_review')   -- OWN-05
      or (old.status = 'active' and new.status = 'inactive')                     -- OWN-06
      or (old.status = 'inactive' and new.status = 'active')                     -- OWN-06
    ) then
      perform private.raise_code('INVALID_STATE', format('%s -> %s not allowed', old.status, new.status));
    end if;
  end if;

  -- Re-moderation rule (API_Contract.md OWN-04): content edits on an active listing.
  -- Photos are handled by the listing_photos trigger. availableRooms alone does not count.
  if old.status = 'active' and new.status = 'active' then
    content_changed :=
      (new.rent, new.electricity_mode, new.electricity_amount, new.water_mode, new.water_amount,
       new.wifi_mode, new.wifi_amount, new.cleaning_mode, new.cleaning_amount, new.deposit)
        is distinct from
      (old.rent, old.electricity_mode, old.electricity_amount, old.water_mode, old.water_amount,
       old.wifi_mode, old.wifi_amount, old.cleaning_mode, old.cleaning_amount, old.deposit)
      or new.title is distinct from old.title
      or new.description is distinct from old.description
      or new.facilities is distinct from old.facilities
      or (new.cooking_allowed, new.curfew, new.guest_policy, new.pets_allowed)
           is distinct from (old.cooking_allowed, old.curfew, old.guest_policy, old.pets_allowed)
      or new.gender is distinct from old.gender
      or not extensions.st_equals(new.location::extensions.geometry, old.location::extensions.geometry)
      or new.address is distinct from old.address;
    if content_changed then
      new.status := 'pending_review';
    end if;
  end if;

  if new.status = 'pending_review' and old.status <> 'pending_review' then
    -- OWN-05: at least 3 photos (FR-OWN-03). Missing fields are caught by complete_unless_draft.
    if private.listing_photo_count(new.id) < 3 then
      perform private.raise_code('NOT_ELIGIBLE', 'a listing needs at least 3 photos');
    end if;
    new.submitted_at := now();
    new.moderation_note := null;
  end if;

  return new;
end;
$$;

create trigger listings_guard before insert or update on public.listings
  for each row execute function private.listings_guard();
create trigger listings_updated_at before update on public.listings
  for each row execute function private.set_updated_at();

-- Photos: only admins approve; adding/removing a photo on an active listing re-moderates it;
-- max 20 per listing (OWN-08).
create or replace function private.listing_photos_guard()
returns trigger
language plpgsql
as $$
declare
  listing_id_ uuid := coalesce(new.listing_id, old.listing_id);
begin
  if private.is_service() then
    return coalesce(new, old);
  end if;

  if tg_op = 'INSERT' then
    new.approved := false;
    if private.listing_photo_count(new.listing_id) >= 20 then
      perform private.raise_code('VALIDATION_FAILED', 'max 20 photos per listing');
    end if;
  elsif tg_op = 'UPDATE' then
    if new.approved is distinct from old.approved
       or new.listing_id is distinct from old.listing_id
       or new.storage_path is distinct from old.storage_path then
      perform private.raise_code('FORBIDDEN', 'field cannot be changed');
    end if;
    return new;
  end if;

  -- INSERT or DELETE: send an active listing back to moderation.
  perform private.remoderate_listing(listing_id_);
  return coalesce(new, old);
end;
$$;

create or replace function private.remoderate_listing(p_listing uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.listings set status = 'pending_review'
  where id = p_listing and status = 'active';
$$;

create trigger listing_photos_guard before insert or update or delete on public.listing_photos
  for each row execute function private.listing_photos_guard();

-- ---------------------------------------------------------------------------
-- Ratings (FR-REV-05): only published reviews count.
-- ---------------------------------------------------------------------------

create or replace function private.refresh_listing_rating()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  lid uuid := coalesce(new.listing_id, old.listing_id);
begin
  update public.listings l
     set rating_avg = s.avg, rating_count = s.cnt
    from (
      select round(avg(rating)::numeric, 2) as avg, count(*)::int as cnt
      from public.reviews where listing_id = lid and status = 'published'
    ) s
   where l.id = lid;
  return null;
end;
$$;

create trigger reviews_refresh_rating after insert or update or delete on public.reviews
  for each row execute function private.refresh_listing_rating();

-- ---------------------------------------------------------------------------
-- Viewings guard (VW-02…VW-10 state machine, API_Contract.md §3.7)
-- ---------------------------------------------------------------------------

create or replace function private.viewing_listing_owner(p_listing uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select owner_id from public.listings where id = p_listing and status = 'active';
$$;

create or replace function private.owner_slot_minutes(p_owner uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select slot_minutes from public.owner_availability where owner_id = p_owner), 30);
$$;

create or replace function private.viewings_guard()
returns trigger
language plpgsql
as $$
declare
  me uuid := auth.uid();
  is_owner boolean;
  is_tenant boolean;
  proposer text;
begin
  if private.is_service() then
    if tg_op = 'UPDATE' and new.start_at is distinct from old.start_at then
      new.reminder_24h_sent_at := null;
      new.reminder_2h_sent_at := null;
      new.unconfirmed_alert_sent_at := null;
    end if;
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.owner_id := private.viewing_listing_owner(new.listing_id);
    if new.owner_id is null then
      perform private.raise_code('NOT_FOUND', 'listing not active');
    end if;
    if new.owner_id = new.tenant_id then
      perform private.raise_code('FORBIDDEN', 'cannot book own listing');
    end if;
    new.end_at := new.start_at + make_interval(mins => private.owner_slot_minutes(new.owner_id));
    new.status := 'requested';
    new.pending_reschedule := null;
    new.cancel_reason := null;
    new.cancelled_by := null;
    new.stay_confirmed := false;
    new.stay_from := null;
    new.stay_to := null;
    new.completed_at := null;
    new.reminder_24h_sent_at := null;
    new.reminder_2h_sent_at := null;
    new.unconfirmed_alert_sent_at := null;
    return new;
  end if;

  is_owner := me = old.owner_id;
  is_tenant := me = old.tenant_id;
  if not (is_owner or is_tenant) then
    perform private.raise_code('FORBIDDEN');
  end if;

  if (new.listing_id, new.tenant_id, new.owner_id, new.inquiry_id, new.note, new.created_at,
      new.completed_at, new.reminder_24h_sent_at, new.reminder_2h_sent_at, new.unconfirmed_alert_sent_at)
     is distinct from
     (old.listing_id, old.tenant_id, old.owner_id, old.inquiry_id, old.note, old.created_at,
      old.completed_at, old.reminder_24h_sent_at, old.reminder_2h_sent_at, old.unconfirmed_alert_sent_at) then
    perform private.raise_code('FORBIDDEN', 'field cannot be changed');
  end if;

  -- Status transitions
  if new.status is distinct from old.status then
    if old.status = 'requested' and new.status = 'confirmed' and is_owner then
      null;                                                             -- VW-05
    elsif old.status in ('requested', 'confirmed') and new.status = 'cancelled' then
      new.cancelled_by := me;                                           -- VW-06
      new.pending_reschedule := null;
    elsif old.status = 'completed' and new.status = 'no_show' and is_owner
          and not old.stay_confirmed and now() <= old.end_at + interval '3 days' then
      null;                                                             -- VW-09
    elsif old.status in ('requested', 'confirmed') and new.status in ('requested', 'confirmed')
          and new.start_at is distinct from old.start_at then
      null;                                                             -- VW-08 accept, checked below
    else
      perform private.raise_code('INVALID_STATE', format('%s -> %s not allowed', old.status, new.status));
    end if;
  end if;

  if new.status <> 'cancelled' and (new.cancel_reason, new.cancelled_by) is distinct from (old.cancel_reason, old.cancelled_by) then
    perform private.raise_code('FORBIDDEN', 'field cannot be changed');
  end if;

  -- Stay confirmation (VW-10): owner, completed viewing, once.
  if (new.stay_confirmed, new.stay_from, new.stay_to) is distinct from (old.stay_confirmed, old.stay_from, old.stay_to) then
    if not (is_owner and old.status = 'completed' and new.status = 'completed'
            and not old.stay_confirmed and new.stay_confirmed and new.stay_from is not null) then
      perform private.raise_code('INVALID_STATE', 'stay can only be confirmed once on a completed viewing');
    end if;
  end if;

  -- Reschedule (VW-07 propose / VW-08 answer)
  if new.start_at is distinct from old.start_at or new.end_at is distinct from old.end_at then
    proposer := old.pending_reschedule ->> 'proposedBy';
    if proposer is null
       or (proposer = 'tenant' and not is_owner)
       or (proposer = 'owner' and not is_tenant)
       or new.start_at is distinct from (old.pending_reschedule ->> 'start')::timestamptz
       or new.pending_reschedule is not null then
      perform private.raise_code('INVALID_STATE', 'no matching reschedule proposal to accept');
    end if;
    new.end_at := new.start_at + (old.end_at - old.start_at);
    new.status := case when proposer = 'tenant' then 'requested'::public.viewing_status
                       else 'confirmed'::public.viewing_status end;
    new.reminder_24h_sent_at := null;
    new.reminder_2h_sent_at := null;
    new.unconfirmed_alert_sent_at := null;
  elsif new.pending_reschedule is distinct from old.pending_reschedule and new.status <> 'cancelled' then
    if old.status not in ('requested', 'confirmed') then
      perform private.raise_code('INVALID_STATE', 'cannot reschedule this viewing');
    end if;
    if new.pending_reschedule is null then
      -- Decline: only the other side may answer.
      proposer := old.pending_reschedule ->> 'proposedBy';
      if (proposer = 'tenant' and not is_owner) or (proposer = 'owner' and not is_tenant) then
        perform private.raise_code('FORBIDDEN', 'only the other participant can answer');
      end if;
    else
      -- New proposal: proposedBy must be the caller's side.
      if (new.pending_reschedule ->> 'proposedBy') is distinct from (case when is_owner then 'owner' else 'tenant' end)
         or (new.pending_reschedule ->> 'start') is null then
        perform private.raise_code('VALIDATION_FAILED', 'invalid reschedule proposal');
      end if;
    end if;
  end if;

  return new;
end;
$$;

create trigger viewings_guard before insert or update on public.viewings
  for each row execute function private.viewings_guard();
create trigger viewings_updated_at before update on public.viewings
  for each row execute function private.set_updated_at();

-- Side effects on reviews (FR-REV-02, VW-09).
create or replace function private.viewings_review_effects()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.stay_confirmed and not old.stay_confirmed then
    update public.reviews
       set status = 'published', published_at = now()
     where tenant_id = new.tenant_id and listing_id = new.listing_id and status = 'pending_stay';
  end if;
  if new.status = 'no_show' and old.status <> 'no_show' then
    update public.reviews
       set status = 'removed'
     where viewing_id = new.id and status = 'pending_stay';
  end if;
  return null;
end;
$$;

create trigger viewings_review_effects after update on public.viewings
  for each row execute function private.viewings_review_effects();

-- ---------------------------------------------------------------------------
-- Reviews guard (REV-02 eligibility)
-- ---------------------------------------------------------------------------

create or replace function private.reviews_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.viewings;
begin
  -- security definer => current_user is the owner; use the JWT role to detect real callers.
  if coalesce(auth.role(), '') = 'service_role' or auth.uid() is null then
    return new;
  end if;

  select * into v from public.viewings where id = new.viewing_id;
  if v.id is null or v.tenant_id <> auth.uid() or v.listing_id <> new.listing_id or v.status <> 'completed' then
    perform private.raise_code('NOT_ELIGIBLE', 'needs your own completed viewing of this listing');
  end if;

  new.tenant_id := auth.uid();
  if v.stay_confirmed then
    new.status := 'published';
    new.published_at := now();
  else
    new.status := 'pending_stay';
    new.published_at := null;
  end if;
  return new;
end;
$$;

create trigger reviews_guard before insert on public.reviews
  for each row execute function private.reviews_guard();

-- ---------------------------------------------------------------------------
-- Inquiries (FR-CHAT)
-- ---------------------------------------------------------------------------

create or replace function private.inquiries_guard()
returns trigger
language plpgsql
as $$
begin
  if private.is_service() then
    return new;
  end if;
  new.owner_id := private.viewing_listing_owner(new.listing_id);
  if new.owner_id is null then
    perform private.raise_code('NOT_FOUND', 'listing not active');
  end if;
  if new.owner_id = new.tenant_id then
    perform private.raise_code('FORBIDDEN', 'cannot message own listing');
  end if;
  new.last_message_at := now();
  return new;
end;
$$;

create trigger inquiries_guard before insert on public.inquiries
  for each row execute function private.inquiries_guard();

create or replace function private.inquiry_message_touch()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.inquiries set last_message_at = new.created_at where id = new.inquiry_id;
  -- The sender has obviously read their own thread.
  insert into public.inquiry_reads (inquiry_id, user_id, last_read_at)
  values (new.inquiry_id, new.sender_id, new.created_at)
  on conflict (inquiry_id, user_id) do update set last_read_at = excluded.last_read_at;
  return null;
end;
$$;

create trigger inquiry_messages_touch after insert on public.inquiry_messages
  for each row execute function private.inquiry_message_touch();

-- ---------------------------------------------------------------------------
-- Reports: callers can only open them (RPT-01); resolution is admin-only (ADM-07).
-- ---------------------------------------------------------------------------

create or replace function private.reports_guard()
returns trigger
language plpgsql
as $$
begin
  if private.is_service() then
    return new;
  end if;
  new.status := 'open';
  new.outcome := null;
  new.resolution_note := null;
  new.listing_action := null;
  new.owner_action := null;
  new.resolved_by := null;
  new.resolved_at := null;
  return new;
end;
$$;

create trigger reports_guard before insert on public.reports
  for each row execute function private.reports_guard();

-- ---------------------------------------------------------------------------
-- Audit log is append-only for everyone (FR-MOD-04).
-- ---------------------------------------------------------------------------

create or replace function private.audit_log_immutable()
returns trigger
language plpgsql
as $$
begin
  raise exception using errcode = 'P0001', message = 'FORBIDDEN', detail = 'audit_log is append-only';
end;
$$;

create trigger audit_log_immutable before update or delete on public.audit_log
  for each row execute function private.audit_log_immutable();

create trigger owner_availability_updated_at before update on public.owner_availability
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Rate limit counter (API_Contract.md §1.9). Fixed window. Returns 0 when allowed, otherwise the
-- number of seconds until the window resets (for Retry-After). Service role only.
-- ---------------------------------------------------------------------------

create or replace function public.hit_rate_limit(p_key text, p_window_seconds integer, p_max integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  win timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  n integer;
begin
  insert into public.rate_limits (key, window_start, count)
  values (p_key, win, 1)
  on conflict (key, window_start) do update set count = public.rate_limits.count + 1
  returning count into n;

  if n > p_max then
    return greatest(1, ceil(extract(epoch from (win + make_interval(secs => p_window_seconds) - now())))::int);
  end if;
  return 0;
end;
$$;

-- Old windows are useless; keep the table small.
create or replace function private.prune_rate_limits()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.rate_limits where window_start < now() - interval '2 days';
  delete from public.idempotency_keys where created_at < now() - interval '24 hours';
$$;

-- ---------------------------------------------------------------------------
-- Public profile card: the only fields other users may see (FR-AUTH-05: no phone, no email).
-- Runs with the view owner's rights so it is readable without exposing the profiles table.
-- ---------------------------------------------------------------------------

create view public.profile_cards
with (security_invoker = false)
as
select
  p.id,
  case when p.deleted_at is null then p.display_name else 'Pengguna terhapus' end as display_name,
  p.role,
  p.verified,
  p.verified_at,
  p.deleted_at is not null as deleted
from public.profiles p;
