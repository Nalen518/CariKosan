-- Security fix (Nalen's audit, issue #5 item 1): owners could skip moderation (OWN-04).
--
-- The old guard compared content only within a single active -> active update. An owner could set
-- the listing inactive (OWN-06), edit anything while inactive, then reactivate it with an update
-- that changes no content, and the unreviewed content went live. Comparing old and new on the
-- reactivation alone cannot catch that, because the edits happened in earlier updates.
--
-- Fix: listings remember that their content changed since the last review (`needs_review`). Any
-- content edit or photo add/remove while inactive sets it; reactivating a listing with the flag set
-- sends it to moderation (pending_review) instead of live. Entering pending_review clears it.
-- `kos_name` and `area_id` now count as content too. `available_rooms` alone still does not
-- (OWN-04).

alter table public.listings
  add column if not exists needs_review boolean not null default false;

comment on column public.listings.needs_review is
  'Content or photos changed while inactive; reactivation goes to moderation (OWN-04).';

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
      new.needs_review := false;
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
    new.needs_review := false;
    return new;
  end if;

  if new.owner_id is distinct from old.owner_id
     or new.rating_avg is distinct from old.rating_avg
     or new.rating_count is distinct from old.rating_count
     or new.moderation_note is distinct from old.moderation_note
     or new.submitted_at is distinct from old.submitted_at
     or new.created_at is distinct from old.created_at
     or new.needs_review is distinct from old.needs_review then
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

  -- Re-moderation rule (API_Contract.md OWN-04). Photos are handled by the listing_photos trigger.
  -- availableRooms alone does not count.
  if old.status in ('active', 'inactive') then
    content_changed :=
      (new.rent, new.electricity_mode, new.electricity_amount, new.water_mode, new.water_amount,
       new.wifi_mode, new.wifi_amount, new.cleaning_mode, new.cleaning_amount, new.deposit)
        is distinct from
      (old.rent, old.electricity_mode, old.electricity_amount, old.water_mode, old.water_amount,
       old.wifi_mode, old.wifi_amount, old.cleaning_mode, old.cleaning_amount, old.deposit)
      or new.kos_name is distinct from old.kos_name
      or new.title is distinct from old.title
      or new.description is distinct from old.description
      or new.facilities is distinct from old.facilities
      or (new.cooking_allowed, new.curfew, new.guest_policy, new.pets_allowed)
           is distinct from (old.cooking_allowed, old.curfew, old.guest_policy, old.pets_allowed)
      or new.gender is distinct from old.gender
      or new.area_id is distinct from old.area_id
      or not extensions.st_equals(new.location::extensions.geometry, old.location::extensions.geometry)
      or new.address is distinct from old.address;

    if content_changed then
      new.needs_review := true;
    end if;
    -- Live (or going live) with unreviewed content: back to moderation.
    if new.status = 'active' and new.needs_review then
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
    new.needs_review := false;
  end if;

  return new;
end;
$$;

-- Photo added or removed: an active listing goes back to moderation (unchanged); an inactive one
-- is marked so its reactivation does.
create or replace function private.remoderate_listing(p_listing uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.listings set status = 'pending_review'
  where id = p_listing and status = 'active';
  update public.listings set needs_review = true
  where id = p_listing and status = 'inactive';
$$;
