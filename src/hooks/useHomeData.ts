import { tourFare, type TourFare } from '../lib/tourFare';
import { cardFacts, type TourFacts } from '../lib/tourFacts';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { Category } from '../types/category';

/**
 * Safely ensures a value is always a string array.
 * Handles: parsed arrays, JSON strings, single strings, undefined/null.
 */
function ensureStringArray(val: any): string[] {
    if (!val) return [];
    if (Array.isArray(val)) return val.filter((v: any) => typeof v === 'string' && v.length > 0);
    if (typeof val === 'string') {
        try {
            const parsed = JSON.parse(val);
            if (Array.isArray(parsed)) return parsed.filter((v: any) => typeof v === 'string' && v.length > 0);
        } catch {
            // Not valid JSON, treat as single URL if it looks like one
            if (val.startsWith('/') || val.startsWith('http')) return [val];
        }
    }
    return [];
}


interface Product {
    id: string;
    name: string;
    category: string;
    price: number;
    originalPrice?: number;
    /** 가격표에서 계산한 최저가 · 그 인원 · 2명 금액 (price 는 이 최저가와 같다) */
    fare: TourFare;
    isPopular: boolean;
    isFeatured: boolean;
    status?: string;
    packageType: 'full' | 'value' | null;
    mainImages: string[];
    duration: string;
    tags: string[];
    /** 카드에 보이는 숙소 등급 · 장점(일정표에서 읽음) */
    facts?: TourFacts;
}

interface Magazine {
    id: string;
    title: string;
    description: string;
    category: string;
    image: string;
    isActive: boolean;
}

export interface HomeData {
    products: Product[];
    magazines: Magazine[];
    categories: Category[];
}

export const useHomeData = () => {
    const { data: queryData, isLoading, error } = useQuery({
        queryKey: ['homeData'],
        queryFn: async () => {
            // Tours are the point of every page that uses this, so their failure fails the query
            // (retried, then the home shows a reload notice). Magazines and categories only decorate
            // the page: if one of them fails, the rest still shows. (Banners have their own query.)
            const [productsRes, magazinesRes, categoriesRes] = await Promise.allSettled([
                api.products.list(),
                api.magazines.list(),
                api.categories.list()
            ]);
            if (productsRes.status === 'rejected') throw productsRes.reason;
            const productsData = productsRes.value;
            const magazinesData = magazinesRes.status === 'fulfilled' ? magazinesRes.value : [];
            const categoriesData = categoriesRes.status === 'fulfilled' ? categoriesRes.value : [];

            const products: Product[] = (Array.isArray(productsData) ? productsData : []).map((p: any) => ({
                id: p.id,
                name: p.name,
                category: p.category,
                price: tourFare(p).price,
                originalPrice: tourFare(p).originalPrice,
                fare: tourFare(p),
                isPopular: !!(p.isPopular ?? p.is_popular),
                isFeatured: !!(p.isFeatured ?? p.is_featured),
                status: p.status,
                packageType: p.packageType === 'full' || p.packageType === 'value' ? p.packageType : null,
                mainImages: ensureStringArray(p.mainImages || p.main_images),
                duration: p.duration,
                tags: p.tags || [],
                facts: cardFacts(p),
            }));


            const magazines: Magazine[] = (Array.isArray(magazinesData) ? magazinesData.filter((m: any) => m.is_active || m.is_published) : []).map((m: any) => ({
                id: m.id,
                title: m.title,
                description: m.subtitle || m.description || '', // mapped from subtitle
                category: m.category,
                image: m.thumbnail || m.image || '', // mapped from thumbnail
                isActive: !!(m.is_active || m.is_published)
            }));

            // Process categories (filter out magazines or 'all')
            const categories: Category[] = (Array.isArray(categoriesData) ? categoriesData : [])
                .filter((c: any) => c.is_active !== false && c.id !== 'all' && (!c.type || c.type === 'product'))
                .sort((a: any, b: any) => (a.order || 0) - (b.order || 0))
                .map((c: any) => ({
                    id: c.id,
                    name: c.name,
                    icon: c.icon,
                    description: c.description || '',
                    order: c.order || 0,
                    isActive: c.is_active !== false,
                    type: c.type || 'product',
                    landing_hero_images: ensureStringArray(c.landing_hero_images),
                    landing_hero_image: c.landing_hero_image || undefined,
                    // Copy written in カテゴリー管理; the home 「テーマで選ぶ旅」 banners show it.
                    landing_hero_tagline: c.landing_hero_tagline || undefined,
                    landing_hero_title: c.landing_hero_title || undefined,
                    landing_hero_subtitle: c.landing_hero_subtitle || undefined,
                }));

            return { products, magazines, categories };
        },
        staleTime: 1000 * 30, // 30 seconds
        gcTime: 1000 * 60 * 30,   // 30 minutes
        refetchOnWindowFocus: true,
    });

    // Provide default empty values to match previous interface
    const data: HomeData = queryData || {
        products: [],
        magazines: [],
        categories: []
    };

    return { data, isLoading, error };
};
