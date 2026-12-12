/**
 * 가이드 전용 모바일 링크(/guide/{토큰}) — 2026-12-12, 어드민 남은 작업 1번.
 *
 * - 토큰: 32바이트 난수(base64url 43자, 2^256 경우의 수) — 예약 ID · 날짜로 만들지 않아 추측할 수 없다.
 * - 예약 한 건에 살아 있는 링크는 하나. 새로 만들면 예전 링크는 바로 끊긴다(revoked_at).
 * - 만료: 투어 마지막 날(end_date) 다음 날 23:59(울란바토르 시각)까지. 날짜를 바꾸면 지금 날짜로 다시 계산.
 *   발급 후 180일이 지나도 끊긴다(날짜를 잘못 넣은 경우 대비). 취소 · 환불된 예약도 끊긴다.
 * - 이 표가 없으면(마이그레이션 전) 관리자 화면에 /api/migrate-db 안내, 링크는 열리지 않는다.
 */

export const GUIDE_LINKS_TABLE_SQL = `
    CREATE TABLE IF NOT EXISTS guide_links (
        token TEXT PRIMARY KEY,
        reservation_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        revoked_at TEXT,
        last_opened_at TEXT
    )
`;
export const GUIDE_LINKS_INDEX_SQL = 'CREATE INDEX IF NOT EXISTS idx_guide_links_reservation ON guide_links (reservation_id)';

/** 발급 후 최대 유효 일수 */
export const MAX_LINK_DAYS = 180;
/** 몽골(울란바토르) 시각 = UTC+8 */
const UB_OFFSET_HOURS = 8;
const DEAD_STATUSES = new Set(['cancelled', 'canceled', 'refunded']);

export const isMissingTable = (e: unknown) => /no such table/i.test(e instanceof Error ? e.message : String(e));

export const newGuideToken = (): string => {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

/** 토큰 모양만 미리 확인(아무 글자나 DB 로 보내지 않게) */
export const looksLikeToken = (t: string) => /^[A-Za-z0-9_-]{43}$/.test(t);

/** end_date(YYYY-MM-DD…) 다음 날 23:59:59(울란바토르)가 지나는 순간(UTC ms). 날짜를 못 읽으면 null. */
export const tourCutoffMs = (endDate: unknown): number | null => {
    const m = String(endDate || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    // (end + 2일) 00:00 UB = (end + 1일) 16:00 UTC
    return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + 1, 24 - UB_OFFSET_HOURS, 0, 0);
};

export interface LinkState {
    /** 링크가 지금 열리는지 */
    active: boolean;
    /** 끊기는 시각(ISO, UTC) — 둘 중 빠른 쪽 */
    expiresAt: string | null;
    reason: '' | 'revoked' | 'expired' | 'cancelled' | 'no-date';
}

export const linkState = (link: { created_at: string; revoked_at?: string | null }, reservation: { end_date?: unknown; status?: unknown }, now = Date.now()): LinkState => {
    const cutoff = tourCutoffMs(reservation.end_date);
    const created = Date.parse(link.created_at);
    const cap = Number.isNaN(created) ? 0 : created + MAX_LINK_DAYS * 86400000;
    const expires = cutoff == null ? null : Math.min(cutoff, cap);
    const expiresAt = expires == null ? null : new Date(expires).toISOString();
    if (link.revoked_at) return { active: false, expiresAt, reason: 'revoked' };
    if (DEAD_STATUSES.has(String(reservation.status || ''))) return { active: false, expiresAt, reason: 'cancelled' };
    if (expires == null) return { active: false, expiresAt, reason: 'no-date' };
    if (now >= expires) return { active: false, expiresAt, reason: 'expired' };
    return { active: true, expiresAt, reason: '' };
};

/** 예약의 살아 있는(취소하지 않은) 최신 링크. 표가 없으면 undefined. */
export const currentLink = async (db: D1Database, reservationId: string): Promise<Record<string, any> | null | undefined> => {
    try {
        return (await db.prepare('SELECT * FROM guide_links WHERE reservation_id = ? AND revoked_at IS NULL ORDER BY created_at DESC LIMIT 1')
            .bind(reservationId).first()) as Record<string, any> | null;
    } catch (e) {
        if (isMissingTable(e)) return undefined;
        throw e;
    }
};
