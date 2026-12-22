import type { Category } from '../../types/category';
import { LINE_URL } from '../common-shell/seed';
import { isUsableImage } from '../desktop-primitives/mwTokens';
import { categoryImage, inCategory, type HomeProduct } from '../home-desktop/homeDesktopData';
import { cleanAdminText, toPath, useHomeBanners, useHomeBannersLoading } from '../home-mobile/homeMobileData';
import steppeImg from '../../assets/common/contact-steppe.jpg';
import desertImg from '../../assets/common/contact-desert.jpg';
import horseImg from '../../assets/common/search-horse.jpg';

/*
 * Data shaping for the home body sections of Claude Design 「홈·공통」 (Home / HomeMobile),
 * shared by the PC and phone layouts.
 */

/** Stroke icon paths used by the home section headings and controls (24×24 grid). */
/** Colour 3D icons next to the home section titles (same pictures as the Korean site). */
export const HEAD_IMG = {
    trophy: '/img/home/icons/trophy.svg',
    pick: '/img/home/icons/pick-heart.webp',
    review: '/img/home/icons/review.webp',
    magazine: '/img/home/icons/magazine.webp',
} as const;

export const HI = {
    trophy: 'M8 4h8v6a4 4 0 0 1-8 0zM8 6H4.5a.5.5 0 0 0-.5.5C4 9 5.5 10.5 8 10.5M16 6h3.5a.5.5 0 0 1 .5.5c0 2.5-1.5 4-4 4M12 14v3M8.5 20.5h7M10 17h4l.5 3.5h-5z',
    pin: 'M9 3h6l-1 6 3 3v2H7v-2l3-3zM12 14v7',
    review: 'M4 4.5h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H9l-5 4v-16a1 1 0 0 1 1-1zM12 8l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4z',
    book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21a2 2 0 0 1 2-2h13v2M9 7h6',
    compass: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.5 8.5l-2 5-5 2 2-5z',
    heart: 'M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.4 12 20 12 20z',
    star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z',
    next: 'M9 6l6 6-6 6',
    prev: 'M15 6l-6 6 6 6',
    check: 'M5 12.5l4.5 4.5L19 7.5',
} as const;

/** 「89,000円」 — the design's price format (the small 「 ~」 is drawn next to it). */
export const seedPrice = (n: number) => `${Math.round(n).toLocaleString('ja-JP')}円`;

/** 「¥89,000」 — the price on tour cards and tour lists (¥ in front, as 강토 decided). */
export const yenPrice = (n: number) => n === 0 ? '¥—' : `¥${Math.round(n).toLocaleString('ja-JP')}`;

/** Tours registered before their price is decided have price 0 — shown as this line instead of ¥0. */
export const PRICE_ON_REQUEST = '料金はお問い合わせください';
export const hasPrice = (n: number | null | undefined): n is number => Number(n) > 0;

/** Package badge on tour photos; tours without a package type show none. */
export const packageLabel = (p: HomeProduct) => (p.packageType === 'full' ? 'フルパッケージ' : p.packageType === 'value' ? 'コスパ重視' : '');

/** Up to three 「#…」 tags from the tour's length, package and admin tags. */
export function hashtags(p: HomeProduct, max = 3) {
    const raw = [p.duration, packageLabel(p), ...(p.tags || [])]
        .map((t) => (t || '').replace(/^#+/, '').trim())
        .filter(Boolean);
    return [...new Set(raw)].slice(0, max).map((t) => `#${t}`).join(' ');
}

export const firstImage = (p?: HomeProduct) => p?.mainImages.find(isUsableImage) || '';

/** Product categories that actually have tours, with their counts (for the filter chips). */
export function categoryChips(products: HomeProduct[], categories: Category[]) {
    return categories
        .map((c) => ({ id: c.id, label: c.name, list: products.filter((p) => inCategory(p, c)) }))
        .filter((c) => c.list.length > 0);
}

/** Admin picks (おすすめ・人気) first, then the rest; used by the 「おすすめ」 tab. */
export const byPick = (list: HomeProduct[]) =>
    [...list].sort((a, b) => Number(b.isFeatured || b.isPopular) - Number(a.isFeatured || a.isPopular));

export interface ThemeBlock {
    id: string;
    title: string;
    sub: string;
    img: string;
    path: string;
    products: HomeProduct[];
}

/**
 * 「テーマで選ぶ旅」: product categories that have tours, each headed by its landing photo and the
 * tagline / title written in カテゴリー管理.
 */
export function themeBlocks(products: HomeProduct[], categories: Category[], max = 2): ThemeBlock[] {
    return categories
        .map((c) => {
            const list = products.filter((p) => inCategory(p, c));
            return {
                id: c.id,
                title: (c.landing_hero_tagline || c.landing_hero_title || c.name || '').trim(),
                sub: (c.landing_hero_tagline ? c.landing_hero_title || '' : (c.landing_hero_subtitle || '').replace(/\s*\n\s*/g, ' ')).trim(),
                img: categoryImage(c) || firstImage(list.find((p) => firstImage(p))),
                path: `/category/${c.id}`,
                products: list,
            };
        })
        .filter((t) => t.products.length > 0 && t.img)
        .slice(0, max);
}

/**
 * 「今月のおすすめ PICK」: tours marked おすすめ/人気 in 상품 관리. Until any are marked, the tours with
 * the most photos stand in, since each card is a three-photo collage.
 */
export function pickProducts(products: HomeProduct[], max = 8) {
    const picked = products.filter((p) => p.isFeatured || p.isPopular);
    const base = picked.length > 0 ? picked : [...products].sort((a, b) => b.mainImages.length - a.mainImages.length);
    return base.filter((p) => firstImage(p)).slice(0, max);
}

/** Three collage photos for a tour; short galleries repeat their first photo. */
export function collage(p: HomeProduct): [string, string, string] {
    const imgs = p.mainImages.filter(isUsableImage);
    const a = imgs[0] || '';
    return [a, imgs[1] || a, imgs[2] || imgs[1] || a];
}

export interface BenefitBand {
    key: string;
    title: string;
    tags: string;
    img: string;
    img2: string;
    path: string;
}

/** Shown while 「이벤트 배너」 has nothing for the home page: services that exist today. */
const FALLBACK_BANDS: BenefitBand[] = [
    { key: 'estimate', title: 'お見積もりは無料です\nお気軽にご相談ください', tags: '#日本語で相談OK #24時間以内にご返信', img: horseImg, img2: steppeImg, path: '/custom-estimate' },
    { key: 'mates', title: '一緒に旅する仲間を\n探しませんか', tags: '#旅仲間募集 #ひとりでも大丈夫', img: desertImg, img2: horseImg, path: '/travel-mates' },
    { key: 'line', title: 'ご予約・ご相談は\nLINEでかんたんに', tags: '#LINE公式アカウント #日本語OK', img: steppeImg, img2: desertImg, path: LINE_URL },
];

/**
 * 「特典のご案内」 band: the admin's event banners for the home page, else the fallback above.
 * `isLoading` is true until the banners request settles; show an empty band meanwhile, not the fallback.
 */
export function useBenefitBands(): { bands: BenefitBand[]; isLoading: boolean } {
    const { data } = useHomeBanners();
    const isLoading = useHomeBannersLoading();
    const rows = (data?.eventBanners || []).filter((e) => (e.location || 'all') !== 'products' && cleanAdminText(e.title));
    if (rows.length === 0) return { bands: FALLBACK_BANDS, isLoading };
    const bands = rows.map((e, i) => {
        const own = isUsableImage(e.image) ? e.image : '';
        const spare = FALLBACK_BANDS[i % FALLBACK_BANDS.length];
        return {
            key: e.id || String(i),
            title: cleanAdminText(e.title),
            tags: cleanAdminText(e.tag),
            img: own || spare.img,
            img2: spare.img2,
            path: toPath(e.link, '/promotions'),
        };
    });
    return { bands, isLoading };
}

/** Bottom tints of the magazine cards, in the design's order. */
export const MAG_TINTS = ['47,93,58', '46,108,138', '43,46,92', '84,110,46'] as const;
