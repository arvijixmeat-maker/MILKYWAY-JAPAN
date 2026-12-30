import { Hono, type Context } from 'hono';
import { blockPreviewWrites } from '../lib/previewGuard';
import { adminNameOf, requireAdmin } from '../lib/adminAuth';
import { RateConflict, RateError, addHotels, addRateItem, countHotelsLeft, loadRates, patchRates, saveRates } from '../lib/settleRates';

/**
 * 정산 단가표(관리자 전용) — 규칙은 functions/lib/settleRates.ts, 저장은 settings `private_settle_rates`.
 * GET /api/settlements/rates → { rates }
 * POST /api/settlements/rates/patch → { ops } 칸마다 바로 저장. 그사이 달라진 칸은 덮어쓰지 않고 clashes 로 알려 준다
 * POST /api/settlements/rates/hotels → 호텔 마스터에서 아직 없는 숙소를 단가 없이 더함
 * PUT /api/settlements/rates → { items, fuelPerLiter, baseUpdatedAt } — 다른 관리자가 그사이 고쳤으면 409
 * POST /api/settlements/rates/items → { name, price } 단가표에 없는 항목 하나 추가(「가이드 링크 주기」) → { item }
 */
const app = new Hono<{ Bindings: Env }>();

app.use('*', blockPreviewWrites('미리보기 화면이라 저장되지 않습니다. 실제 사이트에서는 저장돼요.'));


const bodyOf = async (c: Context) => { try { return await c.req.json(); } catch { return {}; } };
app.onError((e, c) => {
    if (e instanceof RateConflict) return c.json({ error: `다른 관리자(${e.message || '알 수 없음'})가 방금 단가표를 고쳤습니다. 다시 불러온 뒤 저장해 주세요.`, conflict: true }, 409);
    if (e instanceof RateError) return c.json({ error: e.message }, 400);
    throw e;
});

app.get('/', requireAdmin, async (c) => {
    c.header('Cache-Control', 'no-store');
    const rates = await loadRates(c.env.DB);
    return c.json({ rates, hotelsLeft: await countHotelsLeft(c.env.DB, rates) });
});

app.put('/', requireAdmin, async (c) => c.json({ rates: await saveRates(c.env.DB, await bodyOf(c), await adminNameOf(c)) }));

app.post('/patch', requireAdmin, async (c) => {
    const body: any = await bodyOf(c);
    const res = await patchRates(c.env.DB, body?.ops, await adminNameOf(c));
    return c.json({ ...res, hotelsLeft: await countHotelsLeft(c.env.DB, res.rates) });
});

app.post('/hotels', requireAdmin, async (c) => c.json({ ...(await addHotels(c.env.DB, await adminNameOf(c))), hotelsLeft: 0 }));

app.post('/items', requireAdmin, async (c) => {
    const body: any = await bodyOf(c);
    const { item } = await addRateItem(c.env.DB, { name: body?.name, price: body?.price, cat: body?.cat }, await adminNameOf(c));
    return c.json({ item });
});

export default app;
