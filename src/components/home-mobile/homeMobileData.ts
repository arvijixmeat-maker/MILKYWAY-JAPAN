import { farePeople } from '../../lib/tourFare';
import { useCallback, type MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { HomeProduct } from '../home-desktop/homeDesktopData';
import { yenPrice } from '../home-seed/seedHome';

interface ApiBanner {
    id: string;
    image?: string;
    image_url?: string;
    pc_image?: string;
    pcImage?: string;
    tag?: string;
    title?: string;
    subtitle?: string;
    link?: string;
    pc_title?: string;
    pcTitle?: string;
    pc_subtitle?: string;
    pcSubtitle?: string;
    pc_tag?: string;
    pcTag?: string;
}

export interface HeroSlide {
    key: string;
    img: string;
    eyebrow: string;
    title: string;
    sub: string;
    label: string;
    path: string;
}

/** Poster of the custom-estimate hero film; the only bundled photo for the custom tour banners. */
export const CUSTOM_TOUR_IMAGE = '/media/estimate-journey/poster.webp';

// Strings the admin tooling inserts as placeholders that we should never display.
const DEFAULT_TEXTS = new Set(['New Tag', 'new tag', '새로운 배너 타이틀', '배너 설명을 입력하세요', 'Premium Trip']);
export const cleanAdminText = (v?: string) => {
    const s = (v || '').trim();
    return s && !DEFAULT_TEXTS.has(s) ? s : '';
};

/** Banner links are stored as absolute production URLs; route them in-app. */
export const toPath = (link?: string, fallback = '/products') => {
    const l = (link || '').trim();
    if (!l) return fallback;
    try {
        const u = new URL(l, window.location.origin);
        if (u.hostname === window.location.hostname || u.hostname.endsWith('mongolryokou.com')) {
            return u.pathname + u.search;
        }
        return l;
    } catch {
        return l.startsWith('/') ? l : fallback;
    }
};

/** Client-side navigation for in-app paths; a full page load for anything external. */
export function useGo() {
    const navigate = useNavigate();
    return useCallback((path: string) => {
        if (/^https?:\/\//.test(path)) window.location.assign(path);
        else navigate(path);
    }, [navigate]);
}

/** `href` + click handler for an anchor that should route in-app. */
export const linkTo = (go: (path: string) => void, path: string) => ({
    href: path,
    onClick: (e: MouseEvent) => {
        e.preventDefault();
        go(path);
    },
});

const FALLBACK: HeroSlide = {
    key: 'fallback',
    img: CUSTOM_TOUR_IMAGE,
    eyebrow: 'CUSTOM TOUR',
    title: 'あなただけの特別なプランを、\n1分でリクエスト',
    sub: '日本語スタッフが24時間以内にご返信。',
    label: 'お見積もり無料',
    path: '/custom-estimate',
};

/** Event banner rows from 「홈 화면 관리 › 이벤트 배너」. */
export interface ApiEventBanner {
    id: string;
    image?: string;
    tag?: string;
    title?: string;
    link?: string;
    location?: string;
}

/** Everything 「홈 화면 관리」 saves, fetched once and shared by the hero and the benefit band. */
type HomeBanners = { banners: ApiBanner[]; eventBanners: ApiEventBanner[] };

/** 서버가 홈 첫 HTML 에 실어 보낸 배너(functions/[[path]].ts). 첫 화면이 API 를 기다리지 않게 한 번만 쓴다. */
const takeServerBanners = (): HomeBanners | undefined => {
    if (typeof window === 'undefined') return undefined;
    const w = window as unknown as { __HOME_BANNERS__?: HomeBanners };
    const d = w.__HOME_BANNERS__;
    if (!d || !Array.isArray(d.banners)) return undefined;
    return { banners: d.banners, eventBanners: Array.isArray(d.eventBanners) ? d.eventBanners : [] };
};
const serverBanners = takeServerBanners();
const serverBannersAt = Date.now();

export function useHomeBanners() {
    return useQuery<HomeBanners>({
        queryKey: ['homeBanners'],
        initialData: serverBanners,
        initialDataUpdatedAt: serverBanners ? serverBannersAt : undefined,
        queryFn: async () => {
            const data = await api.banners.get();
            return {
                banners: Array.isArray(data?.banners) ? data.banners : [],
                eventBanners: Array.isArray(data?.eventBanners) ? data.eventBanners : [],
            };
        },
        staleTime: 1000 * 60 * 5,
        // A blip should not leave the hardcoded fallbacks up for the whole visit: try a few more times
        // (about 1s, 2s, 4s apart) while the hero and benefit band keep their empty placeholders.
        retry: 3,
    });
}

/**
 * True while the banners are still on their way. A failed request counts as settled (the fallbacks
 * show), and so does a request paused for being offline, so the placeholders never stay up forever.
 */
export function useHomeBannersLoading() {
    const { isPending, fetchStatus } = useHomeBanners();
    return isPending && fetchStatus !== 'paused';
}

/**
 * Hero slides from the admin's main banners. Phones use the mobile copy first and the PC copy as a
 * fallback; `pc` flips that order.
 */
export function useHeroSlides(products: HomeProduct[], pc = false) {
    // Until the request settles the hero shows an empty box, never FALLBACK: the custom-tour slide
    // is only for a site with no banners (or a failed request), not a stand-in while they load.
    const { data } = useHomeBanners();
    const isLoading = useHomeBannersLoading();
    const banners = data?.banners;

    const slides: HeroSlide[] = !banners || banners.length === 0
        ? [FALLBACK]
        : banners.slice(0, 6).map((b, i) => {
            const path = toPath(b.link);
            // Banners that point at a tour pick up its category, length and price.
            const productId = path.match(/^\/products\/([^/?#]+)/)?.[1];
            const product = productId ? products.find((p) => p.id === productId) : undefined;
            const pick = (m?: string, p?: string) => (pc ? cleanAdminText(p) || cleanAdminText(m) : cleanAdminText(m) || cleanAdminText(p));
            const tag = pick(b.tag, b.pc_tag || b.pcTag);
            const sub = pick(b.subtitle, b.pc_subtitle || b.pcSubtitle);
            return {
                key: b.id || String(i),
                // The legacy mobile banner image has its copy baked into the picture; the PC image
                // is the clean photo meant to sit under overlaid text, so it comes first.
                img: b.pc_image || b.pcImage || b.image || b.image_url || '',
                eyebrow: tag || (product ? [product.category, product.duration].filter(Boolean).join('・') : ''),
                title: pick(b.title, b.pc_title || b.pcTitle) || product?.name || 'モンゴル旅行',
                sub: sub || (product && product.price > 0 ? `${yenPrice(product.price)}〜 / ${farePeople(product.fare)}` : ''),
                label: product?.category || 'モンゴル旅行',
                path,
            };
        });

    return { slides, isLoading };
}
