import type { HistoryEntry } from '../../src/lib/customerMail';

/** 예약 기록 한 줄을 DB 에서 바로 덧붙인다 — 읽고 다시 쓰지 않으므로 그사이 다른 기록을 지우지 않는다. */
export async function appendReservationHistory(db: D1Database, reservationId: string, entry: HistoryEntry): Promise<void> {
    await db.prepare(
        `UPDATE reservations
         SET history = json_insert(CASE WHEN json_valid(history) AND json_type(history) = 'array' THEN history ELSE '[]' END, '$[#]', json(?))
         WHERE id = ?`,
    ).bind(JSON.stringify(entry), reservationId).run();
}

export async function readReservationHistory(db: D1Database, reservationId: string): Promise<HistoryEntry[]> {
    const row = await db.prepare('SELECT history FROM reservations WHERE id = ?').bind(reservationId).first<{ history: string | null }>();
    try {
        const list = row?.history ? JSON.parse(row.history) : [];
        return Array.isArray(list) ? list : [];
    } catch {
        return [];
    }
}

/** 고객 메일이 나가지 않았다는 기록 — 관리자 처리 이력에만 보인다(고객 화면에는 나가지 않음) */
export async function recordCustomerMailFailure(db: D1Database, reservationId: string, mail: string, reason: string): Promise<void> {
    try {
        await appendReservationHistory(db, reservationId, {
            type: 'customer_mail_failed', mail, timestamp: new Date().toISOString(), reason: reason.slice(0, 300),
        });
    } catch (e) {
        console.error('[customerMail] could not record failure', e);
    }
}
