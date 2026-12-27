import { Hono } from 'hono';
import { requireAdmin } from '../lib/adminAuth';
import { TodoMarkError, loadTodoMarks, patchTodoMarks } from '../lib/adminTodo';

/**
 * 대시보드 「오늘 할 일」 처리 표시 (관리자 전용) — functions/lib/adminTodo.ts
 * GET  /api/admin-todo            → { marks }
 * POST /api/admin-todo  { marks } → 보낸 것만 바꾸고(null = 지움) 전체를 돌려줌
 */
const app = new Hono<{ Bindings: Env }>();

app.get('/', requireAdmin, async (c) => {
    c.header('Cache-Control', 'no-store');
    try {
        return c.json({ marks: await loadTodoMarks(c.env.DB) });
    } catch (e: any) {
        return c.json({ error: e.message }, 500);
    }
});

app.post('/', requireAdmin, async (c) => {
    let body: any = {};
    try { body = await c.req.json(); } catch { /* 빈 요청 */ }
    try {
        return c.json({ marks: await patchTodoMarks(c.env.DB, body?.marks) });
    } catch (e: any) {
        return c.json({ error: e.message }, e instanceof TodoMarkError ? 400 : 500);
    }
});

export default app;
