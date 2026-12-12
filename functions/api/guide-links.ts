import { Hono } from 'hono';
import { requireAdmin } from '../lib/adminAuth';
import { currentLink, isMissingTable, linkState, newGuideToken } from '../lib/guideLinks';

/**
 * 가이드 전용 링크 발급 · 끊기 (관리자 전용) — functions/lib/guideLinks.ts
 * GET    /api/guide-links/:reservationId → { ready, link }   (ready=false 면 /api/migrate-db 전)
 * POST   /api/guide-links/:reservationId → 새 링크(예전 링크는 끊김)
 * DELETE /api/guide-links/:reservationId → 지금 링크 끊기
 * 주소는 화면이 `${location.origin}/guide/${token}` 로 만든다(미리보기 · 운영 모두 같은 규칙).
 */
const app = new Hono<{ Bindings: Env }>();

const NEEDS_MIGRATION = { error: '가이드 링크 표가 아직 없습니다. /api/migrate-db 를 한 번 열어 주세요.', needsMigration: true };

const view = (link: Record<string, any> | null, reservation: Record<string, any>) => {
    if (!link) return null;
    const state = linkState(link as { created_at: string }, reservation);
    return {
        token: String(link.token),
        createdAt: String(link.created_at || ''),
        lastOpenedAt: String(link.last_opened_at || ''),
        ...state,
    };
};

const loadReservation = (db: D1Database, id: string) =>
    db.prepare('SELECT id, end_date, status FROM reservations WHERE id = ?').bind(id).first() as Promise<Record<string, any> | null>;

app.get('/:id', requireAdmin, async (c) => {
    const id = c.req.param('id');
    const reservation = await loadReservation(c.env.DB, id);
    if (!reservation) return c.json({ error: '예약을 찾을 수 없습니다.' }, 404);
    const link = await currentLink(c.env.DB, id);
    if (link === undefined) return c.json({ ready: false, link: null });
    return c.json({ ready: true, link: view(link, reservation) });
});

app.post('/:id', requireAdmin, async (c) => {
    const id = c.req.param('id');
    const db = c.env.DB;
    const reservation = await loadReservation(db, id);
    if (!reservation) return c.json({ error: '예약을 찾을 수 없습니다.' }, 404);
    const token = newGuideToken();
    const now = new Date().toISOString();
    try {
        await db.batch([
            db.prepare('UPDATE guide_links SET revoked_at = ? WHERE reservation_id = ? AND revoked_at IS NULL').bind(now, id),
            db.prepare('INSERT INTO guide_links (token, reservation_id, created_at) VALUES (?, ?, ?)').bind(token, id, now),
        ]);
    } catch (e) {
        if (isMissingTable(e)) return c.json(NEEDS_MIGRATION, 503);
        throw e;
    }
    return c.json({ ready: true, link: view({ token, created_at: now, last_opened_at: null }, reservation) });
});

app.delete('/:id', requireAdmin, async (c) => {
    const id = c.req.param('id');
    try {
        await c.env.DB.prepare('UPDATE guide_links SET revoked_at = ? WHERE reservation_id = ? AND revoked_at IS NULL')
            .bind(new Date().toISOString(), id).run();
    } catch (e) {
        if (isMissingTable(e)) return c.json(NEEDS_MIGRATION, 503);
        throw e;
    }
    return c.json({ ready: true, link: null });
});

export default app;
