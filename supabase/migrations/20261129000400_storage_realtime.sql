-- Storage buckets (SRD §2.1) and Realtime (API_Contract.md §5).

-- Uploads go straight to Storage through signed upload URLs that the API issues with the service
-- role (C-3, OWN-07, VER-01), so client roles get no storage.objects policies at all.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('listing-photos', 'listing-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  -- Private; read only through short-lived signed URLs (NFR-SEC-03).
  ('ktp', 'ktp', false, 5242880, array['image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Chat messages and the notification bell are delivered by Postgres Changes; RLS on these tables
-- decides who receives which rows.
alter publication supabase_realtime add table public.inquiry_messages;
alter publication supabase_realtime add table public.notifications;
