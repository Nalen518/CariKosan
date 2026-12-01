-- LOCAL DEV SEED ONLY. Runs on `supabase db reset`, never on `db push` to production.
--
-- Areas and campuses are real reference data now and live in migration
-- 20261201000100_ugm_areas_campuses.sql (SRD OI-5), so they are not seeded here.

-- Dev accounts (password for all: "password123"). Admins can only come from seed/migration
-- (FR-AUTH-03): the signup trigger rejects role=admin, so the admin is created as a tenant and
-- promoted below.
do $$
declare
  u record;
begin
  for u in
    select * from (values
      ('00000000-0000-4000-8000-000000000001'::uuid, 'admin@carikosan.test',  'Admin CariKosan', 'tenant'),
      ('00000000-0000-4000-8000-000000000002'::uuid, 'sri@carikosan.test',    'Ibu Sri',         'owner'),
      ('00000000-0000-4000-8000-000000000003'::uuid, 'keisha@carikosan.test', 'Keisha',          'tenant')
    ) as t(id, email, name, role)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
      extensions.crypt('password123', extensions.gen_salt('bf')), now(),
      '{"provider": "email", "providers": ["email"]}',
      jsonb_build_object('display_name', u.name, 'role', u.role), now(), now(),
      '', '', '', ''
    ) on conflict (id) do nothing;

    insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), u.id, u.id::text, 'email',
      jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
      now(), now(), now()
    ) on conflict do nothing;
  end loop;
end $$;

update public.profiles set role = 'admin', role_chosen = true
where id = '00000000-0000-4000-8000-000000000001';
