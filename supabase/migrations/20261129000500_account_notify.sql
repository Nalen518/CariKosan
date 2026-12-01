-- Notification helper (FR-NOTIF-01) and account erasure (ME-05, FR-AUTH-08).

-- In-app notification row. Email delivery (FR-NOTIF-02) is done by the API after the insert.
create or replace function private.notify(
  p_user uuid,
  p_type public.notification_type,
  p_title text,
  p_body text,
  p_link text default null
)
returns uuid
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, type, title, body, link)
  select p_user, p_type, p_title, p_body, p_link
  where exists (select 1 from public.profiles where id = p_user and deleted_at is null)
  returning id;
$$;
revoke execute on function private.notify(uuid, public.notification_type, text, text, text) from public, anon, authenticated;

-- ME-05. Called by the API with the service role, right before the Supabase Auth user is deleted.
-- Keeps the profile row as a tombstone so reviews and chat messages show "Pengguna terhapus".
create or replace function public.erase_account(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v record;
begin
  if exists (select 1 from public.profiles where id = p_user and role = 'admin') then
    raise exception using errcode = 'P0001', message = 'FORBIDDEN', detail = 'admins cannot delete themselves';
  end if;

  -- An owner's open viewings are cancelled with a notification to the tenant (API_Contract.md ME-05).
  for v in
    select vw.id, vw.tenant_id, l.title
    from public.viewings vw join public.listings l on l.id = vw.listing_id
    where vw.owner_id = p_user and vw.status in ('requested', 'confirmed')
  loop
    update public.viewings
       set status = 'cancelled', cancelled_by = p_user, cancel_reason = 'Akun pemilik dihapus', pending_reschedule = null
     where id = v.id;
    perform private.notify(
      v.tenant_id,
      'viewing_cancelled',
      'Jadwal viewing dibatalkan',
      format('Jadwal viewing untuk %s dibatalkan karena akun pemilik dihapus.', v.title),
      '/akun/viewing'
    );
  end loop;

  -- An owner's listings are deactivated (drafts and pending ones too, so nothing re-surfaces).
  update public.listings
     set status = 'inactive'
   where owner_id = p_user and status in ('active', 'pending_review');

  -- A pending KTP submission must not outlive the account (FR-VER-05). The API deletes the
  -- storage object; here the row with the encrypted fields goes.
  delete from public.owner_verifications where owner_id = p_user and status = 'pending_review';

  delete from public.favorites where tenant_id = p_user;
  delete from public.notifications where user_id = p_user;
  delete from public.inquiry_reads where user_id = p_user;
  delete from public.idempotency_keys where user_id = p_user;
  delete from public.owner_availability where owner_id = p_user;

  update public.profiles
     set display_name = null,
         phone = null,
         notification_prefs = '{}'::jsonb,
         deleted_at = now()
   where id = p_user;
end;
$$;
revoke execute on function public.erase_account(uuid) from public, anon, authenticated;
grant execute on function public.erase_account(uuid) to service_role;

-- Storage path of a pending KTP upload, so the API can delete the object before erase_account.
create or replace function public.pending_ktp_paths(p_user uuid)
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select storage_path from public.owner_verifications
  where owner_id = p_user and status = 'pending_review' and storage_path is not null;
$$;
revoke execute on function public.pending_ktp_paths(uuid) from public, anon, authenticated;
grant execute on function public.pending_ktp_paths(uuid) to service_role;
