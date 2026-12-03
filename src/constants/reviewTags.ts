/**
 * Optional answers on the review form (Claude Design: ReviewWrite).
 * Shared by the form and the reviews API, which stores only values from these lists.
 */
export const REVIEW_COMPANIONS = ['家族旅行', '親孝行旅行', '子連れ旅行', 'カップル旅行', '友だち旅行', 'ひとり旅'] as const;

export const REVIEW_HIGHLIGHTS = [
    { key: 'food', label: '現地の料理がおいしい', short: '料理が\nおいしい' },
    { key: 'price', label: '料金がリーズナブル', short: '料金が\nリーズナブル' },
    { key: 'plan', label: '日程が充実', short: '日程が\n充実' },
    { key: 'lodging', label: '客室が清潔', short: '客室が\n清潔' },
    { key: 'guide', label: 'ガイドが親切で細やか', short: 'ガイドが\n親切' },
    { key: 'view', label: '景色がすばらしい', short: '景色が\nすばらしい' },
] as const;

export type ReviewHighlightKey = (typeof REVIEW_HIGHLIGHTS)[number] extends { key: infer K } ? K : never;

/** Longest reviewer-written title. */
export const REVIEW_TITLE_MAX = 40;

/** Keeps only a known companion label. */
export function cleanCompanion(value: unknown): string {
    return typeof value === 'string' && (REVIEW_COMPANIONS as readonly string[]).includes(value) ? value : '';
}

/** Keeps known highlight keys, in list order, without repeats. */
export function cleanHighlights(value: unknown): ReviewHighlightKey[] {
    const picked = Array.isArray(value) ? value : [];
    return REVIEW_HIGHLIGHTS.map((h) => h.key).filter((k) => picked.includes(k));
}
