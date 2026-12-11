import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { parseSeoMeta, type MagazineSeoMeta } from '../../lib/magazineSeo';

/*
 * Travel guide / magazine data (Claude Design: Guide, GuideDetail, GuideList, BlogList).
 *
 * Both kinds of article live in the `magazines` table:
 * - guides: written for this site; tabs come from the magazine categories (/api/categories?type=magazine).
 * - blog posts: Japanese translations of our Korean Naver blog. They carry `blog_meta`
 *   (JSON: category key, series, number, original URL, tags) — see functions/lib/blogSeed.ts.
 */


export type BlogCat = 'tip' | 'review' | 'khuvsgul' | 'gobi' | 'ub' | 'mis';

/** Magazine chips, in the board's order. */
export const BLOG_CATS: Array<{ key: BlogCat; label: string }> = [
    { key: 'tip', label: '旅のヒント' },
    { key: 'review', label: '口コミ・体験記' },
    { key: 'khuvsgul', label: 'フブスグル' },
    { key: 'gobi', label: 'ゴビ砂漠' },
    { key: 'ub', label: 'ウランバートル・テレルジ' },
    { key: 'mis', label: '短期宣教' },
];

/** 「シリーズで読む」 cards. */
export const BLOG_SERIES: Array<{ key: BlogCat; name: string; desc: string }> = [
    { key: 'khuvsgul', name: 'ガイド目線のフブスグル', desc: 'ミニ砂漠からフブスグル湖まで' },
    { key: 'ub', name: 'ウランバートル・テレルジ個人旅行', desc: 'コース、グルメ、ホテル情報' },
    { key: 'mis', name: 'モンゴル短期宣教', desc: '移動から活動内容、宿泊・食事まで' },
];

export interface BlogMeta {
    cat: BlogCat;
    series?: string;
    no?: number;
    source?: string;
    tags?: string[];
}

export interface GuideItem {
    id: string;
    /** 영문 주소(관리자에서 정함). 없으면 ID 주소. */
    slug?: string;
    /** 검색용 제목 · 설명 · FAQ · 사진 설명(alt) */
    seo: MagazineSeoMeta;
    title: string;
    sub: string;
    /** Guide: magazine category. Blog: chip label (series and number when it has one). */
    cat: string;
    img: string;
    alt: string;
    date: string;
    time: number;
    author: string;
    tags: string[];
    blog?: BlogMeta;
}

interface RawMagazine {
    id: string;
    title?: string;
    subtitle?: string;
    description?: string;
    category?: string;
    thumbnail?: string;
    image?: string;
    author?: string;
    is_published?: number | boolean | null;
    is_active?: number | boolean | null;
    created_at?: string;
    blog_meta?: string | null;
    slug?: string | null;
    seo_meta?: string | null;
}

interface RawCategory {
    name: string;
    type?: string;
    is_active?: number | boolean | null;
    sort_order?: number;
}

const BLOG_CAT_KEYS = new Set<string>(BLOG_CATS.map((c) => c.key));

export function parseBlogMeta(raw: unknown): BlogMeta | undefined {
    if (!raw || typeof raw !== 'string') return undefined;
    try {
        const v = JSON.parse(raw) as Partial<BlogMeta>;
        if (!v || typeof v.cat !== 'string' || !BLOG_CAT_KEYS.has(v.cat)) return undefined;
        return {
            cat: v.cat as BlogCat,
            series: typeof v.series === 'string' ? v.series : undefined,
            no: typeof v.no === 'number' ? v.no : undefined,
            source: typeof v.source === 'string' && /^https:\/\/blog\.naver\.com\//.test(v.source) ? v.source : undefined,
            tags: Array.isArray(v.tags) ? v.tags.filter((t): t is string => typeof t === 'string') : [],
        };
    } catch {
        return undefined;
    }
}

export const blogCatLabel = (cat: BlogCat) => BLOG_CATS.find((c) => c.key === cat)?.label || '';

/** Chip text of a blog card: 「ガイド目線のフブスグル #01」 or the category. */
export function blogLabel(meta: BlogMeta) {
    if (meta.series && meta.no) return `${meta.series} #${String(meta.no).padStart(2, '0')}`;
    return meta.series || blogCatLabel(meta.cat);
}

/** SQLite `datetime('now')` text is UTC without a zone mark. */
export function parseDbTime(v?: string) {
    if (!v) return 0;
    const t = Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(v) ? v : `${v.replace(' ', 'T')}Z`);
    return Number.isNaN(t) ? 0 : t;
}

export function dotDate(time: number) {
    if (!time) return '';
    const d = new Date(time);
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

export function mapGuide(m: RawMagazine): GuideItem {
    const blog = parseBlogMeta(m.blog_meta);
    const time = parseDbTime(m.created_at);
    const title = (m.title || '').replace(/^[\s\u200b]+/, '');
    const seo = parseSeoMeta(m.seo_meta);
    const img = m.thumbnail || m.image || '';
    return {
        id: m.id,
        slug: m.slug || undefined,
        seo,
        title,
        sub: m.subtitle || m.description || '',
        cat: blog ? blogLabel(blog) : m.category || '',
        img,
        alt: (img && seo.imageAlts?.[img]) || title,
        date: dotDate(time),
        time,
        author: (m.author || '').trim(),
        tags: blog?.tags || [],
        blog,
    };
}

const published = (m: RawMagazine) => {
    const v = m.is_published ?? m.is_active ?? 1;
    return v === true || Number(v) === 1;
};

/** Every published article, newest first, split into guides and blog posts. */
export function useGuideData() {
    const q = useQuery({
        queryKey: ['magazines', 'summary'],
        staleTime: 1000 * 60 * 5,
        queryFn: async () => {
            const raw = await api.magazines.list(true);
            return (Array.isArray(raw) ? (raw as RawMagazine[]) : []).filter(published).map(mapGuide).sort((a, b) => b.time - a.time);
        },
    });
    const cats = useQuery({
        queryKey: ['categories', 'magazine'],
        staleTime: 1000 * 60 * 10,
        queryFn: async () => {
            const raw = await api.categories.list('magazine');
            return (Array.isArray(raw) ? (raw as RawCategory[]) : [])
                .filter((c) => (c.type ?? 'magazine') === 'magazine' && (c.is_active ?? 1) !== 0 && c.is_active !== false)
                .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
                .map((c) => c.name);
        },
    });
    const all = q.data ?? [];
    return {
        loading: q.isLoading,
        all,
        guides: all.filter((g) => !g.blog),
        blogs: all.filter((g) => g.blog),
        categories: cats.data ?? [],
    };
}

/** Guide tabs: すべて + the admin's magazine categories (plus any category only used by an article). */
export function guideTabs(guides: GuideItem[], categories: string[]) {
    const names = [...categories];
    for (const g of guides) if (g.cat && !names.includes(g.cat)) names.push(g.cat);
    const tabs = names.map((n) => ({ key: n, label: n, count: guides.filter((g) => g.cat === n).length })).filter((t) => t.count > 0);
    return [{ key: 'all', label: 'すべて', count: guides.length }, ...tabs];
}

/** Title / summary / category / tag search, ignoring width and case. */
export function matchesQuery(g: GuideItem, q: string) {
    const norm = (s: string) => s.normalize('NFKC').toLowerCase();
    const words = norm(q).split(/\s+/).filter(Boolean);
    if (!words.length) return true;
    const hay = norm([g.title, g.sub, g.cat, ...g.tags].join(' '));
    return words.every((w) => hay.includes(w.replace(/^#/, '')));
}

/* ── Milky Way calendar: moon brightness by date (same formula as the board) ── */

const SYNODIC = 29.530588853;
const NEW_MOON_0 = Date.UTC(2000, 0, 6, 18, 14) / 86400000;

/** Moon age as a fraction of the cycle (0 = new moon), at 21:00 Mongolia time. */
export function moonPhase(y: number, m: number, d: number) {
    const t = Date.UTC(y, m, d, 13) / 86400000;
    let p = ((t - NEW_MOON_0) / SYNODIC) % 1;
    if (p < 0) p += 1;
    return p;
}
export const moonIllum = (p: number) => (1 - Math.cos(2 * Math.PI * p)) / 2;
/** Shadow offset of the little moon icon (px) for a given icon size. */
export const moonShadow = (p: number, size: number) => Math.round((p < 0.5 ? -2 * p : 2 - 2 * p) * size * 10) / 10;
export const isMilkyWayNight = (y: number, m: number, d: number) => moonIllum(moonPhase(y, m, d)) < 0.2;

export const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

export interface CalCell { day: number; best: boolean; today: boolean; phase: number }

export function monthCells(y: number, m: number, today: Date) {
    const first = new Date(y, m, 1).getDay();
    const days = new Date(y, m + 1, 0).getDate();
    const cells: Array<CalCell | null> = Array.from({ length: first }, () => null);
    for (let d = 1; d <= days; d++) {
        const phase = moonPhase(y, m, d);
        cells.push({ day: d, phase, best: moonIllum(phase) < 0.2, today: y === today.getFullYear() && m === today.getMonth() && d === today.getDate() });
    }
    const ranges: string[] = [];
    let start: number | null = null;
    for (let d = 1; d <= days + 1; d++) {
        const b = d <= days && isMilkyWayNight(y, m, d);
        if (b && start === null) start = d;
        if (!b && start !== null) {
            ranges.push(`${m + 1}月${start}日${d - 1 > start ? `〜${d - 1}日` : ''}`);
            start = null;
        }
    }
    return { cells, ranges };
}

export function nextMilkyWayNight(from: Date) {
    for (let k = 0; k < 60; k++) {
        const dt = new Date(from.getFullYear(), from.getMonth(), from.getDate() + k);
        if (isMilkyWayNight(dt.getFullYear(), dt.getMonth(), dt.getDate())) return { date: dt, days: k };
    }
    return null;
}

export const jpDay = (d: Date) => `${d.getMonth() + 1}月${d.getDate()}日（${WEEKDAYS[d.getDay()]}）`;
