-- Security fix (issue #5 item 1): owners cannot skip moderation by deactivating, editing and
-- reactivating a listing (OWN-04). Run: npx supabase test db --linked
begin;
set local role postgres;
create extension if not exists pgtap with schema extensions;
do $$
declare s text;
begin
  select n.nspname into s from pg_extension e join pg_namespace n on n.oid = e.extnamespace
  where e.extname = 'pgtap';
  perform set_config('search_path', format('%I, public, extensions', s), true);
end $$;
select plan(9);

create or replace function pg_temp.act_as(p_id uuid)
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
create or replace function pg_temp.reset_role()
returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
end $$;
create or replace function pg_temp.status()
returns text language sql as $$
  select status::text from public.listings where id = '33333333-0000-4000-8000-0000000000b1';
$$;
-- Admin approval, as ADM-02 does it (service path).
create or replace function pg_temp.approve()
returns void language plpgsql as $$
begin
  perform pg_temp.reset_role();
  update public.listings set status = 'active' where id = '33333333-0000-4000-8000-0000000000b1';
  update public.listing_photos set approved = true where listing_id = '33333333-0000-4000-8000-0000000000b1';
  perform pg_temp.act_as('11111111-0000-4000-8000-0000000000b1');
end $$;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', '11111111-0000-4000-8000-0000000000b1', 'authenticated',
        'authenticated', 'guard-owner@t.test', '{"role": "owner"}', now(), now());
insert into public.areas (id, name) values ('22222222-0000-4000-8000-0000000000b1', 'Guard Area');

select pg_temp.act_as('11111111-0000-4000-8000-0000000000b1');
insert into public.listings (
  owner_id, kos_name, title, description, area_id, address, location, gender, total_rooms, available_rooms,
  rent, electricity_mode, electricity_amount, water_mode, water_amount, wifi_mode, wifi_amount,
  cleaning_mode, cleaning_amount, deposit, facilities, cooking_allowed, curfew, guest_policy, pets_allowed
) values (
  '11111111-0000-4000-8000-0000000000b1', 'Kos Guard', 'Kamar A', 'Deskripsi',
  '22222222-0000-4000-8000-0000000000b1', 'Jl. Guard', 'SRID=4326;POINT(110.37 -7.77)', 'putri', 6, 2,
  1300000, 'included', 0, 'included', 0, 'included', 0, 'included', 0, 500000, '{wifi}', true, null,
  'same_gender_only', false
);
select pg_temp.reset_role();
update public.listings set id = '33333333-0000-4000-8000-0000000000b1' where kos_name = 'Kos Guard';
select pg_temp.act_as('11111111-0000-4000-8000-0000000000b1');
insert into public.listing_photos (listing_id, storage_path, sort_order) values
  ('33333333-0000-4000-8000-0000000000b1', 'listings/g/1.jpg', 0),
  ('33333333-0000-4000-8000-0000000000b1', 'listings/g/2.jpg', 1),
  ('33333333-0000-4000-8000-0000000000b1', 'listings/g/3.jpg', 2);
update public.listings set status = 'pending_review' where id = '33333333-0000-4000-8000-0000000000b1';
select pg_temp.approve();

-- The attack from the audit: deactivate, edit while inactive, reactivate with no edit.
update public.listings set status = 'inactive' where id = '33333333-0000-4000-8000-0000000000b1';
update public.listings set title = 'Kamar promo palsu', rent = 100000 where id = '33333333-0000-4000-8000-0000000000b1';
select is(pg_temp.status(), 'inactive', 'editing an inactive listing keeps it inactive');
update public.listings set status = 'active' where id = '33333333-0000-4000-8000-0000000000b1';
select is(pg_temp.status(), 'pending_review', 'deactivate -> edit -> reactivate goes to moderation, not live');

-- Edit and reactivate in one update.
select pg_temp.approve();
update public.listings set status = 'inactive' where id = '33333333-0000-4000-8000-0000000000b1';
update public.listings set status = 'active', description = 'Baru' where id = '33333333-0000-4000-8000-0000000000b1';
select is(pg_temp.status(), 'pending_review', 'edit + reactivate in one update goes to moderation');

-- Photo added while inactive.
select pg_temp.approve();
update public.listings set status = 'inactive' where id = '33333333-0000-4000-8000-0000000000b1';
insert into public.listing_photos (listing_id, storage_path, sort_order)
values ('33333333-0000-4000-8000-0000000000b1', 'listings/g/4.jpg', 3);
update public.listings set status = 'active' where id = '33333333-0000-4000-8000-0000000000b1';
select is(pg_temp.status(), 'pending_review', 'photo added while inactive -> reactivation goes to moderation');

-- No content change: reactivation is immediate (OWN-06), availableRooms alone does not count.
select pg_temp.approve();
update public.listings set status = 'inactive' where id = '33333333-0000-4000-8000-0000000000b1';
update public.listings set available_rooms = 1 where id = '33333333-0000-4000-8000-0000000000b1';
update public.listings set status = 'active' where id = '33333333-0000-4000-8000-0000000000b1';
select is(pg_temp.status(), 'active', 'reactivation without content edits stays live');

-- kos_name and area now count as content on an active listing.
update public.listings set kos_name = 'Kos Ganti Nama' where id = '33333333-0000-4000-8000-0000000000b1';
select is(pg_temp.status(), 'pending_review', 'renaming the kos sends it back to moderation');
select pg_temp.approve();
select pg_temp.reset_role();
insert into public.areas (id, name) values ('22222222-0000-4000-8000-0000000000b2', 'Guard Area 2');
select pg_temp.act_as('11111111-0000-4000-8000-0000000000b1');
update public.listings set area_id = '22222222-0000-4000-8000-0000000000b2' where id = '33333333-0000-4000-8000-0000000000b1';
select is(pg_temp.status(), 'pending_review', 'changing the area sends it back to moderation');

-- The owner cannot clear the flag themselves: there is no column grant (the trigger also refuses).
select pg_temp.approve();
update public.listings set status = 'inactive' where id = '33333333-0000-4000-8000-0000000000b1';
update public.listings set title = 'Lagi' where id = '33333333-0000-4000-8000-0000000000b1';
select throws_ok(
  $$ update public.listings set needs_review = false, status = 'active' where id = '33333333-0000-4000-8000-0000000000b1' $$,
  '42501', null, 'owner cannot clear needs_review (no column grant)');

-- Approval clears the flag, so a later plain reactivation is live again.
update public.listings set status = 'active' where id = '33333333-0000-4000-8000-0000000000b1';
select pg_temp.approve();
update public.listings set status = 'inactive' where id = '33333333-0000-4000-8000-0000000000b1';
update public.listings set status = 'active' where id = '33333333-0000-4000-8000-0000000000b1';
select is(pg_temp.status(), 'active', 'after approval a plain deactivate/reactivate stays live');

select * from finish();
rollback;
