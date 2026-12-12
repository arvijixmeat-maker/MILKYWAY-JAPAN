import { Hono } from 'hono';
import { getCookie } from 'hono/cookie';
import { requireAdmin } from '../lib/adminAuth';
import { initializeLucia } from '../lib/auth';
import { RateError, loadRates, saveRates } from '../lib/settleRates';

/**
 * 정산 단가표(관리자 전용) — 규칙은 functions/lib/settleRates.ts, 저장은 settings `private_settle_rates`.
 * GET /api/settlements/rates → { rates }
 * PUT /api/settlements/rates → { items, fuelPerLiter, baseUpdatedAt } — 다른 관리자가 그사이 고쳤으면 409
 */
const app = new Hono<{ Bindings: Env }>();

const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v)).slice(0, max);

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

app.get('/', requireAdmin, async (c) => c.json({ rates: await loadRates(c.env.DB) }));

app.put('/', requireAdmin, async (c) => {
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

export default app;
