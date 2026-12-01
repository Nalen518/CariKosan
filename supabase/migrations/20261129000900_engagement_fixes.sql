-- Follow-ups to 800: tenants only see moderated photos as a viewing cover (FR-LST-04), and the
-- inbox gets a has_unread flag so INQ-02 can sort "unread first, then newest" (FR-CHAT-04).

create or replace view public.viewing_rows
with (security_invoker = false)
as
select
  v.*,
  l.title as listing_title,
  l.kos_name as listing_kos_name,
  a.name as listing_area,
  (
    select p.storage_path from public.listing_photos p
    where p.listing_id = l.id and (p.approved or l.owner_id = auth.uid())
    order by p.sort_order, p.created_at
    limit 1
  ) as listing_cover_path,
  pc.display_name as tenant_display_name
from public.viewings v
join public.listings l on l.id = v.listing_id
left join public.areas a on a.id = l.area_id
left join public.profile_cards pc on pc.id = v.tenant_id
where v.tenant_id = auth.uid() or v.owner_id = auth.uid() or private.is_service();

drop view public.inquiry_inbox;
create view public.inquiry_inbox
with (security_invoker = false)
as
select
  t.*,
  t.unread_count > 0 as has_unread
from (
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
  where i.tenant_id = auth.uid() or i.owner_id = auth.uid()
) t;

revoke all on public.inquiry_inbox from anon, authenticated;
grant select on public.inquiry_inbox to authenticated;
