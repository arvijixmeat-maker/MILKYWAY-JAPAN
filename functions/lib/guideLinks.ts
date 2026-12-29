/**
 * 가이드 전용 모바일 링크(/guide/{토큰}) — 2026-12-12, 어드민 남은 작업 1번.
 *
 * - 토큰: 32바이트 난수(base64url 43자, 2^256 경우의 수) — 예약 ID · 날짜로 만들지 않아 추측할 수 없다.
 * - 예약 한 건에 살아 있는 링크는 하나. 새로 만들면 예전 링크는 바로 끊긴다(revoked_at).
 * - 만료: 투어 마지막 날(end_date) 다음 날 23:59(울란바토르 시각)까지. 날짜를 바꾸면 지금 날짜로 다시 계산.
 *   발급 후 180일이 지나도 끊긴다(날짜를 잘못 넣은 경우 대비). 취소 · 환불된 예약도 끊긴다.
 * - 이 표가 없으면(마이그레이션 전) 관리자 화면에 /api/migrate-db 안내, 링크는 열리지 않는다.
 */

import { SettleError } from './tourSettlements';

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

/** extraUntil = 사무실이 투어가 끝난 뒤 더 열어 둔 시각(정산서 linkExtraUntil) — 180일 한도는 그대로 */
export const linkState = (link: { created_at: string; revoked_at?: string | null }, reservation: { end_date?: unknown; status?: unknown }, now = Date.now(), extraUntil = ''): LinkState => {
    const tourEnd = tourCutoffMs(reservation.end_date);
    const extra = Date.parse(extraUntil);
    const cutoff = tourEnd != null && Number.isFinite(extra) ? Math.max(tourEnd, extra) : tourEnd;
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

/* ── 발급 · 끊기 · 기록 (2026-12-12, 가이드 링크 실무 개선 2 · 3번) ── */

/**
 * 나중에 더한 칸 — /api/migrate-db 가 ALTER 로 붙인다. 칸이 없어도 발급 · 끊기는 되고(이 칸만 빠짐),
 * 처리 이력에는 「누가(자동/담당자) · 왜 끊겼는지」만 덜 자세히 나온다.
 * - created_by: 'admin'(담당자가 버튼으로) | 'auto'(담당 가이드를 배정할 때 저절로)
 * - guide_name: 발급할 때의 담당 가이드 이름(이력 표시용)
 * - revoke_reason: 'reissued'(새 링크로 바꿈) | 'guide-changed' | 'guide-removed' | 'manual'(링크 끊기 버튼)
 */
export const GUIDE_LINKS_ADDED_COLUMNS = ['created_by TEXT', 'guide_name TEXT', 'revoke_reason TEXT'];

export type IssuedBy = 'admin' | 'auto';
export type RevokeReason = 'reissued' | 'guide-changed' | 'guide-removed' | 'manual';

const isMissingColumn = (e: unknown) => /no (such )?column|has no column named/i.test(e instanceof Error ? e.message : String(e));

/** 예약의 지금 링크를 끊고 새 링크를 만든다. 표가 없으면 예외(isMissingTable). */
export const issueGuideLink = async (
    db: D1Database,
    reservationId: string,
    opts: { by: IssuedBy; oldReason: RevokeReason; guideName?: string },
): Promise<{ token: string; created_at: string; last_opened_at: null; created_by: IssuedBy }> => {
    const token = newGuideToken();
    const now = new Date().toISOString();
    try {
        await db.batch([
            db.prepare('UPDATE guide_links SET revoked_at = ?, revoke_reason = ? WHERE reservation_id = ? AND revoked_at IS NULL').bind(now, opts.oldReason, reservationId),
            db.prepare('INSERT INTO guide_links (token, reservation_id, created_at, created_by, guide_name) VALUES (?, ?, ?, ?, ?)')
                .bind(token, reservationId, now, opts.by, String(opts.guideName || '').slice(0, 80)),
        ]);
    } catch (e) {
        if (!isMissingColumn(e)) throw e;
        // /api/migrate-db 전(새 칸 없음) — 예전 방식 그대로
        await db.batch([
            db.prepare('UPDATE guide_links SET revoked_at = ? WHERE reservation_id = ? AND revoked_at IS NULL').bind(now, reservationId),
            db.prepare('INSERT INTO guide_links (token, reservation_id, created_at) VALUES (?, ?, ?)').bind(token, reservationId, now),
        ]);
    }
    return { token, created_at: now, last_opened_at: null, created_by: opts.by };
};

/** 예약의 살아 있는 링크를 끊는다. 끊은 개수. 표가 없으면 예외(isMissingTable). */
export const revokeGuideLinks = async (db: D1Database, reservationId: string, reason: RevokeReason): Promise<number> => {
    const now = new Date().toISOString();
    let res: any;
    try {
        res = await db.prepare('UPDATE guide_links SET revoked_at = ?, revoke_reason = ? WHERE reservation_id = ? AND revoked_at IS NULL').bind(now, reason, reservationId).run();
    } catch (e) {
        if (!isMissingColumn(e)) throw e;
        res = await db.prepare('UPDATE guide_links SET revoked_at = ? WHERE reservation_id = ? AND revoked_at IS NULL').bind(now, reservationId).run();
    }
    return Number(res?.meta?.changes || 0);
};

/** 담당 가이드가 같은 사람인지 가르는 열쇠(가이드 관리 id, 없으면 직접 적은 이름) */
export const guideKeyOf = (g: any): string => {
    if (!g || typeof g !== 'object') return '';
    if (g.id) return `id:${String(g.id)}`;
    const name = String(g.name || '').trim();
    return name ? `nm:${name}` : '';
};

/**
 * 담당 가이드가 바뀐 뒤(예약 저장 API) — 링크를 저절로 맞춘다.
 * - 가이드를 새로 배정 → 링크가 없으면 만들고, 다른 가이드의 링크가 살아 있으면 새 링크로 바꾼다(예전 가이드는 못 엶).
 * - 배정을 뺌 → 살아 있는 링크를 끊는다.
 * - 취소 · 환불 예약은 만들지 않는다. 표가 없거나 실패해도 예약 저장은 그대로(조용히 건너뜀).
 */
export const syncGuideLinkOnAssign = async (db: D1Database, reservationId: string, prevGuide: any, nextGuide: any, status?: unknown): Promise<'issued' | 'reissued' | 'revoked' | ''> => {
    const prevKey = guideKeyOf(prevGuide);
    const nextKey = guideKeyOf(nextGuide);
    if (prevKey === nextKey) return '';
    try {
        if (!nextKey) {
            const n = await revokeGuideLinks(db, reservationId, 'guide-removed');
            return n ? 'revoked' : '';
        }
        if (DEAD_STATUSES.has(String(status || ''))) return '';
        const current = await currentLink(db, reservationId);
        if (current === undefined) return '';
        // 같은 사람(목록에서 다시 고르거나 이름만 적었다가 목록에서 고른 경우) — 링크 그대로
        const prevName = String(prevGuide?.name || '').trim();
        const nextName = String(nextGuide?.name || '').trim();
        const samePerson = !!prevKey && !!prevName && prevName === nextName;
        // 가이드 배정 전에 담당자가 만들어 이미 보냈을 수 있는 링크 — 끊지 않고 가이드 이름만 붙인다
        const preAssignLink = !prevKey && !!current;
        if (current && (samePerson || preAssignLink)) {
            try { await db.prepare('UPDATE guide_links SET guide_name = ? WHERE token = ?').bind(nextName, current.token).run(); } catch { /* 칸이 아직 없음 */ }
            return '';
        }
        await issueGuideLink(db, reservationId, { by: 'auto', oldReason: 'guide-changed', guideName: String(nextGuide?.name || '') });
        return current ? 'reissued' : 'issued';
    } catch (e) {
        console.error('guide link auto sync failed', e);
        return '';
    }
};

/** 투어가 끝난 뒤 링크를 다시 열어 주는 날수(정산을 고치거나 늦게 제출할 때) */
export const EXTRA_DAYS = 7;

/**
 * 예약의 가이드 링크를 쓸 수 있게 한다 — 살아 있으면 그대로, 투어가 끝나 만료됐으면 EXTRA_DAYS 만큼 더, 없거나 180일이 지났으면 새로.
 * peek 이면 바꾸지 않고 지금 열리는 링크만 돌려준다(없으면 null). 돌려준 extraUntil 은 호출하는 쪽이 정산서에 저장한다.
 */
export const openGuideLink = async (
    db: D1Database, reservation: Record<string, any>, extraUntil: string, opts: { peek?: boolean; guideName?: string } = {},
): Promise<{ token: string; expiresAt: string; extraUntil: string } | null> => {
    const id = String(reservation.id);
    const link = await currentLink(db, id);
    const state = link ? linkState(link as { created_at: string }, reservation, Date.now(), extraUntil) : null;
    if (link && state?.active) return { token: String(link.token), expiresAt: state.expiresAt || '', extraUntil };
    if (opts.peek) return null;
    if (DEAD_STATUSES.has(String(reservation.status || ''))) throw new SettleError('취소 · 환불된 예약이라 링크를 만들 수 없습니다.', 409);
    const cutoff = tourCutoffMs(reservation.end_date);
    if (cutoff == null) throw new SettleError('예약에 귀국일이 없어 링크를 만들 수 없습니다. 날짜를 먼저 넣어 주세요.', 409);
    const now = Date.now();
    const extra = cutoff <= now ? new Date(now + EXTRA_DAYS * 86400000).toISOString() : extraUntil;
    const reuse = link && linkState(link as { created_at: string }, reservation, now, extra).active;
    const token = reuse ? String(link.token) : (await issueGuideLink(db, id, { by: 'admin', oldReason: 'reissued', guideName: opts.guideName })).token;
    const created = reuse ? String(link.created_at) : new Date(now).toISOString();
    return { token, expiresAt: linkState({ created_at: created }, reservation, now, extra).expiresAt || '', extraUntil: extra };
};

export interface GuideLinkEvent {
    at: string;
    kind: 'issued' | 'reissued' | 'revoked';
    by: IssuedBy | '';
    reason: RevokeReason | '';
    guideName: string;
}

/**
 * 예약의 링크 발급 · 재발급 · 끊김 기록 — guide_links 줄에서 그대로 읽는다(예약 history 에 따로 적지 않음:
 * 관리자 화면이 예약 전체를 다시 저장할 때 서버가 넣은 줄이 지워질 수 있고, history 는 고객 화면에도 나간다).
 * 새 링크로 바꾸면서 끊긴 예전 링크는 「재발급」 한 줄로 합친다.
 */
export const guideLinkEvents = async (db: D1Database, reservationId: string): Promise<GuideLinkEvent[] | undefined> => {
    let rows: Record<string, any>[] = [];
    try {
        rows = ((await db.prepare('SELECT * FROM guide_links WHERE reservation_id = ? ORDER BY created_at ASC').bind(reservationId).all()).results || []) as Record<string, any>[];
    } catch (e) {
        if (isMissingTable(e)) return undefined;
        throw e;
    }
    const createdAts = new Set(rows.map((r) => String(r.created_at || '')));
    const out: GuideLinkEvent[] = [];
    rows.forEach((r, i) => {
        out.push({
            at: String(r.created_at || ''),
            kind: i > 0 && rows[i - 1].revoked_at && createdAts.has(String(rows[i - 1].revoked_at)) && String(rows[i - 1].revoked_at) === String(r.created_at) ? 'reissued' : 'issued',
            by: r.created_by === 'auto' ? 'auto' : r.created_by === 'admin' ? 'admin' : '',
            reason: '',
            guideName: String(r.guide_name || ''),
        });
        // 새 링크로 바꾸면서 끊긴 것은 위 「재발급」에 들어감 — 따로 적지 않는다
        if (r.revoked_at && !createdAts.has(String(r.revoked_at))) {
            out.push({ at: String(r.revoked_at), kind: 'revoked', by: '', reason: (r.revoke_reason || '') as RevokeReason | '', guideName: String(r.guide_name || '') });
        }
    });
    return out.sort((a, b) => a.at.localeCompare(b.at));
};

/** 배정표용 — 예약마다 살아 있는(끊지 않은) 최신 링크. 표가 없으면 undefined. */
export const latestLinksByReservation = async (db: D1Database): Promise<Map<string, Record<string, any>> | undefined> => {
    let rows: Record<string, any>[] = [];
    try {
        rows = ((await db.prepare(
            `SELECT g.token, g.reservation_id, g.created_at, g.last_opened_at, r.end_date, r.status
             FROM guide_links g JOIN reservations r ON r.id = g.reservation_id
             WHERE g.revoked_at IS NULL ORDER BY g.created_at ASC`,
        ).all()).results || []) as Record<string, any>[];
    } catch (e) {
        if (isMissingTable(e)) return undefined;
        throw e;
    }
    const map = new Map<string, Record<string, any>>();
    for (const r of rows) map.set(String(r.reservation_id), r); // 뒤(최신)가 덮음
    return map;
};
