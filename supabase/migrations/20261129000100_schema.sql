-- CariKosan core schema: every entity from SRD §6.1.
-- Field names follow the SRD; the API layer maps snake_case -> camelCase (API_Contract.md §1.5).

create extension if not exists postgis with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- Internal helpers live here; this schema is not exposed through the Data API.
create schema if not exists private;

-- ---------------------------------------------------------------------------
-- Enums (API_Contract.md §2)
-- ---------------------------------------------------------------------------

create type public.app_role as enum ('tenant', 'owner', 'admin');
create type public.account_status as enum ('active', 'warned', 'restricted', 'suspended');
create type public.gender as enum ('putra', 'putri', 'campur');
create type public.fee_mode as enum ('included', 'fixed', 'estimate');
create type public.guest_policy as enum ('none', 'same_gender_only', 'any');
create type public.listing_status as enum ('draft', 'pending_review', 'active', 'inactive', 'rejected');
create type public.viewing_status as enum ('requested', 'confirmed', 'cancelled', 'completed', 'no_show');
create type public.review_status as enum ('pending_stay', 'published', 'removed');
create type public.report_target as enum ('listing', 'owner');
create type public.report_reason as enum ('fake_photos', 'misleading_price', 'owner_unresponsive', 'other');
create type public.report_status as enum ('open', 'resolved');
create type public.report_outcome as enum ('action_taken', 'no_violation', 'duplicate');
create type public.verification_status as enum ('pending_review', 'approved', 'rejected');
create type public.ocr_status as enum ('ok', 'low_confidence', 'failed');
create type public.ai_endpoint as enum ('search', 'compare');
create type public.ai_classification as enum ('normal', 'flagged', 'error', 'out_of_scope');
create type public.ai_log_action as enum ('dismiss', 'warn', 'restrict', 'escalate');
create type public.notification_type as enum (
  'viewing_requested',
  'viewing_confirmed',
  'viewing_cancelled',
  'viewing_reschedule_proposed',
  'viewing_reminder',
  'viewing_unconfirmed_24h',
  'inquiry_message',
  'report_resolved',
  'listing_moderated',
  'verification_decided',
  'review_published',
  'account_warned',
  'account_status_changed'
);

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------

-- One row per auth user, created by a trigger on auth.users (API_Contract.md §1.3).
-- No FK to auth.users on purpose: on account deletion (ME-05) the auth user is removed but this
-- row stays as a tombstone (deleted_at set, personal data erased) so reviews and chat messages
-- can still show "Pengguna terhapus". Email lives only in auth.users.
create table public.profiles (
  id uuid primary key,
  role public.app_role not null default 'tenant',
  role_chosen boolean not null default false,
  status public.account_status not null default 'active',
  display_name text check (char_length(display_name) between 1 and 80),
  phone text check (char_length(phone) <= 20),
  notification_prefs jsonb not null default
    '{"emailViewingReminders": true, "emailReportOutcomes": true, "emailNewInquiries": false}'::jsonb,
  verified boolean not null default false,
  verified_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Reference data (seeded, OI-5)
-- ---------------------------------------------------------------------------

create table public.campuses (
  id text primary key check (id ~ '^[a-z0-9-]+$'), -- slug, e.g. "ugm-ft" (API_Contract.md LST-01)
  name text not null,
  short_name text not null,
  location extensions.geography(point, 4326) not null
);

create table public.areas (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);

-- ---------------------------------------------------------------------------
-- Listings (one room type in one kos, D-6)
-- ---------------------------------------------------------------------------

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id),
  status public.listing_status not null default 'draft',

  kos_name text check (char_length(kos_name) between 1 and 120),
  title text check (char_length(title) between 1 and 160),
  description text check (char_length(description) <= 5000),
  area_id uuid references public.areas (id),
  address text check (char_length(address) <= 300),
  location extensions.geography(point, 4326),
  gender public.gender,
  total_rooms integer check (total_rooms > 0),
  available_rooms integer check (available_rooms >= 0),

  -- Price breakdown (FR-LST-01, FR-OWN-02). Whole Rupiah.
  rent integer check (rent > 0),
  electricity_mode public.fee_mode,
  electricity_amount integer check (electricity_amount >= 0),
  water_mode public.fee_mode,
  water_amount integer check (water_amount >= 0),
  wifi_mode public.fee_mode,
  wifi_amount integer check (wifi_amount >= 0),
  cleaning_mode public.fee_mode,
  cleaning_amount integer check (cleaning_amount >= 0),
  deposit integer check (deposit >= 0),
  -- BR-01: rent + every fee whose mode is not "included". Deposit is not part of it.
  monthly_total integer generated always as (
    rent
    + case when electricity_mode = 'included' then 0 else coalesce(electricity_amount, 0) end
    + case when water_mode = 'included' then 0 else coalesce(water_amount, 0) end
    + case when wifi_mode = 'included' then 0 else coalesce(wifi_amount, 0) end
    + case when cleaning_mode = 'included' then 0 else coalesce(cleaning_amount, 0) end
  ) stored,

  facilities text[] not null default '{}',
  cooking_allowed boolean,
  curfew time,
  guest_policy public.guest_policy,
  pets_allowed boolean,

  moderation_note text,
  submitted_at timestamptz, -- last time it entered pending_review (queue is oldest first, FR-MOD-05)
  rating_avg numeric(3, 2),
  rating_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint available_le_total check (available_rooms <= total_rooms),
  -- amount = 0 when mode = included (API_Contract.md OWN-02)
  constraint electricity_included_zero check (electricity_mode <> 'included' or electricity_amount = 0),
  constraint water_included_zero check (water_mode <> 'included' or water_amount = 0),
  constraint wifi_included_zero check (wifi_mode <> 'included' or wifi_amount = 0),
  constraint cleaning_included_zero check (cleaning_mode <> 'included' or cleaning_amount = 0),
  -- Drafts may be incomplete; anything past draft must be complete (FR-LST-02: no hidden fees).
  constraint complete_unless_draft check (
    status = 'draft' or (
      kos_name is not null and title is not null and description is not null
      and area_id is not null and address is not null and location is not null
      and gender is not null and total_rooms is not null and available_rooms is not null
      and rent is not null and deposit is not null
      and electricity_mode is not null and electricity_amount is not null
      and water_mode is not null and water_amount is not null
      and wifi_mode is not null and wifi_amount is not null
      and cleaning_mode is not null and cleaning_amount is not null
      and cooking_allowed is not null and guest_policy is not null and pets_allowed is not null
    )
  )
);

create index listings_owner_idx on public.listings (owner_id);
create index listings_active_total_idx on public.listings (monthly_total) where status = 'active';
create index listings_location_idx on public.listings using gist (location);
create index listings_pending_idx on public.listings (submitted_at) where status = 'pending_review';

create table public.listing_photos (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  storage_path text not null unique,
  sort_order integer not null default 0, -- 0 = cover (OWN-09)
  approved boolean not null default false, -- FR-LST-04: only approved photos are public
  created_at timestamptz not null default now()
);

create index listing_photos_listing_idx on public.listing_photos (listing_id, sort_order);

-- ---------------------------------------------------------------------------
-- Viewings (F8) and owner availability (D-1)
-- ---------------------------------------------------------------------------

create table public.owner_availability (
  owner_id uuid primary key references public.profiles (id),
  slot_minutes integer not null default 30 check (slot_minutes between 15 and 240),
  -- [{ "weekday": 1..7, "start": "09:00", "end": "17:00" }]  (OWN-12)
  weekly jsonb not null default '[]'::jsonb check (jsonb_typeof(weekly) = 'array'),
  blocked_dates date[] not null default '{}',
  updated_at timestamptz not null default now()
);

create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id),
  tenant_id uuid not null references public.profiles (id),
  owner_id uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  unique (listing_id, tenant_id)
);

create index inquiries_owner_idx on public.inquiries (owner_id, last_message_at desc);
create index inquiries_tenant_idx on public.inquiries (tenant_id, last_message_at desc);

create table public.viewings (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id),
  tenant_id uuid not null references public.profiles (id),
  owner_id uuid not null references public.profiles (id),
  start_at timestamptz not null,
  end_at timestamptz not null,
  status public.viewing_status not null default 'requested',
  -- { "proposedBy": "tenant" | "owner", "start": "<iso>" } (VW-07)
  pending_reschedule jsonb,
  inquiry_id uuid references public.inquiries (id),
  note text check (char_length(note) <= 500),
  cancel_reason text check (char_length(cancel_reason) <= 500),
  cancelled_by uuid references public.profiles (id),
  stay_confirmed boolean not null default false,
  stay_from date, -- first day of the month (VW-10 month precision)
  stay_to date,
  completed_at timestamptz,
  -- Job bookkeeping so JOB-01/02 are idempotent (NFR-REL-04).
  reminder_24h_sent_at timestamptz,
  reminder_2h_sent_at timestamptz,
  unconfirmed_alert_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint end_after_start check (end_at > start_at),
  constraint stay_only_when_completed check (not stay_confirmed or status = 'completed'),
  constraint stay_period check (stay_to is null or stay_from is null or stay_to >= stay_from)
);

-- VW-02: a slot cannot be double-booked (409 SLOT_TAKEN).
create unique index viewings_owner_slot_active_uidx
  on public.viewings (owner_id, start_at)
  where status in ('requested', 'confirmed');
create index viewings_tenant_idx on public.viewings (tenant_id, start_at);
create index viewings_owner_idx on public.viewings (owner_id, start_at);

-- ---------------------------------------------------------------------------
-- Reviews (F7)
-- ---------------------------------------------------------------------------

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id),
  tenant_id uuid not null references public.profiles (id),
  viewing_id uuid not null references public.viewings (id),
  rating smallint not null check (rating between 1 and 5),
  text text not null check (char_length(text) between 20 and 2000),
  status public.review_status not null default 'pending_stay',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  unique (listing_id, tenant_id) -- 409 ALREADY_REVIEWED
);

create index reviews_listing_published_idx on public.reviews (listing_id, created_at desc)
  where status = 'published';

-- ---------------------------------------------------------------------------
-- Favorites (F11)
-- ---------------------------------------------------------------------------

create table public.favorites (
  tenant_id uuid not null references public.profiles (id) on delete cascade,
  listing_id uuid not null references public.listings (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (tenant_id, listing_id)
);

-- ---------------------------------------------------------------------------
-- Chat (F9)
-- ---------------------------------------------------------------------------

create table public.inquiry_messages (
  id uuid primary key default gen_random_uuid(),
  inquiry_id uuid not null references public.inquiries (id) on delete cascade,
  sender_id uuid not null references public.profiles (id),
  body text not null check (char_length(body) between 1 and 2000),
  contains_contact boolean not null default false, -- D-8: flagged for admins
  created_at timestamptz not null default now()
);

create index inquiry_messages_thread_idx on public.inquiry_messages (inquiry_id, created_at desc);

create table public.inquiry_reads (
  inquiry_id uuid not null references public.inquiries (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (inquiry_id, user_id)
);

-- ---------------------------------------------------------------------------
-- Reports (F10)
-- ---------------------------------------------------------------------------

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id),
  target_type public.report_target not null,
  target_id uuid not null,
  reason public.report_reason not null,
  details text check (char_length(details) <= 1000),
  status public.report_status not null default 'open',
  outcome public.report_outcome,
  resolution_note text,
  listing_action text check (listing_action in ('none', 'deactivate')),
  owner_action text check (owner_action in ('none', 'warn', 'restrict', 'suspend')),
  resolved_by uuid references public.profiles (id),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  constraint details_when_other check (reason <> 'other' or coalesce(char_length(trim(details)), 0) > 0),
  constraint resolved_complete check (
    status = 'open' or (outcome is not null and resolved_by is not null and resolved_at is not null)
  )
);

create index reports_open_idx on public.reports (created_at) where status = 'open';
create index reports_reporter_idx on public.reports (reporter_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Owner verification (F6). KTP data is wiped right after the decision (FR-VER-05).
-- ---------------------------------------------------------------------------

create table public.owner_verifications (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id),
  status public.verification_status not null default 'pending_review',
  storage_path text,     -- null after decision
  nik_enc text,          -- encrypted (NFR-SEC-04), null after decision
  name_enc text,         -- encrypted, null after decision
  dob_enc text,          -- encrypted, null after decision
  confidence jsonb,      -- { overall, nik, name, dob }, null after decision
  ocr_status public.ocr_status,
  consent_text text not null, -- NFR-PRIV-01: consent text and time are stored
  consent_at timestamptz not null,
  submitted_at timestamptz not null default now(),
  decided_by uuid references public.profiles (id),
  decided_at timestamptz,
  rationale text,
  constraint decided_is_wiped check (
    status = 'pending_review' or (
      storage_path is null and nik_enc is null and name_enc is null and dob_enc is null
      and confidence is null and decided_by is not null and decided_at is not null
      and coalesce(char_length(rationale), 0) >= 10
    )
  )
);

-- At most one open request per owner; history of decided ones is kept (FR-VER-08 resubmit).
create unique index owner_verifications_one_pending_uidx
  on public.owner_verifications (owner_id) where status = 'pending_review';
create index owner_verifications_queue_idx on public.owner_verifications (status, submitted_at);

-- ---------------------------------------------------------------------------
-- AI query logs (F14)
-- ---------------------------------------------------------------------------

create table public.ai_query_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id),
  anon_session_id uuid,
  ip_hash text, -- salted hash only (NFR-PRIV-03)
  endpoint public.ai_endpoint not null,
  query_text text not null,
  response_text text,
  response_type text check (response_type in ('results', 'clarification', 'out_of_scope', 'comparison', 'error')),
  parsed_filters jsonb,
  result_ids uuid[] not null default '{}',
  classification public.ai_classification not null default 'normal',
  flag_reasons text[] not null default '{}',
  model text,
  latency_ms integer,
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  action public.ai_log_action,
  action_note text,
  created_at timestamptz not null default now(),
  constraint who_asked check (user_id is not null or anon_session_id is not null)
);

create index ai_query_logs_created_idx on public.ai_query_logs (created_at desc);
create index ai_query_logs_class_idx on public.ai_query_logs (classification, created_at desc);
create index ai_query_logs_user_idx on public.ai_query_logs (user_id, created_at desc);

-- D-2 / ADM-09: a guest flagged in AI logs can be blocked from AI search for 7 days.
create table public.ai_guest_blocks (
  id uuid primary key default gen_random_uuid(),
  anon_session_id uuid,
  ip_hash text,
  blocked_until timestamptz not null,
  log_id uuid references public.ai_query_logs (id),
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  constraint block_target check (anon_session_id is not null or ip_hash is not null)
);

create index ai_guest_blocks_session_idx on public.ai_guest_blocks (anon_session_id, blocked_until);
create index ai_guest_blocks_ip_idx on public.ai_guest_blocks (ip_hash, blocked_until);

-- ---------------------------------------------------------------------------
-- Notifications (FR-NOTIF)
-- ---------------------------------------------------------------------------

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type public.notification_type not null,
  title text not null,
  body text not null,
  link text,
  read_at timestamptz,
  email_sent_at timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

-- ---------------------------------------------------------------------------
-- Audit trail (FR-MOD-04). Append-only. actor_id has no FK so it survives account deletion.
-- ---------------------------------------------------------------------------

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  at timestamptz not null default now(),
  actor_id uuid,
  action text not null, -- e.g. "listing.approved", "verification.viewed"
  target_type text not null,
  target_id text not null,
  reason text,
  meta jsonb not null default '{}'::jsonb
);

create index audit_log_at_idx on public.audit_log (at desc);
create index audit_log_actor_idx on public.audit_log (actor_id, at desc);
create index audit_log_target_idx on public.audit_log (target_type, target_id);

-- ---------------------------------------------------------------------------
-- Rate limits (API_Contract.md §1.9) and idempotency keys (§1.8)
-- ---------------------------------------------------------------------------

create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  count integer not null default 0,
  primary key (key, window_start)
);

create table public.idempotency_keys (
  user_id uuid not null references public.profiles (id) on delete cascade,
  key uuid not null,
  endpoint text not null,
  status_code integer not null,
  response jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, endpoint, key)
);
