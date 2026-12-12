/**
 * 예약번호 · 견적번호 (MN001, MN002 …) — 견적과 예약이 같은 번호 줄을 쓴다.
 *
 * - 새 예약은 예전처럼 reservations.reservation_number 에 MN### 를 받는다(PayPal 청구서 번호도 이 값).
 * - 새 견적은 quote_tracking.quote_number 에 다음 번호를 받는다(quotes 표에 칸을 더하지 않는 이유는 quoteTracking.ts 참고).
 * - 견적을 예약으로 바꾸면, 그 번호를 쓰는 예약이 없을 때 견적 번호를 그대로 예약번호로 쓴다
 *   — 고객과 문의부터 출발까지 같은 번호로 이야기할 수 있게.
 * - quote_tracking 표 · 칸이 없으면(마이그레이션 전) 견적 번호만 빠지고 나머지는 그대로 동작한다.
 */

export const NUMBER_PREFIX = 'MN';
export const formatRecordNumber = (n: number) => `${NUMBER_PREFIX}${String(n).padStart(3, '0')}`;

const isMissing = (e: unknown) => /no such table|no such column|has no column named/i.test(e instanceof Error ? e.message : String(e));

const maxOf = async (db: D1Database, sqlText: string): Promise<number> => {
    try {
        const row = await db.prepare(sqlText).first<{ max_num: number | null }>();
        return Number(row?.max_num || 0) || 0;
    } catch (e) {
        if (!isMissing(e)) throw e;
        return 0;
    }
};

/** 지금까지 쓴 가장 큰 번호 (예약 · 견적 모두). MN 으로 시작하는 값만 센다. */
export async function maxRecordNumber(db: D1Database): Promise<number> {
    const [r, q] = await Promise.all([
        maxOf(db, `SELECT MAX(CAST(SUBSTR(reservation_number, 3) AS INTEGER)) AS max_num FROM reservations WHERE reservation_number LIKE 'MN%'`),
        maxOf(db, `SELECT MAX(CAST(SUBSTR(quote_number, 3) AS INTEGER)) AS max_num FROM quote_tracking WHERE quote_number LIKE 'MN%'`),
    ]);
    return Math.max(r, q);
}

export async function nextRecordNumber(db: D1Database): Promise<string> {
    return formatRecordNumber((await maxRecordNumber(db)) + 1);
}

/** 견적에 번호가 없으면 다음 번호를 붙인다. 붙은(또는 이미 있던) 번호, 표가 없으면 null. */
export async function ensureQuoteNumber(db: D1Database, quoteId: string): Promise<string | null> {
    try {
        const existing = await db.prepare('SELECT quote_number FROM quote_tracking WHERE quote_id = ?').bind(quoteId)
            .first<{ quote_number: string | null }>();
        if (existing?.quote_number) return existing.quote_number;
        const number = await nextRecordNumber(db);
        await db.prepare(
            `INSERT INTO quote_tracking (quote_id, quote_number, view_count) VALUES (?, ?, 0)
             ON CONFLICT(quote_id) DO UPDATE SET quote_number = COALESCE(quote_tracking.quote_number, excluded.quote_number)`,
        ).bind(quoteId, number).run();
        return number;
    } catch (e) {
        if (!isMissing(e)) console.error('[recordNumbers] quote number failed', e);
        return null;
    }
}

/** 견적에서 만드는 예약의 번호 — 견적 번호를 아직 다른 예약이 쓰지 않았으면 그 번호. */
export async function reservationNumberFor(db: D1Database, quoteId?: string): Promise<string> {
    if (quoteId) {
        try {
            const row = await db.prepare('SELECT quote_number FROM quote_tracking WHERE quote_id = ?').bind(quoteId)
                .first<{ quote_number: string | null }>();
            const qn = row?.quote_number || '';
            if (qn) {
                const taken = await db.prepare('SELECT 1 AS x FROM reservations WHERE reservation_number = ? LIMIT 1').bind(qn).first();
                if (!taken) return qn;
            }
        } catch (e) {
            if (!isMissing(e)) console.error('[recordNumbers] quote number lookup failed', e);
        }
    }
    return nextRecordNumber(db);
}

/**
 * 번호가 없는 예전 예약 · 견적에 번호를 붙인다(만든 순서대로, 지금 가장 큰 번호 다음부터).
 * 이미 번호가 있는 행은 건드리지 않는다 — 고객에게 보낸 번호 · PayPal 청구서 번호가 바뀌지 않게.
 */
export async function backfillRecordNumbers(db: D1Database): Promise<{ reservations: number; quotes: number }> {
    let next = (await maxRecordNumber(db)) + 1;
    let reservationsDone = 0;
    let quotesDone = 0;
    const { results: resRows } = await db.prepare(
        `SELECT id FROM reservations WHERE reservation_number IS NULL OR TRIM(reservation_number) = '' ORDER BY created_at, id`,
    ).all<{ id: string }>();
    for (const r of resRows || []) {
        await db.prepare('UPDATE reservations SET reservation_number = ? WHERE id = ?').bind(formatRecordNumber(next), r.id).run();
        next += 1;
        reservationsDone += 1;
    }
    const { results: quoteRows } = await db.prepare(
        `SELECT q.id FROM quotes q LEFT JOIN quote_tracking t ON t.quote_id = q.id
         WHERE t.quote_number IS NULL OR TRIM(t.quote_number) = '' ORDER BY q.created_at, q.id`,
    ).all<{ id: string }>();
    for (const q of quoteRows || []) {
        await db.prepare(
            `INSERT INTO quote_tracking (quote_id, quote_number, view_count) VALUES (?, ?, 0)
             ON CONFLICT(quote_id) DO UPDATE SET quote_number = excluded.quote_number`,
        ).bind(q.id, formatRecordNumber(next)).run();
        next += 1;
        quotesDone += 1;
    }
    return { reservations: reservationsDone, quotes: quotesDone };
}
