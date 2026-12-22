import { isDayOneTour } from './dayOneTour';

/*
 * 상품 카드에 보이는 숙소 등급 · 장점. 모두 상품의 일정표(itinerary_blocks)와 포함 사항(included)에서 읽는다.
 * 일정표에 적혀 있지 않은 것은 비워 두고 카드에도 안 그린다 — 추측해서 채우지 않는다.
 */
export interface TourFacts {
    /** 상품명 위 한 줄 테마 */
    theme: string;
    /** 「ウランバートル発着」 */
    departure: string;
    /** 「4つ星ホテル」 「3つ星ホテル（初日は4つ星）」 */
    hotel: string;
    /** 「高級ゲル」 「一般ゲル」 「高級ゲル（1泊は一般）」 */
    ger: string;
    /** 숙소 장점(강조 태그) — 게르 안에 샤워 · 화장실이 있을 때만 */
    stayPerk: string;
    /** 회색 태그, 앞에 있을수록 중요 */
    perks: string[];
}

/** 테마 한 줄. 상품마다 일정에 맞춰 직접 쓴 글이라 새 상품은 여기에 더한다(없으면 줄을 안 그림). */
const THEMES: Record<string, string> = {
    'prod-1771904050522': '草原と砂丘、はじめての旅',
    'prod-1783405016600': '草原の山々を自分の足で歩く',
    'prod-1772687629599': '天然温泉と砂丘をめぐる',
    'prod-1773292439567': '古都カラコルムと砂丘',
    'prod-1774837755080': '古都と温泉、砂丘をゆったり',
    'prod-1775007433482': '馬の背から眺める大草原',
    'prod-1780986540559': 'ゴビの絶景と市内観光',
    'prod-1775701491017': 'ゴビとテレルジを一度に',
    'prod-1779090515350': 'ゴビの名所をじっくり',
    'prod-1797916000001': '青い湖のほとりに2連泊',
    'prod-1797916000002': '青い湖のほとりに2連泊',
    'prod-1797916000003': '湖に2連泊、市内観光も',
    'prod-1797916000004': '湖に2連泊、市内観光も',
    'prod-1797916000005': '砂丘から火山、青い湖へ',
    'prod-1797916000006': '温泉と火山湖に立ち寄る',
    'prod-1797916000007': '温泉と火山湖をゆったり',
    'prod-1797916000008': '秘境の山で星空のテント泊',
    'prod-1797916000009': '花の山と秘境をじっくり歩く',
};

interface RawTour {
    id?: string;
    description?: unknown;
    tags?: unknown;
    included?: unknown;
    itineraryBlocks?: unknown;
    itinerary_blocks?: unknown;
}

const list = (v: unknown): unknown[] => {
    if (Array.isArray(v)) return v;
    if (typeof v !== 'string') return [];
    try {
        const parsed: unknown = JSON.parse(v);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
};

type Stay = 'hotel' | 'luxury' | 'ger' | 'cottage' | 'lodge' | 'tent' | 'nightTrain';

const kindOf = (s: string): Stay | null => {
    if (/高級ゲル|モダンゲル|デラックスゲル/.test(s)) return 'luxury';
    if (/一般ゲル|スタンダードゲル/.test(s)) return 'ger';
    if (/ホテル|hotel/i.test(s)) return 'hotel';
    if (/コテージ/.test(s)) return 'cottage';
    if (/ロッジ/.test(s)) return 'lodge';
    if (/テント/.test(s)) return 'tent';
    if (/夜行列車/.test(s)) return 'nightTrain';
    return null;
};

const starsOf = (s: string) => Number(/([3-5])\s*つ星/.exec(s)?.[1] ?? 0);

function hotelText(stars: number[]) {
    const known = stars.filter(Boolean);
    if (!known.length) return '';
    const low = Math.min(...known);
    if (Math.max(...known) === low) return `${low}つ星ホテル`;
    // 첫날만 한 등급 위인 상품: 낮은 쪽을 앞에 써서 오해가 없게
    return known[0] > low && known.slice(1).every((n) => n === low) ? `${low}つ星ホテル（初日は${known[0]}つ星）` : `${low}〜${Math.max(...known)}つ星ホテル`;
}

function gerText(n: Record<Stay, number>) {
    const other = [n.cottage && 'コテージ', n.lodge && 'ロッジ', n.tent && 'テント'].filter(Boolean);
    const base = n.luxury ? (n.ger ? `高級ゲル（${n.ger}泊は一般）` : '高級ゲル') : n.ger ? '一般ゲル' : '';
    return [base, ...other].filter(Boolean).join('・');
}

export function cardFacts(p: RawTour): TourFacts {
    const blocks = list(p.itineraryBlocks ?? p.itinerary_blocks) as { type?: string; content?: Record<string, unknown> }[];
    const days = blocks.filter((b) => b?.type === 'dayInfo').map((b) => b.content ?? {});
    const n: Record<Stay, number> = { hotel: 0, luxury: 0, ger: 0, cottage: 0, lodge: 0, tent: 0, nightTrain: 0 };
    const stars: number[] = [];
    for (const d of days) {
        const text = `${d.accommodation ?? ''} ${d.accommodationSubtitle ?? ''}`;
        const kind = kindOf(text);
        if (!kind) continue;
        n[kind] += 1;
        if (kind === 'hotel') stars.push(starsOf(text));
    }

    const dinners = days.map((d) => String((d.meals as { dinner?: string } | undefined)?.dinner ?? '')).join(' ');
    const included = list(p.included).map(String).join(' ');
    const plan = JSON.stringify(blocks);
    // 포함 사항과 일정표 양쪽에 있을 때만 태그로
    const both = (re: RegExp) => re.test(included) && re.test(plan);
    const perks = [
        isDayOneTour(p.tags) && '初日の朝9〜10時お迎え',
        !n.luxury && n.ger > 0 && 'シャワー・トイレは共用',
        /ホルホグ/.test(dinners) && 'ホルホグの夕食',
        /しゃぶしゃぶ/.test(dinners) && 'しゃぶしゃぶの夕食',
        /サムギョプサル/.test(dinners) && 'サムギョプサルの夕食',
        both(/乗馬/) && '乗馬体験付き',
        both(/ラクダ/) && 'ラクダ乗り付き',
        both(/ボート/) && 'ボート体験付き',
        n.nightTrain > 0 && '帰りは夜行列車',
        /日本語ガイド/.test(included) && '日本語ガイド同行',
    ].filter((v): v is string => !!v);

    const ub = /ウランバートル/;
    const fromUb = ub.test(String(days[0]?.title ?? '')) || (isDayOneTour(p.tags) && ub.test(String(p.description ?? '')));

    return { departure: fromUb ? 'ウランバートル発着' : '', theme: THEMES[p.id ?? ''] ?? '', hotel: hotelText(stars), ger: gerText(n), stayPerk: n.luxury ? 'ゲル内にシャワー・トイレ' : '', perks };
}

/** 카드의 「일정 | 호텔 | 게르」 한 줄에 들어갈 값 */
export const factItems = (duration: string | undefined, facts: TourFacts | undefined) =>
    [duration?.trim() ?? '', facts?.hotel ?? '', facts?.ger ?? ''];
