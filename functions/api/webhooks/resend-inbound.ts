import { Hono } from 'hono';
import { sendAdminEmail } from '../../lib/adminMail';
import {
    BODY_MAX, bareAddress, findLinkFor, htmlToText, isMissingTable, newMailId, verifyWebhookSignature, type MailEnv,
} from '../../lib/mailInbox';

/**
 * Resend 수신 웹훅 — 고객이 답장한 메일 (functions/lib/mailInbox.ts)
 * POST /api/webhooks/resend-inbound
 * - 서명(svix-id · svix-timestamp · svix-signature, 비밀값 RESEND_WEBHOOK_SECRET)이 맞을 때만 받는다.
 * - 웹훅에는 본문이 없어서 GET https://api.resend.com/emails/receiving/{id} 로 가져온다.
 * - 같은 메일이 두 번 와도(재시도) resend_id 로 한 번만 저장.
 * - 저장 후 관리자 알림 메일(본문 없이 보낸 사람 · 제목 · 연결된 곳만).
 */
const app = new Hono<{ Bindings: MailEnv }>();

const str = (v: unknown, max = 500) => String(v ?? '').slice(0, max);

app.post('/', async (c) => {
    const secret = String(c.env.RESEND_WEBHOOK_SECRET || '').trim();
    if (!secret) return c.json({ error: 'inbound mail is not configured' }, 503);

    const raw = await c.req.text();
    const ok = await verifyWebhookSignature(secret, {
        id: c.req.header('svix-id') ?? null,
        timestamp: c.req.header('svix-timestamp') ?? null,
        signature: c.req.header('svix-signature') ?? null,
    }, raw);
    if (!ok) return c.json({ error: 'bad signature' }, 401);

    let event: { type?: string; data?: Record<string, unknown> } = {};
    try { event = JSON.parse(raw); } catch { return c.json({ error: 'bad json' }, 400); }
    if (event.type !== 'email.received' || !event.data) return c.json({ ok: true, ignored: event.type || 'unknown' });

    const data = event.data;
    const resendId = str(data.email_id, 100);
    if (!resendId) return c.json({ error: 'no email_id' }, 400);

    // 본문 가져오기 — 실패해도 제목 · 보낸 사람은 저장(본문은 Resend 화면에서 확인)
    let text = '';
    let from = str(data.from);
    let subject = str(data.subject);
    let to = Array.isArray(data.to) ? data.to.map(String).join(', ') : str(data.to);
    if (c.env.RESEND_API_KEY) {
        try {
            const res = await fetch(`https://api.resend.com/emails/receiving/${encodeURIComponent(resendId)}`, {
                headers: { Authorization: `Bearer ${c.env.RESEND_API_KEY}` },
            });
            if (res.ok) {
                const full = await res.json() as Record<string, unknown>;
                text = typeof full.text === 'string' && full.text.trim() ? full.text : htmlToText(String(full.html || ''));
                from = str(full.from || from);
                subject = str(full.subject || subject);
                if (Array.isArray(full.to)) to = full.to.map(String).join(', ');
            } else {
                text = `(본문을 가져오지 못했습니다: ${res.status})`;
            }
        } catch (e) {
            text = `(본문을 가져오지 못했습니다: ${e instanceof Error ? e.message : String(e)})`.slice(0, 300);
        }
    }

    const fromAddr = bareAddress(from);
    const body = text.slice(0, BODY_MAX);
    const db = c.env.DB;
    try {
        const dup = await db.prepare('SELECT id FROM mail_messages WHERE resend_id = ?').bind(resendId).first();
        if (dup) return c.json({ ok: true, duplicate: true });
        const link = await findLinkFor(db, fromAddr, subject, body);
        await db.prepare(`INSERT OR IGNORE INTO mail_messages
            (id, direction, resend_id, from_addr, to_addr, subject, body_text, linked_kind, linked_id, link_source, read_at, created_at)
            VALUES (?, 'in', ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`)
            .bind(newMailId(), resendId, from, to, subject, body, link?.kind ?? null, link?.id ?? null, link ? 'auto' : null, new Date().toISOString())
            .run();

        const where = link ? ({ inquiry: '문의', quote: '맞춤견적', reservation: '예약' } as const)[link.kind] : '연결 안 됨';
        const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        await sendAdminEmail(c.env, '고객 답장', `[고객 답장] ${subject || '(제목 없음)'}`,
            `<p>고객 답장 메일이 왔습니다.</p><p>보낸 사람: ${esc(fromAddr)}<br>제목: ${esc(subject)}<br>연결: ${where}</p>
<p><a href="https://mongolryokou.com/admin/mail">어드민 메일함에서 보기</a></p>`);
        return c.json({ ok: true, linked: link?.kind ?? null });
    } catch (e) {
        // 표가 없으면(마이그레이션 전) 500 → Resend 가 나중에 다시 보낸다
        const msg = isMissingTable(e) ? 'mail_messages table is missing. Open /api/migrate-db once.' : (e instanceof Error ? e.message : String(e));
        return c.json({ error: msg }, 500);
    }
});

export default app;
