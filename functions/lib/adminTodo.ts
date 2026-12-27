/**
 * 대시보드 「오늘 할 일」의 처리 표시(직접 연락함 · 내일 다시 보기 · 견적 종료).
 * settings `private_admin_todo` 한 줄에 { "q:<견적 ID>" | "i:<문의 ID>" | "r:<예약 ID>": 표시 } 로 둔다 — 마이그레이션 없음, 관리자만 읽음.
 * 견적 「종료」도 여기에만 적는다: quotes.status 를 바꾸면 고객 견적 화면 · 마이페이지 문구와 유효기한(마지막 수정일 + 7일)이 같이 바뀐다.
 */
export const ADMIN_TODO_KEY = 'private_admin_todo';

export type TodoMarkKind = 'contacted' | 'later' | 'done' | 'closed';
export interface TodoMark {
    kind: TodoMarkKind;
    /** 표시할 때의 할 일 — 견적 상태 등이 바뀌어 다른 일이 되면 표시를 무시하고 다시 보여 준다 */
    sig: string;
    /** 이 날(YYYY-MM-DD)부터 다시 보여 준다 — contacted · later 만 */
    until?: string;
    /** 「오늘 처리한 일」에 보일 글 */
    text: string;
    at: string;
}
export type TodoMarks = Record<string, TodoMark>;

const KEY_RE = /^[qir]:[A-Za-z0-9_-]{1,80}$/;
const KINDS = new Set(['contacted', 'later', 'done', 'closed']);
const MAX_PER_CALL = 100;

const parse = (raw: unknown): TodoMarks => {
    try {
        const v = typeof raw === 'string' ? JSON.parse(raw) : null;
        return v && typeof v === 'object' && !Array.isArray(v) ? v as TodoMarks : {};
    } catch { return {}; }
};

export const loadTodoMarks = async (db: D1Database): Promise<TodoMarks> => {
    const row = await db.prepare('SELECT value FROM settings WHERE key = ?').bind(ADMIN_TODO_KEY).first<{ value: string }>();
    return parse(row?.value);
};

export class TodoMarkError extends Error {}

/** 보낸 것만 바꾼다(null = 표시 지움). 한 SQL 문으로 합치므로 PC 와 휴대폰에서 같이 눌러도 서로 덮어쓰지 않는다. */
export const patchTodoMarks = async (db: D1Database, input: unknown): Promise<TodoMarks> => {
    const entries = input && typeof input === 'object' && !Array.isArray(input) ? Object.entries(input as Record<string, any>) : [];
    if (entries.length === 0 || entries.length > MAX_PER_CALL) throw new TodoMarkError('표시할 항목이 없거나 너무 많습니다.');
    const at = new Date().toISOString();
    const patch: Record<string, unknown> = {};
    for (const [key, m] of entries) {
        if (!KEY_RE.test(key)) throw new TodoMarkError('알 수 없는 항목입니다.');
        if (m === null) { patch[key] = null; continue; }
        if (!KINDS.has(m?.kind)) throw new TodoMarkError('알 수 없는 표시입니다.');
        const until = /^\d{4}-\d{2}-\d{2}$/.test(String(m.until || '')) ? m.until : null;
        if ((m.kind === 'contacted' || m.kind === 'later') && !until) throw new TodoMarkError('다시 볼 날짜가 없습니다.');
        if (m.kind === 'closed' && !key.startsWith('q:')) throw new TodoMarkError('견적만 종료할 수 있습니다.');
        // json_patch 는 안쪽 칸까지 합치므로 없는 until 은 null 로 지운다
        patch[key] = { kind: m.kind, sig: String(m.sig || '').slice(0, 120), until, text: String(m.text || '').slice(0, 120), at };
    }
    const json = JSON.stringify(patch);
    await db.prepare(
        `INSERT INTO settings (key, value, updated_at) VALUES (?1, json_patch('{}', ?2), datetime('now'))
         ON CONFLICT(key) DO UPDATE SET
           value = json_patch(CASE WHEN json_valid(settings.value) THEN settings.value ELSE '{}' END, ?2),
           updated_at = datetime('now')`,
    ).bind(ADMIN_TODO_KEY, json).run();
    return loadTodoMarks(db);
};
