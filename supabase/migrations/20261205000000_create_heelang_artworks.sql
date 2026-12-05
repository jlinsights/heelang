-- Applied 2026-12-05 to the brushways Supabase project (clmkmhxttyiazomfqwmd)
-- as migration "create_heelang_artworks". Kept here as the record of the schema
-- this site reads; brushways-web owns the rest of that project.
--
-- Artworks of 희랑 공경순's personal portfolio site (heelang.orientalcalligraphy.org).
-- Separate from public.artworks, which brushways.org lists in full.
create table public.heelang_artworks (
  id uuid primary key default gen_random_uuid(),
  airtable_id text unique,
  slug text not null unique,
  title text not null,
  year integer not null check (year between 1900 and 2100),
  medium text not null default '화선지에 먹',
  dimensions text,
  description text,
  artist_note text,
  category text,
  tags text[] not null default '{}',
  featured boolean not null default false,
  available boolean not null default true,
  -- Storage path prefix in bucket "artworks", without size suffix:
  -- heelang/{year}/{slug}.{content-hash} → {prefix}-thumb.jpg / -medium.jpg / -large.jpg
  -- (the hash changes when the image changes, so URLs never serve a stale image)
  image_path text not null,
  image_width integer not null check (image_width > 0),
  image_height integer not null check (image_height > 0),
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.heelang_artworks is
  'HEELANG portfolio artworks. Not shown on brushways.org.';

alter table public.heelang_artworks enable row level security;

create policy "published heelang artworks are public"
  on public.heelang_artworks
  for select
  to anon, authenticated
  using (published);

create or replace function public.heelang_artworks_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger heelang_artworks_touch_updated_at
  before update on public.heelang_artworks
  for each row execute function public.heelang_artworks_touch_updated_at();
