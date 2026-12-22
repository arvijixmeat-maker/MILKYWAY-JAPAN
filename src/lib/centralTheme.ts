import type { PlayItem, PointItem, SpotItem, ThemeShot, ThemeTour, WhiteTheme } from './whiteTheme';

/**
 * 中央モンゴルテーマページ(/theme/central-mongolia)の文と写真 — 강토의 시안 「몽골 테마 소개 화이트 버전」 그대로(2026-12-22).
 * 화면(src/components/theme-white/ThemeWhite.tsx)과 서버가 미리 그려 두는 HTML(functions/lib/preRender.ts)이 같이 쓴다.
 * 줄바꿈(\n)은 시안의 줄바꿈이다. 일정 · 숙소 · 가격은 상품과 맞춰 봤다.
 */
const STAY = '4つ星ホテル・高級ゲル泊';

export const CENTRAL_HERO = {
    title: '風わたる大草原 中央モンゴル',
    sub: '温泉と滝、いにしえの都をめぐる草原の旅',
    shots: [
        { img: 'steppe', alt: '白いゲルと馬のいるテレルジの草原', pos: '50% 100%', posM: '62% center' },
        { img: 'flock', alt: '川を渡る羊の群れと遊牧民のゲル', pos: '60% center', posM: '66% center' },
        { img: 'falls-dusk', alt: '夕焼けに染まるオルホン滝', pos: '44% center', posM: '46% center' },
        { img: 'stupas', alt: '草原に並ぶエルデニ・ゾー寺院の白い仏塔', pos: '40% 88%', posM: '42% center' },
    ] as ThemeShot[],
};

export const CENTRAL_POINTS = {
    brand: 'Milkyway Japan',
    title: 'と行く中央モンゴル',
    sub: '中央モンゴル プライベートツアーのポイント',
    items: [
        { tag: '温泉', h: '森の露天風呂で、\n旅の疲れをほどく', t: ['約87℃の源泉が湧く', 'ツェンヘル温泉'], img: 'hotspring', alt: '森と草原のあいだにあるツェンヘル温泉', pos: '62% 55%' },
        { tag: 'お部屋', h: 'シャワーも安心、\n草原の高級ゲル', t: ['ゲル内にシャワー・トイレ付き。', '温泉エリアは一般ゲル'], img: 'luxury-ger', alt: 'ウッドデッキのある高級ゲル', pos: '62% center' },
        { tag: '貸切', h: 'どこまでも続く道を、\n仲間だけの専用車で', t: ['全日程、専用車と', '日本語ガイドがご一緒します'], img: 'van', alt: '仲間だけで乗る専用車', pos: 'center 54%' },
        { tag: '星空', h: 'ゲルの扉を開けると、\n頭上に降りそそぐ星', t: ['10年目の現地スタッフが選ぶ', '天の川スポットへ'], img: 'startrail', alt: 'ゲルの上に弧を描く星の軌跡', pos: 'center 60%' },
    ] as PointItem[],
};

export const CENTRAL_SPOTS = {
    en: 'Central Mongolia',
    title: '中央モンゴルの見どころ',
    mapAlt: '中央モンゴルの6つの見どころを描いた立体地図',
    items: [
        { name: 'ツェンヘル温泉', lead: '森に囲まれた谷間に湧く天然温泉です。', more: '約87℃の源泉が湧き出ています。露天風呂にゆっくり浸かって、長い移動の疲れを癒やしましょう。', img: 'tsenkher', alt: '湯けむりが立つツェンヘル温泉', pos: '40% 60%' },
        { name: 'ハラホリン', lead: '13世紀、モンゴル帝国の都が置かれた古都です。', more: '1586年に建てられたエルデニ・ゾー寺院を、108基の白い仏塔が囲んでいます。', img: 'temple-gate', alt: 'エルデニ・ゾー寺院の正門と赤い塀', pos: '50% 60%' },
        { name: 'オルホン滝', lead: '草原のただ中を、約20m流れ落ちる滝です。', more: '火山活動が生んだ渓谷です。滝つぼの近くまで下りたり、渓谷で馬に乗ったりできます。', img: 'falls', alt: '虹がかかるオルホン滝', pos: '60% center' },
        { name: 'エルセンタサルハイ', lead: '草原と砂漠が隣り合う「ミニゴビ」です。', more: '全長約80kmの砂丘地帯。南のゴビまで行かなくても、ラクダ乗りや砂すべりを楽しめます。', img: 'camels', alt: '砂丘の前を行くラクダの列', pos: '45% center' },
        { name: 'オギー湖', lead: '緑の草原に青い湖が広がります。', more: '白鳥やツルなどの渡り鳥が訪れます。湖畔の散策やカヤックで、のんびりと。', img: 'ugii', alt: '牛が草をはむオギー湖の湖畔', pos: '78% 70%' },
        { name: 'テレルジ国立公園', lead: '岩山と草原、清流が織りなす国立公園です。', more: 'ウランバートルから車で約1時間30分。亀岩とアリヤバル寺院をあわせて巡ります。', img: 'turtle-rock', alt: '亀岩と草原のゲル', pos: '0% 40%' },
    ] as SpotItem[],
};

export const CENTRAL_PLAYS = {
    eyebrow: '走って、浸かって、着てみて',
    title: '大草原で楽しむ体験',
    label: '中央モンゴルの体験',
    items: [
        { h: '草原の乗馬', t: '馬の背に揺られて\n草原をのんびりと', img: 'riders', alt: '草原の道を馬で進む旅人たち', pos: '60% 70%' },
        { h: '露天風呂', t: '森の風を感じながら\nあたたかな湯でひと息', img: 'tsenkher', alt: '湯けむりが立つツェンヘル温泉', pos: '30% 65%' },
        { h: '滝めぐり', t: '水しぶきが届くほど\n滝のすぐ近くへ', img: 'falls', alt: '虹がかかるオルホン滝', pos: '62% 60%' },
        { h: '民族衣装デール', t: 'デールに着替えて、\nいにしえの都を散策', img: 'deel', alt: 'デールを着て寺院を歩く旅人たち', pos: 'center 45%' },
        { h: 'ラクダ乗り', t: 'ミニゴビの砂丘を\nフタコブラクダと', img: 'camels', alt: '砂丘の前を行くラクダの列', pos: '50% 80%' },
        { h: '遊牧民の暮らし', t: 'ゲルを訪ねて、\n暮らしにふれるひととき', img: 'nomad', alt: 'ゲルの前で子ヤギの世話をする遊牧民', pos: 'center 55%' },
    ] as PlayItem[],
};

export const CENTRAL_TOURS = {
    eyebrow: '全日程、専用車と日本語ガイド付き',
    title: '中央モンゴルのツアー',
    note: '人数や日程に合わせてご提案します。お見積もりは無料です。',
    cta: '無料で見積もりを依頼する',
    /** price 는 시안의 금액. 화면에서는 상품에 저장된 금액이 있으면 그것을 쓴다. */
    items: [
        { id: 'prod-1771904050522', tags: ['中央モンゴル', '3泊4日'], h: '銀河の大自然満喫ツアー', route: ['ウランバートル', 'エルセンタサルハイ', 'テレルジ国立公園'], stay: STAY, price: 89000, img: '/api/images/products/1771903990247_7jv5c78xv.webp' },
        { id: 'prod-1772687629599', tags: ['中央モンゴル', '4泊5日'], h: '銀河砂漠＆温泉満喫ツアー', route: ['ウランバートル', 'ツェンヘル温泉', 'エルセンタサルハイ', 'テレルジ国立公園'], stay: `${STAY}（1泊は一般ゲル）`, price: 119000, img: '/api/images/products/1772687562906_q3pqtgnut.webp' },
        { id: 'prod-1773292439567', tags: ['中央モンゴル', '4泊5日'], h: '銀河の大自然満喫ツアー', route: ['ウランバートル', 'エルセンタサルハイ', 'ハラホリン', 'テレルジ国立公園'], stay: STAY, price: 130000, img: '/api/images/products/1773809991078_tq3pdgpp8.webp' },
        { id: 'prod-1774837755080', tags: ['中央モンゴル', '5泊6日'], h: '銀河砂漠＆温泉満喫ツアー', route: ['ウランバートル', 'ハラホリン', 'ツェンヘル温泉', 'エルセンタサルハイ', 'テレルジ国立公園'], stay: `${STAY}（1泊は一般ゲル）`, price: 126000, img: '/api/images/products/1774836616305_fylqnyc49.webp' },
    ] as ThemeTour[],
};

export const CENTRAL_GALLERY: WhiteTheme['gallery'] = [
    {
        eyebrow: '馬と羊が出迎える大地',
        title: '走るほどに、\n草原が広がって',
        text: '車窓をゆく羊の群れ。\n丘を越えると、川や寺院、岩山が姿を現します。',
        wideFirst: true,
        cols: [
            [
                { img: 'horses', alt: 'ゲルの前で草をはむテレルジの馬', pos: '70% 80%', h: [400, 212] },
                { img: 'takhi', alt: '草原を歩く野生馬タヒの群れ', pos: '45% 45%', h: [270, 143] },
                { img: 'erdene-zuu', alt: '青い瓦が美しいエルデニ・ゾー寺院のお堂', h: [390, 207] },
            ],
            [
                { img: 'valley', alt: '緑深いオルホン渓谷', pos: '40% center', h: [234, 124] },
                { img: 'yak-calf', alt: 'オルホン渓谷の子ヤク', pos: '40% center', h: [254, 134] },
                { img: 'white-sand', alt: '白く輝くミニゴビの砂丘', pos: 'center 70%', h: [305, 161] },
                { img: 'resting', alt: '森のそばでくつろぐ馬たち', pos: '52% center', h: [253, 135] },
            ],
        ],
    },
    {
        eyebrow: '日の長い、草原の夕べ',
        title: '夕焼けのあとは、\n満天の星の草原',
        text: '一日の旅を終えて、ゲルの前に腰を下ろすと、\n茜色の空が、ゆっくりと星空に変わります。',
        wideFirst: false,
        cols: [
            [
                { img: 'red-sky', alt: '赤く染まる草原の夕焼け', pos: '40% center', h: [250, 132] },
                { img: 'dusk-camel', alt: '夕暮れの砂丘を歩くラクダ', pos: '72% center', h: [260, 138] },
                { img: 'gobi/gers', alt: '天の川の下のゲル', h: [340, 180] },
            ],
            [
                { img: 'herder', alt: '夕暮れに羊を追う遊牧民', pos: '40% 60%', h: [437, 232] },
                { img: 'gobi/nightger', alt: 'ゲルの前から見上げる天の川', h: [427, 226] },
            ],
        ],
    },
];

export const CENTRAL_THEME: WhiteTheme = {
    dir: 'central',
    anchor: 'central-tours',
    hero: CENTRAL_HERO,
    points: CENTRAL_POINTS,
    spots: CENTRAL_SPOTS,
    plays: CENTRAL_PLAYS,
    tours: CENTRAL_TOURS,
    gallery: CENTRAL_GALLERY,
    end: { tours: 'ツアーを見る', line: 'LINEで相談する' },
};
