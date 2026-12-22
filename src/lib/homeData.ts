import { tourFare, type TourFare } from './tourFare';
import { cardFacts, type TourFacts } from './tourFacts';
import type { Category } from '../types/category';

/*
 * 상품 · 매거진 · 카테고리 줄(API 응답 또는 DB 줄) → 화면이 쓰는 모양.
 * 화면(hooks/useHomeData)과 서버(functions/[[path]].ts 의 /products 첫 HTML)가 같이 써서 카드 내용 · 금액이 달라지지 않는다.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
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

export interface HomeProductRow {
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
    products: HomeProductRow[];
    magazines: Magazine[];
    categories: Category[];
}

export function buildHomeData(productsData: unknown, magazinesData: unknown, categoriesData: unknown): HomeData {
    const products: HomeProductRow[] = (Array.isArray(productsData) ? productsData : []).map((p: any) => ({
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
        tags: Array.isArray(p.tags) ? p.tags : ensureStringArray(p.tags),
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
}

/** 서버가 투어 목록 첫 HTML 에 싣는 것. at = 서버가 DB 를 읽은 시각(ms) */
export interface ServerHomeData {
    at: number;
    data: HomeData;
}
