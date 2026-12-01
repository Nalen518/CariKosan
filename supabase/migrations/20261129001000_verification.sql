-- Step 4: owner verification (VER-01…03, ADM-03…05, JOB-03; SRD §4.8, API_Contract.md §3.11/§3.13).
-- Every function here is service-role only: the API checks the caller's role first (§1.2).
-- NIK/name/DOB are encrypted with pgcrypto using KTP_ENCRYPTION_KEY, which the API passes in and
-- which is never stored in the database (NFR-SEC-04).

-- ---------------------------------------------------------------------------
-- VER-02: store a submission with encrypted OCR fields and put it in the admin queue.
-- ---------------------------------------------------------------------------
create or replace function public.submit_verification(
  p_owner uuid,
  p_path text,
  p_consent_text text,
  p_ocr_status public.ocr_status,
  p_key text,
  -- null when OCR failed or could not read the field
  p_nik text default null,
  p_name text default null,
  p_dob text default null,
  p_confidence jsonb default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if coalesce(p_key, '') = '' then
    perform private.raise_code('VALIDATION_FAILED', 'encryption key missing');
  end if;
  -- One-time verification; a rejected owner may resubmit (FR-VER-08).
  if exists (select 1 from public.profiles where id = p_owner and verified) then
    perform private.raise_code('INVALID_STATE', 'already verified');
  end if;
  if exists (
    select 1 from public.owner_verifications
    where owner_id = p_owner and status in ('pending_review', 'approved')
  ) then
    perform private.raise_code('INVALID_STATE', 'a verification is already pending or approved');
  end if;

  insert into public.owner_verifications (
    owner_id, status, storage_path, nik_enc, name_enc, dob_enc, confidence, ocr_status,
    consent_text, consent_at
  ) values (
    p_owner, 'pending_review', p_path,
    case when p_nik is null then null else extensions.armor(extensions.pgp_sym_encrypt(p_nik, p_key)) end,
    case when p_name is null then null else extensions.armor(extensions.pgp_sym_encrypt(p_name, p_key)) end,
    case when p_dob is null then null else extensions.armor(extensions.pgp_sym_encrypt(p_dob, p_key)) end,
    p_confidence, p_ocr_status, p_consent_text, now()
  )
  returning id into v_id;
  return v_id;
end;
$$;
revoke execute on function public.submit_verification(uuid, text, text, public.ocr_status, text, text, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.submit_verification(uuid, text, text, public.ocr_status, text, text, text, text, jsonb)
  to service_role;

-- ---------------------------------------------------------------------------
-- ADM-04: decrypted OCR fields of one submission (null once decided).
-- ---------------------------------------------------------------------------
create or replace function public.verification_fields(p_id uuid, p_key text)
returns table (nik text, name text, dob text)
language sql
stable
security definer
set search_path = ''
as $$
  select
    case when v.nik_enc is null then null else extensions.pgp_sym_decrypt(extensions.dearmor(v.nik_enc), p_key) end,
    case when v.name_enc is null then null else extensions.pgp_sym_decrypt(extensions.dearmor(v.name_enc), p_key) end,
    case when v.dob_enc is null then null else extensions.pgp_sym_decrypt(extensions.dearmor(v.dob_enc), p_key) end
  from public.owner_verifications v
  where v.id = p_id;
$$;
revoke execute on function public.verification_fields(uuid, text) from public, anon, authenticated;
grant execute on function public.verification_fields(uuid, text) to service_role;

-- ---------------------------------------------------------------------------
-- ADM-05: decision in one transaction. Sets the decision and the owner's verified flag, wipes the
-- KTP data (FR-VER-05), writes the audit entry and notifies the owner. Returns the storage path so
-- the API can delete the object right after (JOB-03 sweeps it if that delete ever fails).
-- ---------------------------------------------------------------------------
create or replace function public.decide_verification(
  p_id uuid,
  p_admin uuid,
  p_decision text,
  p_rationale text
)
returns table (owner_id uuid, storage_path text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.owner_verifications%rowtype;
begin
  if not exists (select 1 from public.profiles where id = p_admin and role = 'admin' and deleted_at is null) then
    perform private.raise_code('FORBIDDEN');
  end if;
  if p_decision not in ('approve', 'reject') then
    perform private.raise_code('VALIDATION_FAILED', 'decision must be approve or reject');
  end if;
  if char_length(trim(coalesce(p_rationale, ''))) < 10 then
    perform private.raise_code('VALIDATION_FAILED', 'rationale must be at least 10 characters');
  end if;

  select * into v from public.owner_verifications where id = p_id for update;
  if not found then
    perform private.raise_code('NOT_FOUND');
  end if;
  if v.status <> 'pending_review' then
    perform private.raise_code('INVALID_STATE', 'already decided');
  end if;

  update public.owner_verifications
     set status = case when p_decision = 'approve' then 'approved'::public.verification_status
                       else 'rejected'::public.verification_status end,
         decided_by = p_admin,
         decided_at = now(),
         rationale = trim(p_rationale),
         storage_path = null,
         nik_enc = null,
         name_enc = null,
         dob_enc = null,
         confidence = null
   where id = p_id;

  -- BR-03 / FR-VER-06: the owner row is the single source of the badge.
  if p_decision = 'approve' then
    update public.profiles set verified = true, verified_at = now() where id = v.owner_id;
  end if;

  insert into public.audit_log (actor_id, action, target_type, target_id, reason, meta)
  values (
    p_admin,
    case when p_decision = 'approve' then 'verification.approved' else 'verification.rejected' end,
    'owner_verification',
    p_id::text,
    trim(p_rationale),
    jsonb_build_object('ownerId', v.owner_id, 'ocrStatus', v.ocr_status)
  );

  if p_decision = 'approve' then
    perform private.notify(v.owner_id, 'verification_decided', 'Verifikasi disetujui',
      'Identitasmu sudah diverifikasi. Badge Terverifikasi sekarang tampil di semua listingmu.',
      '/pemilik/verifikasi');
  else
    perform private.notify(v.owner_id, 'verification_decided', 'Verifikasi ditolak',
      'Verifikasi identitasmu ditolak. Alasan: ' || trim(p_rationale) || ' Kamu bisa mengirim ulang foto KTP.',
      '/pemilik/verifikasi');
  end if;

  owner_id := v.owner_id;
  storage_path := v.storage_path;
  return next;
end;
$$;
revoke execute on function public.decide_verification(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.decide_verification(uuid, uuid, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- JOB-03: storage objects nobody references any more, older than p_min_age.
--   ktp            → not the path of a pending submission (abandoned uploads, and decided ones
--                    whose delete failed; FR-VER-05)
--   listing-photos → never registered via OWN-08
-- ---------------------------------------------------------------------------
create or replace function public.orphan_storage_objects(p_bucket text, p_min_age interval, p_limit integer)
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select o.name
  from storage.objects o
  where o.bucket_id = p_bucket
    and p_bucket in ('ktp', 'listing-photos')
    and o.created_at < now() - p_min_age
    and case p_bucket
      when 'ktp' then not exists (
        select 1 from public.owner_verifications v
        where v.storage_path = o.name and v.status = 'pending_review')
      else not exists (
        select 1 from public.listing_photos p where p.storage_path = o.name)
    end
  order by o.created_at
  limit greatest(1, least(p_limit, 1000));
$$;
revoke execute on function public.orphan_storage_objects(text, interval, integer) from public, anon, authenticated;
grant execute on function public.orphan_storage_objects(text, interval, integer) to service_role;
