/**
 * 견적 발송 · 열람 기록 + 병합 이력 (관리자 전용 데이터).
 *
 * quotes 표에 칸을 더하지 않고 따로 둔 이유: quotes 는 drizzle `select()` 로 모든 칸을 읽어서,
 * 운영에서 /api/migrate-db 를 열기 전에 칸이 없으면 견적 조회가 통째로 실패한다.
 * 이 표가 없어도(마이그레이션 전) 견적 화면은 그대로 동작하고 기록만 빠진다.
 *
 * quotes.admin_note 는 고객 견적 화면에 「担当者より」로 나가는 글이라 병합 이력을 넣으면 안 된다.
 */

export const QUOTE_TRACKING_TABLE_SQL = `
    CREATE TABLE IF NOT EXISTS quote_tracking (
        quote_id TEXT PRIMARY KEY,
        sent_at TEXT,
        first_viewed_at TEXT,
        last_viewed_at TEXT,
        view_count INTEGER DEFAULT 0,
        merged TEXT
    )
`;

/** 나중에 더한 칸 — /api/migrate-db 가 추가한다. 없어도 발송 · 상태는 그대로 동작하고 실패 표시만 남지 않는다. */
export const QUOTE_TRACKING_ADDED_COLUMNS = ['sent_via TEXT', 'send_failed_at TEXT', 'send_error TEXT'];

/** 병합으로 지워진 견적의 내용 (관리자 견적 상세에 보여 준다) */
export interface MergedQuoteSnapshot {
    id: string;
    mergedAt: string;
    createdAt: string | null;
    name: string;
    email: string;
    phone: string;
    destination: string;
    headcount: string;
    period: string;
    budget: string;
    request: string;
}

export interface QuoteTracking {
    sentAt: string | null;
    /** mail = 사이트 메일이 실제로 나감 · manual = 관리자가 링크를 직접 전달했다고 표시 · null = 이 칸이 생기기 전 기록 */
    sentVia: string | null;
    /** 마지막 메일 발송이 실패한 시각 (그 뒤에 보냈으면 null) */
    sendFailedAt: string | null;
    sendError: string | null;
    firstViewedAt: string | null;
    lastViewedAt: string | null;
    viewCount: number;
    merged: MergedQuoteSnapshot[];
    /** 견적번호 MN### (functions/lib/recordNumbers.ts) — 칸이 없으면 null */
    quoteNumber: string | null;
}

const isMissingColumn = (e: unknown) => /no such column|has no column/i.test(e instanceof Error ? e.message : String(e));
const isMissingTable = (e: unknown) => /no such table/i.test(e instanceof Error ? e.message : String(e));

const parseMerged = (value: unknown): MergedQuoteSnapshot[] => {
    if (typeof value !== 'string' || !value) return [];
    try {
        const list = JSON.parse(value);
        return Array.isArray(list) ? list : [];
    } catch {
        return [];
    }
};

const rowToTracking = (row: Record<string, unknown>): QuoteTracking => ({
    sentAt: (row.sent_at as string) || null,
    sentVia: (row.sent_via as string) || null,
    sendFailedAt: (row.send_failed_at as string) || null,
    sendError: (row.send_error as string) || null,
    firstViewedAt: (row.first_viewed_at as string) || null,
    lastViewedAt: (row.last_viewed_at as string) || null,
    viewCount: Number(row.view_count) || 0,
    merged: parseMerged(row.merged),
    quoteNumber: (row.quote_number as string) || null,
});

/** 모든 견적의 기록. 표가 없으면 ready: false (화면은 기록 없이 그린다). */
export async function loadQuoteTracking(db: D1Database): Promise<{ ready: boolean; byId: Map<string, QuoteTracking> }> {
    const byId = new Map<string, QuoteTracking>();
    try {
        const { results } = await db.prepare('SELECT * FROM quote_tracking').all<Record<string, unknown>>();
        for (const row of results || []) byId.set(String(row.quote_id), rowToTracking(row));
        return { ready: true, byId };
    } catch (e) {
        if (!isMissingTable(e)) console.error('[quoteTracking] load failed', e);
        return { ready: false, byId };
    }
}

/** 시각은 모두 ISO(UTC, …Z) — datetime('now') 형식은 브라우저가 현지 시각으로 읽어 어긋난다. */

/** 견적을 고객에게 보냈다(상태가 「발송됨」이 됨) — 다시 보내면 시각을 새로 찍는다. */
export async function markQuoteSent(db: D1Database, quoteId: string, via: 'mail' | 'manual'): Promise<void> {
    const now = new Date().toISOString();
    try {
        await db.prepare(
            `INSERT INTO quote_tracking (quote_id, sent_at, sent_via, view_count) VALUES (?, ?, ?, 0)
             ON CONFLICT(quote_id) DO UPDATE SET sent_at = excluded.sent_at, sent_via = excluded.sent_via,
                send_failed_at = NULL, send_error = NULL`,
        ).bind(quoteId, now, via).run();
        return;
    } catch (e) {
        if (!isMissingColumn(e)) {
            if (!isMissingTable(e)) console.error('[quoteTracking] mark sent failed', e);
            return;
        }
    }
    // 마이그레이션 전 — 발송 시각만 찍는다
    try {
        await db.prepare(
            `INSERT INTO quote_tracking (quote_id, sent_at, view_count) VALUES (?, ?, 0)
             ON CONFLICT(quote_id) DO UPDATE SET sent_at = excluded.sent_at`,
        ).bind(quoteId, now).run();
    } catch (e) {
        if (!isMissingTable(e)) console.error('[quoteTracking] mark sent failed', e);
    }
}

/** 메일이 나가지 않았다 — 예전에 보낸 기록(sent_at)은 그대로 둔다. */
async function markQuoteSendFailed(db: D1Database, quoteId: string, error: string): Promise<void> {
    try {
        await db.prepare(
            `INSERT INTO quote_tracking (quote_id, send_failed_at, send_error, view_count) VALUES (?, ?, ?, 0)
             ON CONFLICT(quote_id) DO UPDATE SET send_failed_at = excluded.send_failed_at, send_error = excluded.send_error`,
        ).bind(quoteId, new Date().toISOString(), error.slice(0, 300)).run();
    } catch (e) {
        if (!isMissingTable(e) && !isMissingColumn(e)) console.error('[quoteTracking] mark failed failed', e);
    }
}

/**
 * 견적 메일을 보낸 결과를 견적에 남기고, 바뀐 상태를 돌려준다.
 * 나갔을 때만 「발송됨」(answered). 실패하면 「발송됨」으로 바꾸지 않고, 신규였던 견적만 「작성중」이 된다.
 */
export async function recordQuoteMailResult(db: D1Database, quoteId: string, emailed: boolean, error: string): Promise<string | null> {
    if (emailed) {
        await db.prepare("UPDATE quotes SET status = 'answered', updated_at = ? WHERE id = ? AND status IS NOT 'converted'")
            .bind(new Date().toISOString(), quoteId).run();
        await markQuoteSent(db, quoteId, 'mail');
    } else {
        await db.prepare("UPDATE quotes SET status = 'processing' WHERE id = ? AND (status IS NULL OR status IN ('new', 'pending'))")
            .bind(quoteId).run();
        await markQuoteSendFailed(db, quoteId, error);
    }
    const row = await db.prepare('SELECT status FROM quotes WHERE id = ?').bind(quoteId).first<{ status: string | null }>();
    return row?.status ?? null;
}

const SENT_STATUSES = new Set(['answered', 'reservation_requested', 'converted']);

/**
 * 고객이 견적 페이지를 열었다. 보내기 전(작성 중)에 연 것은 세지 않는다.
 * 이 기능 전에 보낸 견적은 발송 시각이 없으므로 견적의 마지막 수정 시각을 발송 시각으로 삼는다.
 */
export async function recordQuoteView(db: D1Database, quoteId: string): Promise<'recorded' | 'not-sent' | 'unavailable'> {
    try {
        const quote = await db.prepare('SELECT status, updated_at FROM quotes WHERE id = ?').bind(quoteId)
            .first<{ status: string | null; updated_at: string | null }>();
        if (!quote || !SENT_STATUSES.has(String(quote.status))) return 'not-sent';
        const now = new Date().toISOString();
        await db.prepare(
            `INSERT INTO quote_tracking (quote_id, sent_at, first_viewed_at, last_viewed_at, view_count)
             VALUES (?, ?, ?, ?, 1)
             ON CONFLICT(quote_id) DO UPDATE SET
                sent_at = COALESCE(quote_tracking.sent_at, excluded.sent_at),
                first_viewed_at = COALESCE(quote_tracking.first_viewed_at, excluded.first_viewed_at),
                last_viewed_at = excluded.last_viewed_at,
                view_count = COALESCE(quote_tracking.view_count, 0) + 1`,
        ).bind(quoteId, quote.updated_at || null, now, now).run();
        return 'recorded';
    } catch (e) {
        if (!isMissingTable(e)) console.error('[quoteTracking] view failed', e);
        return 'unavailable';
    }
}

/** 병합 이력 덧붙이기용 — 지금 저장된 이력을 읽는다 (표가 없으면 null). */
export async function readMergedSnapshots(db: D1Database, quoteId: string): Promise<MergedQuoteSnapshot[] | null> {
    try {
        const row = await db.prepare('SELECT merged FROM quote_tracking WHERE quote_id = ?').bind(quoteId).first<{ merged: string | null }>();
        return parseMerged(row?.merged);
    } catch (e) {
        if (!isMissingTable(e)) console.error('[quoteTracking] read merged failed', e);
        return null;
    }
}

export const upsertMergedStatement = (db: D1Database, quoteId: string, merged: MergedQuoteSnapshot[]) =>
    db.prepare(
        `INSERT INTO quote_tracking (quote_id, merged, view_count) VALUES (?, ?, 0)
         ON CONFLICT(quote_id) DO UPDATE SET merged = excluded.merged`,
    ).bind(quoteId, JSON.stringify(merged));
