import { isDayOneTour } from './dayOneTour';

/*
 * 상품 카드에 보이는 숙소 · 픽업 두 줄. 숙소는 상품의 일정표(itinerary_blocks)에서 읽는다.
 * 일정표에 적혀 있지 않은 것은 비워 두고 카드에도 안 그린다 — 추측해서 채우지 않는다.
 */
export interface TourFacts {
    /** 「4つ星ホテル・高級ゲル」. 일반 게르가 섞이면 「主に高級ゲル」 「高級/一般ゲル」, 호텔 등급이 섞이면 「3〜4つ星ホテル」 */
    stay: string;
    /** 공항 픽업 상품과 現地発着ツアー가 다르다. 2026-12-24 에 상품 18개 모두 첫날 · 마지막 날 일정과 맞춰 봤다 */
    pickup: string;
    /** 現地発着ツアー(lib/dayOneTour.ts) */
    dayOne: boolean;
}

export const PICKUP_AIRPORT = '空港送迎（フライトに対応）';
export const PICKUP_DAY_ONE = '初日9〜10時お迎え・最終日お送り';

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
    const [lo, hi] = [Math.min(...known), Math.max(...known)];
    return `${lo === hi ? lo : `${lo}〜${hi}`}つ星ホテル`;
}

/** 홉스굴 밤은 고급 게르 또는 목조 로지라, 現地発着ツアー는 밤 수가 많아도 「主に」 라고 적지 않는다 */
function gerText(n: Record<Stay, number>, dayOne: boolean) {
    const other = [n.cottage && 'コテージ', n.lodge && 'ロッジ', n.tent && 'テント'].filter(Boolean);
    const ger = n.luxury && n.ger ? (!dayOne && n.luxury > n.ger ? '主に高級ゲル' : '高級/一般ゲル') : n.luxury ? '高級ゲル' : n.ger ? '一般ゲル' : '';
    return [ger, ...other].filter(Boolean).join('・');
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
        // 「高級ゲルまたは木造ロッジ」 — 한 밤에 두 숙소를 같이 적은 날
        if (kind === 'luxury' && /ロッジ/.test(text)) n.lodge += 1;
        if (kind === 'hotel') stars.push(starsOf(text));
    }

    const dayOne = isDayOneTour(list(p.tags));
    return {
        stay: [hotelText(stars), gerText(n, dayOne)].filter(Boolean).join('・'),
        pickup: !days.length ? '' : dayOne ? PICKUP_DAY_ONE : PICKUP_AIRPORT,
        dayOne,
    };
}

/** 작은 상품 줄(매거진 관련 투어 등)의 「일수 | 숙소」 */
export const factItems = (duration: string | undefined, facts: TourFacts | undefined) => [duration?.trim() ?? '', facts?.stay ?? ''];
