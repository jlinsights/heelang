/**
 * @jest-environment node
 */
import fs from 'fs'
import path from 'path'

// 작품 원본(고해상도 {slug}.jpg)은 배포되지 않는 assets/artwork-originals/ 에만 둔다.
// public/ 에 있으면 Vercel 이 그대로 내주어 누구나 내려받는다
// (2026-12-05 /Images/Artworks/2025/heelang-way-2025.jpg 가 200 으로 열렸다).
// 사이트가 쓰는 건 -thumb·-medium·-large 축소본뿐이다.

const ROOT = path.join(__dirname, '..', '..')
const PUBLIC_ARTWORKS = path.join(ROOT, 'public', 'Images', 'Artworks')
const ORIGINALS_DIR = path.join(ROOT, 'assets', 'artwork-originals')
const SIZED = /-(thumb|medium|large)\.jpe?g$/i

function listFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    return entry.isDirectory() ? listFiles(full) : [full]
  })
}

describe('작품 원본은 공개 폴더에 두지 않는다', () => {
  it('public/Images/Artworks 에는 축소본(-thumb·-medium·-large)만 있다', () => {
    const originals = listFiles(PUBLIC_ARTWORKS)
      .filter((file) => /\.(jpe?g|png|tiff?)$/i.test(file))
      .filter((file) => !SIZED.test(file))
      .map((file) => path.relative(ROOT, file))
    expect(originals).toEqual([])
  })

  it('축소본마다 원본이 assets/artwork-originals 에 있다', () => {
    const missing = listFiles(PUBLIC_ARTWORKS)
      .filter((file) => /-medium\.jpe?g$/i.test(file))
      .map((file) =>
        path
          .relative(PUBLIC_ARTWORKS, file)
          .replace(/-medium(\.jpe?g)$/i, '$1')
      )
      .filter((rel) => !fs.existsSync(path.join(ORIGINALS_DIR, rel)))
    expect(missing).toEqual([])
  })
})
