# CLAUDE.md

이 파일은 Claude Code가 이 저장소를 처음 열었을 때 빠르게 맥락을 잡기 위한 가이드입니다.
일반적인 코드 구조는 README/소스 그 자체에서 읽고, 여기에는 **읽어도 모를 정보**(목표, 결정의 배경, 미해결 작업)만 적습니다.

---

## 1. 프로젝트 정체

- **사이트**: [mongolryokou.com](https://mongolryokou.com)
- **상호**: Milkyway Japan (モンゴリア銀河系)
- **사업**: 일본인 대상 몽골 현지 여행사 (B2C)
- **운영 언어**: 일본어 (관리자 페이지만 한국어)
- **타겟 시장**: 일본 (KR/EN 페이지 없음)

## 2. 비즈니스 목표 (SEO)

오너가 명확히 밝힌 단일 목표:
> **Google 일본어 검색 「モンゴル旅行」관련 키워드에서 1위.**

현실 진단 (2026-05-02 기준 GSC):
- 3개월 노출: **346회** — 매우 낮음
- 평균 CTR 41.6% — 비정상적으로 높음 → **거의 다 브랜드 검색**
- 1위 키워드 "モンゴル旅行社" (CTR 61.3%) — 단골 트래픽
- 「모ンゴル旅行」같은 큰 정보성 키워드는 **사실상 노출되지 않는 상태**
- 결론: 현재 단계는 SEO 초기. 빅 키워드 1위는 6~12개월 콘텐츠 + 백링크 + 시간 필요.
- 권장 전략: 롱테일 키워드(モンゴル ビザ, ゴビ砂漠ツアー 등)부터 다발로 점령 → 신뢰도 누적 → 빅 키워드 따라옴

## 3. 기술 스택 핵심

- React 19 + TypeScript + Vite
- Cloudflare Pages (정적 호스팅) + Pages Functions (서버리스 API)
- D1 (SQLite, Cloudflare 관리형) + Drizzle ORM
- Tailwind CSS
- TanStack Query, react-i18next (다국어), react-helmet-async (SEO)
- 결제: 예약금은 PayPal로만 받음(은행 계좌 안내 없음), 잔금은 현지에서 현금(일본 엔)
- 챗: Channel Talk (지연 로딩)

## 4. 배포 워크플로 — **반드시 지킬 것**

`DEPLOYMENT.md`에 명시되어 있고 오너가 강조하는 규칙:

> **`main`에 직접 푸시 금지.** 항상 feature 브랜치 → PR → Cloudflare 미리보기 검증 → 머지.

- 머지 시 Cloudflare가 자동으로 운영 배포 (1~3분)
- 미리보기 URL 패턴: `https://<branch-slug>.milkyway-japan-axy.pages.dev`
  - 슬래시(`/`)는 하이픈으로 변환됨 (예: `fix/sitemap-categories` → `fix-sitemap-categories`)
- `https://milkyway-japan-axy.pages.dev` (브랜치 prefix 없음) = 운영 별칭(main 미러)
- 운영 도메인: `https://mongolryokou.com` (Cloudflare 캐시 1시간, max-age=3600)

검증 시 캐시 우회: `?bust=$(date +%s)` 쿼리 붙이거나 Cache-Control: no-cache 헤더.

## 5. SEO 인프라 (이미 구축된 것)

### 5.1 메타태그 / 구조화 데이터

| 위치 | 내용 |
|---|---|
| `index.html` | TravelAgency + WebSite JSON-LD, OG, Twitter, hreflang, pre-render SEO content (#root .pre-render-seo, 시각적으로 숨김 + 크롤러용) |
| `src/components/seo/SEO.tsx` | 모든 페이지에서 쓰는 공통 SEO 컴포넌트. `structuredData` prop으로 JSON-LD 다중 스키마 지원 |
| `src/constants/seo.ts` | `SITE_URL`, 기본 타이틀/디스크립션/키워드 (트레일링 슬래시 없음) |

### 5.2 페이지별 JSON-LD 현황

| 페이지 | 스키마 |
|---|---|
| `Home.tsx` | (index.html에 TravelAgency + WebSite) |
| `ProductDetail.tsx` | Product + TouristTrip + Offer/AggregateOffer + MerchantReturnPolicy + OfferShippingDetails + BreadcrumbList + aggregateRating/review (있을 때) |
| `TravelGuideDetail.tsx` | BlogPosting + BreadcrumbList |
| `CategoryPage.tsx` | CollectionPage + ItemList + BreadcrumbList |
| `TourProducts.tsx` | CollectionPage + ItemList + BreadcrumbList ← **2026-05-02 추가** |
| `TravelGuide.tsx` | CollectionPage + ItemList + BreadcrumbList ← **2026-05-02 추가** |
| `FAQ.tsx`, `About.tsx`, `UserReviews.tsx` | 각자 적절한 스키마 보유 |

### 5.3 Sitemap (`functions/sitemap.xml.ts`)

- 동적 생성. D1에서 products / categories / promotions / magazines를 읽음
- robots.txt에서 참조: `https://mongolryokou.com/sitemap.xml`
- 고정 URL 13개(2026-10-12에 `/promotions`·`/booking-flow`·`/contact` 추가) + 상품·카테고리·기획전 상세·매거진
- xmlns:image 네임스페이스 선언됨

### 5.4 페이지 함수(`functions/[[path]].ts`) — 첫 HTML · 주소 정리 (2026-12-04)

GSC 진단(색인 28 / 미색인 39 — www 중복, 옛 사이트 주소가 홈 복사본 200, 상품 7개 「크롤링됨 – 색인 안 됨」)에 따라 추가:
- `www.mongolryokou.com` → `https://mongolryokou.com` 301 (미리보기 `*.pages.dev` 는 그대로).
- 옛 사이트 주소 301: `/中央モンゴル/…` → `/category/central-mongolia`, `/ゴビ砂漠/…` → `/category/gobi-desert`, `/旅行のレビュー` → `/reviews`, `/home` → `/` (`functions/lib/siteRoutes.ts` 의 `OLD_SITE_REDIRECTS`).
- 앱에 화면이 없는 주소, DB 에 없는 상품 · 카테고리 · 가이드 글 = **HTTP 404 + noindex**(화면은 `pages/NotFound` 「ページが見つかりません」). 진짜 파일(Search Console 확인 파일 등)은 index.html 이 아니므로 404 로 바꾸지 않음.
- `index.html` 의 숨은 `.pre-render-seo` 칸을 페이지별 글로 바꿈(`functions/lib/preRender.ts`): 상품 = 이름 · 설명 · 일정 · 요금 · 일차별 일정(itinerary_blocks) · 포함/불포함 · FAQ, 카테고리 = 제목 · 소개 · 해당 투어 링크(카테고리 화면과 같은 매칭). 카테고리는 서버 제목 · 설명 · 이미지 · BreadcrumbList · ItemList 도 넣음(예전엔 홈 것 그대로). 저장된 사실만 쓰고 새 문구를 지어내지 않음.

## 6. ⚠️ 주의해야 할 함정

### 6.1 categories 테이블에 `updated_at` / `created_at` 컬럼 **없음**

`migration_sql/create_all_tables.sql`의 `CREATE TABLE categories`는 시간 컬럼을 정의하지 않음.
이 때문에 `COALESCE(updated_at, created_at)` 같은 SQL이 통째로 실패하고,
sitemap.xml.ts의 try/catch가 에러를 조용히 삼켜서 카테고리 URL이 통째로 누락됐던 버그가 있었음(이미 수정됨).

→ **categories를 시간 기준으로 정렬/조회하지 말 것.** 필요하면 마이그레이션 먼저.

### 6.2 magazines 테이블 컬럼 분기

`functions/api/migrate-db.ts`에서 마이그레이션을 적용. 환경에 따라 `is_published` 또는 `is_active` 컬럼이 있을 수 있어 sitemap.xml.ts는 둘 다 fallback으로 시도함.

### 6.2.1 매거진 검색 설정 · 영문 주소 (2026-12-11)

- `magazines.slug`(영문 주소, 빈 칸 = ID 주소) · `magazines.seo_meta`(JSON: 검색 제목 · 설명 · FAQ · 사진별 alt, 사진 URL 키) — 배포 후 `/api/migrate-db` 한 번(유니크 인덱스 `idx_magazines_slug` 포함). 칸이 없으면 글은 저장되고 응답에 `seoSaved:false` · 안내 문구가 온다.
- 규칙 · 기본값은 `src/lib/magazineSeo.ts` 하나(서버 · 화면 · 관리자 공용). 글 찾기는 `functions/lib/magazineLookup.ts` 의 `findMagazine`(ID 또는 slug). slug 가 있는 글을 ID 주소로 열면 `[[path]].ts` 가 301, canonical · sitemap 은 slug 주소. slug 를 다시 바꾸면 이전 slug 는 연결되지 않음.

### 6.2.2 매거진 예약 발행 (2026-12-12)
- `magazines.publish_at`(ISO, UTC) — 비면 발행 상태대로 바로 공개. 발행 상태가 켜져 있고 이 시각이 지나야 공개(목록 · 상세 · sitemap · 메타). 크론 없이 요청 때마다 판정. 배포 후 `/api/migrate-db` 한 번.
- 판정 · 시간 변환은 `src/lib/magazineSchedule.ts` 하나(`isLiveMagazine`, `publicMagazineRow` — 공개 날짜는 publish_at). 관리자 화면은 한국 시간으로 입력, "다음 빈 시간"은 9 · 12 · 15시 중 비어 있는 가장 이른 시각. 칸이 없으면 글은 저장되고 응답에 안내 문구(`warning`)가 온다.
- 글 화면 첫 HTML: 제목 「<검색 제목> | Milkyway Japan」, og:type article + article:published_time/modified_time, BlogPosting · BreadcrumbList · (FAQ 가 있으면) FAQPage JSON-LD, `.pre-render-seo` 에 본문 문단(`guideBody`). hreflang 은 모든 화면에서 그 화면 자신의 canonical 로 바꿔 씀(index.html 은 홈 주소로 고정돼 있었음).
- 견적 링크: 예전 글 끝 링크가 없는 주소 `/quote` 였음 → `[[path]].ts` 에서 `/custom-estimate` 로 301(쿼리 유지), 저장 때(API)와 화면에서(`ArticleBody`) href 도 고침. 관리자 검색 설정 칸이 화면 없는 내부 링크를 경고(appRoutes.json 기준).

### 6.3 API 응답이 snake_case + camelCase 혼재

`/api/products`가 같은 데이터를 두 표기로 다 내려줌 (예: `mainImages`와 `main_images` 둘 다 존재). 프론트는 camelCase 위주로 쓰고, 함수 안에서 D1 직접 쿼리할 때만 snake_case가 나옴. 혼동 주의.

### 6.4 운영 데이터에 한국어 흔적

- magazine 카테고리/내용 일부가 한국어로 작성된 적이 있음. 운영 페이지는 모두 일본어가 맞으므로, 문자열 추가 시 일본어로 작성.
- 관리자 페이지(`Admin*.tsx`)만 한국어 운영.

### 6.5 Material Symbols 아이콘 = 서브셋 폰트 — **새 아이콘 추가 시 등록 필수**

`index.html`의 Material Symbols `<link>` 2개(preload + stylesheet)는 `icon_names=` 파라미터로
실제 사용하는 아이콘만 서브셋 요청함 (전체 폰트 3.9MB → 약 80KB, 모바일 FOUT 해결).
**코드에 새 아이콘을 쓰면 두 URL 모두의 `icon_names`에 이름을 추가해야 함** — 안 하면
그 아이콘만 원시 텍스트("chevron_right" 등)로 노출됨.

- 검증: `npm run check:icons` (build 시 자동 실행되어 누락 시 빌드 실패)
- 공식 아이콘 목록: `scripts/material-symbols-names.txt` (갱신 방법은 `scripts/check-icon-subset.mjs` 상단 주석)

### 6.6 채팅 위젯 (Channel Talk)

`index.html`에서 stub만 inline으로 로드하고, 실제 SDK는 `requestIdleCallback` 또는 5초 후 lazy load. LCP/TBT 보호. 절대 main bundle에 넣지 말 것.

### 6.7 새 화면(라우트)을 만들면 `functions/lib/appRoutes.json` 도 갱신

서버는 이 목록에 없는 주소를 404 로 응답함(5.4). `src/App.tsx` 에 `<Route path>` 를 더하거나 지우면 `node scripts/check-app-routes.mjs --write` 로 목록을 맞출 것 — `npm run build` 가 두 목록이 다르면 실패함(`npm run check:routes`).

## 7. 최근 작업 이력 (오너가 기억해야 할 것)

### 2026-05-02 — SEO 작업 시리즈

#### PR #1 (머지됨) — `fix/sitemap-categories`
- categories의 SQL 버그 수정 → `/category/central-mongolia`, `/horse-riding-tour`, `/gobi-desert` 3개 URL이 sitemap에 복구됨
- 홈 URL을 canonical과 일치시켜 트레일링 슬래시 추가
- `/privacy-policy`, `/terms-of-service` sitemap에 추가
- Sitemap URL 19 → 24개

#### PR #2 (머지됨) — `feat/seo-image-sitemap-and-list-jsonld`
- sitemap에 `xmlns:image` 네임스페이스 + `<image:image>` 태그 (상품 main_images 첫 5장, 매거진 thumbnail)
- XML 이스케이프 함수 추가 (& 등)
- `TourProducts.tsx`(`/products`), `TravelGuide.tsx`(`/travel-guide`)에 CollectionPage + ItemList + BreadcrumbList 구조화 데이터 추가
- Sitemap 4451 → 5934 bytes (이미지 11장)

#### 분석 작업 (코드 변경 없음)
- 매거진 5편 콘텐츠 깊이 점검: 평균 8,800자(HTML 기준), 모두 観光 카테고리에 몰림
- 다른 카테고리(準備, 情報, グルメ)는 0편 — 큰 격차
- 일본어 「モンゴル旅行」1위를 위한 40편 콘텐츠 로드맵 작성 (대화 중 전달, 별도 파일 없음)
- GSC 진단 (브랜드 검색 위주, 빅 키워드 노출 거의 없음)

## 8. 다음에 이어 할 작업 (오픈된 스레드)

### 🔥 즉시 가능
1. **GSC에서 sitemap 재제출** — Search Console → Sitemaps → 다시 제출 (사용자 액션 필요)
2. **GSC 상위 20개 쿼리 데이터 수집** — 노출수 정렬 스크린샷 (사용자 액션 대기 중)
3. **글 목차 초안 작성** — 1순위 10편 (モンゴル ビザ, モンゴル 旅行 費用 등). GSC 데이터 받으면 우선순위 재조정 후 시작.

### 🟠 중기
4. **ProductDetail / TravelGuideDetail 이미지 alt 점검** — 일본어 키워드 들어가 있는지
5. **기존 매거진 5편 SEO 보강** — 본문 끝에 "관련 ツアー" 섹션 추가 (상품 페이지 내부 링크)
6. **백링크 전략** — 일본 여행 블로그/매체 협업, Google Business Profile 등록

### 🟡 장기 (콘텐츠 채우기)
7. 매거진 카테고리별 콘텐츠 확장:
   - 準備: 12편 (비자, 비용, 시기, 짐, 환전, 안전 등)
   - 情報: 10편 (문화, 역사, 나담제, 언어 등)
   - 観光: 5편 → 15편 (지역별 상세)
   - グルメ: 8편 (호쇼르, 보즈, 호르호그 등)

## 9. 작업 시 따라야 할 규칙 (오너 명시)

- ✅ feature 브랜치 → PR → Cloudflare 미리보기 검증 → 머지
- ✅ 운영 사이트는 일본어 (관리자만 한국어)
- ✅ 커밋 메시지는 한국어로 (기존 스타일 유지: `[영역]: 설명`)
- ❌ `main` 직접 푸시 금지
- ❌ 운영 데이터/스키마 변경은 마이그레이션 통해서만 (`functions/api/migrate-db.ts`)

## 9.5. 디자인 시스템(Seed · 민트) — UI 작업 시 필독

고객 화면을 새로 만들거나 디자인을 바꾸기 전에 **반드시 먼저 읽을 것** (2026-12-04 교체 — 예전 teal `#0f766e` 가이드는 폐기):

- [`docs/design-system/SKILL.md`](docs/design-system/SKILL.md) — 핵심 원칙 요약 (1분)
- [`docs/design-system/README.md`](docs/design-system/README.md) — 색 · 글꼴 · 모양 · 컴포넌트 · 아이콘 · 카피 전체 가이드
- 코드: `src/design-system/` (토큰 `tokens/*.css` · `SEED` · 컴포넌트), 확인 화면 `/dev/design-system`. 이전 이력은 9.7.

핵심 원칙 (반드시 외워둘 것):
- **primary 하나: 민트 `#36D1A7`**(Seed 의 carrot-400). 나머지는 회색(`SEED.color.gray*`). 주의 = 앰버 `#FFB81F`, 오류 = `SEED.color.danger`.
- **민트 채우기 위 글씨 · 아이콘은 진한 초록 `#032B25`(`SEED.color.onPrimary`) — 흰 글씨 금지.** 흰 바탕 위 민트 글씨는 `mint700`.
- **그라데이션 · 카드 그림자 없음.** 진한 판은 `mint800` 단색, 옅은 띠는 `gray50`. 사진 위 보호 그라데이션(검정 계열)과 떠 있는 팝오버 · 시트 그림자만 예외.
- **라운드 8**(작은 썸네일 6, 알약 999). 테두리 `1px gray200`.
- **글꼴 Pretendard JP 하나, 굵기 400 · 700.** Unbounded(`MW_FONT_EN`)는 로고 · 장식 글자만. Noto Sans JP 는 문서 화면만.
- **버튼 · 입력 · 칩 · 안내 · 시트는 디자인 시스템 컴포넌트로**(`BoxButton` · `TextField` · `ChipToggleButton` · `Callout` · `BottomSheet` …). 인라인 `style` + `SEED` 토큰, hex 직접 금지. Tailwind 브랜드 색 클래스(`bg-primary`)는 없음.
- **호버는 `@media (hover: hover)` 안에서만**, JS 호버 금지.
- **아이콘**: 고객 화면 새 코드는 인라인 SVG(`SIcon` + `SI`, 휴대폰 `Ico` + `D`). Material Symbols 는 옛 화면 · 문서에만(서브셋 등록 6.5, 크기 24px 고정).
- **이모지 없음.** **카피는 일본어 정중체** (`〜ください` / `ご〜します`), 1인칭 브랜드 호칭(`私たち`) X, **한국어 글자 노출 금지**.
- 가격 표기: `¥NNN,NNN〜` (일본 엔, 콤마, 〜).
- **관리자 화면도 Seed**(2026-12-04 오너 결정, 9.8): `admin-console.css` 의 `--mw-*` 토큰은 Seed 변수만 가리킴 — 관리자 새 화면도 hex 대신 `--mw-*` 토큰과 `components/admin/ui/`. 글자는 한국어, 아이콘은 lucide-react.
- 문서 화면(견적서 · 계약서)과 관리자가 저장한 색(상품 디자인 블록 · 카테고리 랜딩 색 · 매거진 삽입 블록)은 각자 규칙 — 이 원칙으로 덮어쓰지 않음.

## 9.6. 리디자인(Claude Design) 구조 — 2026-10-06 모바일 적용

(화면 구조 · 기능 기록. **색 · 글꼴은 2026-12 에 Seed(9.5 · 9.7)로 모두 바뀌었으니** 아래의 민트 `#27AB8F` · 네이비 `#0A1F2E` · Zen Kaku Gothic New · `MW` 토큰 이야기는 당시 기록일 뿐 지금 값이 아님.)
PC(2026-09)에 이어 모바일도 Claude Design 「Milkyway Japan Mobile」 디자인으로 교체됨: 민트 `#27AB8F` + 네이비 `#0A1F2E`,
Zen Kaku Gothic New / Unbounded, 인라인 SVG 아이콘, 인라인 `style` + `MW` 토큰(`desktop-primitives/mwTokens.ts`).

- 페이지 파일(`src/pages/*`)은 `useIsDesktop()`으로 분기만 하고, 화면은 `*-desktop` / `*-mobile` 폴더에 있음.
- 모바일 공통: `src/components/mobile/` — `MobileShell`(헤더·검색·뒤로가기 바·푸터·하단 탭), `MobileTabBar`,
  `mobileUi.tsx`(공용 조각), `mobileTheme.ts`(상수·아이콘 path·퀵 메뉴). 화면 자체 고정 바는 `useMobileShell().stickyTop` 사용.
- 2026-10-07 추가 적용(PC·모바일): 투어 상세(`product/detail/*`, `product-mobile/`), 예약 3단계(`reservation-shared/`, `reservation-mobile/` — 요청·금액 로직은 `pages/Reservation·Payment·ReservationComplete`에 그대로), 카테고리 랜딩(`category/CategoryParts.tsx`), 会社案内(`about-desktop/` — 모션은 `useAboutMotion` + `about.css`), 이용 안내 틀(`info/` — `/booking-flow` 신규, 약관·개인정보·가이드 모집·FAQ·문의).
- 리디자인되지 **않은** 화면(리뷰/동행 작성, 채팅, 예약 상태 조회, 견적 상세, 문서 출력 등)은 옛 스타일 그대로.
- 약관·개인정보 본문은 실제 법적 문구 그대로 유지할 것(디자인 파일의 문구는 샘플). 예약 안내(`info/bookingFlow.ts`)의 문구는 실제 코드와 대조해 확인된 내용만 적혀 있음.
- 새 라우트: `/promotions`·`/promotions/:id`(旅行企画展 — 관리자 `/admin/promotions`에서 등록, `promotions` 테이블·`/api/promotions`; 등록이 0건이면 카테고리 특집 카드로 대체. 가짜 캠페인 금지), `/contact`(2026-10-12부터 서버 접수: `inquiries` 테이블·`POST /api/inquiries`(공개, 발신자당 시간당 5건 제한·허니팟)·관리자 `/admin/inquiries`. 접수 시 회사 주소로 알림 메일(고객 자동 회신 없음). 실패하면 mailto/LINE으로 대체. 테이블은 배포 후 `/api/migrate-db` 한 번 필요).
- ⚠ `promotions` 테이블은 배포 후 `/api/migrate-db`를 한 번 열어야 생성됨(그 전에는 관리자 화면에 안내 배너).
- 고객 로그인은 Google OAuth뿐(이메일/비밀번호는 관리자 전용).
- 시트·드로어에는 `data-mw-overlay`, 하단 액션 바 화면에는 `data-mw-actionbar`가 붙어 플로팅 LINE/채널톡 버튼을 숨김(`index.css`).
- ⚠ `npm run build`의 아이콘 검사(6.5)는 따옴표 문자열·단독 토큰을 아이콘 이름으로 오인함 —
  `'book'`, `loop`, `role="switch"`처럼 Material Symbols 이름과 같은 표기는 피할 것.
- `/api/faq-categories`는 2026-10-12에 추가됨(`faq_categories` 테이블 — 배포 후 `/api/migrate-db` 한 번 필요). 테이블이 비어 있으면 FAQ 페이지는 질문에 적힌 카테고리로 대체.
- API 권한(2026-10-12 점검): 관리자용 쓰기 라우트는 모두 `requireAdmin`(`functions/lib/adminAuth.ts`). `/api/migrate-db`·`/api/test-paypal`도 관리자 로그인 필요. 새 라우터를 만들 때 쓰기 라우트에 권한 검사를 반드시 붙일 것(전역 미들웨어 없음).
- 가이드 모집 신청(`/guide-apply`, 2026-12-04): 로그인 없는 화면이라 `/api/upload` 를 쓰지 않고, 프로필 사진을 신청과 함께 multipart 로 `POST /api/tour-guides/apply` 에 보냄(폼이 800px · WebP 로 줄임). 서버는 이름 · 전화 필수, 사진 webp/jpg/png 1.5MB 이하, 같은 전화번호 시간당 3건 · 사이트 전체 시간당 20건 제한을 통과한 뒤에만 R2 `guides/apply_<신청 ID>` 에 저장. 신청자가 보낸 URL 은 받지 않음. `guides` 폴더를 `/api/upload` 의 공개 폴더에 넣지 말 것(회원이 관리자 가이드 폴더에 쓰게 됨).
- 가이드 모바일 등록(`/guide-register`, 2026-12-12 오너 요청): 가이드에게 카톡 · 라인으로 보내는 일본어 등록 화면(`components/guide-register/`, noindex, 상담 버튼 없음). 색 · 글꼴 · 모양은 사이트 디자인 시스템(Seed · 민트) 그대로 — **이 화면만의 색 덮어쓰기 금지**(처음엔 당근 오렌지였으나 오너가 「우리 디자인 시스템으로」라고 되돌림, 2026-12-12). `guideRegister.css` 는 배치만: 430px 모바일 프레임 · 고정 헤더(브랜드 글자 MW_FONT_EN) · 하단 고정 「登録する」. 보내는 곳은 위와 같은 `POST /api/tour-guides/apply`(사진 · 이름 · 전화 · 자기소개는 화면에서 필수, 서버 필수는 그대로 이름 · 전화). 언어 · 지역 칩 값은 일본어(日本語 · ゴビ砂漠 …)로 저장, 경력 칩은 구간의 아래 끝 연수. **초대 링크**: 관리자 「가이드 관리」의 「가이드 등록 링크 복사」 = `POST /api/tour-guides/invites` 가 `guide_invites` 표에 토큰(한 번 · 14일, `functions/lib/guideInvites.ts`)을 만들고 `/guide-register?invite=<토큰>` 을 복사 → 그 토큰으로 등록하면 바로 `active`(배정 목록에 나옴, 시간당 제한 없음), 토큰 없음 · 만료 · 사용됨이면 `pending`. 「공개 링크 복사」 = 토큰 없는 주소. 표는 배포 후 `/api/migrate-db` 한 번(그 전에는 초대 대신 공개 링크를 복사하고 안내). 승인 = `PATCH /api/tour-guides/:id/status`(상태만 바꿈, 「승인 대기」 카드의 1클릭 승인). `PUT /api/tour-guides/:id` 는 status 를 보내지 않으면 그대로 둠(예전엔 수정만 해도 승인됐음). 예약 상세의 가이드 고르기는 열 때마다 다시 읽고 승인 대기 · 비활성을 뺌(날짜별 배정과 같은 규칙).
- 관리자 알림 메일(2026-12-11, 오너 지정): 새 예약 · 새 견적 · 문의 · 견적 확정 요청 · 가이드 신청 · 매일 요약은 모두 `functions/lib/adminMail.ts` 의 `sendAdminEmail` / `adminEmailOf` 로 보냄. 받는 주소 = `wrangler.toml` [vars] `ADMIN_EMAIL`(**gantumaidar@gmail.com** — Pages 는 wrangler.toml 의 vars 가 대시보드 값보다 우선), 비면 같은 주소. 보내지 못하면 settings `private_admin_mail_failures`(최근 20건)에 기록 → 관리자 대시보드 맨 위 안내(「확인했어요」로 지움). `private_` 로 시작하는 설정은 GET /api/settings 가 관리자에게만 돌려줌. 새 관리자 알림도 이 함수로 보낼 것(주소를 코드에 따로 적지 말 것).
- 견적 열람 · 만료 · 중복 묶기(2026-12-11, 관리자 개선 계획 스프린트 2 의 1 · 3번): 발송 · 열람 기록과 병합 이력은 `quote_tracking` 표(`functions/lib/quoteTracking.ts` — quotes 표에 칸을 더하지 않은 이유: drizzle `select()` 가 모든 칸을 읽어 마이그레이션 전에 견적 조회가 통째로 깨짐; 표가 없으면 기록만 빠지고 관리자 견적 화면에 /api/migrate-db 안내). 「발송됨」(answered)으로 PUT 하면 발송 시각, 고객 견적 페이지가 `POST /api/quotes/:id/view`(탭당 한 번, 관리자 · 보내기 전은 세지 않음). 만료 = 고객 견적서와 같은 규칙(문서 설정 유효기한, 없으면 마지막 수정일 + 7일). 목록 배지 「열람 N회 · 만료 D-n」, 칩 「리마인드 필요」(미열람 3일 이상 · 만료 2일 이내) · 메일 아이콘 = 일본어 리마인드 초안(보내지 않음, 메일 앱 열기 · 복사). 중복 = 같은 메일 또는 전화(8자리 이상)로 14일 안 — 견적 · 문의 목록의 「중복 N건」 → 합치기(`POST /api/quotes/:id/merge` · `/api/inquiries/:id/merge`, 관리자, 이력 저장과 삭제를 한 batch). 견적은 보내지 않은 것(new · pending · processing)만 지움(보낸 견적은 고객 링크가 죽음), 지운 견적 내용은 남긴 견적 상세 「합친 요청」(quote_tracking.merged — **admin_note 에 넣지 말 것: 고객 견적 화면에 「担当者より」로 나감**). 지운 문의 내용은 남긴 문의의 관리자 메모(한도 20000자). 문의 ↔ 견적 사이는 묶지 않음.
- 예약번호 · 견적번호 MN###(2026-12-12): 견적과 예약이 **같은 번호 줄**(`functions/lib/recordNumbers.ts`). 새 견적 = `quote_tracking.quote_number`(POST /api/quotes 가 붙임, 관리자 목록 응답 `quoteNumber`), 새 예약 = 예전처럼 `reservations.reservation_number`, 견적에서 만든 예약은 그 견적 번호를 그대로 씀(이미 쓰는 예약이 있으면 다음 번호). 다음 번호 = 예약 · 견적 통틀어 MN 최대 + 1. `/api/migrate-db` 가 칸을 더하고 **번호 없는 예전 예약 · 견적에만** 만든 순서대로 번호를 붙임(있는 번호는 안 바꿈 — PayPal 청구서 번호). 화면 표시 · 검색은 `components/admin/recordNo.ts`(번호 없으면 #ID 앞 8자리, 「MN 5」「mn-005」로도 찾음). 대시보드 「오늘 처리할 일」에 출발 D-7 배정 미완료(확정 · 결제, 가이드 · 차량 · 기사) · 견적 발송 후 3일 무응답(상태가 그대로 「발송됨」), 통합 예약 관리의 견적 행에 열람 · 만료 · 중복 배지.
- 관리자 자잘한 것 · 여행 완료(2026-12-11, 관리자 개선 계획 「함께 고칠 것」 E · F · H): **관리자 날짜 표시는 `components/admin/ui/date.ts` 하나로**(`fmtAdminDate` 2026.12.11 · `fmtAdminDateTime` · `fmtAdminShortDateTime`, 읽기는 `parseAdminDate` — D1 의 「YYYY-MM-DD HH:MM:SS」(시간대 없음 = UTC)를 Safari 가 Invalid Date 로 읽던 문제). 새 관리자 화면도 `new Date(x).toLocaleString()` 대신 이것을 쓸 것. 예약 · 견적 목록은 한 쪽 20줄 + 정렬 칸(예약: 접수 최신 · 출발일 빠른/늦은 순, 견적: 접수 최신/오래된 순). 관리자 화면에서는 채널톡 · LINE 플로팅 버튼을 모든 폭에서 숨기고(`admin-console.css`) 채널톡 SDK 도 /admin 에서는 불러오지 않음(index.html). `AdminGuard` 는 한 번 관리자로 확인되면 sessionStorage `mw-admin-ok` 로 다음 화면부터 「권한 확인 중」 없이 틀을 먼저 그림(데이터는 서버 requireAdmin 이 지킴, 로그아웃 때 지움). 관리자 상품 고르기 목록은 `productLabel`(상품명 · 기간 — 이름만 같은 상품이 있음). 상품 목록 「예약」 수는 이름이 겹치는 상품이면 예전 이름 기준 예약을 세지 않음(두 상품에 같이 세어졌음). **「여행 완료」(completed)**: 확정 · 결제된 예약은 귀국 다음 날부터 예약 상세 「다음 할 일」 맨 앞과 목록 버튼이 「여행 완료」가 되고, 누르면 상태가 completed(이력에 기록, 고객 알림 없음). 단계 칩 「여행 완료」. 숙소배정 보드: 올해 · 내년은 늘 고를 수 있고, 「Бүгд(전체)」 = 고른 연도의 예약만(예전엔 모든 연도라 2026년 화면에 2027년 예약이 섞임), 연도를 바꾸면 달 선택이 풀림, `?open=` 으로 들어오면 그 예약의 연도로 이동. 호텔 마스터 표는 768px 이하에서 대표 사진 · 주소 · 사진 수 칸을 숨기고 주소를 이름 아래로. 「Admin Console」 · 「DOCUMENTS」 같은 영어 글자는 한국어로. **숙소배정 보드 화면 글자는 한국어**(2026-12-11 오너 결정 — 2026-06-29 에 현지 직원용 몽골어로 바꿨던 것을 되돌림). 단 수배 상태(Илгээгээгүй · Имэйл илгээсэн · Хариу ирсэн · Баталгаажсан)와 1실 인원(「2 хүн/өрөө」) **저장값은 몽골어 그대로** — 예약 상세 · 저장 데이터가 그 값을 쓰므로 화면에서만 라벨(`STATUS_LABEL` · `occupancyLabel`)로 바꿈. 호텔에 보내는 몽골어 숙소 예약 인쇄본(예약 상세)은 현지 호텔용이라 그대로.
- 현장 배정 · 호텔 현장 정보(2026-12-11, 관리자 개선 계획 스프린트 4 의 8번 배정표 · G): **숙소배정 화면에 탭 셋** — 「숙소 수배」(예전 그대로) · 「날짜별 배정」(`?view=assign`) · 「차량 · 기사」(`?view=fleet`), 화면 조각은 `components/admin/ops/`. 배정 칸(`AssignFields` — 가이드 · 차량 · 기사 · 공항 픽업 · 편명 · 현장 메모)은 **고르면 바로 저장**: 차량 · 기사 · 픽업 · 편명 · 메모 = 새 표 `tour_ops`(`functions/lib/tourOps.ts`, `GET/PUT /api/tour-ops`, 관리자 전용 — reservations 에 칸을 더하지 않은 이유는 quote_tracking 과 같음, contract_data 에 넣지 않은 이유는 고객 계약서가 그 JSON 을 통째로 읽고 씀; 표가 없으면 안내 띠 + 가이드만 저장). 가이드 고르기에서 가이드 신청(pending)은 뺌, 가이드 = 예약의 assignedGuide(가이드 관리 목록에서 고름, 예전에 이름만 적은 가이드는 「직접 적은 가이드」로 보임). 차량 · 기사를 고르면 예전 칸 `contractData.vehicle`(type · phone · driver — 가이드 인쇄본이 읽음)도 최신 예약을 다시 읽어 그 칸만 지금 배정과 똑같이 맞춤(「배정 안 함」이면 빈 값, 최신 예약을 못 읽으면 맞추지 않음). **고객에게 가는 응답(GET /api/reservations · /:id 비관리자, 계약서 문서)에서는 `contractData.vehicle` 을 뺌**(`stripOpsFromContract`). 숙소 수배의 「저장」 버튼은 이제 dailyAccommodations 만 보냄. **차량 · 기사 목록 = settings `private_ops_fleet`(JSON, 관리자만 읽음 — 기사 전화) — 마이그레이션 없음**, 차종은 오너가 자유롭게 적음(정해진 목록 없음), 숨김 = 고르기에서만 빠짐, 지운 차량 · 기사를 가리키는 배정은 빈 칸으로 봄(경고도 그대로). 날짜별 배정 = 출발일별 묶음, 기간 칩(7일 · 2주 · 한 달 · 앞으로 전체 · 지난 여행) · 「확인 필요만」, 경고 = 같은 차량 · 기사 · 가이드가 기간이 겹치는 두 예약(출발일 = 앞 팀 귀국일도 겹침으로 봄, 취소 예약 제외) · 출발 7일 안인데 가이드 · 차량 · 기사 빈 칸(빨간 줄). 대상 = 확정 · 결제 · 여행 완료(또는 예약금 받음), 취소 · 환불 제외. **호텔 마스터에 전화 · 체크인 · 체크아웃 · 지도 링크**(hotels 표에 칸 추가 — `/api/migrate-db` 한 번, 그 전에는 호텔 저장은 되고 이 네 칸만 빠짐 + 안내; 보낸 칸만 바꿈), 지도 링크가 비면 `hotelMapUrl`(`types/hotel.ts`)이 좌표 → 주소로 구글 지도 검색 링크를 만듦. 수금 체크보드는 아래 따로.
- 수금 체크보드(2026-12-12, 어드민 남은 개발 2번): `/admin/payments`(메뉴 운영 > 수금 체크보드, `pages/AdminPaymentBoard.tsx`) — 취소 · 환불을 뺀 예약을 출발일 순으로, 팀마다 예약금(입금 = `reservations.deposit_status`, 예약 상세의 「입금 확인」과 같은 값 · 기한 = `tour_ops.deposit_due`, 담당자가 적음, 정해진 규칙 없음)과 잔금(현지 현금 — 기한은 따로 없고 출발일; 받은 사람 · 역할 · 날 = `tour_ops.balance_*`, 사무실 확인 = `reservations.balance_status`). 가이드가 가이드 링크에서 적었는데 사무실 확인 전이면 「가이드 기록」 + 「확인」. 위 숫자(예약금 미납 · 잔금 미수 · 가이드 기록)는 지난 여행을 뺌. `deposit_due` 는 나중에 더한 칸 — `TOUR_OPS_ADDED_COLUMNS` 를 /api/migrate-db 가 ALTER 로 붙이고, 그 전에는 기한만 못 적음(안내 띠, `GET /api/tour-ops` 의 `dueReady`).
- 가이드 전용 링크 `/guide/{토큰}`(2026-12-12, 규칙 `functions/lib/guideLinks.ts`, 화면 `pages/GuideTour.tsx`, 관리자 `admin/GuideLinkButton.tsx`): 버튼 · 가이드 PDF · 피켓은 예약 상세 「가이드·숙소」의 담당 가이드 카드(계약서 제출과 무관하게 보임). **담당 가이드를 배정 · 변경 · 해제하면 예약 저장 API(PUT /api/reservations/:id)가 링크를 저절로 맞춤**(`syncGuideLinkOnAssign` — 새 배정 = 발급, 다른 가이드로 변경 = 새 링크 · 예전 링크 끊김, 해제 = 끊김, 취소 · 환불 예약은 만들지 않음). 발급 · 재발급 · 끊김 기록은 예약 history 에 넣지 않고 `guide_links` 줄에서 읽어 예약 상세 「처리 이력」에 섞어 보여 줌(`guideLinkEvents` — history 는 관리자 화면이 통째로 다시 저장하고 고객 화면에도 나가기 때문). 새 칸 `created_by` · `guide_name` · `revoke_reason`(`GUIDE_LINKS_ADDED_COLUMNS`, /api/migrate-db 가 ALTER — 그 전에도 발급 · 끊기는 됨, 이력만 덜 자세함). 배정표(날짜별 배정) 카드에 링크 상태(발급됨 · 없음 · 만료 · 마지막 열람)와 만들기 · 링크 복사 · 안내문 복사(일본어) — `GET /api/guide-links`(예약별 살아 있는 최신 링크).
- 고객 메일(`/api/notifications/email`)은 비관리자의 경우 예약 접수·견적 접수 두 템플릿만, 저장된 예약/견적 내용으로 서버가 다시 구성해 보냄. 예약 생성(`POST /api/reservations`)은 로그인 필수이며 `user_id`·`status`는 서버가 정함.
- SEO 컴포넌트는 `canonical`을 지정하지 않으면 현재 경로를 대표 주소로 씀(예전에는 홈 주소였음).
- 모바일 사진은 `MPhoto`(`mobile/mobileUi.tsx`)가 `utils/productImage.ts`로 화면 크기에 맞는 축소본을 요청함(`sizes` prop으로 표시 폭 전달). 모바일 화면에 `<img>`를 직접 쓰지 말고 `MPhoto`를 쓸 것.
- 예약 STEP 1 선택값(출발일·인원·옵션)은 STEP 2로 넘어갈 때 `sessionStorage`(`mw-booking-draft:<상품 id>`)에 저장되어 뒤로 가도 유지되고, 예약 완료 시 지워짐(`reservation-shared/bookingShared.ts`).
- 예약 3단계 리디자인(2026-12-03, Claude Design Booking / BookingM1〜M3): 공용 조각은 `reservation-shared/`(`BookingParts`·`BookingPickers`·`BookingDone`), PC 는 사이트 머리·바닥 안(`DesktopLayout`). STEP 2 에 로마자 이름(필수)이 생겼고, 로마자 이름·요청 사항은 `reservations.notes` 에 글로 저장(관리자 예약 상세 「고객 메모」) — 서버는 `customer_info.memo` 를 저장하지 않으므로 notes 를 쓸 것. 잔금 = 합계 − 예약금(옵션 추가금은 잔금에 들어감). 완료 화면의 PayPal 결제 버튼은 자동 발행 인보이스 링크(고객 `GET /api/reservations/:id` 의 `paypalPayUrl`)를 쓰고, 발행 전이면 몇 번 다시 확인한 뒤 메일·마이페이지 안내로 대체.
- 동행 참가 요청(2026-10-12): `travel_mate_requests` 테이블·`/api/travel-mates/:id/requests`(GET/POST/DELETE). 요청은 호스트에게 알림만 보내고 모집 인원·상태는 바꾸지 않음(수락/거절 기능 없음). 테이블은 배포 후 `/api/migrate-db` 한 번 필요.
- 계좌 정보(2026-10-12 오너 방침): 예약금은 PayPal 전용이라 계좌 등록·안내 기능을 모두 제거함. 계약서 템플릿의 계좌 안내 칸, `bank_account` 설정, 가짜 계좌가 나오던 `/reservation-status` 화면 삭제(→ `/mypage/reservations`로 이동). 옛 기본값 「銀行振込」가 저장된 템플릿은 `resolveDepositMethod`(`constants/company.ts`)가 PayPal로 바꿔 보여 줌. 계좌·은행 송금 문구를 다시 넣지 말 것.
- 예약금 = **인원과 상관없이 1팀(예약 1건)당 ¥20,000**(2026-12-11 오너 결정, 합계가 더 적으면 합계) — `src/constants/company.ts` 의 `DEPOSIT_PER_GROUP` · `groupDeposit` 하나로 계산. 상품 「가격/옵션」 탭은 1인 가격만 넣고 예약금(팀당) · 현지 결제(팀 합계)는 자동 표시(예전 `depositPerPerson` · `localPaymentPerPerson` 값은 남아 있지만 어디서도 쓰지 않음). 고객이 상품에서 예약하면 서버(`POST /api/reservations`, 비관리자 · 견적 아닌 예약)가 예약금을 다시 정함. 견적 편집기 · 견적 금액 창 · 예약 전환 창 · 수동 예약 등록은 기본값만 ¥20,000(담당자가 고친 값은 유지 — 0 을 넣어도 비운 것으로 보고 ¥20,000). 이미 받은 예약의 확정일정표 편집기는 저장된 예약금을 그대로 씀(자동 채우기 없음 — 저장만 해도 청구 금액이 바뀌지 않게). 저장된 예약금이 있는 견적 · 예약은 그대로지만, 예약금 없이 보낸 견적은 고객 견적서의 예약금이 예전 「합계의 10%」 대신 ¥20,000 으로 보임. 고객 화면 표기는 「予約金 1組 ¥20,000（人数にかかわらず）」, 요금표의 予約金 · 残金 칸은 팀 전체 금액.
- 상품별 유의사항(2026-12-03): `products.notices`(JSON `{ sections: [{ title, body, highlight?, stayTable? }], closing? }`) — 상품 편집 「상세」 탭 FAQ 아래 `admin/ProductNoticeEditor.tsx`. 비우면 기본 문구(`tour-detail-seed/tourDetailContent.ts` `DEFAULT_NOTICES`). 본문은 한 줄 = 문단, 여러 줄 = 항목, `**굵게**` 지원. 컬럼은 배포 후 `/api/migrate-db` 한 번 필요(없으면 저장만 건너뜀). FAQ 는 예전처럼 상품별 → 비면 투어 공통 FAQ(`/admin/faq`).
- 공통 FAQ · 유의사항(2026-12-09, 오너 요청 「상품 관리에 공통 내용을 그대로 보이게, 공통으로 편집」): 상품 편집 「상세 정보」 탭의 FAQ(`admin/ProductFaqEditor.tsx`) · 유의사항(`admin/ProductNoticeEditor.tsx`)은 상품 전용이 없으면 고객 화면에 나오는 공통 내용을 그대로 보여 줌(뱃지 「공통 내용 적용 중」). 「공통 … 고치기 (모든 상품)」 = 그 자리에서 공통 내용을 고쳐 **상품 저장과 따로 바로 저장**(전용이 없는 모든 상품에 적용), 「이 상품만 따로 쓰기」 = 공통 내용을 복사해 전용으로. 공통 FAQ = 예전 그대로 `/api/tour-faqs`(FAQ 관리 「상품 공통 FAQ」 탭과 같은 데이터), **공통 유의사항 = settings 의 `common_notices`(JSON — 마이그레이션 없음)**, 비어 있으면 코드의 기본 문구(`DEFAULT_NOTICES` · `DEFAULT_PRODUCT_FAQS`). 읽기 훅 `tour-detail-seed/commonContent.ts`(고객 화면 · 관리자 같이). 공통 저장 때 한글이 있으면 막음.
- 홈 화면에 추가(앱처럼 설치, 2026-12-03, 한국 사이트와 같은 구조): 앱 정보 `public/site.webmanifest`(아이콘 `public/img/brand/site-app-*.png` — 로고의 원형 그림 부분), `index.html` 의 manifest·apple-touch-icon. 설치 신호(beforeinstallprompt)는 `lib/appInstall.ts` 의 `initAppInstall()`(main.tsx)이 받고, `public/sw.js` 는 요청을 가로채지도 저장하지도 않는 최소 서비스 워커(fetch·캐시를 넣으면 고객 문서·API 가 저장될 수 있어 따로 검토). 휴대폰 맨 위 띠 `mobile/AppInstallBanner.tsx`(MobileShell 모든 화면)는 누르면 바로 설치되는 곳에서만 보임: 설치 신호가 있으면 브라우저 설치 창, LINE 은 `openExternalBrowser=1` 로·Android 앱 안 브라우저는 Chrome 으로 바깥 브라우저에서 다시 열고, iPhone·iPad 브라우저는 「共有 → ホーム画面に追加」 한 줄을 8초 보여 줌. 닫으면 14일 숨김(`mw_app_banner_until`), 앱으로 열었으면 안 보임.
- 관리자 상품 목록 · 편집 편의(2026-12-09, 상품관리 최종 요청 3번): 목록에 「최근 수정」(updated_at, 없으면 created_at) 칸 · 고객 화면 새 탭 미리보기(↗) · 이름 아래 켜진 「추천」 「인기」 표시. **「예약」 칸 = 예약 목록에서 상품별로 센 건수(취소 제외, 예약에 상품 ID 가 없던 예전 예약은 상품명으로)** — `products.view_count` · `booking_count` 는 어디서도 늘리지 않아 늘 0 이라 「조회」 수는 뺌(조회수를 세는 기능은 없음). 카테고리 「全体」(id `all`, 고객 화면 「전체」 탭용)는 관리자 상품 화면의 카테고리 필터 · 편집 선택지에서 뺌(새 상품 기본 카테고리가 全体 이던 문제도). 판매가 · 정가 칸에 ¥. 포함/불포함(`admin/IncludeListEditor.tsx`): 여러 줄을 붙여 넣으면 줄마다 하나(머리표 「・」 「-」 「1.」 뗌), 「자주 쓰는 항목」 = 견적 편집기와 같은 선택지(`constants/quoteOptions` 의 INC_OPTS · EXC_OPTS), 「다른 상품에서 불러오기」(없는 항목만 덧붙임). 가격/옵션 탭 「다른 상품 요금표 불러오기」(바꾸기 전에 확인). 어린이 · 유아 · 1인실 요금은 예약 금액 · 예약금 · PayPal 청구서가 바뀌는 일이라 오너가 요금 규칙을 정한 뒤 따로.
- 최근 본 상품은 `DELETE /api/recently-viewed/:id`·`DELETE /api/recently-viewed`로 본인 것만 삭제(마이그레이션 불필요).
- AI 견적 초안(2026-11-17): `POST /api/quotes/:id/ai-draft`(관리자 전용, `functions/lib/aiQuoteDraft.ts`, Claude Opus 5.5 · 구조화 출력). 견적 편집기를 열었을 때 일정이 비어 있으면 자동 실행, 「AI 초안 / AI로 다시 만들기」 버튼. 관광지·호텔은 마스터 ID만, 포함·불포함·식사는 `src/constants/quoteOptions.ts` 선택지만 고르게 하고 금액·날짜는 만들지 않음. 결과는 저장하지 않고 편집기에 넣음(관리자 브라우저 localStorage `mw-ai-draft:<견적ID>`에 보관). 일정 줄마다 한국어 뜻(`activity.ko`, `day.titleKo`)을 관리자에게만 보여 줌. Cloudflare 환경 변수 `ANTHROPIC_API_KEY` 필요(없으면 503 안내).
  - 희망 날짜·한국어 일정표(2026-11-17): 확정 날짜가 없으면 견적의 희망 일정 글(`period`, 예: 2027-08-01 ~ 2027-08-04)을 `periodDates`(`constants/quoteOptions.ts`)로 읽어 편집기 출발·도착일과 AI 일수에 씀. 일정표 머리의 「한국어 일정표」 버튼 → `koItineraryImage.ts`가 캔버스로 DAY별 일정·숙소·식사를 한국어 PNG로 그림(사진 없음, 관리자 전용).
  - 자세한 요청 대응(2026-11-17): AI는 요청서의 희망·질문·제외 지시를 모두 뽑아 `requestChecks`(반영/일부 반영/확인 필요/반영 못 함)로 돌려주고 편집기 AI 카드에 체크리스트로 보여 줌. 중시하는 체험은 줄마다 소요 시간, 보충·따로 다니는 사람 일정은 「（」로 시작하는 줄(고객 화면에서 회색), DAY마다 `note`(포인트 — 고객 화면 DAY 안 민트 상자, 편집기 「DAY 포인트」 칸).
  - 「AI로 수정」(2026-11-17): 일정표 위 한국어 입력칸 → 같은 라우트에 `revise: { instruction, current }`. 서버가 지금 일정의 사진·숙소를 관광지·호텔 ID로 바꿔 보내고, AI는 시킨 곳만 고친 일정 전체를 돌려줌(`adminNoteKo` = 바꾼 점). 편집기 `mergeRevisedDays`가 글자가 같은 줄·숙소는 기존 사진·설명·시간을 그대로 이어 씀. 「일정 되돌리기」로 제목·포함·불포함까지 되돌림. Cloudflare 무료 요금제(CPU 약 10ms) 때문에 Zod 를 쓰지 않음 — 스키마는 손으로.
- 여행계약서(`pages/DocumentContract.tsx`, `/documents/contract/:예약UUID`, 2026-11-17)는 Claude Design 「Japan version Contract」 시안. 고객이 동의 체크 + 이름 + 손글씨 전자서명(캔버스)을 모두 넣어야 보낼 수 있음. 서명은 PNG data URL(폭 720px 이하, 서버에서 400KB·형식 검사)로 `contract_data.agreement.signature`에 저장 — 마이그레이션 불필요. 동의 시각은 서버 시계. 관리자 예약 상세·몽골어 인쇄본·숙소 운영 화면에 서명 이미지 표시. 약관 문구는 `constants/company.ts` 실제 문구.
- 견적·일정 편집기(`admin/ReservationDocumentEditor.tsx`, 2026-11-17)는 Claude Design 「Quote Editor」 시안 — 전체 화면 · 고정 머리(진행도 n/5 · 작성 중/저장됨 · 섹션 탭) · 한 줄 배치(최대 880px). 미리보기는 「고객 화면 보기」로 여는 오른쪽 칸. AI 초안 안내는 카드(참고 상품 · 예산 · 꼬리표 메모 — 서버 `memosKo`·`budgetNoteKo`). 숙소는 「숙소에서 고르기」 카드(종류는 이름으로 게르/고급 게르/호텔 구분). 1인 예약금 입력 → 저장은 예전처럼 예약금 합계.
- 관광지 자동 채우기(2026-11-17): `POST /api/tourist-spots/auto-fill`(관리자, `functions/lib/spotAutoFill.ts`). 상품 일정(타임라인)의 사진 있는 줄을 모아 AI가 마스터에 없는 관광지·체험을 골라 등록(ID `spot-auto-…`, 관리자 목록 「자동」 표시)하고 설명이 짧은 곳을 보충. 사진은 상품에 올린 우리 사진만, 설명은 상품 문구에 적힌 사실만. 관광지 관리의 「상품 사진으로 자동 채우기」 버튼(전체) + 상품 저장 때 일정이 바뀌었으면 그 상품만 자동 실행.
- 고객 요청 정리(2026-11-19): `POST /api/quotes/:id/request-summary`(관리자, `functions/lib/requestSummary.ts`). 견적 편집기 일정표 위 접이식 카드(`admin/RequestSummaryCard.tsx`)가 편집기를 열면 자동으로 불러와 고객의 일본어 요청을 한국어로 정리(원하는 것 · 꼭 지킬 조건 · 피할 것 · 답해 줄 질문 · 전문 번역). 저장하지 않고 관리자 브라우저 localStorage `mw-req-ko:<견적ID>`에 보관.
- 관광지 기본 목록(2026-11-19): `functions/lib/spotSeed.ts` — 일정에 자주 들어가는데 마스터에 없던 관광지·체험·음식 47곳(설명 글만, 사진 없음, ID `spot-seed-v1-…`). `GET /api/tourist-spots` 때 한 번 자동 등록(이름이 같은 곳은 건너뜀, 지운 곳은 되살아나지 않음). 더 넣으려면 `SEED_VERSION` 을 올릴 것. 관광지 관리 목록에 사진 없는 곳은 「사진 필요」 표시. 차량은 실제 보유 차종을 몰라 넣지 않음.
- 관리자 콘솔 리디자인(2026-11-19, PR #170 — **색 · 라운드 · 굵기는 2026-12-04 에 Seed 로 바뀜(9.8), 아래 hex · 12px · 각진 입력창은 당시 값** = ① 토큰 · 아이콘 · 공통 틀 · 대시보드): Claude Design 「MILKYWAY 관리자 · mymilkyway 기준 화면」(화면 4장 + UI 키트 + 모바일 3장). **색은 `styles/admin-console.css` 맨 위 `--mw-*` 토큰에서만 정의**(옛 `--mrt-*` 는 그 토큰을 가리킴). 민트 `#06c4a0` 는 채우기 전용 · 위 글씨는 `#00332e`(흰 글씨 금지) · 선/글씨/포커스 링/체크박스는 green-700 `#0a6558`. 버튼 · 카드 라운드 12px, 뱃지 13px, 입력창은 각진 모서리 · 48px · gray-60. 공통 컴포넌트 `src/components/admin/ui/`(Button · Badge/StatusBadge/CountBadge · Input/Textarea/Select · DataTable · Modal · PageHeader · Card · FilterBar/SearchInput/ChipFilter · Tabs · KpiCard · EmptyState · Notice) — 새 관리자 화면은 이것만 쓸 것. 상태 뱃지 여섯 톤 `b-new`(신규) · `b-sent`(견적 발송) · `b-wait`(입금/회신 대기 — 테두리 + 노란 점) · `b-paid`(결제 완료) · `b-confirmed`(예약/수배 확정) · `b-cancel`(취소), 상태값 → 라벨 · 톤 표는 `ui/status.ts` 하나(옛 `b-gray/b-blue/b-green/b-amber/b-purple/b-red` 는 같은 톤으로 이어짐). 아이콘은 lucide-react(굵기 1.5): `console/Icon.tsx` 가 옛 Material 이름을 Lucide 로 바꿔 그림(표에 없는 이름만 Material 글꼴) — 새 코드는 lucide 컴포넌트를 직접 import. 틀 `admin/AdminLayout.tsx`: 사이드바 240px(운영 · 콘텐츠 · 사이트 설정, 메뉴 `adminNav.ts`) + 흰 상단 바(위치 · 검색 Ctrl/⌘+K · 알림 종 · 사이트 보기) + 본문 최대 1200px. 768px 이하: 상단 바에 화면 제목 + 하단 탭 4개(예약 · 숙소배정 · 상품 · 더보기 = 전체 메뉴 서랍), 터치 영역 44px, 플로팅 채팅 · LINE 버튼 숨김. 처리 대기 건수 `useAdminPending`(1분간 sessionStorage `mw-admin-pending`). ② 통합 예약 관리는 적용됨(단계 칩 · 요약 · 필터+표 한 카드 · 휴대폰 카드 목록 · 등록 모달 · 상세 색; 상세 배치는 예전 탭 구조 그대로). ③ 숙소배정도 적용됨(월 · 상태 칩, PC 는 한 줄 목록 · 휴대폰은 카드, 펼치면 일차별 숙소 편집; 수배 상태 색은 공통 뱃지 톤). ④ 상품 관리도 적용됨(상태 칩 · PC 표 · 휴대폰 카드 · 추천/인기 스위치; 편집 화면은 색만 토큰으로). ⑤ 나머지 화면은 색 코드 · Tailwind 색 클래스를 토큰으로 바꾸고 휴대폰 격자만 정리함(배치는 그대로; 견적 편집기 팔레트 `C` 도 토큰을 가리킴). 고객 화면 · 저장 데이터로 나가는 색(매거진 본문 삽입 블록, 카테고리 랜딩 색, 템플릿 미리보기)은 그대로 둠. 대시보드에서 `/admin/guides`(가이드 관리) · `/admin/quotes` 로 가는 버튼을 지우지 말 것(메뉴에 없음).
- 견적 금액 자동 계산은 쓰지 않음(2026-11-18 오너 결정): 요금표 · 규칙 화면, 원가표, 환율·유류비 연동, 편집기 「원가 계산」 카드(PR #159〜#162)를 만들었다가 전부 되돌림. AI 초안은 **일정표만** 추천하고 1인 요금은 담당자가 직접 넣는다. 다시 만들지 말 것(오너가 다시 요청하면 그때 #159〜#162 를 참고). 운영 DB 의 `cost_items`·`pricing_settings` 표는 남아 있지만 쓰지 않음.
- 간이 마진 계산기(2026-12-12, 오너 요청 — 어드민 남은 개발 3번, 위 자동 계산과는 다름): 견적 · 일정 편집기 「여행 금액」 아래 · 예약 상세 결제 칸 아래의 접이식 카드 `admin/MarginCalculator.tsx`. 담당자가 원가 줄(차량 · 가이드 · 기사 · 숙박 …, ₮ 또는 ¥)과 환율(¥1 = ₮, 직접 적음 — 기본값은 가장 최근에 저장한 값)을 적으면 판매가(총액)와 비교해 원가 합계 · 예상 마진 · 마진율(마진 ÷ 판매가)을 보여 줌. 저장 = 새 표 `margin_sheets`(owner_kind quote|reservation + owner_id, `functions/lib/marginSheets.ts`, `GET/PUT /api/margins/:kind/:id` requireAdmin, /api/migrate-db 전에는 계산만 되고 저장 안 됨). **고객 견적서 · 공개 화면 · 고객 API 에 절대 넣지 말 것**(quotes.admin_note 는 고객 화면 「担当者より」로 나가므로 거기에 적지 말 것). 원가표 · 환율 연동 · AI 금액은 하지 않음. 견적을 예약으로 전환해도 견적의 원가는 예약으로 옮기지 않음(예약은 따로).
- 채널톡 답장 도우미는 쓰지 않음(2026-11-18 오너 결정): 채널톡 Open API·웹훅은 무료+ 플랜에서 키를 만들 수 없고(스타트업 월 20만 원부터), 붙여 넣기 방식 도우미는 번역기보다 나을 게 없어 #165·#166 을 되돌림. 다시 만들지 말 것 — 오너가 원한 것은 「채널톡 화면 안에서 복사·붙여넣기 없이」 되는 것.
- 견적서·확정일정표(`trip-doc/TripDocument.tsx` + `TripDocSections.tsx`)는 Claude Design 「Japan version Mobile / PC」 시안. 문서 폭 1040px 이상이면 왼쪽 목차 + 720px 본문(PC), 아니면 휴대폰 배치. 사진 출처: 고급·일반 게르 = 호텔 마스터(이름에 高級/一般), 차량 = 관광지 마스터 「차량(vehicle)」 분류(2026-11-17 추가, 일정 선택 목록에서는 제외), 음식 = 「음식」 분류, 허가증 = `src/assets/certs/cert-1*.png`…`cert-5*.png`(넣으면 자동 표시, 없으면 번호 카드).
- 여행 가이드 리디자인(2026-12-03, Claude Design 「여행 가이드」): 화면은 `src/components/guide-seed/`(홈 `GuideHome` · 전체 목록 `GuideListView` · 旅行マガジン `BlogListView` · 글 `GuideArticle`), 라우트 `/travel-guide` · `/travel-guide/list` · `/travel-guide/magazine` · `/travel-guide/:id`(`pages/TravelGuide.tsx`). 旅行マガジン = 회사 한국어 네이버 블로그 21편을 일본어로 옮긴 것 — `functions/lib/blogSeed.ts`, 사진은 `public/blog/<글 번호>/NN.webp`. `magazines` 표에 ID `blog-<글 번호>`로 GET /api/magazines(· 글 상세 · sitemap · SSR 메타) 때 한 번 자동 등록(`blog-` 글이 하나라도 있으면 건너뜀 — 지운 글은 되살아나지 않음). 분류·시리즈·원문 주소는 새 컬럼 `magazines.blog_meta`(JSON, 원문 주소는 구조화 데이터 isBasedOn 에만 쓰고 화면에 링크하지 않음) — 배포 후 `/api/migrate-db` 한 번. **오너 방침: 고객 화면에 한국어 글자가 나오면 안 됨** — 한국어가 박힌 그림(배너·인포그래픽·후기 캡처·간판·워터마크)은 빼거나 일본어 HTML(표·목록·후기 인용 `.mw-review`)로 바꾸거나 잘라 냄. 같은 이유로 한국어 유튜브 영상 섹션은 넣지 않음. 새 글을 옮길 때도 그림 속 한국어를 반드시 확인할 것. `/api/magazines?summary=1`은 본문 없이 목록만.
- 아티팩트 시안 상세페이지 템플릿(2026-12-07〜08): Claude 아티팩트 「몽골 승마 트레킹 상세페이지」의 일본어 시안을 `node scripts/import-design.mjs <이름> <아티팩트 폴더>` 가 Seed 에 맞춰 옮김(Pretendard JP · 굵기 400/700 · 라운드 8 · Seed 색 변수 · 카드 그림자 제거 · 민트 위 진한 글씨 · 카카오톡 → LINE). 시안마다 다른 점(보드 목록 · 섹션 이름 · 「日程」 탭이 가는 섹션 · 빼는 사진 · 동영상)은 `scripts/designs/<이름>.mjs`. 지금 하나: `milky3` = id `milky-summer-4d` 「銀河の大自然満喫ツアー 3泊4日」(`project/milky3-ja/`, 사진 89칸 중 84칸 채움). 겨울 4박5일(`winter`)은 사진이 거의 비어 있어 2026-12-08 오너 결정으로 지움(R2 `designs/winter/` 사진 10장과 기록은 남아 있음 — 다시 만들면 `scripts/designs/winter.mjs` 부터). 결과 `designTemplates/boards/<이름>/pc.json · mobile.json · fields.json`(공용 그리기 `boards/BoardTemplate.tsx` 의 `makeBoardTemplate`, 등록은 `registry.ts`) · `functions/lib/designDays/<이름>.ts`(+ 스크립트가 다시 쓰는 `index.ts`) — **손으로 고치지 말고 시안을 고친 뒤 스크립트를 다시 돌릴 것**(HTML 을 .json 에 두는 건 아이콘 검사 오인 방지). **사진은 코드 저장소에 넣지 않고 R2(`milkyway-assets`) `designs/<이름>/<사진 id>-<내용 해시>.webp` 에 올림**(폭 1720 · WebP) → 고객 화면은 `/api/images/…` 를 Cloudflare 가 화면 크기 · AVIF 로 줄여 보냄(`srcset`). 올린 것은 `scripts/designs/r2-uploaded.json`(사이트 주소에서 받아지는 것을 확인한 것만 적음). 올리려면 wrangler 가 **사이트를 운영하는 Cloudflare 계정**으로 로그인돼 있어야 함(아니면 스크립트가 멈춤, `--no-upload` 는 화면 확인용). 동영상만 `public/designs/<이름>/`(`/api/images` 는 이어 받기 미지원). 사진 속 한국어 · 워터마크 · 다른 회사 광고 · 실제 고객처럼 보이는 이름은 가져올 때 확인해 `excluded` 에 넣음. 일차별 일정 페이지가 템플릿 안에 있어(`itineraryBuiltIn`) 상품 일정탭 타임라인은 그리지 않고 「日程」 탭은 그 섹션으로 감. 관리자 입력칸 = 식사 · 숙소(이름 · 팝업 제목 · 설명 · 객실 타입 · 편의) · 일정 줄 · 사진 · 특전 기간 · 동영상 주소(시안에 있을 때). 그 밖의 글은 시안 고정. 빈 사진 칸은 숨기고, 사진 위 설명이 있는 칸은 어두운 바탕. 휴대폰 보드는 PC 섹션 여러 개를 한 장에 담기도 해서, 그 섹션을 모두 뺐을 때만 휴대폰 보드가 사라짐. 첫 HTML(`preRender`)은 이 템플릿들이면 일정 글을 `designDays` + 입력값으로 씀. 보드 데이터는 그 상품을 열 때만 따로 받음(압축 약 30〜36KB). 새 시안 추가 = 설정 파일 하나 + 스크립트 + `registry.ts` 에 한 덩어리.
  - 은하수 3박4일 시안 삭제(2026-12-09, 오너 요청): `milky-summer-4d` 를 `registry.ts` 에서 빼 「상세페이지 시안」 카드는 고비 · 중앙몽골 공통 두 장(쓰는 상품 0개). 이미 그 id 를 가진 블록은 관리자에 「알 수 없는 디자인 템플릿」 + 삭제 버튼, 고객 화면엔 안 그려짐. **`boards/milky3` · `scripts/designs/milky3.mjs` · milky3 장면 · R2 사진은 지우지 말 것** — 모든 루트가 쓰는 CSS · 자동 루트 지도 바탕(`extract-route-assets.mjs`)과 내장 루트 `route-milky3-central`, 장면 루트 문장(`routeText.milky3`)이 거기서 나옴. 아래 milky3 기록은 당시 것.
  - 상세페이지 시안 고르기(2026-12-08, 오너 방침 「시안 하나 = 상품 상세페이지 전체, 통째로 올리면 바로」 · 「따로 버튼을 만들지 말고 상품 추가 → 상세 정보에서 바로」): 상품 편집 「상세 정보」 탭 맨 위 「상세페이지 시안」 카드(`admin/DesignPagePicker.tsx`)에서 「이 시안 쓰기」 → 상세 정보 블록이 시안 블록 하나로 들어가고(예전 블록 대신), **비어 있는** 상품명 · 기간 · 대표 사진(표지)과 새 상품의 카테고리를 시안 값으로 채움 — 이미 적어 둔 값은 건드리지 않음. 넣은 뒤 안내 띠의 「되돌리기」로 넣기 전 상태로(탭을 오가도 남음, 저장 전까지). 이미 그 시안을 쓰는 상품은 「사용 중」 표시만. **판매가와 「가격/옵션」 탭의 인원별 요금은 직접 넣을 것**(인원별 요금이 없으면 상세페이지는 나오지만 예약 화면은 「オンライン予約の準備中」 문의 안내 — 요금 · 예약금은 자동으로 채우지 않음; 새 상품은 저장하면 바로 판매 중). 일정 탭은 비워 둬도 시안의 일차가 그대로 나옴(여행지 고르기는 일정을 바꿔 쓸 때만). 카드에 나오는 시안 = `registry.ts` 에 `product: { name, duration, category, coverKey }` 가 있는 것 — 새 시안을 넣을 때 같이 적을 것(없으면 카드에 안 나옴; 섹션형 승마 트레킹 템플릿은 아래 「블록 추가」의 디자인 템플릿에서). 상품 관리 머리에 따로 두었던 「시안으로 상품 만들기」 버튼 · 창은 같은 날 없앰 — 다시 만들지 말 것.
  - 사진 누락 검사(2026-12-08): `npm run build` 가 `scripts/check-design-photos.mjs`(`npm run check:design-photos`)를 돌려, 시안 파일(boards · designScenes · designDays)이 가리키는 `/api/images/designs/…` 사진이 모두 `r2-uploaded.json` 에 있는지 확인 — 없으면 빌드 실패(사진보다 코드가 먼저 배포돼 깨져 보인 일이 있었음). 그래서 `--no-upload` 로 만든 결과는 `npm run build` 가 안 됨(화면만 볼 때는 `npx vite build`). 업로드는 **사이트를 운영하는 Cloudflare 계정**(Pages 프로젝트 `milkyway-japan` 이 보이는 계정 — 다른 계정에도 같은 이름의 버킷이 있음)으로 `npx wrangler login`.
  - 보드 사진 크기(2026-12-08): 보드는 화면 폭에 맞춰 줄고 사진 칸 크기가 제각각이라, `BoardTemplate` 이 그린 직후 사진마다 실제 칸 폭으로 `sizes` 를 바꿈(화면 밀도는 2배까지 — 휴대폰의 140px 칸이 960px 대신 320px 사진을 받음). `dangerouslySetInnerHTML` 객체는 `useMemo` 로 — React 19 는 객체가 새것이면 글이 같아도 innerHTML 을 다시 넣어 사진을 모두 새로 그림(sizes 초기화 · 깜빡임).
  - 일차 장면(2026-12-08, milky3): 설정 파일에 `scenes: { 1: { id, name }, … }` 를 주면 스크립트가 일차 보드에서 「N日目」 덩어리를 하루 단위 「장면」으로 떼어 냄(PC · 휴대폰 같은 자리) — `boards/<이름>/scenes.json`(목록 · 썸네일) · `scenes.pc.json` · `scenes.mobile.json`, 목록 `boards/sceneIndex.ts`, 첫 HTML 용 `functions/lib/designScenes/<이름>.ts`(장면 시안은 `designDays` 를 만들지 않음). 장면 안의 일차 번호 · 이동 시간 · 식사 · 숙소 · 일정 줄은 `{{t:__day}}` 같은 `__` 토큰이고, 그 일차의 값으로 채워짐. **관리자 상품 편집 「일정」 탭**(2026-12-09 개편 — 2차 요청): 일차 카드는 기본이 한 줄 요약(장면 · 식사 · 숙소 · 일정 수 · 사진 수), 누르면 **편집 모드 하나** = 왼쪽 편집칸 + 오른쪽 고객 화면 미리보기(`admin/DayPreview.tsx` — 고객 화면과 같은 `TourItinerary` 를 휴대폰 375px 로, 번호도 고객 화면 기준, 입력은 `useDeferredValue` 로 한 박자 늦게; 1180px 이상이면 오른쪽 고정, 좁으면 아래). 편집칸 = 일차 장면 · 장면 글로 채우기 · 이동 시간 · 요약 · 날짜 · 식사 · 숙소(호텔 마스터) + 장면 일차는 「일정 줄」 글 상자만(장면 화면은 일정 제목만 씀), 장면 없는 일차는 일정 항목(시간 · 제목 · 배지 · 설명 · 사진) · 고급(이미지 · 갤러리 · 구분선). 예전 「간단히 보기 / 자세히 편집」 두 모드와 「디자인 사진」(히어로 · 카드 상단 — 운영 상품 0개가 씀, 데이터는 남김)은 없앰 — **고객 화면에 안 나오는 입력칸은 보이지 않게** 가 규칙. 맨 아래 「+ N日目 추가」(`AddDayPanel`) 를 누르면 장면 고르기가 열림: 분류 탭(`admin/sceneGroups.ts` — 공통(도착 · 공항) · 중앙몽골 · 고비사막 · 트레킹 · 승마 · 복합, 장면 없는 분류는 숨김, 장면 목록은 스크립트 결과라 분류는 이 파일에서 손으로), 카드 = 사진 · 지역 · 이름 · 시안 꼬리표 · 일정 줄 4개 · 숙소/석식, 카드 아래 「고객 화면 보기」 = 그 장면의 실제 고객 화면, 카드를 누르면 그 장면으로 다음 일차가 추가되고 바로 펼쳐짐 · 「장면 없이 빈 일차」. 사진 한 번에 올리기 · 다른 상품 일정 불러오기 · 빈 일차 N개는 그 아래 접힌 「다른 방법으로 만들기」. 장면으로 넣은 일차는 제목 · 식사 · 숙소 · 일정 줄이 장면 값으로 미리 채워짐(고쳐 쓰면 됨). 값은 `itinerary_blocks` 의 dayInfo `sceneId` · `moveTime` 에 저장(마이그레이션 불필요). 템플릿(`usesScenes`)은 일정 탭에서 장면을 하나라도 고르면 그 일차들을 순서대로 그림 — 장면 없는 일차는 코드로 만든 기본 모양(제목 · DAY 상자 · 일정 줄, Seed 변수), 아무 장면도 안 고르면 시안 그대로(`defaultScenes`). 같은 장면을 여러 번 써도 됨. 장면 h2 의 지역명 = 일정 탭의 일차 제목(비우면 장면 지역명). 장면으로 일차를 넣거나 바꿀 때 조식은 전날 숙소로 정함(`breakfastAfter` — 호텔 → ホテル食, 게르 · 캠프 → キャンプ食, 2일차인데 전날 숙소가 비면 ホテル食; 장면의 조식은 시안 순서 기준이라 다른 일차에선 틀림). 장면을 바꾸면 다음 일차 조식도 다시 맞추되, 직접 쓴 조식(ホテル食 · キャンプ食 · - · 빈 값 외)은 건드리지 않음. 지금 장면 안의 편의 표시(シャワー可 등) · 지역 사진 · 소개 · TIP 은 시안 고정, 표지 · 「3泊4日」 글자도 아직 시안 고정.
  - 시안 없는 상품의 일차 화면(2026-12-09, 개선 요청서 DEV-01): 상세페이지 시안이 없는 상품은 **일차가 있으면 모두** 「日程」 자리에 새 일차 화면(DAY BY DAY) — `product/detail/TourItinerary.tsx`(2026-12-09 2차 요청으로 「모든 일차에 장면」 조건을 없앰). 일차 묶음 · 번호는 예전 일정표와 같은 `groupItinerary`(빈 일차는 건너뛰고 그 항목은 앞 일차에). 장면을 고른 일차(이어진 것끼리 묶어)는 `designTemplates/SceneItinerary.tsx`(`makeBoardTemplate` 의 `scenesOnly`, 값은 `scenes/index.ts` 의 `sceneDayOf`), 장면이 없는(또는 없어진 장면) 일차는 `PlainDay` = 「DAY N / N日目 제목」 머리 + 예전 아코디언 본문 `DayBody`(`ItineraryAccordion.tsx` — 일정 항목 · 사진 · 설명 · 배지 · 시간 · 이미지/갤러리/구분선 · 숙소 카드(마스터 사진 대체 포함) · 식사, 사진 확대)를 펼친 채로. 예전 일정표에 나오던 사진 · 설명이 하나도 빠지지 않는 것을 운영 상품 복사본으로 확인함. 일차가 없는 상품(일정 항목만)만 예전 일정표. 시안 밖의 기본 일차 모양(`BoardTemplate` 의 `genericDay`)은 시안 안(milky3)에서만 씀. 장면 화면은 일정 항목의 제목만 쓰고 사진 · 설명 대신 장면(시안) 사진 · 글이 나옴. 시안 안의 일차(milky3)는 예전처럼 하나만 골라도 장면 화면. 섹션형 시안(horse-trek)의 일정 자리도 장면이 있으면 같은 화면. 일정 탭: 장면을 골라도 확인창 없음 — 내용이 있는 일차는 장면만 바뀌고(일정 사진 · 설명 그대로), 빈 일차와 예전 장면 글을 손대지 않은 일차(사진 · 설명 없음)만 새 장면 값으로 채움. 장면 값으로 바꾸려면 「장면 글로 채우기」(사진 · 설명이 있는 일정이 지워질 때만 물음). 자세히 편집에서 장면을 골라도 자세히 편집 그대로. 라벨은 「일차 장면」 · 「이동 시간」 하나로. 블록 추가의 「디자인 템플릿」은 시안 블록이 이미 있으면 숨김(두 번 그려지지 않게). 관리자 금액 표기는 모두 ¥(예전 ₩ 는 잘못 — 값은 엔).
  - 일차 장면 관리(2026-12-09, 오너 3차 요청 1번 + 4차 요청 「패널 블록 분리」 우선순위 1): 관리자 왼쪽 메뉴 콘텐츠 › 「일차 장면 관리」 `/admin/day-scenes`(`pages/AdminDayScenesManage.tsx`)에서 장면을 한 번 만들면 모든 상품 일정 탭의 「+ N日目 추가」 · 일차 카드 「장면 바꾸기」에서 사진 카드로 고름(분류 탭 공통 · 중앙몽골 · 고비 · 홉스굴 · 트레킹·승마 · 복합, 장면 없는 분류는 숨김). **새 지역(고비 · 홉스굴 · 트레킹 …) 장면은 아티팩트 없이 이 화면에서 사진 · 글만 넣어 만듦** — 직접 만든 장면은 중앙몽골 시안 장면과 같은 디자인(같은 px 크기표)을 React `scenes/CustomSceneCanvas.tsx` 가 그림(시안 호스타이를 옮긴 복사본으로 휴대폰 375 · PC 1280 에서 높이 · 사진 위치 · TIP 위치가 픽셀 단위로 같음을 확인). 장면 데이터(`scenes/custom.ts` `CustomScene`) = 관리자 이름 · 분류(한국어) · 루트 지점(선택) + 고객 화면(일본어): 지역 이름 · 굵은 한 줄(subtitle) · 소개 · 위 사진 3장(1 큰 + 2 작은) · 영문 라벨(예: BAYANZAG) · 일정 부제 · 숙소 편의 표시(최대 6) · 활동 아이콘(최대 8, 시안에서 뽑은 19가지 `scenes/sceneIcons.ts`) · 아래 사진 카드(최대 12 — 설명을 적으면 화면 폭 큰 사진, 설명 없는 카드는 2장씩, 남는 1장은 폭 전체) · TIP + 상품에 미리 채우는 기본값(이동 시간 · 식사 · 숙소 · 숙소 팝업 사진/이름/설명/메모 · 일정 줄). 예전 칸 이름(heroImage · heroTitle · caption)은 `normalizeScene` 이 새 칸으로 읽음. 「복제」 버튼(사진만 다른 장면을 만들 때 — 사진 · 소개는 장면 단위, 상품마다 고치는 건 제목 · 이동 · 식사 · 숙소 · 일정 줄), 「쓰는 상품」 목록(누르면 고객 화면), PC · 휴대폰 미리보기. **저장은 settings 의 `day_scenes` 한 칸(JSON 배열, id `cs-…`) — 마이그레이션 없음**, 저장할 때마다 최신 목록을 다시 읽어 그 장면만 바꿔 넣음. 고객 화면 칸에 한글이 있으면 저장을 막음. 숨김(눈 아이콘) = 고르기에서만 빠지고 쓰는 상품은 그대로, 지우면 그 일차는 장면 없는 일차(PlainDay)로. 설정을 읽는 다른 곳(`globalDefaults` · `designSpots` · `useCustomScenes`)은 모두 `?key=` 로 그 칸만 받음(전체 설정을 받지 말 것 — day_scenes 가 큼). 고르기 목록 `pickableScenes()`(`admin/SceneDayPicker.tsx`)는 은하수 3박4일 시안 장면(`milky3-…`)을 뺌 — 중앙몽골 여행지 시안과 같은 날이 두 번 보였음(4차 요청), 이미 쓰는 일차 · 템플릿 기본 순서는 그대로 그려짐. 그리기: 시안 장면 · 직접 만든 장면이 같은 `SceneItinerary` 캔버스(휴대폰 430 · PC 860 폭 보드)에 섞여 그려짐 — `BoardTemplate` 이 HTML 조각(`HtmlPart`)과 React 일차(`renderDay` → `product/detail/DayScreens.tsx` 의 `DayScreen`: 직접 만든 장면 = `CustomSceneCanvas`, 장면 없는 일차 = `PlainDay`)로 나눠 그림. 시안 템플릿(milky3) 안의 장면 없는 일차도 `PlainDay`(관리자 템플릿 미리보기처럼 `renderDay` 가 없으면 예전 `genericDay`). 섹션형 시안(horse-trek 등)의 일정 자리는 장면 일차가 하나라도 있으면 `TourItinerary`(장면이 하나도 없으면 예전 `DesignItinerary`). 첫 HTML(`preRender`)은 `cs-` 장면 일차가 있으면 settings 를 한 번 읽어 그 장면의 지역 · 한 줄 · 소개 · 사진 카드 글 · TIP 도 넣음. 사진 묶음 부품 `SlideGroup` 은 `product/detail/SlideGroup.tsx`. 상품 편집 「상세 정보」 탭 맨 위 「이 페이지 미리보기」(저장된 고객 화면, 새 탭). **4차 요청의 나머지 — 공통 블록(1 · 2 · 7번 패널) + 기간 · 가격 자동 치환은 다음 PR.**
  - 지역 루트 블록(2026-12-09, 4차 요청 우선순위 2 · 3번 패널): 지역마다 루트(위 사진 · 영문 라벨 · 제목 · 지역 소개 · 흰 카드 제목 · 루트 지도 그림 · 경유지[일차 · 이름 · 이동 시간 · 설명])를 「일차 장면 관리」 화면의 「지역 루트」 탭에서 만들었고(**2026-12-09 탭 삭제**), 상품 편집 「상세 정보」 탭의 「지역 루트」 카드에서 **여러 개를 순서대로** 골랐음(중앙 + 고비 결합 투어 — **2026-12-09 오너 요청으로 카드 삭제**, 아래 「상품 편집 정리」). 모양은 milky3 「03 루트」 그대로 — React `designTemplates/routes/RouteCanvas.tsx` 가 시안 보드(k03 · km3)와 같은 DOM · px · CSS 움직임으로 그림(PC 1968 · 휴대폰 1109 px 로 시안과 같음을 확인). 단, 위 진한 띠는 시안의 「섹션 높이 30%」 대신 「제목 · 소개 + 카드에 걸침」(경유지가 적으면 소개 글이 밝은 바탕에 묻혀서). 시안 루트는 코드 내장(`route-milky3-central` · `route-gobi-signature` — 글 `routes/routeText.json`, 지도 SVG 두 장 · CSS `routes/routeAssets.json`(루트를 그릴 때만 받음, 지도 키 `mapSvg: 'milky3' | 'gobi'`), 둘 다 `node scripts/extract-route-assets.mjs` 가 milky3 · gobi 보드에서 떼어 냄 — 둘 중 어느 시안을 다시 가져와도 이것도 다시 돌릴 것. CSS 는 milky3 것 하나를 모든 루트가 같이 쓰고 경유지 등장 지연은 12곳까지). 카드 맨 아래 작은 메모 칸 `note`(고비 시안의 「※ 商品によって…」). 내장 루트는 관리 화면에서 고칠 수 없고 「복제」해서 고침(복제본은 「시안 지도 쓰기」 체크 — 다른 지역이면 끄고 지도 그림을 올림). 지도는 관리자가 올린 그림(지도 위 글자는 그림 안에) — 지도 그리는 기능은 만들지 않음. **저장은 settings 의 `route_blocks` 한 칸(JSON, id `rt-…`) — 마이그레이션 없음**, 저장 때 최신 목록을 다시 읽어 그 루트만 바꿈, 고객 화면 칸에 한글이 있으면 저장 막음, 숨김 = 고르기에서만 빠짐. 상품에는 상세 블록 `{ type: 'route', content: { ids } }` 하나(목록 맨 앞, 상세 블록 목록에는 안 보임 — 위/아래 이동도 건너뜀, 시안을 바꿔 넣어도 남음). 그리기: 상품에 milky3 시안 블록이 있고 「03 루트」 섹션이 보이면 그 자리에 고른 루트들(registry 의 `routePanel` → `DesignBlockView` · `BoardTemplate` 의 `renderRoute`), 없으면 상세페이지 맨 위(`DetailParts` — 루트만 고르고 다른 블록이 없으면 예전 상세 이미지 위에). 루트를 안 고른 상품은 예전과 똑같음. 첫 HTML(`preRender`)에 「ツアールート」(제목 · 소개 · 경유지) — `rt-` 루트를 고른 상품만 settings 를 한 번 읽음. 결합 투어에서 일차 번호가 루트마다 다르면 루트를 복제해 일차만 고쳐 쓸 것. 지도 · 목록 움직임(`.play`)은 IntersectionObserver. 지도 SVG 의 `dangerouslySetInnerHTML` 객체는 `useMemo` 로(새 객체면 React 19 가 SVG 를 다시 넣어 `.play` 가 사라짐).
  - 고비사막 공통 상세페이지(2026-12-09, 지금 원본 = 아티팩트 「공통 디자인 (日本語)」 page-20 의 `project/common-ja/gobi-*` — 처음엔 page-18 `gobi-common-ja` 였고 새 장은 식사 칸 「FOOD GALLERY」(요리 사진 10장 + 이름)만 더해짐): 시안 id `gobi-signature`(`scripts/designs/gobi.mjs`, 보드 `boards/gobi/`, 사진 R2 `designs/gobi/` 50장) — 01 안내 · 표지 · 특전 / 02 걱정 · 고급 게르 · 차량 · 식사 · 하이라이트 / 03 루트 / 04 특별한 순간. **일차 보드가 없음** — 상품 「일정」 탭의 일차를 「03 루트」 바로 뒤에 끼움(registry 의 `itineraryAfter` + `dayByDay`: 장면을 하나도 고르지 않아도 늘 새 일차 화면 `TourItinerary` — 장면 일차는 장면, 장면 없는 일차는 DAY 상자). 「日程」 탭은 그 일차들로 감. 고비 일차 장면 = 아래 「고비사막 여행지」 장면 묶음(또는 「일차 장면 관리」에서 직접 만든 장면), 울란바토르 · 테를지 · 공항 날은 중앙몽골 시안 장면을 그대로 씀.
  - 중앙몽골 공통 상세페이지(2026-12-09, 같은 아티팩트 「공통 디자인 (日本語)」 page-20 의 `project/common-ja/central-*`): 시안 id `central-signature`(`scripts/designs/centralcommon.mjs` — 이름 `central` 은 중앙몽골 여행지 장면 묶음이 이미 씀, 보드 `boards/centralcommon/`, 사진 R2 `designs/centralcommon/` 56장). 고비 공통과 같은 모양(01 안내 · 표지 · 특전 / 02 걱정 · 고급 게르 · 차량 · 식사 · FOOD GALLERY · 하이라이트 · 은하수 / 03 루트 / 04 특별한 순간, 일차 보드 없음 → 일정 탭의 일차를 「03 루트」 뒤에 `itineraryAfter` + `dayByDay`, 「03 루트」 자리는 상품에서 루트를 고르면 그 루트들). 시안 카드 기본값 = 상품명 「銀河砂漠＆温泉満喫ツアー」 · 대표 사진(표지 — 시안이 고비 공통과 같은 낙타 사진) · 카테고리 「中央モンゴル」, 기간은 비움. **시안 고정 글이 그 투어 일정 기준**(「4泊5日」 · 「3・4日目 高級ゲル」 · 「2日目のツェンヘル温泉」) — 다른 일정 상품에 쓰려면 시안을 고친 뒤 다시 가져올 것. 내장 루트(`routeBlocks`)는 아직 milky3 · 고비 두 개뿐(중앙 공통의 「03 루트」 시안은 내장 루트로 만들지 않음). 제외한 사진: 한국어 자리표시 그림 · 한국어 블로그 워터마크(「헤써니」)가 있는 훠궈 사진(`fb98bd55` — 은하수 시안에서도 뺌) · 하이라이트 「ツェンヘル天然温泉」 칸의 빈 자리표시 그림(`e07b46cb` — 시안에 사진을 넣으면 다시 돌릴 것). 허르헉 사진(`bf6e50d3`)의 필기체 「SW」 서명은 우리 회사 서명(2026-12-09 오너 확인)이라 고비 · 중앙 공통 모두 넣음(은하수 3박4일 `milky3.mjs` 은 아직 이 사진을 뺀 채).
  - 공통 시안의 표지 이름 · 기간 + 자동 루트(2026-12-09, 오너 요청 「상품명 · 기간을 넣으면 그 자리에, 지도 루트도 일정대로」): **표지(01 · 02 판의 투어 이름 · 기간) = 「기본 정보」 의 상품명 · 기간** — 설정 파일 `productText`(`{ name, duration? | durationAfterName?, boards }`)를 주면 스크립트가 그 글을 `{{pn:시안 글}}` · `{{pd:앞§시안 기간§뒤}}` 로 바꾸고, `BoardTemplate` 의 `fillProduct` 가 상품 값(`boards/productTitle.ts` 의 `productTitleValues` — 상품 화면 `DetailParts` · 관리자 편집 미리보기 `DesignTemplateBlockEditor` 가 넘김)으로 채움. 기간이 비면 기간 줄은 숨김, 상품명 끝에 「3泊4日」 을 같이 적었으면 떼어 기간으로(`splitProductTitle`). 상품명은 구절 단위로 꺾고(시안은 keep-all), 시안 이름보다 훨씬 길면 글자를 줄임(최대 0.6배). 상품 값이 없는 관리자 템플릿 미리보기는 시안 글. **「03 루트」 = 일정 탭의 일차로 자동**(registry 의 `autoRoute: { text }` — 지금 `gobi-signature` · `central-signature` 만, milky3 는 시안 그대로): 상품에서 루트를 고르면 그 루트가 먼저, 아니면 `routes/autoRoute.ts` 의 `autoRouteFromDays`(번호는 `TourItinerary` 와 같은 `groupItinerary`)로 만든 루트를 `RouteCanvas` 가 시안 모양으로 그리고, 지도에 놓을 곳이 2곳 미만이면 시안 보드 그대로. 목록 줄 = 「N日目」 + 일차 제목(비면 장면 지역명) + 설명. **설명 = 장면의 시안 루트 문장**(시안 루트 목록 글 — `SCENE_DESC`, 상품이 쓰는 시안의 줄 우선 — 예: 테를지는 중앙 공통 「…ホルホグの夕食…」 · 고비 공통 「…乗馬トレッキング…」, 「N泊N日の」 는 뗌; UB 도착 글은 첫날 · 공항 글은 마지막 날에만). 장면을 고르면 일차 「요약」 에 장면 한 줄 소개가 미리 들어가는데, **요약을 그 한 줄 소개와 다르게 고쳐 쓰면 루트에도 그 글**(2026-12-09 오너 요청 「루트 설명은 시안처럼 긴 문장으로」). 시안 문장이 없는 장면(노마딕 쇼 · 직접 만든 장면)은 요약 → 한 줄 소개. 지도 지점 = 장면 `place` → 장면 지역명 → 일차 제목 순으로 좌표표(`routes/mapPlaces.json` = `public/designs/mongolia-map.html` 의 GAZETTEER + `mapDestinations.ts` 일본어 이름 — `node scripts/extract-route-assets.mjs` 가 만듦)에서 찾음(정확히 같은 이름 우선, 아니면 글 안에서 가장 뒤에 나오는 지명 — 「ウランバートル → ムルン」 = 무릉). 같은 곳을 다시 가면 번호를 「1・8」 로 묶고, 장소를 못 찾은 일차(자유 행동 등)는 목록에만. 지도(`routes/AutoRouteMap.tsx`)는 시안의 격자 · 국경 그림 위에 지점을 투영(시안 격자에 맞춘 다항식, 오차 0.3px)하고 지점에 맞춰 확대, 지명이 겹치면 글자를 조금씩 줄임. 새 지명이 지도에 안 나오면 GAZETTEER 에 일본어 이름을 더하고 스크립트를 다시 돌릴 것. 자동 루트는 시안의 소개 글 · 고비의 「※」 메모를 넣지 않음. 첫 HTML(`preRender`)과 관리자 템플릿 미리보기는 아직 시안 루트.
  - 상품 편집 정리(2026-12-09, 오너 「디자인 · 상품 올리는 방식이 바뀌었으니 거기에 맞게」): 상품 편집 「상세 정보」 탭에서 **「지역 루트」 카드와 「블록 추가」 줄(이미지 · 슬라이드 · 타임라인 · 일차 추가 · 구분선 · 디자인 템플릿)과 그 안내 문구를 지움** — 상세페이지는 맨 위 「상세페이지 시안」 카드, 일차는 「일정」 탭, 루트는 일정으로 자동. 예전 상품(이미지 · 슬라이드 블록으로 만든 6개)의 블록 목록은 그대로 남아 고치거나 지울 수 있고 고객 화면도 그대로(새 블록만 못 넣음). 이미 루트 블록 · 섹션형 템플릿(승마 트레킹)을 쓰는 상품도 그대로 그려짐(운영 상품 중 루트 블록을 고른 것은 0개). 같은 날 「일차 장면 관리」의 「지역 루트」 탭(`RouteBlocksManager`)도 지움 — 그리는 코드(`routes/RouteCanvas` · `routeBlocks` · settings `route_blocks` 읽기)는 자동 루트 · 예전 블록용으로 남김. 다시 만들지 말 것.
  - 고비사막 여행지 장면 묶음(2026-12-09, 같은 아티팩트 「고비 일정표」 = `project/gobi-ja`, 오너가 사진을 채운 뒤): `scripts/designs/gobidest.mjs`(중앙몽골 `central` 과 같은 `mode: 'scenes'`) — 장면 7개 `gobi-baga-gazriin` · `gobi-ikh-gazriin`(텐트 캠핑) · `gobi-tsagaan-suvarga` · `gobi-yolyn-am` · `gobi-khongoryn-els` · `gobi-bayanzag` · `gobi-bayanzag-tsagaan`(하루에 두 곳), 사진 R2 `designs/gobidest/` 63장. 같은 폴더의 Ulaanbaatar · Terelj · Airport 장은 중앙몽골 시안(dest-ja)과 파일이 똑같아서 넣지 않음 — 그날은 `central-*` 장면. 관리자 장면 고르기 분류 「고비사막」(`sceneGroups.ts` 의 `gobidest`). 제외한 사진 없음(욜링암 허르헉 사진 아래의 필기체 「SW」 서명은 우리 회사 서명 — 2026-12-09 오너 확인, 그대로 씀). 이흐 가즈링 촐로는 지도 지점(`mapDestinations`)이 없어 `place` 비움. 시안을 고치면 `node scripts/import-design.mjs gobidest <아티팩트 폴더>` 를 다시 돌릴 것. 시안 카드 기본값 = 상품명 · 대표 사진 · 카테고리 「ゴビ砂漠」(그 이름의 카테고리가 있을 때)만, **기간은 상품마다 달라 비움**(`product.duration: ''`). 「03 루트」 자리는 시안 보드 그대로, 상품에서 루트를 고르면 그 루트들(내장 `route-gobi-signature` 는 시안과 높이까지 같음 — PC 2855 · 휴대폰 1617). 제외한 사진: 한국어 자리 표시 그림 · 한국어 블로그 워터마크 · 한국 교회 포스터. 「02」 판에 시안의 이모지가 그대로 있음(milky3 와 같음).
  - 루트 섹션(2026-12-08): **milky3 「03 루트」는 시안의 디자인 그대로 그린다**(같은 날 오너 결정 「루트 디자인을 본 디자인으로」 — 사진 머리 · SVG 몽골 지도 · 일차 목록, 글은 시안 고정이라 일정 탭에서 일차를 바꿔도 따라 바뀌지 않음). 아래 「승마 트레킹 모양」 루트는 지금 아무 시안도 쓰지 않는 선택 기능(`makeBoardTemplate` 의 `route` + `routeFields(section)`) — milky3 에 다시 붙이지 말 것. 그 기능의 내용: 시안의 SVG 지도 · 일차 목록 대신 승마 트레킹 템플릿 「07 루트/지도」와 같은 모양(인트로 · 와이드 사진 · 旅行ルート情報 지도 · ツアーで訪れる観光スポット 카드)을 Seed 로 그림 — `boards/routeSection.ts`, registry 의 `route: { section, photoKey }`. 지도 지점 · 카드는 일차 장면에서 자동: 일차 제목이 `mapDestinations.ts` 의 일본어 이름이면 그곳, 아니면 장면의 `place`(설정 파일 `scenes` 의 ko 이름 — 공항 · 귀국일은 비워 지도에 안 넣음), 바로 앞과 같은 곳은 한 번. 사진 = 장면 썸네일. 거리 km · 지점 수는 `public/designs/mongolia-map.html` 이 계산(직선 거리). 인트로 · 카드 제목 · 라벨 글은 입력칸 `rt_*`. 지도 사진 alt 는 비움(GAZETTEER 키가 한국어라 사진을 못 받으면 한국어가 보였음 — 지금은 번호로 대체).
  - 여행지 장면 묶음(2026-12-08, `central` = 「중앙몽골 여행지」, 아티팩트 `project/dest-ja/` — 여행지마다 PC 한 장 · 휴대폰 한 장): 설정 파일에 `mode: 'scenes'` + `places: [{ file, id, name, place? }]` 를 주면 상품 템플릿(pc/mobile/fields.json · designDays)은 만들지 않고 장면만 만듦. 스크립트가 각 장의 h2 를 `{{t:__day}}日目` + 민트 지역명(`{{t:__title}}` = 일정 탭 일차 제목)으로 바꾸고, 영문 라벨 옆에 이동 시간 칸(`__move`, 비면 숨김)을 붙임. 한 장에 일정 줄 목록이 둘이면 첫 번째만 `__lines`, 나머지(TIP 목록 등)는 시안 고정. 장면 보드 JSON 에 `photos`(입력칸 → 기본 사진)가 들어가 다른 템플릿(은하수 3박4일 등) 안에서 그려도 사진이 나옴(그 템플릿에 같은 사진 칸 — 같은 시안 사진 id — 이 있으면 그 템플릿 값이 이김: 중앙몽골 테를지 · 엘승 · 울란바토르 장면 사진 대부분이 은하수 사진과 같은 파일). `templateId: ''` 라 `SCENE_SETS`(첫 HTML 의 템플릿 판단)에는 안 들어가고 `SCENES` 에만 들어감. 관리자 장면 고르기 카드 · DAY 카드 선택은 묶음 이름(`designName`)으로 나뉨. 지도 지점은 `place`(노마딕 쇼 · 공항은 없음).
- 사이트 전용 가이드 글(2026-12-04): `functions/lib/articleSeed.ts` 의 ARTICLES 를 `magazines` 에 한 번 자동 등록(blog_meta 없음 = 「ガイド一覧」, 분류 `準備` 등). 첫 글 「モンゴル旅行のベストシーズン」 = `/travel-guide/mongolia-best-season`. 넣은 글은 `settings` 에 `seeded_article:<ID>` 표시 → 관리자가 지우거나 고쳐도 되살리거나 덮어쓰지 않음(같은 ID 가 이미 있으면 그대로). 매거진 목록 · 글 상세 · 첫 HTML(`[[path]].ts`) · sitemap 이 읽기 전에 확인. 새 글을 넣을 때 사진은 우리 사진만, 월 · 장소를 모르는 사진에 월 · 장소를 붙이지 말 것, 내부 링크 ID(`blog-<전체 번호>`)는 실제 주소로 확인.

## 9.7. 디자인 시스템(Seed · 민트) 이전 기록 — 2026-12-03〜04 완료

오너가 고른 플랫폼 디자인 시스템: Claude 아티팩트 「Seed Design System」(당근 Seed 를 Milky Way 민트로 바꾼 것). 1단계 토큰 · 공용 컴포넌트, 2단계 MW/S 토큰 화면 이전(화면 묶음마다 PR — 예약 3단계부터, 다음 /contact → 마이페이지 → 투어 상세 → 홈·공통), 3단계 Tailwind teal · 옛 화면 재작성, 4단계 9.5 가이드 교체 — **모두 완료(2026-12-04)**. 지금 규칙은 9.5 와 `docs/design-system/README.md`, 아래는 단계별 기록.

- 위치: `src/design-system/` — 토큰 `tokens/*.css`(아티팩트 그대로; Seed 의 「carrot」 = 우리 민트, primary = carrot-400 `#36D1A7`; 「yellow」 는 시안의 청록 대신 우리 앰버 — 아래 오너 결정 ②), 진입 `seed.css`(main.tsx 에서 한 번 import, 글꼴 `--seed-font-family` = Pretendard JP), 상태 스타일 `components.css`(`sd-` 접두사, 호버는 hover 가능한 기기만), 인라인 스타일용 `SEED`(`tokens.ts`, 값은 모두 CSS 변수). 아티팩트의 base.css(전역 body)·fonts.css(한국어 Pretendard)는 쓰지 않음.
- 컴포넌트(`src/design-system/index.ts` 에서 import): BoxButton · BoxButtonLink(같은 모양의 <a>, PayPal·LINE 링크용) · TextButton · ChipButton · ChipToggleButton · ChipRadioGroup · BoxToggleButton · Checkbox(shape `squared`/`circular`/`ghost`) · RadioGroup · Switch · TextField · MultilineTextField · SelectBox · Callout / ActionableCallout / DismissableCallout · InlineAlert · Spinner · Snackbar(`SnackbarProvider` + `useSnackbar`) · AlertDialog · BottomSheet · ActionSheet · Tabs · Avatar. 제어/비제어 둘 다 됨. 시트·대화상자는 body 포털 + 화면 고정 + Esc 닫기 + 스크롤 잠금 + `data-mw-overlay`.
- 확인 화면: `/dev/design-system`(`pages/DesignSystemPreview.tsx`) — 링크·사이트맵 없음, noindex. 미리보기 주소에서도 열림.
- 기본 문구는 일본어(「閉じる」「選択してください」「読み込み中」). 아이콘 검사(6.5) 때문에 Material Symbols 이름과 같은 따옴표 값(`'square'`·`'circle'`·`'box'` 등)은 쓰지 않음 — Switch 의 role 은 `SWITCH_ROLE`.
- 오너 결정(2026-12-03): ① 민트 채우기 위 글씨·아이콘은 진한 초록 `#032B25`(carrot-950 — `--seed-semantic-color-on-primary` 를 seed.css 에서 덮어씀, 대비 약 8:1, 흰 글씨 금지). ② 경고(yellow) 단계는 시안의 청록 대신 우리 앰버 값(tokens/colors.css 라이트 구역, 400 `#FFB81F`). ③ 모양 규칙(카드 그림자 없음 · 카드/상자 라운드 8 · 작은 썸네일 6 · 알약 9999 · 굵기 400/700 두 개 · 이모지 없음)은 2단계에서 화면을 옮길 때마다 그 화면에 적용(떠 있는 팝오버 그림자는 유지).
- 2단계 ① 예약 3단계(`reservation-shared` · `reservation-desktop` · `reservation-mobile`): 옛 `S`/`S_FONT` → `SEED`, 버튼 `BkButton`/`LineButton` = BoxButton / BoxButtonLink, 예약자 입력은 `CustomerFields`(TextField · MultilineTextField, PC 2열, `data-payment-field` 유지 — Payment.tsx 의 오류 스크롤이 이것을 찾음), 동의 상자 `AgreeBox` = Checkbox, 인원·옵션 카드의 동그라미 = `RadioMark`(카드 버튼 자체가 role=radio 일 때 쓰는 장식용 원), 「選び直す」 = ChipButton. 금액·요청 로직은 그대로.
- 2단계 ② 문의 `/contact`(`support-mobile/ContactMobile.tsx` 의 `ContactPanel` — 휴대폰 화면과 PC 본문 `info/ContactInfoBody.tsx` 가 같이 씀): 종류 = ChipRadioGroup, 입력 = TextField · MultilineTextField(이름 · 메일 · 예약번호는 `showCounter={false}` 로 글자 수 제한만 두고 숫자는 숨김), 실패 = Callout(danger) + BoxButtonLink(outlined), 전송 = BoxButton(loading), PC 견적 카드는 그라데이션 대신 mint50 상자. LINE 카드의 LINE 초록 `#06C755` 은 LINE 브랜드 색이라 그대로. 접수 로직(`POST /api/inquiries` · 허니팟 · mailto/LINE 대체)은 그대로. 머리 · 하단 탭 · `ScreenBody` · Info 틀은 공통 단계에서.
- 2단계 ③ 마이페이지(`mypage-seed/` — 실제 화면. `mypage-desktop`·`mypage-mobile` 은 데이터 훅 `useMyPageData`·테마만 쓰임): 옛 `S` → `SEED`, 공용 조각 `MyParts.tsx` 의 `MyButton` = BoxButton / BoxButtonLink(높이 40·48·56), 탭 `PillTabs` = ChipToggleButton(role=tab), 로그아웃 · 「すべて見る」 · 「削除」 = TextButton, 예약 상세의 LINE · 메일 = BoxButtonLink(tertiary), 카드 · 상자 라운드 8(썸네일 6〜8), 굵기 400/700. 사진 위 「プラン」 표시는 민트 위 진한 글씨. 데이터 · 예약 취소 등 로직은 그대로. 로그인이 필요한 화면이라 로컬 확인은 브라우저에서 `/api/auth/me`·`/api/reservations`·`/api/quotes` 응답을 가짜로 바꿔서 함(쓰기 요청은 막음).
- 2단계 ④ 투어 상세(`product-desktop/ProductDetailDesktop.tsx` · `product-mobile/ProductDetailMobile.tsx` · `tour-detail-seed/TourDetailParts.tsx` · `product/detail/DetailParts.tsx` · `ItineraryAccordion.tsx`): 옛 `S`·`MW` → `SEED`(MW_FONT_EN 영문 글꼴은 빼고 한 글꼴), 「予約する」 = BoxButton large(PC 「無料で相談する」 = tertiary), 민트 채우기(단계 번호 · 사진 위 플랜 표시 · 열린 DAY 번호)는 진한 글씨, 카드 · 상자 라운드 8, PC 예약 카드와 휴대폰 하단 바의 그림자 제거(떠 있는 요금 팝오버 · 사진 위 버튼 그림자는 유지). 관리자가 만든 디자인 블록(`designTemplates/`)은 저장 데이터라 그대로. 요금 · 예약 로직은 그대로.
- 2단계 ⑤ 공통 틀(PC 머리 `layout-desktop/DesktopHeader` · 바닥 `DesktopFooter` · `common-shell/ConnectSection`, 휴대폰 `mobile/MobileShell` · `MobileTabBar` · `AppInstallBanner`, 안내 틀 `info/InfoLayoutDesktop` · `InfoLayoutMobile`): 옛 `S`·`MW`·`M_PAPER`/`M_HAIR` → `SEED`, 굵기 400/700, 카드 · 검색 팝오버 · 메뉴 격자 라운드 8. 안내 틀 머리는 그라데이션 대신 gray50 띠, 영문 소제목은 한 글꼴(mint700), PC 옆 메뉴 선택 = mint50 + mint800 글씨(호버는 hover 가능한 기기만), 휴대폰 칩 선택 = gray900 채우기. 휴대폰 메뉴 서랍의 「ログイン」 · 「新規会員登録」 = BoxButtonLink(primary · tertiary). `SHELL_CSS`(common-shell/seed.ts)의 색도 SEED 변수, 호버는 hover 가능한 기기만. 로고 글자 「Milkyway Japan」 만 브랜드 로고라 영문 글꼴(MW_FONT_EN)을 그대로 씀. 옛 셸 토큰 `S`·`S_FONT`(`common-shell/seed.ts`)는 2단계를 마치며 삭제함 — 새 코드는 `SEED` 만 쓸 것.
- 2단계 ⑤-2 홈 섹션(`home-desktop` · `home-mobile` · `home-seed/SeedParts` — SeedParts 는 투어 목록 · 상세 · 기획전 카드도 씀): 옛 `S`·`MW` → `SEED`, 굵기 400/700, 히어로 · 테마 배너 · 투어 카드 사진 · 후기 · 매거진 카드 · 퀵 메뉴 칸 라운드 8, 「CUSTOM TOUR」 · 「新着」 표시는 primary + 진한 글씨, 사진 없는 휴대폰 히어로는 그라데이션 대신 mint800. 사진 위 보호 그라데이션은 유지. 같은 PR 에서 PC 틀 `DesktopLayout` 의 글꼴 · 글자색을 `SEED.font` · gray900 으로 바꿔 PC 본문 전체가 Pretendard JP(예전 Zen Kaku Gothic New). 사이트 기본 `body`·Tailwind 글꼴도 3단계 ①에서 Pretendard JP 로 바꿈. 로고와 일부 영문 소제목 · 숫자는 Unbounded.
- 2단계 ⑥ 여행 가이드 · 후기(`guide-seed/` · `reviews-seed/`): 옛 `S` → `SEED`, 가이드 색 `G`(guideTheme.ts) · 후기 색 `RV`(reviewSeed.ts)도 SEED 민트 단계(green = mint600 · deep = mint800 · mint = mint100 · pale = mint50; 은하수 달력 그림의 star · moon 만 그대로), 글 본문 CSS `GUIDE_CSS` 색 · 사진 라운드(8)도 SEED. 카드 · 상자 라운드 8, 대표 글 카드 그림자 제거(떠 있는 검색창 · 화살표 · 원형 사진 그림자는 유지). 민트 채우기 버튼 · 표시(견적 의뢰 · 口コミを書く · 투고 · 선택 체크 · 카테고리 배지)는 primary + 진한 글씨, 오류 글씨는 `SEED.color.danger`. 데이터 · 저장 로직은 그대로.
- 2단계 ⑦ 견적 · 로그인(`estimate-seed/` — /custom-estimate · /custom-estimate/request · 완료, `login-seed/LoginWall`): 옛 `S` → `SEED`, 굵기 400/700, 카드 · 입력창(`Q_INPUT`) 라운드 8, 사진 블록 `QPhoto` 는 라운드를 최대 8로 제한, 오류 색 `Q_RED` = `SEED.color.danger`. 견적 「お見積もりを依頼する」(PC 옆 칸 · 휴대폰 하단 바) = BoxButton large(보내는 중 = loading — 예전 「送信中…」 글자 대신 스피너), 휴대폰 LINE 칸도 56. 민트 버튼(QCta · 완료 화면)은 primary + 진한 글씨, 필수 표시 * 는 mint600. 로그인 벽의 Google 버튼 호버는 hover 가능한 기기만, 사진 타일 라운드 8(어두운 배경 · Google 로고 색은 그대로). 요청 · 저장 로직은 그대로.
- 2단계 ⑧ 투어 목록(`tours-seed/ToursParts` · `TourListDesktop` · `TourListMobile`, 카테고리 랜딩 · 기획전이 쓰는 투어 카드 `TourCardDesktop` · `TourCardMobile`): 옛 `S` · `MW` → `SEED`(MW.red = danger), 굵기 400/700, 카드 사진 · 순위 썸네일 라운드 8, 「フルパッケージ」 표시 · 「お見積もり依頼」 버튼은 primary + 진한 글씨(사진 위 표시의 작은 그림자는 유지). `HomeDesktop` · `HomeMobile` · `ShellIcons` 의 남은 `S`/`S_FONT` 도 SEED 로. 이로써 고객 화면에서 `S`·`S_FONT` 를 쓰는 곳이 없어져 `common-shell/seed.ts` 에서 `S`·`S_FONT`·`S_CONTAINER` 정의를 지움(2단계 끝).
- 3단계 ① 사이트 기본 글꼴(2026-12-03): `body`(index.css) · Tailwind `font-sans`/`font-display` · index.html `:root` = Pretendard JP(`--seed-font-family` 와 같은 순서). 전역 Noto Sans JP 링크와 쓰이지 않던 FlightSans(@font-face · preload)를 뺌 — 렌더를 막던 글꼴 CSS 하나가 줄어듦. Noto 를 쓰는 디자인 문서는 각자 불러옴: 견적서 · 확정일정표(`useTripDocFonts`) · 계약서 · 견적 상세, 상품 디자인 블록(`designTemplates/designFonts.ts` — 400〜800). 관리자 화면은 그대로 한국어 Pretendard(`.admin-app-wrapper`). Noto 를 직접 적었지만 스스로 불러오지 않는 곳(관리자 견적 편집기 · 가이드 인쇄본)은 Noto 다음에 Pretendard JP 를 대체 글꼴로 둠. 새 화면에서 Noto Sans JP 를 지정하지 말 것.
- 3단계 ② 동행 목록 · 상세(`mates-desktop/` · `mates-mobile/` — /travel-mates · /travel-mates/:id): 옛 `MW` → `SEED`(색 상수는 `mates-mobile/matesMobileTheme.ts` 하나를 PC · 휴대폰이 같이 씀), 굵기 400/700, 영문 글꼴(MW_FONT_EN) 빼고 한 글꼴, 카드 · 상자 라운드 8. 남색→민트 그라데이션 판(THIS TRIP · 목록 통계 · 사진 없을 때) = mint800, 장식용 빛 번짐 · 원 제거, 머리 그라데이션 = mint50. 「同行者を募集する」 · 참가 요청 · 투고 · 로그인 = BoxButton(＋ 표시는 `PlusGlyph`), 편집 = BoxButton tertiary · 삭제 = TextButton(danger), 공유 = BoxButton tertiary, 키워드 · 조건 · 정렬 = ChipToggleButton(정렬은 role=tab), 휴대폰 「絞り込み」 = ChipButton(조건 수), 조건 시트 `MatesFilterSheet` = BottomSheet. 상태 표시: 募集中 = primary + 진한 글씨, 残りわずか = 앰버(yellow 단계). JS 호버(onMouseEnter) 제거. 참가 요청 · 댓글 · 검색 로직은 그대로. 동행 글쓰기 · 채팅(Tailwind 청록)은 다음 PR.
- 3단계 ②-2 동행 글쓰기 · 채팅(`pages/TravelMateWrite` — /travel-mates/write, `pages/ChatList` · `ChatRoom` — /chats · /chats/:id, 공용 `chat-seed/`): Tailwind 청록 → SEED, 휴대폰은 `MobileShell`(뒤로 가기 · 하단 고정 버튼/입력창), PC 는 `DesktopLayout` 안 720px 한 칸. 글쓰기 입력 = TextField(날짜 포함) · MultilineTextField, 지역 · 성별 = ChipRadioGroup, 연령 · 스타일 = ChipToggleButton(스타일 이름 앞 이모지는 화면에서만 빼고 저장 값은 그대로 — 목록 필터 · 편집 대조가 그 값을 씀), 등록 = BoxButton large(loading). 태그 만들 때 이모지를 빼던 정규식이 일본어까지 지워 「#」만 저장되던 것을 고침. 채팅은 한국어 문구를 일본어로 바꾸고, 서버 응답 모양(`user1_id`·`user2_id`·`last_message`, 메시지 `sender_id`)에 맞춤(예전 화면은 `chat_participants`·`user_id`를 기대해 방이 있으면 깨졌음). 상대 이름은 서버가 주지 않아 「旅仲間とのメッセージ」로 표시, 가짜 「온라인」 표시 제거. 대화방 만들기는 아래 「旅仲間メッセージ」 참고.
- 旅仲間メッセージ(2026-12-04): 대화는 **참가 요청으로 이어진 두 사람만** 시작할 수 있음 — 동행 글의 호스트 ↔ 그 글에 참가 요청을 보낸 회원(`functions/lib/chatLinks.ts`, 관리자는 제한 없음). `POST /api/chats { partner_id, mate_id }` 가 이 연결을 확인하고(아니면 403), 같은 두 사람의 방이 있으면 그 방을 돌려줌. `GET /api/chats/partners` = 말을 걸 수 있는 사람 목록, `GET /api/chats`·`/api/chats/:id` 에 상대 이름(`partner_name` — 글의 작성자 이름 / 요청자 이름만, users 표는 읽지 않음)과 이어 준 글(`mate_id`·`mate_title`)이 붙음. 메시지는 2000자까지, 보내면 상대에게 벨 알림 「メッセージが届きました」(`/chats/<방>`, 읽지 않은 알림이 있으면 더 만들지 않음). 화면: `/chats/new`(`pages/ChatNew` — 연결된 사람 목록, 누르면 방으로), `/chats` 의 「新しいメッセージ」, 동행 상세의 「主催者にメッセージ」(요청을 보낸 회원) · 참가 요청 목록의 「メッセージ」(호스트), 마이페이지 메뉴 コミュニティ › メッセージ. 공용 훅 `chat-seed/useStartChat`. 마이그레이션 불필요(표는 예전처럼 `chats.ts` 가 만듦). 실시간 갱신은 없음(새로 열면 보임).
- 3단계 ②-3 카테고리 랜딩 · 旅行企画展(`category/CategoryParts` · `category-desktop` · `category-mobile` · `pages/CategoryPage`, `promotions/*`): 옛 `MW` → `SEED`, 굵기 400/700, 영문 소제목(TOUR CATEGORY · SPECIAL EXHIBITION · CUSTOM TOUR)은 한 글꼴 mint700, 카드 · 히어로 · 상자 라운드 8, JS 호버 제거, 사진 위 보호 그라데이션은 검정 계열로 유지. 카테고리: 머리 = gray50 띠, 카테고리 알약 = 선택 gray900 채우기, 「ツアー商品を見る」 = BoxButton large · 「お問い合わせ」 · 「全てのツアー」 = BoxButtonLink outlined, 견적 띠 = mint800 단색(빛 번짐 제거). 섹션 라벨 색 `accentOf` 는 관리자가 고른 값(저장 데이터) 그대로, 기본값만 mint700. 企画展 카드 색 테마 8개(`promotionsData.ts` `PROMO_THEMES`, 관리자 미리보기도 같이 씀)는 그라데이션 · 빛 번짐 없이 SEED 단색으로 — 민트 채우기 위 글씨는 진한 초록, 「navy」 테마는 gray900(관리자 라벨 「차콜」). 카드 가운데 영문 장식 글자(art_text)만 로고처럼 Unbounded 유지. 그룹 탭 = `PromoTab`(Seed 탭 모양). 휴대폰 빈 화면 · 로딩(`MEmpty` · `MLoading`)과 `MagazineQuoteCta` 는 공용 조각 단계에서.
- 3단계 ②-4 안내 본문 · 会社案内(`info/GuideApplyForm` · `info/BookingFlowBody` · `support-mobile/FaqMobile` 의 FaqPanel · `about-desktop/AboutSections` + `about.css` · `magazine-mobile/MagazineQuoteCta`): 옛 `MW` → `SEED`, 굵기 400/700, 카드 · 상자 · 사진 라운드 8. 가이드 신청 = TextField · MultilineTextField(경험 연수는 suffix 「年」) · ChipToggleButton · Callout(danger) · BoxButton(loading; 사진 선택은 숨긴 file input 을 여는 outlined 버튼), 보내는 값은 그대로. 예약 흐름 = 단계 번호 mint50(마지막 primary + 진한 글씨) · BoxButtonLink. FAQ = Q/A 한 글꼴, 「お問い合わせはこちら」 = BoxButtonLink outlined(MPills · MEmpty · ScreenBody 는 공용 조각 단계에서). 会社案内: 히어로 · 사진 띠 바탕 gray900, 사진 보호 그라데이션은 검정 계열, 마퀴 띠 = primary + 진한 글씨, 팀 카드 역할 표시 = primary + 진한 글씨, 마지막 CTA = mint800 단색(빛 번짐 orb 제거) · 버튼 라운드 8 · 높이 56(흰 버튼 gray900 글씨), 읽기 진행 바 = primary. 모션(`useAboutMotion` · about.css 의 등장 · 반짝임 · 마퀴)은 그대로. Unbounded 는 장식 글자(마퀴 단어 · 윤곽 PHILOSOPHY · 큰 번호 01〜03)에만, 영문 소제목 · 팀 이름은 한 글꼴. 견적 카드 `MagazineQuoteCta` = mint50 상자 + BoxButtonLink large.
- 3단계 ②-5 공용 조각(`mobile/mobileUi.tsx` · `mobileTheme.ts` · `desktop-primitives/TypePill` · `ui/Toast` · `ui/SimpleSlider` · `auth/AuthGuard`·`AdminGuard` · `common/DetailModals` · `magazine/LocationCard` · `info/legalDoc.css` · `pages/ProductDetail` 의 없는 상품 화면): 옛 `MW` → `SEED`, 굵기 400/700, 라운드 8. 휴대폰 조각: `MPills` = ChipToggleButton(small), `MEmpty` 버튼 = BoxButton, `MLoading` · 로그인 확인 대기 = Spinner, PREMIUM 표시(휴대폰 `TypeBadge` · PC `TypePill`) = primary + 진한 글씨 · STANDARD = 흰 바탕 + mint700(Unbounded 뺌). `mobileTheme` 의 `M_GRADIENT`·`M_PAPER`·`M_HAIR`·`M_TILE`·`M_AMBER` 는 SEED 값을 가리킴. 지원 화면 머리 `ScreenBody` 는 `support-mobile/ScreenBody.tsx` 로 옮김(옛 `mylists-mobile/myListsUi` 에서). 알림 `Toast` = gray900 스낵바(아이콘만 색), 확인 창 라운드 8. 약관 · 개인정보 본문 CSS(`legalDoc.css`)는 SEED 변수만 바꾸고 문구는 그대로. (아이콘 색 문제 · 남은 파일 정리는 아래 ②-6.)
- 3단계 ②-6 정리(2026-12-04): 어디서도 import 하지 않던 파일 46개 삭제 — 옛 마이페이지 화면(`mypage-desktop` 의 화면 · `mypage-mobile` 의 화면 · `mylists-mobile` 전체; 남은 것은 데이터 훅 `useMyPageData` · `googleLogin`), 옛 홈 섹션 `components/home/`, `desktop-primitives` 의 DestinationsMap · HScroller · MatIcon · PCard · PageHero · SectionHeader · TagChip, Skeleton · skeletons, layout/BottomNav, product/ProductCard, AdminAssignment(라우트 없음) · NotFound(라우트 없음), mockProducts · mongoliaPlaces · analytics, App.css · CalendarStyles.css 두 개. 옛 색 토큰 삭제: `mwTokens.ts` 의 `MW` · `MW_FONT` · `MW_CONTAINER` · `MW_GRADIENT` · `MW_EYEBROW` · `MW_SEE_ALL`(남은 것: `MW_FONT_EN` · `MW_STICKY_TOP` · `yen` · `isUsableImage` · `cleanTitle`), `mobileTheme` 의 `M_GRADIENT` · `M_PAPER` · `M_HAIR` · `M_TILE` · `M_AMBER`, Tailwind 색 `primary` · `primary-dark`(teal) 과 쓰이지 않던 `surface-*` · `card-*` · `text-main-*` · `text-sub-*`, index.css 의 `--primary-*` · `--fg-*` · `--bg-muted` · `--shadow-*` 변수와 `.mw-article`(옛 매거진 본문 CSS), index.html 의 `--primary`(부팅 스피너는 민트). **브랜드 색은 SEED 에서만** — `bg-primary` 같은 Tailwind 클래스는 이제 없음. `index.css` 의 `.material-symbols-outlined` 에서 `color: inherit` 를 지워 아이콘에 `text-…` 색 클래스가 먹음(견적서 · 일정표 문서의 빨강 ✕ · 노랑 해 · 초록 ✓ 등이 원래 색으로). 크기(24px 고정)는 그대로 — 아이콘 크기는 여전히 `text-[NNpx]` 가 먹지 않으니 인라인 `fontSize` 로. 사용 여부 확인은 import 그래프로 함 — CSS `@import` 로 읽는 `design-system/tokens/*.css` · `components.css` 와 함수가 쓰는 `src/db/schema` · `src/db.ts` 는 지우면 안 됨.
- 3단계 ②-7 남은 공용 부품(2026-12-04): 가이드 · 숙소 상세 팝업(`common/DetailModals`), 알림 · 확인 창(`ui/Toast` — 확인 창은 Seed `AlertDialog`, danger 면 primaryVariant danger), 장소 카드(`magazine/LocationCard` — 주소 복사 = BoxButton outlined · 경로 = BoxButtonLink), 매거진 사진 슬라이더(`ui/SimpleSlider`), 사진 확대(`common/ImageLightbox`), 떠 있는 LINE 버튼(`common/FloatingConsultation`), 별점(`review/ReviewStars` — 앰버 warning · 빈 별 gray200), 기본 프로필 그림(`TravellerAvatar` 민트 단계): Tailwind slate · Material Symbols → `SEED` 인라인 스타일 + `SIcon`/`SI`(새 path: chevronLeft · phone · chat · mapPin · external · bed · award · check · checkCircle · alertCircle · alertTriangle · info · star · copy · navigate), 호버는 hover 가능한 기기만. props · 동작은 그대로.

## 9.8. 관리자 콘솔 Seed 이전 — 2026-12-04 완료

오너 결정(2026-12-04): 고객 화면(9.5 · 9.7)에 이어 관리자 화면도 Seed 디자인 시스템으로. 화면 배치 · 기능 · 한국어 문구는 그대로, 색 · 글꼴 · 모양만.

- ① 토큰 · 공통 부품(`styles/admin-console.css` 한 파일 + `index.css` 글꼴): 맨 위 `--mw-*` · `--mrt-*` 토큰이 모두 Seed 변수를 가리킴(hex 없음) — primary = Seed primary `#36D1A7`, 민트 위 글씨 `--mw-on-primary`(진한 초록, 흰 글씨 금지), 흰 바탕 위 민트 글씨 `--mw-green-700`(= mint700), **`--mw-accent` = gray900**(선택된 칩 · 탭 · 페이지 번호 · 확정 표시 — Seed 의 선택 칩과 같음; 예전엔 진한 초록 #00332e). 바탕 gray100 · 선 gray200 · 보조 글씨 gray600. 입력창 = 흰 바탕 + gray400 선 · 라운드 6 · 포커스는 테두리만 gray900(빛 번짐 링 `--ring-blue` = none). 카드 · 버튼 · 팝오버 라운드 8(알약 999), 굵기 400/700 만(500→400, 600 이상→700), 카드 그림자 · 떠오르는 호버 없음(`--shadow-xs/sm/md` = none, 팝오버 · 시트 `--shadow-lg` · `--mw-shadow-pop` 만), 그라데이션 없음(로그인 왼쪽 판 = mint800 단색), `:hover` 규칙은 모두 `@media (hover: hover)` 안. 글꼴 `--font-sans` = Pretendard JP → 한글은 같은 디자인의 Pretendard(로컬 woff2)로 이어짐(Pretendard JP 서브셋에는 한글이 없음). 민트 채우기 버튼 위 Tailwind 글씨색 `text-[color:var(--mw-accent)]` 은 `--mw-on-primary` 로 바꿈.
- ② 화면 파일(2026-12-04): 관리자 화면 · 모달 22개 파일의 Tailwind `rounded-xl/2xl` · 인라인 라운드 10〜24 → 8, 카드 · 버튼 `shadow-sm/md/lg` 제거(떠 있는 모달 `shadow-2xl` 은 유지), 굵기 400/700. 민트 채우기 위 흰 글씨 → `--mw-on-primary`, 흰 글씨를 얹는 숫자 뱃지 · 결제 완료 뱃지(`b-paid`)는 mint600 → **mint800**(`--mw-green-800`). Tailwind `future.hoverOnlyWhenSupported` 를 켜서 `hover:` 클래스는 hover 가능한 기기에서만(사이트 전체). 카테고리 랜딩 강조색 기본값 = mint700 `#067661`. 예약 엑셀 · 인쇄 표 머리의 옛 teal → mint800. (이때 남겨 둔 출력물 · 편집기 블록은 ④에서 모두 Seed 로 바꿈.) 고객 화면 작은 흔적(로그인 확인 중 배경 · 첫 로딩 스피너)도 SEED 회색으로.
- ③ 견적 편집기(`ReservationDocumentEditor` — 견적 · 일정 편집기와 템플릿 편집기가 같이 씀, 2026-12-04): 글꼴은 `.qe` · `EN` · `JP` 모두 `var(--font-sans)` 하나(예전 Inter · Noto Sans JP · 'Pretendard Variable' 구분 없앰), 입력칸 `fieldStyle` = 흰 바탕 + `--mw-field-line` · 라운드 6, 포커스는 `--border-focus` 테두리만, 라운드 10〜24 → 8, 굵기 400/700, 그라데이션 3곳 → 단색(`C.mint` · `C.mintBg2`), `.qe-h*` 호버는 `@media (hover: hover)` 안. 「고객 화면 보기」 칸의 휴대폰 틀(라운드 22)과 그 안의 견적서(`TripDocument`)는 문서라 그대로. ④ 남은 것 100%(2026-12-04, 오너 「SEED로 100%」): 권한 확인 화면(`AdminGuard` — 관리자 틀 밖이라 `SEED` 토큰) · 사진 삭제 버튼(`--mw-error`) · 통합 검색 행의 JS 호버 제거(키보드 위치는 `.on`, 마우스는 CSS `@media (hover: hover)`) · 템플릿 목록 카드(남색 · 파랑 → 검정 보호막 + Seed 칩) · 매거진 편집기의 슬라이더 · 장소 블록(편집기 안 미리보기 — 고객 글은 `guide-seed/ArticleBody` 가 Seed 부품으로 바꿔 그림; `--mw-*` 색, Material 글자 아이콘 → 인라인 SVG, 이모지 제거) · Quill 도구 막대(`admin-console.css` 에서 선 gray200 · 라운드 8 · 아이콘 gray700 · 켜짐 mint700, 호버는 hover 기기만) · 한국어 일정 PNG(`koItineraryImage` — 캔버스라 hex 를 쓰지만 값은 Seed 단계, 글꼴 Pretendard JP → Pretendard, 굵기 400/700, 라운드 8) · 몽골어 숙소 예약 인쇄본(파랑 → mint50/mint700 칸 · gray 선) · 엑셀/인쇄 표 선(slate → Seed gray) · 가이드 피켓(이름 · 날짜 = Pretendard JP 700 단색 민트 400/300, 그라데이션 · 빛 테두리 · 글자 그림자 없음 — 배경 그림 `guide-picket-template-dark-v2.png` 은 그림 파일이라 그대로) · 관리자 이모지(📅 ✨ 🍽 🏠 📋 ⚠️) 제거, ✕ · ✓ 글자 → SVG/lucide 아이콘 · 견적 편집기의 민트 700 위 흰 체크 → mint800, 머리 반투명 흰색 → surface, 미리보기 칸 그림자 → `--shadow-lg`. **관리자 Seed 이전 끝 — 관리자 파일에 남은 hex 는 캔버스 · 인쇄 · 엑셀 출력물(값은 Seed 단계)과 카테고리 랜딩 기본 강조색(저장 데이터)뿐, 반투명 검정은 사진 위 보호막 · 모달 뒤 막뿐.** 휴대폰 미리보기 틀(라운드 22)과 그 안의 견적서는 문서라 그대로. 새 관리자 코드도 hex · 그라데이션 · 이모지 · 글자 기호 아이콘(✕ ✓ ★) 없이.
- 로컬 확인: `/api/auth/login/google` 로컬 지름길로 테스트 고객 로그인 → 로컬 D1 에서만 `local-customer` 의 role 을 잠시 admin 으로(확인 후 user 로 되돌림).

## 10. 다른 환경에서 작업 이어가는 법

1. 저장소 클론: `git clone https://github.com/arvijixmeat-maker/MILKYWAY-JAPAN.git`
2. 이 파일(CLAUDE.md) 읽고 맥락 파악
3. 최근 git log 확인: `git log --oneline -20`
4. **GSC 데이터 사용자에게 요청** — 작업 우선순위는 데이터 기반으로 결정
5. 작업 → feature 브랜치 → PR → 미리보기 URL 사용자에게 전달 → 사용자가 머지

---

마지막 업데이트: 2026-10-12 (API 권한 점검, FAQ 카테고리 API, 대표 주소 기본값 / 문의 접수, 동행 참가 요청, 최근 본 상품 삭제, 모바일 사진 축소, 예약 선택값 유지 / 계좌 정보 기능 제거)
