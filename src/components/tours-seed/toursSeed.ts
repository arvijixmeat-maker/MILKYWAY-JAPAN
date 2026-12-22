import { DAY_ONE_NOTE, isDayOneTour } from '../../lib/dayOneTour';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Category } from '../../types/category';
import { useHomeData } from '../../hooks/useHomeData';
import { categoryImage, inCategory, isPublished, useHomeReviews, type HomeProduct, type ReviewStat } from '../home-desktop/homeDesktopData';
import { firstImage } from '../home-seed/seedHome';

/*
 * Data side of the tour list (Claude Design 「홈·공통」 Tours / ToursMobile), shared by the PC and
 * phone layouts. Area (?category=), plan (?type=) and the header search word (?q=) live in the URL.
 */

export type Sort = 'rec' | 'low' | 'high' | 'rating' | 'reviews';
export type Plan = 'all' | 'value' | 'full';

export const PLAN_OPTS: [Plan, string][] = [['all', 'すべて'], ['value', 'コスパ重視'], ['full', 'フルパッケージ']];

/** Value, label, and the shorter label of the phone's narrow sort box. */
export const SORT_OPTS: [Sort, string, string][] = [
    ['rec', 'おすすめ順', 'おすすめ'],
    ['low', '料金の安い順', '安い順'],
    ['high', '料金の高い順', '高い順'],
    ['rating', '評価の高い順', '評価順'],
    ['reviews', '口コミの多い順', '口コミ順'],
];

/** Stays of each 여행 타입 (the same wording the trip-type cards used). */
const STAY = { full: '4つ星ホテル + デラックスゲル泊', value: '3つ星ホテル + スタンダードゲル泊' } as const;
/** 1일차 아침 숙소에서 출발하는 상품은 숙소 등급 대신 마중 안내 */
export const stayOf = (p: HomeProduct) => (isDayOneTour(p.tags) ? DAY_ONE_NOTE : p.packageType ? STAY[p.packageType] : '');

const planOf = (v: string | null): Plan => (v === 'full' || v === 'value' ? v : 'all');

export const regionOf = (p: HomeProduct, categories: Category[]) => categories.find((c) => inCategory(p, c))?.name || '';

/** 「中央モンゴル · 3泊4日」 */
export const metaLine = (p: HomeProduct, categories: Category[]) => [regionOf(p, categories), p.duration].filter(Boolean).join(' · ');

/** Header search word match; \s also covers the full-width space Japanese keyboards insert. */
function matchQuery(p: HomeProduct, query: string) {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return true;
    const hay = `${p.name} ${p.tags.join(' ')} ${p.category} ${p.duration}`.toLowerCase();
    return words.every((w) => hay.includes(w));
}

const rank = (p: HomeProduct) => Number(p.isPopular) * 2 + Number(p.isFeatured);

function sortTours(list: HomeProduct[], sort: Sort, stats: Record<string, ReviewStat>) {
    const sorters: Record<Sort, (a: HomeProduct, b: HomeProduct) => number> = {
        rec: (a, b) => rank(b) - rank(a),
        // 금액을 아직 정하지 않은 상품(0)은 낮은 가격순에서도 맨 뒤로
        low: (a, b) => (a.price || Infinity) - (b.price || Infinity) || 0,
        high: (a, b) => b.price - a.price,
        rating: (a, b) => (stats[b.id]?.avg ?? 0) - (stats[a.id]?.avg ?? 0) || (stats[b.id]?.count ?? 0) - (stats[a.id]?.count ?? 0),
        reviews: (a, b) => (stats[b.id]?.count ?? 0) - (stats[a.id]?.count ?? 0),
    };
    return [...list].sort(sorters[sort]);
}

export interface Region {
    id: string;
    label: string;
    img: string;
}

/** Shared state and derived lists of the tour list page. */
export function useTourList() {
    const [params, setParams] = useSearchParams();
    const { data, isLoading } = useHomeData();
    const { stats } = useHomeReviews();
    const { categories } = data;
    const products = useMemo(() => data.products.filter(isPublished), [data.products]);
    const [sort, setSort] = useState<Sort>('rec');

    const query = (params.get('q') || '').trim();
    const area = categories.find((c) => c.id === params.get('category'));
    const plan = planOf(params.get('type'));

    const setParam = (key: string, value: string) => {
        const next = new URLSearchParams(params);
        if (value) next.set(key, value);
        else next.delete(key);
        setParams(next, { replace: true });
    };

    const matching = useMemo(
        () => products.filter((p) => (!area || inCategory(p, area)) && (plan === 'all' || p.packageType === plan) && matchQuery(p, query)),
        [products, area, plan, query],
    );
    const items = useMemo(() => sortTours(matching, sort, stats), [matching, sort, stats]);

    // 「人気ツアー BEST」: tours marked 인기 / 추천 in 상품 관리 (hidden until any are marked).
    const best = useMemo(() => [...matching].filter((p) => rank(p) > 0).sort((a, b) => rank(b) - rank(a)).slice(0, 4), [matching]);

    // Offered when an area has nothing yet.
    const suggest = useMemo(() => sortTours(products, 'rec', stats).slice(0, 3), [products, stats]);

    const regions: Region[] = [
        { id: 'all', label: 'すべて', img: firstImage(products.find((p) => firstImage(p))) },
        ...categories.map((c) => ({ id: c.id, label: c.name, img: categoryImage(c) || firstImage(products.find((p) => inCategory(p, c) && firstImage(p))) })),
    ];

    return {
        isLoading,
        categories,
        regions,
        area,
        areaId: area?.id ?? 'all',
        plan,
        query,
        sort,
        setSort,
        items,
        best,
        suggest,
        setArea: (id: string) => setParam('category', id === 'all' ? '' : id),
        setPlan: (p: Plan) => setParam('type', p === 'all' ? '' : p),
        clearQuery: () => setParam('q', ''),
        showAll: () => setParams({}, { replace: true }),
        listTitle: area ? area.name : 'モンゴル旅行すべて',
        bestTitle: area ? `${area.name} 人気ツアー BEST` : 'モンゴル人気ツアー BEST',
        emptyTitle: query ? `「${query}」に合うツアーが見つかりませんでした` : `${area ? area.name : 'この条件'}のツアーは現在準備中です`,
    };
}

export type TourList = ReturnType<typeof useTourList>;
