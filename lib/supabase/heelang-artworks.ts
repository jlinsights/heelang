// 작품 데이터의 출처: brushways Supabase 프로젝트의 public.heelang_artworks 테이블과
// 공개 저장소 "artworks" 의 heelang/ 폴더. brushways.org 가 쓰는 public.artworks 와는
// 별개다. 공개 키(publishable)로 읽기만 하고, RLS 가 published 행만 보여 준다.
// 데이터를 바꾸는 방법은 scripts/migrate-artworks-to-supabase.mjs 와 CLAUDE.md 참조.

import type { Artwork } from '@/lib/types'

const TABLE = 'heelang_artworks'
const BUCKET = 'artworks'
const DEFAULT_CATEGORY = '회화'
const REVALIDATE_SECONDS = 3600

export type HeelangImageSize = 'thumb' | 'medium' | 'large'

export interface HeelangArtworkRow {
  id: string
  airtable_id: string | null
  slug: string
  title: string
  year: number
  medium: string
  dimensions: string | null
  description: string | null
  artist_note: string | null
  category: string | null
  tags: string[]
  featured: boolean
  available: boolean
  image_path: string
  image_width: number
  image_height: number
  published: boolean
  created_at: string
  updated_at: string
}

export function heelangImageUrl(
  supabaseUrl: string,
  imagePath: string,
  size: HeelangImageSize
): string {
  const base = supabaseUrl.replace(/\/$/, '')
  return `${base}/storage/v1/object/public/${BUCKET}/${imagePath}-${size}.jpg`
}

export function rowToArtwork(
  row: HeelangArtworkRow,
  supabaseUrl: string
): Artwork {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    year: row.year,
    medium: row.medium,
    dimensions: row.dimensions ?? '',
    aspectRatio: `${row.image_width}/${row.image_height}`,
    description: row.description ?? '',
    imageUrl: heelangImageUrl(supabaseUrl, row.image_path, 'medium'),
    imageWidth: row.image_width,
    imageHeight: row.image_height,
    artistNote: row.artist_note ?? '',
    featured: row.featured,
    category: row.category ?? DEFAULT_CATEGORY,
    tags: row.tags,
    available: row.available,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

interface SupabaseConfig {
  url: string
  key: string
}

function readConfig(): SupabaseConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  return url && key ? { url: url.replace(/\/$/, ''), key } : null
}

interface FetchOptions {
  /** true 면 Next 데이터 캐시를 건너뛴다(`POST /api/artworks?action=refresh`). */
  fresh?: boolean
}

/**
 * 공개 작품 전체를 읽는다. 설정이 없으면 null(호출자가 폴백 데이터를 쓴다),
 * 요청이 실패하면 예외를 던진다. 공개 작품이 없으면 빈 배열이다.
 */
export async function fetchArtworksFromSupabase(
  options: FetchOptions = {}
): Promise<Artwork[] | null> {
  const config = readConfig()
  if (!config) return null

  const query = new URLSearchParams({
    select: '*',
    published: 'eq.true',
    order: 'year.desc,title.asc',
  })
  const res = await fetch(`${config.url}/rest/v1/${TABLE}?${query}`, {
    headers: { apikey: config.key, Authorization: `Bearer ${config.key}` },
    ...(options.fresh
      ? { cache: 'no-store' as const }
      : { next: { tags: ['artworks'], revalidate: REVALIDATE_SECONDS } }),
  })
  if (!res.ok) {
    throw new Error(
      `Supabase 작품 조회 실패: ${res.status} ${await res.text()}`
    )
  }
  const rows = (await res.json()) as HeelangArtworkRow[]
  return rows.map((row) => rowToArtwork(row, config.url))
}
