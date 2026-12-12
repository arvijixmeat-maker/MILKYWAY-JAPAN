/**
 * 고객 답장 메일 어드민 연동 (2026-12-12, 어드민 남은 개발 4번) — Resend 자동 수신.
 *
 * 흐름
 * - 고객에게 나가는 메일(견적 · 예약 안내, 관리자 답장)의 reply_to = MAIL_INBOUND_ADDRESS(예: reply@reply.mongolryokou.com).
 * - 고객이 답장 → Resend 가 그 주소로 받음 → 웹훅 POST /api/webhooks/resend-inbound (서명 확인, RESEND_WEBHOOK_SECRET)
 *   → 본문을 Resend API 로 가져와 mail_messages 에 저장 → 보낸 주소 · 제목의 MN 번호로 문의 · 견적 · 예약에 자동 연결.
 * - 연결이 안 된 메일은 /admin/mail(메일함)에서 직접 연결. 각 상세 화면의 「메일」 칸에서 주고받은 메일을 보고 답장.
 * - 두 값(MAIL_INBOUND_ADDRESS, RESEND_WEBHOOK_SECRET)이 비어 있으면 지금처럼 동작(reply_to 없음, 웹훅은 503).
 * - 이 표는 관리자만 읽는다. 고객 화면 · 공개 API 는 읽지 않는다.
 */

export const MAIL_MESSAGES_TABLE_SQL = `
    CREATE TABLE IF NOT EXISTS mail_messages (
        id TEXT PRIMARY KEY,
        direction TEXT NOT NULL,
        resend_id TEXT,
        from_addr TEXT,
        to_addr TEXT,
        subject TEXT,
        body_text TEXT,
        linked_kind TEXT,
        linked_id TEXT,
        link_source TEXT,
        read_at TEXT,
        created_at TEXT NOT NULL
    )
`;
export const MAIL_MESSAGES_INDEX_SQL = [
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_mail_messages_resend ON mail_messages (resend_id)',
    'CREATE INDEX IF NOT EXISTS idx_mail_messages_link ON mail_messages (linked_kind, linked_id)',
    'CREATE INDEX IF NOT EXISTS idx_mail_messages_created ON mail_messages (created_at)',
];

export const MAIL_LINK_KINDS = ['inquiry', 'quote', 'reservation'] as const;
export type MailLinkKind = typeof MAIL_LINK_KINDS[number];
export const isLinkKind = (v: unknown): v is MailLinkKind => (MAIL_LINK_KINDS as readonly string[]).includes(String(v));

export const isMissingTable = (e: unknown) => /no such table/i.test(e instanceof Error ? e.message : String(e));

export interface MailEnv {
    DB: D1Database;
    RESEND_API_KEY?: string;
    MAIL_INBOUND_ADDRESS?: string;
    RESEND_WEBHOOK_SECRET?: string;
    ADMIN_EMAIL?: string;
}

/** 고객 답장을 받을 주소. 비어 있으면 '' (reply_to 를 붙이지 않음) */
export const inboundAddressOf = (env: { MAIL_INBOUND_ADDRESS?: string }): string => {
    const v = String(env.MAIL_INBOUND_ADDRESS || '').trim();
    return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v) ? v : '';
};

/** "山田 <a@b.jp>" → "a@b.jp" (소문자) */
export const bareAddress = (v: unknown): string => {
    const s = String(Array.isArray(v) ? v[0] ?? '' : v ?? '').trim();
    const m = s.match(/<([^>]+)>/);
    return (m ? m[1] : s).trim().toLowerCase();
};

/** 제목 · 본문에서 MN 번호(MN005, MN-005, MN 005) 하나 찾기 → "MN005" */
export const findRecordNumber = (text: string): string | null => {
    const m = String(text || '').match(/\bMN[\s-]?(\d{3,6})\b/i);
    return m ? `MN${m[1]}` : null;
};

const b64ToBytes = (b64: string): Uint8Array => {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
};
const bytesToB64 = (bytes: ArrayBuffer): string => {
    let bin = '';
    for (const b of new Uint8Array(bytes)) bin += String.fromCharCode(b);
    return btoa(bin);
};
const safeEqual = (a: string, b: string) => {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
};

/** 서명 허용 시간 차(초) — 오래된 요청을 다시 보내는 공격 방지 */
const TOLERANCE_SEC = 5 * 60;

/**
 * Resend 웹훅 서명(Svix 형식) 확인.
 * 서명 = base64(HMAC-SHA256(secret, `${id}.${timestamp}.${body}`)), 헤더 svix-signature 는 "v1,<서명> v1,<서명>…".
 * secret 은 Resend 화면의 "whsec_…" 값 그대로.
 */
export async function verifyWebhookSignature(
    secret: string,
    headers: { id: string | null; timestamp: string | null; signature: string | null },
    body: string,
    nowSec = Math.floor(Date.now() / 1000),
): Promise<boolean> {
    const { id, timestamp, signature } = headers;
    if (!secret || !id || !timestamp || !signature) return false;
    const ts = Number(timestamp);
    if (!Number.isFinite(ts) || Math.abs(nowSec - ts) > TOLERANCE_SEC) return false;
    let keyBytes: Uint8Array;
    try {
        keyBytes = b64ToBytes(secret.startsWith('whsec_') ? secret.slice(6) : secret);
    } catch {
        return false;
    }
    const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${id}.${timestamp}.${body}`));
    const expected = bytesToB64(mac);
    return signature.split(' ').some((part) => {
        const [ver, sig] = part.split(',');
        return ver === 'v1' && !!sig && safeEqual(sig, expected);
    });
}

/** HTML 메일을 읽을 수 있는 글로 (text 본문이 없을 때만 씀) */
export const htmlToText = (html: string): string => String(html || '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|li|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

/** 저장할 본문 길이 상한 (긴 인용문 · 서명 대비) */
export const BODY_MAX = 20000;

export interface LinkTarget { kind: MailLinkKind; id: string }

/**
 * 받은 메일을 어디에 붙일지 — 제목 · 본문의 MN 번호가 먼저, 없으면 보낸 주소로 가장 최근 예약 → 견적 → 문의.
 * 하나도 없으면 null(메일함에 「연결 안 됨」으로 남음).
 */
export async function findLinkFor(db: D1Database, fromAddr: string, subject: string, body: string): Promise<LinkTarget | null> {
    const no = findRecordNumber(subject) || findRecordNumber(body.slice(0, 4000));
    if (no) {
        const r = await db.prepare('SELECT id FROM reservations WHERE reservation_number = ? LIMIT 1').bind(no).first<{ id: string }>().catch(() => null);
        if (r?.id) return { kind: 'reservation', id: r.id };
        const q = await db.prepare('SELECT quote_id AS id FROM quote_tracking WHERE quote_number = ? LIMIT 1').bind(no).first<{ id: string }>().catch(() => null);
        if (q?.id) return { kind: 'quote', id: q.id };
    }
    if (!fromAddr) return null;
    const r = await db.prepare(
        "SELECT id FROM reservations WHERE lower(customer_email) = ? AND COALESCE(status, '') NOT IN ('cancelled', 'canceled', 'refunded') ORDER BY created_at DESC LIMIT 1",
    ).bind(fromAddr).first<{ id: string }>().catch(() => null);
    if (r?.id) return { kind: 'reservation', id: r.id };
    const q = await db.prepare('SELECT id FROM quotes WHERE lower(email) = ? ORDER BY created_at DESC LIMIT 1').bind(fromAddr).first<{ id: string }>().catch(() => null);
    if (q?.id) return { kind: 'quote', id: q.id };
    const i = await db.prepare('SELECT id FROM inquiries WHERE lower(email) = ? ORDER BY created_at DESC LIMIT 1').bind(fromAddr).first<{ id: string }>().catch(() => null);
    if (i?.id) return { kind: 'inquiry', id: i.id };
    return null;
}

/** 관리자가 쓴 글(줄바꿈 그대로)을 고객용 메일 HTML 로 — 꾸밈 없이 */
export const plainToHtml = (text: string): string => {
    const esc = String(text || '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    return `<!DOCTYPE html><html lang="ja"><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:24px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#1a2e2a;font-size:15px;line-height:1.8;">
<div style="max-width:560px;margin:0 auto;white-space:pre-wrap;">${esc}</div>
<div style="max-width:560px;margin:24px auto 0;font-size:12px;color:#6b8f88;">Milkyway Japan | https://mongolryokou.com</div>
</body></html>`;
};

export const newMailId = () => crypto.randomUUID();
