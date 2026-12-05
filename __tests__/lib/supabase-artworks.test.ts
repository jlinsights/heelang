import {
  fetchArtworksFromSupabase,
  heelangImageUrl,
  rowToArtwork,
  type HeelangArtworkRow,
} from '@/lib/supabase/heelang-artworks'

const URL_BASE = 'https://example.supabase.co'

const row: HeelangArtworkRow = {
  id: '00000000-0000-0000-0000-000000000001',
  airtable_id: 'recXXXXXXXXXXXXXX',
  slug: 'heelang-way-2025',
  title: '道 (길 도)',
  year: 2025,
  medium: '화선지에 먹',
  dimensions: '70cm x 70cm',
  description: '설명',
  artist_note: '작가 노트',
  category: null,
  tags: ['길'],
  featured: true,
  available: true,
  image_path: 'heelang/2025/heelang-way-2025',
  image_width: 800,
  image_height: 788,
  published: true,
  created_at: '2026-12-05T00:00:00Z',
  updated_at: '2026-12-05T00:00:00Z',
}

describe('heelangImageUrl', () => {
  it('공개 저장소 주소에 크기 접미사를 붙인다', () => {
    expect(heelangImageUrl(URL_BASE, 'heelang/2025/a', 'medium')).toBe(
      'https://example.supabase.co/storage/v1/object/public/artworks/heelang/2025/a-medium.jpg'
    )
  })
})

describe('rowToArtwork', () => {
  const artwork = rowToArtwork(row, URL_BASE)

  it('화면용 사진은 medium 크기, 픽셀 크기를 함께 넘긴다', () => {
    expect(artwork.imageUrl).toBe(
      `${URL_BASE}/storage/v1/object/public/artworks/heelang/2025/heelang-way-2025-medium.jpg`
    )
    expect(artwork.imageWidth).toBe(800)
    expect(artwork.imageHeight).toBe(788)
    expect(artwork.aspectRatio).toBe('800/788')
  })

  it('Airtable 시절과 같은 필드 이름·기본값으로 옮긴다', () => {
    expect(artwork).toMatchObject({
      id: row.id,
      slug: 'heelang-way-2025',
      title: '道 (길 도)',
      year: 2025,
      medium: '화선지에 먹',
      dimensions: '70cm x 70cm',
      description: '설명',
      artistNote: '작가 노트',
      category: '회화',
      tags: ['길'],
      featured: true,
      available: true,
    })
  })

  it('빈 값은 빈 문자열로 둔다 — 지어낸 값을 채우지 않는다', () => {
    const empty = rowToArtwork(
      { ...row, dimensions: null, description: null, artist_note: null },
      URL_BASE
    )
    expect(empty.dimensions).toBe('')
    expect(empty.description).toBe('')
    expect(empty.artistNote).toBe('')
  })
})

describe('fetchArtworksFromSupabase', () => {
  const originalFetch = global.fetch
  const originalEnv = { ...process.env }

  afterEach(() => {
    global.fetch = originalFetch
    process.env = { ...originalEnv }
  })

  it('환경 변수가 없으면 null (폴백 데이터로 넘어간다)', async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    global.fetch = jest.fn()
    await expect(fetchArtworksFromSupabase()).resolves.toBeNull()
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('공개 키로 공개 작품만 연도 내림차순으로 읽는다', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = URL_BASE
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test'
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => [row],
    })
    global.fetch = fetchMock as unknown as typeof fetch

    const artworks = await fetchArtworksFromSupabase()

    expect(artworks).toHaveLength(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toContain('/rest/v1/heelang_artworks?')
    expect(String(url)).toContain('published=eq.true')
    expect(String(url)).toContain('order=year.desc')
    expect(init.headers.apikey).toBe('sb_publishable_test')
  })

  it('fresh 로 부르면 Next 데이터 캐시를 건너뛴다 (API 새로고침용)', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = URL_BASE
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test'
    const fetchMock = jest.fn().mockResolvedValue({ ok: true, json: async () => [] })
    global.fetch = fetchMock as unknown as typeof fetch

    await fetchArtworksFromSupabase({ fresh: true })
    expect(fetchMock.mock.calls[0][1].cache).toBe('no-store')
    expect(fetchMock.mock.calls[0][1].next).toBeUndefined()

    await fetchArtworksFromSupabase()
    expect(fetchMock.mock.calls[1][1].next).toEqual({
      tags: ['artworks'],
      revalidate: 3600,
    })
  })

  it('응답이 실패면 예외를 던진다', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = URL_BASE
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test'
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 500,
      text: async () => 'boom',
    }) as unknown as typeof fetch
    await expect(fetchArtworksFromSupabase()).rejects.toThrow('500')
  })
})
