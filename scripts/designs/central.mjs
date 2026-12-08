/**
 * 중앙몽골 여행지 장면 — 아티팩트 project/dest-ja (여행지마다 PC 한 장 · 휴대폰 한 장, page-15).
 * 상품 템플릿이 아니라 「일차 장면」만 만든다(mode: 'scenes'). 장면을 그리는 템플릿(은하수 3박4일 등)의
 * 일정 탭에서 일차마다 골라 쓰고, 일차 번호(N日目) · 이동 시간 · 식사 · 숙소 · 일정 줄은 그 일차의 값으로 채운다.
 * place = 루트 지도의 지점(mapDestinations.ts 의 ko 이름 그대로). 지도에 없는 곳(공항 · 노마딕 쇼)은 비움.
 */
export default {
    mode: 'scenes',
    name: '중앙몽골 여행지',
    boardDir: 'dest-ja',
    places: [
        { file: 'Ulaanbaatar', id: 'central-ulaanbaatar', name: '울란바토르 도착 · 시내 · 4성 호텔', place: '울란바토르' },
        { file: 'Hustai', id: 'central-hustai', name: '후스타이 국립공원 · 야생마 타히', place: '후스타이' },
        { file: 'MiniDesert', id: 'central-elsen', name: '엘승타사르하이 미니사막 · 낙타 · 모래썰매', place: '엘승타사르해' },
        { file: 'Kharkhorin', id: 'central-kharkhorin', name: '하라호린 · 에르덴조 사원 · 델 체험', place: '카라코룸' },
        { file: 'OrkhonFalls', id: 'central-orkhon', name: '어르헝 폭포 · 계곡 승마', place: '어르헝폭포' },
        { file: 'Tsenkher', id: 'central-tsenkher', name: '쳉헤르 온천', place: '쳉헤르 온천' },
        { file: 'UgiiLake', id: 'central-ugii', name: '어기 호수 · 카약', place: '어기호수' },
        { file: 'Terelj', id: 'central-terelj', name: '테를지 · 칭기스칸 기마상 · 거북바위 · 승마', place: '테를지 국립공원' },
        { file: 'NomadicShow', id: 'central-nomadic-show', name: '노마딕 쇼 · 유목민 체험 공연' },
        { file: 'Airport', id: 'central-airport', name: '귀국일 · 공항으로' },
    ],
    excluded: [],
    video: null,
};
