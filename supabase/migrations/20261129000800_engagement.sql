-- Step 5 read models + in-app notifications (VW-*, REV-*, INQ-*, NTF-*; API_Contract.md §3.7–3.12).

-- ---------------------------------------------------------------------------
-- Formatting helper: "2 Jul 2026, 09.00 WIB" (slots are always Asia/Jakarta, §1.5).
-- ---------------------------------------------------------------------------
create or replace function private.fmt_wib(p_ts timestamptz)
returns text
language sql
immutable
set search_path = ''
as $$
  select extract(day from t)::int || ' '
      || (array['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'])[extract(month from t)::int]
      || ' ' || extract(year from t)::int || ', ' || to_char(t, 'HH24.MI') || ' WIB'
  from (select p_ts at time zone 'Asia/Jakarta' as t) s;
$$;

-- ---------------------------------------------------------------------------
-- Viewing notifications (VW-02, VW-05…09). Only for calls made by a participant (auth.uid()
-- set); service-role writers (jobs, ME-05 erase_account) send their own notifications.
-- ---------------------------------------------------------------------------
create or replace function private.viewings_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  other uuid;
  title text;
  link_tenant constant text := '/akun/viewing';
  link_owner constant text := '/pemilik/jadwal';
  proposer text;
begin
  if me is null then
    return null;
  end if;
  select l.title into title from public.listings l where l.id = new.listing_id;
  other := case when me = new.owner_id then new.tenant_id else new.owner_id end;

  if tg_op = 'INSERT' then
    perform private.notify(new.owner_id, 'viewing_requested', 'Permintaan viewing baru',
      format('%s ingin melihat %s pada %s.',
        (select display_name from public.profile_cards where id = new.tenant_id), title, private.fmt_wib(new.start_at)),
      link_owner);
    return null;
  end if;

  -- Reschedule accepted (VW-08): start moved, proposal cleared. Tell the proposer.
  if new.start_at is distinct from old.start_at then
    proposer := old.pending_reschedule ->> 'proposedBy';
    perform private.notify(other,
      case when new.status = 'confirmed' then 'viewing_confirmed'::public.notification_type
           else 'viewing_requested'::public.notification_type end,
      'Usulan jadwal diterima',
      format('Viewing %s dipindah ke %s.', title, private.fmt_wib(new.start_at)),
      case when proposer = 'owner' then link_owner else link_tenant end);
    return null;
  end if;

  if new.status is distinct from old.status then
    if new.status = 'confirmed' then                                    -- VW-05 (FR-VIEW-07)
      perform private.notify(new.tenant_id, 'viewing_confirmed', 'Viewing dikonfirmasi',
        format('Pemilik mengonfirmasi viewing %s pada %s.', title, private.fmt_wib(new.start_at)), link_tenant);
    elsif new.status = 'cancelled' then                                 -- VW-06
      perform private.notify(other, 'viewing_cancelled', 'Viewing dibatalkan',
        format('Viewing %s pada %s dibatalkan.', title, private.fmt_wib(new.start_at))
          || coalesce(' Alasan: ' || new.cancel_reason, ''),
        case when other = new.owner_id then link_owner else link_tenant end);
    elsif new.status = 'no_show' then                                   -- VW-09
      perform private.notify(new.tenant_id, 'viewing_cancelled', 'Viewing ditandai tidak hadir',
        format('Pemilik menandai viewing %s pada %s sebagai tidak hadir. Ulasan yang menunggu untuk viewing ini dihapus.',
          title, private.fmt_wib(new.start_at)), link_tenant);
    end if;
    return null;
  end if;

  if new.pending_reschedule is distinct from old.pending_reschedule then
    if new.pending_reschedule is not null then                          -- VW-07
      perform private.notify(other, 'viewing_reschedule_proposed', 'Usulan jadwal baru',
        format('Ada usulan jadwal baru untuk viewing %s: %s.', title,
          private.fmt_wib((new.pending_reschedule ->> 'start')::timestamptz)),
        case when other = new.owner_id then link_owner else link_tenant end);
    elsif old.pending_reschedule is not null then                       -- VW-08 decline
      perform private.notify(other, 'viewing_reschedule_proposed', 'Usulan jadwal ditolak',
        format('Usulan jadwal untuk viewing %s ditolak. Jadwal tetap %s.', title, private.fmt_wib(new.start_at)),
        case when other = new.owner_id then link_owner else link_tenant end);
    end if;
  end if;
  return null;
end;
$$;

create trigger viewings_notify after insert or update on public.viewings
  for each row execute function private.viewings_notify();

-- Review published after the stay is confirmed (FR-REV-02).
create or replace function private.reviews_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'published' and old.status = 'pending_stay' then
    perform private.notify(new.tenant_id, 'review_published', 'Ulasan kamu sudah tayang',
      format('Ulasan kamu untuk %s sekarang tampil dengan badge Verified Stay.',
        (select l.title from public.listings l where l.id = new.listing_id)),
      '/akun/ulasan');
  end if;
  return null;
end;
$$;

create trigger reviews_notify after update on public.reviews
  for each row execute function private.reviews_notify();

-- New chat message → the other participant (FR-NOTIF; the body is not copied into the notification).
create or replace function private.inquiry_messages_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  i public.inquiries;
  title text;
begin
  select * into i from public.inquiries where id = new.inquiry_id;
  select l.title into title from public.listings l where l.id = i.listing_id;
  if new.sender_id = i.tenant_id then
    perform private.notify(i.owner_id, 'inquiry_message', 'Pesan baru',
      format('%s mengirim pesan tentang %s.',
        (select display_name from public.profile_cards where id = new.sender_id), title),
      '/pemilik/pesan?thread=' || i.id);
  else
    perform private.notify(i.tenant_id, 'inquiry_message', 'Pesan baru',
      format('Pemilik membalas pertanyaan kamu tentang %s.', title),
      '/kos/' || i.listing_id || '/tanya');
  end if;
  return null;
end;
$$;

create trigger inquiry_messages_notify after insert on public.inquiry_messages
  for each row execute function private.inquiry_messages_notify();

-- ---------------------------------------------------------------------------
-- Read models. These run as the view owner (so a participant still sees the listing title and
-- cover after the listing goes inactive) and filter to the caller's own rows themselves.
-- ---------------------------------------------------------------------------

-- Viewing object (§3.7) for participants. Service role sees all (jobs).
create view public.viewing_rows
with (security_invoker = false)
as
select
  v.*,
  l.title as listing_title,
  l.kos_name as listing_kos_name,
  a.name as listing_area,
  (
    select p.storage_path from public.listing_photos p
    where p.listing_id = l.id
    order by p.approved desc, p.sort_order, p.created_at
    limit 1
  ) as listing_cover_path,
  pc.display_name as tenant_display_name
from public.viewings v
join public.listings l on l.id = v.listing_id
left join public.areas a on a.id = l.area_id
left join public.profile_cards pc on pc.id = v.tenant_id
where v.tenant_id = auth.uid() or v.owner_id = auth.uid() or private.is_service();

revoke all on public.viewing_rows from anon, authenticated;
grant select on public.viewing_rows to authenticated, service_role;

-- INQ-02 inbox: one row per thread of the caller, with counterpart, last message and unread count.
create view public.inquiry_inbox
with (security_invoker = false)
as
select
  i.id,
  i.listing_id,
  l.title as listing_title,
  case when i.tenant_id = auth.uid() then i.owner_id else i.tenant_id end as counterpart_id,
  pc.display_name as counterpart_display_name,
  lm.body as last_body,
  lm.created_at as last_at,
  (
    select count(*) from public.inquiry_messages m
    where m.inquiry_id = i.id and m.sender_id <> auth.uid()
      and m.created_at > coalesce(r.last_read_at, '-infinity'::timestamptz)
  )::int as unread_count
from public.inquiries i
join public.listings l on l.id = i.listing_id
left join public.inquiry_reads r on r.inquiry_id = i.id and r.user_id = auth.uid()
left join public.profile_cards pc
  on pc.id = case when i.tenant_id = auth.uid() then i.owner_id else i.tenant_id end
left join lateral (
  select m.body, m.created_at from public.inquiry_messages m
  where m.inquiry_id = i.id order by m.created_at desc limit 1
) lm on true
where i.tenant_id = auth.uid() or i.owner_id = auth.uid();

revoke all on public.inquiry_inbox from anon, authenticated;
grant select on public.inquiry_inbox to authenticated;

-- Review objects (§3.8): public sees published only (BR-04); authors also see their own.
create view public.review_rows
with (security_invoker = false)
as
select
  r.id,
  r.listing_id,
  r.tenant_id,
  r.viewing_id,
  r.rating,
  r.text,
  r.status,
  r.published_at,
  r.created_at,
  pc.display_name as author_display_name,
  v.stay_confirmed,
  v.stay_from,
  v.stay_to,
  l.title as listing_title
from public.reviews r
join public.viewings v on v.id = r.viewing_id
join public.listings l on l.id = r.listing_id
left join public.profile_cards pc on pc.id = r.tenant_id
where r.status = 'published' or r.tenant_id = auth.uid() or private.is_service();

revoke all on public.review_rows from anon, authenticated;
grant select on public.review_rows to anon, authenticated, service_role;
