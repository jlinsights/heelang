// 2025 개인전 「길 道」 의 schema.org ExhibitionEvent.
// /exhibitions/gil 페이지에서만 출력한다. Google 은 행사마다 고유한 페이지 하나에
// 마크업을 두라고 한다("Each event MUST have a unique URL (a leaf page) and markup
// on that URL") — 루트 layout 에 두면 홈·갤러리 등 모든 페이지에 붙는다.
//
// eventStatus 는 끝난 전시여도 EventScheduled 가 맞다. schema.org 정의가
// "taking place or has taken place on the startDate as scheduled" 이고,
// EventStatusType 에는 '종료'를 뜻하는 값이 없다(Cancelled·MovedOnline·
// Postponed·Rescheduled·Scheduled 뿐). 지난 행사라는 것은 endDate 가 말해 준다.

export interface ExhibitionEventData {
  '@context': 'https://schema.org'
  '@type': 'ExhibitionEvent'
  name: string
  description: string
  startDate: string
  endDate: string
  eventStatus: 'https://schema.org/EventScheduled'
  eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode'
  location: { '@type': 'Place'; name: string; address: string }
  organizer: {
    '@type': 'Organization'
    name: string
    alternateName: string
    url: string
  }
  performer: { '@type': 'Person'; name: string; jobTitle: string }
  image: string
  url: string
}

export const GIL_EXHIBITION_EVENT: ExhibitionEventData = {
  '@context': 'https://schema.org',
  '@type': 'ExhibitionEvent',
  name: '「길 道」 (Way), 2025',
  description:
    '희랑 공경순의 2025년 개인전. 인생의 여정을 담은 서예 작품을 선보였다.',
  startDate: '2025-06-18',
  endDate: '2025-06-24',
  eventStatus: 'https://schema.org/EventScheduled',
  eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
  location: {
    '@type': 'Place',
    name: '한국미술관 2층',
    address: '서울 종로구 인사동',
  },
  organizer: {
    '@type': 'Organization',
    name: '사단법인 동양서예협회',
    alternateName: 'The Asian Society of Calligraphic Arts (ASCA)',
    url: 'https://orientalcalligraphy.org',
  },
  performer: {
    '@type': 'Person',
    name: '희랑 공경순',
    jobTitle: '서예가',
  },
  image:
    'https://heelang.orientalcalligraphy.org/Images/Artworks/2025/heelang-way-2025-large.jpg',
  url: 'https://heelang.orientalcalligraphy.org/exhibitions/gil',
}
