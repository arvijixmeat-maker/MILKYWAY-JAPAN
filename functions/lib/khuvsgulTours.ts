/**
 * 홉스굴(フブスグル湖) 투어 5개의 처음 등록값 — 은하수(mongolia-milkyway.com) 홉스굴 상품 일정을 일본어로 옮긴 것.
 * 일차 · 동선 · 식사 · 숙소 · 포함/불포함은 원래 상품 그대로. 일차 화면은 홉스굴 여행지 장면(scripts/designs/hovsdest.mjs)을 쓴다.
 * 금액은 아직 정하지 않음(price 0 · 인원별 요금 없음) — 고객 화면에는 「料金はお問い合わせください」로 보인다.
 * /api/migrate-db 가 한 번만 넣고(settings 의 khuvsgul_tours_seeded), 그 뒤 수정은 관리자 상품 화면에서 한다.
 */

interface Stay { name: string; title: string; desc: string; amenities?: string[]; image?: string }
interface Day {
    title: string;
    scene: string;
    move?: string;
    meals: [string, string, string];
    stay?: Stay;
    lines: string[];
}
interface Tour {
    id: string;
    name: string;
    description: string;
    duration: string;
    packageType: 'full' | 'value';
    tags: string[];
    images: string[];
    days: Day[];
}

const LAKE = '/img/khuvsgul';
const CENTRAL = '/api/images/designs/central';
const POWER = ['シャワー', '充電可能'];

/* ── 숙소 ── */
const hotel = (city: string, stars: 3 | 4): Stay => ({
    name: `${stars}つ星ホテル`,
    title: `${city} ${stars}つ星ホテル`,
    desc: `${city}市内の${stars}つ星ホテルで、ゆっくりお休みください。`,
    amenities: POWER,
    image: city === 'ウランバートル' && stars === 4 ? `${CENTRAL}/08e5f2c2-b0e1b691.webp` : undefined,
});
const PREMIUM_GER = 'ゲル内にシャワーと洋式トイレを備えた高級ゲルです。';
const STANDARD_GER = '旅行者向けキャンプの一般的なゲルです。シャワーとトイレは、キャンプの共用施設をご利用いただきます。';
const premiumGer = (place: string): Stay => ({ name: '高級ゲル', title: `${place} 高級ゲル`, desc: PREMIUM_GER, amenities: POWER, image: `${CENTRAL}/b0a95fa2-8a57df02.webp` });
const standardGer = (place: string): Stay => ({
    name: '一般ゲル', title: `${place} 一般ゲル`, desc: STANDARD_GER, amenities: ['共用シャワー', '充電可能'],
    image: place === 'フブスグル湖' ? `${LAKE}/lakeside-ger-camp.webp` : `${CENTRAL}/ec8ba954-4f9efe68.webp`,
});
/** 겨울 상품의 숙소는 원래 상품에 「겨울 운영 확인」이라고 적혀 있다 */
const WINTER_CHECK = '冬季の営業状況を確認のうえ、ご案内します。';

/* ── A. 대자연 5박 6일 ── */
const natureDays = (stars: 3 | 4, ger: (place: string) => Stay): Day[] => [
    {
        title: 'エルデネト', scene: 'hovs-erdenet-move', move: '移動 約6時間', meals: ['-', '付き', '付き'], stay: hotel('エルデネト', stars),
        lines: ['チンギスハーン国際空港でガイドと合流', 'ウランバートル市内観光', 'SIMカードの購入・両替・買い出し', '昼食', 'エルデネトへ移動', '夕食', 'ホテルにチェックイン'],
    },
    {
        title: 'フブスグル湖', scene: 'hovs-khuvsgul-tsaatan', move: '移動 約6時間', meals: ['ホテル食', '付き', '付き'], stay: ger('フブスグル湖'),
        lines: ['ホテルで朝食', 'フブスグル湖へ移動', '昼食', 'トナカイ遊牧民ツァータンの暮らし体験', 'ゲルキャンプにチェックイン', '夕食後、自由時間', '天の川観賞'],
    },
    {
        title: 'フブスグル湖', scene: 'hovs-khuvsgul-boat-riding', meals: ['キャンプ食', '付き', '付き'], stay: ger('フブスグル湖'),
        lines: ['キャンプで朝食', 'モーターボートで湖上へ', '昼食', '自由時間', '乗馬体験', '夕食後、自由時間'],
    },
    {
        title: 'エルデネト', scene: 'hovs-erdenet-return', move: '移動 約6時間', meals: ['キャンプ食', '付き', '付き'], stay: hotel('エルデネト', stars),
        lines: ['キャンプで朝食', 'エルデネトへ移動', '昼食', 'ホテルにチェックイン', '夕食'],
    },
    {
        title: 'テレルジ国立公園', scene: 'hovs-terelj-last', move: '移動 約7時間', meals: ['ホテル食', '付き', 'ホルホグ'], stay: ger('テレルジ'),
        lines: ['ホテルで朝食', 'テレルジ国立公園へ移動', '昼食', 'チンギス・ハーン騎馬像', '亀岩', 'ゲルキャンプにチェックイン', '夕食（ホルホグ）', '天の川観賞'],
    },
    {
        title: '空港', scene: 'hovs-airport', move: '移動 約1時間', meals: ['キャンプ食', '-', '-'],
        lines: ['キャンプで朝食', 'チンギスハーン国際空港へ移動', '空港でお見送り'],
    },
];

/* ── B. 테를지 6박 7일 ── 원래 상품의 2 · 6 · 7일차 아침 종류는 전날 숙소와 맞지 않아 「付き」로만 둔다 */
const tereljDays = (first: Stay, lastHotel: Stay): Day[] => {
    const lake = standardGer('フブスグル湖');
    const erdenet = hotel('エルデネト', 3);
    return [
        {
            title: 'テレルジ国立公園', scene: 'hovs-terelj-first', move: '移動 約1〜2時間', meals: ['-', '現地食', 'ホルホグ'], stay: first,
            lines: ['ガイドと合流し、テレルジへ移動', 'SIMカードの購入・両替・買い出し', 'チンギス・ハーン騎馬像', 'アリヤバル寺院', '亀岩', 'テレルジ川沿いで乗馬体験', 'ゲルキャンプにチェックイン', '夕食（ホルホグ）', '天の川観賞'],
        },
        {
            title: 'エルデネト', scene: 'hovs-erdenet', move: '移動 約5〜6時間', meals: ['付き', '現地食', '韓国料理'], stay: erdenet,
            lines: ['朝食後、エルデネトへ移動', '移動の途中で昼食', 'エルデネトの街を散策', 'ホテルにチェックイン', '夕食（韓国料理）'],
        },
        {
            title: 'フブスグル湖', scene: 'hovs-khuvsgul-arrival', move: '移動 約4〜5時間', meals: ['ホテル食', '現地食', 'キャンプ食'], stay: lake,
            lines: ['朝食後、フブスグル湖へ移動', '移動の途中で昼食', 'モーターボート', '乗馬体験', 'トナカイ遊牧民ツァータンの暮らし体験', 'ゲルキャンプにチェックイン', '夕食後、自由時間'],
        },
        {
            title: 'フブスグル湖', scene: 'hovs-khuvsgul-stay', move: '移動 約1〜2時間', meals: ['キャンプ食', '現地食', 'キャンプ食'], stay: lake,
            lines: ['午前は自由時間', 'モーターボート', '乗馬体験', 'トナカイ遊牧民ツァータンの暮らし体験', 'ゲルキャンプにチェックイン', '夕食後、自由時間'],
        },
        {
            title: 'エルデネト', scene: 'hovs-erdenet', move: '移動 約5〜6時間', meals: ['キャンプ食', '現地食', '現地食'], stay: erdenet,
            lines: ['朝食後、エルデネトへ移動', '移動の途中で昼食', 'エルデネトの街を散策', 'ホテルにチェックイン', '夕食'],
        },
        {
            title: 'ウランバートル', scene: 'hovs-ulaanbaatar-last', move: '移動 約4〜5時間', meals: ['付き', '現地食', 'しゃぶしゃぶ'], stay: lastHotel,
            lines: ['朝食後、ウランバートルへ移動', '移動の途中で昼食', 'スフバートル広場', 'ノミンデパート（旧国営デパート）でお買い物', '夕食（しゃぶしゃぶ）', 'ホテルにチェックイン'],
        },
        {
            title: '空港', scene: 'hovs-airport', move: '移動 約1〜2時間', meals: ['付き', '-', '-'],
            lines: ['朝食', 'チンギスハーン国際空港へ移動', '空港でお見送り'],
        },
    ];
};

/* ── C. 겨울왕국 5박 6일(2027-02-21 출발) ── 이동 시간은 원래 상품에 없음 */
const winterDays: Day[] = [
    {
        title: 'ウランバートル', scene: 'hovs-winter-ulaanbaatar', meals: ['-', '現地食', '現地食'], stay: hotel('ウランバートル', 4),
        lines: ['ウランバートル市内でガイドと合流', 'スフバートル広場', 'ザイサン・トルゴイ（戦勝記念塔）', 'ホテルにチェックイン'],
    },
    {
        title: 'オギー湖', scene: 'hovs-winter-ugii', meals: ['ホテル食', '現地食', 'キャンプ食'], stay: { ...premiumGer('オギー湖'), desc: WINTER_CHECK, amenities: [] },
        lines: ['ホテルで朝食後、出発', '移動の途中で昼食', 'オギー湖を散策・休憩', 'キャンプにチェックイン', '夕食'],
    },
    {
        title: 'ムルン', scene: 'hovs-winter-murun', meals: ['キャンプ食', '現地食', '宿の食事'], stay: { name: '旅行者向けの宿', title: 'ムルン 旅行者向けの宿', desc: WINTER_CHECK },
        lines: ['キャンプで朝食後、出発', '移動の途中で昼食', '宿にチェックイン', '夕食'],
    },
    {
        title: 'フブスグル湖', scene: 'hovs-winter-khuvsgul', meals: ['宿の食事', '現地食', 'キャンプ食'], stay: { name: '高級キャンプ', title: 'フブスグル湖 高級キャンプ', desc: WINTER_CHECK },
        lines: ['宿で朝食後、フブスグル湖へ移動', '昼食', '湖の見学・自由時間', 'キャンプにチェックイン', '夕食'],
    },
    {
        title: 'エルデネト', scene: 'hovs-winter-erdenet', meals: ['キャンプ食', '現地食', '現地食'], stay: hotel('エルデネト', 4),
        lines: ['キャンプで朝食後、出発', '移動の途中で昼食', 'ホテルにチェックイン', '夕食'],
    },
    {
        title: 'ウランバートル', scene: 'hovs-winter-return', meals: ['ホテル食', '現地食', '-'],
        lines: ['ホテルで朝食後、出発', '昼食', 'ウランバートル市内に到着・解散'],
    },
];

const NATURE = '北の湖フブスグルで2泊。森と山に囲まれた青い湖で、モーターボートや乗馬、トナカイ遊牧民ツァータンの暮らしにふれる5泊6日です。\n旅のしめくくりは、テレルジ国立公園のゲルで。名物料理ホルホグを味わい、天の川を見上げる夜をお過ごしください。';
const TERELJ = '草原のテレルジ国立公園から、北の湖フブスグルへ。乗馬やモーターボート、トナカイ遊牧民ツァータンの暮らしにふれる6泊7日です。\n途中の街エルデネトで体を休めながら進み、最後の夜はウランバートルで街歩きとおみやげ探し。はじめてのモンゴルにもおすすめの、ゆったりとした日程です。';
const NATURE_IMAGES = [`${LAKE}/lake-overlook.webp`, `${LAKE}/motorboat.webp`, `${LAKE}/reindeer-tent.webp`, `${LAKE}/lakeside-riding.webp`, `${LAKE}/milky-way-ger.webp`, `${CENTRAL}/b066c6a1-986be599.webp`];
const TERELJ_IMAGES = [`${LAKE}/lake-forest-shore.webp`, `${LAKE}/clear-water-gers.webp`, `${CENTRAL}/95d3d12e-cc95c139.webp`, `${LAKE}/tsaatan-herders.webp`, `${LAKE}/boats-flags.webp`, `${CENTRAL}/41c78b09-58024137.webp`];

/** 같은 일정의 두 상품이 목록에서 같은 사진으로 보이지 않게 — n 번째 사진을 맨 앞으로 */
const startAt = (list: string[], n: number) => [list[n], ...list.filter((_, i) => i !== n)];

const TOURS: Tour[] = [
    {
        id: 'prod-khuvsgul-nature-full', name: 'フブスグル湖と大自然をめぐる旅（フルパッケージ）', duration: '5泊6日', packageType: 'full',
        description: `${NATURE}\n街では4つ星ホテル、草原と湖畔では高級ゲルに泊まるプランです。`,
        tags: ['フブスグル湖', 'トナカイ', '天の川'], images: NATURE_IMAGES, days: natureDays(4, premiumGer),
    },
    {
        id: 'prod-khuvsgul-nature-value', name: 'フブスグル湖と大自然をめぐる旅（コスパ重視）', duration: '5泊6日', packageType: 'value',
        description: `${NATURE}\n街では3つ星ホテル、草原と湖畔では一般ゲルに泊まる、費用をおさえたプランです。`,
        tags: ['フブスグル湖', 'トナカイ', '天の川'], images: startAt(NATURE_IMAGES, 1), days: natureDays(3, standardGer),
    },
    {
        id: 'prod-khuvsgul-terelj-full', name: 'フブスグル湖とテレルジをめぐる旅（フルパッケージ）', duration: '6泊7日', packageType: 'full',
        description: `${TERELJ}\nテレルジでは高級ゲル、ウランバートルでは4つ星ホテルに泊まるプランです。`,
        tags: ['フブスグル湖', 'テレルジ', '乗馬'], images: TERELJ_IMAGES, days: tereljDays(premiumGer('テレルジ'), hotel('ウランバートル', 4)),
    },
    {
        id: 'prod-khuvsgul-terelj-value', name: 'フブスグル湖とテレルジをめぐる旅（コスパ重視）', duration: '6泊7日', packageType: 'value',
        description: `${TERELJ}\n草原と湖畔では一般ゲル、街では3つ星ホテルに泊まる、費用をおさえたプランです。`,
        tags: ['フブスグル湖', 'テレルジ', '乗馬'], images: startAt(TERELJ_IMAGES, 1), days: tereljDays(standardGer('テレルジ'), hotel('ウランバートル', 3)),
    },
    {
        id: 'prod-khuvsgul-winter', name: '氷のフブスグル湖へ 冬のモンゴル旅', duration: '5泊6日', packageType: 'full',
        description: '真っ白に凍ったフブスグル湖をめざす、冬だけの5泊6日。2027年2月21日出発です。\nオギー湖、ムルンを経て北の湖へ。静まりかえった氷の湖と澄んだ冬の空が、夏とはまったく違うモンゴルを見せてくれます。',
        tags: ['フブスグル湖', '冬のモンゴル'], images: [`${LAKE}/lake-ice-shore.webp`, `${LAKE}/lake-spring-ice.webp`, `${CENTRAL}/4a1d77f7-25b4f43b.webp`], days: winterDays,
    },
];

const INCLUDED = [
    '全日程宿泊', '全日程食事付き', '特別料理 2回', '送迎（お迎え・お見送り）', '全日程専用車両', '全日程日本語ガイド同行', '観光地入場料',
    '1日1本ミネラルウォーター提供', '体験・アクティビティ費用', 'ご希望に合わせた旅程のご相談', 'モカポットで淹れるコーヒー', 'キャンプチェア＆テーブルセット',
    'モンゴルのラクダ毛靴下', 'ポンチョ', '天の川観賞',
];
const EXCLUDED = ['国際線航空券', '個人的費用', 'オプショナルツアー費用', '海外旅行保険', 'SIMカード代'];

/** 관리자 일정 탭이 저장하는 모양(dayInfo · timeline · divider)과 같게 */
function itineraryBlocks(tour: Tour) {
    return tour.days.flatMap((d, i) => {
        const key = `${tour.id}-d${i + 1}`;
        const [breakfast, lunch, dinner] = d.meals;
        return [
            {
                id: `block-${key}-info`, type: 'dayInfo',
                content: {
                    id: `dayinfo-${key}`, dayLabel: `${i + 1}日目`, dayDate: '', title: d.title, description: '', sceneId: d.scene, moveTime: d.move ?? '',
                    meals: { breakfast, lunch, dinner },
                    accommodation: d.stay?.name ?? '', accommodationSubtitle: d.stay?.title ?? '', accommodationDescription: d.stay?.desc ?? '',
                    accommodationAmenities: d.stay?.amenities ?? [], accommodationImages: d.stay?.image ? [d.stay.image] : [], accommodationAddress: '',
                },
            },
            ...d.lines.map((title, n) => ({
                id: `block-${key}-${n + 1}`, type: 'timeline',
                content: { id: `timeline-${key}-${n + 1}`, time: '', title, description: '', images: [] },
            })),
            ...(i < tour.days.length - 1 ? [{ id: `block-sep-${key}`, type: 'divider', content: { style: 'space', height: 40 } }] : []),
        ];
    });
}

/** 한 번 넣었다는 표시(settings) — 관리자가 지운 상품을 migrate-db 가 다시 만들지 않게 */
export const KHUVSGUL_SEEDED_KEY = 'khuvsgul_tours_seeded';

/** products 표의 한 줄(열 이름 → 값) */
export type KhuvsgulTourRow = Record<string, string | number | null>;

export const KHUVSGUL_TOUR_ROWS: KhuvsgulTourRow[] = TOURS.map((t) => ({
    id: t.id,
    name: t.name,
    description: t.description,
    category: 'フブスグル湖',
    price: 0,
    original_price: 0,
    duration: t.duration,
    status: 'active',
    thumbnail: t.images[0],
    images: JSON.stringify(t.images),
    main_images: JSON.stringify(t.images),
    tags: JSON.stringify(t.tags),
    included: JSON.stringify(INCLUDED),
    excluded: JSON.stringify(EXCLUDED),
    itinerary_blocks: JSON.stringify(itineraryBlocks(t)),
    detail_blocks: '[]',
    highlights: '[]',
    pricing_options: '[]',
    package_type: t.packageType,
}));
