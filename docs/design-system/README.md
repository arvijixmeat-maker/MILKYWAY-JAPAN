# Milkyway Japan — 디자인 시스템 (Seed · 민트)

고객 화면(일본어)을 만들거나 고칠 때 따르는 기준입니다. 2026-12-03 오너가 고른 Claude 아티팩트 「Seed Design System」(당근 Seed 를 Milky Way 민트로 바꾼 것)을 코드로 옮긴 것이며, 2026-12-04 까지 모든 고객 화면을 이 시스템으로 옮겼습니다(이전 이력은 CLAUDE.md 9.7).

> 예전 teal `#0f766e` 가이드(Noto Sans JP · `rounded-xl` · `shadow-toss` · 480px 모바일 틀)는 **폐기**되었습니다. 그 값을 다시 쓰지 마세요.

## 1. 어디에 무엇이 있나

| 무엇 | 위치 |
|---|---|
| 토큰(색 · 글꼴 · 라운드 · 모션) | `src/design-system/tokens/*.css` — hex 값은 여기에만 |
| 토큰 진입점 · 오너 결정 덮어쓰기 | `src/design-system/seed.css` (`main.tsx` 에서 한 번 import) |
| 인라인 스타일용 토큰 | `SEED` (`src/design-system/tokens.ts`) — 값은 모두 CSS 변수 |
| 컴포넌트 | `src/design-system/index.ts` 에서 import |
| 상태 스타일(호버 · 눌림 · 포커스 · 비활성) | `src/design-system/components.css` (`sd-` 접두사) |
| 확인 화면 | `/dev/design-system` (`pages/DesignSystemPreview.tsx`, noindex · 링크 없음) |

적용 범위:

- **고객 화면** — 이 문서.
- **관리자 화면** — 2026-12-04 부터 같은 Seed 값. `styles/admin-console.css` 맨 위 `--mw-*` 토큰이 Seed 변수를 가리키고(값을 따로 적지 않음), 부품은 `components/admin/ui/`(CSS 클래스). 라운드 8 · 입력 6 · 굵기 400/700 · 카드 그림자 없음 · 호버는 hover 기기만은 고객 화면과 같음. 다른 점: 글자는 한국어, 아이콘은 lucide-react, 선택된 칩 · 탭 · 확정 표시는 gray900(`--mw-accent`). 진행 기록은 CLAUDE.md 9.8.
- **견적서 · 확정일정표 · 계약서 등 문서** — 각자 스타일(Noto Sans JP 를 스스로 불러옴). 인쇄물이라 그대로 둠.
- **관리자가 만든 저장 데이터의 색**(상품 디자인 블록, 카테고리 랜딩 색, 매거진 본문 삽입 블록) — 저장 값이므로 바꾸지 않음.

## 2. 색

**primary 하나 — 민트 `#36D1A7`.** 나머지는 회색. Seed 의 「carrot」 스케일이 우리 민트입니다.

| 토큰 | 값 | 쓰는 곳 |
|---|---|---|
| `SEED.color.primary` (carrot-400) | `#36D1A7` | 주 버튼 · 선택 표시 · 진행 바 · 민트 배지 |
| `SEED.color.onPrimary` (carrot-950) | `#032B25` | **민트 채우기 위 글씨 · 아이콘** (대비 약 8:1) |
| `SEED.color.mint50` | `#ECFDF7` | 옅은 민트 상자(견적 안내 카드 등) |
| `SEED.color.mint100` / `mint200` | `#D2F9E9` / `#A8F2D7` | 옅은 배지 바탕 · 테두리 |
| `SEED.color.mint600` | `#079475` | 필수 표시 `*` 등 작은 강조 |
| `SEED.color.mint700` | `#067661` | **흰 바탕 위 민트 글씨**(영문 소제목 · 링크 · 숫자) |
| `SEED.color.mint800` | `#075E4E` | 진한 민트 판(그라데이션 대신 쓰는 단색 띠) |
| `SEED.color.gray00`〜`gray900` | `#ffffff`〜`#212124` | 바탕 · 테두리 · 글씨. 본문 gray900, 보조 gray600, 테두리 gray200, 옅은 바탕 gray50 |
| `SEED.color.danger` | red-600 | 오류 · 삭제 · 찜 하트 |
| `SEED.color.warning` (yellow-400) | `#FFB81F` | 「残りわずか」 등 주의 — 시안의 청록 대신 **앰버**(오너 결정) |

규칙:

- **민트 채우기 위에는 흰 글씨 금지** — 항상 `onPrimary`(진한 초록). 흰 글씨는 대비 약 1.9:1.
- 흰 바탕 위 민트 글씨는 `primary` 가 아니라 `mint700` (primary 는 글씨로 쓰기엔 옅음).
- **그라데이션 금지.** 예전 남색→민트 그라데이션 판은 `mint800` 단색, 옅은 머리 띠는 `gray50` 단색. 장식용 빛 번짐 · 원도 넣지 않음.
- 예외: 사진 위 글씨를 위한 **보호 그라데이션**(검정 계열, 아래에서 위로)은 유지.
- 예외: LINE 버튼의 LINE 초록 `#06C755`, Google 로그인 버튼 로고 색 — 다른 회사 브랜드 색.
- 다크 모드는 없음(토큰 파일에 다크 값이 있지만 켜지 않음).

## 3. 글꼴

- **한 글꼴: Pretendard JP** (`SEED.font` = `--seed-font-family`). 사이트 `body` · Tailwind `font-sans` 도 같은 순서.
- **굵기는 400 · 700 두 개만.** 500 · 600 · 800 쓰지 않음.
- **Unbounded**(`MW_FONT_EN`, `desktop-primitives/mwTokens.ts`)는 로고 「Milkyway Japan」과 장식 글자(会社案内의 마퀴 단어 · 큰 번호, 기획전 카드의 art_text)에만. 영문 소제목(`CUSTOM TOUR`, `THIS TRIP` 등)은 Pretendard 700 + `mint700` + `letterSpacing 0.06em`.
- 고객 화면에서 Noto Sans JP 를 지정하지 말 것(문서 화면만 예외).

## 4. 모양

| 무엇 | 값 |
|---|---|
| 카드 · 상자 · 사진 · 히어로 라운드 | **8** |
| 작은 썸네일 | 6 (최대 8) |
| 알약(칩 · 배지 · 아바타) | 999 |
| 카드 테두리 | `1px solid gray200` (또는 gray100) |
| 카드 그림자 | **없음** |
| 그림자를 남기는 곳 | 떠 있는 것만 — 검색 · 요금 팝오버, 사진 위 버튼(찜 등), 시트 · 대화상자 |
| 이모지 | **없음** (헤딩 · 버튼 · 칩 모두). 저장된 값에 이모지가 있으면 화면에서만 뺌 |

## 5. 컴포넌트

`import { BoxButton, SEED, … } from '../../design-system';` — 새 고객 화면은 아래 컴포넌트로 만들고, 같은 역할의 버튼 · 입력창을 직접 그리지 않습니다. 제어/비제어 둘 다 됩니다.

| 컴포넌트 | 쓰는 곳 |
|---|---|
| `BoxButton` | 주 버튼. size xsmall 32 · small 40 · medium 48 · large 56 · xlarge 64, 라운드 8, 700. variant `primary`(민트 + 진한 글씨) · `secondary` · `tertiary`(회색) · `outlined` · `ghost` · `danger`. `loading` 은 스피너 + 클릭 막기, `fullWidth`, `prefix`/`suffix` 아이콘. 기본 `type="button"` |
| `BoxButtonLink` | BoxButton 모양의 `<a>` — PayPal · LINE · 메일 · 내부 링크(onClick 에서 navigate) |
| `TextButton` | 글자 버튼(「すべて見る」 · 로그아웃 · 삭제(`variant="danger"`)) |
| `ChipButton` | 누르면 동작하는 칩(「選び直す」 · 「絞り込み」 + `count`) |
| `ChipToggleButton` | 켜고 끄는 칩(필터 · 탭 모양 칩). 선택 = gray900 채우기 |
| `ChipRadioGroup` | 하나만 고르는 칩 묶음(문의 종류 · 지역 · 성별) |
| `BoxToggleButton` · `Checkbox` · `RadioGroup` · `Switch` | 선택 입력. Checkbox shape `squared`/`circular`/`ghost`. Switch 의 role 은 `SWITCH_ROLE` 상수(아이콘 검사 때문) |
| `RadioMark` | 카드 버튼 자체가 role=radio 일 때 넣는 장식용 원 |
| `TextField` · `MultilineTextField` · `SelectBox` | 입력. `label` · `indicator`(필수 등) · `description` · `errorMessage` · `suffix` · `maxLength` + `showCounter`. `style` 은 바깥 틀에 붙음 |
| `Callout` · `ActionableCallout` · `DismissableCallout` · `InlineAlert` | 안내 · 오류 상자(variant `normal` · `info` · `success` · `danger`) |
| `Spinner` | 로딩(role=status, 기본 라벨 「読み込み中」) |
| `SnackbarProvider` + `useSnackbar` · `Snackbar` | 짧은 알림 |
| `AlertDialog` · `BottomSheet` · `ActionSheet` | 겹쳐 뜨는 창. body 포털 · 화면 고정 · Esc 닫기 · 스크롤 잠금 · `data-mw-overlay`(플로팅 LINE/채널톡 버튼을 숨김) |
| `Tabs` · `Avatar` | 탭 · 프로필 원 |
| `CloseGlyph` · `CheckGlyph` · `ChevronDownGlyph` · `ChevronRightGlyph` | 컴포넌트 안에서 쓰는 작은 SVG |

기본 문구는 일본어입니다(「閉じる」「選択してください」「読み込み中」).

상품 카드는 `src/components/tour-card/TourCard` 하나로 그린다(PC · 휴대폰 가로 줄 = 사진 아래 글, 휴대폰 목록 = `row`). 일수 · 여행 타입 → 상품명 → 숙소 → 6명 참가 시 1인 금액만 넣고, 사진 위에는 하트 말고 아무것도 얹지 않는다(2026-12-22 오너 결정).

## 6. 스타일 쓰는 법

```tsx
import { BoxButton, SEED } from '../../design-system';

<section style={{ borderRadius: 8, border: `1px solid ${SEED.color.gray200}`, background: SEED.color.gray00, color: SEED.color.gray900 }}>
    <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.06em', color: SEED.color.mint700 }}>CUSTOM TOUR</span>
    <BoxButton size="large" fullWidth onClick={go}>お見積もり</BoxButton>
</section>
```

- 고객 화면은 인라인 `style` + `SEED` 가 기본. hex 를 직접 쓰지 말 것.
- Tailwind 를 쓰는 옛 화면에서 Seed 색이 필요하면 `bg-[color:var(--seed-semantic-color-primary)]` 처럼 `color:` 힌트를 붙인 임의 값으로. Tailwind 의 브랜드 색 클래스(`bg-primary` 등)는 **없음**(2026-12-04 삭제).
- **호버는 hover 가능한 기기만**: CSS 의 `@media (hover: hover)` 안에서. JS `onMouseEnter` 로 색을 바꾸지 않음(휴대폰에서 눌린 채 남음).
- 포커스 링 · 눌림 · 비활성 모양은 컴포넌트에 들어 있음 — 컴포넌트를 쓰면 따로 만들 필요 없음.

## 7. 레이아웃

- 화면 파일(`src/pages/*`)은 `useIsDesktop()` 으로 PC · 휴대폰 화면을 나누기만 함(CLAUDE.md 9.6).
- 휴대폰: `mobile/MobileShell`(머리 · 뒤로 가기 바 · 하단 탭 · `bottomBar`), 공용 조각 `mobile/mobileUi.tsx`(`MPills` · `MEmpty` · `MLoading` · `MPhoto` …). 사진은 `MPhoto`(화면 크기에 맞는 축소본).
- PC: `layout-desktop/DesktopLayout`(머리 · 바닥 포함), 본문 폭은 화면마다(대개 1180〜1200).
- 하단 고정 버튼이 있는 휴대폰 화면은 `data-mw-actionbar`.

## 8. 아이콘

1. **고객 화면 새 코드 — 인라인 SVG 선 아이콘**: `common-shell/ShellIcons` 의 `SIcon` + 경로 모음 `SI`(`common-shell/seed.ts`), 휴대폰은 `mobile/mobileUi` 의 `Ico` + `D`(`mobileTheme.ts`). 24 격자, 선 굵기 1.6〜1.8, 색은 `currentColor`.
2. **Material Symbols Outlined** — 옛 화면 · 문서 화면에 남아 있음. 서브셋 폰트라 새 이름을 쓰면 `index.html` 두 곳의 `icon_names` 에 등록해야 함(CLAUDE.md 6.5, `npm run check:icons`). 색은 `text-…` 클래스나 인라인 `color` 가 먹지만, **크기는 24px 고정**이라 바꾸려면 인라인 `fontSize`.
3. **퀵 메뉴 3D 아이콘** — `src/assets/mobile/quick-menu/*.svg`, 홈 퀵 메뉴 칸 전용.
4. 관리자 화면은 lucide-react(굵기 1.5) — 색은 Seed 토큰(`--mw-*`)을 따름.

아이콘 검사는 따옴표 문자열을 아이콘 이름으로 오인합니다 — `'book'` · `'square'` · `'circle'` · `'host'` 처럼 Material 이름과 같은 따옴표 값을 코드에 쓰지 마세요.

## 9. 카피

- **일본어 정중체**(`〜ください` · `ご〜します`). 브랜드 1인칭(`私たち`) 쓰지 않음. 회사는 「Milkyway Japan」.
- **고객 화면에 한국어 글자가 나오면 안 됨**(그림 속 글자 포함).
- 가격 `¥NNN,NNN〜` (`yen()` in `mwTokens.ts`).
- 버튼은 동작을 짧게: 「予約する」「お見積もり」「すべて見る」「メッセージ」.
- 법적 문구(약관 · 개인정보 · 계약서)는 실제 문구 그대로 — 디자인 시안의 문구는 샘플.
- 가짜 캠페인 · 가짜 후기 · 가짜 숫자 금지.

## 10. 사진

실사 사진(몽골 풍경 · 사람) 위주. 일러스트 · 그라데이션 배경으로 대신하지 않음. 사진이 없을 때는 `gray100` 바탕(또는 `mint800` 단색 판).

## 11. 하지 말 것 (요약)

- teal `#0f766e` · 남색 `#0A1F2E` · 옛 민트 `#27AB8F` 등 옛 색 hex
- 민트 위 흰 글씨, 그라데이션 판, 카드 그림자, 라운드 12 이상의 카드
- 굵기 500 · 600 · 800, Noto Sans JP 지정, Unbounded 를 본문 · 소제목에
- 이모지, 한국어 문구, JS 호버
- 버튼 · 입력창을 직접 그리기(컴포넌트 사용)
