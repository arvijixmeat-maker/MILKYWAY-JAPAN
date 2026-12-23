/**
 * 고비사막 여행지 장면 — 아티팩트 project/gobi-ja 「고비 일정표」(여행지마다 PC 한 장 · 휴대폰 한 장, page-19).
 * 중앙몽골 여행지(central.mjs)와 같은 방식: 상품 템플릿이 아니라 「일차 장면」만 만든다(mode: 'scenes').
 * 같은 폴더의 Ulaanbaatar · Terelj · Airport 장은 중앙몽골 시안(dest-ja)과 파일이 똑같아서 넣지 않는다 —
 * 그날은 중앙몽골 장면(central-ulaanbaatar · central-terelj · central-airport)을 고르면 된다.
 * place = 루트 지도의 지점(mapDestinations.ts 의 ko 이름 그대로). 지도에 없는 곳(이흐 가즈링 촐로)은 비움.
 */
export default {
    mode: 'scenes',
    name: '고비사막 여행지',
    boardDir: 'gobi-ja',
    places: [
        { file: 'BagaGazriinChuluu', id: 'gobi-baga-gazriin', name: '바가 가즈링 촐로 · 화강암 바위산 · 일반 게르', place: '바가가즈링촐로' },
        { file: 'IkhGazriinChuluu', id: 'gobi-ikh-gazriin', name: '이흐 가즈링 촐로 · 기암 비경 · 텐트 캠핑' },
        { file: 'TsagaanSuvarga', id: 'gobi-tsagaan-suvarga', name: '차강 소브라가 · 하얀 절벽 트레킹', place: '차강소브라가' },
        { file: 'YolynAm', id: 'gobi-yolyn-am', name: '욜링암 · 독수리 계곡 · 승마 · 허르헉', place: '욜링암' },
        { file: 'KhongorynEls', id: 'gobi-khongoryn-els', name: '홍고린 엘스 · 모래 언덕 · 낙타 · 모래썰매', place: '홍고린엘스' },
        { file: 'Bayanzag', id: 'gobi-bayanzag', name: '바양작 · 붉은 절벽 · 노을', place: '바양작' },
        { file: 'BayanzagTsagaanSuvarga', id: 'gobi-bayanzag-tsagaan', name: '바양작 → 차강 소브라가 (하루에 두 곳)', place: '바양작' },
    ],
    // 시안의 아이콘 칸(휴대폰 54px · PC 92px)은 「岩山トレッキング」 같은 긴 이름이 옆 글씨와 겹친다 — 넓힌다
    pcReplace: [['gap:10px;width:92px', 'gap:10px;width:140px']],
    mobileReplace: [['gap:6px;width:54px', 'gap:6px;width:92px']],
    excluded: [],
    video: null,
};
