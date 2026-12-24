/**
 * フブスグル湖 상품 9개 · 카테고리 · 일차 장면 — 코드로 한 번 자동 등록(2026-12-22, 강토 공개 승인).
 *
 * - `settings` 에 표시(MARK)를 남긴다 → 관리자가 고치거나 지워도 다시 덮어쓰거나 되살리지 않는다. 같은 ID 의 행이 이미 있으면 그대로 둔다.
 * - 새 행만 넣고(INSERT OR IGNORE) 기존 상품 · 카테고리는 건드리지 않는다.
 * - 「일차 장면 관리」(settings day_scenes)에 이미 장면이 있으면 아무것도 넣지 않는다 — 장면 없이 상품만 들어가면 일정이 비기 때문.
 * - 등록 뒤 수정은 관리자 화면에서(여기를 고쳐도 이미 등록된 운영 상품은 바뀌지 않음).
 */
import data from './khuvsgulSeed.json';
import { isRemovedTour } from '../../src/lib/tourPath';

type Row = Record<string, unknown>;
const MARK = 'seeded_products:khuvsgul-v1';
const cell = (v: unknown) => (v === undefined ? null : v && typeof v === 'object' ? JSON.stringify(v) : v);

let done = false; // 이 워커에서 이미 확인함

/** 넣은 상품 수를 돌려준다. 실패해도 읽기 응답은 막지 않는다. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function seedKhuvsgulOnce(db: any): Promise<number> {
    if (done) return 0;
    try {
        const rows = await db.prepare('SELECT key FROM settings WHERE key IN (?, ?)').bind(MARK, 'day_scenes').all();
        if ((rows?.results || []).length > 0) {
            done = true;
            return 0;
        }
        const insert = (table: string, row: Row) => {
            const keys = Object.keys(row);
            return db.prepare(`INSERT OR IGNORE INTO ${table} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`).bind(...keys.map((k) => cell(row[k])));
        };
        const products = (data.products as unknown as Row[]).filter((p) => !isRemovedTour(p.id));
        await db.batch([
            insert('settings', { key: 'day_scenes', value: data.scenes }),
            insert('categories', data.category as unknown as Row),
            ...products.map((p) => insert('products', p)),
            db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES (?, datetime('now'))").bind(MARK),
        ]);
        done = true;
        return products.length;
    } catch (e) {
        console.warn('khuvsgul products not seeded, will retry on a later read:', e);
        return 0;
    }
}
