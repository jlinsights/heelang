import fs from 'fs'
import path from 'path'
import { GIL_EXHIBITION_EVENT } from '@/lib/structured-data/gil-exhibition'

const ROOT = path.join(__dirname, '..', '..')
const read = (file: string) => fs.readFileSync(path.join(ROOT, file), 'utf8')

describe('「길 道」 전시 구조화 데이터', () => {
  // schema.org EventScheduled: "taking place or has taken place on the startDate
  // as scheduled". 끝난 전시를 뜻하는 별도 값은 없다.
  it('예정대로 열린 지난 전시로 표기한다', () => {
    expect(GIL_EXHIBITION_EVENT['@type']).toBe('ExhibitionEvent')
    expect(GIL_EXHIBITION_EVENT.eventStatus).toBe(
      'https://schema.org/EventScheduled'
    )
    expect(GIL_EXHIBITION_EVENT.startDate).toBe('2025-06-18')
    expect(GIL_EXHIBITION_EVENT.endDate).toBe('2025-06-24')
  })

  it('전시 기록 페이지 주소를 가리킨다', () => {
    expect(GIL_EXHIBITION_EVENT.url).toBe(
      'https://heelang.orientalcalligraphy.org/exhibitions/gil'
    )
  })

  // Google: "Each event MUST have a unique URL (a leaf page) and markup on that URL."
  it('루트 layout 에는 전시 구조화 데이터가 없다 — 모든 페이지에 붙지 않게', () => {
    const layout = read('app/layout.tsx')
    expect(layout).not.toMatch(/ExhibitionEvent/)
    expect(layout).not.toMatch(/eventStatus/)
  })

  it('전시 기록 페이지가 구조화 데이터를 출력한다', () => {
    const page = read('app/exhibitions/gil/page.tsx')
    expect(page).toMatch(/GIL_EXHIBITION_EVENT/)
    expect(page).toMatch(/application\/ld\+json/)
  })
})
