import { Hono } from 'hono';
import { getCookie } from 'hono/cookie';
import { requireAdmin } from '../lib/adminAuth';
import { initializeLucia } from '../lib/auth';
import { RateError, loadRates, saveRates } from '../lib/settleRates';
import { buildItineraryDays } from '../lib/itineraryDays';
import {
    MAX_ROWS, cleanRow, draftFromItinerary, getSettlement, listSettlements, putSettlement, totalsOf, type Settlement, type SettleRow,
} from '../lib/tourSettlements';

/**
 * 투어 경비 정산서 (관리자 전용) — functions/lib/tourSettlements.ts
 * GET  /api/settlements                     → { ready, items: [요약] }
 * GET  /api/settlements/:rid                → { ready, settlement | null, draft(일정에서 만든 초안) }
 * PUT  /api/settlements/:rid                → 사무실이 만들기 · 고치기 { title, advance, rows, adminNote, baseUpdatedAt }
 * POST /api/settlements/:rid/approve        → 승인 / { undo: true } 승인 취소(제출됨으로)
 * POST /api/settlements/:rid/reopen         → 가이드가 다시 고칠 수 있게(작성 중으로)
 * GET  /api/settlements/:rid/photos/:pid    → 영수증 사진
 * POST /api/settlements/:rid/confirm        → 비용 담당자 확정(가이드 「精算」 탭에 보이기) / { undo: true } 확정 취소
 * GET  /api/settlements/rates               → 정산 단가표(settleRates.ts)
 * PUT  /api/settlements/rates               → 단가표 저장 { items, fuelPerLiter } — 이력에 고친 사람 · 바뀐 점
 */
const app = new Hono<{ Bindings: Env }>();

const NEEDS_MIGRATION = { error: '정산서 표가 아직 없습니다. /api/migrate-db 를 한 번 열어 주세요.', needsMigration: true };
const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v)).slice(0, max);
const money = (v: unknown) => { const n = Number(typeof v === 'string' ? v.replace(/[,\s₮]/g, '') : v); return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0; };

const summary = (s: Settlement) => ({
    reservationId: s.reservationId, status: s.status, title: s.title, advance: s.advance, guideName: s.guideName,
    ...totalsOf(s), photos: s.photos.length, confirmedAt: s.confirmedAt, updatedAt: s.updatedAt, submittedAt: s.submittedAt, approvedAt: s.approvedAt,
});

const reservationOf = async (db: D1Database, id: string) =>
    (await db.prepare('SELECT * FROM reservations WHERE id = ?').bind(id).first()) as Record<string, any> | null;

const guideNameOf = (r: Record<string, any>) => {
    try { return str(JSON.parse(String(r.assigned_guide || 'null'))?.name, 80); } catch { return ''; }
};

/** 지금 로그인한 관리자 이름(단가표 「마지막 수정」) */
const adminNameOf = async (c: any): Promise<string> => {
    try {
        const lucia = initializeLucia(c.env.DB);
        const sid = getCookie(c, lucia.sessionCookieName);
        if (!sid) return '';
        const { user } = await lucia.validateSession(sid);
        return str((user as any)?.name, 60) || str((user as any)?.email, 80);
    } catch { return ''; }
};

// 단가표 — /:rid 보다 먼저
app.get('/rates', requireAdmin, async (c) => c.json({ rates: await loadRates(c.env.DB) }));

app.put('/rates', requireAdmin, async (c) => {
    let body: any = {};
    try { body = await c.req.json(); } catch { /* 빈 요청 */ }
    const current = await loadRates(c.env.DB);
    if (body?.baseUpdatedAt !== undefined && str(body.baseUpdatedAt, 40) !== current.updatedAt) {
        return c.json({ error: `다른 관리자(${current.updatedBy || '알 수 없음'})가 방금 단가표를 고쳤습니다. 다시 불러온 뒤 저장해 주세요.`, conflict: true }, 409);
    }
    try {
        const rates = await saveRates(c.env.DB, body, await adminNameOf(c));
        return c.json({ rates });
    } catch (e) {
        if (e instanceof RateError) return c.json({ error: e.message }, 400);
        throw e;
    }
});

app.get('/', requireAdmin, async (c) => {
    const list = await listSettlements(c.env.DB);
    if (!list) return c.json({ ready: false, items: [] });
    return c.json({ ready: true, items: list.map(summary) });
});

app.get('/:rid', requireAdmin, async (c) => {
    const db = c.env.DB;
    const r = await reservationOf(db, c.req.param('rid'));
    if (!r) return c.json({ error: '예약을 찾을 수 없습니다.' }, 404);
    const s = await getSettlement(db, String(r.id));
    const { days } = await buildItineraryDays(db, r);
    const draft = draftFromItinerary(r, days, guideNameOf(r), await loadRates(db));
    return c.json({ ready: s !== undefined, settlement: s ?? null, draft, totals: s ? totalsOf(s) : null });
});

app.put('/:rid', requireAdmin, async (c) => {
    const db = c.env.DB;
    const r = await reservationOf(db, c.req.param('rid'));
    if (!r) return c.json({ error: '예약을 찾을 수 없습니다.' }, 404);
    const current = await getSettlement(db, String(r.id));
    if (current === undefined) return c.json(NEEDS_MIGRATION, 503);
    let body: any = {};
    try { body = await c.req.json(); } catch { /* 빈 요청 */ }
    // 가이드가 그사이 고쳤으면 덮어쓰지 않는다
    if (current && str(body?.baseUpdatedAt, 40) !== current.updatedAt) {
        return c.json({ error: '가이드가 방금 정산서를 고쳤습니다. 다시 불러온 뒤 저장해 주세요.', conflict: true }, 409);
    }
    if (current?.status === 'approved') return c.json({ error: '승인된 정산서입니다. 「승인 취소」 후 고쳐 주세요.' }, 409);
    const rows = (Array.isArray(body?.rows) ? body.rows : []).slice(0, MAX_ROWS).map((x: any) => cleanRow(x)).filter(Boolean) as SettleRow[];
    const base = current || { ...draftFromItinerary(r, [], guideNameOf(r)), rows: [] };
    const saved = await putSettlement(db, {
        ...base,
        title: str(body?.title, 120) || base.title,
        advance: money(body?.advance),
        rows,
        adminNote: str(body?.adminNote, 1000),
        guideName: guideNameOf(r) || base.guideName,
    });
    return c.json({ settlement: saved, totals: totalsOf(saved) });
});

app.post('/:rid/approve', requireAdmin, async (c) => {
    const db = c.env.DB;
    const s = await getSettlement(db, c.req.param('rid'));
    if (s === undefined) return c.json(NEEDS_MIGRATION, 503);
    if (!s) return c.json({ error: '정산서가 없습니다.' }, 404);
    let body: any = {};
    try { body = await c.req.json(); } catch { /* 빈 요청 */ }
    if (body?.undo) {
        const saved = await putSettlement(db, { ...s, status: s.submittedAt ? 'submitted' : 'editing', approvedAt: '' });
        return c.json({ settlement: saved, totals: totalsOf(saved) });
    }
    if (s.status !== 'submitted') return c.json({ error: '가이드가 제출한 뒤에 승인할 수 있습니다.' }, 409);
    const saved = await putSettlement(db, { ...s, status: 'approved', approvedAt: new Date().toISOString() });
    return c.json({ settlement: saved, totals: totalsOf(saved) });
});

app.post('/:rid/confirm', requireAdmin, async (c) => {
    const db = c.env.DB;
    const s = await getSettlement(db, c.req.param('rid'));
    if (s === undefined) return c.json(NEEDS_MIGRATION, 503);
    if (!s) return c.json({ error: '정산서를 먼저 저장해 주세요.' }, 404);
    let body: any = {};
    try { body = await c.req.json(); } catch { /* 빈 요청 */ }
    if (body?.undo) {
        if (s.status !== 'editing') return c.json({ error: '가이드가 이미 제출했습니다.' }, 409);
        if (s.rows.some((row) => row.actual !== null) || s.photos.length) {
            return c.json({ error: '가이드가 이미 실제 금액이나 영수증을 적었습니다. 확정을 취소할 수 없습니다.' }, 409);
        }
        const saved = await putSettlement(db, { ...s, confirmedAt: '' });
        return c.json({ settlement: saved, totals: totalsOf(saved) });
    }
    const saved = await putSettlement(db, { ...s, confirmedAt: new Date().toISOString() });
    return c.json({ settlement: saved, totals: totalsOf(saved) });
});

app.post('/:rid/reopen', requireAdmin, async (c) => {
    const db = c.env.DB;
    const s = await getSettlement(db, c.req.param('rid'));
    if (s === undefined) return c.json(NEEDS_MIGRATION, 503);
    if (!s) return c.json({ error: '정산서가 없습니다.' }, 404);
    const saved = await putSettlement(db, { ...s, status: 'editing', submittedAt: '', approvedAt: '' });
    return c.json({ settlement: saved, totals: totalsOf(saved) });
});

app.get('/:rid/photos/:pid', requireAdmin, async (c) => {
    const s = await getSettlement(c.env.DB, c.req.param('rid'));
    const p = s?.photos.find((x) => x.id === c.req.param('pid'));
    if (!p) return c.json({ error: 'not found' }, 404);
    const obj = await c.env.BUCKET.get(p.key);
    if (!obj) return c.json({ error: 'not found' }, 404);
    return new Response(obj.body, { headers: { 'Content-Type': p.type || 'image/jpeg', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
});

export default app;
