import { Hono } from 'hono';
import { requireAdmin } from '../lib/adminAuth';
import { MARGIN_KINDS, cleanSheet, isMissingTable, type MarginKind } from '../lib/marginSheets';

/**
 * 간이 마진 계산기 (관리자 전용) — functions/lib/marginSheets.ts
 * GET /api/margins/:kind/:id → { ready, sheet | null, lastRate }   (kind = quote | reservation)
 * PUT /api/margins/:kind/:id { rows, rate } → { ready, sheet }
 * lastRate = 가장 최근에 저장한 환율(새 계산기의 기본값).
 */
const app = new Hono<{ Bindings: Env }>();

const kindOf = (v: string): MarginKind | null => (MARGIN_KINDS as readonly string[]).includes(v) ? v as MarginKind : null;
const noStore = { 'Cache-Control': 'no-store' };

app.get('/:kind/:id', requireAdmin, async (c) => {
    const kind = kindOf(c.req.param('kind'));
    if (!kind) return c.json({ error: 'bad kind' }, 400);
    const id = c.req.param('id');
    try {
        const row = await c.env.DB.prepare('SELECT data, updated_at FROM margin_sheets WHERE owner_kind = ? AND owner_id = ?').bind(kind, id).first<{ data: string; updated_at: string }>();
        const last = await c.env.DB.prepare('SELECT data FROM margin_sheets ORDER BY updated_at DESC LIMIT 5').all<{ data: string }>();
        let lastRate = 0;
        for (const r of last.results || []) {
            try { const rate = cleanSheet(JSON.parse(r.data)).rate; if (rate > 0) { lastRate = rate; break; } } catch { /* 건너뜀 */ }
        }
        let sheet = null;
        if (row) {
            try { sheet = { ...cleanSheet(JSON.parse(row.data)), updatedAt: row.updated_at }; } catch { sheet = null; }
        }
        return c.json({ ready: true, sheet, lastRate }, 200, noStore);
    } catch (e) {
        if (isMissingTable(e)) return c.json({ ready: false, sheet: null, lastRate: 0 }, 200, noStore);
        return c.json({ error: e instanceof Error ? e.message : String(e) }, 500);
    }
});

app.put('/:kind/:id', requireAdmin, async (c) => {
    const kind = kindOf(c.req.param('kind'));
    if (!kind) return c.json({ error: 'bad kind' }, 400);
    const id = c.req.param('id');
    let body: unknown = {};
    try { body = await c.req.json(); } catch { /* 빈 요청 */ }
    const sheet = cleanSheet(body);
    const now = new Date().toISOString();
    try {
        const table = kind === 'quote' ? 'quotes' : 'reservations';
        const exists = await c.env.DB.prepare(`SELECT id FROM ${table} WHERE id = ?`).bind(id).first();
        if (!exists) return c.json({ error: '견적 · 예약을 찾을 수 없습니다.' }, 404);
        await c.env.DB.prepare(`INSERT INTO margin_sheets (owner_kind, owner_id, data, updated_at) VALUES (?, ?, ?, ?)
            ON CONFLICT(owner_kind, owner_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`)
            .bind(kind, id, JSON.stringify(sheet), now).run();
        return c.json({ ready: true, sheet: { ...sheet, updatedAt: now } }, 200, noStore);
    } catch (e) {
        if (isMissingTable(e)) return c.json({ error: '마진 표가 아직 없습니다. /api/migrate-db 를 한 번 열어 주세요.', needsMigration: true }, 503);
        return c.json({ error: e instanceof Error ? e.message : String(e) }, 500);
    }
});

export default app;
