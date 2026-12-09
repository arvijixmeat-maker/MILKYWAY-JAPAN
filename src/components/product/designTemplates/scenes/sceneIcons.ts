/**
 * 일차 장면의 활동 아이콘 — 시안(중앙몽골 여행지)에서 쓰는 선 아이콘을 그대로 옮긴 것(24×24, 선 굵기 1.7).
 * 관리자가 「일차 장면 관리」에서 고르고, 고객 화면(CustomSceneCanvas)이 민트 테두리 상자 안에 그린다.
 * id 는 Material Symbols 이름과 겹치지 않게 하이픈을 넣음(아이콘 서브셋 검사 오인 방지). ja = 시안에서 쓰던 라벨(기본 글).
 */
export interface SceneIcon { id: string; label: string; ja: string; svg: string }

export const SCENE_ICONS: SceneIcon[] = [
    { id: 'guide-meet', label: '가이드 합류', ja: 'ガイドと合流', svg: '<circle cx="9" cy="7.5" r="3.2"></circle><path d="M2.8 20c0-3.4 2.8-5.8 6.2-5.8s6.2 2.4 6.2 5.8"></path><path d="M15.8 4.6a3.2 3.2 0 0 1 0 6"></path><path d="M17.6 14.6c2.1.6 3.6 2.6 3.6 5.4"></path>' },
    { id: 'hotel-rest', label: '호텔 휴식', ja: 'ホテルで休憩', svg: '<path d="M2.5 19.5v-7a2 2 0 0 1 2-2h15a2 2 0 0 1 2 2v7"></path><path d="M4.5 10.5V6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v4"></path><path d="M8 10.5V9a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.5M12 10.5V9a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.5"></path><path d="M2.5 16.5h19"></path>' },
    { id: 'horse-ride', label: '말 · 승마', ja: 'タヒ観察', svg: '<path d="M8.5 21c0-3.5 1-5.5 2.8-7.5l-2.6.3-2.4.9c-.9.3-1.8-.3-1.8-1.2 0-.4.1-.7.4-1L9.5 6c1-1.3 2.6-2 4.2-2l1.1-1.7.9 2c2.6 1.1 4.3 3.8 4.3 6.8V21"></path><circle cx="11.6" cy="7.6" r=".9" stroke="none" fill="currentColor"></circle><path d="M15.7 4.8c.7 2.2.3 4.6-1.2 6.4"></path>' },
    { id: 'museum-visit', label: '시설 · 박물관', ja: '施設見学', svg: '<path d="M3 20.5h18M4.5 18h15"></path><path d="M3.5 9.5 12 4l8.5 5.5z"></path><path d="M6 9.5V18M10 9.5V18M14 9.5V18M18 9.5V18"></path>' },
    { id: 'car-drive', label: '드라이브 · 차량', ja: 'ドライブ', svg: '<path d="M3.5 16.5V12l2-5h13l2 5v4.5"></path><path d="M3.5 12h17"></path><circle cx="7.5" cy="16.5" r="1.8"></circle><circle cx="16.5" cy="16.5" r="1.8"></circle>' },
    { id: 'camel-ride', label: '낙타', ja: 'ラクダ乗り', svg: '<path d="M3.5 14.5c0-3.2 1.4-5.5 3.3-5.5 1.6 0 2 2.4 3.3 2.4s1.6-4.4 3.4-4.4c1.6 0 2.3 2.6 2.5 5.5"></path><path d="M16 12.5l1.4-6c.2-.8.8-1.5 1.6-1.5h1.3l1.2 1.6-1.7.5-1.4 6.6c-.3 1.2-1.3 2.3-2.4 2.3H4.5"></path><path d="M6 15.5V21M9 15.5V21M13.5 15.5V21M16.5 15.5V21"></path><path d="M3.5 13.5l-1 2.5"></path>' },
    { id: 'sunset-view', label: '일몰', ja: '夕日鑑賞', svg: '<path d="M12 3.5v3M5.4 8l1.6 1.6M18.6 8 17 9.6M2.5 15.5h2.5M19 15.5h2.5"></path><path d="M7.5 15.5a4.5 4.5 0 0 1 9 0"></path><path d="M2.5 19.5h19"></path>' },
    { id: 'star-sky', label: '별 · 은하수', ja: '星空観賞', svg: '<path d="M19.5 14.6A8 8 0 1 1 9.4 4.5a6.4 6.4 0 0 0 10.1 10.1z"></path><path d="M16.5 3v3.5M14.75 4.75h3.5M20.5 8.5v2.5M19.25 9.75h2.5"></path>' },
    { id: 'folk-costume', label: '전통 의상 · 공연', ja: '民族衣装', svg: '<path d="M9 3.5l3 2.5 3-2.5 4.5 3-1.8 3.5-2.2-1.2v11.7H8.5V8.8L6.3 10 4.5 6.5z"></path><path d="M12 6v14.5M12 11l3.5-1.5"></path>' },
    { id: 'temple-visit', label: '사원', ja: '寺院見学', svg: '<path d="M2.5 9.5 12 4l9.5 5.5"></path><path d="M5.5 9.5v3.5h13V9.5"></path><path d="M3.5 13h17"></path><path d="M5.5 13v7.5h13V13"></path><path d="M10.2 20.5v-4h3.6v4"></path><path d="M12 2v2"></path>' },
    { id: 'water-fall', label: '폭포', ja: '滝の見学', svg: '<path d="M3 4.5h18"></path><path d="M5.5 4.5v6M18.5 4.5v6"></path><path d="M9.5 4.5v10M12 4.5v12M14.5 4.5v10"></path><path d="M3.5 19.5c1.5-1.2 3-1.2 4.5 0s3 1.2 4.5 0 3-1.2 4.5 0 2.5 1 3.5.2"></path>' },
    { id: 'hot-spring', label: '온천', ja: '天然温泉', svg: '<path d="M7.5 3.5c-1 1.1-1 2.2 0 3.3s1 2.2 0 3.3M12 3.5c-1 1.1-1 2.2 0 3.3s1 2.2 0 3.3M16.5 3.5c-1 1.1-1 2.2 0 3.3s1 2.2 0 3.3"></path><path d="M3 13.5h18v1.5a5.5 5.5 0 0 1-5.5 5.5h-7A5.5 5.5 0 0 1 3 15z"></path>' },
    { id: 'shop-buy', label: '장보기', ja: '買い出し', svg: '<path d="M2.5 4h2.6l2.3 10.5h10.8L20.6 7.5H6"></path><circle cx="9.5" cy="19" r="1.5"></circle><circle cx="17" cy="19" r="1.5"></circle>' },
    { id: 'kayak-boat', label: '카약 · 보트', ja: 'カヤック', svg: '<path d="M2.5 16c4.5 2.6 14.5 2.6 19 0-4.5-2.6-14.5-2.6-19 0z"></path><path d="M17.5 4.5 6.5 20"></path><path d="M16.6 3.4l2.6 1.8-1.2 1.7-2.6-1.8zM5.4 18.6l2.6 1.8-1.2 1.7-2.6-1.8z"></path>' },
    { id: 'statue-view', label: '동상 · 기념물', ja: 'チンギスハーン像', svg: '<path d="M4 21.5h16M5.5 21.5v-2h13v2"></path><path d="M6.5 13h8.3l2.3-3.2 1.7.3.5 1.2-1.5.5-1.4 2.8v4.9M6.5 13c-.6 0-1 .5-1 1v1.5M6.5 13v6.5M9.5 16v3.5M14 16v3.5M6.5 16h9.4"></path><path d="M10.8 13V9M10.8 10.2l2.6.8"></path><circle cx="10.8" cy="7" r="1.4"></circle>' },
    { id: 'turtle-rock', label: '바위 · 기암', ja: '亀岩', svg: '<path d="M3 16.5c0-4.4 3.3-7.5 7.5-7.5s7.5 3.1 7.5 7.5z"></path><path d="M18 14.5h1.3a2.2 2.2 0 1 0 0-4.4c-1 0-1.8.6-2.1 1.5"></path><path d="M6 16.5 5.2 19.5M15 16.5l.8 3"></path><path d="M7.5 16.5c0-2.6 1.3-4.5 3-4.5s3 1.9 3 4.5"></path><path d="M3 16.5 1.8 17.5"></path>' },
    { id: 'camp-fire', label: '캠프파이어', ja: 'キャンプファイヤー', svg: '<path d="M5 21.5 19 17.5M19 21.5 5 17.5"></path><path d="M12 15.5c-2.4 0-4-1.6-4-3.8 0-2.6 2.2-3.9 2.8-7.2 1.8 1.1 5.2 3.8 5.2 7.2 0 2.2-1.6 3.8-4 3.8z"></path><path d="M12 15.5c-1 0-1.6-.7-1.6-1.6 0-1.1.9-1.7 1.4-2.9.8.6 1.8 1.6 1.8 2.9 0 .9-.6 1.6-1.6 1.6z"></path>' },
    { id: 'archery-bow', label: '활쏘기', ja: '弓矢体験', svg: '<path d="M7 3c6 3.5 6 14.5 0 18"></path><path d="M7 3v18"></path><path d="M3.5 12H20"></path><path d="M17 9l3 3-3 3"></path><path d="M3.5 12l-1.5-1.5M3.5 12L2 13.5"></path>' },
    { id: 'airport-transfer', label: '공항 · 비행기', ja: '空港送迎', svg: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"></path>' },
];

const byId = new Map(SCENE_ICONS.map((i) => [i.id, i]));
export const sceneIcon = (id: string | undefined) => (id ? byId.get(id) : undefined);
