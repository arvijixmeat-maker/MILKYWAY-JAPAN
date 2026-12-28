/**
 * 상품 주소를 읽기 쉬운 영문 주소(/tours/<slug>)로 — 2026-12-17 SEO.
 * DB 는 건드리지 않고 코드에 id ↔ slug 표를 둔다. 표에 없는 상품(새로 만든 상품)은 예전처럼 /products/<id>.
 * 서버(functions)는 /products/<id> 를 /tours/<slug> 로 301, /tours/<slug> 는 같은 상품 화면.
 */
export const TOUR_SLUGS: Record<string, string> = {
    'prod-1771904050522': 'central-mongolia-milky-way-4days',
    'prod-1773292439567': 'central-mongolia-milky-way-5days',
    'prod-1772687629599': 'gobi-milky-way-hot-spring-5days',
    'prod-1774837755080': 'gobi-milky-way-hot-spring-6days',
    'prod-1775007433482': 'horse-riding-5days',
    'prod-1780986540559': 'gobi-desert-ulaanbaatar-7days',
    'prod-1779090515350': 'gobi-desert-8days',
    // 고비사막 現地発着ツアー(2026-12-28)
    'prod-1798430000001': 'gobi-cliffs-terelj-4days',
    'prod-1798430000002': 'gobi-valley-cliffs-5days',
    'prod-1798430000003': 'gobi-grand-tour-6days',
    'prod-1798430000004': 'gobi-grand-tour-terelj-7days',
    'prod-1798430000005': 'gobi-dunes-2nights-8days',
    'prod-1783405016600': 'nature-trekking-4days',
    'prod-1797916000001': 'khuvsgul-lake-7days',
    'prod-1797916000002': 'khuvsgul-lake-value-7days',
    'prod-1797916000003': 'khuvsgul-terelj-8days',
    'prod-1797916000004': 'khuvsgul-terelj-value-8days',
    // 홉스굴 現地発着ツアー(2026-12-28)
    'prod-1798440000001': 'khuvsgul-grand-tour-6days',
    'prod-1798440000002': 'khuvsgul-lake-3nights-6days',
    'prod-1798440000003': 'khuvsgul-grand-tour-terelj-7days',
    'prod-1798440000004': 'khuvsgul-lake-3nights-terelj-7days',
};

/** 그만둔 상품(강토, 2026-12-24) — 예전 주소는 같은 지역의 테마 화면이나 가장 비슷한 상품으로 보낸다 */
const REMOVED_TOURS: Array<{ id: string; slug: string; to: string }> = [
    { id: 'prod-1775701491017', slug: 'gobi-desert-7days', to: '/tours/gobi-desert-ulaanbaatar-7days' },
    { id: 'prod-1797916000005', slug: 'khuvsgul-mini-gobi-6days', to: '/theme/khuvsgul' },
    { id: 'prod-1797916000006', slug: 'khuvsgul-hot-spring-volcano-7days', to: '/theme/khuvsgul' },
    { id: 'prod-1797916000007', slug: 'khuvsgul-hot-spring-volcano-8days', to: '/theme/khuvsgul' },
    { id: 'prod-1797916000008', slug: 'khuvsgul-wild-trekking-7days', to: '/theme/khuvsgul' },
    { id: 'prod-1797916000009', slug: 'khuvsgul-wild-trekking-8days', to: '/theme/khuvsgul' },
];

export const isRemovedTour = (id: unknown): boolean => REMOVED_TOURS.some((t) => t.id === id);

/** 그만둔 상품의 id 나 slug → 옮겨 갈 주소 (아니면 null) */
export const removedTourTo = (key: string | undefined): string | null => REMOVED_TOURS.find((t) => t.id === key || t.slug === key)?.to ?? null;

const ID_BY_SLUG: Record<string, string> = Object.fromEntries(Object.entries(TOUR_SLUGS).map(([id, slug]) => [slug, id]));

/** 고객 화면 상품 주소 */
export function productPath(id: string | number): string {
    const key = String(id);
    const slug = TOUR_SLUGS[key];
    return slug ? `/tours/${slug}` : `/products/${encodeURIComponent(key)}`;
}

/** /tours/<slug> 의 slug → 상품 id (없으면 null) */
export function productIdFromSlug(slug: string): string | null {
    return ID_BY_SLUG[slug] ?? null;
}
