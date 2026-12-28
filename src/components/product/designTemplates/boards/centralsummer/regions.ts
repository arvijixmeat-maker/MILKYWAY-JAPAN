import type { SceneDay } from '../../scenes/types';
import type { DesignTemplateField } from '../../types';
import type { CourseDay, PlaceCard } from './facts';
import photoFile from './regionPhotos.json';

/**
 * 고비사막 · 홉스굴 · 승마 — 중앙몽골 공통 상세(pc.json · mobile.json)와 같은 배치에 글 · 사진 · 지도만 지역에 맞게 바꾼다(2026-12-23 오너 요청).
 *   고비    = 아티팩트 「고비사막 공통 (일본어)」 페이지의 글 · 사진 · 지도 그대로(상품마다 다른 방문지 · 숙소만 일정에서)
 *   홉스굴  = 고비와 같은 방식. 숙소(고급 게르 · 일반 게르) · 현지 출발 · 식사 · 체험은 상품 일정에서 가려낸다
 *   승마    = 일정에 장면이 없어 정해 둔 코스(RIDING_DAYS)를 쓴다
 * swaps 의 앞 글은 두 보드에 똑같이 들어 있어야 한다 — 시안 보드를 고치면 scripts/check-region-text.mjs 로 확인할 것.
 */
export type RegionId = 'gobi' | 'khuvsgul' | 'riding';
type Side = 'left' | 'right' | 'top' | 'bottom';
interface Stop { label: string[]; at: [number, number]; side: Side }
interface Activity { img: string; title: string; text: string }
/** 사진 칸 바꾸기: 설명(alt) · 사진 위치 */
interface Slot { alt?: string; pos?: string; key?: string }
export interface RegionView {
    days: CourseDay[];
    general: string;
    luxury: string;
    hotel: boolean;
    /** 첫날 호텔이 3성급인 상품(실속형) — 시안의 4성급 호텔 사진 · 이름을 쓰지 않는다 */
    hotel3?: boolean;
    opening: string;
    lead: string[];
    placesTitle: string;
    places: PlaceCard[];
    activities: Activity[];
    map: { view: string; stops: { stop: Stop; num: string }[]; path: [number, number][] };
    swaps: [string, string][];
    slots: Record<string, Slot>;
    /** 코스 목록의 동그라미 — 고비 시안은 숫자만 */
    plainNumber: boolean;
}

const IMG = '/img/region/';
/* ── 지역마다 다른 사진 칸 기본값 ── */
const GOBI: Record<string, string> = {
    ph_9884aa: '/img/central/common/8087c2-1080.webp',
    ph_8087c2: `${IMG}gobi-yol-walk-1400.webp`,
    ph_2ea288_brand: `${IMG}gobi-camp-1400.webp`,
    route_bg: `${IMG}gobi-route-1400.webp`,
    closing: `${IMG}gobi-closing-1400.webp`,
    r_baga: `${IMG}gobi-baga-1400.webp`,
    r_yolyn: `${IMG}gobi-yolyn-1400.webp`,
    r_khongor: `${IMG}gobi-khongor-1400.webp`,
    r_bayanzag: `${IMG}gobi-bayanzag-1400.webp`,
    r_redcliff: `${IMG}gobi-redcliff-1400.webp`,
    r_suvarga: `${IMG}gobi-suvarga-1400.webp`,
    r_camel: `${IMG}gobi-camel-1400.webp`,
    r_sled: `${IMG}gobi-sled-1080.webp`,
    r_horses: `${IMG}gobi-horses-1400.webp`,
    r_stroll: `${IMG}gobi-stroll-1400.webp`,
    r_duneroad: `${IMG}gobi-duneroad-1400.webp`,
    moment1: `${IMG}gobi-lookout-1400.webp`,
    moment2: `${IMG}gobi-valley-1400.webp`,
    moment4: `${IMG}gobi-bayanzag-1400.webp`,
    moment7: `${IMG}gobi-ice-1400.webp`,
    moment8: `${IMG}gobi-clifftop-1333.webp`,
    moment10: `${IMG}gobi-sunset-1400.webp`,
    // 아래는 모래언덕에 가지 않는 짧은 코스(現地発着 3泊4日 · 4泊5日)에만 쓰는 칸
    r_rocks: '/img/gobi/theme/rocks.webp',
    r_rocktop: '/img/gobi/theme/baga.webp',
    r_strata: '/img/gobi/theme/strata.webp',
    r_pink: '/img/gobi/theme/pinkstrata.webp',
    r_nightger: '/img/gobi/theme/nightger.webp',
    r_gers: `${IMG}steppe-gers-1400.webp`,
    r_ride: '/img/central/common/9884aa-860.webp',
    r_forest: '/img/central/common/forest-trail-rider-860.webp',
    r_flock: '/img/central/common/flock-860.webp',
    r_meadow: '/img/central/common/steppe-860.webp',
    r_resting: '/img/central/common/resting-860.webp',
    r_walk: '/img/central/common/steppe-walk-1400.webp',
};
const KHUVSGUL: Record<string, string> = {
    ph_9884aa: `${IMG}khuvsgul-flags-1400.webp`,
    ph_8087c2: `${IMG}khuvsgul-herd-1400.webp`,
    ph_2ea288_brand: `${IMG}khuvsgul-woodland-1400.webp`,
    ph_542bc9: `${IMG}khuvsgul-main-milkyway-1200.webp`,
    route_bg: `${IMG}khuvsgul-taiga-1354.webp`,
    closing: `${IMG}khuvsgul-flowers-1200.webp`,
    r_khushuur: '/api/images/designs/centralcommon/512594b3-16bdc714.webp',
    r_erdenet: `${IMG}khuvsgul-erdenet-palace-wide-1290.webp`,
    r_ub: '/api/images/designs/central/dd74beb9-bf21e900.webp',
    r_lake: `${IMG}khuvsgul-clearwater-1400.webp`,
    r_lake2: `${IMG}khuvsgul-hill-1400.webp`,
    r_terkhiin: `${IMG}khuvsgul-terkh-white-wide-1290.webp`,
    r_khorgo: `${IMG}khuvsgul-terkh-khorgo-wide-1290.webp`,
    r_shine: `${IMG}khuvsgul-shine-river-wide-1290.webp`,
    r_uran: `${IMG}khuvsgul-uran-top-1290.webp`,
    r_uran_in: `${IMG}khuvsgul-uran-crater-wide-1290.webp`,
    r_bulgan: `${IMG}khuvsgul-uran-valley-860.webp`,
    r_meadow: `${IMG}khuvsgul-river-steppe-860.webp`,
    r_saridag: `${IMG}khuvsgul-saridag-wide-1290.webp`,
    r_ridge: `${IMG}khuvsgul-ridge-1400.webp`,
    r_boat: `${IMG}khuvsgul-boat-1400.webp`,
    r_kayak: `${IMG}khuvsgul-kayak-560.webp`,
    r_riding: `${IMG}khuvsgul-horses-1350.webp`,
    r_reindeer: `${IMG}khuvsgul-reindeer-1349.webp`,
    r_fire: `${IMG}khuvsgul-fire-1400.webp`,
    moment1: `${IMG}khuvsgul-reindeer-pair-1400.webp`,
    moment2: `${IMG}khuvsgul-shore-718.webp`,
    moment3: `${IMG}khuvsgul-walk-1350.webp`,
    moment4: `${IMG}khuvsgul-grazing-1400.webp`,
    moment5: `${IMG}khuvsgul-tents-1350.webp`,
    moment6: `${IMG}khuvsgul-saddle-1350.webp`,
    moment7: `${IMG}khuvsgul-horses-1350.webp`,
    moment8: `${IMG}khuvsgul-rock-1253.webp`,
    moment10: `${IMG}khuvsgul-taiga-1354.webp`,
};
const RIDING: Record<string, string> = {
    ph_9884aa: `${IMG}riding-waving-900.webp`,
    ph_8087c2: `${IMG}riding-trail-1100.webp`,
    ph_2ea288_brand: `${IMG}steppe-gers-1400.webp`,
    ph_542bc9: `${IMG}khuvsgul-main-milkyway-1200.webp`,
    route_bg: `${IMG}riding-grazing-1400.webp`,
    closing: `${IMG}riding-family-1400.webp`,
    r_river: `${IMG}riding-river-1400.webp`,
    r_steppe: `${IMG}riding-orkhon-1400.webp`,
    r_leading: `${IMG}riding-leading-1400.webp`,
    moment3: `${IMG}riding-deel-rider-1400.webp`,
    moment5: `${IMG}sunset-trees-1400.webp`,
    moment6: `${IMG}riding-foal-1400.webp`,
};
export const REGION_PHOTOS: Record<RegionId, Record<string, string>> = { gobi: GOBI, khuvsgul: KHUVSGUL, riding: RIDING };
/** 상품별 표지 — 중앙몽골 4개까지 17개 상품이 모두 다른 사진(2026-12-23 오너 요청) */
export const COVERS = photoFile.covers as Record<string, string>;
export const coversOf = (ids: string[]): Record<string, Record<string, string>> => Object.fromEntries(ids.map((id) => [id, { cover: COVERS[id] }]));

/** 중앙몽골 사진 칸 목록 → 지역 목록: 바뀐 기본값 + 지역에만 있는 칸, 그 지역에서 쓰지 않는 칸은 뺀다 */
const UNUSED = ['ph_f22cfc', 'ph_3d70d0', 'ph_4dad1f', 'ph_320f32', 'ph_43e510', 'ph_1c2e0b', 'ph_statue'];
const USES: Record<RegionId, string[]> = {
    gobi: [],
    khuvsgul: ['ph_f22cfc', 'ph_4dad1f', 'ph_320f32', 'ph_43e510', 'ph_1c2e0b'],
    riding: ['ph_statue'],
};
export function regionFields(id: RegionId, base: DesignTemplateField[], cover: string): DesignTemplateField[] {
    const own = { ...REGION_PHOTOS[id], cover };
    const kept = base.filter((f) => !UNUSED.includes(f.key) || USES[id].includes(f.key))
        .map((f) => (own[f.key as keyof typeof own] ? { ...f, label: f.key === 'cover' ? '표지 사진' : '사진 — 지역 사진', default: own[f.key as keyof typeof own] } : f));
    const more = Object.keys(own).filter((k) => !base.some((f) => f.key === k))
        .map((k) => ({ ...base[0], key: k, label: `사진 — ${k.replace(/^r_/, '')}`, section: k.endsWith('_brand') ? '브랜드' : '여행지', default: own[k as keyof typeof own] }));
    return [...kept, ...more];
}

/* ── 일정 ── */
interface Day { n: number; id: string; title: string; desc: string; stay: string }
const nights = (days: Day[], kind: RegExp) => {
    const ns = days.filter((d) => kind.test(d.stay)).map((d) => d.n);
    return ns.length ? `${ns.join('・')}日目` : '';
};
const daysOf = (scene: SceneDay[] | null | undefined, sample: Omit<Day, 'n'>[]): Day[] => (scene?.length
    ? scene.map((d) => ({ id: d.sceneId ?? '', title: d.values.title ?? '', desc: d.values.desc ?? '', stay: d.values.stay ?? '' }))
    : sample).map((d, i) => ({ ...d, n: i + 1 }));

/* 지도 좌표(760×450) — routes/autoRoute.ts 의 project() 로 구한 자리. 서로 붙은 곳만 조금 벌림 */
const STOPS: Record<string, Stop> = {
    ub: { label: ['ウランバートル'], at: [436, 192], side: 'left' },
    terelj: { label: ['テレルジ'], at: [459, 180], side: 'right' },
    baga: { label: ['バガ・ガズリーン・', 'チョロー'], at: [424.6, 245.9], side: 'left' },
    yolyn: { label: ['ヨーリン・アム'], at: [380.7, 336], side: 'bottom' },
    khongor: { label: ['ホンゴリン・', 'エルス'], at: [340.1, 327], side: 'left' },
    bayanzag: { label: ['バヤンザグ'], at: [372.5, 314.9], side: 'top' },
    suvarga: { label: ['ツァガーン・', 'スヴァルガ'], at: [420.1, 299.2], side: 'right' },
    erdenet: { label: ['エルデネト'], at: [380.5, 154], side: 'top' },
    lake: { label: ['フブスグル湖'], at: [299, 87], side: 'right' },
    elsen: { label: ['ミニゴビ砂漠'], at: [370, 210.9], side: 'bottom' },
    tsenkher: { label: ['ツェンヘル温泉'], at: [327.3, 215.3], side: 'bottom' },
    terkhiin: { label: ['テルヒーン', 'ツァガーン湖'], at: [284.1, 182.1], side: 'bottom' },
    shine: { label: ['シネ・イデル'], at: [281, 156.5], side: 'right' },
    bulgan: { label: ['ボルガン'], at: [366, 168], side: 'bottom' },
    uran: { label: ['オラン・', 'トゴー火山'], at: [349, 155.5], side: 'left' },
    saridag: { label: ['ホリドル・', 'サリダグ'], at: [284, 104], side: 'bottom' },
    statue: { label: ['チンギスハーン像'], at: [456.5, 197.5], side: 'bottom' },
};
/** 장면 → 지도에 찍는 곳. 뒤에 ~ 가 붙은 곳은 지나가기만(번호 없음) */
const AT: Record<string, string[]> = {
    'central-ulaanbaatar': ['ub'], 'central-terelj': ['terelj'],
    'gobi-baga-gazriin': ['baga'], 'gobi-yolyn-am': ['yolyn'], 'gobi-khongoryn-els': ['khongor'], 'gobi-bayanzag': ['bayanzag'],
    'gobi-bayanzag-tsagaan': ['bayanzag', 'suvarga'], 'gobi-tsagaan-suvarga': ['suvarga'],
    'cs-gobi-khongor-stay': ['khongor'], 'cs-gobi-ub-goal': ['ub'],
    'cs-khuvsgul-erdenet': ['erdenet'], 'cs-khuvsgul-erdenet-return': ['erdenet'], 'cs-khuvsgul-erdenet-train': ['erdenet'], 'cs-khuvsgul-reindeer-train': ['erdenet'],
    'cs-khuvsgul-lake-kayak': ['lake'], 'cs-khuvsgul-boat-riding': ['lake'], 'cs-khuvsgul-lake-boat': ['lake'], 'cs-khuvsgul-riding-khorkhog': ['lake'],
    'cs-khuvsgul-terelj-arrive': ['terelj'], 'cs-khuvsgul-terelj-day': ['terelj'], 'cs-khuvsgul-ub-return': ['ub'],
    'cs-khuvsgul-train-terelj-airport': ['ub~', 'terelj'],
    'cs-khuvsgul-local-elsen': ['elsen'], 'cs-khuvsgul-lake-stay': ['lake'], 'cs-khuvsgul-ub-goal': ['ub'],
    'cs-khuvsgul-elsen-arrive': ['elsen'], 'cs-khuvsgul-elsen-tsenkher': ['elsen', 'tsenkher'], 'central-tsenkher': ['tsenkher'],
    'cs-khuvsgul-terkhiin': ['terkhiin'], 'cs-khuvsgul-shine-ider': ['shine'],
    'cs-khuvsgul-bulgan-arrive': ['bulgan'], 'cs-khuvsgul-bulgan-uran': ['uran'], 'cs-khuvsgul-uran-buusiilei': ['uran'], 'cs-khuvsgul-khoridol-saridag': ['saridag'],
};
function mapOf(days: Day[], view: string, startUb: boolean): RegionView['map'] {
    // 온천 코스는 아래에 첸헤르 온천 이름이 있어 미니고비 이름을 오른쪽에
    const stopOf = (p: string): Stop => (p === 'elsen' && days.some((d) => AT[d.id]?.includes('tsenkher')) ? { ...STOPS[p], side: 'right' } : STOPS[p]);
    const seq = days.flatMap((d) => {
        const ps = AT[d.id] ?? (/ウランバートル/.test(d.title) ? ['ub'] : []);
        return ps.map((p) => ({ p: p.replace('~', ''), n: p.endsWith('~') ? 0 : d.n }));
    });
    if (startUb) seq.unshift({ p: 'ub', n: 0 });
    const ids = [...new Set(seq.map((s) => s.p))];
    const stops = ids.map((p) => ({
        stop: stopOf(p),
        num: [...new Set(seq.filter((s) => s.p === p && s.n).map((s) => s.n))].join('・') || '発',
    }));
    return { view, stops, path: seq.filter((s, i) => i === 0 || s.p !== seq[i - 1].p).map((s) => STOPS[s.p].at) };
}

/* ── 모든 지역 공통 ── */
/** 게르 안 샤워가 없는 상품(일반 게르만) */
const NO_LUX: [string, string][] = [
    ['シャワー・トイレ付きの<br>高級ゲルに宿泊', '旅行者キャンプで味わう<br>伝統のゲル泊'],
    ['草原の真ん中でも温かいシャワー。<br>トイレの心配もなく眠れます。', '遊牧民の暮らしを感じられる伝統ゲルに、<br>ご一行だけで泊まります。'],
    ['冷たいシャワーと簡易トイレ', '知らない人との相部屋'],
    ['お湯・トイレの不安', '相部屋の不安'],
    ['高級ゲルの中に温水<br>', '移動も宿泊も<br>'],
    ['シャワーと洋式トイレ', 'ご一行だけです'],
    ['シャワー付きのゲル、ご一行だけの専用車、', '伝統のゲル、ご一行だけの専用車、'],
    ['data-on="b"', 'data-on="a"'],
];
/** 홉스굴만 고급 게르인 現地発着ツアー — 모든 밤에 샤워가 있다고 읽히지 않게 */
const LAKE_LUX: [string, string][] = [
    ['シャワー・トイレ付きの<br>高級ゲルに宿泊', 'フブスグル湖では<br>高級ゲルか木造ロッジに宿泊'],
    ['草原の真ん中でも温かいシャワー。<br>トイレの心配もなく眠れます。', '湖畔の高級ゲルは、シャワーとトイレ付き。<br>移動の疲れをゆっくり癒やせます。'],
    ...NO_LUX.slice(2, 7),
];
/** 現地発着ツアー — 공항 픽업이 없으므로 */
const LOCAL_SWAPS: [string, string][] = [['宿・食事・空港送迎まで<br>', '宿・食事・専用車まで<br>'], ['往復1回無料', '初日朝の合流・最終日のお送り']];
const NO_SHABU: [string, string][] = [['しゃぶしゃぶ', 'ホーショール'], ['羊肉と野菜をあっさりと', 'モンゴルの揚げ餃子']];
const GEN_NOTE = '※ ツェンヘル温泉など高級ゲルのない地域では、<br>一般ゲルまたは木造ハウスでのご宿泊です。';
const UB_DAY = { text: '空港でガイドと合流し、市内のホテルでゆっくり休みます。', img: 'ph_7db729', pos: '50% 40%' };
const AIRPORT_DAY = { title: 'チンギスハーン空港', text: '朝食後に空港へ移動し、旅を締めくくります。', img: 'ph_1024ad', pos: '60% 60%' };
const COVER_TINT: [string, string] = ['rgba(0,26,42,.46) 36%,rgba(0,26,42,.18) 52%', 'rgba(0,26,42,.62) 34%,rgba(0,26,42,.34) 52%'];
const REVIEW: [string, string] = ['韓国公式サイトの中央モンゴル口コミを抜粋・翻訳', '韓国公式サイトの中央モンゴルツアー口コミを抜粋・翻訳'];
const TERELJ_CARD: PlaceCard = { title: 'テレルジ国立公園', text: '亀岩と草原、川の風景', img: 'ph_601ef6', pos: '50% 50%' };

/* ── 고비 ── */
const GOBI_AT: Record<string, { text: string; img: string; pos: string }> = {
    'gobi-baga-gazriin': { text: '花崗岩の岩山を歩き、キャンプファイヤーと星空を。', img: 'r_baga', pos: '50% 50%' },
    'gobi-yolyn-am': { text: '「鷲の谷」を乗馬と徒歩で探検し、夕食はホルホグ。', img: 'r_yolyn', pos: '40% 80%' },
    'gobi-khongoryn-els': { text: '大砂丘でフタコブラクダ乗りと砂滑りを。', img: 'r_khongor', pos: '50% 50%' },
    'gobi-bayanzag': { text: '夕日に赤く燃える断崖を歩きます。', img: 'r_bayanzag', pos: '60% 50%' },
    'gobi-bayanzag-tsagaan': { text: '赤い断崖を歩き、グランドキャニオンのような白い断崖の谷へ。', img: 'r_suvarga', pos: '50% 60%' },
    'gobi-tsagaan-suvarga': { text: 'グランドキャニオンのような白い断崖の谷を歩きます。', img: 'r_suvarga', pos: '50% 60%' },
    'central-terelj': { text: '亀岩とアリヤバル寺院を巡り、草原で乗馬を。', img: 'ph_601ef6', pos: '50% 50%' },
    'cs-gobi-khongor-stay': { text: '移動のない一日。大砂丘に登り、砂滑りと夕日を。', img: 'r_duneroad', pos: '50% 60%' },
    'cs-gobi-ub-goal': { text: 'しゃぶしゃぶの昼食と市内観光のあと、お送りします。', img: 'ph_7db729', pos: '50% 40%' },
};
const GOBI_CARDS: [string, PlaceCard][] = [
    ['khongor', { title: 'ホンゴリン・エルス', text: '長さ約100km、高さ最大300mの砂丘', img: 'r_khongor', pos: '50% 60%' }],
    ['yolyn', { title: 'ヨーリン・アム', text: '夏も氷が残る「鷲の谷」', img: 'r_yolyn', pos: '50% 70%' }],
    ['bayanzag', { title: 'バヤンザグ', text: '夕日に赤く燃える断崖', img: 'r_redcliff', pos: '50% 50%' }],
    ['suvarga', { title: 'ツァガーン・スヴァルガ', text: '「モンゴルのグランドキャニオン」と呼ばれる白い断崖', img: 'r_suvarga', pos: '50% 60%' }],
    ['baga', { title: 'バガ・ガズリーン・チョロー', text: '草原にそびえる花崗岩', img: 'r_baga', pos: '50% 50%' }],
    ['terelj', TERELJ_CARD],
];
const scenes = (list: [string, string, string][]) => list.map(([id, title, stay]) => ({ id, title, desc: '', stay }));
const GOBI_SAMPLE = scenes([
    ['central-ulaanbaatar', 'ウランバートル', '4つ星ホテル'], ['gobi-baga-gazriin', 'バガ・ガズリーン・チョロー', '一般ゲル'], ['gobi-yolyn-am', 'ヨーリン・アム', '高級ゲル'],
    ['gobi-khongoryn-els', 'ホンゴリン・エルス', '高級ゲル'], ['gobi-bayanzag', 'バヤンザグ', '高級ゲル'], ['central-terelj', 'テレルジ国立公園', '高級ゲル'], ['central-airport', '空港', ''],
]);
/** 코스 소개 글 — 짧은 코스(모래언덕 없음)는 가는 곳만 적는다 */
function gobiCourse(visits: Set<string>, local: boolean): Pick<RegionView, 'opening' | 'lead' | 'placesTitle'> {
    if (visits.has('khongor')) {
        return {
            opening: '渓谷から砂漠まで、',
            lead: ['渓谷の乗馬から、砂丘のラクダ・トレッキングまで。', local ? '白い断崖・渓谷・砂丘・赤い断崖・岩山を順にめぐります。' : '岩山・渓谷・砂漠・赤い断崖を順にめぐります。'],
            placesTitle: '砂丘、渓谷、そして赤い断崖',
        };
    }
    return visits.has('yolyn')
        ? { opening: '断崖から渓谷まで、', lead: ['白い断崖の谷歩きから、「鷲の谷」の乗馬まで。', '断崖・渓谷・岩山・草原を順にめぐります。'], placesTitle: '渓谷、断崖、そして草原' }
        : { opening: '断崖から草原まで、', lead: ['白い断崖の谷歩きから、草原の乗馬まで。', '断崖・岩山・草原を順にめぐります。'], placesTitle: '断崖、岩山、そして草原' };
}
/** 모래언덕 · 바양작에 가지 않는 코스는 그곳 사진을 쓰지 않는다 */
const noDuneSlots = (yolyn: boolean): Record<string, Slot> => ({
    ph_9884aa: { key: 'r_ride', alt: '草原で馬に乗り手を振るグループ', pos: '50% 74%' },
    ph_2ea288_brand: { key: 'r_gers', alt: '草原に並ぶゲル', pos: '80% 50%' },
    route_bg: { key: 'r_strata', pos: '50% 60%' }, closing: { key: 'r_walk', alt: '草原を歩く遊牧民', pos: '50% 60%' },
    ph_542bc9: { key: 'r_nightger', alt: 'ゲルの前から見上げる天の川' },
    moment1: { key: 'r_pink', alt: '薄紅と赤が混ざり合う地層', pos: '50% 60%' }, moment3: { key: 'r_forest', alt: '森の道を行く騎馬の旅人' },
    moment4: { key: 'r_flock', alt: '川辺で草をはむ羊の群れ' }, moment5: { key: 'r_meadow', alt: '岩山のふもとに広がる草原とゲル' },
    moment6: { key: 'r_resting', alt: '森のそばの草原でくつろぐ馬' }, moment8: { key: 'r_strata', alt: '地層が重なるツァガーン・スヴァルガ', pos: '80% 50%' },
    ...(yolyn ? {} : {
        ph_8087c2: { key: 'r_rocktop', alt: '岩の上から草原を見渡す旅人たち', pos: '55% 50%' },
        moment2: { key: 'r_rocks', alt: '風が削った花崗岩の岩山' }, moment7: { key: 'r_baga', alt: '青空の下の花崗岩の岩山', pos: '50% 50%' },
    }),
});
function gobi(scene: SceneDay[] | null | undefined): RegionView {
    const src = daysOf(scene, GOBI_SAMPLE);
    const visits = new Set(src.flatMap((d) => AT[d.id] ?? []));
    // 現地発着ツアー — 1일차 아침에 숙소에서 출발(첫날 호텔 · 공항 픽업 없음)
    const local = !src.some((d) => d.id === 'central-ulaanbaatar');
    const dunes = visits.has('khongor');
    const days = src.map((d): CourseDay => {
        const base = { n: d.n, place: null, stay: d.stay };
        if (d.id === 'central-airport') return { ...base, ...AIRPORT_DAY };
        if (d.n === 1 && !local) return { ...base, title: d.title, ...UB_DAY };
        const at = GOBI_AT[d.id];
        return { ...base, title: d.title, text: at?.text ?? '市内観光とショッピング。夕食はしゃぶしゃぶです。', img: at?.img ?? 'ph_7db729', pos: at?.pos ?? '50% 40%' };
    });
    return {
        days, general: local ? nights(src, /一般ゲル/) : 'バガ・ガズリーン・チョロー', luxury: local ? nights(src, /高級ゲル/) : 'ゴビの旅行者キャンプ', hotel: !local,
        ...gobiCourse(visits, local),
        places: GOBI_CARDS.filter(([p]) => visits.has(p)).map(([, c]) => c),
        activities: [
            ...(dunes ? [
                { img: 'r_camel', title: 'ラクダ・トレッキング', text: 'フタコブラクダとのんびり' },
                { img: 'r_sled', title: '砂滑り', text: '大砂丘を一気に' },
            ] : [
                { img: 'r_suvarga', title: '断崖の谷歩き', text: '白い地層のあいだへ' },
                { img: 'r_rocks', title: '岩山歩き', text: '花崗岩の丘をのんびり' },
            ]),
            !visits.has('yolyn') ? { img: 'r_ride', title: '草原の乗馬', text: '果てしない草原を馬と' } : { img: 'r_horses', title: '渓谷の乗馬', text: '「鷲の谷」を馬と' },
            { img: 'r_stroll', title: '夕焼け散歩', text: 'オレンジ色に染まる時間' },
            { img: 'ph_379453', title: 'キャンプファイヤー', text: '星空の下で火を囲んで' },
        ],
        map: mapOf(src, '235 146 338 222', local),
        swaps: [
            COVER_TINT, REVIEW,
            ['MILKY WAY SUMMER ADVENTURE', 'MILKY WAY GOBI ADVENTURE'], ['モンゴリア銀河の夏旅', 'モンゴリア銀河のゴビ旅'],
            ['中央モンゴルを<br>', 'ゴビ砂漠を<br>'], ['NEW SUMMER ROUTE', 'GOBI ROUTE'], ['夏のルートを一目で', 'ゴビのルートを一目で'],
            ['中央モンゴルで出会う景色', 'ゴビ砂漠で出会う景色'],
            ['rgba(0,40,36,.7),rgba(0,40,36,.58) 55%,rgba(0,40,36,.7)', 'rgba(0,40,36,.74),rgba(0,40,36,.56) 55%,rgba(0,40,36,.5)'],
            [GEN_NOTE, `${local ? '※ 1日目の朝9時〜10時、ガイドがご滞在先へお迎えにあがります。<br>朝8時〜10時に着く便なら、空港で合流してそのまま出発できます。<br>それ以外の便の方は、前日までにご到着ください。<br>' : ''}※ バガ・ガズリーン・チョローは一般ゲルでのご宿泊です。`],
            ...(local ? LOCAL_SWAPS : []),
        ],
        slots: {
            ph_9884aa: { alt: '砂丘でラクダに乗り手を振るグループ', pos: '50% 74%' }, ph_8087c2: { alt: 'ヨーリン・アム渓谷へ歩く旅行者', pos: '50% 82%' },
            ph_2ea288_brand: { alt: '砂丘のふもとのゲル', pos: '70% 88%' }, route_bg: { pos: '50% 60%' }, closing: { alt: '雲の下に広がるホンゴリン・エルス', pos: '50% 50%' },
            moment1: { alt: 'バヤンザグの断崖に立つ旅行者', pos: '24% 60%' }, moment2: { alt: '緑の谷を歩く旅行者' }, moment4: { alt: '青空の下のバヤンザグ', pos: '40% 60%' },
            moment7: { alt: 'ヨーリン・アム渓谷の氷', pos: '78% 50%' }, // 절벽 사진은 차강 소브라가 — 그곳에 가지 않는 상품은 모래언덕 길
            moment8: visits.has('suvarga') ? { alt: '断崖の先で両手を上げる旅行者', pos: '50% 34%' } : { key: 'r_duneroad', alt: '砂丘へ続く草の道', pos: '50% 60%' }, moment10: { alt: '夕焼けの前に立つ二人', pos: '40% 60%' },
            ...(dunes ? {} : noDuneSlots(visits.has('yolyn'))),
        },
        plainNumber: true,
    };
}

/* ── 홉스굴 ── */
const KH_IMG: Record<string, [string, string]> = {
    'cs-khuvsgul-erdenet': ['r_erdenet', '50% 60%'], 'cs-khuvsgul-erdenet-return': ['r_meadow', '50% 60%'], 'cs-khuvsgul-erdenet-train': ['r_erdenet', '50% 60%'], 'cs-khuvsgul-reindeer-train': ['r_reindeer', '70% 60%'],
    'cs-khuvsgul-lake-kayak': ['r_lake', '50% 50%'], 'cs-khuvsgul-boat-riding': ['r_boat', '50% 60%'], 'cs-khuvsgul-lake-boat': ['r_boat', '50% 60%'], 'cs-khuvsgul-riding-khorkhog': ['r_riding', '50% 60%'],
    'cs-khuvsgul-terelj-arrive': ['ph_601ef6', '50% 50%'], 'cs-khuvsgul-terelj-day': ['ph_601ef6', '50% 50%'], 'cs-khuvsgul-train-terelj-airport': ['ph_601ef6', '50% 50%'],
    'cs-khuvsgul-local-elsen': ['ph_43e510', '60% 60%'], 'cs-khuvsgul-lake-stay': ['r_lake2', '50% 60%'], 'cs-khuvsgul-ub-goal': ['r_ub', '50% 60%'],
    'cs-khuvsgul-ub-return': ['r_ub', '50% 60%'], 'cs-khuvsgul-elsen-arrive': ['ph_43e510', '60% 60%'], 'cs-khuvsgul-elsen-tsenkher': ['ph_1c2e0b', '50% 60%'], 'central-tsenkher': ['ph_f22cfc', '50% 70%'],
    'cs-khuvsgul-terkhiin': ['r_terkhiin', '50% 60%'], 'cs-khuvsgul-shine-ider': ['r_shine', '50% 60%'], 'cs-khuvsgul-bulgan-arrive': ['r_bulgan', '50% 60%'], 'cs-khuvsgul-bulgan-uran': ['r_uran', '50% 60%'],
    'cs-khuvsgul-uran-buusiilei': ['r_uran', '50% 60%'], 'cs-khuvsgul-buusiilei-trek': ['r_meadow', '50% 60%'], 'cs-khuvsgul-khoridol-saridag': ['r_saridag', '50% 50%'],
};
const KH_CARD: Record<string, PlaceCard> = {
    lake: { title: 'フブスグル湖', text: '「モンゴルの青い真珠」と呼ばれる澄んだ湖', img: 'r_lake2', pos: '50% 60%' },
    reindeer: { title: 'トナカイの遊牧民', text: '森でトナカイと暮らす人々', img: 'r_reindeer', pos: '78% 50%' },
    terelj: TERELJ_CARD,
    erdenet: { title: 'エルデネト', text: '銅山とともに育った北の街', img: 'r_erdenet', pos: '50% 60%' },
    elsen: { title: 'ミニゴビ砂漠', text: 'エルセンタサルハイの砂丘', img: 'ph_320f32', pos: '50% 60%' },
    tsenkher: { title: 'ツェンヘル温泉', text: '森に湧く天然温泉', img: 'ph_4dad1f', pos: '50% 60%' },
    terkhiin: { title: 'テルヒーンツァガーン湖', text: '噴火で生まれた白い湖', img: 'r_terkhiin', pos: '50% 60%' },
    shine: { title: 'シネ・イデル', text: '草原と川に沿った小さな村', img: 'r_shine', pos: '50% 60%' },
    uran: { title: 'オラン・トゴー火山', text: '眠りについた草原の火山', img: 'r_uran', pos: '50% 80%' },
    saridag: { title: 'ホリドル・サリダグ', text: '国が守る北の山脈', img: 'r_saridag', pos: '50% 50%' },
};
const KH_DO: Record<string, Activity> = {
    kayak: { img: 'r_kayak', title: 'カヤック', text: '澄んだ湖をゆっくりと' },
    boat: { img: 'r_boat', title: '湖上のボート', text: '湖の風を受けて' },
    riding: { img: 'r_riding', title: '湖畔の乗馬', text: '湖のそばの草原を馬と' },
    reindeer: { img: 'ph_8087c2', title: 'トナカイの遊牧民訪問', text: 'トナカイと暮らす家族を訪ねて' },
    fire: { img: 'r_fire', title: 'キャンプファイヤー', text: '湖畔の夜は火を囲んで' },
    camel: { img: 'ph_1c2e0b', title: 'ラクダ乗り', text: '砂漠のそばをのんびり' },
    hotspring: { img: 'ph_4dad1f', title: '森の温泉', text: '天然温泉で温まる夜' },
    khorgo: { img: 'r_khorgo', title: '火山トレッキング', text: '火山ホルゴの頂へ' },
    uran: { img: 'r_uran_in', title: '火山トレッキング', text: 'オラン・トゴーの火口へ' },
    trek: { img: 'r_ridge', title: '秘境トレッキング', text: 'ホリドル・サリダグの山脈へ' },
};
interface Kind { opening: string; does: string; via: string; title: string; cards: string[]; act: string[]; view: string }
const KH_KIND: Record<'lake' | 'stay' | 'grand' | 'mini' | 'hotspring' | 'trek', Kind> = {
    lake: { opening: '青い湖から草原まで、', does: '湖のカヤックとボート、湖畔の乗馬、トナカイの遊牧民まで。', via: 'エルデネト・フブスグル湖・テレルジ', title: '湖、森、そして草原', cards: ['lake', 'reindeer', 'terelj', 'erdenet'], act: ['kayak', 'boat', 'riding', 'reindeer', 'fire'], view: '262 52 246 161.6' },
    // 現地発着ツアー(2026-12-28) — 테를지에 가지 않는 코스는 카드와 글에서 테를지를 뺀다(아래 khuvsgul)
    stay: { opening: '青い湖のほとりで、', does: '湖のカヤックとボート、湖畔の乗馬、トナカイの遊牧民まで。', via: 'エルデネト・フブスグル湖・テレルジ', title: '湖、森、そしてトナカイ', cards: ['lake', 'reindeer', 'erdenet', 'terelj'], act: ['kayak', 'boat', 'riding', 'reindeer', 'fire'], view: '262 52 246 161.6' },
    grand: { opening: '砂丘から青い湖まで、', does: '砂丘のラクダから、火山トレッキング、湖のカヤックまで。', via: 'ミニゴビ・テルヒーンツァガーン湖・フブスグル湖・テレルジ', title: '砂丘、火山、そして青い湖', cards: ['lake', 'terkhiin', 'elsen', 'shine', 'reindeer', 'terelj'], act: ['camel', 'khorgo', 'kayak', 'reindeer', 'fire'], view: '243 63 268 176' },
    mini: { opening: '砂漠から青い湖まで、', does: '砂丘のラクダから、火山トレッキング、湖のカヤックと乗馬まで。', via: 'ミニゴビ・オラン・トゴー・フブスグル湖・テレルジ', title: '砂丘、火山、そして青い湖', cards: ['lake', 'elsen', 'uran', 'terelj'], act: ['camel', 'uran', 'kayak', 'riding', 'reindeer'], view: '252 66 258 169.5' },
    hotspring: { opening: '温泉から青い湖まで、', does: '森の天然温泉から、火山トレッキング、湖のボートと乗馬まで。', via: 'ツェンヘル温泉・テルヒーンツァガーン湖・フブスグル湖・テレルジ', title: '温泉、火山、そして青い湖', cards: ['lake', 'terkhiin', 'tsenkher', 'elsen', 'shine', 'terelj'], act: ['camel', 'hotspring', 'khorgo', 'boat', 'riding'], view: '243 63 268 176' },
    trek: { opening: '火山から青い湖まで、', does: '火山と山脈のトレッキングから、湖のカヤックと乗馬まで。', via: 'オラン・トゴー・ホリドル・サリダグ・フブスグル湖・テレルジ', title: '火山、山脈、そして青い湖', cards: ['lake', 'uran', 'saridag', 'terelj'], act: ['uran', 'trek', 'kayak', 'riding', 'reindeer'], view: '252 52 258 169.5' },
};
const KH_SAMPLE = scenes([
    ['central-ulaanbaatar', 'ウランバートル', '4つ星ホテル'], ['cs-khuvsgul-erdenet', 'エルデネト', '4つ星ホテル'], ['cs-khuvsgul-lake-kayak', 'フブスグル湖', '高級ゲル'],
    ['cs-khuvsgul-boat-riding', 'フブスグル湖', '高級ゲル'], ['cs-khuvsgul-erdenet-return', 'エルデネト', '4つ星ホテル'], ['cs-khuvsgul-terelj-arrive', 'テレルジ国立公園', '高級ゲル'], ['central-airport', '空港', ''],
]);
function khuvsgul(scene: SceneDay[] | null | undefined): RegionView {
    const src = daysOf(scene, KH_SAMPLE);
    const has = (id: string) => src.some((d) => d.id === id);
    const visits = new Set(src.flatMap((d) => AT[d.id] ?? []));
    const base = KH_KIND[visits.has('tsenkher') ? 'hotspring' : visits.has('saridag') ? 'trek' : visits.has('elsen') ? (visits.has('terkhiin') ? 'grand' : 'mini') : has('cs-khuvsgul-lake-stay') ? 'stay' : 'lake'];
    const kind = visits.has('terelj') ? base : { ...base, via: base.via.replace('・テレルジ', ''), cards: base.cards.filter((c) => c !== 'terelj' && (c !== 'reindeer' || !visits.has('elsen'))) };
    // 1일차 아침에 출발하는 상품(공항 픽업 · 첫날 호텔 없음)
    const local = !has('central-ulaanbaatar');
    const khorkhog = has('cs-khuvsgul-terelj-arrive') || has('cs-khuvsgul-terelj-day') || has('cs-khuvsgul-riding-khorkhog') || has('cs-khuvsgul-ub-goal'); // 現地発着ツアー는 모두 한 번씩 허르헉
    const shabu = !local || has('cs-khuvsgul-ub-return') || has('cs-khuvsgul-ub-goal'); // 공항 픽업 상품은 도착일 저녁이 샤브샤브(19시까지 도착)
    const hotel3 = src.some((d) => d.id === 'central-ulaanbaatar' && /3つ星/.test(d.stay));
    const luxury = nights(src, /高級ゲル/);
    const hotels = src.filter((d) => /エルデネト/.test(d.title) && /ホテル/.test(d.stay));
    const ubBack = src.find((d) => d.id === 'cs-khuvsgul-ub-return' && /ホテル/.test(d.stay));
    const stays = [src.some((d) => /丸太ロッジ/.test(d.stay)) && '丸太ロッジ', src.some((d) => /テント/.test(d.stay)) && 'テント'].filter(Boolean) as string[];
    // 現地発着ツアー — 홉스굴은 고급 게르 또는 목조 로지, 다른 지역은 일반 게르 · 통나무집
    const mixed = local && !!luxury;
    const lakeNights = nights(src.filter((d) => AT[d.id]?.includes('lake')), /高級ゲル/);
    const train = src.find((d) => /夜行列車/.test(d.stay));
    const localNight = [
        mixed && lakeNights && `${lakeNights}のフブスグル湖は、高級ゲルまたは木造ロッジです。`,
        stays.length > 0 && `${stays.join('や')}に泊まる日があります。`,
        hotels.length > 0 && `${hotels.map((d) => d.n).join('・')}日目は、エルデネト市内のホテルに泊まります。`,
        train && `${train.n}日目の夜は、エルデネトから夜行列車でウランバートルへ戻ります。`,
    ].filter(Boolean).join('<br>');
    const days = src.map((d): CourseDay => {
        const base = { n: d.n, place: null, stay: d.stay };
        if (d.id === 'central-airport' || d.id === 'cs-khuvsgul-hotel-airport') return { ...base, ...AIRPORT_DAY };
        if (d.id === 'central-ulaanbaatar') return { ...base, title: d.title, ...UB_DAY, ...(hotel3 ? { img: 'r_ub', pos: '50% 60%' } : {}) };
        const [img, pos] = KH_IMG[d.id] ?? ['r_meadow', '50% 60%'];
        return { ...base, title: d.title, text: d.desc, img, pos };
    });
    const note = local
        ? `※ 1日目の朝9時〜10時、ガイドがご滞在先へお迎えにあがります。<br>朝8時〜10時に着く便なら、空港で合流してそのまま出発できます。<br>それ以外の便の方は、前日までにご到着ください。<br>${localNight}`
        : hotels.length ? `※ エルデネトは市街地のため、${hotels.map((d) => d.n).join('・')}日目は<br>市内の${hotels[0].stay}でのご宿泊です。${ubBack ? `<br>${ubBack.n}日目はウランバートルの${ubBack.stay}に泊まります。` : ''}` : '';
    const swaps: [string, string][] = [
        COVER_TINT, REVIEW,
        ['MILKY WAY SUMMER ADVENTURE', 'MILKY WAY KHUVSGUL ADVENTURE'], ['モンゴリア銀河の夏旅', 'モンゴリア銀河の湖の旅'],
        ['中央モンゴルを<br>', 'フブスグル湖を<br>'], ['NEW SUMMER ROUTE', 'KHUVSGUL ROUTE'], ['夏のルートを一目で', '湖へのルートを一目で'],
        ['中央モンゴルで出会う景色', 'モンゴル北部で出会う景色'],
    ];
    swaps.push([GEN_NOTE, note]);
    if (!luxury) swaps.push(...NO_LUX);
    if (mixed) swaps.push(...LAKE_LUX);
    if (!shabu) swaps.push(...NO_SHABU);
    if (!khorkhog) {
        swaps.push(['大切なお客様をもてなす遊牧民の料理。<br>羊肉とじゃがいもを熱した石で蒸し上げます。', '刻んだ羊肉や牛肉を小麦粉の皮で包み、<br>蒸し上げたモンゴルの定番料理です。'],
            ['ツアー特別食', 'モンゴルの定番'], ['ホルホグ', 'ボーズ']);
    }
    if (local) swaps.push(...LOCAL_SWAPS);
    return {
        days, general: nights(src, /一般ゲル/), luxury, hotel: !local, hotel3,
        opening: kind.opening, lead: [kind.does, `${kind.via}を${src.length}日間で。`],
        placesTitle: kind.title, places: kind.cards.map((c) => KH_CARD[c]), activities: kind.act.map((a) => KH_DO[a]),
        map: mapOf(src, kind.view, local),
        swaps,
        slots: {
            ph_9884aa: { alt: 'フブスグル湖の船着き場', pos: '50% 60%' }, ph_8087c2: { alt: 'トナカイの群れへ歩く旅行者とガイド', pos: '50% 60%' },
            ph_2ea288_brand: { alt: '森に囲まれたフブスグル湖', pos: '50% 60%' }, ph_542bc9: { alt: 'ゲルの上に広がる天の川' }, route_bg: { pos: '50% 60%' }, closing: { alt: '花の咲く北の山なみ', pos: '50% 60%' },
            moment1: { alt: 'トナカイの親子', pos: '40% 60%' }, moment2: { alt: 'フブスグル湖の岸辺' }, moment3: { alt: 'トナカイと暮らす家族' }, moment4: { alt: '湖畔で草をはむ馬', pos: '70% 60%' },
            moment5: { alt: '山のふもとの天幕と馬', pos: '50% 80%' }, moment6: { alt: 'トナカイの世話をする人', pos: '40% 50%' }, moment7: { alt: '湖畔で待つ馬', pos: '50% 60%' },
            moment8: { alt: '湖をわたる船', pos: '20% 60%' }, moment10: { alt: '針葉樹の森とフブスグル湖' },
            ph_61fab9: { pos: '50% 50%' },
            ...(luxury ? {} : { ph_0c9e2b: { key: 'ph_0a25a4', alt: '草原の一般ゲル', pos: '60% 100%' }, ph_96ac93: { key: 'ph_c0d412', alt: '夜のゲルキャンプ' } }),
            ...(khorkhog ? {} : { ph_f0787b: { key: 'ph_61fab9', alt: 'モンゴルの蒸し餃子ボーズ' } }),
            ...(shabu ? {} : { ph_48b669: { key: 'r_khushuur', alt: 'ホーショール' } }),
        },
        plainNumber: false,
    };
}

/* ── 승마 ── */
const RIDING_DAYS: Omit<Day, 'n'>[] = [
    { id: 'central-ulaanbaatar', title: 'ウランバートル', desc: UB_DAY.text, stay: '4つ星ホテル' },
    { id: 'central-terelj', title: 'テレルジ国立公園', desc: '乗馬の練習から始めて草原と川へ。亀岩とアリヤバル寺院も巡ります。', stay: '高級ゲル' },
    { id: '', title: 'トゥブ・アイマク', desc: '林道や川を渡る22kmの乗馬トレッキング。夕食はホルホグです。', stay: '木造コテージ' },
    { id: 'riding-ub', title: 'ウランバートル', desc: 'チンギス・ハーン騎馬像と市内を観光し、夕食はしゃぶしゃぶ。', stay: '4つ星ホテル' },
    { id: 'central-airport', title: '空港', desc: '', stay: '' },
];
AT['riding-ub'] = ['statue', 'ub'];
function riding(): RegionView {
    const src = daysOf(null, RIDING_DAYS);
    const img: [string, string][] = [['ph_7db729', '50% 40%'], ['ph_9884aa', '50% 70%'], ['r_river', '50% 60%'], ['ph_statue', '50% 40%'], ['ph_1024ad', '60% 60%']];
    return {
        days: src.map((d, i) => (i === src.length - 1 ? { n: d.n, place: null, stay: '', ...AIRPORT_DAY } : { n: d.n, place: null, title: d.title, text: d.desc, stay: d.stay, img: img[i][0], pos: img[i][1] })),
        general: '', luxury: nights(src, /高級ゲル/), hotel: true,
        opening: '草原から川辺まで、',
        lead: ['はじめての方は練習から、2日間たっぷり馬の背へ。', 'テレルジ・トゥブ・アイマク・ウランバートルを5日間で。'],
        placesTitle: '草原、川、そして亀岩',
        places: [TERELJ_CARD, { title: 'トゥブ・アイマク', text: '林道と川をたどる乗馬コース', img: 'ph_8087c2', pos: '50% 60%' }, { title: 'チンギスハーン像', text: '高さ約40mの巨大騎馬像', img: 'ph_statue', pos: '50% 40%' }],
        activities: [
            { img: 'r_steppe', title: '草原の乗馬', text: '果てしない草原を馬と' },
            { img: 'r_river', title: '川渡りの乗馬', text: '林道と川を渡る22km' },
            { img: 'r_leading', title: '乗馬の練習', text: 'ウォーミングアップから安心' },
            { img: 'ph_f0787b', title: 'ホルホグの夕食', text: '熱した石で蒸す遊牧民の味' },
            { img: 'ph_c0d412', title: '星空観賞', text: 'キャンプの夜は満天の星' },
        ],
        map: mapOf(src, '387 152 120 78.8', false),
        swaps: [
            COVER_TINT, REVIEW,
            ['MILKY WAY SUMMER ADVENTURE', 'MILKY WAY HORSE RIDING'], ['モンゴリア銀河の夏旅', 'モンゴリア銀河の乗馬旅'],
            ['中央モンゴルを<br>', 'モンゴル乗馬を<br>'], ['NEW SUMMER ROUTE', 'HORSE RIDING ROUTE'], ['夏のルートを一目で', '乗馬のルートを一目で'],
            ['中央モンゴルで出会う景色', '乗馬の旅で出会う景色'],
[GEN_NOTE, '※ 3日目はトゥブ・アイマク（ウランバートル近郊の県）で、<br>木造コテージでのご宿泊です。'],
        ],
        slots: {
            ph_9884aa: { alt: '草原で馬に乗り手を振るグループ', pos: '50% 74%' }, ph_8087c2: { alt: 'ガイドと草原を進む乗馬グループ', pos: '50% 60%' },
            ph_2ea288_brand: { alt: '草原に並ぶゲル', pos: '80% 50%' }, ph_542bc9: { alt: 'ゲルの上に広がる天の川' }, route_bg: { pos: '50% 60%' }, closing: { alt: '草原を馬で行く二人', pos: '50% 70%' },
            moment3: { alt: '民族衣装で馬に乗る人', pos: '40% 60%' }, moment5: { alt: '夕焼けに染まる空', pos: '50% 45%' }, moment6: { alt: '花の草原で草をはむ馬の親子' },
        },
        plainNumber: false,
    };
}

export function regionView(id: RegionId, days: SceneDay[] | null | undefined): RegionView {
    return id === 'gobi' ? gobi(days) : id === 'khuvsgul' ? khuvsgul(days) : riding();
}

/* ── 지도(고비 시안 모양 — 확대한 만큼 동그라미 · 글자도 작게) ── */
export function regionMap({ map }: RegionView, variant: 'pc' | 'mobile'): string {
    const k = Number(map.view.split(' ')[2]) / 338;
    const s = variant === 'pc' ? { r: 7.6, num: 8, f: 10.5, gap: 4, dash: [1, 5], cls: 'dasha' } : { r: 8.6, num: 9.5, f: 12, gap: 4, dash: [1, 7.5], cls: 'dashb' };
    const x = (n: number) => +(n * k).toFixed(2);
    // 갔던 길로 돌아오는 구간은 선이 겹치지 않게 살짝 휜다
    const seen = new Set<string>();
    const line = `M${map.path[0].join()}` + map.path.slice(1).map((q, i) => {
        const p = map.path[i];
        const back = seen.has(`${q}|${p}`);
        seen.add(`${p}|${q}`);
        const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
        return back ? `Q${((p[0] + q[0]) / 2 + dy * 0.16).toFixed(1)},${((p[1] + q[1]) / 2 - dx * 0.16).toFixed(1)},${q.join()}` : `L${q.join()}`;
    }).join('');
    const marks = map.stops.map(({ stop, num }) => {
        const off = x(s.r + s.gap);
        const n = stop.label.length;
        const wide = num.length > 1 && num !== '発' ? x(num.length * s.num * 0.36 + 3) : 0;
        const [tx, ty, anchor] = stop.side === 'left' ? [-off - wide, 0, 'end'] : stop.side === 'right' ? [off + wide, 0, 'start']
            : [0, (stop.side === 'top' ? -1 : 1) * x(s.r * 2 + 0.6), 'middle'];
        const first = n === 1 ? 0 : stop.side === 'bottom' ? 0 : stop.side === 'top' ? -1.15 : -0.6;
        const text = n === 1 ? stop.label[0] : stop.label.map((t, i) => `<tspan x="${tx}" dy="${i ? 1.15 : first}em">${t}</tspan>`).join('');
        const r = x(s.r);
        const dot = wide ? `<rect x="${-r - wide}" y="${-r}" width="${(r + wide) * 2}" height="${r * 2}" rx="${r}"` : `<circle r="${r}"`;
        return `<g transform="translate(${stop.at.join()})"><text x="${tx}" y="${ty}" font-size="${x(s.f)}" font-weight="800" fill="#111315" paint-order="stroke" stroke="#fff" stroke-width="${x(3)}" stroke-linejoin="round" dominant-baseline="central" text-anchor="${anchor}">${text}</text>`
            + `${dot} fill="#fff" stroke="#029F85" stroke-width="${x(1.5)}"/><text font-size="${x(s.num)}" font-weight="900" fill="#02705E" text-anchor="middle" dominant-baseline="central">${num}</text></g>`;
    });
    return `<path fill="none" stroke="#06C4A0" stroke-opacity=".2" stroke-width="${x(3)}" d="${line}"/>`
        + `<path class="${s.cls}" fill="none" stroke="#029F85" stroke-width="${x(1.7)}" stroke-linecap="round" stroke-dasharray="${s.dash.map(x).join(' ')}" d="${line}"/>${marks.join('')}`;
}

/* 고비 시안의 코스 목록 — 숫자만 든 작은 동그라미. 앞 = 중앙몽골 시안의 줄, 뒤 = 고비 시안의 줄 */
export const PLAIN_ROW: Record<'pc' | 'mobile', [string, string][]> = {
    pc: [['grid-template-columns:92px 1fr 160px; gap:24px', 'grid-template-columns:72px 1fr 160px; gap:26px'], ['top:92px; bottom:-40px', 'top:72px; bottom:-34px'], ['width:92px; height:92px', 'width:72px; height:72px'],
        ['font-size:23px; font-weight:800; letter-spacing:-0.03em', "font-family:Montserrat,'Pretendard JP Variable',sans-serif; font-size:27px; font-weight:800"], ['{{n}}日目', '{{n}}']],
    mobile: [['grid-template-columns:50px 1fr 78px; gap:11px', 'grid-template-columns:42px 1fr 78px; gap:12px'], ['top:50px; bottom:-24px', 'top:42px; bottom:-22px'], ['width:50px; height:50px', 'width:42px; height:42px'],
        ['font-size:14px; font-weight:800; letter-spacing:-0.03em', "font-family:Montserrat,'Pretendard JP Variable',sans-serif; font-size:16px; font-weight:800"], ['{{n}}日目', '{{n}}']],
};
/** 고비 시안의 코스 카드 자리 */
export const PLAIN_CARD: Record<'pc' | 'mobile', [string, string]> = { pc: ['margin-top:170px', 'margin-top:130px'], mobile: ['margin-top:84px', 'margin-top:64px'] };
export const PLAIN_GAP = { pc: 34, mobile: 22 } as const;
/** 체험 칸 — 시안 보드에 든 다섯 칸(사진 칸 · 제목 · 한 줄)을 순서대로 지역 것으로 */
export const BASE_ACTIVITIES: [string, string, string][] = [
    ['ph_1c2e0b', 'ラクダ乗り', '砂漠のそばをのんびり'], ['ph_43e510', '砂滑り', '砂丘を一気に'], ['ph_9884aa', '草原の乗馬', '果てしない草原を馬と'],
    ['ph_d19f63', '遊牧民のゲル訪問', '温かいお茶と語らい'], ['ph_379453', 'キャンプファイヤー', '最後の夜は火を囲んで'],
];
