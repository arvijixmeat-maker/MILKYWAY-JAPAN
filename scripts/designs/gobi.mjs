/**
 * 「ゴビ砂漠 大自然ツアー」 공통 상세 — 아티팩트 project/gobi-common-ja (PC 4장 · 휴대폰 4장, page-18).
 * 고비 상품 모두가 같이 쓰는 패널(안내 · 표지 · 특전 / 걱정 · 고급 게르 · 차량 · 식사 · 하이라이트 / 루트 / 특별한 순간)만 있고
 * 일차 보드는 없다 — 일차는 상품 일정 탭의 일차(「일차 장면 관리」에서 만든 고비 장면 · 중앙몽골 시안의 울란바토르 · 테를지 · 공항 장면,
 * 장면 없는 일차)를 「03 루트」 바로 뒤에 그린다(registry 의 daysAfter).
 * (아티팩트의 고비 여행지 장 project/gobi-ja 는 사진 칸이 대부분 비어 있고, 새 지역 장면은 관리자 화면에서 만들기로 해서 가져오지 않음)
 */
export default {
    templateId: 'gobi-signature',
    name: '고비사막 대자연 투어',
    boardDir: 'gobi-common-ja',
    pc: [
        { id: 'g01', file: 'Summer-1', section: '01 안내 · 표지 · 특전' },
        { id: 'g02', file: 'Summer-1b', section: '02 걱정 · 고급 게르 · 차량 · 식사 · 하이라이트' },
        { id: 'g03', file: 'Summer-1c', section: '03 루트' },
        { id: 'g04', file: 'Summer-11', section: '04 특별한 순간' },
    ],
    mobile: [
        { id: 'gm1', file: 'Mobile-1', covers: ['g01'] },
        { id: 'gm2', file: 'Mobile-1b', covers: ['g02'] },
        { id: 'gm3', file: 'Mobile-1c', covers: ['g03'] },
        { id: 'gm4', file: 'Mobile-6', covers: ['g04'] },
    ],
    itinerarySection: '03 루트',
    // 은하수 시안에서 뺀 것과 같은 사진(한국어 자리표시 그림 · 한국어 블로그 워터마크) +
    // 「특별한 순간」의 한국어 교회 행사 포스터
    excluded: ['bd6b2e9c', 'bf6e50d3', '26542470'],
    video: null,
};
