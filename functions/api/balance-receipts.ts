import { Hono } from 'hono';
import { requireAdmin } from '../lib/adminAuth';
import { isMissingReceiptTable, latestReceiptsByReservation, rowToReceipt } from '../lib/balanceReceipts';
import { listTourOps, saveTourOps } from '../lib/tourOps';

/**
 * 고객이 서명한 잔금 영수증 (관리자 전용) — functions/lib/balanceReceipts.ts
 * GET  /api/balance-receipts                 → { ready, receipts: { [예약 ID]: 최신 영수증 } }
 * GET  /api/balance-receipts/:id/image       → 서명 PNG
 * POST /api/balance-receipts/:id/process     → 잔금 처리: reservations.balance_status = 'paid' + 영수증 processed
 */
const app = new Hono<{ Bindings: Env }>();

const NEEDS_MIGRATION = { error: '잔금 영수증 표가 아직 없습니다. /api/migrate-db 를 한 번 열어 주세요.', needsMigration: true };

app.get('/', requireAdmin, async (c) => {
    const map = await latestReceiptsByReservation(c.env.DB);
    if (!map) return c.json({ ready: false, receipts: {} });
    return c.json({ ready: true, receipts: Object.fromEntries(map) });
});

const load = async (db: D1Database, id: string) => {
    try {
        return (await db.prepare('SELECT * FROM balance_receipts WHERE id = ?').bind(id).first()) as Record<string, unknown> | null;
    } catch (e) {
        if (isMissingReceiptTable(e)) return undefined;
        throw e;
    }
};

app.get('/:id/image', requireAdmin, async (c) => {
    const row = await load(c.env.DB, c.req.param('id'));
    if (!row || !row.r2_key) return c.json({ error: 'not found' }, 404);
    const obj = await c.env.BUCKET.get(String(row.r2_key));
    if (!obj) return c.json({ error: 'not found' }, 404);
    return new Response(obj.body, {
        headers: {
            'Content-Type': 'image/png',
            'Cache-Control': 'private, no-store',
            'X-Content-Type-Options': 'nosniff',
        },
    });
});

app.post('/:id/process', requireAdmin, async (c) => {
    const db = c.env.DB;
    const row = await load(db, c.req.param('id'));
    if (row === undefined) return c.json(NEEDS_MIGRATION, 503);
    if (!row) return c.json({ error: '영수증을 찾을 수 없습니다.' }, 404);
    const receipt = rowToReceipt(row);
    if (receipt.status === 'replaced') return c.json({ error: '다시 서명된 영수증이 있습니다. 최신 영수증에서 처리해 주세요.' }, 409);
    const now = new Date().toISOString();
    await db.batch([
        db.prepare("UPDATE reservations SET balance_status = 'paid', updated_at = ? WHERE id = ?").bind(now, receipt.reservationId),
        db.prepare("UPDATE balance_receipts SET status = 'processed', processed_at = ?, processed_by = 'admin' WHERE id = ?").bind(now, receipt.id),
    ]);
    // 받은 사람 기록이 비어 있으면 영수증의 받은 사람으로 채움
    const ops = ((await listTourOps(db)) || []).find((o) => o.reservationId === receipt.reservationId);
    if (ops !== undefined && !ops?.balanceAt) {
        await saveTourOps(db, receipt.reservationId, { balanceBy: receipt.collectedBy, balanceRole: 'guide', balanceAt: receipt.signedAt.slice(0, 10) }).catch(() => null);
    }
    return c.json({ receipt: { ...receipt, status: 'processed', processedAt: now, processedBy: 'admin' }, balanceStatus: 'paid' });
});

export default app;
