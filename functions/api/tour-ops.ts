import { Hono } from 'hono';
import { requireAdmin } from '../lib/adminAuth';
import { listTourOps, saveTourOps } from '../lib/tourOps';

/**
 * 예약별 현장 배정 · 잔금 수금 기록 (관리자 전용) — functions/lib/tourOps.ts
 * GET  /api/tour-ops                 → { ready, dueReady, dropoffReady, items }  (ready=false 면 /api/migrate-db 전,
 *                                      dueReady=false 면 예약금 기한 칸(deposit_due), dropoffReady=false 면 샌딩 장소 칸(dropoff)이 아직 없음)
 * PUT  /api/tour-ops/:reservationId  → 보낸 칸만 저장
 */
const app = new Hono<{ Bindings: Env }>();

app.get('/', requireAdmin, async (c) => {
    try {
        const items = await listTourOps(c.env.DB);
        const hasColumn = async (col: 'deposit_due' | 'dropoff') => {
            if (items === null) return false;
            try { await c.env.DB.prepare(`SELECT ${col} FROM tour_ops LIMIT 1`).all(); return true; } catch { return false; }
        };
        const [dueReady, dropoffReady] = await Promise.all([hasColumn('deposit_due'), hasColumn('dropoff')]);
        return c.json({ ready: items !== null, dueReady, dropoffReady, items: items || [] });
    } catch (e: any) {
        return c.json({ error: e.message }, 500);
    }
});

app.put('/:id', requireAdmin, async (c) => {
    const id = c.req.param('id');
    let body: Record<string, unknown> = {};
    try { body = await c.req.json(); } catch { /* 빈 요청 */ }
    try {
        const exists = await c.env.DB.prepare('SELECT id FROM reservations WHERE id = ?').bind(id).first();
        if (!exists) return c.json({ error: '예약을 찾을 수 없습니다.' }, 404);
        const saved = await saveTourOps(c.env.DB, id, body || {});
        if (!saved) return c.json({ error: '배정 표(또는 새 칸)가 아직 없습니다. /api/migrate-db 를 한 번 열어 주세요.', needsMigration: true }, 503);
        return c.json(saved);
    } catch (e: any) {
        return c.json({ error: e.message }, 500);
    }
});

export default app;
