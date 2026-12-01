-- Database rule tests. Run with: npx supabase test db
-- Each test acts as a real client role (anon / authenticated with a JWT), so RLS and grants apply.
begin;
-- `supabase test db --linked` logs in as a temporary CLI role; run as postgres like migrations do.
set local role postgres;
create extension if not exists pgtap with schema extensions;
-- pgTAP may already be installed in another schema; put wherever it lives on the search path.
do $$
declare s text;
begin
  select n.nspname into s from pg_extension e join pg_namespace n on n.oid = e.extnamespace
  where e.extname = 'pgtap';
  perform set_config('search_path', 'public, extensions, ' || quote_ident(s), true);
end $$;
select plan(27);

-- Helpers -------------------------------------------------------------------
create or replace function pg_temp.new_user(p_id uuid, p_email text, p_meta jsonb)
returns void language sql as $$
  insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', p_email, p_meta, now(), now());
$$;

create or replace function pg_temp.act_as(p_id uuid)
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

create or replace function pg_temp.act_as_anon()
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role": "anon"}', true);
  perform set_config('role', 'anon', true);
end $$;

create or replace function pg_temp.reset_role()
returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
end $$;

-- Fixtures (as postgres) -----------------------------------------------------
select pg_temp.new_user('11111111-0000-4000-8000-000000000001', 'owner@t.test',  '{"role": "owner", "display_name": "Bu Owner"}');
select pg_temp.new_user('11111111-0000-4000-8000-000000000002', 'tenant@t.test', '{"role": "tenant"}');
select pg_temp.new_user('11111111-0000-4000-8000-000000000003', 'google@t.test', '{"full_name": "Google User"}');
select pg_temp.new_user('11111111-0000-4000-8000-000000000004', 'owner2@t.test', '{"role": "owner"}');
insert into public.areas (id, name) values ('22222222-0000-4000-8000-000000000001', 'Test Area');
update public.profiles set phone = '081234567890' where id = '11111111-0000-4000-8000-000000000001';

-- Signup trigger (API_Contract.md §1.3) -------------------------------------
select is(
  (select role::text || '/' || role_chosen from public.profiles where id = '11111111-0000-4000-8000-000000000001'),
  'owner/true', 'signup with role=owner stores the role as chosen');
select is(
  (select role::text || '/' || role_chosen from public.profiles where id = '11111111-0000-4000-8000-000000000003'),
  'tenant/false', 'Google signup without role must still pick one (ME-03)');
select throws_ok(
  $$ select pg_temp.new_user('11111111-0000-4000-8000-000000000009', 'x@t.test', '{"role": "admin"}') $$,
  'P0001', 'VALIDATION_FAILED', 'signup cannot self-assign admin (FR-AUTH-03)');

-- ME-03 choose_role ---------------------------------------------------------
select pg_temp.act_as('11111111-0000-4000-8000-000000000003');
select is((public.choose_role('owner')).role::text, 'owner', 'ME-03 sets the role once');
select throws_ok($$ select public.choose_role('tenant') $$, 'P0001', 'INVALID_STATE', 'ME-03 a second time is INVALID_STATE');

-- Profiles privacy (FR-AUTH-05) ---------------------------------------------
select pg_temp.act_as('11111111-0000-4000-8000-000000000002');
select is((select count(*)::int from public.profiles), 1, 'a user only sees their own profile row');
select throws_ok(
  $$ update public.profiles set role = 'admin' where id = '11111111-0000-4000-8000-000000000002' $$,
  '42501', null, 'users cannot change their own role');
select is(
  (select display_name from public.profile_cards where id = '11111111-0000-4000-8000-000000000001'),
  'Bu Owner', 'other users see the public profile card');
select hasnt_column('public', 'profile_cards', 'phone', 'profile card has no phone');

select pg_temp.act_as_anon();
select throws_ok($$ select * from public.profiles $$, '42501', null, 'anon cannot read profiles');

-- Listings (FR-OWN, BR-02) --------------------------------------------------
select pg_temp.act_as('11111111-0000-4000-8000-000000000002');
select throws_ok(
  $$ insert into public.listings (owner_id, title) values ('11111111-0000-4000-8000-000000000002', 'x') $$,
  '42501', null, 'tenants cannot create listings');

select pg_temp.act_as('11111111-0000-4000-8000-000000000001');
insert into public.listings (
  owner_id, kos_name, title, description, area_id, address, location, gender, total_rooms, available_rooms,
  rent, electricity_mode, electricity_amount, water_mode, water_amount, wifi_mode, wifi_amount,
  cleaning_mode, cleaning_amount, deposit, facilities, cooking_allowed, curfew, guest_policy, pets_allowed
) values (
  '11111111-0000-4000-8000-000000000001', 'Kos Uji', 'Kamar AC',
  'Deskripsi', '22222222-0000-4000-8000-000000000001', 'Jl. Uji', 'SRID=4326;POINT(110.37 -7.77)', 'putri', 6, 2,
  1300000, 'estimate', 100000, 'included', 0, 'included', 0, 'fixed', 25000, 500000, '{ac,wifi}', true, '22:00',
  'same_gender_only', false
);
-- Clients cannot choose ids; pin it as postgres so the rest of the test can refer to it.
select pg_temp.reset_role();
update public.listings set id = '33333333-0000-4000-8000-000000000001' where kos_name = 'Kos Uji';
select pg_temp.act_as('11111111-0000-4000-8000-000000000001');
select is(
  (select status::text || '/' || monthly_total from public.listings where id = '33333333-0000-4000-8000-000000000001'),
  'draft/1425000', 'new listing is a draft and monthly_total follows BR-01');

select throws_ok(
  $$ update public.listings set status = 'active' where id = '33333333-0000-4000-8000-000000000001' $$,
  'P0001', 'INVALID_STATE', 'owner cannot activate a draft directly');
select throws_ok(
  $$ update public.listings set status = 'pending_review' where id = '33333333-0000-4000-8000-000000000001' $$,
  'P0001', 'NOT_ELIGIBLE', 'submitting with fewer than 3 photos is NOT_ELIGIBLE (OWN-05)');

select throws_ok(
  $$ insert into public.listing_photos (listing_id, storage_path, sort_order, approved)
     values ('33333333-0000-4000-8000-000000000001', 'listings/a/0.jpg', 0, true) $$,
  '42501', null, 'owners cannot self-approve photos');
insert into public.listing_photos (listing_id, storage_path, sort_order) values
  ('33333333-0000-4000-8000-000000000001', 'listings/a/1.jpg', 0),
  ('33333333-0000-4000-8000-000000000001', 'listings/a/2.jpg', 1),
  ('33333333-0000-4000-8000-000000000001', 'listings/a/3.jpg', 2);
update public.listings set status = 'pending_review' where id = '33333333-0000-4000-8000-000000000001';
select is(
  (select status::text from public.listings where id = '33333333-0000-4000-8000-000000000001'),
  'pending_review', 'with 3 photos the listing can be submitted');

select pg_temp.act_as('11111111-0000-4000-8000-000000000004');
-- Scoped to the test listing so the test also holds on a seeded database.
select is((select count(*)::int from public.listings where id = '33333333-0000-4000-8000-000000000001'), 0, 'another owner cannot see a non-active listing');

-- Admin approves (service role path)
select pg_temp.reset_role();
update public.listings set status = 'active' where id = '33333333-0000-4000-8000-000000000001';
update public.listing_photos set approved = true where listing_id = '33333333-0000-4000-8000-000000000001';

select pg_temp.act_as_anon();
select is((select count(*)::int from public.listing_photos where listing_id = '33333333-0000-4000-8000-000000000001'), 3, 'approved photos of an active listing are public');

select pg_temp.act_as('11111111-0000-4000-8000-000000000001');
update public.listings set available_rooms = 1 where id = '33333333-0000-4000-8000-000000000001';
select is((select status::text from public.listings where id = '33333333-0000-4000-8000-000000000001'),
  'active', 'changing only availableRooms keeps it active (OWN-04)');
update public.listings set rent = 1400000 where id = '33333333-0000-4000-8000-000000000001';
select is((select status::text from public.listings where id = '33333333-0000-4000-8000-000000000001'),
  'pending_review', 'changing the price sends it back to moderation (OWN-04)');

select pg_temp.reset_role();
update public.listings set status = 'active' where id = '33333333-0000-4000-8000-000000000001';

-- Viewings (VW-02) ----------------------------------------------------------
select pg_temp.act_as('11111111-0000-4000-8000-000000000002');
insert into public.viewings (listing_id, tenant_id, start_at, end_at)
values ('33333333-0000-4000-8000-000000000001',
        '11111111-0000-4000-8000-000000000002', '2030-01-07 10:00+07', '2030-01-07 10:00+07');
select pg_temp.reset_role();
update public.viewings set id = '44444444-0000-4000-8000-000000000001' where start_at = '2030-01-07 10:00+07';
select pg_temp.act_as('11111111-0000-4000-8000-000000000002');
select is(
  (select owner_id from public.viewings where id = '44444444-0000-4000-8000-000000000001'),
  '11111111-0000-4000-8000-000000000001'::uuid, 'viewing owner comes from the listing, not the client');
select throws_ok(
  $$ insert into public.viewings (listing_id, tenant_id, start_at, end_at)
     values ('33333333-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000002',
             '2030-01-07 10:00+07', '2030-01-07 10:30+07') $$,
  '23505', null, 'the same slot cannot be double-booked (SLOT_TAKEN)');
select throws_ok(
  $$ update public.viewings set status = 'confirmed' where id = '44444444-0000-4000-8000-000000000001' $$,
  'P0001', 'INVALID_STATE', 'only the owner can confirm a viewing');

-- Reviews (REV-02) ----------------------------------------------------------
select throws_ok(
  $$ insert into public.reviews (listing_id, tenant_id, viewing_id, rating, text)
     values ('33333333-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000002',
             '44444444-0000-4000-8000-000000000001', 5, 'Kosnya bersih dan nyaman sekali.') $$,
  'P0001', 'NOT_ELIGIBLE', 'review needs a completed viewing');

-- KTP data (FR-VER-07) ------------------------------------------------------
select pg_temp.reset_role();
insert into public.owner_verifications (owner_id, storage_path, nik_enc, consent_text, consent_at)
values ('11111111-0000-4000-8000-000000000001', 'ktp/x/1.jpg', 'ciphertext', 'Saya setuju', now());
select pg_temp.act_as('11111111-0000-4000-8000-000000000001');
select is((select status::text from public.owner_verifications), 'pending_review', 'owner sees own verification status');
select throws_ok($$ select nik_enc from public.owner_verifications $$, '42501', null, 'owner cannot read encrypted NIK');

-- Audit log (FR-MOD-04) -----------------------------------------------------
select pg_temp.reset_role();
insert into public.audit_log (actor_id, action, target_type, target_id) values (null, 'test', 'x', '1');
select throws_ok($$ update public.audit_log set action = 'changed' $$, 'P0001', 'FORBIDDEN', 'audit log is append-only');

select * from finish();
rollback;
