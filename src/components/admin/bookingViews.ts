/**
 * 대시보드의 「오늘 처리할 일」과 통합 예약 관리 목록이 같은 기준으로 세도록 한곳에 둔 규칙.
 * 대시보드 칸을 누르면 /admin/reservations?stage=… 또는 ?view=… 로 가서 그 건만 걸러 보인다.
 */
const DAY_MS = 24 * 60 * 60 * 1000;

/** 배정표(숙소배정 「날짜별 배정」)와 같은 대상 — 확정 · 결제된 예약 */
export const BOOKED_STATUSES = new Set(['confirmed', 'paid']);

/** 서버 시각 → ms. D1 의 "YYYY-MM-DD HH:MM:SS"(UTC)는 Z 를 붙여 읽는다 */
export const serverMs = (v?: string | null): number => {
    if (!v) return NaN;
    const t = String(v).trim();
    return Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(t) ? t : `${t.replace(' ', 'T')}Z`);
};

type QuoteTime = { status?: string; updatedAt?: string | null; updated_at?: string | null; tracking?: { sentAt?: string | null } | null };
/** 견적을 보낸 지 3일이 지났는데 아직 예약 요청이 없는 견적 (상태가 그대로 「발송됨」) */
export const isQuietQuote = (q: QuoteTime, nowMs = Date.now()): boolean => {
    if (q.status !== 'answered') return false;
    const sent = serverMs(q.tracking?.sentAt || q.updatedAt || q.updated_at);
    return Number.isFinite(sent) && nowMs - sent >= 3 * DAY_MS;
};

/** 계약서를 보냈지만 고객이 아직 작성하지 않은, 출발 전 확정 예약 (날짜는 YYYY-MM-DD) */
export const isContractWaiting = (r: { status?: string; startDate?: string; contractSent: boolean; contractFilled: boolean }, today: string): boolean =>
    r.contractSent && !r.contractFilled && BOOKED_STATUSES.has(String(r.status)) && (!r.startDate || r.startDate >= today);

export type BookingView = 'quiet' | 'contract' | 'soon' | 'contract_sent';
export const BOOKING_VIEW_LABEL: Record<BookingView, string> = {
    quiet: '보낸 지 3일이 지나도 답이 없는 견적',
    contract: '고객이 계약서를 아직 작성하지 않은 예약',
    soon: '30일 안에 출발하는 투어',
    contract_sent: '계약서를 보낸 예약',
};
export const stageHref = (stage: string) => `/admin/reservations?stage=${stage}`;
export const viewHref = (view: BookingView) => `/admin/reservations?view=${view}`;
export const openHref = (id: string, tab?: 'order' | 'pay' | 'assign' | 'memo') =>
    `/admin/reservations?open=${encodeURIComponent(id)}${tab ? `&tab=${tab}` : ''}`;
