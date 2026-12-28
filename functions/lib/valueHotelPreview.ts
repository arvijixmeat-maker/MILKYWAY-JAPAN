/**
 * ★ 미리보기 전용 — main 에 병합 금지 ★
 * 홉스굴 실속형 2개의 호텔 등급(첫날 4 → 3성급, 에르데네트 3 → 2성급) 수정안을 읽기 결과에만 얹는다(DB 에는 아무것도 쓰지 않음).
 */
type Row = Record<string, unknown>;
const IDS = ['prod-1797916000002', 'prod-1797916000004'];
const SWAPS: [string, string][] = [
    ['初日は4つ星ホテル、以降は3つ星ホテルと一般ゲルで', '2〜3つ星ホテルと一般ゲルで'],
    ['"accommodation":"4つ星ホテル"', '"accommodation":"3つ星ホテル"'],
    ['"accommodationSubtitle":"Grand Hill Mongolia"', '"accommodationSubtitle":"ウランバートル市内の3つ星ホテル"'],
    ['ウランバートル市内の4つ星ホテルで、', 'ウランバートル市内のホテルで、'],
    ['"accommodationImages":["/api/images/designs/central/08e5f2c2-b0e1b691.webp"]', '"accommodationImages":[]'],
    ['"accommodation":"3つ星ホテル","accommodationSubtitle":"エルデネト 3つ星ホテル"', '"accommodation":"2つ星ホテル","accommodationSubtitle":"エルデネト 2つ星ホテル"'],
    ['4つ星ホテルにチェックイン', '3つ星ホテルにチェックイン'],
];
const fix = (r: Row): Row => (!r || !IDS.includes(String(r.id)) ? r
    : Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'string' ? SWAPS.reduce((s, [a, b]) => s.split(a).join(b), v) : v])));

/* eslint-disable @typescript-eslint/no-explicit-any */
const LIVE = Symbol('live');
function previewDb(db: any): any {
    const make = (stmt: any): any => new Proxy(stmt, {
        get(t, k) {
            if (k === LIVE) return true;
            if (k === 'bind') return (...a: unknown[]) => make(t.bind(...a));
            if (k === 'first') return async (c?: string) => { const row = await t.first(); return row ? (c ? fix(row)[c] : fix(row)) : null; };
            if (k === 'all') return async () => { const r = await t.all(); return { ...r, results: (r.results ?? []).map(fix) }; };
            const v = t[k];
            return typeof v === 'function' ? v.bind(t) : v;
        },
    });
    return new Proxy(db, {
        get(t, k) {
            if (k === 'prepare') return (sql: string) => (/^\s*SELECT[\s\S]*?\sFROM\s+products\b/i.test(sql) ? make(t.prepare(sql)) : t.prepare(sql));
            if (k === 'batch') return (list: any[]) => (list.some((s) => s[LIVE]) ? Promise.all(list.map((s) => s.all())) : t.batch(list));
            const v = t[k];
            return typeof v === 'function' ? v.bind(t) : v;
        },
    });
}
export function previewContext<T extends { env: any }>(ctx: T): T {
    const env = { ...ctx.env, DB: previewDb(ctx.env.DB) };
    return new Proxy(ctx, { get(t: any, k) { if (k === 'env') return env; const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; } });
}
