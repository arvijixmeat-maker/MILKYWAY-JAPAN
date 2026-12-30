import type { SceneDay } from '../../scenes/types';
import type { CourseDay, PlaceCard } from '../centralsummer/facts';

/**
 * 승마 공통 상세 — 아티팩트 「승마 여행 공통」 일본어 페이지(2026-12-30 오너 요청)를 그대로 옮긴 보드(pc.json · mobile.json)에서
 * 상품마다 달라지는 자리({{이름}})를 채운다. 코스는 「일정」 탭의 일차 장면으로 가려낸다.
 *   승마 일차 카드 · 코스 지도와 목록 · 코티지에서 자는 날 · 여행지 = 일정에서 / 제목 · 걱정과 답 · 체험 한 칸 = 코스 수준에서
 */
type CourseId = 'beginner5' | 'beginner7' | 'intermediate' | 'advanced' | 'classic';
interface Ride { big: [string, string] | string; title: string; text: string; img: string; alt: string; pos: string }
interface Course {
    ride: [string, string];
    rideLead: string;
    lead: [string, string];
    placesTitle: string;
    beginner: boolean;
}
export interface RidingView {
    values: Record<string, string>;
    rides: (Ride & { n: number })[];
    days: CourseDay[];
    places: PlaceCard[];
    stops: (Spot & { name: string; num: string })[];
    path: [number, number][];
}

const COURSES: Record<CourseId, Course> = {
    beginner5: {
        ride: ['馬に乗るのが初めてでも、', '練習から20kmの草原へ'],
        rideLead: '3日間で約11時間。<br>慣れてから、少しずつ遠くへ進みます。',
        lead: ['はじめての方は練習から、3日間たっぷり馬の背へ。', 'テレルジとウランバートルを5日間で。'],
        placesTitle: '草原、川、そして亀岩', beginner: true,
    },
    beginner7: {
        ride: ['馬に乗るのが初めてでも、', '練習から草原と森の奥へ'],
        rideLead: '5日間で約17時間。<br>慣れてから、少しずつ遠くへ進みます。',
        lead: ['はじめての方は練習から、5日間たっぷり馬の背へ。', 'テレルジの草原と奥地の森を7日間で。'],
        placesTitle: '草原、川、そして亀岩', beginner: true,
    },
    intermediate: {
        ride: ['乗馬経験のある方へ、', '川と岩山を越える3日間'],
        rideLead: '3日間で約14〜15時間。<br>広い草原では、駈歩にも挑戦します。',
        lead: ['川を渡り、岩山を越えて、3日間たっぷり馬の背へ。', 'テレルジとウランバートルを5日間で。'],
        placesTitle: '草原、川、そして岩山', beginner: false,
    },
    advanced: {
        ride: ['長時間の乗馬に慣れた方へ、', '大草原を進む約100km'],
        rideLead: '5日間で約23〜25時間。<br>毎日ちがう景色の中を進みます。',
        lead: ['川と岩山を越えて大草原へ、5日間で約100km。', 'テレルジから13世紀村までを7日間で。'],
        placesTitle: '草原、岩山、そして騎馬像', beginner: false,
    },
    classic: {
        ride: ['馬に乗るのが初めてでも、', '練習から22kmの草原へ'],
        rideLead: '2日目に練習、3日目に22kmの乗馬トレッキング。<br>慣れてから、少しずつ遠くへ進みます。',
        lead: ['はじめての方は練習から、2日間たっぷり馬の背へ。', 'テレルジとトゥブ・アイマクを5日間で。'],
        placesTitle: '草原、川、そして亀岩', beginner: true,
    },
};

/** 장면 → 승마 일차 카드(사진 · 큰 숫자 · 글) */
const RIDES: Record<string, Ride> = {
    'cs-riding-terelj': { big: ['3', '時間'], title: '練習してから、川沿いへ', text: '馬の扱い方と乗り方を練習。<br>川を渡る「渡河」にも挑戦します。', img: 'ph_86c7d1', alt: '馬方と鞍をつけた馬', pos: '50% 55%' },
    'cs-ride-terelj-trek': { big: ['20', 'km'], title: '山のふもとと川を越えて', text: '約5時間の乗馬の日。<br>お昼は草原でお弁当を。', img: 'ph_36906a', alt: '川辺を進む馬', pos: '30% 60%' },
    'cs-ride-nomad': { big: ['3', '時間'], title: '遊牧民を訪ねて、草原へ', text: '朝は遊牧民のゲルを訪問。<br>そのあと、草原で馬に乗ります。', img: 'ph_744764', alt: '民族衣装で馬に乗る遊牧民', pos: '50% 60%' },
    'cs-ride-forest': { big: ['4', '時間'], title: '人の少ない森の道へ', text: 'コテージのまわりの森と草原を<br>ゆっくり馬で進みます。', img: 'ph_1c595e', alt: '川の流れる谷を見下ろす馬と馬方', pos: '50% 75%' },
    'cs-ride-hill': { big: ['20', 'km'], title: 'トール川を望む丘へ', text: '馬場で足慣らしをしてから、<br>岩山のふもとと丘をめぐる約5時間。', img: 'ph_378d62', alt: '草原を見渡しながら馬に乗る旅行者', pos: '60% 60%' },
    'cs-ride-river-rock': { big: ['20', 'km'], title: '深い川を渡り、岩山を越えて', text: '約5〜6時間の乗馬の日。<br>馬に乗ったまま次の宿へ向かいます。', img: 'ph_36906a', alt: '川辺を進む馬', pos: '30% 60%' },
    'cs-ride-village': { big: ['20', 'km'], title: 'テレルジの村へ', text: '約5時間の乗馬の日。<br>亀石とアリヤバル寺院も訪ねます。', img: 'ph_378d62', alt: '草原を見渡しながら馬に乗る旅行者', pos: '60% 60%' },
    'cs-ride-steppe': { big: ['25', 'km'], title: 'この旅でいちばん長い草原', text: '約5時間、大草原を進みます。<br>お昼は草原でお弁当を。', img: 'ph_e65334', alt: '草原を進む乗馬グループ', pos: '50% 62%' },
    'cs-ride-statue': { big: ['12〜18', 'km'], title: '騎馬像を望む草原で', text: '巨大な騎馬像を見学してから、<br>約3〜4時間の乗馬。', img: 'ph_5442d7', alt: '草原で馬に乗る旅行者', pos: '50% 62%' },
    'cs-ride-old-village': { big: ['20', 'km'], title: '13世紀村まで', text: '遊牧民の馬に乗って約5時間。<br>夕方にウランバートルへ戻ります。', img: 'ph_664139', alt: '馬を走らせる遊牧民', pos: '60% 50%' },
    'cs-ride-last-ub': { big: ['3', '時間'], title: '草原で最後の乗馬', text: '少し慣れた馬と、もう一度<br>草原へ出かけます。', img: 'ph_5442d7', alt: '草原で馬に乗る旅行者', pos: '50% 62%' },
    'cs-riding-tuv': { big: ['22', 'km'], title: '林道と川を越えて', text: '野花の咲く草原を進む乗馬の日。<br>お昼は草原でお弁当を。', img: 'ph_36906a', alt: '川辺を進む馬', pos: '30% 60%' },
};
/** 같은 장면이라도 코스마다 다른 것 */
const RIDE_OF: Partial<Record<CourseId, Record<string, Partial<Ride>>>> = {
    beginner7: { 'cs-ride-last-ub': { big: ['2', '時間'] } },
    intermediate: { 'cs-ride-last-ub': { big: ['4', '時間'], text: '広い草原では、駈歩も楽しみます。<br>午後は騎馬像へ。' } },
    // 지금 파는 4泊5日 은 2일차 승마 시간이 일정에 없어 숫자를 쓰지 않는다
    classic: { 'cs-riding-terelj': { big: '練習' } },
};

/** 코스 목록의 글 · 사진 */
const ROWS: Record<string, { text?: string; title?: string; img: string; pos: string }> = {
    'cs-ub-arrive-evening': { text: '空港でガイドと合流し、市内のホテルでゆっくり休みます。', img: 'ph_7db729', pos: '50% 40%' },
    'cs-riding-terelj': { text: '乗馬の練習をして、川沿いの道から大草原へ。亀石とアリヤバル寺院も巡ります。', img: 'ph_86c7d1', pos: '60% 60%' },
    'cs-ride-terelj-trek': { text: '山のふもとと川を越える約20kmの乗馬。夕食はホルホグです。', img: 'ph_36906a', pos: '30% 60%' },
    'cs-ride-nomad': { img: 'ph_744764', pos: '50% 60%' },
    'cs-ride-forest': { img: 'ph_1c595e', pos: '50% 75%' },
    'cs-ride-hill': { img: 'ph_378d62', pos: '60% 60%' },
    'cs-ride-river-rock': { img: 'ph_36906a', pos: '30% 60%' },
    'cs-ride-village': { img: 'ph_601ef6', pos: '50% 50%' },
    'cs-ride-steppe': { img: 'ph_e65334', pos: '50% 62%' },
    'cs-ride-statue': { img: 'ph_d7893a', pos: '50% 40%' },
    'cs-ride-old-village': { img: 'ph_664139', pos: '60% 50%' },
    'cs-ride-last-ub': { text: '草原で最後の乗馬。チンギスハーン像を見学し、夕食はしゃぶしゃぶを。', img: 'ph_d7893a', pos: '50% 40%' },
    'cs-riding-tuv': { text: '林道や川を渡る22kmの乗馬トレッキング。夕食はホルホグです。', img: 'ph_36906a', pos: '30% 60%' },
    'cs-riding-statue-ub': { title: 'ウランバートル', text: 'チンギスハーン像と市内を見学し、夕食はしゃぶしゃぶを。', img: 'ph_d7893a', pos: '50% 40%' },
};
const AIRPORT = { title: 'チンギスハーン空港', text: '朝食後に空港へ移動し、旅を締めくくります。', img: 'ph_1024ad', pos: '60% 60%' };

/* 지도 — 시안의 확대 동그라미(몽골 지도 위) 안 자리. at = 번호, label = 이름 가운데(가로 · 번호에서 떨어진 세로) */
type StopId = 'ub' | 'terelj' | 'deep' | 'tuv' | 'statue';
interface Spot { at: [number, number]; label: [number, number] }
const NAMES: Record<StopId, string> = { ub: 'ウランバートル', terelj: 'テレルジ', deep: 'テレルジの奥地', tuv: 'トゥブ・アイマク', statue: 'チンギスハーン像' };
const UB: Spot = { at: [306, 212], label: [294, -41] };
const STATUE: Spot = { at: [412, 290], label: [412, 40] };
const TERELJ: Spot = { at: [442, 172], label: [442, -38] };
/** 승마하는 곳이 두 군데인 코스 — 먼저 가는 곳을 위, 다음을 오른쪽에 두어 점선이 엇갈리지 않게 */
const PAIR: [Spot, Spot] = [{ at: [398, 134], label: [390, -38] }, { at: [472, 204], label: [454, 40] }];
const AT: Record<string, StopId[]> = {
    'cs-ub-arrive-evening': ['ub'], 'cs-riding-terelj': ['terelj'], 'cs-ride-terelj-trek': ['terelj'], 'cs-ride-hill': ['terelj'], 'cs-ride-village': ['terelj'], 'cs-ride-steppe': ['terelj'],
    'cs-ride-nomad': ['deep'], 'cs-ride-forest': ['deep'], 'cs-ride-river-rock': ['deep'], 'cs-riding-tuv': ['tuv'],
    'cs-ride-statue': ['statue'], 'cs-ride-last-ub': ['statue', 'ub'], 'cs-riding-statue-ub': ['statue', 'ub'], 'cs-ride-old-village': ['ub'],
};

/** 일정이 없을 때(관리자 템플릿 미리보기) */
const SAMPLE: SceneDay[] = ([
    ['cs-ub-arrive-evening', 'ウランバートル', '4つ星ホテル'], ['cs-riding-terelj', 'テレルジ国立公園', '高級ゲル'], ['cs-ride-terelj-trek', 'テレルジ国立公園', '高級ゲル'],
    ['cs-ride-last-ub', 'ウランバートル', '4つ星ホテル'], ['cs-khuvsgul-hotel-airport', '空港', ''],
]).map(([sceneId, title, stay]) => ({ sceneId, values: { title, stay } }) as unknown as SceneDay);

function courseOf(ids: string[]): CourseId {
    if (ids.includes('cs-riding-tuv')) return 'classic';
    if (ids.includes('cs-ride-old-village') || ids.includes('cs-ride-steppe')) return 'advanced';
    if (ids.includes('cs-ride-hill')) return 'intermediate';
    return ids.includes('cs-ride-forest') || ids.includes('cs-ride-nomad') ? 'beginner7' : 'beginner5';
}

export function ridingView(scene: SceneDay[] | null | undefined): RidingView {
    const src = (scene?.length ? scene : SAMPLE).map((d, i) => ({
        n: i + 1, id: d.sceneId ?? '', title: d.values.title ?? '', desc: d.values.desc ?? '', stay: d.values.stay ?? '',
    }));
    const ids = src.map((d) => d.id);
    const id = courseOf(ids);
    const c = COURSES[id];
    const rides = src.flatMap((d) => (RIDES[d.id] ? [{ n: d.n, ...RIDES[d.id], ...RIDE_OF[id]?.[d.id] }] : []));
    const days = src.map((d, i): CourseDay => {
        if (i && i === src.length - 1) return { n: d.n, place: null, stay: '', ...AIRPORT };
        const r = ROWS[d.id] ?? { img: 'ph_5442d7', pos: '50% 62%' };
        return { n: d.n, place: null, title: r.title ?? d.title, text: r.text ?? d.desc, stay: d.stay, img: r.img, pos: r.pos };
    });

    const cottage = src.filter((d) => /コテージ/.test(d.stay)).map((d) => d.n).join('・');
    const deep = id === 'classic' ? 'トゥブ・アイマク' : 'テレルジの奥地';
    const seq = src.flatMap((d) => (AT[d.id] ?? []).map((p) => ({ p, n: d.n })));
    const areas = [...new Set(seq.map((s) => s.p))].filter((p) => p !== 'ub' && p !== 'statue');
    const spot = (p: StopId): Spot => (p === 'ub' ? UB : p === 'statue' ? STATUE : areas.length > 1 ? PAIR[Math.min(areas.indexOf(p), 1)] : TERELJ);
    const stops = [...new Set(seq.map((s) => s.p))].map((p) => ({ ...spot(p), name: NAMES[p], num: [...new Set(seq.filter((s) => s.p === p).map((s) => s.n))].join('・') }));

    const [a, b] = [rides[0]?.n, rides[rides.length - 1]?.n];
    return {
        rides, days, stops,
        path: seq.map((s) => s.p).filter((p, i, all) => i === 0 || p !== all[i - 1]).map((p) => spot(p).at),
        places: [
            // 중급은 거북바위에 들르지 않는다
            id === 'intermediate'
                ? { title: 'テレルジ国立公園', text: '岩山と草原、川の風景', img: 'ph_2ea288', pos: '60% 82%' }
                : { title: 'テレルジ国立公園', text: '亀岩と草原、川の風景', img: 'ph_601ef6', pos: '50% 50%' },
            cottage
                ? { title: deep, text: id === 'classic' ? '林道と川をたどる乗馬コース' : '川と岩山、深い森の乗馬道', img: 'ph_1c595e', pos: '50% 70%' }
                : { title: '川沿いの乗馬道', text: '水辺をたどり、川を渡る道', img: 'ph_36906a', pos: '30% 60%' },
            { title: 'チンギスハーン像', text: '高さ約40mの巨大騎馬像', img: 'ph_d7893a', pos: '50% 34%' },
            ...(ids.includes('cs-ride-old-village') ? [{ title: '13世紀村へ続く草原', text: '遊牧民の馬で進む、6日目の約20km', img: 'ph_664139', pos: '60% 50%' }] : []),
        ],
        values: {
            ride_title1: c.ride[0], ride_title2: c.ride[1], ride_lead: c.rideLead,
            course_lead: c.lead.join('<br>'),
            ride_days: rides.length === 2 ? `乗馬は${a}日目と${b}日目の2日間です。` : `乗馬は${a}日目から${b}日目までの${rides.length}日間です。`,
            places_title: c.placesTitle,
            stay_note: cottage
                ? `※ ${cottage}日目は、${deep}にある木造コテージに宿泊します。<br>ゲルもコテージも、ご一行だけで4名1室です。`
                : '※ 高級ゲルは、ご一行だけで4名1室です。',
            ...(c.beginner
                ? { worry_a: 'はじめてで', worry_b: '乗れるか不安…', answer_a: 'はじめての不安', answer_b: '乗り降りと手綱から', answer_c: 'ゆっくり練習します', ready: 'はじめての乗馬旅行でも安心' }
                : { worry_a: '長い距離に', worry_b: '体力がもつか不安…', answer_a: '体力の不安', answer_b: '休憩をはさみながら', answer_c: '無理なく進みます', ready: '長い距離の乗馬旅行でも安心' }),
            ...(c.beginner
                ? { act_img: 'ph_86c7d1', act_title: '乗馬の練習', act_text: '乗り降りと手綱から' }
                : { act_img: 'ph_378d62', act_title: '岩山を越える乗馬', act_text: '起伏のある道を馬と' }),
        },
    };
}

/** 카드 오른쪽 위 큰 숫자 — 「約20km」. 숫자가 아닌 말은 작게 */
export const rideBig = (big: Ride['big']): string => (typeof big === 'string'
    ? `<span style="font-size:.5em; letter-spacing:-.02em">${big}</span>`
    : `<span style="font-size:.3em; letter-spacing:0; font-weight:700">約</span>${big[0].length > 3 ? `<span style="font-size:.72em">${big[0]}</span>` : big[0]}<span style="font-size:.34em; letter-spacing:0">${big[1]}</span>`);

/** 시안 지도의 동그라미 안 그림 — 번호 알약 · 이름 · 점선 */
export function ridingMap({ stops, path }: RidingView, variant: 'pc' | 'mobile'): string {
    const s = variant === 'pc' ? { h: 34, num: 18, f: 23, line: 3, dash: '2 11', cls: 'dasha' } : { h: 36, num: 19, f: 27, line: 3.5, dash: '2 15', cls: 'dashb' };
    const line = `<path class="${s.cls}" fill="none" stroke="#029F85" stroke-width="${s.line}" stroke-linecap="round" stroke-dasharray="${s.dash}" d="M${path.map((p) => p.join()).join('L')}"/>`;
    return line + stops.map(({ name, num, at: [x, y], label: [lx, dy] }) => {
        const w = s.h + (num.length > 1 ? 42 * ((num.length - 1) / 2) : 0);
        const ly = y + dy + (variant === 'mobile' ? Math.sign(dy) * 2 : 0);
        return `<rect x="${x - w / 2}" y="${y - s.h / 2}" width="${w}" height="${s.h}" rx="${s.h / 2}" fill="#fff" stroke="#029F85" stroke-width="3"/>`
            + `<text x="${x}" y="${y + 1}" font-size="${s.num}" font-weight="900" fill="#02705E" text-anchor="middle" dominant-baseline="central">${num}</text>`
            + `<text x="${lx}" y="${ly}" font-size="${s.f}" font-weight="800" fill="#111315" paint-order="stroke" stroke="#fff" stroke-width="6" stroke-linejoin="round" text-anchor="middle" dominant-baseline="central">${name}</text>`;
    }).join('');
}
