import type { TourKind } from '../../../lib/tourKind';

/*
 * 투어 타입 비교(TourTypes.tsx)의 글과 사진 — 강토 시안 「일본어 상품 3종 안내」 탭형(2026-12-28, 비교표를 넣은 판)을 그대로 옮긴 것. 문구는 여기서만 고친다.
 * 사진은 public/img/types/<이름>-400 · 600 · 800.webp (시안에서 보이는 부분만 378:320 으로 잘라 둠).
 */
export interface TourTypeRow {
    label: string;
    value: string;
    /** 다른 타입과 달라지는 점 — 초록 글씨 */
    mark?: boolean;
}
export interface TourTypePanel {
    kind: TourKind;
    /** 탭 아이콘(PC 에만) */
    icon: string;
    photos: { src: string; alt: string; tag?: string }[];
    /** 큰 제목 두 줄: [가는 글씨, 굵은 글씨] */
    title: [string, string];
    text: string;
    rows: TourTypeRow[];
}

export const TYPES_HEAD = { light: 'あなたに合うのは？', bold: '3つのツアータイプ', sub: '初日の過ごし方と、泊まる宿が違います。' };
/** 탭 위의 한눈 비교표 — 칸은 TOUR_TYPES 순서(풀패키지 · 실속형 · 실투어). mark = 달라지는 점(초록) */
export const TYPES_TABLE: { label: string; cells: [string, string, string]; mark: number }[] = [
    { label: '初日', cells: ['ホテルで休憩', 'ホテルで休憩', 'すぐ出発'], mark: 2 },
    { label: '市内ホテル', cells: ['4つ星', '3つ星', 'なし'], mark: 1 },
    { label: '地方の宿', cells: ['高級ゲル※', '一般ゲル', '地域による'], mark: 1 },
];
export const TYPES_SAME = { text: '食事・日本語ガイド・専用車は ', bold: '3タイプすべてに込み' };
export const TYPES_NOTES = [
    '※ 高級ゲルのない地域では、一般ゲルなどその地域の宿にご宿泊いただきます。',
    // 시안에 없던 줄 — 실투어는 오전 8〜10시면 공항에서 만나 바로 출발(강토, 2026-12-28)
    '※ 現地発着ツアーは、朝8時〜10時に着く便なら空港で合流してすぐ出発できます。',
    // 시안에 없던 줄 — 에르데네트 호텔 등급(강토, 2026-12-28)
    '※ エルデネトのホテルは、フルパッケージが3つ星、お得パッケージが2つ星です。',
];
export const TYPES_NOW = '現在ご覧の商品です';
export const typesGo = (label: string) => `このコースの${label}を見る`;

export const TOUR_TYPES: TourTypePanel[] = [
    {
        kind: 'full',
        icon: 'M12 1.800l3.100 6.500 7.100 1-5.200 4.900 1.300 7.100L12 17.900l-6.300 3.400L7 14.200 1.800 9.300l7.100-1z',
        photos: [{ src: 'full-hotel', alt: '4つ星ホテルの客室', tag: '4つ星ホテル' }, { src: 'full-ger', alt: 'トイレ付き高級ゲルの室内', tag: '高級ゲル' }],
        title: ['初日はホテルで休んで、', '翌日出発'],
        text: '空港でのお出迎えからホテル、地方の宿、お見送りまで、すべてお任せいただけるプランです。到着日はゆっくり休み、地方でもシャワー・トイレ付きのゲルに泊まります。',
        rows: [
            { label: '初日', value: '空港でお出迎え後、ホテルで休憩' },
            { label: '市内ホテル', value: '4つ星' },
            { label: '地方の宿', value: '高級ゲル※' },
            { label: 'おすすめ', value: '快適に旅したい方' },
        ],
    },
    {
        kind: 'value',
        icon: 'M10.200 4h3.600v1.600c4 .5 7.200 2.200 8.800 4.300.3.500 0 1-.6 1H2c-.6 0-.9-.5-.6-1 1.600-2.100 4.800-3.800 8.800-4.300zM3 12h7v8H3.700A.7.7 0 0 1 3 19.300zM14 12h7v7.300a.7.7 0 0 1-.7.7H14z',
        photos: [{ src: 'value-ger-horse', alt: '岩山のふもとの一般ゲルと馬', tag: '一般ゲル' }, { src: 'value-ger-inside', alt: 'ベッドと木の格子壁がある一般ゲルの室内', tag: '一般ゲルの室内' }],
        title: ['日程はそのまま、', '宿だけお手頃に'],
        text: '訪れる場所と日程はフルパッケージと同じで、ホテルとゲルのランクを変えて費用を抑えたプランです。一般ゲルのシャワー・トイレは共用です。',
        rows: [
            { label: '初日', value: '空港でお出迎え後、ホテルで休憩' },
            { label: '市内ホテル', value: '3つ星', mark: true },
            { label: '地方の宿', value: '一般ゲル中心', mark: true },
            { label: 'おすすめ', value: '費用を抑えたい方' },
        ],
    },
    {
        kind: 'local',
        icon: 'M12 1.500a8 8 0 0 0-8 8c0 5.700 8 13 8 13s8-7.300 8-13a8 8 0 0 0-8-8zm0 11a3 3 0 1 1 0-6 3 3 0 0 1 0 6z',
        photos: [{ src: 'local-camel', alt: '砂漠でラクダに乗る旅行者たち' }, { src: 'local-ger', alt: 'ウッドデッキのある高級ゲル', tag: '高級ゲル' }],
        title: ['合流したその日に、', 'すぐ出発'],
        // 단어 결합 문자(U+2060)로 「最終日」 이 줄 끝에서 나뉘지 않게(시안의 white-space:nowrap)
        text: '初日にホテルに泊まらず、そのまま観光地へ向かうプランです。空港やご滞在先までお迎えに上がり、最\u2060終\u2060日は空港または市内の宿までお送りします。',
        rows: [
            { label: '初日', value: '空港やご滞在先で合流し、すぐ出発', mark: true },
            { label: '市内ホテル', value: '初日の宿泊なし' },
            { label: '地方の宿', value: '地域により高級または一般ゲル' },
            { label: 'おすすめ', value: 'すぐに旅を始めたい方' },
        ],
    },
];
