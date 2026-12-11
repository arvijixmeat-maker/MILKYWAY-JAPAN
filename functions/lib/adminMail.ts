import { sendEmail } from './mailer';

/**
 * 관리자 알림 메일(새 예약 · 새 견적 · 문의 · 견적 확정 요청 · 가이드 신청 · 매일 요약)을 받는 주소.
 * 운영 값은 wrangler.toml 의 [vars] ADMIN_EMAIL — 비어 있을 때만 이 주소(오너 지정, 2026-12-11).
 */
export const DEFAULT_ADMIN_EMAIL = 'gantumaidar@gmail.com';

export const adminEmailOf = (env: { ADMIN_EMAIL?: string }): string =>
    String(env.ADMIN_EMAIL || '').trim() || DEFAULT_ADMIN_EMAIL;

/**
 * 보내지 못한 관리자 알림 기록 — settings 의 이 칸(JSON 배열, 최근 20건).
 * 「private_」 로 시작하는 설정은 GET /api/settings 가 관리자에게만 돌려준다.
 */
export const MAIL_FAILURES_KEY = 'private_admin_mail_failures';
const MAX_FAILURES = 20;

export interface MailFailure {
    /** ISO 시각 */
    at: string;
    /** 어떤 알림인지 (예: 새 예약 · 문의) */
    kind: string;
    subject: string;
    error: string;
}

export async function recordMailFailure(db: D1Database | undefined, entry: Omit<MailFailure, 'at'>): Promise<void> {
    if (!db) return;
    try {
        const row = await db.prepare('SELECT value FROM settings WHERE key = ?').bind(MAIL_FAILURES_KEY).first<{ value: string }>();
        let list: MailFailure[] = [];
        try { list = row?.value ? JSON.parse(row.value) : []; } catch { list = []; }
        if (!Array.isArray(list)) list = [];
        list.unshift({
            at: new Date().toISOString(),
            kind: entry.kind.slice(0, 40),
            subject: entry.subject.slice(0, 120),
            error: entry.error.slice(0, 300),
        });
        await db.prepare("INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))")
            .bind(MAIL_FAILURES_KEY, JSON.stringify(list.slice(0, MAX_FAILURES))).run();
    } catch (e) {
        console.error('[adminMail] could not record failure', e);
    }
}

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * 관리자에게 알림 메일을 보낸다. 실패하면 기록만 남기고 false (호출한 요청은 그대로 진행).
 * 메일 키가 없을 때도 「보내지 못함」으로 기록한다.
 */
export async function sendAdminEmail(
    env: { ADMIN_EMAIL?: string; RESEND_API_KEY?: string; DB?: D1Database },
    kind: string,
    subject: string,
    html: string,
    options: { replyTo?: string } = {},
): Promise<boolean> {
    if (!env.RESEND_API_KEY) {
        await recordMailFailure(env.DB, { kind, subject, error: 'RESEND_API_KEY 가 설정되어 있지 않음' });
        return false;
    }
    try {
        await sendEmail(env.RESEND_API_KEY, adminEmailOf(env), subject, html, options);
        return true;
    } catch (e) {
        console.error(`[adminMail] ${kind} failed`, e);
        await recordMailFailure(env.DB, { kind, subject, error: errorText(e) });
        return false;
    }
}
