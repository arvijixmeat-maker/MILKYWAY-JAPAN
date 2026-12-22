import { tourFare, type TourFare } from '../../lib/tourFare';
import { useEffect, useMemo, useState, type AriaRole } from 'react';
import { useHomeData } from '../../hooks/useHomeData';
import { useWishlist } from '../../hooks/useWishlist';
import type { Category } from '../../types/category';
import type { TourPricingOption, TourProduct } from '../../types/product';
import { isUsableImage } from '../desktop-primitives/mwTokens';
import { groupDeposit } from '../../constants/company';
import { firstImage } from '../home-seed/seedHome';
import {
    detailFlags, detailTabs, scrollToSection, summariseReviews, tourFacts, tourGallery, useRecentlyViewedTours, useRelatedTours, useSectionTabs, useTourFaqItems,
    type DetailSectionId, type TourPricing,
} from '../product/detail/productDetailData';
import type { RawReview } from '../reviews-desktop/reviewsData';
import { loadTripSources } from '../trip-doc/tripDocSources';
import type { HomeProduct } from '../home-desktop/homeDesktopData';
import { resolveNotices, type StayKey } from './tourDetailContent';
import { useCommonNotices } from './commonContent';

/** A small card of the 似ているツアー / 最近見たツアー rows. */
export interface RowTour {
    id: string;
    name: string;
    img?: string;
    fare?: TourFare;
    packageType?: 'full' | 'value' | null;
    sub?: string;
    /** Present for full product rows: enables the heart. */
    product?: HomeProduct;
}

/* Data side of the tour detail (Claude Design 「홈·공통」 TourDetail / TourDetailMobile), shared by PC and mobile. */

/** Pulse on the 「人数別の料金」 chip until it has been opened once. */
export const DETAIL_CSS = `
.td-hint{animation:td-pulse 1.8s ease-out infinite}
@keyframes td-pulse{0%{box-shadow:0 0 0 0 rgba(54,209,167,.55)}70%{box-shadow:0 0 0 7px rgba(54,209,167,0)}100%{box-shadow:0 0 0 0 rgba(54,209,167,0)}}
@media (prefers-reduced-motion: reduce){.td-hint{animation:none}}
`;

/** Where a section heading lands under the sticky bars. */
export const PC_TOC_H = 53;

export type ReviewSort = 'new' | 'rate' | 'photo';
export const REVIEW_SORTS: [ReviewSort, string][] = [['new', '新着順'], ['rate', '評価順'], ['photo', '写真付き口コミ']];

/** 「フルパッケージ」 / 「コスパ重視」; tours without a package type show none. */
export const planLabel = (p: Pick<TourProduct, 'packageType'>) => (p.packageType === 'full' ? 'フルパッケージ' : p.packageType === 'value' ? 'コスパ重視' : '');

/** Name of the tour's category (the tour stores either its id or its name). */
export const regionName = (p: Pick<TourProduct, 'category'>, categories: Category[]) =>
    categories.find((c) => p.category === c.id || p.category === c.name)?.name || p.category || '';

/**
 * One headcount tier: the per-person price, and for the whole group the deposit (PayPal) and the rest paid on site.
 * The deposit is one fixed amount per booking whatever the headcount (`groupDeposit`); the tier's old
 * per-person deposit / on-site fields are no longer used.
 */
export interface PriceRow {
    people: number;
    per: number;
    /** Deposit for the whole group. */
    dep: number;
    /** On-site balance for the whole group. */
    bal: number;
}

export function priceRow(o: TourPricingOption): PriceRow {
    const per = Number(o.pricePerPerson) || 0;
    const total = per * (Number(o.people) || 0);
    const dep = groupDeposit(total);
    return { people: o.people, per, dep, bal: Math.max(0, total - dep) };
}

/** What the chosen headcount pays: per person, in total, now (deposit) and on site. */
export interface PayPlan {
    people: number;
    per: number;
    total: number;
    /** Deposit for the group (one per booking); 0 when the tour has no tiers (the split is then not shown). */
    depTotal: number;
    balTotal: number;
}

export function payPlan(pricing: TourPricing): PayPlan {
    const people = pricing.people;
    const total = pricing.unit * people;
    const depTotal = pricing.tier ? groupDeposit(total) : 0;
    return {
        people,
        per: pricing.unit,
        total,
        depTotal,
        balTotal: depTotal > 0 ? Math.max(0, total - depTotal) : 0,
    };
}

export interface SeedFact {
    d: string;
    text: string;
}

/** 「3泊4日 · 日本語ガイド同行 · 最少催行人数 2名から · 食事 + 宿泊」 — only facts this tour really has. */
export function seedFacts(product: TourProduct, minPeople: number | undefined): SeedFact[] {
    return tourFacts(product, minPeople, false).map((f) => {
        if (f.label === '最少催行') return { d: f.d, text: `最少催行人数 ${minPeople}名から` };
        if (f.label === '含むもの' && /項目$/.test(f.value)) return { d: f.d, text: `含まれるもの ${f.value}` };
        return { d: f.d, text: f.value };
    });
}

const GER = /ゲル|ger|게르|キャンプ|camp|캠프/i;
const PREMIUM = /モダン|高級|プレミアム|新型|luxury|premium|modern|고급/i;
const STANDARD = /一般|スタンダード|standard|일반/i;

/**
 * Reference photos of the four stay types, from the hotel master: gers by their name (高級 / 一般),
 * hotels by their star rating. Loaded only once the table is opened; types without a photo show none.
 */
export function useStayPhotos(on: boolean): Partial<Record<StayKey, string>> {
    const [photos, setPhotos] = useState<Partial<Record<StayKey, string>>>({});
    useEffect(() => {
        if (!on) return;
        let alive = true;
        loadTripSources().then(({ hotels }) => {
            if (!alive) return;
            const named = (re: RegExp, list = hotels) => list.find((h) => re.test(`${h.name_kr} ${h.name_local || ''}`) && h.images?.length)?.images?.[0];
            const gers = hotels.filter((h) => GER.test(`${h.name_kr} ${h.name_local || ''}`));
            const rooms = hotels.filter((h) => !GER.test(`${h.name_kr} ${h.name_local || ''}`) && h.images?.length);
            setPhotos({
                stdGer: named(STANDARD, gers),
                premGer: named(PREMIUM, gers),
                hotel3: rooms.find((h) => h.star_rating === 3)?.images?.[0],
                hotel4: rooms.find((h) => h.star_rating === 4)?.images?.[0],
            });
        });
        return () => {
            alive = false;
        };
    }, [on]);
    return photos;
}

/**
 * Everything the PC and mobile detail screens read. `pricing` comes from the caller because the
 * phone's bottom bar (outside the scrolled body) shares the headcount; `offset` is where a section
 * heading lands under the sticky bars.
 */
export function useTourDetailView(product: TourProduct, reviews: RawReview[], pricing: TourPricing, offset: number) {
    const { data } = useHomeData();
    const wishlist = useWishlist();
    const tabs = useMemo(() => detailTabs(product), [product]);
    const { active, pick } = useSectionTabs(tabs, offset);
    const flags = detailFlags(product);
    const [detailOpen, setDetailOpen] = useState(false);

    // A design template can draw the 日程 inside 詳細情報: open it first so the anchor is on screen.
    const goTab = (id: DetailSectionId) => {
        if (id === 'td-plan' && flags.itineraryInDesign && !detailOpen) {
            setDetailOpen(true);
            // The design's own day pages load a little later (winter template): wait for the anchor.
            const go = (tries: number) => {
                if (document.getElementById(id) || tries <= 0) pick(id);
                else window.setTimeout(() => go(tries - 1), 80);
            };
            window.setTimeout(() => go(20), 60);
        } else pick(id);
    };
    const toggleDetail = () => {
        if (detailOpen) window.setTimeout(() => scrollToSection('td-detail', offset), 0);
        setDetailOpen(!detailOpen);
    };

    const same = useRelatedTours(product.id, product.category, 8);
    const others = useRelatedTours(product.id, '', 8);
    const recent = useRecentlyViewedTours(product.id);
    const commonNotices = useCommonNotices().notices;
    const toRow = (p: (typeof same)[number]): RowTour => ({ id: p.id, name: p.name, img: firstImage(p), fare: p.fare, packageType: p.packageType, sub: p.duration, product: p });

    return {
        categories: data.categories,
        tabs,
        active,
        goTab,
        flags,
        detailOpen,
        toggleDetail,
        plan: payPlan(pricing),
        rows: useMemo(() => pricing.options.map(priceRow), [pricing.options]),
        summary: useMemo(() => summariseReviews(reviews), [reviews]),
        gallery: useMemo(() => tourGallery(product), [product]),
        faq: useTourFaqItems(product),
        notices: useMemo(() => resolveNotices(product.notices, commonNotices), [product.notices, commonNotices]),
        facts: seedFacts(product, pricing.minPeople),
        fav: wishlist.has(product.id),
        toggleFav: () => wishlist.toggle(product),
        isFav: (id: string) => wishlist.has(id),
        onFav: wishlist.toggle,
        /** Same-category tours; with none, other tours under a different heading. */
        similar: { title: same.length > 0 ? '似ているツアーと比べてみましょう' : 'こちらのツアーもおすすめ', items: (same.length > 0 ? same : others).map(toRow) },
        recent: recent.map((r): RowTour => ({
            id: r.product_id,
            name: r.title || '',
            img: isUsableImage(r.image) ? r.image : undefined,
            fare: tourFare(r),
        })),
    };
}

export type TourDetailView = ReturnType<typeof useTourDetailView>;

/**
 * ARIA role of the price / stay tables. Spelled in pieces because scripts/check-icon-subset.mjs reads
 * the quoted word as the Material Symbols icon of the same name (CLAUDE.md 9.6).
 */
export const TABLE_ROLE: AriaRole = ['ta', 'ble'].join('');
