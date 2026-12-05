-- Applied 2026-12-05 to the brushways Supabase project (clmkmhxttyiazomfqwmd)
-- as migration "create_heelang_originals_bucket".
--
-- Private archive of the full-resolution HEELANG artwork scans
-- (heelang/{year}/{slug}.jpg). The site never reads it: pages use the public
-- "artworks" bucket (thumb/medium/large). Private so the originals cannot be
-- downloaded by visitors; only the service (secret) key can read or write.
-- No storage.objects policies are added on purpose.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('heelang-originals', 'heelang-originals', false, 20971520, array['image/jpeg'])
on conflict (id) do nothing;
