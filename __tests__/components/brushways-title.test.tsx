import { BrushwaysTitle } from '@/components/artist/brushways-title'
import ArtistClient from '@/app/artist/ArtistClient'
import { HomeArtist } from '@/components/home/home-sections'
import { ArtworkArtistAside } from '@/components/artwork/artwork-artist-aside'
import { render, screen } from '@testing-library/react'

jest.mock('@/components/art-navigation', () => ({
  ArtNavigation: () => null,
  NavigationSpacer: () => null,
}))

const TITLE = '현대서예 작가그룹 브러시웨이즈의 대표작가'

function expectTitleWithLink() {
  // 문구가 링크·span 으로 나뉘어 있어도 한 문장으로 읽혀야 한다
  expect(
    screen.getByText(
      (_, el) =>
        el?.tagName === 'P' &&
        el.textContent?.replace(/\s*\(새 탭에서 열림\)\s*/, '') === TITLE
    )
  ).toBeInTheDocument()
  const link = screen.getByRole('link', { name: /브러시웨이즈/ })
  expect(link).toHaveAttribute('href', 'https://brushways.org')
  expect(link).toHaveAttribute('target', '_blank')
  expect(link.getAttribute('rel')).toContain('noopener')
}

describe('BrushwaysTitle', () => {
  it('"현대서예 작가그룹 브러시웨이즈의 대표작가" 를 보여 주고 브러시웨이즈를 새 탭으로 연결한다', () => {
    render(<BrushwaysTitle />)
    expectTitleWithLink()
  })

  it('작가 소개 페이지의 이름 아래에 나온다', () => {
    render(<ArtistClient artist={{ id: 'a', name: '희랑 공경순', bio: '' }} />)
    expectTitleWithLink()
  })

  it('홈 작가 섹션에 나온다', () => {
    render(<HomeArtist portraitUrl='/Images/Artist/artist-medium.jpg' />)
    expectTitleWithLink()
  })

  it('작품 상세 작가 소개에 나오고, 브러시웨이즈 링크는 하나뿐이다', () => {
    render(<ArtworkArtistAside />)
    expectTitleWithLink()
    expect(screen.getAllByRole('link', { name: /브러시웨이즈/ })).toHaveLength(
      1
    )
  })
})
