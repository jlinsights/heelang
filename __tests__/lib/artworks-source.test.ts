/**
 * @jest-environment node
 */
import type { Artwork } from '@/lib/types'

jest.mock('@/lib/supabase/heelang-artworks', () => ({
  fetchArtworksFromSupabase: jest.fn(),
}))

const supabaseArtwork = {
  id: 'uuid-1',
  slug: 'heelang-way-2025',
  title: '道 (길 도)',
  year: 2025,
  medium: '화선지에 먹',
  dimensions: '70cm x 70cm',
  aspectRatio: '800/788',
  description: '',
  imageUrl:
    'https://example.supabase.co/storage/v1/object/public/artworks/heelang/2025/heelang-way-2025-medium.jpg',
  imageWidth: 800,
  imageHeight: 788,
  featured: true,
} satisfies Artwork

describe('getArtworks — 서버에서 작품 출처', () => {
  let getArtworks: typeof import('@/lib/artworks').getArtworks
  let getFeaturedArtworks: typeof import('@/lib/artworks').getFeaturedArtworks
  let fallbackArtworksData: Artwork[]
  let fetchMock: jest.Mock

  beforeEach(() => {
    jest.resetModules()
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    jest.spyOn(console, 'error').mockImplementation(() => {})
    ;({
      getArtworks,
      getFeaturedArtworks,
      fallbackArtworksData,
    } = require('@/lib/artworks'))
    fetchMock =
      require('@/lib/supabase/heelang-artworks').fetchArtworksFromSupabase
  })

  afterEach(() => jest.restoreAllMocks())

  it('Supabase 작품을 그대로 쓴다', async () => {
    fetchMock.mockResolvedValue([supabaseArtwork])
    await expect(getArtworks()).resolves.toEqual([supabaseArtwork])
  })

  it('설정이 없으면(null) 로컬 폴백 데이터를 쓴다', async () => {
    fetchMock.mockResolvedValue(null)
    await expect(getArtworks()).resolves.toBe(fallbackArtworksData)
  })

  it('공개 작품이 0점이면 빈 목록 — 비공개로 돌린 작품을 폴백으로 되살리지 않는다', async () => {
    fetchMock.mockResolvedValue([])
    await expect(getArtworks()).resolves.toEqual([])
    await expect(getFeaturedArtworks(3)).resolves.toEqual([])
  })

  it('Supabase 가 실패하면 로컬 폴백 데이터를 쓴다', async () => {
    fetchMock.mockRejectedValue(new Error('500'))
    await expect(getArtworks()).resolves.toBe(fallbackArtworksData)
  })

  it('대표작도 Supabase 작품에서 고른다', async () => {
    fetchMock.mockResolvedValue([
      { ...supabaseArtwork, slug: 'a', featured: false },
      supabaseArtwork,
    ])
    const featured = await getFeaturedArtworks(3)
    expect(featured.map((a) => a.slug)).toEqual(['heelang-way-2025'])
  })
})
