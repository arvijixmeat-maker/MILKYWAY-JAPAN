import type { DetailContentBlock } from '../types/product';
import { customScenes, loadCustomScenes, parseScenes, replaceCustomScenes } from '../components/product/designTemplates/scenes/custom';
import plan from './rtPreview.json';

/**
 * 미리보기 전용 — 승마 1〜5일차 · 트레킹 1〜4일차에 새 장면을 이은 모습. 미리보기 주소(*.pages.dev)에서만 바뀐 값을 끼운다.
 * 오너 확인 뒤 이 파일과 rtPreview.json 을 지우고 같은 내용을 운영 DB 에 넣을 것.
 */
type ByIndex<T> = Record<string, Record<string, T>>;
const patch = plan.patch as unknown as ByIndex<Record<string, unknown>>;
const order = plan.order as unknown as ByIndex<number>;
const meals = plan.meals as unknown as ByIndex<Record<string, string>>;

export async function rtPreview<T extends { id: string; itineraryBlocks?: DetailContentBlock[] }>(p: T): Promise<T> {
    if (!patch[p.id] || !window.location.hostname.endsWith('.pages.dev')) return p;
    await loadCustomScenes();
    const have = new Set(customScenes().map((s) => s.id));
    replaceCustomScenes([...customScenes(), ...parseScenes(plan.scenes).filter((s) => !have.has(s.id))]);
    const patched = (p.itineraryBlocks ?? []).map((b, i) => {
        const add = patch[p.id][i];
        if (!add) return b;
        const m = meals[p.id]?.[i];
        return { ...b, content: { ...(b.content as object), ...add, ...(m ? { meals: m } : {}) } } as DetailContentBlock;
    });
    const itineraryBlocks = patched.map((b, i) => patched[order[p.id]?.[i] ?? i]);
    return { ...p, itineraryBlocks };
}
