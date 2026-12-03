import { useState, type MouseEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useMe } from '../mypage-desktop/useMyPageData';
import type { DesktopReview } from '../reviews-desktop/reviewsData';
import type { ReviewHighlightKey } from '../../constants/reviewTags';
import gerRiver from '../../assets/quote/ger-river.jpg';
import camelLine from '../../assets/quote/hero-camel-line.jpg';
import erdeneZuu from '../../assets/quote/region-erdene-zuu.jpg';
import sunsetCamel from '../../assets/quote/why-sunset-camel.jpg';
import { SEED } from '../../design-system';

/* Reviews (Claude Design: Reviews / ReviewDetail / ReviewWrite, PC and mobile). */

/** Opens an in-app path like a link (ctrl/cmd-click still opens a new tab). */
export function useOpen() {
    const navigate = useNavigate();
    return (path: string) => (e: MouseEvent) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        navigate(path);
        window.scrollTo(0, 0);
    };
}

/** Greens the review boards use besides the shell's brand scale. */
export const RV = { green: SEED.color.mint600, deep: SEED.color.mint800, mint: SEED.color.mint100, pale: SEED.color.mint50 } as const;

export const STAR_PATH = 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.8z';

/** Stroke icons drawn in the boards. */
export const RI = {
    thumb: 'M7 11v9H4v-9zM7 11l4-7c1.5 0 2.5 1 2.5 2.5V10H19a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 17.8 20H7',
    pen: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
    link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
    chevron: 'M9 5l7 7-7 7',
    back: 'M15 5l-7 7 7 7',
    check: 'M5 12.5l4.5 4.5L19 7.5',
    close: 'M6 6l12 12M18 6L6 18',
    camera: 'M4 8h3l1.5-2h5L15 8h3a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 18 19H4a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 4 8zM14 13a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 3v4M18 5h4',
    trash: 'M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5',
    quote: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
} as const;

/** Icons of the 「よかったところ」 tiles. */
export const HIGHLIGHT_ICON: Record<ReviewHighlightKey, string> = {
    food: 'M4 13h16a8 8 0 0 1-16 0zM9 9c0-2 2-2 2-4M13 9c0-2 2-2 2-4',
    price: 'M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0zM9 9.5c.5-1 1.6-1.5 3-1.5 1.7 0 3 .9 3 2.2 0 3-6 1.7-6 4.6 0 1.3 1.3 2.2 3 2.2 1.4 0 2.5-.5 3-1.5M12 6.5v11',
    plan: 'M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM4 10h16M9 3v4M15 3v4M8.5 14.5l2 2 4-4',
    lodging: 'M3 18V9.5L12 4l9 5.5V18M3 18h18M8 18v-4h8v4',
    guide: 'M15.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM5 20c1.2-3.5 4-5 7-5s5.8 1.5 7 5M17.5 4.5l1 1 2-2',
    view: 'M3 19l6-9 4 5 3-4 5 8zM19 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
};

/** Our own Mongolia photos, used where reviews have too few. */
export const FALLBACK_PHOTOS = [camelLine, erdeneZuu, gerRiver, sunsetCamel];

export type ReviewSort = 'new' | 'rating' | 'helpful' | 'photo';
export const SORT_LABEL: Record<ReviewSort, string> = { new: '新着順', rating: '評価の高い順', helpful: '参考になった順', photo: '写真付き口コミ' };
export const PC_SORTS: ReviewSort[] = ['new', 'rating', 'photo'];
export const MOBILE_SORTS: ReviewSort[] = ['new', 'helpful', 'photo'];

export function sortReviews(list: DesktopReview[], sort: ReviewSort, helpfulOf: (r: DesktopReview) => number) {
    const byNew = (a: DesktopReview, b: DesktopReview) => b.createdAt - a.createdAt;
    if (sort === 'photo') return list.filter((r) => r.images.length > 0).sort(byNew);
    const out = [...list];
    if (sort === 'rating') return out.sort((a, b) => b.rating - a.rating || byNew(a, b));
    if (sort === 'helpful') return out.sort((a, b) => helpfulOf(b) - helpfulOf(a) || byNew(a, b));
    return out.sort(byNew);
}

export function reviewStats(list: DesktopReview[]) {
    const total = list.length;
    const avg = total ? list.reduce((s, r) => s + r.rating, 0) / total : 0;
    const photos = list.reduce((s, r) => s + r.images.length, 0);
    return { total, avg, avgText: avg.toFixed(1), photos };
}

/** Tour tabs: tours with the most reviews first. */
export function reviewTours(list: DesktopReview[]) {
    const counts = new Map<string, number>();
    for (const r of list) counts.set(r.productName, (counts.get(r.productName) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);
}

/** Every review photo with the review it belongs to, newest first. */
export function reviewPhotos(list: DesktopReview[]) {
    return [...list].sort((a, b) => b.createdAt - a.createdAt).flatMap((r) => r.images.map((src) => ({ src, review: r })));
}

/** Link text for a review: its own title, else 「〇〇さんの口コミ」. */
export const reviewLabel = (r: DesktopReview) => r.title || `${r.author}さんの口コミ`;

/** The headline quote: the reviewer's title, else the first sentence of the review. */
export function reviewQuote(r: DesktopReview) {
    if (r.title) return r.title;
    const first = r.content.split(/\n/)[0].match(/^.+?[。！？!?]/)?.[0] ?? r.content.split(/\n/)[0];
    return first.length > 60 ? `${first.slice(0, 58)}…` : first;
}

/** Paragraphs as the reviewer wrote them (blank lines and single breaks both start a new one). */
export const reviewParagraphs = (text: string) => text.split(/\n+/).map((p) => p.trim()).filter(Boolean);

/**
 * 「参考になった」 on list cards: which reviews the member marked, and a toggle that sends
 * guests to the login first.
 */
export function useHelpfulMarks() {
    const { data: me } = useMe();
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const location = useLocation();
    const key = ['reviewHelpfulMine', me?.id ?? ''];
    const { data } = useQuery({
        queryKey: key,
        enabled: !!me,
        staleTime: 60_000,
        queryFn: async () => (await api.reviews.myHelpful()).ids ?? [],
    });
    const [counts, setCounts] = useState<Record<string, number>>({});
    const [busy, setBusy] = useState('');
    const marked = new Set(me ? data ?? [] : []);

    const toggle = async (id: string) => {
        if (!me) {
            navigate('/login', { state: { from: location.pathname } });
            return;
        }
        if (busy) return;
        setBusy(id);
        try {
            const res = await api.reviews.toggleHelpful(id);
            queryClient.setQueryData<string[]>(key, (cur = []) => (res.helpful ? [...cur.filter((x) => x !== id), id] : cur.filter((x) => x !== id)));
            setCounts((c) => ({ ...c, [id]: Number(res.helpful_count || 0) }));
        } catch (error) {
            console.error('Failed to toggle helpful:', error);
        } finally {
            setBusy('');
        }
    };

    return {
        isMarked: (id: string) => marked.has(id),
        count: (r: DesktopReview) => counts[r.id] ?? r.helpful,
        toggle,
        busy,
    };
}
