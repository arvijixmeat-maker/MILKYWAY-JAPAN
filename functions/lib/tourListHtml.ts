import type { D1Database } from '@cloudflare/workers-types';
import { buildHomeData, type ServerHomeData } from '../../src/lib/homeData';
import { isLiveMagazine, magazineDateMs, publicMagazineRow } from '../../src/lib/magazineSchedule';
import { isRemovedTour } from '../../src/lib/tourPath';
import { previewLodging } from './lodgingPreview';
import { previewType } from './typePreview';
import { productImageSet, siteImageSet } from '../../src/utils/productImage';

/*
 * 투어 목록(/products) 첫 HTML 의 #root 뒤에 넣을 것(functions/[[path]].ts).
 * 요청 때마다 DB 에서 읽으므로 관리자에서 고친 금액 · 상품이 그대로 나간다. 화면은 hooks/useHomeData 가 받아 쓴다.
 */

type Row = Record<string, unknown>;

const parse = (v: unknown): unknown => {
    if (typeof v !== 'string') return v ?? [];
    try { return JSON.parse(v); } catch { return []; }
};

const attr = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

// 일정표에서는 카드의 숙소(src/lib/tourFacts.ts)에 쓰는 칸만 꺼낸다 — 통째로 읽으면 200KB 가 넘어 HTML 이 늦어진다.
const PRODUCTS = `SELECT id, name, category, price, original_price, pricing_options, is_popular, popular, is_featured, featured, status, package_type, main_images, duration, tags,
    CASE WHEN json_valid(itinerary_blocks) THEN (
        SELECT json_group_array(json_object('type', 'dayInfo', 'content', json_object(
            'title', json_extract(b.value, '$.content.title'), -- 미리보기 전용(lodgingPreview)
            'accommodation', json_extract(b.value, '$.content.accommodation'),
            'accommodationSubtitle', json_extract(b.value, '$.content.accommodationSubtitle'))))
        FROM json_each(products.itinerary_blocks) b WHERE json_extract(b.value, '$.type') = 'dayInfo'
    ) END AS itinerary_blocks
    FROM products ORDER BY sort_order ASC, created_at DESC`;
const MAGAZINES = 'SELECT id, title, subtitle, category, thumbnail, is_published, publish_at, created_at FROM magazines ORDER BY created_at DESC';
const CATEGORIES = 'SELECT * FROM categories ORDER BY sort_order ASC';

export async function tourListHtml(db: D1Database, params: URLSearchParams): Promise<string> {
    const at = Date.now();
    // 정렬은 GET /api/products · /api/magazines · /api/categories 와 같게. 한 번에 묶어 왕복을 줄인다.
    const [products, magazines, categories] = await db.batch<Row>([db.prepare(PRODUCTS), db.prepare(MAGAZINES), db.prepare(CATEGORIES)]);
    const data = buildHomeData(
        (products.results || []).filter((p) => !isRemovedTour(p.id)).map(previewLodging).map((p) => ({
            ...p,
            tags: parse(p.tags),
            isFeatured: p.is_featured === 1 || p.featured === 1,
            isPopular: p.is_popular === 1 || p.popular === 1,
            packageType: previewType(String(p.id), p.package_type),
        })),
        (magazines.results || []).filter((m) => isLiveMagazine(m, at)).sort((a, b) => magazineDateMs(b) - magazineDateMs(a)).map(publicMagazineRow),
        categories.results || [],
    );
    if (!data.products.length) return '';

    const payload: ServerHomeData = { at, data };
    const list = `<script>window.__TOUR_LIST__=${JSON.stringify(payload).replace(/</g, '\\u003c')}</script>`;

    // 지역 · 여행 타입 · 검색어가 붙은 주소는 맨 앞 상품이 달라질 수 있어 사진을 미리 받지 않는다.
    if (['category', 'type', 'q'].some((k) => params.get(k))) return list;

    // 화면(toursSeed 의 おすすめ順 · 人気ツアー)과 같은 규칙으로 첫 화면에 보이는 상품들
    const rank = (p: (typeof data.products)[number]) => Number(p.isPopular) * 2 + Number(p.isFeatured);
    const shown = data.products.filter((p) => !p.status || p.status === 'active').sort((a, b) => rank(b) - rank(a));
    const best = shown.length > 0 && rank(shown[0]) > 0; // 人気ツアー BEST 가 목록보다 위에 나온다(사진 폭이 다름)
    const preload = (p: (typeof shown)[number], i: number, pcView: boolean): string => {
        const img = p.mainImages.find((src) => src !== '/og-image.jpg' && (src.startsWith('http') || src.startsWith('/'))) ?? '';
        const site = best ? undefined : siteImageSet(img);
        const set = site ?? productImageSet(img);
        if (!set) return '';
        // 화면의 MPhoto 와 같은 srcset · sizes 라야 같은 파일을 두 번 받지 않는다(useIsDesktop 기준 1024px).
        const sizes = pcView
            ? (best ? '240px' : site ? '(max-width: 1120px) 38vw, 383px' : '(max-width: 1120px) 33vw, 340px')
            : (best ? '128px' : site ? '182px' : '124px');
        return `<link rel="preload" as="image"${i === 0 ? ' fetchpriority="high"' : ''} imagesrcset="${attr(set)}" imagesizes="${sizes}" media="${pcView ? '(min-width: 1024px)' : '(max-width: 1023px)'}">`;
    };
    return shown.slice(0, 3).map((p, i) => preload(p, i, false)).join('')
        + shown.slice(0, 4).map((p, i) => preload(p, i, true)).join('') + list;
}
