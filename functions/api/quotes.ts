import { Hono } from 'hono';
import { drizzle } from 'drizzle-orm/d1';
import { quotes } from '../../src/db/schema';
import { initializeLucia } from '../lib/auth';
import { getCookie } from 'hono/cookie';
import { eq, desc, or, sql } from 'drizzle-orm';
import { getSessionUser } from '../lib/userAuth';
import { baseLayout } from '../lib/mailer';
import { sendAdminEmail } from '../lib/adminMail';
import { isAdminRequest, requireAdmin } from '../lib/adminAuth';
import {
    loadQuoteTracking, markQuoteSent, readMergedSnapshots, recordQuoteView, upsertMergedStatement,
    type MergedQuoteSnapshot,
} from '../lib/quoteTracking';
import { ensureQuoteNumber } from '../lib/recordNumbers';

// Define Env locally if global scope is not picked up
interface Env {
    DB: D1Database;
    BUCKET: R2Bucket;
    RESEND_API_KEY?: string;
    ADMIN_EMAIL?: string;
    GOOGLE_CLIENT_ID: string;
    GOOGLE_CLIENT_SECRET: string;
    ENVIRONMENT: string;
}

const app = new Hono<{ Bindings: Env }>();

// Fields stored as JSON strings — parse for client convenience.
const JSON_ARRAY_FIELDS = ['travelTypes', 'travel_types', 'accommodations'] as const;
const parseNestedJson = (value: any, maxDepth = 2) => {
    let parsed = value;
    for (let depth = 0; depth < maxDepth && typeof parsed === 'string'; depth += 1) {
        try {
            parsed = JSON.parse(parsed);
        } catch {
            break;
        }
    }
    return parsed;
};

const parseQuoteRow = (q: any) => {
    const out: any = { ...q };
    for (const f of JSON_ARRAY_FIELDS) {
        const v = out[f];
        if (typeof v === 'string' && v.trim().startsWith('[')) {
            try { out[f] = JSON.parse(v); } catch { /* leave as string */ }
        }
    }
    return out;
};

// GET /api/quotes
app.get('/', async (c) => {
    const lucia = initializeLucia(c.env.DB);
    const sessionId = getCookie(c, lucia.sessionCookieName);

    if (!sessionId) {
        return c.json({ error: "Unauthorized" }, 401);
    }

    const { session, user } = await lucia.validateSession(sessionId);
    if (!session) {
        return c.json({ error: "Unauthorized" }, 401);
    }

    const db = drizzle(c.env.DB);

    // Admin gets all, User gets theirs
    let result;
    if (user.role === 'admin') {
        result = await db.select().from(quotes).orderBy(desc(quotes.createdAt)).all();
        // 발송 · 열람 기록과 병합 이력(관리자만) — 표가 없으면 trackingReady: false
        const tracking = await loadQuoteTracking(c.env.DB);
        return c.json(result.map((q) => ({
            ...parseQuoteRow(q),
            trackingReady: tracking.ready,
            tracking: tracking.byId.get(String(q.id)) || null,
            quoteNumber: tracking.byId.get(String(q.id))?.quoteNumber || null,
        })));
    } else {
        // 본인 계정 견적 + 같은 이메일로 받은 견적(관리자가 인스타·메일 문의로 만든 견적은 계정 없이 이메일만 있다)
        // — 예약 목록과 같은 방식. 이메일은 대소문자를 구분하지 않는다
        const email = String(user.email || '').trim().toLowerCase();
        const mine = email
            ? or(eq(quotes.userId, user.id), sql`lower(trim(${quotes.email})) = ${email}`)
            : eq(quotes.userId, user.id);
        result = await db.select().from(quotes).where(mine).orderBy(desc(quotes.createdAt)).all();
    }

    return c.json(result.map(parseQuoteRow));
});

// GET /api/quotes/:id (public — no auth required so users can view own quotes from email link)
app.get('/:id', async (c) => {
    const id = c.req.param('id');
    const db = drizzle(c.env.DB);

    const result: any = await db.select().from(quotes).where(eq(quotes.id, id)).get();
    if (!result) {
        return c.json({ error: 'Not found' }, 404);
    }

    const parsed = parseQuoteRow(result);

    // 맞춤 일정표가 연결돼 있으면 템플릿의 일정(사진 포함)을 함께 내려줌 (고객 견적 페이지용)
    const tplId = result.itinerary_template_id ?? result.itineraryTemplateId;
    if (tplId) {
        try {
            const tpl: any = await c.env.DB.prepare('SELECT * FROM itinerary_templates WHERE id = ?').bind(tplId).first();
            if (tpl) {
                let days: any[] = [];
                try { days = tpl.days ? JSON.parse(tpl.days) : []; } catch { days = []; }
                parsed.itinerary = { id: tpl.id, name: tpl.name, description: tpl.description || '', days };
            }
        } catch (e) {
            console.error('[Quotes GET] itinerary template fetch failed', e);
        }
    }

    // 관리자가 문서 편집기로 저장한 내용이 있으면 그 일정을 우선 사용 (고객 견적 페이지에 편집본 노출)
    const dc = result.document_content ?? result.documentContent;
    if (dc) {
        try {
            const parsedDc = parseNestedJson(dc);
            if (parsedDc && Array.isArray(parsedDc.days) && parsedDc.days.length) {
                parsed.itinerary = {
                    id: 'doc',
                    name: parsedDc.name || parsed.itinerary?.name || '',
                    description: parsedDc.description || parsed.itinerary?.description || '',
                    days: parsedDc.days,
                };
            }
            parsed.documentContent = parsedDc;
        } catch (e) {
            console.error('[Quotes GET] document_content parse failed', e);
        }
    }

    return c.json(parsed);
});

// POST /api/quotes/:id/request-booking — 고객이 견적서에서 「この内容で確定する」를 눌렀을 때 (로그인 불필요)
// 인스타·페이스북·메일로 문의한 고객은 계정이 없으므로, 견적 링크(추측 불가한 UUID)만으로
// 「예약 요청」 상태로 바꾸고 관리자에게 메일을 보낸다. 금액·일정 등 다른 값은 바꾸지 못한다.
app.post('/:id/request-booking', async (c) => {
    const id = c.req.param('id');
    const row: any = await c.env.DB.prepare('SELECT id, name, email, phone, destination, headcount, status, confirmed_price FROM quotes WHERE id = ?').bind(id).first();
    if (!row) return c.json({ error: 'Not found' }, 404);
    if (row.status === 'reservation_requested') return c.json({ success: true, already: true });
    if (row.status === 'converted') return c.json({ error: 'Already converted' }, 409);
    if (!['answered', 'processing', 'new'].includes(String(row.status))) return c.json({ error: 'Not available' }, 409);

    let message = '';
    try { const body: any = await c.req.json(); message = String(body?.message || '').slice(0, 500); } catch { /* 본문 없음 */ }

    await c.env.DB.prepare("UPDATE quotes SET status = 'reservation_requested', updated_at = ? WHERE id = ?")
        .bind(new Date().toISOString(), id).run();

    // 관리자 알림 메일 (키가 없으면 건너뛴다 — 상태 변경은 이미 저장됨)
    const apiKey = c.env.RESEND_API_KEY;
    if (apiKey) {
        try {
            const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] as string));
            const html = baseLayout(`
                <div class="greeting">견적 확정 요청이 들어왔습니다</div>
                <div class="card">
                    <p><b>${esc(row.name)}</b> · ${esc(row.headcount)} · ${esc(row.destination)}</p>
                    <p>연락처: ${esc(row.email)} ${esc(row.phone)}</p>
                    ${row.confirmed_price ? `<p>견적 금액: ¥${Number(row.confirmed_price).toLocaleString()}</p>` : ''}
                    ${message ? `<p>고객 메시지: ${esc(message)}</p>` : ''}
                </div>
                <p>관리자 「통합 예약 관리」에서 이 견적을 열어 「예약으로 전환」을 눌러 주세요.</p>`);
            await sendAdminEmail(c.env, '견적 확정 요청', `[견적 확정 요청] ${row.name}`, html);
        } catch (e) {
            console.error('[Quotes request-booking] admin mail failed', e);
        }
    }
    return c.json({ success: true });
});

// POST /api/quotes (Create new quote — no auth required, guests can submit)
app.post('/', async (c) => {
    try {
        const body = await c.req.json();

        if (!body.name || !body.type) {
            return c.json({ error: 'Missing required fields: name, type' }, 400);
        }

        // Guests may ask for a quote. The owner, status and timestamp come from the
        // server unless an admin is entering the quote on someone's behalf.
        const user = await getSessionUser(c);
        const isAdmin = user?.role === 'admin';

        const db = drizzle(c.env.DB);
        const id = crypto.randomUUID();

        await db.insert(quotes).values({
            id,
            userId: isAdmin ? (body.user_id || null) : (user?.id ?? null),
            type: body.type,
            name: body.name,
            phone: body.phone || null,
            email: body.email || null,
            destination: body.destination || null,
            headcount: body.headcount || null,
            period: body.period || null,
            budget: body.budget || null,
            travelTypes: Array.isArray(body.travel_types)
                ? JSON.stringify(body.travel_types)
                : (body.travel_types || null),
            accommodations: Array.isArray(body.accommodations)
                ? JSON.stringify(body.accommodations)
                : (body.accommodations || null),
            vehicle: body.vehicle || null,
            additionalRequest: body.additional_request || null,
            status: (isAdmin && body.status) || 'new',
            createdAt: (isAdmin && body.created_at) || new Date().toISOString(),
        }).run();

        // 견적번호(MN###) — 표가 없으면 번호 없이 저장된다
        const quoteNumber = await ensureQuoteNumber(c.env.DB, id);

        return c.json({ id, quoteNumber, success: true });
    } catch (e: any) {
        console.error('[Quotes POST Error]', e);
        const cause = e?.cause?.message || e?.cause || '';
        const msg = cause ? String(cause) : (e?.message?.split('\n')[0] || 'Internal server error');
        return c.json({ error: msg }, 500);
    }
});

// PUT /api/quotes/:id
app.put('/:id', async (c) => {
    const id = c.req.param('id');
    // Auth check
    const lucia = initializeLucia(c.env.DB);
    const sessionId = getCookie(c, lucia.sessionCookieName);
    if (!sessionId) return c.json({ error: "Unauthorized" }, 401);
    const { session, user } = await lucia.validateSession(sessionId);
    if (!session || user.role !== 'admin') return c.json({ error: "Forbidden" }, 403);

    const db = drizzle(c.env.DB);
    const body = await c.req.json();

    const updates: Record<string, any> = {};
    const assign = (property: string, ...keys: string[]) => {
        const key = keys.find(candidate => Object.prototype.hasOwnProperty.call(body, candidate));
        if (key) updates[property] = body[key];
    };

    assign('userId', 'user_id', 'userId');
    assign('type', 'type');
    assign('name', 'name');
    assign('phone', 'phone');
    assign('email', 'email');
    assign('destination', 'destination');
    assign('headcount', 'headcount');
    assign('period', 'period');
    assign('budget', 'budget');
    assign('travelTypes', 'travel_types', 'travelTypes');
    assign('accommodations', 'accommodations');
    assign('vehicle', 'vehicle');
    assign('additionalRequest', 'additional_request', 'additionalRequest');
    assign('attachmentUrl', 'attachment_url', 'attachmentUrl');
    assign('status', 'status');
    assign('adminNote', 'admin_note', 'adminNote');
    assign('estimateUrl', 'estimate_url', 'estimateUrl');
    assign('confirmedStartDate', 'confirmed_start_date', 'confirmedStartDate');
    assign('confirmedEndDate', 'confirmed_end_date', 'confirmedEndDate');
    assign('confirmedPrice', 'confirmed_price', 'confirmedPrice');
    assign('deposit', 'deposit');
    assign('depositStatus', 'deposit_status', 'depositStatus');
    assign('balanceStatus', 'balance_status', 'balanceStatus');
    assign('itineraryTemplateId', 'itinerary_template_id', 'itineraryTemplateId');
    assign('documentContent', 'document_content', 'documentContent');

    if (Array.isArray(updates.travelTypes)) updates.travelTypes = JSON.stringify(updates.travelTypes);
    if (Array.isArray(updates.accommodations)) updates.accommodations = JSON.stringify(updates.accommodations);
    if (updates.documentContent !== undefined && updates.documentContent !== null && typeof updates.documentContent !== 'string') {
        updates.documentContent = JSON.stringify(updates.documentContent);
    }

    await db.update(quotes).set({
        ...updates,
        updatedAt: new Date().toISOString(),
    }).where(eq(quotes.id, id)).run();

    // 관리자가 직접 「발송됨」으로 바꿈 = 링크를 LINE · Gmail 등으로 직접 전달함.
    // 사이트 메일로 보낸 것은 /api/notifications/email 이 메일이 나간 뒤에 기록한다.
    if (updates.status === 'answered') await markQuoteSent(c.env.DB, id, 'manual');

    return c.json({ success: true });
});

// DELETE /api/quotes/:id
app.delete('/:id', async (c) => {
    const id = c.req.param('id');
    // Auth check
    const lucia = initializeLucia(c.env.DB);
    const sessionId = getCookie(c, lucia.sessionCookieName);
    if (!sessionId) return c.json({ error: "Unauthorized" }, 401);
    const { session, user } = await lucia.validateSession(sessionId);
    if (!session || user.role !== 'admin') return c.json({ error: "Forbidden" }, 403);

    const db = drizzle(c.env.DB);
    await db.delete(quotes).where(eq(quotes.id, id)).run();
    try { await c.env.DB.prepare('DELETE FROM quote_tracking WHERE quote_id = ?').bind(id).run(); } catch { /* 표 없음 */ }

    return c.json({ success: true });
});

// POST /api/quotes/:id/view — 고객이 견적 페이지(/estimate/:id)를 열었을 때 (로그인 불필요)
// 관리자가 연 것(미리보기)과 보내기 전에 연 것은 세지 않는다. 화면이 같은 탭에서 한 번만 부른다.
app.post('/:id/view', async (c) => {
    const id = c.req.param('id');
    if (await isAdminRequest(c)) return c.json({ success: true, skipped: 'admin' });
    const result = await recordQuoteView(c.env.DB, id);
    return c.json({ success: true, result });
});

// 병합으로 지울 수 있는 상태 — 아직 고객에게 보내지 않은 견적만 (보낸 견적은 고객 링크가 죽는다)
const MERGEABLE_STATUSES = new Set(['new', 'pending', 'processing']);

// POST /api/quotes/:id/merge — 같은 고객의 중복 견적을 이 견적(:id) 하나로 합친다 (관리자)
// body: { ids: string[] } — 합쳐서 지울 견적들. 지우는 견적의 요청 내용은 이 견적의 「병합 이력」으로 남는다.
app.post('/:id/merge', requireAdmin, async (c) => {
    const keepId = c.req.param('id');
    let ids: string[] = [];
    try {
        const body = await c.req.json<{ ids?: unknown }>();
        ids = Array.isArray(body?.ids) ? body.ids.map(String).filter((x) => x && x !== keepId) : [];
    } catch { /* 본문 없음 */ }
    ids = [...new Set(ids)].slice(0, 20);
    if (!ids.length) return c.json({ error: '합칠 견적을 골라 주세요.' }, 400);

    const db = c.env.DB;
    const keep = await db.prepare('SELECT id FROM quotes WHERE id = ?').bind(keepId).first();
    if (!keep) return c.json({ error: '남길 견적을 찾지 못했습니다.' }, 404);

    const placeholders = ids.map(() => '?').join(',');
    const { results } = await db.prepare(`SELECT * FROM quotes WHERE id IN (${placeholders})`).bind(...ids).all();
    const rows = (results || []) as Record<string, unknown>[];
    if (rows.length !== ids.length) return c.json({ error: '이미 지워진 견적이 있습니다. 새로고침해 주세요.' }, 409);
    const blocked = rows.filter((r) => !MERGEABLE_STATUSES.has(String(r.status || 'pending')));
    if (blocked.length) return c.json({ error: '이미 고객에게 보낸 견적은 합칠 수 없습니다.', blocked: blocked.map((r) => r.id) }, 409);

    const existing = await readMergedSnapshots(db, keepId);
    if (existing === null) return c.json({ error: 'quote_tracking 표가 없습니다. 배포 후 /api/migrate-db 를 한 번 열어 주세요.', code: 'MIGRATION_REQUIRED' }, 503);

    const text = (v: unknown) => (v === null || v === undefined ? '' : String(v));
    const mergedAt = new Date().toISOString();
    const snapshots: MergedQuoteSnapshot[] = rows.map((r) => ({
        id: text(r.id),
        mergedAt,
        createdAt: text(r.created_at) || null,
        name: text(r.name),
        email: text(r.email),
        phone: text(r.phone),
        destination: text(r.destination),
        headcount: text(r.headcount),
        period: text(r.period),
        budget: text(r.budget),
        request: text(r.additional_request).slice(0, 4000),
    }));

    // 이력 저장과 삭제를 한 번에 — 중간에 실패해서 내용 없이 지워지는 일이 없게
    await db.batch([
        upsertMergedStatement(db, keepId, [...existing, ...snapshots]),
        db.prepare(`DELETE FROM quotes WHERE id IN (${placeholders})`).bind(...ids),
        db.prepare(`DELETE FROM quote_tracking WHERE quote_id IN (${placeholders})`).bind(...ids),
    ]);
    return c.json({ success: true, merged: ids.length });
});

export default app;
