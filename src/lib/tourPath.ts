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
    'prod-1775701491017': 'gobi-desert-7days',
    'prod-1780986540559': 'gobi-desert-ulaanbaatar-7days',
    'prod-1779090515350': 'gobi-desert-8days',
    'prod-1783405016600': 'nature-trekking-4days',
    'prod-khuvsgul-nature-full': 'khuvsgul-lake-nature-6days',
    'prod-khuvsgul-nature-value': 'khuvsgul-lake-nature-value-6days',
    'prod-khuvsgul-terelj-full': 'khuvsgul-lake-terelj-7days',
    'prod-khuvsgul-terelj-value': 'khuvsgul-lake-terelj-value-7days',
    'prod-khuvsgul-winter': 'khuvsgul-lake-winter-6days',
};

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
