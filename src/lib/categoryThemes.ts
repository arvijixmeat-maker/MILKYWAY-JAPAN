/**
 * 카테고리 페이지(/category/:slug)를 흰색 테마 페이지(/theme/:slug)가 대신하는 4개 (강토, 2026-12-22).
 * 여기 있는 카테고리는 사이트 안의 링크가 바로 테마 페이지로 가고, 예전 주소는 301 로 이어진다(functions/[[path]].ts).
 * 여기 없는 카테고리(トレッキング 등)는 /category/:slug 그대로다.
 */
export const CATEGORY_THEMES: Record<string, string> = {
    'central-mongolia': 'central-mongolia',
    'horse-riding-tour': 'horse-riding',
    'gobi-desert': 'gobi',
    khuvsgul: 'khuvsgul',
};

const themeOf = (categoryId: string): string | undefined => (Object.prototype.hasOwnProperty.call(CATEGORY_THEMES, categoryId) ? CATEGORY_THEMES[categoryId] : undefined);

/** 카테고리를 여는 주소 */
export const categoryPath = (categoryId: string): string => {
    const theme = themeOf(categoryId);
    return theme ? `/theme/${theme}` : `/category/${categoryId}`;
};

/** 옮긴 카테고리 주소면 새 주소, 아니면 null */
export const movedCategoryPath = (path: string): string | null => {
    const theme = themeOf(/^\/category\/([^/]+)$/.exec(path)?.[1] ?? '');
    return theme ? `/theme/${theme}` : null;
};

/** 테마 페이지가 맡은 카테고리 */
export const categoryOfTheme = (themeSlug: string): string | undefined => Object.keys(CATEGORY_THEMES).find((id) => CATEGORY_THEMES[id] === themeSlug);

const norm = (t: unknown) => (typeof t === 'string' ? t.toLowerCase().replace(/\s+/g, '') : '');
const tagsOf = (v: unknown): unknown[] => {
    if (Array.isArray(v)) return v;
    try {
        const parsed: unknown = typeof v === 'string' ? JSON.parse(v) : null;
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
};

interface Listed { id: string; status?: unknown; category?: unknown; tags?: unknown }

/**
 * 테마 페이지에 올릴 상품. 손으로 정한 순서(picked)를 지키되 카테고리에 있는 상품만 남기고,
 * 카테고리에 새로 올린 상품은 그 뒤에 상품 관리 순서대로 붙인다. 맞추는 규칙은 카테고리 페이지와 같다.
 * 카테고리를 못 읽었거나 상품이 하나도 안 맞으면 picked 그대로.
 */
export function themeProducts<T extends Listed>(picked: string[], products: T[], categoryId?: string, categoryName?: string): T[] {
    const active = products.filter((p) => !p.status || p.status === 'active');
    const byId = new Map(active.map((p) => [p.id, p]));
    const chosen = picked.map((id) => byId.get(id)).filter((p): p is T => !!p);
    if (!categoryId || !categoryName) return chosen;
    const targets = [norm(categoryId), norm(categoryName)].filter(Boolean);
    const inCategory = active.filter((p) => [p.category, ...tagsOf(p.tags)].map(norm).some((v) => targets.some((t) => v.includes(t))));
    if (!inCategory.length) return chosen;
    return [...chosen.filter((p) => inCategory.includes(p)), ...inCategory.filter((p) => !picked.includes(p.id))];
}
