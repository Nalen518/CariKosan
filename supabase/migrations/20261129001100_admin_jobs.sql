-- Step 7: admin moderation (ADM-01/02, ADM-06…12) and internal jobs (JOB-01, JOB-02, JOB-04).
-- SRD §4.15/§4.16/§4.10, API_Contract.md §3.13/§3.14. Every function is service-role only; the API
-- checks the admin role first. Each admin decision, its audit entry (FR-MOD-04) and its
-- notification happen in one transaction.

-- ---------------------------------------------------------------------------
-- Shared: account status change (ADM-11, and the owner/user actions of ADM-07 and ADM-09).
-- D-2: warned = notice only; restricted = no AI/chat/booking/reviews/reports; suspended = no login.
-- 'warn' never lowers a stricter status (a restricted user who is warned stays restricted).
-- Returns the new status; the API bans/unbans the Supabase Auth user for suspend/restore.
-- ---------------------------------------------------------------------------
create or replace function private.set_account_status(
  p_user uuid,
  p_action text,
  p_admin uuid,
  p_reason text,
  p_source text
)
returns public.account_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.profiles%rowtype;
  v_new public.account_status;
begin
  if p_action not in ('warn', 'restrict', 'suspend', 'restore') then
    perform private.raise_code('VALIDATION_FAILED', 'unknown account action');
  end if;
  if char_length(trim(coalesce(p_reason, ''))) = 0 then
    perform private.raise_code('VALIDATION_FAILED', 'reason is required');
  end if;

  select * into p from public.profiles where id = p_user for update;
  if not found or p.deleted_at is not null then
    perform private.raise_code('NOT_FOUND', 'user not found');
  end if;
  -- FR-MOD-03: admins cannot act on other admins.
  if p.role = 'admin' then
    perform private.raise_code('FORBIDDEN', 'admins cannot change other admins');
  end if;

  v_new := case p_action
    when 'warn' then case when p.status = 'active' then 'warned'::public.account_status else p.status end
    when 'restrict' then 'restricted'::public.account_status
    when 'suspend' then 'suspended'::public.account_status
    else 'active'::public.account_status
  end;

  update public.profiles set status = v_new where id = p_user;

  insert into public.audit_log (actor_id, action, target_type, target_id, reason, meta)
  values (
    p_admin,
    case p_action when 'warn' then 'user.warned' when 'restrict' then 'user.restricted'
                  when 'suspend' then 'user.suspended' else 'user.restored' end,
    'user', p_user::text, trim(p_reason),
    jsonb_build_object('from', p.status, 'to', v_new, 'source', p_source)
  );

  if p_action = 'warn' then
    perform private.notify(p_user, 'account_warned', 'Peringatan dari admin',
      'Akunmu mendapat peringatan. Alasan: ' || trim(p_reason), null);
  else
    perform private.notify(p_user, 'account_status_changed',
      case v_new when 'restricted' then 'Akunmu dibatasi'
                 when 'suspended' then 'Akunmu dinonaktifkan'
                 else 'Akunmu dipulihkan' end,
      case v_new
        when 'restricted' then 'Kamu masih bisa melihat listing, tetapi tidak bisa memakai pencarian AI, chat, booking viewing, ulasan, atau laporan. Alasan: '
        when 'suspended' then 'Akunmu dinonaktifkan dan tidak bisa dipakai masuk. Alasan: '
        else 'Akunmu aktif kembali. Catatan: '
      end || trim(p_reason),
      null);
  end if;
  return v_new;
end;
$$;
revoke execute on function private.set_account_status(uuid, text, uuid, text, text) from public, anon, authenticated;

create or replace function private.assert_admin(p_admin uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles where id = p_admin and role = 'admin' and deleted_at is null) then
    perform private.raise_code('FORBIDDEN');
  end if;
end;
$$;
revoke execute on function private.assert_admin(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- ADM-11
-- ---------------------------------------------------------------------------
create or replace function public.admin_set_user_status(p_user uuid, p_admin uuid, p_action text, p_reason text)
returns public.account_status
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.assert_admin(p_admin);
  return private.set_account_status(p_user, p_action, p_admin, p_reason, 'ADM-11');
end;
$$;
revoke execute on function public.admin_set_user_status(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.admin_set_user_status(uuid, uuid, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- ADM-02: pending_review → active (photos approved, FR-LST-04) or rejected with a note.
-- ---------------------------------------------------------------------------
create or replace function public.moderate_listing(p_id uuid, p_admin uuid, p_decision text, p_note text)
returns public.listing_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  l public.listings%rowtype;
  v_note text := nullif(trim(coalesce(p_note, '')), '');
begin
  perform private.assert_admin(p_admin);
  if p_decision not in ('approve', 'reject') then
    perform private.raise_code('VALIDATION_FAILED', 'decision must be approve or reject');
  end if;
  if p_decision = 'reject' and v_note is null then
    perform private.raise_code('VALIDATION_FAILED', 'note is required when rejecting');
  end if;

  select * into l from public.listings where id = p_id for update;
  if not found then
    perform private.raise_code('NOT_FOUND');
  end if;
  if l.status <> 'pending_review' then
    perform private.raise_code('INVALID_STATE', format('listing is %s, not pending_review', l.status));
  end if;

  if p_decision = 'approve' then
    update public.listing_photos set approved = true where listing_id = p_id and not approved;
    update public.listings set status = 'active', moderation_note = v_note where id = p_id;
  else
    update public.listings set status = 'rejected', moderation_note = v_note where id = p_id;
  end if;

  insert into public.audit_log (actor_id, action, target_type, target_id, reason, meta)
  values (p_admin,
          case when p_decision = 'approve' then 'listing.approved' else 'listing.rejected' end,
          'listing', p_id::text, v_note, jsonb_build_object('ownerId', l.owner_id));

  if p_decision = 'approve' then
    perform private.notify(l.owner_id, 'listing_moderated', 'Listing disetujui',
      format('Listing %s sudah tayang.', coalesce(l.title, l.kos_name, 'kamu')),
      '/pemilik/listing');
  else
    perform private.notify(l.owner_id, 'listing_moderated', 'Listing ditolak',
      format('Listing %s ditolak. Alasan: %s', coalesce(l.title, l.kos_name, 'kamu'), v_note),
      '/pemilik/listing');
  end if;

  return case when p_decision = 'approve' then 'active'::public.listing_status else 'rejected'::public.listing_status end;
end;
$$;
revoke execute on function public.moderate_listing(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.moderate_listing(uuid, uuid, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- ADM-07: resolve a report, optionally deactivate the listing and/or act on the owner; the
-- reporter gets report_resolved (FR-RPT-03). Returns the affected owner and their new status.
-- ---------------------------------------------------------------------------
create or replace function public.resolve_report(
  p_id uuid,
  p_admin uuid,
  p_outcome public.report_outcome,
  p_note text,
  p_listing_action text,
  p_owner_action text
)
returns table (owner_id uuid, owner_status public.account_status)
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.reports%rowtype;
  v_owner uuid;
  v_listing public.listings%rowtype;
  v_note text := nullif(trim(coalesce(p_note, '')), '');
  v_status public.account_status;
  v_listing_action text := coalesce(p_listing_action, 'none');
  v_owner_action text := coalesce(p_owner_action, 'none');
begin
  perform private.assert_admin(p_admin);
  if v_note is null then
    perform private.raise_code('VALIDATION_FAILED', 'note is required');
  end if;
  if v_listing_action not in ('none', 'deactivate') or v_owner_action not in ('none', 'warn', 'restrict', 'suspend') then
    perform private.raise_code('VALIDATION_FAILED', 'unknown action');
  end if;

  select * into r from public.reports where id = p_id for update;
  if not found then
    perform private.raise_code('NOT_FOUND');
  end if;
  if r.status <> 'open' then
    perform private.raise_code('INVALID_STATE', 'report is already resolved');
  end if;

  if r.target_type = 'listing' then
    select * into v_listing from public.listings where id = r.target_id for update;
    v_owner := v_listing.owner_id;
  else
    if v_listing_action = 'deactivate' then
      perform private.raise_code('VALIDATION_FAILED', 'listingAction only applies to a reported listing');
    end if;
    v_owner := r.target_id;
  end if;

  if v_listing_action = 'deactivate' and v_listing.status in ('active', 'pending_review') then
    update public.listings set status = 'inactive' where id = v_listing.id;
    insert into public.audit_log (actor_id, action, target_type, target_id, reason, meta)
    values (p_admin, 'listing.deactivated', 'listing', v_listing.id::text, v_note,
            jsonb_build_object('reportId', p_id, 'from', v_listing.status));
    perform private.notify(v_listing.owner_id, 'listing_moderated', 'Listing dinonaktifkan',
      format('Listing %s dinonaktifkan admin setelah laporan pengguna. Alasan: %s',
        coalesce(v_listing.title, v_listing.kos_name, 'kamu'), v_note),
      '/pemilik/listing');
  end if;

  if v_owner_action <> 'none' and v_owner is not null then
    v_status := private.set_account_status(v_owner, v_owner_action, p_admin, v_note, 'ADM-07');
  end if;

  update public.reports
     set status = 'resolved', outcome = p_outcome, resolution_note = v_note,
         listing_action = p_listing_action, owner_action = p_owner_action,
         resolved_by = p_admin, resolved_at = now()
   where id = p_id;

  insert into public.audit_log (actor_id, action, target_type, target_id, reason, meta)
  values (p_admin, 'report.resolved', 'report', p_id::text, v_note,
          jsonb_build_object('outcome', p_outcome, 'listingAction', p_listing_action,
                             'ownerAction', p_owner_action, 'targetType', r.target_type,
                             'targetId', r.target_id));

  perform private.notify(r.reporter_id, 'report_resolved', 'Laporanmu sudah ditinjau',
    case p_outcome
      when 'action_taken' then 'Terima kasih. Admin sudah menindaklanjuti laporanmu. '
      when 'no_violation' then 'Admin tidak menemukan pelanggaran pada laporanmu. '
      else 'Laporanmu sama dengan laporan lain yang sudah ditangani. '
    end || 'Catatan: ' || v_note,
    '/akun/pengaturan');

  owner_id := v_owner;
  owner_status := v_status;
  return next;
end;
$$;
revoke execute on function public.resolve_report(uuid, uuid, public.report_outcome, text, text, text) from public, anon, authenticated;
grant execute on function public.resolve_report(uuid, uuid, public.report_outcome, text, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- ADM-09: review an AI log (FR-AILOG-03). warn/restrict change a logged-in user's status;
-- restrict on a guest log blocks the anon session + hashed IP from AI search for 7 days (D-2).
-- A log that was escalated can still get its final action; other reviewed logs are closed.
-- ---------------------------------------------------------------------------
create or replace function public.review_ai_log(p_id uuid, p_admin uuid, p_action public.ai_log_action, p_note text)
returns table (user_id uuid, user_status public.account_status)
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.ai_query_logs%rowtype;
  v_note text := nullif(trim(coalesce(p_note, '')), '');
  v_status public.account_status;
begin
  perform private.assert_admin(p_admin);
  if v_note is null then
    perform private.raise_code('VALIDATION_FAILED', 'note is required');
  end if;

  select * into g from public.ai_query_logs where id = p_id for update;
  if not found then
    perform private.raise_code('NOT_FOUND');
  end if;
  if g.reviewed_at is not null and g.action is distinct from 'escalate' then
    perform private.raise_code('INVALID_STATE', 'log already reviewed');
  end if;

  if p_action in ('warn', 'restrict') and g.user_id is not null then
    v_status := private.set_account_status(
      g.user_id, case when p_action = 'warn' then 'warn' else 'restrict' end, p_admin, v_note, 'ADM-09');
  elsif p_action = 'warn' then
    perform private.raise_code('VALIDATION_FAILED', 'a guest cannot be warned; use restrict to block the session');
  elsif p_action = 'restrict' then
    insert into public.ai_guest_blocks (anon_session_id, ip_hash, blocked_until, log_id, created_by)
    values (g.anon_session_id, g.ip_hash, now() + interval '7 days', g.id, p_admin);
  end if;

  update public.ai_query_logs
     set reviewed_by = p_admin, reviewed_at = now(), action = p_action, action_note = v_note
   where id = p_id;

  insert into public.audit_log (actor_id, action, target_type, target_id, reason, meta)
  values (p_admin, 'ai_log.' || p_action::text, 'ai_query_log', p_id::text, v_note,
          jsonb_build_object('userId', g.user_id, 'anonSessionId', g.anon_session_id,
                             'classification', g.classification));

  user_id := g.user_id;
  user_status := v_status;
  return next;
end;
$$;
revoke execute on function public.review_ai_log(uuid, uuid, public.ai_log_action, text) from public, anon, authenticated;
grant execute on function public.review_ai_log(uuid, uuid, public.ai_log_action, text) to service_role;

-- ---------------------------------------------------------------------------
-- ADM-10: user list with e-mail (auth.users) for admins. Deleted accounts are not listed.
-- ---------------------------------------------------------------------------
create or replace function public.admin_users(
  p_role public.app_role default null,
  p_status public.account_status default null,
  p_q text default null,
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (
  id uuid,
  display_name text,
  email text,
  role public.app_role,
  role_chosen boolean,
  status public.account_status,
  verified boolean,
  created_at timestamptz,
  total bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.display_name, u.email::text, p.role, p.role_chosen, p.status, p.verified,
         p.created_at, count(*) over () as total
  from public.profiles p
  left join auth.users u on u.id = p.id
  where p.deleted_at is null
    and (p_role is null or p.role = p_role)
    and (p_status is null or p.status = p_status)
    and (
      coalesce(trim(p_q), '') = ''
      or p.display_name ilike '%' || replace(replace(replace(trim(p_q), '\', '\\'), '%', '\%'), '_', '\_') || '%'
      or u.email ilike '%' || replace(replace(replace(trim(p_q), '\', '\\'), '%', '\%'), '_', '\_') || '%'
    )
  order by p.created_at desc, p.id
  limit greatest(1, least(p_limit, 50)) offset greatest(0, p_offset);
$$;
revoke execute on function public.admin_users(public.app_role, public.account_status, text, integer, integer) from public, anon, authenticated;
grant execute on function public.admin_users(public.app_role, public.account_status, text, integer, integer) to service_role;

-- ---------------------------------------------------------------------------
-- JOB-01 (FR-VIEW-03): reminders 24 h and 2 h before a confirmed viewing (OI-11), to both
-- parties. Marks what it sent, so re-runs send nothing twice (NFR-REL-04). Inside 2 h only the
-- 2 h reminder goes out.
-- ---------------------------------------------------------------------------
create or replace function public.job_viewing_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v record;
  n integer := 0;
  is_2h boolean;
  msg text;
begin
  for v in
    select vw.id, vw.listing_id, vw.tenant_id, vw.owner_id, vw.start_at,
           vw.reminder_24h_sent_at, vw.reminder_2h_sent_at, l.title
    from public.viewings vw
    join public.listings l on l.id = vw.listing_id
    where vw.status = 'confirmed'
      and vw.start_at > now()
      and (
        (vw.reminder_2h_sent_at is null and vw.start_at <= now() + interval '2 hours')
        or (vw.reminder_24h_sent_at is null and vw.start_at <= now() + interval '24 hours')
      )
    order by vw.start_at
    for update of vw skip locked
  loop
    is_2h := v.reminder_2h_sent_at is null and v.start_at <= now() + interval '2 hours';
    msg := format('Viewing %s %s, %s.', v.title,
                  case when is_2h then 'sebentar lagi' else 'besok' end, private.fmt_wib(v.start_at));
    perform private.notify(v.tenant_id, 'viewing_reminder', 'Pengingat viewing', msg, '/akun/viewing');
    perform private.notify(v.owner_id, 'viewing_reminder', 'Pengingat viewing', msg, '/pemilik/jadwal');
    update public.viewings
       set reminder_24h_sent_at = coalesce(reminder_24h_sent_at, now()),
           reminder_2h_sent_at = case when is_2h then now() else reminder_2h_sent_at end
     where id = v.id;
    n := n + 1;
  end loop;
  return n;
end;
$$;
revoke execute on function public.job_viewing_reminders() from public, anon, authenticated;
grant execute on function public.job_viewing_reminders() to service_role;

-- ---------------------------------------------------------------------------
-- JOB-04 (FR-VIEW-06, D-7): confirmed viewings whose end has passed become completed.
-- ---------------------------------------------------------------------------
create or replace function public.job_complete_viewings()
returns integer
language sql
security definer
set search_path = ''
as $$
  with done as (
    update public.viewings
       set status = 'completed', completed_at = now(), pending_reschedule = null
     where status = 'confirmed' and end_at <= now()
    returning 1
  )
  select count(*)::int from done;
$$;
revoke execute on function public.job_complete_viewings() from public, anon, authenticated;
grant execute on function public.job_complete_viewings() to service_role;

-- ---------------------------------------------------------------------------
-- JOB-02 (FR-VIEW-04): requests the owner has not confirmed within 24 h. The API computes up to
-- three alternative free slots (BR-05) and calls this per viewing; it claims the viewing and
-- notifies the tenant in one step, so a re-run never sends twice. Returns false if already sent
-- or no longer eligible.
-- ---------------------------------------------------------------------------
create or replace function public.job_unconfirmed_alert(p_viewing uuid, p_alternatives text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v record;
begin
  update public.viewings vw
     set unconfirmed_alert_sent_at = now()
    from public.listings l
   where vw.id = p_viewing
     and l.id = vw.listing_id
     and vw.status = 'requested'
     and vw.unconfirmed_alert_sent_at is null
     and vw.created_at <= now() - interval '24 hours'
     and vw.start_at > now()
  returning vw.id, vw.tenant_id, vw.listing_id, vw.start_at, l.title into v;
  if v.id is null then
    return false;
  end if;

  perform private.notify(v.tenant_id, 'viewing_unconfirmed_24h', 'Pemilik belum mengonfirmasi',
    format('Permintaan viewing %s pada %s belum dikonfirmasi pemilik dalam 24 jam. %s',
      v.title, private.fmt_wib(v.start_at),
      coalesce(nullif(p_alternatives, ''), 'Belum ada jadwal kosong lain dalam 14 hari ke depan.')),
    '/kos/' || v.listing_id || '/viewing');
  return true;
end;
$$;
revoke execute on function public.job_unconfirmed_alert(uuid, text) from public, anon, authenticated;
grant execute on function public.job_unconfirmed_alert(uuid, text) to service_role;
