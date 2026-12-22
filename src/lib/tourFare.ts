/*
 * 상품 카드 · 검색 · 검색엔진용 정보에 보이는 금액. 모두 「가격/옵션」 탭의 인원별 가격표(pricing_options)에서 계산한다.
 * 상품에 따로 저장된 대표 금액(price)은 가격표가 없을 때만 쓴다 — 카드와 가격표가 서로 달라지지 않게.
 * 화면(src)과 서버(functions)가 같이 쓴다.
 */
export interface TourFare {
    /** 가장 낮은 1인 금액. 0 = 아직 정하지 않음 */
    price: number;
    /** 그 금액이 되는 참가 인원. 0 = 가격표가 없어 모름 */
    people: number;
    /** 2명이 참가할 때의 1인 금액. 가격표에 없거나 최저가와 같으면 0 */
    two: number;
    /** 할인 전 금액. 저장된 대표 금액이 가격표의 최저가와 다르면 비교할 기준이 없으므로 비운다 */
    originalPrice?: number;
}

export interface FareSource {
    price?: unknown;
    originalPrice?: unknown;
    original_price?: unknown;
    pricingOptions?: unknown;
    pricing_options?: unknown;
}

const rows = (v: unknown): unknown[] => {
    if (Array.isArray(v)) return v;
    if (typeof v !== 'string' || !v) return [];
    try {
        const parsed: unknown = JSON.parse(v);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
};

const positive = (v: unknown) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : 0;
};

export function tourFare(p: FareSource): TourFare {
    const stored = positive(p.price);
    const original = positive(p.originalPrice ?? p.original_price) || undefined;
    const tiers = rows(p.pricingOptions ?? p.pricing_options)
        .map((o) => (o ?? {}) as { people?: unknown; pricePerPerson?: unknown })
        .map((o) => ({ people: positive(o.people), per: positive(o.pricePerPerson) }))
        .filter((o) => o.people && o.per)
        .sort((a, b) => a.per - b.per || a.people - b.people);
    const low = tiers[0];
    if (!low) return { price: stored, people: 0, two: 0, originalPrice: original };
    const two = tiers.find((o) => o.people === 2)?.per ?? 0;
    return { price: low.per, people: low.people, two: two === low.per ? 0 : two, originalPrice: stored === low.per ? original : undefined };
}

/** 「1名様(6名参加時)」 — 최저가가 몇 명일 때의 금액인지. 가격표가 없으면 「1名様」 */
export const farePeople = (f: TourFare) => (f.people ? `1名様(${f.people}名参加時)` : '1名様');
