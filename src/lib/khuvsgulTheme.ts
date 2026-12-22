/**
 * フブスグル湖テーマページ(/theme/khuvsgul)の文と写真 — 강토가 만든 시안 「フブスグル湖 テーマ紹介(日本語)」 그대로.
 * 화면(src/components/theme-khuvsgul/KhuvsgulTheme.tsx)과 서버가 미리 그려 두는 HTML(functions/lib/preRender.ts)이 같이 쓴다.
 * 줄바꿈(\n)은 시안의 줄바꿈이다. 디자인은 시안과 똑같이 두고, 상품 내용과 다른 문구만 상품에 맞췄다
 * (숙소 · 승마 안내 · ホリドル・サリダグ山脈 · 보트 · 트레킹). 모델 코스는 홉스굴 상품 9개 전부(강토, 2026-12-22).
 */
export interface KhShot {
    /** public/img/khuvsgul/theme/<img>.webp */
    img: string;
    alt: string;
    /** object-position */
    pos?: string;
    /** 휴대폰에서 다를 때 */
    posM?: string;
}
/** 갤러리 한 칸 — h 는 [PC, 휴대폰] 높이 */
export interface KhTile extends KhShot { h: [number, number] }

export const KH_HERO = {
    /** 제목은 그림 글자라 읽어 주는 이름으로만 쓴다 */
    title: '母なる海 フブスグル湖',
    sub: 'タイガの森と草原が出会う、モンゴル北端の湖',
    shots: [
        { img: 'hill', alt: '草原の丘から見下ろすフブスグル湖', pos: 'center 70%' },
        { img: 'boat', alt: '森の山を背に湖を走るボート', pos: '26% center', posM: '27% center' },
        { img: 'woodland', alt: '森の向こうに広がるフブスグル湖', pos: '40% center', posM: '30% center' },
        { img: 'clearwater', alt: '湖底まで透けて見えるフブスグル湖', pos: '30% center' },
    ] as KhShot[],
};

export const KH_POINTS = {
    brand: 'Milkyway Japan',
    title: 'が選ばれる理由',
    sub: 'フブスグル湖 プライベートツアーのポイント',
    items: [
        { tag: 'お部屋', h: 'シャワーも安心の\nホテルとゲル泊', t: ['湖畔はシャワー完備のキャンプ、', '4つ星ホテル泊も'], img: 'gerroom', alt: '高級ゲルの室内' },
        { tag: '貸切', h: '相乗りなし、\n仲間だけの専用車', t: ['人数に合わせた車と', '日本語ガイドでご案内'], img: 'car', alt: '車窓に広がるモンゴルの景色' },
        { tag: '乗馬', h: '馬の背から眺める\n湖とタイガの森', t: ['はじめての方も、', '馬方の案内でゆったりと'], img: 'taiga', alt: 'タイガの森とフブスグル湖', pos: '20% center' },
        { tag: '星空', h: '明かりひとつない夜\n頭上に降りそそぐ星', t: ['10年目の現地スタッフが選ぶ', '天の川スポットへ'], img: 'stars', alt: 'ゲルの上に広がる天の川' },
    ] as Array<KhShot & { tag: string; h: string; t: [string, string] }>,
};

export const KH_SPOTS = {
    title: 'フブスグル湖の見どころ',
    items: [
        { name: 'ハトガル', lead: '湖の南端にある小さな村です。\nフブスグル湖の旅はここから始まります。', more: '村を抜けると、すぐに湖が広がります。\nボートで湖へ出ることもできます。', img: 'flags', alt: 'モンゴル国旗を掲げたボートが行き交うフブスグル湖', pos: '60% center' },
        { name: 'ジャンハイ展望台', lead: '森の丘をのぼった先で、\n翡翠色の湖がひと目で見渡せます。', more: '浅瀬は翡翠色、深い場所は濃い青。\nカラマツの森と湖を一枚の写真に収めてみてください。', img: 'woodland', alt: '森の向こうに広がるフブスグル湖', pos: '30% center' },
        { name: '湖畔のゲルキャンプ', lead: '湖の目の前のゲルに泊まります。\n朝は水辺をのんびりお散歩。', more: '昼は湖の色を、夜はゲルの上に広がる星空を楽しめます。', img: 'shore', alt: '青空の下のフブスグル湖畔', pos: 'center 88%' },
        { name: 'ツァータン族の村', lead: 'トナカイと暮らすツァータン族の村です。\nテントの住まいとトナカイを間近で。', more: '伝統衣装での記念撮影もできます。\n体験料金は別途かかります。', img: 'saddle', alt: 'トナカイに鞍をつけるツァータン族', pos: '45% center' },
        { name: 'ホリドル・サリダグ山脈', lead: '湖の西側に連なる山脈です。\n野の花が咲く草原と渓谷を歩きます。', more: '訪れる人が少なく、仲間だけで静かに歩けます。', img: 'flowers', alt: '野の花の向こうに広がるホリドル・サリダグ山脈', pos: 'center 70%' },
        { name: '願いの岩', lead: 'ボートで渡る岩の島です。\n願いごとが叶うといわれています。', more: '島へ向かう間も、透きとおる湖と\n切り立つ岩壁を眺められます。', img: 'rock', alt: '白い岩の島のそばを進む船', pos: '20% center' },
    ] as Array<KhShot & { name: string; lead: string; more: string }>,
};

export const KH_PLAYS = {
    eyebrow: '森も、湖も、星空も',
    title: 'フブスグル湖で楽しむ体験',
    items: [
        { h: 'ボートクルーズ', t: 'ボートで湖をめぐり、\n水の上から森と山を', img: 'boat', alt: '湖を走るボート', pos: 'center 75%', posM: '34% center' },
        { h: '湖上カヤック', t: '湖底まで透ける水を\nゆったり漕いで', img: 'kayak', alt: '湖上のカヤック' },
        { h: '湖畔の乗馬', t: '水辺と森の小道を、\n馬の背に揺られて', img: 'horses', alt: '湖畔で待つ乗馬用の馬たち', pos: '68% 80%', posM: '62% 90%' },
        { h: 'トナカイとの出会い', t: 'トナカイと暮らす\n遊牧民を訪ねます', img: 'reindeer', alt: '湖畔のトナカイ', pos: '70% center', posM: '82% center' },
        { h: '渓谷トレッキング', t: 'ホリドル・サリダグ山脈の\n渓谷を歩きます', img: 'ridge', alt: 'フブスグル湖のほとりの山並み', pos: 'center 70%', posM: 'center 70%' },
        { h: '焚き火と天の川', t: '焚き火を囲んで、\n満天の星を見上げて', img: 'fire', alt: '焚き火を囲む人びと' },
    ] as Array<KhShot & { h: string; t: string }>,
};

export const KH_TOURS = {
    eyebrow: '日程もルートもアレンジ自由',
    title: 'フブスグル湖 モデルコース',
    note: '料金は人数と日程に合わせてご案内します。お見積もりは無料です。',
    cta: '無料で見積もりを依頼する',
    /** 홉스굴 상품 전부 — 상품 목록(/products)과 같은 순서. 배지는 상품 정보에서 읽는다. img 는 시안에 사진이 있던 3개만, 나머지는 상품 대표 사진. */
    items: [
        { id: 'prod-1797916000005', days: '5泊6日', h: 'フブスグル湖＆\nミニゴビ砂漠ツアー', route: 'エルセンタサルハイ → ボルガン → フブスグル湖 → エルデネト → テレルジ', stay: '一般ゲル・丸太ロッジ泊', img: '/img/khuvsgul/main-riders.webp' },
        { id: 'prod-1797916000001', days: '6泊7日', h: 'フブスグル湖と\n大自然ツアー', route: 'ウランバートル → エルデネト → フブスグル湖 → エルデネト → テレルジ', stay: '高級ゲル・ホテル泊', img: 'https://mongolia-milkyway.com/api/images/products/709f4605-cb75-42a8-beb8-f1d1e28fef3e_v1_1123x794_320-640-960.webp' },
        { id: 'prod-1797916000002', days: '6泊7日', h: 'フブスグル湖と\n大自然ツアー', route: 'ウランバートル → エルデネト → フブスグル湖 → エルデネト → テレルジ', stay: '一般ゲル・ホテル泊' },
        { id: 'prod-1797916000006', days: '6泊7日', h: 'フブスグル湖＆\n温泉・火山湖ツアー', route: 'エルセンタサルハイ → ツェンヘル温泉 → テルヒーンツァガーン湖 → シネ・イデル → フブスグル湖 → エルデネト → テレルジ', stay: '一般ゲル泊' },
        { id: 'prod-1797916000008', days: '6泊7日', h: 'フブスグル湖＆\n秘境トレッキングツアー', route: 'ボルガン → オラン・トゴー火山 → ホリドル・サリダグ山脈 → フブスグル湖 → エルデネト → テレルジ', stay: '一般ゲル・丸太ロッジ・テント泊' },
        { id: 'prod-1797916000003', days: '7泊8日', h: 'フブスグル湖＆\nテレルジツアー', route: 'ウランバートル → テレルジ → エルデネト → フブスグル湖 → エルデネト → ウランバートル', stay: '高級ゲル・ホテル泊', img: 'https://mongolia-milkyway.com/api/images/products/e7f1b579-b962-4261-848a-eeb8e33b3853_v1_1920x1275_320-640-960-1280.webp' },
        { id: 'prod-1797916000004', days: '7泊8日', h: 'フブスグル湖＆\nテレルジツアー', route: 'ウランバートル → テレルジ → エルデネト → フブスグル湖 → エルデネト → ウランバートル', stay: '一般ゲル・ホテル泊' },
        { id: 'prod-1797916000007', days: '7泊8日', h: 'フブスグル湖＆\n温泉・火山湖ツアー', route: 'エルセンタサルハイ → ツェンヘル温泉 → テルヒーンツァガーン湖 → シネ・イデル → フブスグル湖 → エルデネト → テレルジ', stay: '一般ゲル泊' },
        { id: 'prod-1797916000009', days: '7泊8日', h: 'フブスグル湖＆\n秘境トレッキングツアー', route: 'ボルガン → オラン・トゴー火山 → ブーシーレイ山 → ホリドル・サリダグ山脈 → フブスグル湖 → エルデネト → テレルジ', stay: '一般ゲル・丸太ロッジ・テント泊' },
    ] as Array<{ id: string; days: string; h: string; route: string; stay: string; img?: string }>,
};

export const KH_GALLERY: Array<{ eyebrow: string; title: string; text: string; /** 왼쪽 열이 넓은지 */ wideFirst: boolean; cols: [KhTile[], KhTile[]] }> = [
    {
        eyebrow: '透きとおる水とタイガの草原',
        title: 'Milkyway Japanと行く\n青がちがう、フブスグル湖',
        text: '湖底まで見える水と、馬が草をはむ湖畔の草原。\n浅瀬は翡翠色、深い場所は濃い青に染まります。',
        wideFirst: true,
        cols: [
            [
                { img: 'clearwater', alt: '湖底まで透けて見えるフブスグル湖', h: [480, 254] },
                { img: 'flags', alt: 'モンゴル国旗を掲げたボートとフブスグル湖', pos: '62% center', h: [280, 148] },
                { img: 'ice', alt: '春の氷が残るフブスグル湖畔', h: [340, 180] },
                { img: 'woodland', alt: '森の向こうに広がるフブスグル湖', h: [300, 160] },
            ],
            [
                { img: 'pier', alt: '湖にのびる桟橋', h: [230, 122] },
                { img: 'shore', alt: '青空の下のフブスグル湖畔', pos: 'center 80%', h: [440, 233] },
                { img: 'grazing', alt: '湖畔の草原で草をはむ馬たち', pos: '60% 100%', h: [210, 111] },
                { img: 'lookout', alt: 'ジャンハイ展望台', h: [256, 136] },
                { img: 'river', alt: '森を流れる青い川', h: [250, 118] },
            ],
        ],
    },
    {
        eyebrow: 'タイガの森の遊牧民',
        title: 'トナカイと暮らす\nツァータン族に会いに',
        text: '森でトナカイを育て、テントで暮らす人びと。\n白いトナカイやヤクのいる草原を、間近で眺められます。',
        wideFirst: false,
        cols: [
            [
                { img: 'white', alt: '水辺を歩く白いトナカイ', pos: '70% center', h: [250, 118] },
                { img: 'tents', alt: 'ツァータン族のテントと馬', pos: '47% 90%', h: [400, 212] },
                { img: 'herd', alt: '草原でトナカイの群れを見守る人びと', pos: '32% center', h: [366, 194] },
            ],
            [
                { img: 'saddle', alt: 'トナカイに鞍をつけるツァータン族', h: [480, 254] },
                { img: 'walk', alt: 'トナカイを連れて歩くツァータン族', h: [290, 154] },
                { img: 'yak', alt: '木の囲いのそばのヤクと遊牧民', pos: '45% center', h: [246, 130] },
            ],
        ],
    },
];

export const KH_END = { tours: 'モデルコースを見る', line: 'LINEで相談する' };
