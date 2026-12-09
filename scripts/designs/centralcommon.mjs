/**
 * 「中央モンゴル」 공통 상세 — 아티팩트 「공통 디자인 (日本語)」 page-20 의 project/common-ja/central-* (PC 4장 · 휴대폰 4장).
 * 고비 공통(gobi.mjs)과 같은 모양: 안내 · 표지 · 특전 / 걱정 · 고급 게르 · 차량 · 식사 · 하이라이트 · 은하수 / 루트 / 특별한 순간.
 * 일차 보드가 없어 상품 일정 탭의 일차(중앙몽골 여행지 장면 · 직접 만든 장면 · 장면 없는 일차)를 「03 루트」 바로 뒤에 그린다
 * (registry 의 itineraryAfter + dayByDay). 이름 central 은 중앙몽골 여행지 장면 묶음(central.mjs)이 쓰고 있어 centralcommon.
 * 시안 고정 글에 「4泊5日」 「3・4日目」 「2日目のツェンヘル温泉」 이 있어 그 일정에 맞는 글임(시안을 고치면 다시 돌릴 것).
 */
export default {
    templateId: 'central-signature',
    name: '중앙몽골 공통 상세',
    boardDir: 'common-ja',
    pc: [
        { id: 'c01', file: 'central-Summer-1', section: '01 안내 · 표지 · 특전' },
        { id: 'c02', file: 'central-Summer-1b', section: '02 걱정 · 고급 게르 · 차량 · 식사 · 하이라이트' },
        { id: 'c03', file: 'central-Summer-1c', section: '03 루트' },
        { id: 'c04', file: 'central-Summer-11', section: '04 특별한 순간' },
    ],
    mobile: [
        { id: 'cm1', file: 'central-Mobile-1', covers: ['c01'] },
        { id: 'cm2', file: 'central-Mobile-1b', covers: ['c02'] },
        { id: 'cm3', file: 'central-Mobile-1c', covers: ['c03'] },
        { id: 'cm4', file: 'central-Mobile-6', covers: ['c04'] },
    ],
    itinerarySection: '03 루트',
    // 한국어 자리표시 그림 · 한국어 블로그 워터마크가 있는 훠궈 사진(은하수 시안에서도 뺌) ·
    // 하이라이트 「ツェンヘル天然温泉」 칸의 빈 자리표시 그림(시안에 사진이 아직 없음).
    // 허르헉 사진(bf6e50d3)의 필기체 「SW」 서명은 우리 회사 서명이라 그대로 씀(2026-12-09 오너 확인)
    excluded: ['bd6b2e9c', 'fb98bd55', 'e07b46cb'],
    video: null,
    // 표지 · 안내 머리의 투어 이름 · 「4泊5日」 → 상품명 · 기간(기간이 비면 그 줄을 숨김)
    productText: { name: '銀河砂漠＆温泉<br>満喫ツアー', duration: '4泊5日', boards: ['c01', 'c02', 'cm1', 'cm2'] },
};
