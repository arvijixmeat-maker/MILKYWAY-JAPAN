import { Hono } from 'hono';
import { requireAdmin } from '../lib/adminAuth';
import { sendEmail } from '../lib/mailer';
import {
    BODY_MAX, bareAddress, findRecordNumber, inboundAddressOf, isLinkKind, isMissingTable, newMailId, plainToHtml, type MailEnv,
} from '../lib/mailInbox';

/**
 * 고객 메일 (관리자 전용) — functions/lib/mailInbox.ts
 * GET  /api/mail-messages?kind=&id=        → 그 문의 · 견적 · 예약에 연결된 메일(오래된 순)
 * GET  /api/mail-messages?filter=all|unlinked|unread → 메일함(최근 200통)
 * GET  /api/mail-messages/status           → { ready, inbound, webhook } 설정 상태
 * GET  /api/mail-messages/:id/candidates   → 보낸 주소와 같은 문의 · 견적 · 예약(수동 연결 후보)
 * PUT  /api/mail-messages/:id { linkedKind, linkedId } | { recordNo } | { unlink } | { read }
 * POST /api/mail-messages/send { kind, id, to, subject, body } → 관리자 답장(reply_to = 수신 주소), 기록
 */
const app = new Hono<{ Bindings: MailEnv }>();
const noStore = { 'Cache-Control': 'no-store' };
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const NOT_READY = { ready: false, items: [] };

const COLUMNS = 'id, direction, from_addr, to_addr, subject, body_text, linked_kind, linked_id, link_source, read_at, created_at';
const toItem = (r: Record<string, unknown>) => ({
    id: r.id, direction: r.direction, from: r.from_addr, to: r.to_addr, subject: r.subject, body: r.body_text,
    linkedKind: r.linked_kind, linkedId: r.linked_id, linkSource: r.link_source, readAt: r.read_at, createdAt: r.created_at,
});

app.get('/status', requireAdmin, async (c) => {
    let ready = true;
    try { await c.env.DB.prepare('SELECT id FROM mail_messages LIMIT 1').all(); } catch { ready = false; }
    let unread = 0;
    if (ready) {
        const row = await c.env.DB.prepare("SELECT COUNT(*) AS n FROM mail_messages WHERE direction = 'in' AND read_at IS NULL").first<{ n: number }>().catch(() => null);
        unread = Number(row?.n || 0);
    }
    return c.json({
        ready,
        inbound: inboundAddressOf(c.env),
        webhook: !!String(c.env.RESEND_WEBHOOK_SECRET || '').trim(),
        sending: !!c.env.RESEND_API_KEY,
        unread,
    }, 200, noStore);
});

app.get('/', requireAdmin, async (c) => {
    const kind = c.req.query('kind');
    const id = c.req.query('id');
    try {
        if (kind || id) {
            if (!isLinkKind(kind) || !id) return c.json({ error: 'bad kind' }, 400);
            const res = await c.env.DB.prepare(`SELECT ${COLUMNS} FROM mail_messages WHERE linked_kind = ? AND linked_id = ? ORDER BY created_at ASC LIMIT 200`)
                .bind(kind, id).all<Record<string, unknown>>();
            return c.json({ ready: true, items: (res.results || []).map(toItem) }, 200, noStore);
        }
        const filter = c.req.query('filter');
        const where = filter === 'unlinked' ? "WHERE direction = 'in' AND linked_id IS NULL"
            : filter === 'unread' ? "WHERE direction = 'in' AND read_at IS NULL" : '';
        const res = await c.env.DB.prepare(`SELECT ${COLUMNS} FROM mail_messages ${where} ORDER BY created_at DESC LIMIT 200`).all<Record<string, unknown>>();
        return c.json({ ready: true, items: (res.results || []).map(toItem) }, 200, noStore);
    } catch (e) {
        if (isMissingTable(e)) return c.json(NOT_READY, 200, noStore);
        return c.json({ error: errText(e) }, 500);
    }
});

interface Candidate { kind: 'inquiry' | 'quote' | 'reservation'; id: string; label: string; createdAt: string }

app.get('/:id/candidates', requireAdmin, async (c) => {
    const db = c.env.DB;
    try {
        const msg = await db.prepare('SELECT from_addr, to_addr, direction FROM mail_messages WHERE id = ?').bind(c.req.param('id')).first<{ from_addr: string; to_addr: string; direction: string }>();
        if (!msg) return c.json({ error: 'not found' }, 404);
        const addr = bareAddress(msg.direction === 'in' ? msg.from_addr : msg.to_addr);
        const out: Candidate[] = [];
        if (addr) {
            const rs = await db.prepare('SELECT id, reservation_number, customer_name, product_name, created_at FROM reservations WHERE lower(customer_email) = ? ORDER BY created_at DESC LIMIT 10')
                .bind(addr).all<Record<string, string>>().catch(() => ({ results: [] as Record<string, string>[] }));
            for (const r of rs.results || []) out.push({ kind: 'reservation', id: r.id, label: [r.reservation_number, r.customer_name, r.product_name].filter(Boolean).join(' · '), createdAt: r.created_at });
            const qs = await db.prepare(`SELECT q.id, q.name, q.destination, q.created_at, t.quote_number FROM quotes q LEFT JOIN quote_tracking t ON t.quote_id = q.id
                WHERE lower(q.email) = ? ORDER BY q.created_at DESC LIMIT 10`).bind(addr).all<Record<string, string>>()
                .catch(() => db.prepare('SELECT id, name, destination, created_at FROM quotes WHERE lower(email) = ? ORDER BY created_at DESC LIMIT 10').bind(addr).all<Record<string, string>>())
                .catch(() => ({ results: [] as Record<string, string>[] }));
            for (const q of qs.results || []) out.push({ kind: 'quote', id: q.id, label: [q.quote_number, q.name, q.destination].filter(Boolean).join(' · '), createdAt: q.created_at });
            const is = await db.prepare('SELECT id, name, kind, created_at FROM inquiries WHERE lower(email) = ? ORDER BY created_at DESC LIMIT 10')
                .bind(addr).all<Record<string, string>>().catch(() => ({ results: [] as Record<string, string>[] }));
            for (const i of is.results || []) out.push({ kind: 'inquiry', id: i.id, label: [i.name, i.kind].filter(Boolean).join(' · '), createdAt: i.created_at });
        }
        return c.json({ address: addr, items: out }, 200, noStore);
    } catch (e) {
        if (isMissingTable(e)) return c.json({ address: '', items: [] }, 200, noStore);
        return c.json({ error: errText(e) }, 500);
    }
});

app.put('/:id', requireAdmin, async (c) => {
    const id = c.req.param('id');
    let body: Record<string, unknown> = {};
    try { body = await c.req.json(); } catch { /* 빈 요청 */ }
    const db = c.env.DB;
    try {
        const exists = await db.prepare('SELECT id FROM mail_messages WHERE id = ?').bind(id).first();
        if (!exists) return c.json({ error: '메일을 찾을 수 없습니다.' }, 404);
        if (body.read !== undefined) {
            await db.prepare('UPDATE mail_messages SET read_at = ? WHERE id = ?').bind(body.read ? new Date().toISOString() : null, id).run();
        }
        if (body.unlink) {
            await db.prepare('UPDATE mail_messages SET linked_kind = NULL, linked_id = NULL, link_source = NULL WHERE id = ?').bind(id).run();
        } else if (body.recordNo) {
            const no = findRecordNumber(String(body.recordNo));
            if (!no) return c.json({ error: 'MN 번호(예: MN005)를 적어 주세요.' }, 400);
            const r = await db.prepare('SELECT id FROM reservations WHERE reservation_number = ? LIMIT 1').bind(no).first<{ id: string }>();
            const q = r ? null : await db.prepare('SELECT quote_id AS id FROM quote_tracking WHERE quote_number = ? LIMIT 1').bind(no).first<{ id: string }>().catch(() => null);
            const target = r ? { kind: 'reservation', id: r.id } : q ? { kind: 'quote', id: q.id } : null;
            if (!target) return c.json({ error: `${no} 번호의 견적 · 예약이 없습니다.` }, 404);
            await db.prepare("UPDATE mail_messages SET linked_kind = ?, linked_id = ?, link_source = 'manual' WHERE id = ?").bind(target.kind, target.id, id).run();
        } else if (body.linkedKind !== undefined) {
            if (!isLinkKind(body.linkedKind) || !body.linkedId) return c.json({ error: 'bad link' }, 400);
            const table = body.linkedKind === 'inquiry' ? 'inquiries' : body.linkedKind === 'quote' ? 'quotes' : 'reservations';
            const target = await db.prepare(`SELECT id FROM ${table} WHERE id = ?`).bind(String(body.linkedId)).first();
            if (!target) return c.json({ error: '연결할 기록을 찾을 수 없습니다.' }, 404);
            await db.prepare("UPDATE mail_messages SET linked_kind = ?, linked_id = ?, link_source = 'manual' WHERE id = ?").bind(body.linkedKind, String(body.linkedId), id).run();
        }
        const row = await db.prepare(`SELECT ${COLUMNS} FROM mail_messages WHERE id = ?`).bind(id).first<Record<string, unknown>>();
        return c.json({ ok: true, item: row ? toItem(row) : null });
    } catch (e) {
        if (isMissingTable(e)) return c.json({ error: 'mail_messages 표가 없습니다. /api/migrate-db 를 한 번 열어 주세요.' }, 409);
        return c.json({ error: errText(e) }, 500);
    }
});

const EMAIL_RE = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;

app.post('/send', requireAdmin, async (c) => {
    let body: Record<string, unknown> = {};
    try { body = await c.req.json(); } catch { /* 빈 요청 */ }
    const kind = body.kind;
    const linkedId = String(body.id || '');
    const to = String(body.to || '').trim().toLowerCase();
    const subject = String(body.subject || '').trim().slice(0, 200);
    const text = String(body.body || '').trim().slice(0, BODY_MAX);
    if (!isLinkKind(kind) || !linkedId) return c.json({ error: 'bad kind' }, 400);
    if (!EMAIL_RE.test(to)) return c.json({ error: '받는 사람 이메일이 올바르지 않습니다.' }, 400);
    if (!subject || !text) return c.json({ error: '제목과 내용을 적어 주세요.' }, 400);
    if (!c.env.RESEND_API_KEY) return c.json({ error: 'RESEND_API_KEY 가 설정되어 있지 않아 보낼 수 없습니다.' }, 503);

    const db = c.env.DB;
    // 받는 사람은 그 기록에 적힌 고객 이메일만 — 다른 주소로 잘못 나가지 않게
    const table = kind === 'inquiry' ? 'inquiries' : kind === 'quote' ? 'quotes' : 'reservations';
    const col = kind === 'reservation' ? 'customer_email' : 'email';
    const rec = await db.prepare(`SELECT ${col} AS email FROM ${table} WHERE id = ?`).bind(linkedId).first<{ email: string }>().catch(() => null);
    if (!rec) return c.json({ error: '기록을 찾을 수 없습니다.' }, 404);
    if (String(rec.email || '').trim().toLowerCase() !== to) return c.json({ error: '이 기록의 고객 이메일로만 보낼 수 있습니다.' }, 400);

    const replyTo = inboundAddressOf(c.env);
    let resendId = '';
    try {
        const res = await sendEmail(c.env.RESEND_API_KEY, to, subject, plainToHtml(text), replyTo ? { replyTo } : {}) as { id?: string };
        resendId = String(res?.id || '');
    } catch (e) {
        return c.json({ error: `보내지 못했습니다: ${errText(e)}` }, 502);
    }
    const now = new Date().toISOString();
    const id = newMailId();
    try {
        await db.prepare(`INSERT INTO mail_messages
            (id, direction, resend_id, from_addr, to_addr, subject, body_text, linked_kind, linked_id, link_source, read_at, created_at)
            VALUES (?, 'out', ?, ?, ?, ?, ?, ?, ?, 'sent', ?, ?)`)
            .bind(id, resendId ? `out:${resendId}` : null, 'noreply@mongolryokou.com', to, subject, text, kind, linkedId, now, now).run();
    } catch (e) {
        // 메일은 나갔으니 성공으로 알리고, 기록 실패만 덧붙인다
        return c.json({ ok: true, sent: true, logged: false, error: isMissingTable(e) ? 'mail_messages 표가 없어 기록하지 못했습니다.' : errText(e) });
    }
    return c.json({ ok: true, sent: true, logged: true, replyTo: replyTo || null });
});

export default app;
