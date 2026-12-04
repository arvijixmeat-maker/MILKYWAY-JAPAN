---
name: milkyway-japan-design
description: Milkyway Japan(モンゴリア銀河系, mongolryokou.com) 고객 화면을 만들거나 고칠 때의 디자인 기준 — Seed 디자인 시스템(민트 #36D1A7), 컴포넌트, 색 · 글꼴 · 모양 · 카피 규칙.
user-invocable: true
---

같은 폴더의 `README.md` 를 읽고, 코드는 `src/design-system/` 의 컴포넌트와 `SEED` 토큰으로 만드세요. 확인 화면은 `/dev/design-system`.

꼭 지킬 것:
- **primary 하나: 민트 `#36D1A7`.** 민트 채우기 위 글씨 · 아이콘은 진한 초록 `#032B25`(`SEED.color.onPrimary`) — 흰 글씨 금지. 흰 바탕 위 민트 글씨는 `mint700`. 나머지는 회색.
- **그라데이션 · 카드 그림자 없음.** 라운드 8(작은 썸네일 6, 알약 999). 사진 위 보호 그라데이션(검정 계열)과 떠 있는 팝오버 그림자만 예외.
- **글꼴 Pretendard JP 하나, 굵기 400 · 700.** Unbounded 는 로고 · 장식 글자만.
- **버튼 · 입력 · 칩 · 안내 상자 · 시트는 디자인 시스템 컴포넌트**(BoxButton · TextField · ChipToggleButton · Callout · BottomSheet …). hex 대신 `SEED.color.*`.
- **호버는 `@media (hover: hover)` 안에서만**, JS 호버 금지.
- **카피는 일본어 정중체**, 브랜드 1인칭(私たち) 없음, 이모지 없음, **한국어 글자 노출 금지**, 가격 `¥NNN,NNN〜`.
- 관리자 화면도 같은 Seed 값(`admin-console.css` 의 `--mw-*` 가 Seed 변수를 가리킴, 글자는 한국어 · 아이콘 lucide). 문서 화면(견적서 · 계약서)만 각자 시스템 — 이 규칙을 덮어쓰지 않음.
- 옛 teal `#0f766e` 가이드는 폐기됨.
