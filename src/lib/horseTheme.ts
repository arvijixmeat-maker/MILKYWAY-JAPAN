import type { PlayItem, PointItem, SpotItem, ThemeShot, ThemeTour, WhiteTheme } from './whiteTheme';

/**
 * 乗馬テーマページ(/theme/horse-riding)の文と写真 — 강토의 시안 「몽골 테마 소개 화이트 버전」 그대로(2026-12-22).
 * 화면(src/components/theme-white/ThemeWhite.tsx)과 서버가 미리 그려 두는 HTML(functions/lib/preRender.ts)이 같이 쓴다.
 * 줄바꿈(\n)은 시안의 줄바꿈이다. 일정 · 숙소 · 가격은 상품과 맞춰 봤다.
 */
export const HORSE_HERO = {
    title: '大草原を駆ける 乗馬の旅',
    sub: '馬の背から出会う、ありのままのモンゴル',
    shots: [
        { img: 'grazing', alt: '森の前の草原で草をはむ馬たち', pos: '36% center', posM: '38% center' },
        { img: 'lakeside', alt: 'フブスグル湖畔の道を馬で進む旅人たち', pos: '40% 100%', posM: '30% center' },
        { img: 'gorge', alt: 'ヨーリン・アムの渓谷に集まる馬たち', pos: '60% 100%', posM: '66% center' },
        { img: 'central/horses', alt: 'ゲルの前で草をはむテレルジの馬', pos: '80% 100%', posM: '88% center' },
    ] as ThemeShot[],
};

export const HORSE_POINTS = {
    brand: 'Milkyway Japan',
    title: 'と乗るモンゴルの馬',
    sub: 'モンゴル乗馬旅行のポイント',
    items: [
        { tag: 'はじめて', h: 'はじめての乗馬も\n基本からゆっくり', t: ['馬の扱い方と乗り方の', '練習からスタート'], img: 'waving', alt: '馬の上から手を振る旅人たち', pos: '70% 62%' },
        { tag: '馬方', h: '道を知りつくした\n馬方と一緒に', t: ['地元の馬方の合図に合わせて、', 'ゆっくりと'], img: 'gorge', alt: '渓谷で待つ、鞍をつけた馬たち', pos: '62% 88%' },
        { tag: '貸切', h: '前も、となりも、\n仲間だけ', t: ['ほかのグループと混ざらない', 'プライベートツアー'], img: 'trail', alt: '仲間だけで草原を進む乗馬の旅', pos: '78% 58%' },
        { tag: '湖畔', h: '森と湖を、\n馬の背から眺める', t: ['水辺をゆっくり進みます'], img: 'mountain', alt: '山と湖を背に馬に乗る旅人', pos: '64% 62%' },
    ] as PointItem[],
};

export const HORSE_SPOTS = {
    en: 'Horse Riding',
    title: '馬と出会う場所',
    mapAlt: 'モンゴルで馬と出会える6つの場所を描いた立体地図',
    items: [
        { name: 'テレルジ国立公園', lead: '岩山のふもとの草原と川辺を歩きます。', more: 'ウランバートルから車で約1時間30分。近いので、短い日程でも乗馬を楽しめます。', img: 'trail', alt: '草原の道を馬で進む旅人たち', pos: '70% 62%' },
        { name: 'フブスグル湖畔', lead: '澄んだ湖とタイガの森のあいだを進みます。', more: '湖畔の道をゆっくりと。馬の背からは、湖がいっそう広く見えます。', img: 'lakeside', alt: 'フブスグル湖畔の道を馬で進む旅人たち', pos: '22% 92%' },
        { name: 'オルホン渓谷', lead: 'ヤクや馬が草をはむ渓谷を歩きます。', more: 'オルホン滝を訪ねたあと、遊牧民の馬に乗って渓谷の草原を進みます。', img: 'orkhon', alt: 'オルホン渓谷の草原で馬に乗る人びと', pos: '50% 60%' },
        { name: 'ヨーリン・アム', lead: '切り立つ岩壁のあいだをたどります。', more: 'ゴビの旅で出会う涼やかな渓谷。鞍をつけた馬たちが入口で待っています。', img: 'gorge', alt: 'ヨーリン・アムの渓谷に集まる馬たち', pos: '66% 90%' },
        { name: 'ツェツェルレグ草原', lead: '馬で旅し、キャンプで眠る草原です。', more: '谷や高原を越え、草原で一夜を過ごします。馬とじっくり過ごしたい方におすすめです。', img: 'rest', alt: '谷でひと休みする一行と馬たち', pos: '72% 40%' },
        { name: 'ホスタイ国立公園', lead: '野生馬タヒに出会える国立公園です。', more: 'タヒは乗る馬ではなく、遠くから見守る野生の馬。1992年から草原に帰ってきました。', img: 'foal', alt: '子馬と一緒に花畑で草をはむタヒ', pos: '45% 60%' },
    ] as SpotItem[],
};

export const HORSE_PLAYS = {
    eyebrow: '出会いから、お別れまで',
    title: '馬と過ごす一日',
    label: '乗馬の体験',
    items: [
        { h: '馬にごあいさつ', t: '左前からそっと近づいて、\nまずはごあいさつ', img: 'khuvsgul/horses', alt: '鞍をつけて待つ馬たち', pos: '62% 70%' },
        { h: '手綱の練習', t: '「チョー」で出発、\n手綱を引けば止まれ', img: 'orkhon', alt: '手綱を手に草原を進む旅人', pos: '52% 62%' },
        { h: '草原をゆく', t: '一列になって、\nのんびりと', img: 'trail', alt: '草原の道をゆく乗馬の旅人たち', pos: '78% 62%' },
        { h: '川辺をゆく', t: 'せせらぎを聞きながら、\n川沿いの道へ', img: 'river', alt: '清流に沿って馬を進める人びと', pos: '30% 72%' },
        { h: '馬とひと休み', t: '馬が草をはむあいだ、\nわたしたちもひと息', img: 'lookover', alt: '川を見下ろす丘で草をはむ馬たち', pos: '36% 100%' },
        { h: '馬を見送って', t: '馬方と帰ってゆく馬に、\nありがとうを伝えます', img: 'leading', alt: '手綱を引いて馬を連れてゆく馬方', pos: '60% 62%' },
    ] as PlayItem[],
};

export const HORSE_TOURS = {
    eyebrow: '日本語ガイドと専用車付き',
    title: '乗馬を楽しむツアー',
    note: '人数や日程に合わせてご提案します。お見積もりは無料です。',
    cta: '無料で見積もりを依頼する',
    /** price 는 시안의 금액. 화면에서는 상품에 저장된 금액이 있으면 그것을 쓴다. */
    feature: { id: 'prod-1775007433482', tags: ['乗馬専門', '4泊5日'], h: 'モンゴル乗馬旅行', text: '馬の扱い方の練習から始めて、翌日は\n森の道と川を越える22kmの乗馬トレッキングへ。', stay: '4つ星ホテル・高級ゲル・コテージ泊', price: 119000, img: '/api/images/products/1775007391168_93egsw98u.webp' } as ThemeTour,
    listTitle: '乗馬体験付きのツアー',
    items: [
        { id: 'prod-1771904050522', tags: ['中央モンゴル', '3泊4日'], h: '銀河の大自然満喫ツアー', ride: '乗馬：テレルジ国立公園', price: 89000, img: '/api/images/products/1771903990247_7jv5c78xv.webp' },
        { id: 'prod-1772687629599', tags: ['中央モンゴル', '4泊5日'], h: '銀河砂漠＆温泉満喫ツアー', ride: '乗馬：テレルジ国立公園', price: 119000, img: '/api/images/products/1772687562906_q3pqtgnut.webp' },
        { id: 'prod-1775701491017', tags: ['ゴビ砂漠', '6泊7日'], h: 'ゴビ砂漠ツアー', ride: '乗馬：ヨーリン・アム、テレルジ国立公園', price: 144000, img: '/api/images/products/1796819499669_0sf6zb8ry.webp' },
    ] as ThemeTour[],
};

export const HORSE_GALLERY: WhiteTheme['gallery'] = [
    {
        eyebrow: '馬とともに生きる国',
        title: '草原のどこにいても、\n馬に出会える',
        text: '湖畔で草をはむ馬、花畑の子馬、\nそして丘を越えてゆく遊牧民。',
        wideFirst: true,
        cols: [
            [
                { img: 'grazing', alt: '森の前の草原で草をはむ馬たち', pos: '34% 80%', h: [330, 175] },
                { img: 'foal', alt: '花畑で母馬に寄りそう子馬', pos: '40% 60%', h: [300, 159] },
                { img: 'hill-rider', alt: '丘を越えてゆく馬上の遊牧民', pos: '35% center', h: [290, 154] },
            ],
            [
                { img: 'central/horses', alt: 'ゲルの前で草をはむ馬', pos: '100% 82%', h: [286, 151] },
                { img: 'central/takhi', alt: '草原を歩く野生馬タヒの群れ', pos: '58% 45%', h: [197, 104] },
                { img: 'lasso', alt: '馬とり竿を手に馬を走らせる遊牧民', pos: '80% 45%', h: [207, 110] },
                { img: 'khuvsgul/grazing', alt: 'きらめく湖畔で草をはむ馬', pos: '52% center', h: [216, 115] },
            ],
        ],
    },
    {
        eyebrow: '草原に暮らす人びと',
        title: '馬は、\n家族のような存在',
        text: '子どもも大人も馬に乗り、\n遊牧民は馬の上から家畜を見守ります。',
        wideFirst: false,
        cols: [
            [
                { img: 'child', alt: 'ゲルの前の草原で馬に乗る子ども', pos: 'center 45%', h: [240, 127] },
                { img: 'deel-rider', alt: 'デールを着て馬に乗る遊牧民', pos: '48% 70%', h: [360, 191] },
                { img: 'leaning-boy', alt: '鞍をつけた馬に寄りかかる少年', pos: '50% 70%', h: [230, 122] },
            ],
            [
                { img: 'central/herder', alt: '馬に乗って羊を追う遊牧民', pos: '30% 60%', h: [427, 227] },
                { img: 'family', alt: '並んで馬に乗る家族', pos: '36% 60%', h: [417, 221] },
            ],
        ],
    },
];

export const HORSE_THEME: WhiteTheme = {
    dir: 'horse',
    anchor: 'horse-tours',
    hero: HORSE_HERO,
    points: HORSE_POINTS,
    spots: HORSE_SPOTS,
    plays: HORSE_PLAYS,
    tours: HORSE_TOURS,
    gallery: HORSE_GALLERY,
    end: { tours: 'ツアーを見る', line: 'LINEで相談する' },
};
