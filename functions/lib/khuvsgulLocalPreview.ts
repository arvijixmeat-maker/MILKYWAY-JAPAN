/**
 * ★ 미리보기 전용 — main 에 병합 금지 ★
 * 운영 DB 에 없는 홉스굴 現地発着ツアー 4개 · 일차 장면 3개를 읽기 결과에만 얹는다(DB 에는 아무것도 쓰지 않음).
 */
import data from './khuvsgulLocalPreview.json';

type Row = Record<string, unknown>;
const products = (data.products as unknown as Row[]).map((p, i) => ({
    ...Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v && typeof v === 'object' ? JSON.stringify(v) : v])),
    detail_images: '[]', gallery_images: '[]', itinerary_images: '[]', detail_slides: '[]', accommodation_options: '[]', vehicle_options: '[]',
    notices: null, created_at: `2026-12-28 00:00:0${9 - i}`, updated_at: '2026-12-28 00:00:00',
})) as Row[];
const withScenes = (r: Row): Row => {
    if (r.key !== 'day_scenes') return r;
    let live: unknown[] = [];
    try { live = JSON.parse(String(r.value)); } catch { /* 빈 목록 */ }
    return { ...r, value: JSON.stringify([...live, ...data.scenes]) };
};
const bySort = (a: Row, b: Row) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0) || String(b.created_at ?? '').localeCompare(String(a.created_at ?? ''));

/* eslint-disable @typescript-eslint/no-explicit-any */
const LIVE = Symbol('live');
export function previewDb(db: any): any {
    const wrap = (sql: string) => {
        const real = db.prepare(sql);
        const table = /^\s*SELECT[\s\S]*?\sFROM\s+(products|settings)\b/i.exec(sql)?.[1].toLowerCase();
        if (!table) return real;
        const tail = sql.slice(sql.search(/\sFROM\s+(products|settings)\b/i));
        const byId = /WHERE\s+id\s*=\s*\?/i.test(tail);
        const inIds = /WHERE\s+id\s+IN/i.test(tail);
        const whole = !/WHERE/i.test(tail) || /WHERE\s+status\s*=\s*'active'/i.test(tail);
        const make = (stmt: any, args: unknown[]): any => {
            const extra = table !== 'products' ? [] : byId || inIds ? products.filter((r) => args.includes(r.id)) : whole ? products : [];
            const fix = (rows: Row[]) => (table === 'settings' ? rows.map(withScenes) : extra.length ? [...rows, ...extra.map((e) => ({ ...e }))].sort(bySort) : rows);
            return new Proxy(stmt, {
                get(t, k) {
                    if (k === LIVE) return true;
                    if (k === 'bind') return (...a: unknown[]) => make(t.bind(...a), a);
                    if (k === 'first') return async (c?: string) => {
                        const row = (byId && extra[0]) || (await t.first());
                        const hit = row && (table === 'settings' ? withScenes(row) : { ...row });
                        return hit ? (c ? hit[c] : hit) : null;
                    };
                    if (k === 'all') return async () => { const r = await t.all(); return { ...r, results: fix(r.results ?? []) }; };
                    const v = t[k];
                    return typeof v === 'function' ? v.bind(t) : v;
                },
            });
        };
        return make(real, []);
    };
    return new Proxy(db, {
        get(t, k) {
            if (k === 'prepare') return wrap;
            // 감싼 문장이 섞인 묶음(읽기만)은 하나씩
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
