/**
 * 「ゴビ砂漠 大自然ツアー」 공통 상세 — 아티팩트 「공통 디자인 (日本語)」 page-20 의 project/common-ja/gobi-* (PC 4장 · 휴대폰 4장).
 * (2026-12-09 이전에는 page-18 의 project/gobi-common-ja — 새 장은 식사 칸에 「FOOD GALLERY」 사진 10장이 더해진 것만 다름)
 * 고비 상품 모두가 같이 쓰는 패널(안내 · 표지 · 특전 / 걱정 · 고급 게르 · 차량 · 식사 · 하이라이트 / 루트 / 특별한 순간)만 있고
 * 일차 보드는 없다 — 일차는 상품 일정 탭의 일차(「일차 장면 관리」에서 만든 고비 장면 · 중앙몽골 시안의 울란바토르 · 테를지 · 공항 장면,
 * 장면 없는 일차)를 「03 루트」 바로 뒤에 그린다(registry 의 daysAfter).
 * (아티팩트의 고비 여행지 장 project/gobi-ja 는 사진 칸이 대부분 비어 있고, 새 지역 장면은 관리자 화면에서 만들기로 해서 가져오지 않음)
 */
export default {
    templateId: 'gobi-signature',
    name: '고비사막 대자연 투어',
    boardDir: 'common-ja',
    pc: [
        { id: 'g01', file: 'gobi-Summer-1', section: '01 안내 · 표지 · 특전' },
        { id: 'g02', file: 'gobi-Summer-1b', section: '02 걱정 · 고급 게르 · 차량 · 식사 · 하이라이트' },
        { id: 'g03', file: 'gobi-Summer-1c', section: '03 루트' },
        { id: 'g04', file: 'gobi-Summer-11', section: '04 특별한 순간' },
    ],
    mobile: [
        { id: 'gm1', file: 'gobi-Mobile-1', covers: ['g01'] },
        { id: 'gm2', file: 'gobi-Mobile-1b', covers: ['g02'] },
        { id: 'gm3', file: 'gobi-Mobile-1c', covers: ['g03'] },
        { id: 'gm4', file: 'gobi-Mobile-6', covers: ['g04'] },
    ],
    itinerarySection: '03 루트',
    // 한국어 자리표시 그림 · 「특별한 순간」의 한국어 교회 행사 포스터.
    // 허르헉 사진(bf6e50d3)의 필기체 「SW」 서명은 우리 회사 서명이라 그대로 씀(2026-12-09 오너 확인)
    excluded: ['bd6b2e9c', '26542470'],
    video: null,
    // 표지 · 안내 머리의 투어 이름 → 상품명, 그 아래 기간 줄(시안에 없음 — 상품 기간이 있을 때만)
    productText: { name: 'ゴビ砂漠<br>大自然ツアー', durationAfterName: true, boards: ['g01', 'g02', 'gm1', 'gm2'] },
};
