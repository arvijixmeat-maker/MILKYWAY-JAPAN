import { Context, Next } from 'hono';
import { getCookie } from 'hono/cookie';
import { initializeLucia } from './auth';

/**
 * Admin authentication middleware for Hono.
 * Verifies the session cookie and checks that the user has 'admin' role.
 * Use this on any API route that should only be accessible by admins.
 */
export const requireAdmin = async (c: Context<{ Bindings: any }>, next: Next) => {
    const lucia = initializeLucia(c.env.DB);
    const sessionId = getCookie(c, lucia.sessionCookieName);

    if (!sessionId) {
        return c.json({ error: 'Unauthorized' }, 401);
    }

    const { session, user } = await lucia.validateSession(sessionId);

    if (!session) {
        return c.json({ error: 'Unauthorized' }, 401);
    }

    if (user.role !== 'admin') {
        return c.json({ error: 'Forbidden' }, 403);
    }

    // Refresh session cookie if needed
    if (session.fresh) {
        const sessionCookie = lucia.createSessionCookie(session.id);
        c.header('Set-Cookie', sessionCookie.serialize(), { append: true });
    }

    await next();
};

/** True when the request carries a valid admin session (no response is sent). */
export const isAdminRequest = async (c: Context<{ Bindings: Env }>): Promise<boolean> => {
    try {
        const lucia = initializeLucia(c.env.DB);
        const sessionId = getCookie(c, lucia.sessionCookieName);
        if (!sessionId) return false;
        const { session, user } = await lucia.validateSession(sessionId);
        return !!session && user?.role === 'admin';
    } catch {
        return false;
    }
};

/** 지금 로그인한 관리자 이름(단가표 · 정산 기록의 「누가」) */
export const adminNameOf = async (c: Context<{ Bindings: any }>): Promise<string> => {
    try {
        const lucia = initializeLucia(c.env.DB);
        const sid = getCookie(c, lucia.sessionCookieName);
        if (!sid) return '';
        const { user } = await lucia.validateSession(sid);
        const u = user as { name?: unknown; email?: unknown } | null;
        return (String(u?.name || '').trim() || String(u?.email || '').trim()).slice(0, 80);
    } catch { return ''; }
};
