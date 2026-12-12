/**
 * 잔금 현금 영수증 · 고객 서명 (2026-12-12, 오너 요청) — 가이드 화면 「お金 → 残金」에서
 * 가이드가 고객에게 영수증(領収書)을 보여 주고, 고객이 손가락으로 서명해 제출한다.
 *
 * - 서명 그림(PNG)은 R2 `private/receipts/<예약 ID>/<영수증 ID>.png` — `/api/images` 는 `private/` 를 내주지 않는다.
 *   관리자는 `GET /api/balance-receipts/:id/image`(requireAdmin)로만 본다.
 * - 기록은 D1 `balance_receipts`(이 파일). 표가 없으면(/api/migrate-db 전) 제출은 503 안내.
 * - 제출하면 tour_ops.balance_*(가이드 기록)도 같이 적혀 수금 체크보드에 「가이드 기록」으로 뜬다.
 * - 관리자가 「잔금 처리」를 누르면 reservations.balance_status = 'paid' + 영수증 status = 'processed'.
 * - 같은 예약에서 다시 서명하면 예전 제출본은 status = 'replaced'(지우지 않음).
 */

export const BALANCE_RECEIPTS_TABLE_SQL = `
    CREATE TABLE IF NOT EXISTS balance_receipts (
        id TEXT PRIMARY KEY,
        reservation_id TEXT NOT NULL,
        amount INTEGER,
        signer_name TEXT,
        collected_by TEXT,
        guide_name TEXT,
        r2_key TEXT,
        status TEXT,
        signed_at TEXT,
        processed_at TEXT,
        processed_by TEXT
    )
`;
export const BALANCE_RECEIPTS_INDEX_SQL = 'CREATE INDEX IF NOT EXISTS idx_balance_receipts_reservation ON balance_receipts (reservation_id)';

export type ReceiptStatus = 'submitted' | 'processed' | 'replaced';

export interface BalanceReceipt {
    id: string;
    reservationId: string;
    amount: number;
    signerName: string;
    collectedBy: string;
    guideName: string;
    status: ReceiptStatus;
    signedAt: string;
    processedAt: string;
    processedBy: string;
}

export const isMissingReceiptTable = (e: unknown) => /no such table/i.test(e instanceof Error ? e.message : String(e));

const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v));

export const rowToReceipt = (row: Record<string, unknown>): BalanceReceipt => ({
    id: str(row.id),
    reservationId: str(row.reservation_id),
    amount: Number(row.amount) || 0,
    signerName: str(row.signer_name),
    collectedBy: str(row.collected_by),
    guideName: str(row.guide_name),
    status: (['submitted', 'processed', 'replaced'].includes(str(row.status)) ? str(row.status) : 'submitted') as ReceiptStatus,
    signedAt: str(row.signed_at),
    processedAt: str(row.processed_at),
    processedBy: str(row.processed_by),
});

/** 서명 PNG data URL 검사 — 계약서 서명과 같은 규칙(PNG 만, 400KB 이하) */
export const SIGNATURE_RE = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/;
export const SIGNATURE_MAX = 400_000;

export const pngBytes = (dataUrl: string): Uint8Array => {
    const bin = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
};

/** PNG 머리 8바이트 확인 */
export const isPng = (b: Uint8Array) =>
    b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a;

/** 예약의 살아 있는(대체되지 않은) 최신 영수증. 표가 없으면 undefined. */
export const latestReceipt = async (db: D1Database, reservationId: string): Promise<BalanceReceipt | null | undefined> => {
    try {
        const row = await db.prepare(
            "SELECT * FROM balance_receipts WHERE reservation_id = ? AND status != 'replaced' ORDER BY signed_at DESC LIMIT 1",
        ).bind(reservationId).first();
        return row ? rowToReceipt(row as Record<string, unknown>) : null;
    } catch (e) {
        if (isMissingReceiptTable(e)) return undefined;
        throw e;
    }
};

/** 모든 예약의 살아 있는 최신 영수증(예약 ID → 영수증). 표가 없으면 null. */
export const latestReceiptsByReservation = async (db: D1Database): Promise<Map<string, BalanceReceipt> | null> => {
    try {
        const res = await db.prepare("SELECT * FROM balance_receipts WHERE status != 'replaced' ORDER BY signed_at ASC").all();
        const map = new Map<string, BalanceReceipt>();
        for (const row of (res.results || []) as Record<string, unknown>[]) {
            const r = rowToReceipt(row);
            map.set(r.reservationId, r); // 뒤의(최신) 것이 덮어씀
        }
        return map;
    } catch (e) {
        if (isMissingReceiptTable(e)) return null;
        throw e;
    }
};
