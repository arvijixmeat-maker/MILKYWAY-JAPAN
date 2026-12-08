/** 「冬の中央モンゴル 4泊5日」 — 아티팩트 project/winter-ja (PC 12장 · 휴대폰 8장) */
export default {
    templateId: 'winter-central',
    name: '겨울 중앙몽골 4박5일',
    boardDir: 'winter-ja',
    // 보드 id 는 CSS 범위 · 움직임 이름에 쓰이므로 시안끼리 겹치지 않게(앞 글자로 구분)
    pc: [
        { id: 'w01', file: 'Winter-1', section: '01 표지 · 특전' },
        { id: 'w02', file: 'Winter-1b', section: '02 걱정 · 고급 게르 · 전용 차량 · 식사' },
        { id: 'w03', file: 'Winter-1c', section: '03 루트 · 일정표' },
        { id: 'w04', file: 'Winter-2', section: '04 노천온천 · 어기호수' },
        { id: 'w05', file: 'Winter-3', section: '05 테를지 체험' },
        { id: 'w06', file: 'Winter-4', section: '06 밤하늘 · 숙소 · 쇼핑' },
        { id: 'w07', file: 'Winter-6', section: '07 준비물 · 주의사항 · 난이도' },
        { id: 'w08', file: 'Winter-7', section: '08 1일차', days: true },
        { id: 'w09', file: 'Winter-8', section: '09 2일차', days: true },
        { id: 'w10', file: 'Winter-9', section: '10 3일차', days: true },
        { id: 'w11', file: 'Winter-10', section: '11 4・5일차', days: true },
        { id: 'w12', file: 'Winter-11', section: '12 특별한 순간' },
    ],
    // covers = 이 휴대폰 보드가 담은 PC 보드 id
    mobile: [
        { id: 'wm1', file: 'Mobile-1', covers: ['w01'] },
        { id: 'wm2', file: 'Mobile-1b', covers: ['w02'] },
        { id: 'wm3', file: 'Mobile-1c', covers: ['w03'] },
        { id: 'wm4', file: 'Mobile-2', covers: ['w04', 'w05', 'w06'] },
        { id: 'wm5', file: 'Mobile-3', covers: ['w07'] },
        { id: 'wm6', file: 'Mobile-4', covers: ['w08', 'w09'], days: true },
        { id: 'wm7', file: 'Mobile-5', covers: ['w10', 'w11'], days: true },
        { id: 'wm8', file: 'Mobile-6', covers: ['w12'] },
    ],
    /** 「日程」 탭이 가는 섹션(일차별 일정 시작) */
    itinerarySection: '08 1일차',
    /** 쓰지 않는 사진(앞 8자리) — 다른 회사 광고 · 한국어 포스터 · 워터마크 */
    excluded: ['0eaf60cc', '26542470', 'd9ee26fc', '2e7f6223'],
    video: { id: '785135ab', file: 'winter-video.mp4' },
};
