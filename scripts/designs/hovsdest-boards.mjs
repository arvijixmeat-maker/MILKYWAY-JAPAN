#!/usr/bin/env node
/**
 * 홉스굴 여행지 장면의 보드(PC · 휴대폰) 만들기 — 시안은 아티팩트 project/hovs-ko(page-21 「홉스골 일정표」).
 * 시안에는 한국어판만 있고, 일정도 승마 트레킹 상품용이라 내용이 다르다. 그래서 틀(글자 크기 · 간격 · 사진 칸 ·
 * 아이콘 줄 · 사진 카드 · TIP)은 시안 그대로 쓰고, 글은 은하수(mongolia-milkyway.com) 홉스굴 상품 일정에 맞춘
 * 일본어로 아래 SCENES 에 둔다. 글을 고칠 때는 SCENES 를 고치고 두 명령을 차례로 돌린다.
 *
 *   node scripts/designs/hovsdest-boards.mjs <임시 폴더>
 *   node scripts/import-design.mjs hovsdest <임시 폴더>
 *
 * 사진은 모두 이미 사이트에 있는 것(hovsdest.mjs 의 photos)이라 R2 에 새로 올리지 않는다.
 */
import fs from 'node:fs';
import path from 'node:path';

const OUT = process.argv[2];
if (!OUT) { console.error('사용법: node scripts/designs/hovsdest-boards.mjs <임시 폴더>'); process.exit(1); }

/* ───────────── 아이콘(시안의 선 아이콘) ───────────── */
const HORSE = '<path d="M8.5 21c0-3.5 1-5.5 2.8-7.5l-2.6.3-2.4.9c-.9.3-1.8-.3-1.8-1.2 0-.4.1-.7.4-1L9.5 6c1-1.3 2.6-2 4.2-2l1.1-1.7.9 2c2.6 1.1 4.3 3.8 4.3 6.8V21"/><circle cx="11.6" cy="7.6" r=".9" fill="#06C4A0" stroke="none"/><path d="M15.7 4.8c.7 2.2.3 4.6-1.2 6.4"/>';
const ICON = {
    guide: ['ガイドと合流', '<circle cx="9" cy="7.5" r="3.2"/><path d="M2.8 20c0-3.4 2.8-5.8 6.2-5.8s6.2 2.4 6.2 5.8"/><path d="M15.8 4.6a3.2 3.2 0 0 1 0 6"/><path d="M17.6 14.6c2.1.6 3.6 2.6 3.6 5.4"/>'],
    city: ['市内観光', '<path d="M3 20.5h18"/><path d="M4.5 20.5V9h6v11.5M10.5 20.5V5h6v15.5M16.5 20.5v-8h3v8"/><path d="M6.5 12h2M6.5 15h2M12.5 8h2M12.5 11h2M12.5 14h2"/>'],
    shop: ['買い出し', '<path d="M2.5 4h2.6l2.3 10.5h10.8L20.6 7.5H6"/><circle cx="9.5" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>'],
    car: ['専用車で移動', '<path d="M3 16.5v-4l2.2-5h13.6l2.2 5v4z"/><path d="M3 12.5h18"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>'],
    hotel: ['ホテルで休憩', '<path d="M2.5 19.5v-7a2 2 0 0 1 2-2h15a2 2 0 0 1 2 2v7"/><path d="M4.5 10.5V6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v4"/><path d="M8 10.5V9a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.5M12 10.5V9a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.5"/><path d="M2.5 16.5h19"/>'],
    reindeer: ['トナカイ体験', '<path d="M9 9.5C7 9 5.5 7.5 5.5 4.5M5.5 6.5 3.5 5.5M5.5 7.5 3.5 8.5"/><path d="M15 9.5c2-.5 3.5-2 3.5-5M18.5 6.5l2-1M18.5 7.5l2 1"/><path d="M9 9.5h6l-1 5.5h-4z"/><path d="M10 15l.8 4.5h2.4L14 15"/><circle cx="10.6" cy="12" r=".6"/><circle cx="13.4" cy="12" r=".6"/>'],
    star: ['星空観賞', '<path d="M19.5 14.6A8 8 0 1 1 9.4 4.5a6.4 6.4 0 0 0 10.1 10.1z"/><path d="M16.5 3v3.5M14.75 4.75h3.5M20.5 8.5v2.5M19.25 9.75h2.5"/>'],
    boat: ['ボート', '<path d="M3 15h18l-2.5 4.5h-13z"/><path d="M12 15V4l6 9h-6"/>'],
    horse: ['乗馬体験', HORSE],
    lake: ['湖畔の散策', '<path d="M4 11l4.5-6 3 4 2.5-3 6 5"/><path d="M2.5 15c1.5-1.2 3-1.2 4.5 0s3 1.2 4.5 0 3-1.2 4.5 0 3 1.2 4.5 0"/><path d="M2.5 19c1.5-1.2 3-1.2 4.5 0s3 1.2 4.5 0 3-1.2 4.5 0 3 1.2 4.5 0"/>'],
    statue: ['騎馬像', '<path d="M4 21.5h16M5.5 21.5v-2h13v2"/><path d="M6.5 13h8.3l2.3-3.2 1.7.3.5 1.2-1.5.5-1.4 2.8v4.9M6.5 13c-.6 0-1 .5-1 1v1.5M6.5 13v6.5M9.5 16v3.5M14 16v3.5M6.5 16h9.4"/><path d="M10.8 13V9M10.8 10.2l2.6.8"/><circle cx="10.8" cy="7" r="1.4"/>'],
    turtle: ['亀岩', '<path d="M3 16.5c0-4.4 3.3-7.5 7.5-7.5s7.5 3.1 7.5 7.5z"/><path d="M18 14.5h1.3a2.2 2.2 0 1 0 0-4.4c-1 0-1.8.6-2.1 1.5"/><path d="M6 16.5 5.2 19.5M15 16.5l.8 3"/><path d="M7.5 16.5c0-2.6 1.3-4.5 3-4.5s3 1.9 3 4.5"/><path d="M3 16.5 1.8 17.5"/>'],
    temple: ['アリヤバル寺院', '<path d="M2.5 9.5 12 4l9.5 5.5"/><path d="M5.5 9.5v3.5h13V9.5"/><path d="M3.5 13h17"/><path d="M5.5 13v7.5h13V13"/><path d="M10.2 20.5v-4h3.6v4"/><path d="M12 2v2"/>'],
    gift: ['おみやげ探し', '<rect x="3.5" y="9" width="17" height="11.5" rx="1"/><path d="M2.5 9h19M12 9v11.5"/><path d="M12 9C10 5 6.5 5 7 7.5S12 9 12 9zM12 9c2-4 5.5-4 5-1.5S12 9 12 9z"/>'],
};

/* ───────────── 장면 ─────────────
 * file · region(제목) · label(영문) · sub · desc[2줄]
 * photos = [큰 사진, 작은 사진, 작은 사진] · 각 [id8, 설명, 위치]
 * meals = [朝食, 昼食, 夕食] · stay = 숙소(없으면 줄 없음) · place(오른쪽 부제) · lines
 * icons · feature / feature2 = { photo, title, text } · cards = [{ photo, top, bottom }] · tip · note
 */
const HOTEL = { name: 'ホテル', title: 'ホテル', desc: 'ホテルで、ゆっくりお休みください。', note: 'シャワー・充電可能', photo: ['08e5f2c2', 'ホテル'], chips: ['シャワー可', '充電可'] };
const LAKE_GER = { name: 'ゲル', title: 'フブスグル湖 ゲルキャンプ', desc: '湖のほとりに建つ、旅行者向けのゲルです。', note: 'シャワー・充電可能', photo: ['17568587', 'フブスグル湖のほとりに建つゲル'], chips: ['シャワー可', '充電可'] };
const TERELJ_GER = { name: 'ゲル', title: 'テレルジ ゲルキャンプ', desc: 'テレルジ国立公園の草原に建つ、旅行者向けのゲルです。', note: 'シャワー・充電可能', photo: ['ec8ba954', '草原のゲルキャンプ'], chips: ['シャワー可', '充電可'] };
const TSAATAN = 'モンゴル北部の森でトナカイとともに暮らしてきた、ツァータンの人びと。円すい形のテントやトナカイのそばで、その暮らしにふれるひとときです。';
const SUMMER = '※ 写真は夏に撮影したもので、冬の景色とは異なります。';

const SCENES = [
    {
        file: 'ErdenetMove', region: 'エルデネト', label: 'ERDENET', sub: 'はじめましてのモンゴルから、北の街へ',
        desc: ['チンギスハーン国際空港で、「MILKYWAY」のボードを持ったガイドがお迎えします。', 'ウランバートルの街を少し歩いて、エルデネトへ向かいます。'],
        photos: [['dd74beb9', 'スフバートル広場の政府宮殿', 'center 72%'], ['965d472a', 'ウランバートル市内の通り', 'center 60%'], ['db7e76c3', '色とりどりの屋根が並ぶエルデネトの街']],
        meals: ['-', '現地食', '付き'], stay: HOTEL, place: '首都から、草原の道を北へ',
        lines: ['空港でガイドと合流', 'ウランバートル市内観光', 'SIMカードの購入・両替・買い出し', '昼食', 'エルデネトへ移動', '夕食', 'ホテルにチェックイン'],
        icons: ['guide', 'city', 'shop', 'car'],
        feature: { photo: ['2c6fbd1e', 'エルデネトの街並みと広い空', 'center 80%'], title: '丘にひらけた街、エルデネト', text: 'ウランバートルの北西にある、モンゴル第2の都市。明日はいよいよフブスグル湖へ向かいます。今夜はホテルでゆっくりお休みください。' },
        cards: [{ photo: ['e895141a', 'スフバートル広場', '52% center'], top: 'まずは首都で', bottom: '少しだけ街歩き' }, { photo: ['8b7746f6', 'ブルースカイタワーと街なかの公園'], top: '旅のしたくも', bottom: 'この日のうちに' }],
        tip: '移動中の飲みものやおやつは、出発前の買い出しで用意しておくと安心です。',
    },
    {
        file: 'Erdenet', region: 'エルデネト', label: 'ERDENET', sub: '草原の道の途中で、街に泊まる',
        desc: ['車窓に流れる草原を眺めながら、エルデネトへ向かいます。', '着いたら街をのんびり歩いて、ホテルでひと休み。'],
        photos: [['2c6fbd1e', 'エルデネトの街並みと広い空', 'center 80%'], ['42066185', 'エルデネトの文化宮殿', 'center 70%'], ['f9582ea0', '並木道を歩く人たち', '70% center']],
        meals: ['ホテル食', '現地食', '現地食'], stay: HOTEL, place: '街歩きを楽しむ夕方',
        lines: ['朝食後、ガイドと合流して出発', '移動の途中で昼食', 'エルデネトの街を散策', 'ホテルにチェックイン', '夕食', 'ホテルで休憩'],
        icons: ['car', 'city', 'hotel'],
        feature: { photo: ['db7e76c3', '丘のふもとに色とりどりの屋根が並ぶエルデネト', 'center 80%'], title: 'カラフルな屋根が並ぶ街', text: 'エルデネトは、銅の鉱山とともに育ったモンゴル第2の都市。広場や並木道を歩くと、ここで暮らす人たちのいつもの時間が見えてきます。' },
        tip: '夏でも朝晩は冷えることがあります。街歩きには、羽織るものを一枚お持ちください。',
    },
    {
        file: 'KhuvsgulTsaatan', region: 'フブスグル湖', label: 'KHUVSGUL', sub: 'トナカイと暮らす人びとに会いに',
        desc: ['エルデネトから、さらに北へ。森の向こうに、青い湖が見えてきます。', 'トナカイ遊牧民ツァータンの暮らしにふれ、夜は天の川を探しに出かけます。'],
        photos: [['9f93e0a5', '丘の上から見下ろすフブスグル湖', 'center 60%'], ['78123481', '湖畔のテントとトナカイ', '60% center'], ['d5c0f996', 'トナカイを連れて歩くツァータンの夫婦']],
        meals: ['ホテル食', '現地食', 'キャンプ食'], stay: LAKE_GER, place: '森と湖の北モンゴルへ',
        lines: ['ホテルで朝食', 'フブスグル湖へ移動', '昼食', 'トナカイ遊牧民ツァータンの暮らし体験', 'ゲルキャンプにチェックイン', '夕食後、自由時間', '天の川観賞'],
        icons: ['car', 'reindeer', 'star'],
        feature: { photo: ['7c073130', 'トナカイの群れへ向かうツァータンの人たち', 'center 45%'], title: 'トナカイ遊牧民、ツァータン', text: TSAATAN },
        feature2: { photo: ['1f5a8569', 'ゲルの上に広がる天の川', 'center 75%'], title: 'ゲルの上に、天の川', text: '夕食のあとは自由時間。あたりが暗くなったら、星空を見上げに外へ出かけましょう。' },
        tip: '湖畔の夜は、夏でも冷え込みます。暖かい上着をお持ちください。<br>天の川の見え方は、お天気や月明かりによって変わります。',
    },
    {
        file: 'KhuvsgulBoatRiding', region: 'フブスグル湖', label: 'KHUVSGUL', sub: '湖の上から、馬の背から',
        desc: ['午前はモーターボートで湖の上へ。澄んだ水の色を、すぐそばで眺められます。', '午後は湖畔で乗馬体験。そのあとは、気ままにお過ごしください。'],
        photos: [['54aee083', '湖の上を走るモーターボート', '50% 58%'], ['d59580ba', '湖畔の道を馬で行く人たち'], ['4c137c58', '湖畔で草をはむ馬']],
        meals: ['キャンプ食', '現地食', 'キャンプ食'], stay: LAKE_GER, place: '湖と草原で過ごす一日',
        lines: ['キャンプで朝食', 'モーターボートで湖上へ', '昼食', '自由時間', '湖畔で乗馬体験', '夕食後、自由時間'],
        icons: ['boat', 'horse', 'lake'],
        feature: { photo: ['fde57e90', 'モンゴルの国旗を掲げたボート', 'center 55%'], title: '湖の風を感じるモーターボート', text: '森と山に囲まれた湖の上を、ボートで進みます。深い青から淡いエメラルド色へ、場所によって変わる水の色も楽しみのひとつです。' },
        cards: [{ photo: ['1e732587', '湖畔の草原で待つ馬たち', 'center 70%'], top: '湖畔の草原を', bottom: '馬に乗って' }, { photo: ['1ee81fa6', '木の柵と馬のいる湖畔の草原', '40% center'], top: '自由時間は', bottom: '湖のほとりで' }],
        tip: 'ボートの上は風が強いので、上着をお持ちください。<br>乗馬は、スタッフの案内にしたがってお楽しみください。',
    },
    {
        file: 'KhuvsgulArrival', region: 'フブスグル湖', label: 'KHUVSGUL', sub: '森をぬけて、青い湖へ',
        desc: ['エルデネトを出発して、北の湖フブスグル湖をめざします。', '着いたらモーターボートと乗馬、そしてトナカイ遊牧民の暮らしにふれるひとときへ。'],
        photos: [['d2e6c940', '森の向こうに広がるフブスグル湖', 'center 60%'], ['54aee083', '湖の上を走るモーターボート', '38% 70%'], ['d59580ba', '湖畔の道を馬で行く人たち']],
        meals: ['ホテル食', '現地食', 'キャンプ食'], stay: LAKE_GER, place: 'はじめて出会う、北の湖',
        lines: ['朝食後、ガイドと合流して出発', '移動の途中で昼食', 'モーターボート', '乗馬体験', 'トナカイ遊牧民ツァータンの暮らし体験', 'ゲルキャンプにチェックイン', '夕食後、自由時間'],
        icons: ['car', 'boat', 'horse', 'reindeer'],
        feature: { photo: ['155ff8ff', '底まで透きとおる湖と、岸辺のゲル', 'center 40%'], title: '底まで透きとおる、青い湖', text: '森と山に囲まれたフブスグル湖。岸辺に立つと、水の底の小石まで見えるほど澄んでいます。' },
        cards: [{ photo: ['78123481', '湖畔のテントとトナカイ', '60% center'], top: 'トナカイ遊牧民', bottom: 'ツァータンの暮らし' }, { photo: ['1e732587', '湖畔の草原で待つ馬たち', 'center 70%'], top: '湖畔の草原を', bottom: '馬に乗って' }],
        tip: '湖のまわりは、夏でも風が冷たく感じられます。すぐ取り出せるところに上着をご用意ください。',
    },
    {
        file: 'KhuvsgulStay', region: 'フブスグル湖', label: 'KHUVSGUL', sub: '湖のそばで、もう一日',
        desc: ['朝はゆっくり、湖畔で思い思いの時間を。', 'そのあとはモーターボートや乗馬、トナカイ遊牧民の暮らしにふれる体験をお楽しみください。'],
        photos: [['1ee81fa6', '木の柵と馬のいる湖畔の草原', 'center 68%'], ['155ff8ff', '底まで透きとおる湖と、岸辺のゲル'], ['4c137c58', '湖畔で草をはむ馬']],
        meals: ['キャンプ食', '現地食', 'キャンプ食'], stay: LAKE_GER, place: '湖畔でゆったり過ごす一日',
        lines: ['朝食後、自由時間', 'モーターボート', '乗馬体験', 'トナカイ遊牧民ツァータンの暮らし体験', 'ゲルキャンプでゆったり', '夕食後、自由時間'],
        icons: ['lake', 'boat', 'horse', 'reindeer'],
        feature: { photo: ['734da120', 'トナカイの世話をするツァータンの人たち', 'center 40%'], title: 'トナカイと暮らす、ツァータン', text: TSAATAN },
        cards: [{ photo: ['fde57e90', 'モンゴルの国旗を掲げたボート', '65% center'], top: '湖の上を走る', bottom: 'モーターボート' }, { photo: ['9f93e0a5', '丘の上から見下ろすフブスグル湖', '30% center'], top: '時間を忘れて', bottom: '湖を眺める' }],
        tip: '湖の水は夏でも冷たいので、水辺では足もとにお気をつけください。',
    },
    {
        file: 'ErdenetReturn', region: 'エルデネト', label: 'ERDENET', sub: '湖に手をふって、街へ',
        desc: ['キャンプで朝食をとり、フブスグル湖をあとにします。', '草原の道をたどって、ふたたびエルデネトへ。'],
        photos: [['d2e6c940', '森の向こうに広がるフブスグル湖', 'center 60%'], ['42066185', 'エルデネトの文化宮殿', 'center 70%'], ['f9582ea0', '並木道を歩く人たち', '70% center']],
        meals: ['キャンプ食', '現地食', '付き'], stay: HOTEL, place: 'ホテルでひと息つく夜',
        lines: ['キャンプで朝食', 'エルデネトへ移動', '移動の途中で昼食', 'ホテルにチェックイン', '夕食'],
        icons: ['car', 'hotel'],
        feature: { photo: ['dcf73b0d', 'エルデネトの広場と街並み', 'center 70%'], title: '広場と並木のある街で、ひと休み', text: '湖で過ごした二日間のあとは、街のホテルへ。シャワーを浴びて荷物を整えたら、明日はテレルジ国立公園へ向かいます。' },
        tip: '移動の長い一日です。車酔いが心配な方は、酔い止めをお持ちください。',
    },
    {
        file: 'TereljLast', region: 'テレルジ国立公園', label: 'TERELJ', sub: '奇岩と草原の公園で、最後の夜を',
        desc: ['チンギス・ハーン騎馬像と亀岩をめぐり、草原のゲルキャンプへ。', '夕食はモンゴルの名物料理ホルホグ。夜は天の川を見上げます。'],
        photos: [['c6fe17f5', 'テレルジの大草原'], ['d0996c32', '亀岩'], ['95d3d12e', 'テレルジの岩山']],
        meals: ['ホテル食', '現地食', 'ホルホグ'], stay: TERELJ_GER, place: '旅の終わりに、草原の夜',
        lines: ['ホテルで朝食', 'テレルジ国立公園へ移動', '昼食', 'チンギス・ハーン騎馬像', '亀岩', 'ゲルキャンプにチェックイン', '夕食（ホルホグ）', '天の川観賞'],
        icons: ['car', 'statue', 'turtle', 'star'],
        feature: { photo: ['41c78b09', 'チンギス・ハーン騎馬像'], title: '草原に立つ、高さ約40mの騎馬像', text: '草原のなかに姿を現す、銀色の大きなチンギス・ハーン騎馬像。足もとから見上げると、その迫力に思わず息をのみます。' },
        cards: [{ photo: ['b066c6a1', '亀岩とゲルキャンプ'], top: 'カメの姿に見える', bottom: '亀岩' }, { photo: ['d65490cd', 'ホルホグ'], top: '熱した石で蒸し焼きに', bottom: '名物料理ホルホグ' }],
        feature2: { photo: ['7aef6e3a', '天の川とゲル'], title: '旅の最後の、天の川', text: '夕食のあとは、ゲルの外へ。草原に寝ころんで見上げる夜空を、旅の思い出に。' },
        tip: '草原の夜は、夏でも冷え込みます。星空を見るときは、暖かい服装でお出かけください。<br>天の川の見え方は、お天気や月明かりによって変わります。',
    },
    {
        file: 'TereljFirst', region: 'テレルジ国立公園', label: 'TERELJ', sub: '旅のはじまりは、奇岩と草原の公園から',
        desc: ['ガイドと合流して、テレルジ国立公園へ向かいます。', '騎馬像や寺院、亀岩をめぐり、川に沿って馬に乗るひとときも。'],
        photos: [['95d3d12e', 'テレルジの岩山'], ['41c78b09', 'チンギス・ハーン騎馬像'], ['384c5da0', 'アリヤバル寺院']],
        meals: ['-', '現地食', 'ホルホグ'], stay: TERELJ_GER, place: '草原で迎える、はじめての夜',
        lines: ['ガイドと合流して出発', 'SIMカードの購入・両替・買い出し', 'チンギス・ハーン騎馬像', 'アリヤバル寺院', '亀岩', 'テレルジ川沿いで乗馬体験', 'ゲルキャンプにチェックイン', '夕食（ホルホグ）', '天の川観賞'],
        icons: ['guide', 'statue', 'temple', 'turtle', 'horse', 'star'],
        feature: { photo: ['6daa0a35', 'テレルジでの乗馬'], title: '川のほとりを、馬に乗って', text: 'テレルジ川に沿って、草原のなかを馬の歩みで進みます。はじめての方も、スタッフの案内にしたがってゆっくりお楽しみください。' },
        cards: [{ photo: ['d0996c32', '亀岩'], top: 'カメの姿に見える', bottom: '亀岩' }, { photo: ['d65490cd', 'ホルホグ'], top: '熱した石で蒸し焼きに', bottom: '名物料理ホルホグ' }],
        feature2: { photo: ['d9ee26fc', 'ゲルキャンプの星空'], title: 'ゲルに泊まる、はじめての夜', text: '夕食のあとは、天の川を探しに外へ。明かりの少ない草原で、星がぐっと近くに感じられます。' },
        tip: '乗馬には、長ズボンと歩き慣れた靴がおすすめです。<br>天の川の見え方は、お天気や月明かりによって変わります。',
    },
    {
        file: 'UlaanbaatarLast', region: 'ウランバートル', label: 'ULAANBAATAR', sub: '首都にもどって、街歩きとおみやげ探し',
        desc: ['エルデネトからウランバートルへ。スフバートル広場を歩き、ノミンデパートでお買い物。', '夕食のしゃぶしゃぶを囲んで、旅をふり返りましょう。'],
        photos: [['4a1d77f7', 'ウランバートル市内の全景', 'center 55%'], ['dd74beb9', 'スフバートル広場の政府宮殿', 'center 72%'], ['965d472a', 'ウランバートル市内の通り', 'center 60%']],
        meals: ['ホテル食', '現地食', 'しゃぶしゃぶ'], stay: HOTEL, place: '旅の終わりの、街の夜',
        lines: ['朝食後、ガイドと合流して出発', '移動の途中で昼食', 'スフバートル広場', 'ノミンデパート（旧国営デパート）でお買い物', '夕食（しゃぶしゃぶ）', 'ホテルにチェックイン'],
        icons: ['car', 'city', 'gift', 'hotel'],
        feature: { photo: ['e895141a', 'スフバートル広場', '52% center'], title: '街の中心、スフバートル広場', text: '政府宮殿の前に広がる、ウランバートルのシンボル。チンギス・ハーン広場の名でも知られています。' },
        wide: { photo: ['8b7746f6', 'ブルースカイタワーと街なかの公園'], bottom: 'おみやげは、ノミンデパートで' },
        tip: 'カシミヤやお菓子など、おみやげ選びはこの日がおすすめです。',
    },
    {
        file: 'Airport', region: '空港', label: 'AIRPORT', sub: 'またいつか、モンゴルの大地で。',
        desc: ['朝食のあと、チンギスハーン国際空港へ向かいます。', '湖と草原の景色を思い出に、旅を締めくくります。'],
        photos: [['dc075f5c', '空港の飛行機', '70% center']],
        meals: ['付き'], place: '旅を締めくくる日',
        lines: ['朝食後、ガイドと合流して出発', 'チンギスハーン国際空港へ移動', '空港でお見送り'],
    },
    /* ── 겨울(2월) 상품 — 시안에 겨울 사진이 없어, 여름 사진을 쓴 곳은 사진 안내를 붙이고 나머지 칸은 비워 둔다 ── */
    {
        file: 'WinterUlaanbaatar', region: 'ウランバートル', label: 'ULAANBAATAR', sub: '冬のモンゴルへ、はじめの一歩',
        desc: ['市内でガイドと合流し、スフバートル広場とザイサン・トルゴイへ。', '街を見渡したあとは、ホテルでゆっくりお休みください。'],
        photos: [['4a1d77f7', 'ウランバートル市内の全景', 'center 55%'], ['dd74beb9', 'スフバートル広場の政府宮殿', 'center 72%'], ['965d472a', 'ウランバートル市内の通り', 'center 60%']],
        meals: ['-', '現地食', '現地食'], stay: HOTEL, place: '首都から始まる、冬の旅',
        lines: ['ガイドと合流', 'スフバートル広場', 'ザイサン・トルゴイ（戦勝記念塔）', 'ホテルにチェックイン'],
        icons: ['guide', 'city', 'hotel'],
        feature: { photo: ['efe645e8', 'ザイサン・トルゴイ', 'center 75%'], title: '街を見渡す丘、ザイサン・トルゴイ', text: '丘の上に戦勝記念塔が立つ、ウランバートルの展望スポット。冬の澄んだ空気のなか、首都の街並みが足もとに広がります。' },
        note: SUMMER, tip: '2月のモンゴルは、日中も氷点下の寒さです。厚手のダウン、帽子、手袋、防寒ブーツをご用意ください。',
    },
    {
        file: 'WinterUgii', region: 'オギー湖', label: 'UGII LAKE', sub: '冬の草原を、西へ',
        desc: ['ホテルで朝食をとり、オギー湖へ向かいます。', '静かな冬の湖を眺めたら、ゲルキャンプで暖かくお過ごしください。'],
        photos: [['739d6d9b', '牛が草をはむオギー湖の湖畔'], ['8a48e3e6', 'オギー湖の湖面'], ['6b5047b2', '湖畔に並ぶ石積み']],
        meals: ['ホテル食', '現地食', 'キャンプ食'], stay: { ...TERELJ_GER, title: 'オギー湖 ゲルキャンプ', desc: 'オギー湖のほとりに建つ、旅行者向けのゲルです。', photo: ['b0a95fa2', '高級ゲル'], chips: [] }, place: '冬の湖のほとりで',
        lines: ['ホテルで朝食後、出発', '移動の途中で昼食', 'オギー湖を散策・休憩', 'キャンプにチェックイン', '夕食'],
        icons: ['car', 'lake'],
        note: SUMMER, tip: '外に出るときは、耳まで隠れる帽子と手袋を。使い捨てカイロがあると安心です。',
    },
    {
        file: 'WinterMurun', region: 'ムルン', label: 'MURUN', sub: 'フブスグル県の中心、ムルンの街へ',
        desc: ['キャンプで朝食をとり、北へ向かいます。', '湖の入口の街ムルンに泊まり、明日のフブスグル湖に備えます。'],
        photos: [[null, 'ムルンの街']],
        meals: ['キャンプ食', '現地食', '宿の食事'], stay: { name: 'ムルンの宿', title: 'ムルンの宿', desc: 'ムルン市内の、旅行者向けの宿です。', note: '', photo: [null, 'ムルンの宿'], chips: [] }, place: '湖の手前で、ひと休み',
        lines: ['キャンプで朝食後、出発', '移動の途中で昼食', '宿にチェックイン', '夕食'],
        icons: ['car'],
        tip: '移動の長い一日です。車内で脱ぎ着しやすい、重ね着の服装がおすすめです。',
    },
    {
        file: 'WinterKhuvsgul', region: 'フブスグル湖', label: 'KHUVSGUL', sub: '氷に覆われた、冬の湖へ',
        desc: ['宿で朝食をとり、フブスグル湖へ。', '真っ白に凍った湖を眺めながら、気ままにお過ごしください。'],
        photos: [['309bf8b0', '氷が残るフブスグル湖', '80% 70%']],
        meals: ['宿の食事', '現地食', 'キャンプ食'], stay: { ...LAKE_GER, photo: [null, 'フブスグル湖のキャンプ'], chips: [] }, place: '静けさに包まれた、氷の湖',
        lines: ['宿で朝食後、フブスグル湖へ移動', '昼食', '湖の見学・自由時間', 'キャンプにチェックイン', '夕食'],
        icons: ['car', 'lake'],
        feature: { photo: ['6b5719c8', '氷に覆われたフブスグル湖', 'center 55%'], title: '夏の青から、冬の白へ', text: '夏には青く澄む湖が、冬は一面の氷に変わります。風の音だけが聞こえる、冬ならではの静かな時間です。' },
        note: '※ 写真は春先に撮影したもので、2月の景色とは異なります。', tip: '湖の上は風をさえぎるものがなく、とても冷えます。氷の上では、かならずガイドの案内にしたがってください。',
    },
    {
        file: 'WinterErdenet', region: 'エルデネト', label: 'ERDENET', sub: '湖をあとに、街のホテルへ',
        desc: ['キャンプで朝食をとり、エルデネトへ向かいます。', 'ホテルのお部屋で、ゆっくり暖まってください。'],
        photos: [['2c6fbd1e', 'エルデネトの街並みと広い空', 'center 80%'], ['42066185', 'エルデネトの文化宮殿', 'center 70%'], ['dcf73b0d', 'エルデネトの広場と街並み', 'center 70%']],
        meals: ['キャンプ食', '現地食', '現地食'], stay: HOTEL, place: '街の明かりに、ほっとする夜',
        lines: ['キャンプで朝食後、出発', '移動の途中で昼食', 'ホテルにチェックイン', '夕食'],
        icons: ['car', 'hotel'],
        note: SUMMER, tip: '車内は暖かく、外は氷点下。飲みものを用意して、こまめに水分をとりましょう。',
    },
    {
        file: 'WinterReturn', region: 'ウランバートル', label: 'ULAANBAATAR', sub: '冬の旅の、しめくくり',
        desc: ['ホテルで朝食をとり、ウランバートルへもどります。', '市内に着いたら、ツアーは終了です。'],
        photos: [['43f3ba6b', 'ガンダン寺が見える通り', 'center 55%']],
        meals: ['ホテル食', '現地食', '-'], place: '首都で迎える、旅の終わり',
        lines: ['ホテルで朝食後、出発', '昼食', 'ウランバートル市内に到着・解散'],
        icons: ['car'],
        note: SUMMER,
    },
];

/* ───────────── 틀(시안 KhuvsgulRiding PC 860 · 휴대폰 430 의 치수 그대로) ───────────── */
const PC = {
    w: 860, pad: '110px', h2: 50, subM: '24px 40px 0', sub: 21, descM: '10px 40px 0', desc: 18, photoM: 48, big: 360, small: 300, gap: 6,
    box: '60px 50px 64px', cols: '0.8fr 1.2fr', cgap: 40, lgap: 16, lpb: 20, label: 30, mealP: '18px 0', mealGap: 22, meal: 21, mealLh: 1.85,
    stayP: '20px 0', stayGap: 10, stayWrap: '', house: 24, stayLb: 16, stay: 21, chev: 18, popL: -74, popW: 340, popH: 170, popP: '18px 20px 20px', popT: 19, popD: 16, popN: 15,
    chipM: 14, chipG: 8, chipIG: 6, chipP: '8px 14px', chip: 16, chipSvg: 16,
    rpl: 40, lineL: 9, lineT: 26, dotT: 14, dot: 20, dotB: 5, name: 40, plM: 6, pl: 19, liM: 18, li: 21, liLh: 1.8,
    icM: 48, icG: '22px 18px', icW: 92, icIG: 10, ic: 72, icR: 22, icB: 3, icSvg: 34, icT: 16, icF: 600,
    fTop: 50, f1: 560, f2: 500, fx: 50, fb: 44, fT: 34, fTm: 12, fD: 20, gP: '36px 50px 0', gG: 14, gH: 380, gR: 18, gIn: 22, gT: 22, gap2: 36, wP: '0 50px', wT: 36, wH: 320,
    noteM: '16px 50px 0', note: 15, tipM: '30px 50px 0', tipP: '30px 36px', tipR: 20, tip: 19,
};
const M = {
    w: 430, pad: '55px', h2: 28, subM: '12px 20px 0', sub: 13, descM: '5px 20px 0', desc: 13, photoM: 24, big: 180, small: 150, gap: 3,
    box: '24px 14px 26px', cols: '0.85fr 1.15fr', cgap: 14, lgap: 8, lpb: 12, label: 17, mealP: '10px 0', mealGap: 10, meal: 13, mealLh: 1.9,
    stayP: '10px 0', stayGap: 6, stayWrap: '; flex-wrap:wrap', house: 17, stayLb: 12, stay: 15, chev: 14, popL: -4, popW: 260, popH: 130, popP: '14px 16px 16px', popT: 15, popD: 13, popN: 12,
    chipM: 6, chipG: 5, chipIG: 4, chipP: '5px 9px', chip: 12, chipSvg: 12,
    rpl: 22, lineL: 5, lineT: 16, dotT: 8, dot: 12, dotB: 3, name: 20, plM: 2, pl: 12, liM: 10, li: 13, liLh: 1.85,
    icM: 22, icG: '10px 2px', icW: 54, icIG: 6, ic: 42, icR: 14, icB: 2, icSvg: 20, icT: 10, icF: 600,
    fTop: 24, f1: 308, f2: 275, fx: 20, fb: 20, fT: 19, fTm: 6, fD: 13, gP: '16px 14px 0', gG: 8, gH: 190, gR: 12, gIn: 12, gT: 13, gap2: 16, wP: '0 14px', wT: 16, wH: 170,
    noteM: '10px 14px 0', note: 11, tipM: '16px 14px 0', tipP: '16px 18px', tipR: 12, tip: 13,
};

const img = ([id, alt, pos = 'center']) => (id
    ? `<img src="/_blob/${id}" alt="${alt}" style="position:absolute; inset:0; width:100%; height:100%; object-fit:cover; object-position:${pos}">`
    : `<div style="position:absolute; inset:0; display:flex; align-items:center; justify-content:center; background:#EEF0EF; color:#9A9A9A">[${alt}の写真]</div>`);
const LINE = 'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';

function photosHtml(s, z) {
    const [big, ...small] = s.photos;
    return `<div style="margin-top:${z.photoM}px"><div style="position:relative; height:${z.big}px; overflow:hidden; background:#EEF0EF">${img(big)}</div>${small.length
        ? `<div style="margin-top:${z.gap}px; display:grid; grid-template-columns:1fr 1fr; gap:${z.gap}px">${small.map(p => `<div style="position:relative; height:${z.small}px; overflow:hidden; background:#EEF0EF">${img(p)}</div>`).join('')}</div>` : ''}</div>`;
}
function stayHtml(t, z) {
    return `<div style="padding:${z.stayP}; border-bottom:1px solid #E6E8E7"><div style="display:flex; align-items:center; gap:${z.stayGap}px${z.stayWrap}"><svg width="${z.house}" height="${z.house}" viewBox="0 0 24 24" fill="none" stroke="#06C4A0" stroke-width="2" ${LINE}><path d="M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6"></path></svg><span style="font-size:${z.stayLb}px; font-weight:700; color:#9AA3A1; flex-shrink:0">宿泊</span><details class="stay-pop" style="position:relative"><summary aria-label="${t.name}の宿泊情報を見る" style="list-style:none; cursor:pointer; display:inline-flex; align-items:center; gap:6px; min-height:44px; font-size:${z.stay}px; font-weight:800; color:#1f1f1f">${t.name}<svg class="stay-chev" width="${z.chev}" height="${z.chev}" viewBox="0 0 24 24" fill="none" stroke="#029F85" stroke-width="2.4" ${LINE} style="transition:transform .2s"><path d="M6 9l6 6 6-6"></path></svg></summary><div style="position:absolute; z-index:5; left:${z.popL}px; top:calc(100% + 8px); width:${z.popW}px; box-sizing:border-box; border-radius:18px; overflow:hidden; background:#fff; box-shadow:0 12px 36px rgba(0,51,46,0.18)"><div style="position:relative; height:${z.popH}px; background:#EEF0EF"><img src="/_blob/${t.photo[0] ?? 'none'}" alt="${t.photo[1]}" style="position:absolute; inset:0; width:100%; height:100%; object-fit:cover"></div><div style="padding:${z.popP}"><div style="font-size:${z.popT}px; font-weight:800; color:#1f1f1f">${t.title}</div><div style="margin-top:8px; font-size:${z.popD}px; line-height:1.65; color:#6a6f6d">${t.desc}</div><div style="margin-top:12px; font-size:${z.popN}px; font-weight:700; color:#029F85">${t.note}</div></div></div></details></div>${t.chips.length ? `<div style="margin-top:${z.chipM}px; display:flex; flex-wrap:wrap; gap:${z.chipG}px">${t.chips.map(c => `<span style="display:inline-flex; align-items:center; gap:${z.chipIG}px; padding:${z.chipP}; border-radius:999px; background:#EFFEF9; font-size:${z.chip}px; font-weight:700; color:#029F85"><svg width="${z.chipSvg}" height="${z.chipSvg}" viewBox="0 0 24 24" fill="none" stroke="#029F85" stroke-width="2.6" ${LINE}><path d="M5 12l5 5 9-10"></path></svg>${c}</span>`).join('')}</div>` : ''}</div>`;
}
function dayHtml(s, z) {
    const meals = s.meals.map((m, i) => `<div style="display:flex; gap:${z.mealGap}px; font-size:${z.meal}px; line-height:${z.mealLh}"><span style="font-weight:800; color:#1f1f1f; flex-shrink:0; white-space:nowrap">${['朝食', '昼食', '夕食'][i]}</span><span style="color:#3a3a3a">${m}</span></div>`).join('');
    const icons = (s.icons ?? []).map(k => `<div style="display:flex; flex-direction:column; align-items:center; gap:${z.icIG}px; width:${z.icW}px"><div style="width:${z.ic}px; height:${z.ic}px; box-sizing:border-box; border-radius:${z.icR}px; border:${z.icB}px solid #06C4A0; background:#fff; display:flex; align-items:center; justify-content:center"><svg width="${z.icSvg}" height="${z.icSvg}" viewBox="0 0 24 24" fill="none" stroke="#06C4A0" stroke-width="1.7" ${LINE}>${ICON[k][1]}</svg></div><span style="font-size:${z.icT}px; font-weight:${z.icF}; color:#6a6f6d; text-align:center; line-height:1.3; letter-spacing:-0.03em">${ICON[k][0]}</span></div>`).join('');
    return `<div style="padding:${z.box}; background:#fff"><div style="display:grid; grid-template-columns:${z.cols}; gap:${z.cgap}px; align-items:start"><div><div style="display:flex; align-items:baseline; gap:${z.lgap}px; flex-wrap:wrap; padding-bottom:${z.lpb}px; border-bottom:1px solid #E6E8E7"><span style="font-family:Montserrat, sans-serif; font-size:${z.label}px; font-weight:800; color:#06C4A0; letter-spacing:-0.01em">${s.label}</span></div><div style="padding:${z.mealP}; border-bottom:1px solid #E6E8E7">${meals}</div>${s.stay ? stayHtml(s.stay, z) : ''}</div><div style="position:relative; padding-left:${z.rpl}px"><div aria-hidden="true" style="position:absolute; left:${z.lineL}px; top:${z.lineT}px; bottom:0; width:1.5px; background:#D5D9D8"></div><div aria-hidden="true" style="position:absolute; left:0; top:${z.dotT}px; width:${z.dot}px; height:${z.dot}px; box-sizing:border-box; border-radius:50%; border:${z.dotB}px solid #06C4A0; background:#fff"></div><div style="font-size:${z.name}px; line-height:1.25; font-weight:900; letter-spacing:-0.04em; color:#1f1f1f">${s.region}</div><div style="margin-top:${z.plM}px; font-size:${z.pl}px; font-weight:700; color:#6a6f6d">${s.place}</div><div style="margin-top:${z.liM}px; font-size:${z.li}px; line-height:${z.liLh}; color:#2b2b2b">${s.lines.map(l => `<div>${l}</div>`).join('')}</div></div></div>${icons ? `<div style="margin-top:${z.icM}px; display:flex; flex-wrap:wrap; justify-content:center; gap:${z.icG}">${icons}</div>` : ''}</div>`;
}
const featureHtml = (f, h, z) => `<div style="position:relative; height:${h}px; overflow:hidden; background:#17332F">${img(f.photo)}<div style="position:absolute; inset:0; background:linear-gradient(180deg, rgba(0,0,0,0) 35%, rgba(0,0,0,0.45) 62%, rgba(0,0,0,0.85) 100%)"></div><div style="position:absolute; left:${z.fx}px; right:${z.fx}px; bottom:${z.fb}px; color:#fff"><div style="font-size:${z.fT}px; line-height:1.35; font-weight:900; letter-spacing:-0.03em; text-shadow:0 2px 14px rgba(0,0,0,0.4)">${f.title}</div><div style="margin-top:${z.fTm}px; font-size:${z.fD}px; line-height:1.7; font-weight:500; color:rgba(255,255,255,0.92)">${f.text}</div></div></div>`;
function cardHtml(c, h, z) {
    const cap = (t, side) => (t ? `<div style="position:absolute; ${side}:${z.gIn}px; left:0; right:0; text-align:center; padding:0 8px; font-size:${z.gT}px; line-height:1.3; font-weight:800; color:#fff; text-shadow:0 2px 8px rgba(0,0,0,0.6)">${t}</div>` : '');
    return `<div style="position:relative; height:${h}px; border-radius:${z.gR}px; overflow:hidden; background:#EEF0EF">${img(c.photo)}<div style="position:absolute; inset:0; background:linear-gradient(180deg, rgba(0,0,0,0.25) 0%, rgba(0,0,0,0) 30%, rgba(0,0,0,0) 65%, rgba(0,0,0,0.35) 100%)"></div>${cap(c.top, 'top')}${cap(c.bottom, 'bottom')}</div>`;
}
function extrasHtml(s, z) {
    const out = [];
    if (s.feature) out.push(featureHtml(s.feature, z.f1, z));
    if (s.cards) out.push(`<div style="padding:${z.gP}; display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:${z.gG}px">${s.cards.map(c => cardHtml(c, z.gH, z)).join('')}</div>`);
    if (s.wide) out.push(`<div style="padding:${z.wP}; margin-top:${z.wT}px">${cardHtml(s.wide, z.wH, z)}</div>`);
    if (s.feature2) out.push(`<div style="height:${z.gap2}px"></div>`, featureHtml(s.feature2, z.f2, z));
    if (s.note) out.push(`<div style="margin:${z.noteM}; font-size:${z.note}px; color:#8A8F8D">${s.note}</div>`);
    if (s.tip) out.push(`<div style="margin:${z.tipM}; padding:${z.tipP}; border-radius:${z.tipR}px; background:#F7F7F5; text-align:center; font-size:${z.tip}px; line-height:1.7; color:#3a3a3a"><b style="color:#029F85">TIP</b> · ${s.tip}</div>`);
    return out.length ? `<div style="background:#fff; padding-top:${s.feature ? z.fTop : 0}px">${out.join('')}</div>` : '';
}
const board = (s, z) => `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><title>${s.region}</title></head><body><x-dc>
<helmet><style>
summary::-webkit-details-marker{display:none}
.stay-pop[open] .stay-chev{transform:rotate(180deg)}
div,span,h1,h2,h3,li,p{text-wrap:pretty}
</style></helmet>
<div style="width:${z.w}px; margin:0 auto; background:#fff; color:#2b2b2b; overflow:hidden; word-break:auto-phrase; line-break:strict">
<section style="background:#fff; padding:${z.pad} 0 0">
<h2 style="margin:0; text-align:center; font-size:${z.h2}px; font-weight:900; letter-spacing:-0.045em; color:#1f1f1f">${s.region}</h2>
<div style="margin:${z.subM}; text-align:center; font-size:${z.sub}px; font-weight:800; color:#1f1f1f">${s.sub}</div>
<div style="margin:${z.descM}; text-align:center; font-size:${z.desc}px; line-height:1.75; color:#6a6f6d">${s.desc.join(z === PC ? '<br>' : '')}</div>
${photosHtml(s, z)}
${dayHtml(s, z)}
${extrasHtml(s, z)}
</section>
<div style="height:${z.pad}"></div>
</div>
</x-dc></body></html>
`;

const dir = path.join(OUT, 'project', 'hovs-ja');
fs.mkdirSync(dir, { recursive: true });
for (const s of SCENES) {
    fs.writeFileSync(path.join(dir, `${s.file}.dc.html`), board(s, PC));
    fs.writeFileSync(path.join(dir, `${s.file}-m.dc.html`), board(s, M));
}
console.log(`보드 ${SCENES.length * 2}장 → ${dir}`);
