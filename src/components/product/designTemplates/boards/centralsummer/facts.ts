import type { SceneDay } from '../../scenes/types';

/**
 * 중앙몽골 공통 상세에서 상품마다 달라지는 글 — 상품 「일정」 탭의 일차에서 뽑는다.
 * (숙소 탭의 날짜 · 코스 지도와 목록 · 여행지 카드 · 제목). 일정이 없으면(관리자 템플릿 미리보기) 시안의 4泊5日 코스.
 */
export type PlaceId = 'ub' | 'tsenkher' | 'elsen' | 'kharkhorin' | 'terelj' | 'airport';

interface Place {
    /** 장면 id · 일차 제목에서 찾는 말 */
    match: RegExp;
    /** 코스 목록 — 이름 · 한 줄 · 사진 · 사진 위치 (시안 그대로, ハラホリン 만 상품 일정에 맞춰 더함) */
    name: string;
    text: string;
    img: string;
    pos: string;
    /** 지도 동그라미(760×450) · 글자 */
    at: [number, number];
    label: string;
}
export const PLACES: Record<PlaceId, Place> = {
    ub: { match: /ulaanbaatar|ub-arrival|ウランバートル/, name: 'ウランバートル', text: '空港でガイドと合流し、市内のホテルでゆっくり休みます。', img: 'ph_7db729', pos: '50% 40%', at: [427, 177], label: 'ウランバートル' },
    tsenkher: { match: /tsenkher|ツェンヘル/, name: 'ツェンヘル温泉', text: '森に囲まれた天然温泉に浸かり、夜は星空を眺めます。', img: 'ph_f22cfc', pos: '50% 70%', at: [318, 192], label: 'ツェンヘル温泉' },
    elsen: { match: /elsen|エルセン/, name: 'エルセンタサルハイ', text: '草原と砂漠が出会うミニゴビで、ラクダ乗りと砂滑りを。', img: 'ph_43e510', pos: '60% 60%', at: [380, 212], label: 'ミニゴビ砂漠' },
    kharkhorin: { match: /kharkhorin|ハラホリン|カラコルム/, name: 'ハラホリン', text: 'エルデニ・ゾー寺院を見学し、民族衣装デールも体験します。', img: 'ph_3d70d0', pos: '50% 50%', at: [345, 219], label: 'ハラホリン' },
    terelj: { match: /terelj|テレルジ/, name: 'テレルジ国立公園', text: '亀岩とアリヤバル寺院を巡り、乗馬とホルホグの夕食を。', img: 'ph_601ef6', pos: '50% 50%', at: [463.2, 177.8], label: 'テレルジ' },
    airport: { match: /airport|departure|空港/, name: 'チンギスハーン空港', text: '朝食後に空港へ移動し、旅を締めくくります。', img: 'ph_1024ad', pos: '60% 60%', at: [428.5, 208], label: 'チンギスハーン空港' },
};
const ORDER: PlaceId[] = ['airport', 'ub', 'tsenkher', 'kharkhorin', 'elsen', 'terelj'];

export interface CourseDay { n: number; place: PlaceId | null; title: string; text: string; stay: string; img: string; pos: string }
export interface CentralFacts {
    days: CourseDay[];
    /** 들르는 여행지(울란바토르 · 공항 뺌) — 일정 순서 */
    places: PlaceId[];
    /** 일반 게르 · 고급 게르에서 자는 날 (「2日目」 「3・4日目」) */
    general: string;
    luxury: string;
}

const SAMPLE: [PlaceId, string][] = [['ub', '4つ星ホテル'], ['tsenkher', '一般ゲル'], ['elsen', '高級ゲル'], ['terelj', '高級ゲル'], ['airport', '']];

export function centralFacts(scene: SceneDay[] | null | undefined): CentralFacts {
    const src = scene?.length
        ? scene.map((d) => ({ id: d.sceneId ?? '', title: d.values.title ?? '', desc: d.values.desc ?? '', stay: d.values.stay ?? '' }))
        : SAMPLE.map(([p, stay]) => ({ id: '', title: PLACES[p].name, desc: '', stay }));
    const days = src.map((d, i): CourseDay => {
        const find = (s: string) => ORDER.find((p) => PLACES[p].match.test(s)
            // 도착 · 출발 글은 첫날 · 마지막 날에만
            && (p !== 'ub' || i === 0) && (p !== 'airport' || i === src.length - 1)) ?? null;
        const place = find(d.id) ?? find(d.title);
        const p = place ? PLACES[place] : null;
        // 온천 지역 일반 게르는 목조 하우스가 될 수도 있음(시안 · 숙소 안내와 같은 말)
        const stay = place === 'tsenkher' && d.stay === '一般ゲル' ? '一般ゲル／木造ハウス' : d.stay;
        return { n: i + 1, place, title: place === 'airport' ? p!.name : d.title || p?.name || '', text: p?.text ?? d.desc, stay, img: p?.img ?? 'ph_2a349a', pos: p?.pos ?? '50% 60%' };
    });
    const nights = (kind: string) => {
        const ns = days.filter((d) => d.stay.includes(kind)).map((d) => d.n);
        return ns.length ? `${ns.join('・')}日目` : '';
    };
    const places = [...new Set(days.flatMap((d) => (d.place && d.place !== 'ub' && d.place !== 'airport' ? [d.place] : [])))];
    return { days, places, general: nights('一般ゲル'), luxury: nights('高級ゲル') };
}

/* ── 코스 머리 글 ── */
const FROM: Partial<Record<PlaceId, string>> = { tsenkher: '温泉', elsen: '砂漠', kharkhorin: '古都', terelj: '草原' };
const DOES: Partial<Record<PlaceId, string>> = { tsenkher: '森の天然温泉', elsen: '砂漠のラクダ', kharkhorin: '古都の寺院', terelj: '草原の乗馬' };
const SHORT: Partial<Record<PlaceId, string>> = { tsenkher: 'ツェンヘル温泉', elsen: 'ミニゴビ', kharkhorin: 'ハラホリン', terelj: 'テレルジ' };

/** 「温泉から砂漠まで、」 — 첫 여행지에서 다음 볼거리까지 */
export function courseOpening({ places }: CentralFacts): string {
    if (places.length < 2) return '';
    if (places.includes('tsenkher') && places.includes('elsen')) return '温泉から砂漠まで、';
    const wild = places.filter((p) => p !== 'terelj');
    // 테를지(초원)는 모든 코스의 마지막이라, 앞의 여행지가 둘 이상이면 그 둘로
    const [a, b] = wild.length > 1 ? [wild[0], wild[wild.length - 1]] : [places[0], places[places.length - 1]];
    return `${FROM[a]}から${FROM[b]}まで、`;
}
/** 「森の天然温泉から砂漠のラクダ、草原の乗馬まで。」 「…を5日間で。」 */
export function courseLead({ places, days }: CentralFacts): [string, string] {
    const does = places.map((p) => DOES[p]);
    const first = does.length > 1 ? `${does[0]}から${does.slice(1).join('、')}まで。` : '';
    return [first, places.length ? `${places.map((p) => SHORT[p]).join('・')}を${days.length}日間で。` : ''];
}

/* ── 여행지 카드 ── */
export interface PlaceCard { title: string; text: string; img: string; pos: string }
const CARDS: Partial<Record<PlaceId, PlaceCard>> = {
    tsenkher: { title: 'ツェンヘル温泉', text: '森に湧く約87℃の天然温泉', img: 'ph_4dad1f', pos: '50% 60%' },
    elsen: { title: 'ミニゴビ砂漠', text: 'エルセンタサルハイの砂丘', img: 'ph_320f32', pos: '50% 60%' },
    terelj: { title: 'テレルジ国立公園', text: '亀岩と草原、川の風景', img: 'ph_601ef6', pos: '50% 50%' },
    kharkhorin: { title: 'ハラホリン', text: '13世紀モンゴル帝国の都', img: 'ph_3d70d0', pos: '50% 50%' },
};
/** 여행지가 둘뿐인 코스는 테를지로 가는 길에 들르는 기마상을 한 칸 더 — 시안의 「큰 사진 1 + 작은 사진 2」 배치를 지키려고 */
const STATUE: PlaceCard = { title: 'チンギス・ハーン騎馬像', text: '草原にそびえる高さ約40mの騎馬像', img: 'ph_statue', pos: '50% 40%' };

export function placeCards({ places }: CentralFacts): PlaceCard[] {
    const list = (['tsenkher', 'elsen', 'terelj', 'kharkhorin'] as PlaceId[]).filter((p) => places.includes(p)).map((p) => CARDS[p]!);
    if (list.length === 2 && places.includes('terelj')) list.push(STATUE);
    return list;
}
/** 「温泉、砂漠、そして草原」 */
export function placesTitle({ places }: CentralFacts): string {
    const w = (['tsenkher', 'elsen', 'terelj', 'kharkhorin'] as PlaceId[]).filter((p) => places.includes(p)).map((p) => FROM[p]!);
    if (w.length < 3) w.push('星空');
    return `${w.slice(0, -1).join('、')}、そして${w[w.length - 1]}`;
}

/* ── 코스 지도 ── */
/** 시안 코스(울란바토르 → 온천 → 미니고비 → 테를지 → 공항)의 선 */
const SAMPLE_LINE = 'M428.48,207.938L427.0,177.0C392,172,346,176,318,192C338,206,358,213,380,212C405,196,440,182,463.232,177.8C456,192,442,202,428.48,207.938';
type Tag = { line: [number, number, number, number]; text: [number, number]; anchor: 'start' | 'middle' | 'end' };
const TAGS: Record<PlaceId, Tag> = {
    airport: { line: [15, 0, 60, 14], text: [66, 16], anchor: 'start' },
    ub: { line: [0, -16, 0, -40], text: [0, -56], anchor: 'middle' },
    tsenkher: { line: [-12, -9, -28, -20], text: [-34, -26], anchor: 'end' },
    elsen: { line: [-10, 12, -18, 36], text: [-22, 48], anchor: 'end' },
    kharkhorin: { line: [-15, 2, -44, 6], text: [-50, 7], anchor: 'end' },
    terelj: { line: [15, 0, 60, -10], text: [66, -14], anchor: 'start' },
};
/** 하라호린이 들어간 코스는 미니고비 이름을 아래로 내려 두 이름이 겹치지 않게 */
const ELSEN_LOW: Tag = { line: [-3, 15, -10, 56], text: [-10, 72], anchor: 'middle' };

export function courseMap(f: CentralFacts, variant: 'pc' | 'mobile'): string {
    const s = variant === 'pc' ? { r: 15, num: 15, label: 21, dash: '2 10', cls: 'dasha' } : { r: 16, num: 18, label: 28, dash: '2 15', cls: 'dashb' };
    const seq = f.days.flatMap((d) => (d.place ? [d.place] : []));
    let line = SAMPLE_LINE;
    if (seq.join() !== 'ub,tsenkher,elsen,terelj,airport') {
        // 공항에서 출발해 일정 순서대로, 갈 때와 올 때 선이 겹치지 않게 살짝 휘어 잇는다
        const pts = [PLACES.airport.at, ...seq.map((p) => PLACES[p].at)];
        line = `M${pts[0].join()}` + pts.slice(1).map((q, i) => {
            const p = pts[i];
            const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
            const bow = i === 0 ? 0 : dx < 0 ? 0.14 : 0.1;
            return `Q${((p[0] + q[0]) / 2 + dy * bow).toFixed(1)},${((p[1] + q[1]) / 2 - dx * bow).toFixed(1)},${q.join()}`;
        }).join('');
    }
    const low = seq.includes('kharkhorin');
    const marks = [...new Set(seq)].map((p) => {
        const t = p === 'elsen' && low ? ELSEN_LOW : TAGS[p];
        const num = f.days.filter((d) => d.place === p).map((d) => d.n).join('・');
        const [x1, y1, x2, y2] = t.line;
        return `<g transform="translate(${PLACES[p].at.join()})"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#06C4A0" stroke-width="1.5"/>`
            + `<text x="${t.text[0]}" y="${t.text[1]}" font-size="${s.label}" font-weight="800" fill="#111315" paint-order="stroke" stroke="#fff" stroke-width="6" stroke-linejoin="round" dominant-baseline="central" text-anchor="${t.anchor}">${PLACES[p].label}</text>`
            + `<circle r="${s.r}" fill="#fff" stroke="#029F85" stroke-width="3"/><text font-size="${s.num}" font-weight="900" fill="#02705E" text-anchor="middle" dominant-baseline="central">${num}</text></g>`;
    });
    // 마지막 날(공항)이 울란바토르 아래에 놓이게 시안과 같은 순서로 — 공항을 맨 먼저 그린다
    if (seq[seq.length - 1] === 'airport') marks.unshift(marks.pop()!);
    return `<path fill="none" stroke="#06C4A0" stroke-opacity=".2" stroke-width="6" d="${line}"/>`
        + `<path class="${s.cls}" fill="none" stroke="#029F85" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="${s.dash}" d="${line}"/>${marks.join('')}`;
}
