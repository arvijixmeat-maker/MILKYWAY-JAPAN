/**
 * ★ 미리보기 전용 — main 에 병합 금지 ★
 * 운영 DB 에 아직 없는 홉스굴 상품 4개 · 카테고리 · 일차 장면을 읽기 결과에만 얹는다(DB 에는 아무것도 쓰지 않음).
 */
import data from './khuvsgulPreview.json';

type Row = Record<string, unknown>;
const pack = (r: Row): Row => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v && typeof v === 'object' ? JSON.stringify(v) : v]));
const products = (data.products as unknown as Row[]).map((p) => pack({ ...p, detail_images: [], gallery_images: [], itinerary_images: [], detail_slides: [], highlights: [], faqs: [], accommodation_options: [], vehicle_options: [], notices: null, created_at: '2026-12-22 00:00:00', updated_at: '2026-12-22 00:00:00' }));
const categories = [pack(data.category as unknown as Row)];
const settings: Row[] = [{ key: 'day_scenes', value: JSON.stringify(data.scenes), updated_at: '2026-12-22 00:00:00' }];

export function previewDb(db: any): any {
    const wrap = (sql: string) => {
        const real = db.prepare(sql);
        const m = /^\s*SELECT[\s\S]*?\sFROM\s+(products|categories|settings)\b([\s\S]*)$/i.exec(sql);
        if (!m) return real;
        const table = m[1].toLowerCase();
        const rows = table === 'products' ? products : table === 'categories' ? categories : settings;
        const id = table === 'settings' ? 'key' : 'id';
        const byId = new RegExp(`WHERE\\s+${id}\\s*=\\s*\\?`, 'i').test(m[2]);
        const inIds = new RegExp(`WHERE\\s+${id}\\s+IN`, 'i').test(m[2]);
        const make = (stmt: any, args: unknown[]) => {
            const extra = byId || inIds ? rows.filter((r) => args.includes(r[id])) : /LIMIT 1\b/i.test(m[2]) || /type = \?/i.test(m[2]) && args[0] !== 'product' ? [] : rows;
            return new Proxy(stmt, {
                get(t, k) {
                    if (k === 'bind') return (...a: unknown[]) => make(t.bind(...a), a);
                    if (k === 'first') return async (c?: string) => { const hit = (byId || inIds) && extra[0]; return hit ? (c ? hit[c] : { ...hit }) : c ? t.first(c) : t.first(); };
                    if (k === 'all') return async () => { const r = await t.all(); return { ...r, results: [...(r.results ?? []).filter((x: Row) => !extra.some((e) => e[id] === x[id])), ...extra.map((e) => ({ ...e }))] }; };
                    const v = t[k];
                    return typeof v === 'function' ? v.bind(t) : v;
                },
            });
        };
        return make(real, []);
    };
    return new Proxy(db, { get(t, k) { if (k === 'prepare') return wrap; const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; } });
}
export function previewContext<T extends { env: any }>(ctx: T): T {
    const env = { ...ctx.env, DB: previewDb(ctx.env.DB) };
    return new Proxy(ctx, { get(t: any, k) { if (k === 'env') return env; const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; } });
}
