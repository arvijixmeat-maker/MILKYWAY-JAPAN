import type { PlayItem, PointItem, SpotItem, ThemeShot, ThemeTour, WhiteTheme } from './whiteTheme';

/**
 * ゴビ砂漠テーマページ(/theme/gobi)の文と写真 — 강토의 시안 「몽골 테마 소개 화이트 버전」 그대로(2026-12-22).
 * 화면(src/components/theme-white/ThemeWhite.tsx)과 서버가 미리 그려 두는 HTML(functions/lib/preRender.ts)이 같이 쓴다.
 * 줄바꿈(\n)은 시안의 줄바꿈이다. 일정 · 숙소 · 가격은 고비 상품과 맞춘다 — 가는 상품이 없는 イフ・ガズリーン・チョロー 는 뺐다(2026-12-24).
 */
export const GOBI_HERO = {
    /** 제목은 그림 글자라 읽어 주는 이름으로만 쓴다 */
    title: '果てしない砂の海 ゴビ砂漠',
    sub: '赤い断崖と大砂丘、星降るモンゴルの南へ',
    shots: [
        { img: 'dune', alt: '風がつくるゴビ砂漠の砂丘', posM: '38% center' },
        { img: 'caravan', alt: 'バヤンザグの赤い断崖の向こうを行くラクダの列', pos: '60% center', posM: '52% center' },
        { img: 'sunset', alt: 'ゴビ砂漠の夕日を眺めるふたりの旅人', pos: '40% center', posM: '38% center' },
        { img: 'milkyway', alt: '砂丘の上に広がる天の川', pos: '58% center', posM: '56% center' },
    ] as ThemeShot[],
};

export const GOBI_POINTS = {
    brand: 'Milkyway Japan',
    title: 'と行くゴビ砂漠',
    sub: 'ゴビ砂漠 プライベートツアーのポイント',
    items: [
        { tag: 'ラクダ', h: 'ラクダに揺られて、\n砂の海をゆく', t: ['砂丘のふもとを、', 'ゆっくりとラクダの歩幅で'], img: 'camel', alt: 'ゴビ砂漠を歩くフタコブラクダ', pos: '35% 88%' },
        { tag: 'お部屋', h: '砂漠の真ん中でも、\nくつろげるゲル', t: ['高級ゲルを中心に、', '岩山では伝統のゲルへ'], img: 'gerroom', alt: '高級ゲルの室内' },
        { tag: '貸切', h: '遠い砂漠の道も、\n仲間だけの専用車で', t: ['全日程、専用車と', '日本語ガイドがご一緒します'], img: 'car', alt: 'ヨーリン・アムの渓谷を走る車', pos: '32% 75%' },
        { tag: '星空', h: '明かりのない砂漠、\n頭上に降りそそぐ星', t: ['10年目の現地スタッフが選ぶ', '天の川スポットへ'], img: 'nightger', alt: 'ゲルの前から見上げる天の川' },
    ] as PointItem[],
};

export const GOBI_SPOTS = {
    en: 'Gobi Desert',
    title: 'ゴビ砂漠の見どころ',
    mapAlt: 'ゴビ砂漠の5つの見どころを描いた立体地図',
    items: [
        { name: 'ホンゴル砂丘', lead: '長さ約100km、高さは最大300m。モンゴル屈指の大砂丘です。', more: '風が吹くと砂が音を奏でることから「歌う砂丘」とも。稜線がいちばん美しいのは夕暮れどきです。', img: 'khongor', alt: 'どこまでも続くホンゴル砂丘', pos: '40% center' },
        { name: 'バヤンザグ', lead: '夕日を浴びて、燃えるように赤く染まる断崖です。', more: '「炎の崖」と呼ばれ、世界で初めて恐竜の卵の化石が見つかった地としても知られています。', img: 'cliff', alt: '青空に映えるバヤンザグの赤い断崖', pos: '60% center' },
        { name: 'ヨーリン・アム', lead: '夏でも氷が残ることで知られる渓谷です。', more: '切り立つ岩壁のあいだを、冷たい小川が流れます。砂漠の旅で出会う、思いがけない涼しさです。', img: 'ice', alt: '氷が残るヨーリン・アムの渓谷', pos: '50% 60%' },
        { name: 'ツァガーン・スヴァルガ', lead: 'はるか昔、海の底だった大地がつくる断崖です。', more: '赤、オレンジ、白の地層が幾重にも重なります。遠くから見ると、まるで古い城壁のよう。', img: 'strata', alt: '色とりどりの地層が重なるツァガーン・スヴァルガ', pos: '80% center' },
        { name: 'バガ・ガズリーン・チョロー', lead: '草原の真ん中にそびえる花崗岩の岩山です。', more: '長い歳月をかけて風が削った岩のあいだを歩きます。洞窟や湧き水もあります。', img: 'baga', alt: '岩の上から草原を見渡す旅人たち', pos: '55% center' },
    ] as SpotItem[],
};

export const GOBI_PLAYS = {
    eyebrow: '砂の上で、星の下で',
    title: 'ゴビ砂漠で楽しむ体験',
    label: 'ゴビ砂漠の体験',
    items: [
        { h: '砂すべり', t: '砂丘のてっぺんから\n一気にすべり降りて', img: 'sled', alt: 'そりを抱えて砂丘をのぼる旅人', pos: '50% 62%' },
        { h: 'ラクダトレッキング', t: 'フタコブラクダに乗って\n砂丘のふもとを散歩', img: 'trek', alt: '夕焼けの中を歩くラクダと旅人たち', pos: '50% 85%' },
        { h: '大砂丘にのぼる', t: '稜線に立てば、\n見渡すかぎりの砂漠', img: 'ridge', alt: '砂丘の稜線をのぼる人びと', pos: '85% center' },
        { h: '炎の崖の夕日', t: '日が沈むバヤンザグを\nのんびり歩いて', img: 'stroll', alt: '夕焼けの中を歩く旅人たち', pos: '60% center' },
        { h: '渓谷ハイキング', t: '砂漠にひそむ\n緑の谷を歩きます', img: 'valley', alt: 'ヨーリン・アムの谷を歩く旅人たち', pos: '15% 90%' },
        { h: '砂漠の天の川', t: 'ゲルの前に腰かけて、\n星を見上げる夜', img: 'gers', alt: '天の川の下のゲル' },
    ] as PlayItem[],
};

const STAY = '高級ゲル中心・4つ星ホテル泊';
/** 現地発着ツアー(2026-12-28) — 호텔 없이 게르만 */
const LOCAL_STAY = '高級/一般ゲル';

export const GOBI_TOURS = {
    eyebrow: '全日程、専用車と日本語ガイド付き',
    title: 'ゴビ砂漠のツアー',
    note: '人数や日程に合わせてご提案します。お見積もりは無料です。',
    cta: '無料で見積もりを依頼する',
    /** price 는 시안의 금액. 화면에서는 상품에 저장된 금액이 있으면 그것을 쓴다. */
    items: [
        { id: 'prod-1798430000001', tags: ['ゴビ砂漠', '3泊4日'], h: 'ゴビ砂漠 絶景ショートツアー', route: ['ツァガーン・スヴァルガ', 'バガ・ガズリーン・チョロー', 'テレルジ国立公園', 'ウランバートル'], stay: LOCAL_STAY, local: true },
        { id: 'prod-1798430000002', tags: ['ゴビ砂漠', '4泊5日'], h: 'ゴビ砂漠 渓谷＆断崖ツアー', route: ['ツァガーン・スヴァルガ', 'ヨーリン・アム', 'バガ・ガズリーン・チョロー', 'テレルジ国立公園', 'ウランバートル'], stay: LOCAL_STAY, local: true },
        { id: 'prod-1798430000003', tags: ['ゴビ砂漠', '5泊6日'], h: 'ゴビ砂漠 大周遊ツアー', route: ['ツァガーン・スヴァルガ', 'ヨーリン・アム', 'ホンゴル砂丘', 'バヤンザグ', 'バガ・ガズリーン・チョロー', 'ウランバートル'], stay: LOCAL_STAY, local: true },
        { id: 'prod-1780986540559', tags: ['ゴビ砂漠', '6泊7日'], h: 'ゴビ砂漠 市内観光付き', route: ['バガ・ガズリーン・チョロー', 'ヨーリン・アム', 'ホンゴル砂丘', 'バヤンザグ', 'ツァガーン・スヴァルガ', 'ウランバートル'], stay: STAY, price: 109000, img: '/api/images/products/1796819148627_aywp6v38r.webp' },
        { id: 'prod-1798430000004', tags: ['ゴビ砂漠', '6泊7日'], h: 'ゴビ砂漠 大周遊＆テレルジツアー', route: ['ツァガーン・スヴァルガ', 'ヨーリン・アム', 'ホンゴル砂丘', 'バヤンザグ', 'バガ・ガズリーン・チョロー', 'テレルジ国立公園', 'ウランバートル'], stay: LOCAL_STAY, local: true },
        { id: 'prod-1779090515350', tags: ['ゴビ砂漠', '7泊8日'], h: 'モンゴル・ゴビ砂漠', route: ['ツァガーン・スヴァルガ', 'バヤンザグ', 'ホンゴル砂丘', 'ヨーリン・アム', 'バガ・ガズリーン・チョロー', 'テレルジ国立公園'], stay: STAY, price: 168000, img: '/api/images/products/1796819585215_pui97o2si.webp' },
        { id: 'prod-1798430000005', tags: ['ゴビ砂漠', '7泊8日'], h: 'ゴビ砂漠 砂丘2連泊ツアー', route: ['ツァガーン・スヴァルガ', 'ヨーリン・アム', 'ホンゴル砂丘', 'バヤンザグ', 'バガ・ガズリーン・チョロー', 'テレルジ国立公園', 'ウランバートル'], stay: LOCAL_STAY, local: true },
    ] as ThemeTour[],
};

const GOBI_DAY: WhiteTheme['gallery'][number] = {
    wideFirst: true,
    eyebrow: '砂と岩がつくる絶景',
    title: '刻一刻と\n色を変えるゴビ砂漠',
    text: '朝は黄金色の砂、夕暮れは真っ赤な断崖。\n一日のうちに、大地の色が何度も移ろいます。',
    cols: [
        [
            { img: 'khongor', alt: '黄金色に染まるホンゴル砂丘', pos: '30% center', h: [430, 228] },
            { img: 'redcliff', alt: 'どこまでも続くバヤンザグの赤い断崖', h: [300, 159] },
            { img: 'pinkstrata', alt: '薄紅と赤が混ざり合う地層', pos: '30% center', h: [340, 180] },
            { img: 'gercamp', alt: '砂丘のふもとのゲルとラクダ', pos: '35% 78%', h: [300, 159] },
        ],
        [
            { img: 'suvarga', alt: '青空の下のツァガーン・スヴァルガ', pos: '60% center', h: [228, 121] },
            { img: 'clifftop', alt: '断崖の先で両手を広げる旅人', pos: 'center 30%', h: [445, 236] },
            { img: 'whitedune', alt: '白く輝く砂丘', pos: 'center 80%', h: [228, 121] },
            { img: 'sandplay', alt: '砂丘で遊ぶ旅人たち', pos: '55% 60%', h: [247, 131] },
            { img: 'rocks', alt: '風が削った花崗岩の岩山', pos: '70% center', h: [208, 109] },
        ],
    ],
};

const GOBI_NIGHT: WhiteTheme['gallery'][number] = {
    wideFirst: false,
    eyebrow: '日が沈んでからの楽しみ',
    title: '砂漠の夜は、\n星明かりに包まれて',
    text: '赤い夕焼けが静かに消えると、\n砂丘の上に天の川が現れます。',
    cols: [
        [
            { img: 'sunset', alt: '夕日を背に立つふたりの旅人', pos: '40% center', h: [260, 138] },
            { img: 'gers', alt: '天の川の下のゲル', h: [400, 212] },
            { img: 'trek', alt: '夕焼けのラクダトレッキング', pos: '50% 80%', h: [300, 159] },
        ],
        [
            { img: 'milkyway', alt: '砂丘の上の天の川', pos: '56% center', h: [568, 302] },
            { img: 'nightger', alt: 'ゲルの前から見上げる天の川', h: [406, 215] },
        ],
    ],
};

export const GOBI_END = { tours: 'ツアーを見る', line: 'LINEで相談する' };

export const GOBI_THEME: WhiteTheme = {
    dir: 'gobi',
    anchor: 'gobi-tours',
    hero: GOBI_HERO,
    points: GOBI_POINTS,
    spots: GOBI_SPOTS,
    plays: GOBI_PLAYS,
    tours: GOBI_TOURS,
    gallery: [GOBI_DAY, GOBI_NIGHT],
    end: GOBI_END,
};
