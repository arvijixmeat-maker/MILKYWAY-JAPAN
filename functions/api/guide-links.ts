import { Hono } from 'hono';
import { blockPreviewWrites } from '../lib/previewGuard';
import { ensureSettlementDraft } from '../lib/settlementDraft';
import { requireAdmin } from '../lib/adminAuth';
import { getSettlement } from '../lib/tourSettlements';
import {
    currentLink, guideLinkEvents, isMissingTable, issueGuideLink, latestLinksByReservation, linkState, revokeGuideLinks,
} from '../lib/guideLinks';

/**
 * 가이드 전용 링크 발급 · 끊기 (관리자 전용) — functions/lib/guideLinks.ts
 * GET    /api/guide-links                → { ready, links: { [예약 ID]: link } }  (배정표 — 살아 있는 최신 링크만)
 * GET    /api/guide-links/:reservationId → { ready, link, events }   (ready=false 면 /api/migrate-db 전)
 * POST   /api/guide-links/:reservationId → 새 링크(예전 링크는 끊김)
 * DELETE /api/guide-links/:reservationId → 지금 링크 끊기
 * 주소는 화면이 `${location.origin}/guide/${token}` 로 만든다(미리보기 · 운영 모두 같은 규칙).
 * 담당 가이드를 배정 · 변경 · 해제하면 예약 저장 API(reservations.ts)가 syncGuideLinkOnAssign 으로 저절로 맞춘다.
 */
const app = new Hono<{ Bindings: Env }>();

app.use('*', blockPreviewWrites('미리보기 화면이라 링크를 바꾸지 않습니다. 실제 사이트에서 해 주세요.'));

const NEEDS_MIGRATION = { error: '가이드 링크 표가 아직 없습니다. /api/migrate-db 를 한 번 열어 주세요.', needsMigration: true };

const view = (link: Record<string, any> | null, reservation: Record<string, any>, extraUntil = '') => {
    if (!link) return null;
    const state = linkState(link as { created_at: string }, reservation, Date.now(), extraUntil);
    return {
        token: String(link.token),
        createdAt: String(link.created_at || ''),
        lastOpenedAt: String(link.last_opened_at || ''),
        createdBy: link.created_by === 'auto' ? 'auto' : link.created_by === 'admin' ? 'admin' : '',
        ...state,
    };
};

const loadReservation = (db: D1Database, id: string) =>
    db.prepare('SELECT id, end_date, status, assigned_guide FROM reservations WHERE id = ?').bind(id).first() as Promise<Record<string, any> | null>;

const guideNameOf = (r: Record<string, any>) => {
    try { return String(JSON.parse(String(r.assigned_guide || 'null'))?.name || ''); } catch { return ''; }
};

/** 링크 기록 + 잔금 기록(가이드가 받음 · 서명 · 사무실이 고침) — 예약 상세 「처리 이력」 한 줄씩 */
const eventsOf = async (db: D1Database, id: string) => {
    const links = (await guideLinkEvents(db, id)) || [];
    const s = await getSettlement(db, id).catch(() => null);
    const cash = (s?.cashLog || []).map((l) => ({ at: l.at, kind: 'cash' as const, by: '' as const, reason: '' as const, guideName: l.role === 'guide' ? l.by : '', cash: l }));
    return { events: [...links, ...cash].sort((a, b) => a.at.localeCompare(b.at)), extraUntil: s?.linkExtraUntil || '' };
};

app.get('/', requireAdmin, async (c) => {
    const map = await latestLinksByReservation(c.env.DB);
    if (!map) return c.json({ ready: false, links: {} });
    const links: Record<string, any> = {};
    for (const [id, row] of map) links[id] = view(row, row);
    return c.json({ ready: true, links });
});

app.get('/:id', requireAdmin, async (c) => {
    const id = c.req.param('id');
    const reservation = await loadReservation(c.env.DB, id);
    if (!reservation) return c.json({ error: '예약을 찾을 수 없습니다.' }, 404);
    const link = await currentLink(c.env.DB, id);
    if (link === undefined) return c.json({ ready: false, link: null, events: [] });
    const { events, extraUntil } = await eventsOf(c.env.DB, id);
    return c.json({ ready: true, link: view(link, reservation, extraUntil), events });
});

app.post('/:id', requireAdmin, async (c) => {
    const id = c.req.param('id');
    const db = c.env.DB;
    const reservation = await loadReservation(db, id);
    if (!reservation) return c.json({ error: '예약을 찾을 수 없습니다.' }, 404);
    let link;
    try {
        link = await issueGuideLink(db, id, { by: 'admin', oldReason: 'reissued', guideName: guideNameOf(reservation) });
    } catch (e) {
        if (isMissingTable(e)) return c.json(NEEDS_MIGRATION, 503);
        throw e;
    }
    await ensureSettlementDraft(db, id).catch(() => ''); // 단가표로 경비 정산서 초안 준비(이미 있으면 그대로)
    const { events, extraUntil } = await eventsOf(db, id);
    return c.json({ ready: true, link: view(link, reservation, extraUntil), events });
});

app.delete('/:id', requireAdmin, async (c) => {
    const id = c.req.param('id');
    try {
        await revokeGuideLinks(c.env.DB, id, 'manual');
    } catch (e) {
        if (isMissingTable(e)) return c.json(NEEDS_MIGRATION, 503);
        throw e;
    }
    const { events } = await eventsOf(c.env.DB, id);
    return c.json({ ready: true, link: null, events });
});

export default app;
