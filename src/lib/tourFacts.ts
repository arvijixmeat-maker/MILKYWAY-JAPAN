import { isDayOneTour } from './dayOneTour';

/*
 * 상품 카드에 보이는 숙소. 상품의 일정표(itinerary_blocks)에서 읽는다.
 * 일정표에 적혀 있지 않은 것은 비워 두고 카드에도 안 그린다 — 추측해서 채우지 않는다.
 */
export interface TourFacts {
    /** 「4つ星ホテル」 「3つ星ホテル（初日は4つ星）」 */
    hotel: string;
    /** 「高級ゲル」 「一般ゲル」 「高級ゲル（1泊は一般）」 */
    ger: string;
    /** 카드용 짧은 한 줄 「4つ星ホテル・高級ゲル」. 일반 게르가 섞이면 「主に高級ゲル」로 적어 과장하지 않는다 */
    stay: string;
    /** 現地発着ツアー(lib/dayOneTour.ts) */
    dayOne: boolean;
}

interface RawTour {
    id?: string;
    tags?: unknown;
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

    const hotel = hotelText(stars);
    const ger = gerText(n);
    const stay = [hotel.replace(/（.*）/, ''), n.luxury > n.ger ? ger.replace(/^高級ゲル（.*）/, '主に高級ゲル') : ger].filter(Boolean).join('・');
    return { hotel, ger, stay, dayOne: isDayOneTour(p.tags) };
}

/** 작은 상품 줄(매거진 관련 투어 등)의 「일수 | 숙소」 */
export const factItems = (duration: string | undefined, facts: TourFacts | undefined) => [duration?.trim() ?? '', facts?.stay ?? ''];
