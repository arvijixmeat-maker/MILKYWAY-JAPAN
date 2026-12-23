/** 「銀河の大自然満喫ツアー 3泊4日」 — 아티팩트 project/milky3-ja (PC 7장 · 휴대폰 7장) */
export default {
    templateId: 'milky-summer-4d',
    name: '은하수 대자연 만끽 3박4일',
    boardDir: 'milky3-ja',
    pc: [
        { id: 'k01', file: 'Summer-1', section: '01 안내 · 표지 · 특전' },
        { id: 'k02', file: 'Summer-1b', section: '02 걱정 · 고급 게르 · 차량 · 식사 · 하이라이트' },
        { id: 'k03', file: 'Summer-1c', section: '03 루트' },
        { id: 'k04', file: 'Summer-7', section: '04 공항 · 일정', days: true },
        { id: 'k05', file: 'Summer-8', section: '05 2일차', days: true },
        { id: 'k06', file: 'Summer-10', section: '06 3・4일차', days: true },
        { id: 'k07', file: 'Summer-11', section: '07 특별한 순간' },
    ],
    mobile: [
        { id: 'km1', file: 'Mobile-1', covers: ['k01'] },
        { id: 'km2', file: 'Mobile-1b', covers: ['k02'] },
        { id: 'km3', file: 'Mobile-1c', covers: ['k03'] },
        { id: 'km4', file: 'Mobile-4', covers: ['k04'], days: true },
        { id: 'km5', file: 'Mobile-5', covers: ['k05'], days: true },
        { id: 'km6', file: 'Mobile-5b', covers: ['k06'], days: true },
        { id: 'km7', file: 'Mobile-6', covers: ['k07'] },
    ],
    itinerarySection: '04 공항 · 일정',
    // 일차 장면 — 상품 일정 탭에서 일차마다 고른다(시안의 N일차 → 장면 id · 관리자에게 보이는 이름)
    scenes: {
        1: { id: 'milky3-ub-arrival', name: '울란바토르 도착 · 시내 · 4성 호텔', place: '울란바토르' },
        2: { id: 'milky3-elsen', name: '엘승타사르하이 미니고비 · 낙타 · 모래썰매 · 별', place: '엘승타사르해' },
        3: { id: 'milky3-terelj', name: '테렐지 · 칭기스칸 기마상 · 거북바위 · 승마', place: '테를지 국립공원' },
        4: { id: 'milky3-departure', name: '귀국일 · 게르에서 공항으로' },
    },
    // 한국어 자리표시 그림(SVG) 2장 · 한국어 블로그 워터마크(훠궈) · 사진가 서명 워터마크(허르헉) ·
    // 공항 피켓 그림(실제 고객처럼 보이는 이름 · 여행 날짜가 적혀 있음)
    // 방은 일행끼리만 쓴다(2026-12-23 오너) — 시안의 「同性同士でのご利用」를 고쳐 쓴다
    stayDescReplace: [['4名1室（同性同士でのご利用）', 'ご一行だけで4名1室利用']],
    excluded: ['643a0f12', 'bd6b2e9c', 'fb98bd55', 'bf6e50d3', 'e80e6e8d'],
    video: null,
};
