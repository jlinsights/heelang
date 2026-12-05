# CLAUDE.md

> ⚠️ **AGENTS.md 와 쌍둥이 문서다.** 한쪽을 고치면 반드시 다른 쪽도 같이 고친다.

이 저장소에서 작업하는 에이전트(Claude Code 등)를 위한 안내.

## 프로젝트 개요

서예가 희랑 공경순(熙勆 孔慶順, Kong Kyung Soon)의 **상설 온라인 포트폴리오**.
2025 개인전 「길 道 (Way)」 전시 사이트로 시작했지만 전시는 끝났고, 이제 전시는
`/exhibitions` 아카이브의 한 기록이다 — 사이트 이름·제목에 전시 이름을 쓰지
않는다(`lib/site.ts`, `__tests__/lib/site-identity.test.ts`). Next.js App Router
기반이며, 작품은 Supabase(brushways 프로젝트의 `heelang_artworks`), 작가 정보는
Airtable 에서 읽는다.

- 누구를 위한 사이트인지·말투는 `PRODUCT.md`, 시각 규칙("The Quiet Scroll
  Room")은 `DESIGN.md`, 화면 문구·표기는 `COPY.md` 가 기록처다. 화면을 바꾸기 전에 셋 다 읽는다
- 한국어 전용 사이트다

**현재 수치는 문서에 옮겨 적지 않는다** (작품 수, 테스트 수, 페이지당 작품 수
등). 값이 필요하면 해당 파일이나 데이터를 직접 확인할 것 — 문서에 박힌 숫자는
반드시 낡는다.

## 개발 명령

```bash
# 개발
npm run dev              # localhost:3000
npm run dev:turbo        # Turbo 모드

# 빌드·배포
npm run build            # 프로덕션 빌드
npm run start            # 프로덕션 서버
npm run deploy           # Vercel 프로덕션 배포
npm run deploy:preview   # Vercel 프리뷰 배포

# 품질·테스트
npm run lint             # ESLint
npm run type-check       # tsc --noEmit
npm run test             # Jest
npm run test:watch
npm run test:coverage
npm run test:ci

# 에셋
npm run optimize-images     # 원본(assets/artwork-originals) → public/ 축소본 (thumb/medium/large)
node scripts/image-ratios.js # 작품 이미지 픽셀 비율 → lib/gallery/image-ratios.json
```

- 셸 환경에 `NODE_ENV` 가 설정돼 있으면 `next build` 가 깨진다 →
  `env -u NODE_ENV npm run build`

## 아키텍처

### 기술 스택

- **Framework**: Next.js 15 (App Router), React 19, TypeScript 5
- **Styling**: Tailwind CSS + shadcn/ui. 색·서체는 시맨틱 토큰(`background`,
  `foreground`, `muted`, `border`, `ink`, `gold`, `font-display`)만 쓴다 — 토큰만
  바꿔 일괄 재스타일링할 수 있게. 새 색을 만들지 않고, `gold` 는 1–2px 선·밑줄에만
  쓴다(`DESIGN.md`)
- **State**: React hooks (전역 상태 저장소 없음)
- **데이터**: 작품 = Supabase brushways 프로젝트의 `heelang_artworks` 테이블 + 공개
  저장소 `artworks/heelang/`. 작가 = Airtable `Artist`
- **Images**: 작품 사진은 Supabase 저장소 + next/image(`remotePatterns`).
  `public/Images/` 는 작가 사진과 작품 폴백용
- **Deploy**: Vercel, ISR (`revalidateTag('artworks')`)

### 디렉터리

```
HEELANG/
├── app/
│   ├── api/                 # Airtable 연동 API (artworks, artist, contact …)
│   ├── page.tsx             # 홈 — components/home/* 조립만 한다
│   ├── gallery/
│   │   ├── page.tsx         # 서버: Supabase 직접 조회(unstable_cache, 'artworks' 태그)
│   │   ├── gallery-client.tsx # 필터·정렬·보기 전환·페이지네이션
│   │   ├── loading.tsx      # 그리드와 같은 비율 상자 스켈레톤
│   │   └── [slug]/          # 작품 상세 (generateStaticParams, 이전/다음 계산)
│   ├── exhibitions/
│   │   ├── page.tsx         # 전시 아카이브 — 연도별 이력(lib/exhibitions.ts)
│   │   └── gil/             # 2025 개인전 「길 道」 기록 (옛 /exhibition 은 308 리다이렉트)
│   ├── artist/ contact/ offline/
│   └── layout.tsx           # 메타·구조화 데이터·푸터(저작권 문구)
├── components/
│   ├── home/                # home-hero, home-sections(지난 전시 기록 등), use-featured-artworks
│   ├── exhibitions/         # exhibitions-archive
│   ├── gallery/             # justified-grid, artwork-list, gallery-toolbar, gallery-pagination
│   ├── artwork/             # artwork-lightbox, use-image-ratio
│   ├── artwork-detail-modal-client.tsx # 작품 상세 본문(이미지 무대 + 캡션 표 + 다른 작품)
│   ├── art-navigation.tsx   # 상단 내비게이션 (NavigationSpacer 와 함께)
│   └── ui/                  # shadcn/ui 중 쓰는 8개만 (button·input·sheet 등). 새 부품은 필요할 때 shadcn CLI 로 추가
├── lib/
│   ├── supabase/heelang-artworks.ts # 작품 조회(Supabase) — row → Artwork, 사진 주소
│   ├── airtable.ts          # Airtable 연동 (작가 정보. 작품 매핑은 옛 코드)
│   ├── artworks.ts          # getArtworks() + fallbackArtworksData
│   ├── artist.ts            # fetchArtist() — Airtable 작가 정보, 없으면 null(폴백 없음)
│   ├── artist-profile.ts    # 작가 이름·한자·소개 문장·사진 (홈·작품 상세 공용)
│   ├── exhibitions.ts       # 전시 이력 파싱·연도별 묶기 + EXHIBITIONS_SNAPSHOT
│   ├── site.ts              # 사이트 이름·제목 템플릿·설명, CONTACT_EMAIL
│   ├── list-item.ts         # 이력 목록 " | " 앞 단어에 붙이기(NBSP)
│   ├── gallery/
│   │   ├── ordering.ts      # sortArtworks, filterArtworks, getNeighbors, ratioFromArtwork
│   │   └── image-ratios.json # 생성 파일 — 직접 편집하지 말 것
│   ├── image-utils.ts       # getArtworkImageUrl → /Images/Artworks/{year}/{slug}-medium.jpg
│   └── types.ts
├── scripts/                 # optimize-images.js, image-ratios.js, airtable 점검 스크립트
├── assets/artwork-originals/ # 작품 원본 {year}/{slug}.jpg — 배포되지 않는 보관용(public/ 에 두지 말 것)
└── public/Images/           # Artworks/{year}/ (축소본만), Artist/
```

### 데이터

1. **작품 = Supabase** (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`).
   brushways 프로젝트(`clmkmhxttyiazomfqwmd`)의 `public.heelang_artworks` 테이블과
   공개 저장소 `artworks` 의 `heelang/{year}/{slug}.{해시}-{thumb,medium,large}.jpg`
   (해시 = 사진 내용 — 사진을 바꾸면 주소가 바뀌어 1년 캐시가 옛 사진을 내주지 않는다). 같은
   프로젝트의 `public.artworks` 는 brushways.org 가 전부 보여 주는 테이블이라 **섞지
   않는다**. RLS 는 `published` 행 읽기만 허용, 쓰기는 secret 키로만.
   스키마 기록: `supabase/migrations/`. 비율은 테이블의 `image_width`·`image_height`.
   **원본 사진**(고해상도 `{slug}.jpg`)은 **비공개** 저장소 `heelang-originals` 의
   `heelang/{year}/{slug}.jpg` 에 보관한다 — 사이트는 읽지 않는 보관용이고, 방문자가
   내려받지 못하게 공개하지 않는다(secret 키로만 읽기·쓰기). 로컬 원본도 같은 이유로
   `public/` 이 아니라 `assets/artwork-originals/` 에 둔다
2. **작가 = Airtable** (`AIRTABLE_API_KEY`, `AIRTABLE_BASE_ID`). 테이블은
   `Artworks`·`Artist` 둘뿐이다 — **Exhibitions 테이블은 없다**. Airtable
   `Artworks` 는 2026-12-05 Supabase 로 옮긴 원본으로, 사이트는 더 읽지 않는다
3. **작품 폴백**: `lib/artworks.ts` 의 `fallbackArtworksData`(로컬 `public/Images`
   경로) — Supabase 설정이 없거나 요청이 실패하면 사용
4. **작가 정보는 폴백이 없다.** Airtable 이 없으면 `/artist` 는 "작가 정보를
   불러올 수 없습니다" 를 보여 준다(Preview 배포가 그렇다 — 아래 배포 참조).
   `/api/artist` 도 같다 — 데이터가 없으면 503 을 돌려주고, 홈은 기본 작가
   사진을 쓴다
5. **전시 이력**: `Artist.exhibitions`(다중 선택, 한 줄 = "연도 | 구분 | 제목 |
   장소")를 `lib/exhibitions.ts` 가 파싱한다. Airtable 을 못 쓰면 같은 내용의
   사본 `EXHIBITIONS_SNAPSHOT` 을 쓴다. 기록 페이지가 있는 전시는
   `EXHIBITION_PAGES` 에 제목 → 경로를 추가한다
6. **이미지**: Supabase 작품의 `imageUrl` 은 저장소의 `-medium.jpg` 공개 주소.
   폴백 작품은 `slug`·`year` 로 만든 로컬 경로. 크기별 파일은 `-thumb.jpg`,
   `-medium.jpg`, `-large.jpg`

⚠️ **작가 이력·소장처·활동지를 지어내지 말 것.** 예전 폴백 작가 데이터("먹의
향기 - 갤러리 현대", 소장처 4곳, "서울에서 활동" 등)는 전부 가짜였고 삭제했다.
`/api/artist` 에 남아 있던 폴백("새로운 지평을 여는 작가", "개인전 다수" 등)도
2026-11-01 에 지웠다. `__tests__/lib/no-invented-artist-history.test.ts` 가
재유입을 막는다 — 지어낸 문구를 새로 찾으면 그 목록에 더한다. 작가에 대한
문장은 Airtable 실데이터나 작가·관리자가 확인한 내용만 쓴다.

⚠️ **문의 이메일은 `lib/site.ts` 의 `CONTACT_EMAIL` 한곳에서만 정한다.** 문의
페이지에 보이는 주소와 문의 폼(`app/api/contact/route.ts`)이 실제로 보내는
주소가 같아야 한다(`__tests__/lib/contact-email.test.ts`). `/exhibitions/gil` 의
연락처는 전시 당시 기록이라 따로 둔다.

**운영 문의 폼은 메일을 보낸다(2026-12-05 실제 제출·작가 회신으로 확인).**
발신 계정은 `info@orientalcalligraphy.org`(Google Workspace, 앱 비밀번호)이고
Vercel Production 의 `SMTP_USER`·`SMTP_PASS` 에 사람이 직접 등록했다 —
에이전트는 비밀번호를 다루지 않는다. 받는 사람은 `CONTACT_EMAIL`, `Reply-To` 는
문의한 방문자라 작가가 '답장'만 누르면 방문자에게 간다. 앱 비밀번호를 바꾸면
Vercel 값도 바꾸고 재배포해야 한다. 폼이 500 을 돌려주면 먼저 Vercel 런타임
로그의 `Contact form error` 를 본다.

⚠️ **이름과 저작권 표기.** 사이트 이름·설치 앱 이름(`manifest.json`, layout 의
`application-name`)은 `SITE_NAME`("희랑 공경순")이다. 푸터 저작권은
"© {연도} 희랑 공경순. 작품 이미지의 저작권은 작가에게 있습니다." — 협회 이름을
저작권자로 쓰지 않는다. 주최·발행 기관은 "사단법인 동양서예협회"(영문 ASCA 는
구조화 데이터의 `alternateName`). `site-identity`·`footer-copyright`·`copy-rules`
테스트가 지킨다.

⚠️ **화면 문구를 바꾸면 `COPY.md` 표도 같이 고친다.** 보조용언은 띄어 쓴다
(`…해 주세요`, `…해 보세요` — `copy-rules.test.ts` 가 `app/`·`components/` 에서
붙여 쓴 형태를 막는다). 사용자에게 알릴 때 `alert()` 를 쓰지 않고 화면 안
`role="status"` 문구로 보여 준다. 문구를 단언하는 테스트(`contact-page.test.tsx`
등)는 바뀐 문구로 함께 고친다.

⚠️ **서버 컴포넌트에서 자기 `/api/*` 를 HTTP 로 부르지 말 것.** 빌드 시점엔
서버가 없어 빈 목록이 정적 HTML 에 박힌다. 갤러리가 이 때문에 폴백 → 실데이터로
두 번 갈아 끼우며 레이아웃이 밀렸다(CLS). 서버에서는 `getArtworks()` 를 직접
부르고, 재검증이 필요하면 `unstable_cache(..., { tags: ['artworks'] })` 로
감싼다. (`lib/artworks.ts` 의 `fetchArtworksWithTag` 가 그 옛 방식이다.)

⚠️ **public/ 경로는 대소문자까지 정확히, 파일명은 URL-safe 하게.** macOS 는
대소문자를 무시해 로컬에서는 `/images/artist/…` 도 열리지만 Vercel(Linux)에서는
404 다(실제로 작가 사진이 운영에서 깨져 있었다). 폴더는 `public/Images/`. 또
`&`·공백이 든 파일명은 next/image 최적화기가 거부한다(로고가 alt 텍스트만
보였다). `__tests__/lib/public-asset-paths.test.ts` 가 둘 다 검사한다.

⚠️ **하위 페이지의 `metadata.openGraph` 는 루트와 합쳐지지 않고 통째로
바뀐다.** 하위 페이지에서 `openGraph` 를 쓰면 `siteName` 등을 다시 적어야 한다.

⚠️ **소스에 NBSP 를 유니코드 이스케이프 문자열로 적지 말 것.** 포매터 훅이 눈에 안
보이는 NBSP 글자로 바꿔 버린다. `lib/list-item.ts` 의 `NBSP`
(`String.fromCharCode(0xa0)`)를 쓴다.

## 갤러리 레이아웃 원칙

- **작품을 자르지 않는다.** 서예 작품은 족자(세로로 긴)·횡액(가로로 긴)이 섞여
  있어 정사각 썸네일로 자르면 작품이 훼손된다. 항상 `object-contain`.
- **저스티파이드 그리드**(`components/gallery/justified-grid.tsx`): 각 타일
  `flex: {ratio} 1 calc(var(--row-h) * {ratio})` + `aspect-ratio`. CSS columns
  와 달리 화면 순서 = 읽기 순서 = Tab 순서가 유지된다.
- **비율 결정** — `ratioFromArtwork()`:
  1. `lib/gallery/image-ratios.json` 의 실제 픽셀 비율 (`[0.25, 4]` 로 제한)
  2. Airtable `aspectRatio` → `dimensions`("가로 x 세로") 순 추정. Airtable
     `aspectRatio` 는 `"?"`, `"70cm x 140cm"` 같은 깨진 값이 많다
  3. 그래도 틀리면 `useImageRatio` 가 이미지 로드 후 5% 넘게 다를 때만 교정
- 작품 이미지를 추가·교체하면 `node scripts/image-ratios.js` 를 다시 돌린다.
  `__tests__/lib/gallery/image-ratios.test.ts` 가 불일치 시 실패한다.
- 기본 정렬은 보물(treasure) 연작 우선. 이전/다음 작품은 이 기본 순서 기준.
- 페이지당 작품 수: `app/gallery/gallery-client.tsx` 의 `ARTWORKS_PER_PAGE`.

## 접근성

- **테마는 라이트가 기본.** OS 다크 설정을 따르지 않고, 사용자가 토글로 고른
  값만 `heelang-theme-choice` 에 저장한다(`components/simple-theme-toggle.tsx`).
  예전 `theme` 키는 첫 방문 때 자동 저장된 값이라 읽지 않는다.
- 홈 히어로는 자동 전환하지 않는다(WCAG 2.2.2 — 일시정지 컨트롤 불필요).
- 라이트박스: `role="dialog"`, `aria-modal`, Esc 닫기, 포커스 가두기, 닫으면
  포커스 복귀, 열린 동안 스크롤 잠금.
- 장식용 반복 애니메이션(`animate-bounce` 등)은 쓰지 않는다.

## 환경 변수

```bash
# 작품 = brushways Supabase (공개 값 — 없으면 로컬 폴백 데이터)
NEXT_PUBLIC_SUPABASE_URL=https://clmkmhxttyiazomfqwmd.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...

# 작가 정보 = Airtable
AIRTABLE_API_KEY=your_airtable_api_key
AIRTABLE_BASE_ID=your_airtable_base_id

# 사이트 URL
NEXT_PUBLIC_SITE_URL=https://heelang.vercel.app

# 재검증 웹훅 보호 (선택)
REVALIDATE_SECRET=your_secret

# 문의 폼 메일 발송 (app/api/contact/route.ts, nodemailer)
# 받는 주소는 환경 변수가 아니라 lib/site.ts 의 CONTACT_EMAIL
# Production 에 등록됨(2026-12-05, 발신 info@orientalcalligraphy.org) — 값은 Vercel 에만
SMTP_HOST=smtp.gmail.com   # 기본값
SMTP_PORT=587              # 기본값
SMTP_USER=your_smtp_user
SMTP_PASS=your_smtp_password
```

## 테스트

- Jest + Testing Library, `__tests__/` 와 `*.test.tsx`
- 커버리지: `jest.config.js` 의 threshold 는 목표치가 아니라 **하한선**이다 —
  실제 커버리지보다 조금 낮게 잡아 떨어지지 않게만 막는다. `npm run test:ci` 가
  커버리지로 실패하면 내 변경이 테스트 없는 코드를 늘린 것이다. 테스트를 늘려
  커버리지가 오르면 하한선도 함께 올린다(내리지 않는다)
- 문구·경로 규칙 테스트 다수는 소스 파일을 읽어 문자열을 확인한다. 포매터가 긴
  줄을 나누므로 여러 단어 문구는 공백을 하나로 모아 비교한다
  (`footer-copyright.test.ts` 참조)
- Airtable·Supabase 호출은 mock
- E2E·시각 회귀 테스트는 아직 없다. 레이아웃 변경은 실제 브라우저로 320·768·
  1024·1440 폭에서 가로 넘침과 CLS(layout-shift `sources`)를 확인한다.

## 자주 하는 작업

### 작품 추가

1. 원본을 `assets/artwork-originals/{year}/{slug}.jpg` 에 두고 `npm run optimize-images`
   — `public/Images/Artworks/{year}/` 에 thumb·medium·large 세 크기를 만든다.
   ⚠️ 원본을 `public/` 에 두면 사이트가 누구에게나 내준다
   (`__tests__/lib/artwork-originals-not-public.test.ts` 가 막는다)
2. Airtable `Artworks` 에 행을 추가(slug 규칙: `heelang-{title}-{year}`)
3. `node --env-file=.env.local --env-file=../brushways-web/.env.local scripts/migrate-artworks-to-supabase.mjs`
   — Airtable 행과 사진을 Supabase 로 올린다(slug 기준 upsert, 다시 돌려도 안전).
   Supabase 에서 비공개(`published=false`)로 바꾼 작품은 다시 돌려도 비공개로 남고,
   사진이 안 바뀐 작품은 다시 올리지 않는다. 원본(`{slug}.jpg`)은 비공개 저장소
   `heelang-originals` 에 함께 올리고, 저장된 파일과 내용(MD5)이 같으면 건너뛴다.
   `--dry-run` 으로 먼저 확인. secret 키는 brushways-web `.env.local` 의
   `SUPABASE_SECRET_KEY` 를 읽고, 출력하지 않는다
4. 운영 반영: 1시간 안에 자동 갱신되거나, `POST /api/revalidate` 로 즉시
5. 폴백 데이터도 맞추려면 `node scripts/image-ratios.js` 와 `fallbackArtworksData`

### 스타일 변경

- `tailwind.config.ts`, `app/globals.css` — 새 색을 하드코딩하지 말고 시맨틱
  토큰 사용
- 테마: `components/simple-theme-toggle.tsx` (라이트 기본, 고른 값만 `heelang-theme-choice` 에 저장 — 위 접근성 절)

## 배포

- Vercel 팀 **goodman-ksways**(Pro) 의 `heelang` 프로젝트
  (https://vercel.com/goodman-ksways/heelang). 2026-10-31 개인 팀
  jlinsights-projects 에서 이관했다 — 프로젝트 ID 는 그대로다.
- `main` 푸시 = 프로덕션 배포(GitHub `jlinsights/heelang` 연동). CLI 는
  `--scope goodman-ksways` 로 쓰고, 처음 한 번 `vercel link --yes --team
  goodman-ksways --project heelang` 으로 연결한다(`.vercel/` 은 git 제외)
- 도메인: heelang.orientalcalligraphy.org, heelang.vercel.app
- 환경 변수는 Vercel 대시보드(Production·Preview·Development)에 설정.
  Supabase 공개 값은 세 환경 모두에 있어 Preview 도 실제 작품을 보여 준다.
  Airtable 키는 Production 에만 있어 **Preview 의 `/artist` 는 항상 오류 화면**이다 — 작가 페이지는 로컬
  (`.env.local`)이나 운영에서 확인한다
- 서비스 워커가 옛 CSS·HTML 을 내줄 수 있다. 브라우저 검증은 서비스 워커를
  우회해서(DevTools "Bypass for network", CDP `Network.setBypassServiceWorker`)
  한다
- ISR: 작품 데이터는 1시간마다 다시 읽는다. 즉시 반영하려면 `POST /api/revalidate` 에
  `{ "tag": "artworks", "secret": … }` 를 보내면 `revalidateTag('artworks')` 로
  갤러리 정적 페이지가 갱신된다 (`REVALIDATE_SECRET` 이 설정돼 있으면 secret
  일치 필요)
- 보안 헤더(CSP 등)는 `next.config.mjs`
