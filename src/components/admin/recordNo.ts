/**
 * 관리자 화면의 견적번호 · 예약번호 표시 (서버: functions/lib/recordNumbers.ts).
 * 번호(MN###)가 있으면 그대로, 없으면(마이그레이션 전 · 예전 견적) ID 앞 8자리 #26DABE4A.
 */
type WithNumber = { id: string | number; quoteNumber?: string | null; quote_number?: string | null };

export const quoteNoOf = (q: WithNumber): string =>
    q.quoteNumber || q.quote_number || `#${String(q.id).slice(0, 8).toUpperCase()}`;

/** 「MN 005」「mn-5」「#26dabe4a」처럼 적어도 같은 번호로 본다 */
export const numberKey = (v: string): string =>
    v.toLowerCase().replace(/[\s#-]/g, '').replace(/^mn0*(\d)/, 'mn$1');

export const matchesQuoteNumber = (q: WithNumber, search: string): boolean => {
    const key = numberKey(search.trim());
    if (!key) return false;
    return [q.quoteNumber, q.quote_number, String(q.id).slice(0, 8)].some((n) => !!n && numberKey(String(n)) === key);
};
