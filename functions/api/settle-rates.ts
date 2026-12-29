import { Hono } from 'hono';
import { blockPreviewWrites } from '../lib/previewGuard';
import { adminNameOf, requireAdmin } from '../lib/adminAuth';
import { RateError, addRateItem, loadRates, saveRates } from '../lib/settleRates';

/**
 * 정산 단가표(관리자 전용) — 규칙은 functions/lib/settleRates.ts, 저장은 settings `private_settle_rates`.
 * GET /api/settlements/rates → { rates }
 * PUT /api/settlements/rates → { items, fuelPerLiter, baseUpdatedAt } — 다른 관리자가 그사이 고쳤으면 409
 * POST /api/settlements/rates/items → { name, price } 단가표에 없는 항목 하나 추가(「가이드 링크 주기」) → { item }
 */
const app = new Hono<{ Bindings: Env }>();

app.use('*', blockPreviewWrites('미리보기 화면이라 저장되지 않습니다. 실제 사이트에서는 저장돼요.'));

const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v)).slice(0, max);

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

app.post('/items', requireAdmin, async (c) => {
    let body: any = {};
    try { body = await c.req.json(); } catch { /* 빈 요청 */ }
    try {
        const { item } = await addRateItem(c.env.DB, { name: body?.name, price: body?.price, cat: body?.cat }, await adminNameOf(c));
        return c.json({ item });
    } catch (e) {
        if (e instanceof RateError) return c.json({ error: e.message }, 400);
        throw e;
    }
});

export default app;
