-- ─────────────────────────────────────────────────────────────────
-- Storage bucket policies
-- Run AFTER creating buckets in Supabase dashboard:
--   avatar-uploads  (private)
--   generated-videos (private)
--   thumbnails      (public)
--   brand-assets    (private)
-- ─────────────────────────────────────────────────────────────────

-- avatar-uploads: coaches upload their own footage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatar-uploads', 'avatar-uploads', false,
  2147483648,
  array['video/mp4', 'video/quicktime', 'video/webm']
) on conflict (id) do update set
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- generated-videos: private, owner-only
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'generated-videos', 'generated-videos', false,
  524288000,
  array['video/mp4']
) on conflict (id) do nothing;

-- thumbnails: public
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'thumbnails', 'thumbnails', true,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp']
) on conflict (id) do nothing;

-- brand-assets: logos etc
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'brand-assets', 'brand-assets', false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']
) on conflict (id) do nothing;

-- ─── Drop existing storage policies (idempotent) ─────────────────
drop policy if exists "avatar_uploads_insert" on storage.objects;
drop policy if exists "avatar_uploads_select" on storage.objects;
drop policy if exists "avatar_uploads_delete" on storage.objects;
drop policy if exists "videos_insert"         on storage.objects;
drop policy if exists "videos_select"         on storage.objects;
drop policy if exists "thumbnails_public_read" on storage.objects;
drop policy if exists "brand_assets_insert"   on storage.objects;
drop policy if exists "brand_assets_select"   on storage.objects;
drop policy if exists "brand_assets_update"   on storage.objects;
drop policy if exists "brand_assets_delete"   on storage.objects;

-- ─── Storage RLS policies ────────────────────────────────────────

-- avatar-uploads: each coach can only access their own folder
create policy "avatar_uploads_insert"
  on storage.objects for insert
  with check (bucket_id = 'avatar-uploads' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "avatar_uploads_select"
  on storage.objects for select
  using (bucket_id = 'avatar-uploads' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "avatar_uploads_delete"
  on storage.objects for delete
  using (bucket_id = 'avatar-uploads' and auth.uid()::text = (storage.foldername(name))[1]);

-- generated-videos: owner only
create policy "videos_insert"
  on storage.objects for insert
  with check (bucket_id = 'generated-videos' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "videos_select"
  on storage.objects for select
  using (bucket_id = 'generated-videos' and auth.uid()::text = (storage.foldername(name))[1]);

-- thumbnails: public read, service role writes
create policy "thumbnails_public_read"
  on storage.objects for select
  using (bucket_id = 'thumbnails');

-- brand-assets: owner CRUD
create policy "brand_assets_insert"
  on storage.objects for insert
  with check (bucket_id = 'brand-assets' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "brand_assets_select"
  on storage.objects for select
  using (bucket_id = 'brand-assets' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "brand_assets_update"
  on storage.objects for update
  using (bucket_id = 'brand-assets' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "brand_assets_delete"
  on storage.objects for delete
  using (bucket_id = 'brand-assets' and auth.uid()::text = (storage.foldername(name))[1]);
