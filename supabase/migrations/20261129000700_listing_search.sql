-- Listing read model + search (LST-01…04, OWN-01/03, FAV-*, AI-01 reuse the same query).

-- One row per listing with the joined/derived fields every listing response needs.
-- security_invoker: callers only see listings their RLS allows (public: active only, BR-02).
create view public.listing_rows
with (security_invoker = true)
as
select
  l.*,
  a.name as area_name,
  extensions.st_y(l.location::extensions.geometry) as lat,
  extensions.st_x(l.location::extensions.geometry) as lng,
  pc.display_name as owner_display_name,
  coalesce(pc.verified, false) as owner_verified, -- BR-03: the owner row is the single source
  pc.verified_at as owner_verified_at,
  (
    select p.storage_path from public.listing_photos p
    where p.listing_id = l.id and (p.approved or l.owner_id = auth.uid())
    order by p.sort_order, p.created_at
    limit 1
  ) as cover_path
from public.listings l
left join public.areas a on a.id = l.area_id
left join public.profile_cards pc on pc.id = l.owner_id;

grant select on public.listing_rows to anon, authenticated, service_role;

-- LST-01 / LST-03 / AI-01. All filters are optional and combined with AND (FR-FLT-02).
-- Default order (no p_sort): verified owners first (D-5), then newest.
create or replace function public.search_listings(
  p_price_min integer default null,
  p_price_max integer default null,
  p_areas text[] default null,
  p_gender public.gender default null,
  p_facilities text[] default null,
  p_cooking_allowed boolean default null,
  p_no_curfew boolean default null,
  p_campus_id text default null,
  p_max_distance_km numeric default null,
  p_verified_only boolean default null,
  p_q text default null,
  p_bbox double precision[] default null, -- [minLng, minLat, maxLng, maxLat]
  p_ids uuid[] default null,
  p_sort text default null,               -- monthlyTotal | rating | distance | updatedAt, "-" = desc
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (
  id uuid,
  distance_km double precision,
  total_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  with campus as (
    select c.location from public.campuses c where c.id = p_campus_id
  ),
  matched as (
    select
      r.id,
      r.monthly_total,
      r.rating_avg,
      r.updated_at,
      r.owner_verified,
      case when p_campus_id is null then null
           else extensions.st_distance(r.location, (select location from campus)) / 1000.0
      end as distance_km
    from public.listing_rows r
    where r.status = 'active'
      and (p_price_min is null or r.monthly_total >= p_price_min)
      and (p_price_max is null or r.monthly_total <= p_price_max)
      and (p_areas is null or cardinality(p_areas) = 0 or r.area_name = any (p_areas))
      and (p_gender is null or r.gender = p_gender)
      and (p_facilities is null or r.facilities @> p_facilities)
      and (p_cooking_allowed is null or r.cooking_allowed = p_cooking_allowed)
      and (p_no_curfew is not true or r.curfew is null)
      and (p_verified_only is not true or r.owner_verified)
      and (p_ids is null or r.id = any (p_ids))
      and (p_q is null or (r.title || ' ' || r.kos_name || ' ' || coalesce(r.area_name, '')) ilike '%' || p_q || '%')
      and (p_bbox is null or extensions.st_intersects(
             r.location,
             extensions.st_makeenvelope(p_bbox[1], p_bbox[2], p_bbox[3], p_bbox[4], 4326)::extensions.geography))
      and (p_campus_id is null or exists (select 1 from campus))
      and (p_max_distance_km is null or p_campus_id is null or extensions.st_dwithin(
             r.location, (select location from campus), p_max_distance_km * 1000))
  )
  select m.id, m.distance_km, count(*) over () as total_count
  from matched m
  order by
    case when p_sort is null then m.owner_verified end desc,
    case when p_sort = 'monthlyTotal' then m.monthly_total end asc,
    case when p_sort = '-monthlyTotal' then m.monthly_total end desc,
    case when p_sort = 'rating' then m.rating_avg end asc nulls first,
    case when p_sort = '-rating' then m.rating_avg end desc nulls last,
    case when p_sort = 'distance' then m.distance_km end asc,
    case when p_sort = '-distance' then m.distance_km end desc,
    case when p_sort = 'updatedAt' then m.updated_at end asc,
    m.updated_at desc,
    m.id
  limit p_limit offset p_offset;
$$;

grant execute on function public.search_listings to anon, authenticated, service_role;

-- LST-02 (D-3): verified owners' active listings, best rating among those with ≥ 3 reviews first,
-- then newest. Max 8.
create or replace function public.featured_listings(p_limit integer default 8)
returns setof uuid
language sql
stable
security invoker
set search_path = ''
as $$
  select r.id from public.listing_rows r
  where r.status = 'active' and r.owner_verified
  order by (r.rating_count >= 3) desc,
           case when r.rating_count >= 3 then r.rating_avg end desc nulls last,
           r.updated_at desc
  limit least(p_limit, 8);
$$;
grant execute on function public.featured_listings to anon, authenticated, service_role;

-- FR-LST-05 / LST-04 nearbyCampuses and ListingCard.distanceKm.
create or replace function public.listing_campus_distances(p_listing uuid, p_limit integer default 5)
returns table (campus_id text, name text, short_name text, distance_km double precision)
language sql
stable
security invoker
set search_path = ''
as $$
  select c.id, c.name, c.short_name, extensions.st_distance(l.location, c.location) / 1000.0
  from public.listings l cross join public.campuses c
  where l.id = p_listing and l.location is not null
  order by 4
  limit p_limit;
$$;
grant execute on function public.listing_campus_distances to anon, authenticated, service_role;
