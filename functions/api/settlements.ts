import { Hono } from 'hono';
import { adminNameOf, requireAdmin } from '../lib/adminAuth';
import { blockPreviewWrites, isPreviewHost } from '../lib/previewGuard';
import { HANGUL, guideNameOf, rate, roleByName, type RateItem, type SettleRates, type StaffSetup } from '../lib/settleRates';
import { dayRegions, hasRegion } from '../lib/rateRegions';
import { cashStateOf, dueOf, fixCash, isPaid, opsOf } from '../lib/balanceCollect';
import { latestReceipt, latestReceiptsByReservation } from '../lib/balanceReceipts';
import { lookupKo, translateKo } from '../lib/itineraryKo';
import { isMissingTable, openGuideLink } from '../lib/guideLinks';
import { listTourOps } from '../lib/tourOps';
import { assignedGuideName, buildDraft, ensureSettlementDraft } from '../lib/settlementDraft';
import {
    MAX_ROWS, SettleError, cashOf, catOf, cleanRow, daysBetween, getSettlement, insertSettlement, lastCash, listSettlements, localDate, mutateSettlement,
    nameOf, planOf, rowLabel, totalsOf, tourDays, visibleToGuide, type ExtraCat, type Settlement, type SettleRow,
} from '../lib/tourSettlements';

/**
 * 투어 경비 정산서 (관리자 전용) — functions/lib/tourSettlements.ts
 * GET  /api/settlements                     → { ready, items: [요약] }
 * GET  /api/settlements/ledger              → 지출 관리: { ready, tours: [투어 · 받은 돈 · 줄 · 영수증] }
 * GET  /api/settlements/bookings            → 가이드 링크 주기: 고를 수 있는 예약
 * GET  /api/settlements/:rid/send           → 가이드 링크 주기: 일정 · 경비 줄 · 단가 · 잔금 · 링크
 * GET  /api/settlements/:rid/ko             → 가이드 링크 주기: 일정의 한국어(표 · 저장분에 없는 글은 AI 로)
 * POST /api/settlements/:rid/send           → 확정하고 링크 받기 / 가이드 화면에 반영
 * GET  /api/settlements/:rid                → { ready, settlement | null, draft(일정에서 만든 초안) }
 * PUT  /api/settlements/:rid                → 사무실이 만들기 · 고치기 { title, advance, rows, adminNote, baseUpdatedAt }
 * POST /api/settlements/:rid/approve        → 승인 / { undo: true } 승인 취소(제출됨으로)
 * POST /api/settlements/:rid/return         → { text } 가이드에게 돌려보내기(가이드 화면에 text 가 보임, 링크가 끝났으면 7일 다시 엶)
 * POST /api/settlements/:rid/reopen         → 말 없이 돌려보내기(예약 상세)
 * POST /api/settlements/:rid/link           → 가이드 링크(끝났으면 7일 다시 엶, 없으면 만듦)
 * POST /api/settlements/:rid/cash           → 잘못된 잔금 기록 고치기 { action: 'cleared' | 'set', yen }
 * GET  /api/settlements/:rid/photos/:pid    → 영수증 사진
 * POST /api/settlements/:rid/confirm        → 비용 담당자 확정(가이드 화면에 보이기) / { undo: true } 확정 취소
 * /api/settlements/rates 는 settle-rates.ts
 */
const app = new Hono<{ Bindings: Env }>();
app.use('*', blockPreviewWrites('미리보기 화면이라 저장되지 않습니다. 실제 사이트에서는 저장돼요.'));

const NEEDS_MIGRATION = { error: '정산서 표가 아직 없습니다. /api/migrate-db 를 한 번 열어 주세요.', needsMigration: true };
const NO_SHEET = '정산서가 없습니다.';
const DEAD = ['cancelled', 'canceled', 'refunded'];
const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v)).slice(0, max);
const money = (v: unknown) => { const n = Number(typeof v === 'string' ? v.replace(/[,\s₮¥]/g, '') : v); return Number.isFinite(n) ? Math.min(Math.max(0, Math.round(n)), 9_999_999_999) : 0; };
const bodyOf = async (c: any): Promise<any> => { try { return (await c.req.json()) || {}; } catch { return {}; } };
const reply = (s: Settlement) => ({ settlement: s, totals: totalsOf(s) });

app.onError((e, c) => {
    if (e instanceof SettleError) return c.json({ error: e.message, ...e.extra }, e.status);
    console.error('settlements', e);
    return c.json({ error: '처리하지 못했습니다. 잠시 뒤 다시 해 주세요.' }, 500);
});

/** 고친 정산서를 돌려줌 — 표가 없으면 503, 정산서가 없으면 404 */
const changed = async (c: any, fn: (s: Settlement) => Settlement) => {
    const s = await mutateSettlement(c.env.DB, c.req.param('rid'), fn);
    if (s === undefined) return c.json(NEEDS_MIGRATION, 503);
    if (!s) return c.json({ error: NO_SHEET }, 404);
    return c.json(reply(s));
};

const summary = (s: Settlement) => ({
    reservationId: s.reservationId, status: s.status, title: s.title, advance: s.advance, guideName: s.guideName,
    ...totalsOf(s), cost: s.rows.reduce((a, r) => a + (r.actual ?? planOf(r)), 0),
    rowCount: s.rows.length, filled: s.rows.filter((r) => r.actual !== null).length, yenRate: s.yenRate, photos: s.photos.length, confirmedAt: s.confirmedAt, updatedAt: s.updatedAt, submittedAt: s.submittedAt, approvedAt: s.approvedAt,
});

const reservationOf = async (db: D1Database, id: string) =>
    (await db.prepare('SELECT * FROM reservations WHERE id = ?').bind(id).first()) as Record<string, any> | null;

app.get('/', requireAdmin, async (c) => {
    const list = await listSettlements(c.env.DB);
    if (!list) return c.json({ ready: false, items: [] });
    return c.json({ ready: true, items: list.map(summary) });
});

/* ── 지출 관리 ── */

/** 몽골 시각 오늘 */
const todayUB = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);

/** pre = 출발 전, run = 투어 중, late = 끝났는데 제출 안 함, back = 돌려보냄, sub = 제출됨, ok = 승인됨 */
const ledgerState = (s: Settlement, start: string, end: string) => {
    if (s.status === 'approved') return 'ok';
    if (s.status === 'submitted') return 'sub';
    if (s.sentBackAt) return 'back';
    const today = todayUB();
    if (end && end < today) return 'late';
    return start && start > today ? 'pre' : 'run';
};

app.get('/ledger', requireAdmin, async (c) => {
    c.header('Cache-Control', 'no-store');
    const db = c.env.DB;
    const list = await listSettlements(db);
    if (!list) return c.json({ ready: false, tours: [] });
    const sheets = list.filter((s) => visibleToGuide(s) || s.rows.some((r) => r.actual !== null) || lastCash(s));
    const rows = ((await db.prepare(`SELECT id, reservation_number, customer_name, product_name, travelers, start_date, end_date, status, total_price, deposit_amount,
        balance_amount, balance_status, assigned_guide FROM reservations`).all()).results || []) as Record<string, any>[];
    const byId = new Map(rows.map((r) => [String(r.id), r]));
    const ops = new Map(((await listTourOps(db)) || []).map((o) => [o.reservationId, o]));
    const receipts = await latestReceiptsByReservation(db);
    const tours = sheets.map((s) => {
        const r = byId.get(s.reservationId);
        if (!r || (DEAD.includes(String(r.status || '')) && s.status === 'editing')) return null;
        const o = ops.get(s.reservationId) || null;
        const receipt = receipts?.get(s.reservationId) || null;
        const state = cashStateOf(r, o, s, receipt);
        const cash = cashOf(s, state);
        const log = state.got ? lastCash(s) : null;
        const start = localDate(r.start_date);
        const end = localDate(r.end_date);
        const maxDay = s.rows.reduce((m, x) => Math.max(m, x.day || 0), 0);
        return {
            id: s.reservationId, number: str(r.reservation_number, 40), customer: str(r.customer_name, 80), name: str(r.product_name, 200) || s.title,
            start, end, days: Math.max(daysBetween(start, end), maxDay, 1), travelers: Number(r.travelers) || 0,
            guide: assignedGuideName(r) || s.guideName, st: ledgerState(s, start, end), note: s.guideNote, askText: s.askText, updatedAt: s.updatedAt,
            cash: {
                due: dueOf(r), paid: isPaid(r), got: state.got, gotYen: state.gotYen, yen: cash.yen, rate: cash.rate, amount: cash.amount, ready: cash.ready,
                at: log?.at || receipt?.signedAt || o?.balanceAt || '', by: o?.balanceBy || '', signed: state.got && (!!log?.signed || !!receipt), receiptId: state.got ? receipt?.id || '' : '',
            },
            rows: s.rows.map((x) => {
                const photos = s.photos.filter((p) => p.rowId === x.id).map((p) => p.id);
                return {
                    id: x.id, day: x.day || 0, cat: catOf(x), name: nameOf(x), plan: planOf(x), actual: x.actual, extra: !!x.byGuide, photos,
                    rc: photos.length ? 'y' : x.noRc || x.actual === 0 ? 'x' : 'n',
                };
            }),
            loosePhotos: s.photos.filter((p) => !p.rowId || !s.rows.some((x) => x.id === p.rowId)).map((p) => p.id),
        };
    }).filter(Boolean) as { start: string; st: string; name: string; nameKo?: string }[];
    const { ko } = await lookupKo(db, tours.map((t) => t.name));
    for (const t of tours) t.nameKo = ko[t.name] || '';
    const order = ['sub', 'late', 'back', 'run', 'pre', 'ok'];
    tours.sort((a, b) => order.indexOf(a.st) - order.indexOf(b.st) || (a.st === 'pre' || a.st === 'run' ? a.start.localeCompare(b.start) : b.start.localeCompare(a.start)));
    return c.json({ ready: true, tours });
});

/* ── 가이드 링크 주기 ── */

app.get('/bookings', requireAdmin, async (c) => {
    c.header('Cache-Control', 'no-store');
    const rows = ((await c.env.DB.prepare(`SELECT id, reservation_number, customer_name, product_name, start_date, end_date, status FROM reservations`).all()).results || []) as Record<string, any>[];
    const from = new Date(Date.now() - 14 * 86400000).toISOString().slice(0, 10);
    const list = rows.filter((r) => !DEAD.includes(String(r.status || '')))
        .map((r) => ({ id: String(r.id), number: str(r.reservation_number, 40), customer: str(r.customer_name, 80), name: str(r.product_name, 200), start: localDate(r.start_date), end: localDate(r.end_date) }))
        .filter((r) => r.start && (r.end || r.start) >= from)
        .sort((a, b) => a.start.localeCompare(b.start));
    const { ko } = await lookupKo(c.env.DB, list.map((b) => b.name));
    return c.json({ bookings: list.map((b) => ({ ...b, nameKo: ko[b.name] || '' })) });
});

/** 단가표 항목 → 담을 때의 단가 · 수량(그날에 담을 때 qty, 투어 전체에 담을 때 qtyAll) */
const shelfOf = (rates: SettleRates, travelers: number, dayCount: number, setup: StaffSetup) => [...rates.items.filter((i) => i.active).map((i: RateItem) => {
    const people = travelers + (i.staff ? (setup === 'combo' ? 1 : 2) : 0);
    const liters = i.cat === 'fuel' && !(i.price > 0);
    const unit = liters ? (i.liters ? rates.fuelPerLiter : 0) : i.price;
    let qty = 1;
    let all = 1;
    if (i.cat === 'meal' || i.cat === 'entry' || i.cat === 'activity') { if (i.basis === 'day') all = dayCount; else { qty = people; all = people; } }
    else if (i.cat === 'staff') { if (i.basis === 'person') { qty = people; all = people; } else all = dayCount; }
    else if (liters) { qty = i.liters || 1; all = (i.liters || 1) * dayCount; }
    else if (i.cat === 'fuel') { all = dayCount; }
    else if (i.cat === 'stay') { all = Math.max(dayCount - 1, 1); }
    else if (i.basis === 'person') { qty = people; all = people; }
    else if (i.basis === 'personDay') { qty = people; all = people * dayCount; }
    else if (i.basis === 'day') { all = dayCount; }
    else if (i.basis === 'night') { all = Math.max(dayCount - 1, 1); }
    return { id: i.id, cat: i.cat, name: guideNameOf(i, rates.items) || i.name, unit, qty, qtyAll: all, noRc: !!i.noRc, role: i.role || '', region: hasRegion(i) ? i.region! : '' };
}),
// 휘발유 1리터 — 담은 뒤 리터 수를 적는다
{ id: 'fuel-1l', cat: 'fuel', name: 'Бензин 1 литр', unit: rates.fuelPerLiter, qty: 1, qtyAll: 1, noRc: false, role: '', region: '' },
].filter((i) => i.unit > 0);

/** 일정 글 — 하루마다 제목 · 할 일 · 식사 · 숙소 */
const planDays = (r: Record<string, any>, days: any[]) => tourDays(r, days).map((d, i) => {
    const x: any = days[i] || {};
    const text = (v: unknown, max: number) => { const s = str(v, max); return /^[-–—ー－]$/.test(s) ? '' : s; };
    return {
        ...d, regions: dayRegions(x), title: str(x.title, 120), stay: text(x.accommodation?.name, 80),
        acts: (Array.isArray(x.activities) ? x.activities : []).map((a: any) => text(typeof a === 'string' ? a : a?.title, 200)).filter(Boolean) as string[],
        lunch: typeof x.meals?.lunch === 'string' ? text(x.meals.lunch, 60) : '', dinner: typeof x.meals?.dinner === 'string' ? text(x.meals.dinner, 60) : '',
    };
});
const planTexts = (r: Record<string, any>, days: ReturnType<typeof planDays>) =>
    [str(r.product_name, 200), ...days.flatMap((d) => [d.title, ...d.acts, d.lunch, d.dinner, d.stay])].filter(Boolean);

const sendView = async (db: D1Database, r: Record<string, any>) => {
    const rid = String(r.id);
    const saved = await getSettlement(db, rid);
    const { days, rates, setup, draft } = await buildDraft(db, r, { omitNoRate: true });
    const calendar = tourDays(r, days);
    // 아직 아무도 손대지 않은 초안은 지금 단가로 다시 계산한 것을 보여 준다
    const fresh = !saved || (!saved.edited && !visibleToGuide(saved));
    const sheet = fresh ? draft : saved;
    const state = cashStateOf(r, await opsOf(db, rid), saved || null, await latestReceipt(db, rid));
    const cash = cashOf(sheet, state);
    const manual = !fresh && !sheet.cashRate && sheet.advance > 0 && visibleToGuide(sheet);
    let link: Awaited<ReturnType<typeof openGuideLink>> = null;
    try { link = await openGuideLink(db, r, saved?.linkExtraUntil || '', { peek: true }); } catch (e) { if (!isMissingTable(e)) throw e; }
    const travelers = Math.max(1, Number(r.travelers) || 1);
    const plan = planDays(r, days);
    const { ko, missing } = await lookupKo(db, planTexts(r, plan));
    return {
        ready: saved !== undefined,
        booking: {
            id: rid, number: str(r.reservation_number, 40), customer: str(r.customer_name, 80), name: str(r.product_name, 200),
            start: localDate(r.start_date), end: localDate(r.end_date), travelers, guide: assignedGuideName(r),
        },
        days: plan, ko, koMissing: missing.length > 0,
        rows: sheet.rows.map((x) => ({
            id: x.id, rateId: x.rateId || '', name: nameOf(x), cat: catOf(x), day: x.day || 0, qty: x.qty, unit: x.unit, actual: x.actual, byGuide: !!x.byGuide,
            photos: saved && !fresh ? saved.photos.filter((p) => p.rowId === x.id).length : 0, noRc: !!x.noRc,
        })),
        shelf: shelfOf(rates, travelers, calendar.length, setup),
        yen: sheet.cashRate ? cash.yen : state.got ? state.gotYen : state.due,
        rate: sheet.cashRate || rates.yenRate || 0,
        due: state.due, got: state.got, manualAdvance: manual ? sheet.advance : 0,
        sent: !!saved && visibleToGuide(saved), status: saved?.status || 'editing', confirmedAt: saved?.confirmedAt || '',
        token: link?.token || '',
    };
};

app.get('/:rid/send', requireAdmin, async (c) => {
    c.header('Cache-Control', 'no-store');
    const r = await reservationOf(c.env.DB, c.req.param('rid'));
    if (!r) return c.json({ error: '예약을 찾을 수 없습니다.' }, 404);
    return c.json(await sendView(c.env.DB, r));
});

app.get('/:rid/ko', requireAdmin, async (c) => {
    c.header('Cache-Control', 'no-store');
    const db = c.env.DB;
    const r = await reservationOf(db, c.req.param('rid'));
    if (!r) return c.json({ error: '예약을 찾을 수 없습니다.' }, 404);
    const texts = planTexts(r, planDays(r, (await buildDraft(db, r)).days));
    try {
        // 미리보기는 실제 DB 를 쓰므로 옮긴 글을 저장하지 않는다
        const { ko, missing } = await translateKo(db, c.env.ANTHROPIC_API_KEY, texts, !isPreviewHost(c));
        return c.json({ ko, left: missing.length });
    } catch (e) {
        // 옮기지 못하면 화면은 원문을 그대로 보여 준다
        console.error('itinerary ko', e);
        const { ko, missing } = await lookupKo(db, texts);
        return c.json({ ko, left: missing.length });
    }
});

const CATS: ExtraCat[] = ['meal', 'entry', 'activity', 'fuel', 'stay', 'staff', 'other'];

app.post('/:rid/send', requireAdmin, async (c) => {
    const db = c.env.DB;
    const r = await reservationOf(db, c.req.param('rid'));
    if (!r) return c.json({ error: '예약을 찾을 수 없습니다.' }, 404);
    const rid = String(r.id);
    if (DEAD.includes(String(r.status || ''))) throw new SettleError('취소 · 환불된 예약입니다.', 409);
    const body = await bodyOf(c);
    const { days, rates, draft } = await buildDraft(db, r);
    const calendar = tourDays(r, days);
    const dateOf = (n: number) => calendar.find((d) => d.day === n)?.date || '';

    // 화면에서 온 줄 — 이름 · 수량 · 단가만 받고 실제 금액은 서버에 있는 것을 쓴다
    const incoming = (Array.isArray(body.rows) ? body.rows : []).slice(0, MAX_ROWS).map((v: any) => {
        const cat: ExtraCat = CATS.includes(v?.cat) ? v.cat : 'other';
        const name = str(v?.name, 60);
        const day = Number(v?.day) || 0;
        const row = cleanRow({ id: v?.id, kind: cat === 'stay' ? 'stay' : cat === 'staff' ? 'guide' : 'expense', name, label: rowLabel(name, dateOf(day)), qty: v?.qty, unit: v?.unit, actual: null, cat, day, rateId: v?.rateId, noRc: v?.noRc });
        return row && name ? row : null;
    }).filter(Boolean) as SettleRow[];
    const bad = incoming.find((x) => HANGUL.test(nameOf(x)));
    if (bad) throw new SettleError(`「${nameOf(bad)}」 이름에 한글이 있어 가이드에게 보낼 수 없습니다. 몽골어로 적어 주세요.`, 400);
    if (new Set(incoming.map((x) => x.id)).size !== incoming.length) throw new SettleError('같은 줄이 두 번 들어 있습니다. 화면을 새로 고쳐 주세요.', 400);
    const roles = new Set(incoming.map((x) => rates.items.find((i) => i.id === x.rateId)?.role
        // 단가표에서 지운 인건비 줄은 이름으로 읽는다
        || (catOf(x) === 'staff' ? roleByName(nameOf(x)) || (/хөтөч/i.test(nameOf(x)) ? 'guide' : '') : '')).filter(Boolean));
    if (roles.has('guide_driver') && (roles.has('guide') || roles.has('driver'))) {
        throw new SettleError('가이드 겸 기사(Гажо)와 가이드 · 기사 일당이 같이 들어 있습니다. 한쪽을 빼 주세요.', 400);
    }
    const yen = money(body.yen);
    const cashRate = rate(body.rate);
    if (yen > 0 && !cashRate) throw new SettleError('환율을 적어 주세요.', 400);
    const plan = incoming.filter((x) => x.qty > 0);
    if (!plan.length) throw new SettleError('경비를 하나 이상 담아 주세요.', 400);

    const exists = await getSettlement(db, rid);
    if (exists === undefined) return c.json(NEEDS_MIGRATION, 503);
    if (!exists) await insertSettlement(db, { ...draft, edited: false });
    const state = cashStateOf(r, await opsOf(db, rid), exists || null, await latestReceipt(db, rid));

    await mutateSettlement(db, rid, (s) => {
        if (s.status === 'submitted') throw new SettleError('가이드가 이미 제출했습니다. 지출 관리에서 가이드에게 돌려보낸 뒤 고쳐 주세요.', 409);
        if (s.status === 'approved') throw new SettleError('승인된 정산입니다. 지출 관리에서 승인을 취소한 뒤 고쳐 주세요.', 409);
        if (s.confirmedAt && str(body.baseConfirmedAt, 40) !== s.confirmedAt) throw new SettleError('다른 담당자가 방금 이 투어를 고쳤습니다. 다시 불러온 뒤 저장해 주세요.', 409, { conflict: true });
        const touched = (x: SettleRow) => x.actual !== null || s.photos.some((p) => p.rowId === x.id);
        const keep = new Set(plan.map((x) => x.id));
        const lost = s.confirmedAt ? s.rows.filter((x) => !x.byGuide && !keep.has(x.id) && touched(x)) : [];
        if (lost.length) throw new SettleError(`가이드가 이미 금액이나 영수증을 적은 항목은 뺄 수 없습니다: ${lost.map(nameOf).join(', ')}`, 409, { conflict: true });
        const rows = plan.map((x) => {
            const old = s.rows.find((o) => o.id === x.id && !o.byGuide);
            return old ? { ...x, actual: old.actual, note: old.note, ...(old.noReceipt ? { noReceipt: true } : {}) } : x;
        });
        const next: Settlement = {
            ...s, rows: [...rows, ...s.rows.filter((x) => x.byGuide)].slice(0, MAX_ROWS), title: s.title || str(r.product_name, 120),
            guideName: assignedGuideName(r) || s.guideName, confirmedAt: new Date().toISOString(), edited: true,
            cashYen: yen, cashRate, cashDue: state.got ? state.gotYen : state.due, advance: 0,
        };
        return { ...next, advance: cashOf(next, state).amount };
    });
    await openLink(db, r);
    return c.json(await sendView(db, r));
});

/** 예약의 가이드 링크를 열어 둔다 — 투어가 끝나 만료됐으면 7일 더, 없으면 새로 */
const openLink = async (db: D1Database, r: Record<string, any>) => {
    const s = await getSettlement(db, String(r.id));
    try {
        const link = await openGuideLink(db, r, s?.linkExtraUntil || '', { guideName: assignedGuideName(r) });
        if (link?.extraUntil && link.extraUntil !== s?.linkExtraUntil) await mutateSettlement(db, String(r.id), (x) => ({ ...x, linkExtraUntil: link.extraUntil }));
        return link;
    } catch (e) {
        if (isMissingTable(e)) throw new SettleError('가이드 링크 표가 아직 없습니다. /api/migrate-db 를 한 번 열어 주세요.', 503);
        throw e;
    }
};

app.post('/:rid/link', requireAdmin, async (c) => {
    const r = await reservationOf(c.env.DB, c.req.param('rid'));
    if (!r) return c.json({ error: '예약을 찾을 수 없습니다.' }, 404);
    const link = await openLink(c.env.DB, r);
    return c.json({ token: link?.token || '', expiresAt: link?.expiresAt || '' });
});

/* ── 정산서 한 장 ── */

app.get('/:rid', requireAdmin, async (c) => {
    const db = c.env.DB;
    const r = await reservationOf(db, c.req.param('rid'));
    if (!r) return c.json({ error: '예약을 찾을 수 없습니다.' }, 404);
    const s = await getSettlement(db, String(r.id));
    const { draft } = await buildDraft(db, r);
    return c.json({ ready: s !== undefined, settlement: s ?? null, draft, totals: s ? totalsOf(s) : null });
});

app.put('/:rid', requireAdmin, async (c) => {
    const db = c.env.DB;
    const r = await reservationOf(db, c.req.param('rid'));
    if (!r) return c.json({ error: '예약을 찾을 수 없습니다.' }, 404);
    const body = await bodyOf(c);
    const current = await getSettlement(db, String(r.id));
    if (current === undefined) return c.json(NEEDS_MIGRATION, 503);
    if (!current && !(await insertSettlement(db, { ...(await buildDraft(db, r)).draft, rows: [], advance: 0 }))) {
        throw new SettleError('다른 담당자가 방금 정산서를 만들었습니다. 다시 불러온 뒤 저장해 주세요.', 409, { conflict: true });
    }
    return changed(c, (s) => {
        // 가이드가 그사이 고쳤으면 덮어쓰지 않는다
        if (current && str(body.baseUpdatedAt, 40) !== s.updatedAt) throw new SettleError('가이드가 방금 정산서를 고쳤습니다. 다시 불러온 뒤 저장해 주세요.', 409, { conflict: true });
        if (s.status === 'approved') throw new SettleError('승인된 정산서입니다. 「승인 취소」 후 고쳐 주세요.', 409);
        const rows = (Array.isArray(body.rows) ? body.rows : []).slice(0, MAX_ROWS).map((x: any) => {
            // 이름(label)을 고쳤으면 예전 이름(name)은 버린다
            const old = s.rows.find((o) => o.id === x?.id);
            return cleanRow(old && old.label !== str(x?.label, 80) ? { ...x, name: '' } : x);
        }).filter(Boolean) as SettleRow[];
        const advance = money(body.advance);
        return {
            ...s, title: str(body.title, 120) || s.title, rows, adminNote: str(body.adminNote, 1000), guideName: assignedGuideName(r) || s.guideName, edited: true,
            // 현금을 직접 고치면 「잔금 × 환율」 대신 적은 금액 그대로 쓴다
            ...(advance !== s.advance ? { advance, cashYen: 0, cashRate: 0, cashDue: 0 } : {}),
        };
    });
});

app.post('/:rid/approve', requireAdmin, async (c) => {
    const body = await bodyOf(c);
    return changed(c, (s) => {
        if (body.undo) return s.status === 'approved' ? { ...s, status: s.submittedAt ? 'submitted' : 'editing', approvedAt: '' } : s;
        if (s.status === 'approved') return s;
        if (s.status !== 'submitted') throw new SettleError('가이드가 제출한 뒤에 승인할 수 있습니다.', 409);
        return { ...s, status: 'approved', approvedAt: new Date().toISOString(), sentBackAt: '', askText: '' };
    });
});

app.post('/:rid/confirm', requireAdmin, async (c) => {
    const body = await bodyOf(c);
    return changed(c, (s) => {
        if (!body.undo) return { ...s, confirmedAt: new Date().toISOString(), edited: true };
        if (s.status !== 'editing') throw new SettleError('가이드가 이미 제출했습니다.', 409);
        if (s.rows.some((row) => row.actual !== null) || s.photos.length) {
            throw new SettleError('가이드가 이미 실제 금액이나 영수증을 적었습니다. 확정을 취소할 수 없습니다.', 409);
        }
        return { ...s, confirmedAt: '' };
    });
});

/** 이 투어의 환율 ¥1 = ₮ (0 = 단가표 기본값) — 수익 계산용, 상태와 무관하게 바꿀 수 있음 */
app.post('/:rid/fx', requireAdmin, async (c) => {
    const body = await bodyOf(c);
    return changed(c, (s) => ({ ...s, yenRate: rate(body.rate) }));
});

const sendBack = (s: Settlement, text: string): Settlement => ({
    ...s, status: 'editing', submittedAt: '', approvedAt: '', sentBackAt: new Date().toISOString(), askText: text,
});

app.post('/:rid/reopen', requireAdmin, async (c) => changed(c, (s) => sendBack(s, '')));

app.post('/:rid/return', requireAdmin, async (c) => {
    const db = c.env.DB;
    const r = await reservationOf(db, c.req.param('rid'));
    if (!r) return c.json({ error: '예약을 찾을 수 없습니다.' }, 404);
    const text = str((await bodyOf(c)).text, 1000);
    if (!text) throw new SettleError('무엇을 고쳐야 하는지 적어 주세요.', 400);
    if (HANGUL.test(text)) throw new SettleError('가이드 화면에 그대로 보입니다. 한글 없이 몽골어로 적어 주세요.', 400);
    const s = await mutateSettlement(db, String(r.id), (x) => {
        if (x.status !== 'submitted') throw new SettleError('제출된 정산만 돌려보낼 수 있습니다.', 409);
        return sendBack(x, text);
    });
    if (s === undefined) return c.json(NEEDS_MIGRATION, 503);
    if (!s) return c.json({ error: NO_SHEET }, 404);
    const link = await openLink(db, r);
    return c.json({ ...reply(s), token: link?.token || '' });
});

app.post('/:rid/cash', requireAdmin, async (c) => {
    const db = c.env.DB;
    const r = await reservationOf(db, c.req.param('rid'));
    if (!r) return c.json({ error: '예약을 찾을 수 없습니다.' }, 404);
    const body = await bodyOf(c);
    if (body.action !== 'cleared' && body.action !== 'set') throw new SettleError('무엇을 고칠지 골라 주세요.', 400);
    await ensureSettlementDraft(db, String(r.id));
    await fixCash(db, r, { action: body.action, yen: money(body.yen), by: (await adminNameOf(c)) || '사무실' });
    return c.json({ ok: true });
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
