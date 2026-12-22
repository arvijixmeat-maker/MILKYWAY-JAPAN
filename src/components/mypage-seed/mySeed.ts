import type { TourFacts } from '../../lib/tourFacts';
import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useUser } from '../../contexts/UserContext';
import { useNotification, type Notification } from '../../contexts/NotificationContext';
import { useHomeData } from '../../hooks/useHomeData';
import { useWishlist } from '../../hooks/useWishlist';
import { toTourDateKey } from '../../utils/formatDate';
import type { HomeProduct } from '../home-desktop/homeDesktopData';
import { cleanTitle, isUsableImage } from '../desktop-primitives/mwTokens';
import { packageLabel, yenPrice } from '../home-seed/seedHome';
import { Q_PHOTOS, Q_REGIONS, type RegionKey } from '../estimate-seed/quoteSeed';
import { daysUntil, parseDbTime, useMe, useMyPageData, type MyQuote, type MyReservation, type RecentItem } from '../mypage-desktop/useMyPageData';
import { SEED } from '../../design-system';

/* Data and wording of the redesigned My Page (Claude Design 「JAPAN 개편편」 › マイページ). */

export type MyKey = 'top' | 'bookings' | 'quotes' | 'wishlist' | 'recent' | 'mates' | 'chats' | 'reviews' | 'notices';

/** Stroke icons (24px grid) copied from the design. */
export const MI = {
    top: 'M5.5 4h3.5A1.5 1.5 0 0 1 10.5 5.5V9A1.5 1.5 0 0 1 9 10.5H5.5A1.5 1.5 0 0 1 4 9V5.5A1.5 1.5 0 0 1 5.5 4zM15 4h3.5A1.5 1.5 0 0 1 20 5.5V9a1.5 1.5 0 0 1-1.5 1.5H15A1.5 1.5 0 0 1 13.5 9V5.5A1.5 1.5 0 0 1 15 4zM5.5 13.5H9a1.5 1.5 0 0 1 1.5 1.5v3.5A1.5 1.5 0 0 1 9 20H5.5A1.5 1.5 0 0 1 4 18.5V15a1.5 1.5 0 0 1 1.5-1.5zM15 13.5h3.5A1.5 1.5 0 0 1 20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15a1.5 1.5 0 0 1-1.5-1.5V15a1.5 1.5 0 0 1 1.5-1.5z',
    bookings: 'M5 4.5h14a2 2 0 0 1 2 2V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2zM3 9.5h18M8 2.5v4M16 2.5v4M9 15l2 2 4-4',
    quotes: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
    heart: 'M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.4 12 20 12 20z',
    recent: 'M3.5 12a8.5 8.5 0 1 0 2.5-6M3 4v4h4M12 8v4l3 2',
    mates: 'M12.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 20a6.5 6.5 0 0 0-2.5-5.1',
    reviews: 'M4 5h16v11H9l-5 4zM12 8.5l1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2-1.6-1.5 2.2-.3z',
    bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0',
    chevron: 'M9 5l7 7-7 7',
    back: 'M15 5l-7 7 7 7',
    pen: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
    mateAdd: 'M12.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM2.5 20a6.5 6.5 0 0 1 13 0M19 8v6M16 11h6',
    wallet: 'M4 7h15v12H4zM4 7l11-3v3M15 13h4',
    check: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM8 12.5l3 3 5-6',
    bed: 'M3 18V6M3 14h18v4M21 14v-3a3 3 0 0 0-3-3h-7v6M8.6 11a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 0 1 3.2 0z',
    map: 'M9 4L3.5 6v14L9 18l6 2 5.5-2V4L15 6zM9 4v14M15 6v14',
    doc: 'M7 3.5h7l4.5 4.5v12a.5.5 0 0 1-.5.5H7a1.5 1.5 0 0 1-1.5-1.5v-14A1.5 1.5 0 0 1 7 3.5zM13.5 3.5V8.5h5M9 13h6M9 16.5h4',
    user: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM4 21a8 8 0 0 1 16 0',
    chat: 'M4 5h16v11H9l-5 4z',
    mail: 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3.5 6l8.5 7 8.5-7',
    plus: 'M12 5v14M5 12h14',
    close: 'M6 6l12 12M18 6L6 18',
    clock: 'M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0zM12 7.5V12l3 2',
    calendar: 'M6 5.5h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-10a2 2 0 0 1 2-2zM4 10h16M8 3.5v4M16 3.5v4',
    people: 'M12 8.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM3.5 19c.6-3 2.8-4.5 5.5-4.5s4.9 1.5 5.5 4.5M15.5 6a3 3 0 0 1 0 5.5M17.5 14.8c1.6.6 2.6 2 3 4.2',
    star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8z',
    line: 'M12 4C7 4 3 7.1 3 11c0 2.4 1.6 4.6 4 5.9L6.3 20l3.9-2.3c.6.1 1.2.1 1.8.1 5 0 9-3.1 9-7s-4-6.8-9-6.8z',
    trash: 'M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5',
} as const;

export interface MyMenuItem {
    key: MyKey;
    label: string;
    path: string;
    d: string;
}

/** Side menu (PC) and the menu list at the bottom of the mobile top screen. */
export const MY_MENU: Array<{ group: string; items: MyMenuItem[] }> = [
    {
        group: 'わたしの旅',
        items: [
            { key: 'top', label: 'トップ', path: '/mypage', d: MI.top },
            { key: 'bookings', label: '予約履歴', path: '/mypage/reservations', d: MI.bookings },
            { key: 'quotes', label: 'お見積もり履歴', path: '/mypage/estimates', d: MI.quotes },
            { key: 'wishlist', label: 'お気に入り', path: '/mypage/wishlist', d: MI.heart },
            { key: 'recent', label: '最近見たツアー', path: '/mypage/recently-viewed', d: MI.recent },
        ],
    },
    {
        group: 'コミュニティ',
        items: [
            { key: 'mates', label: '旅仲間募集の投稿', path: '/mypage/travel-mates', d: MI.mates },
            { key: 'chats', label: 'メッセージ', path: '/chats', d: MI.chat },
            { key: 'reviews', label: 'わたしの口コミ', path: '/mypage/reviews', d: MI.reviews },
        ],
    },
    {
        group: 'アカウント',
        items: [{ key: 'notices', label: '通知', path: '/mypage/notifications', d: MI.bell }],
    },
];

export const menuItem = (key: MyKey) => MY_MENU.flatMap((g) => g.items).find((m) => m.key === key) ?? MY_MENU[0].items[0];

/* ------------------------------------------------------------------ dates */

const WEEK = '日月火水木金土';

const parts = (key: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(key);
    if (!m) return null;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return { y: m[1], mo: Number(m[2]), d: Number(m[3]), w: WEEK[d.getDay()] };
};

/** 「2026.11.27(金) – 11.30(月)」; the year is left off the second date when it is the same. */
export function tripDates(start: string, end: string, year = true): string {
    const a = parts(start);
    if (!a) return '日程未定';
    const first = `${year ? `${a.y}.` : ''}${a.mo}.${String(a.d).padStart(2, '0')}(${a.w})`;
    const b = parts(end);
    if (!b || end === start) return first;
    const second = `${b.y !== a.y ? `${b.y}.` : ''}${b.mo}.${String(b.d).padStart(2, '0')}(${b.w})`;
    return `${first} – ${second}`;
}

/** 「11.26」 from a stored timestamp (request date of a quote). */
export function shortDay(value: string): string {
    const d = parseDbTime(value);
    return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')}`;
}

/** 「11/11 20:52」 */
export function stampText(value: string): string {
    const d = parseDbTime(value);
    if (Number.isNaN(d.getTime())) return '';
    return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export const yenText = (n: number) => `${Math.round(n).toLocaleString('ja-JP')}円`;

/* ------------------------------------------------------------------ bookings */

export type BookingState = 'wait' | 'conf' | 'done' | 'cancel';

export const BOOKING_TABS: Array<[BookingState | 'all', string]> = [['all', 'すべて'], ['wait', 'お支払い待ち'], ['conf', 'ご予約確定'], ['done', '過去の旅行']];

export const BOOKING_LABEL: Record<BookingState, string> = { wait: 'お支払い待ち', conf: 'ご予約確定', done: '旅行完了', cancel: 'キャンセル' };

/** Where a booking sits: deposit still open, confirmed, finished (or past its end date) or cancelled. */
export function bookingState(r: Pick<MyReservation, 'status' | 'end' | 'start'>, today: string): BookingState {
    if (r.status === 'cancelled') return 'cancel';
    if (r.status === 'completed') return 'done';
    const last = r.end || r.start;
    const paid = ['paid', 'confirmed'].includes(r.status);
    if (paid && last && last < today) return 'done';
    return paid ? 'conf' : 'wait';
}

/** 「D-12」 / 「D-DAY」 / 「旅行中」; empty once the trip is over or when it has no date. */
export function ddayText(r: Pick<MyReservation, 'start' | 'end'>, today: string): string {
    if (!r.start) return '';
    const last = r.end || r.start;
    if (last < today) return '';
    if (r.start <= today) return r.start === today ? 'D-DAY' : '旅行中';
    return `D-${daysUntil(r.start, today)}`;
}

/** Chip colors of the design: confirmed = dark fill, finished = muted, the rest outlined. */
export function chipTone(state: BookingState | 'arrived' | 'plain') {
    if (state === 'conf' || state === 'arrived') return { border: 'none', background: SEED.color.gray900, color: SEED.color.gray00 };
    if (state === 'done' || state === 'cancel') return { border: `1px solid ${SEED.color.gray200}`, background: SEED.color.gray00, color: SEED.color.gray500 };
    return { border: `1px solid ${SEED.color.gray200}`, background: SEED.color.gray00, color: SEED.color.gray900 };
}

/* ------------------------------------------------------------------ quotes */

export type QuoteState = 'writing' | 'arrived' | 'booked' | 'cancel';

export const QUOTE_TABS: Array<[QuoteState | 'all', string]> = [['all', 'すべて'], ['writing', '作成中'], ['arrived', 'お見積書のお届け'], ['booked', 'ご予約']];

export const QUOTE_STEPS = ['依頼受付', 'お見積もり作成中', 'お見積書のお届け', 'ご予約'];

export function quoteState(status: string): QuoteState {
    if (status === 'cancelled') return 'cancel';
    if (status === 'converted' || status === 'completed') return 'booked';
    if (status === 'answered' || status === 'reservation_requested') return 'arrived';
    return 'writing';
}

export function quoteLabel(status: string): string {
    if (status === 'reservation_requested') return '予約リクエスト中';
    return { writing: 'お見積もり作成中', arrived: 'お見積書のお届け', booked: 'ご予約', cancel: 'キャンセル' }[quoteState(status)];
}

/** Index of the current step (−1 for a cancelled request: every step stays gray). */
export const quoteStep = (status: string) => ({ writing: 1, arrived: 2, booked: 3, cancel: -1 })[quoteState(status)];

const regionImg = (k: RegionKey) => Q_REGIONS.find((r) => r.key === k)?.img || Q_PHOTOS.gerRocks;

/** Our own photo for the area the request names (the request has no picture of its own). */
export function quotePhoto(q: Pick<MyQuote, 'destination'>): { src: string; alt: string } {
    const d = q.destination;
    if (/ゴビ/.test(d)) return { src: regionImg('gobi'), alt: 'ゴビ砂漠を進むラクダ' };
    if (/フブスグル/.test(d)) return { src: regionImg('khuvsgul'), alt: '森に囲まれた湖' };
    if (/乗馬|トレッキング/.test(d)) return { src: regionImg('trek'), alt: '草原を馬で進む旅行者たち' };
    if (/中央|テレルジ|カラコルム|オルホン|ハラホリン/.test(d)) return { src: regionImg('central'), alt: 'エルデネ・ゾー寺院' };
    return { src: Q_PHOTOS.gerRocks, alt: '岩山のふもとのゲルと草をはむ馬' };
}

export function quoteTitle(q: Pick<MyQuote, 'destination'>): string {
    const d = q.destination.split(/,\s*/).filter(Boolean).slice(0, 2).join('・');
    return d ? `${d}のお見積もり` : 'オーダーメイドのお見積もり';
}

/** 「2027.8.01(日) – 8.05(木)」 from a stored 「2027-08-01 ~ 2027-08-05」 period; other wording is kept. */
export function quotePeriod(period: string): string {
    const v = period.trim();
    const m = /^(\d{4}-\d{2}-\d{2})\s*[~〜–-]\s*(\d{4}-\d{2}-\d{2})$/.exec(v);
    if (m) return tripDates(m[1], m[2]);
    return /^\d{4}-\d{2}-\d{2}$/.test(v) ? tripDates(v, '') : period;
}

/** Where a quote card leads: its booking once converted, otherwise the quote page. */
export const quotePath = (q: Pick<MyQuote, 'id' | 'status'>) => (q.status === 'converted' ? '/mypage/reservations' : `/estimate/${q.id}`);

/* ------------------------------------------------------------------ notifications */

export type NoticeTab = 'all' | 'unread' | 'resv' | 'quote';

export const NOTICE_TABS: Array<[NoticeTab, string]> = [['all', 'すべて'], ['unread', '未読'], ['resv', '予約'], ['quote', 'お見積もり']];

/** Category of a site notification, read from where it links to. */
export function noticeKind(n: Notification): { key: 'resv' | 'quote' | 'mate' | 'event' | 'info'; label: string; d: string } {
    const link = n.link || '';
    if (link.startsWith('/estimate') || link.startsWith('/mypage/estimates')) return { key: 'quote', label: 'お見積もり', d: MI.quotes };
    if (link.startsWith('/chats')) return { key: 'mate', label: 'メッセージ', d: MI.chat };
    if (n.type === 'comment' || link.startsWith('/travel-mates')) return { key: 'mate', label: '旅仲間募集', d: MI.mates };
    if (n.type === 'event') return { key: 'event', label: 'キャンペーン', d: MI.heart };
    if (n.type === 'reservation' || link.startsWith('/mypage/reservations') || link.startsWith('/documents')) return { key: 'resv', label: '予約', d: MI.bookings };
    return { key: 'info', label: 'お知らせ', d: MI.bell };
}

/** 「今日」 / 「昨日」 / 「11月27日（金）」 */
export function dayGroupLabel(value: string, now: number): string {
    const d = parseDbTime(value);
    if (Number.isNaN(d.getTime())) return 'それ以前';
    const key = (x: Date) => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
    if (key(d) === key(new Date(now))) return '今日';
    if (key(d) === key(new Date(now - 86_400_000))) return '昨日';
    return `${d.getMonth() + 1}月${d.getDate()}日（${WEEK[d.getDay()]}）`;
}

/** Splits a newest-first list into runs of the same day label. */
export function groupByDay<T>(list: T[], when: (x: T) => string, now: number): Array<{ label: string; items: T[] }> {
    const out: Array<{ label: string; items: T[] }> = [];
    for (const x of list) {
        const label = dayGroupLabel(when(x), now);
        const last = out[out.length - 1];
        if (last && last.label === label) last.items.push(x);
        else out.push({ label, items: [x] });
    }
    return out;
}

/* ------------------------------------------------------------------ tours */

export interface TourCard {
    productId: string;
    title: string;
    image: string;
    /** 'full' | 'value' | '' */
    plan: string;
    planLabel: string;
    region: string;
    days: string;
    price: number;
    priceText: string;
    /** 숙소 등급 · 장점 — 지금 판매 중인 상품만 */
    facts?: TourFacts;
}

export function tourCard(p: HomeProduct, regionOf: (p: HomeProduct) => string): TourCard {
    return {
        productId: p.id,
        title: cleanTitle(p.name),
        image: p.mainImages.find(isUsableImage) || '',
        plan: p.packageType || '',
        planLabel: packageLabel(p),
        region: regionOf(p),
        days: p.duration || '',
        price: p.price,
        priceText: p.price > 0 ? yenPrice(p.price) : '',
        facts: p.facts,
    };
}

/** A history entry whose tour is no longer published keeps the title and photo it was saved with. */
export const recentCard = (r: RecentItem): TourCard => ({
    productId: r.productId,
    title: cleanTitle(r.title),
    image: isUsableImage(r.image) ? r.image : '',
    plan: '',
    planLabel: '',
    region: r.category,
    days: '',
    price: r.price,
    priceText: r.price > 0 ? yenPrice(r.price) : '',
});

/* ------------------------------------------------------------------ the shared model */

/** Route change that also resets the scroll position. */
export function useMyGo() {
    const navigate = useNavigate();
    return useCallback((path: string) => {
        navigate(path);
        window.scrollTo(0, 0);
    }, [navigate]);
}

/**
 * Everything the My Page screens read: the signed-in user, their lists (useMyPageData narrows
 * them to the user the same way the server does), published tours for photos and the counts
 * shown in the profile band and the menu.
 */
export function useMyModel() {
    const queryClient = useQueryClient();
    const { setUser } = useUser();
    const meQuery = useMe();
    const me = meQuery.data;
    const data = useMyPageData(me);
    const wishlist = useWishlist();
    const { unreadCount } = useNotification();
    const { data: home, isLoading: homeLoading } = useHomeData();
    // Captured once so render stays pure.
    const [now] = useState(() => Date.now());
    const today = useMemo(() => toTourDateKey(new Date(now)), [now]);

    const productById = useMemo(() => new Map(home.products.map((p) => [p.id, p])), [home.products]);
    const regionOf = useCallback(
        (p: HomeProduct) => home.categories.find((c) => c.id === p.category || c.name === p.category)?.name || p.category || '',
        [home.categories],
    );
    const wishItems = useMemo(
        () => wishlist.ids.map((id) => productById.get(id)).filter((p): p is HomeProduct => !!p).map((p) => tourCard(p, regionOf)),
        [wishlist.ids, productById, regionOf],
    );
    const bookings = useMemo(() => data.reservations.data ?? [], [data.reservations.data]);
    const quotes = useMemo(() => data.quotes.data ?? [], [data.quotes.data]);
    const active = bookings.filter((r) => ['wait', 'conf'].includes(bookingState(r, today))).length;
    // Tours that ended without a review yet (same eligibility rule as the review API).
    const reviewable = useMemo(
        () => bookings.filter((r) => ['confirmed', 'paid', 'completed'].includes(r.status) && (r.status === 'completed' || (!!r.end && r.end < today)) && !r.reviewed),
        [bookings, today],
    );

    const counts: Partial<Record<MyKey, number>> = {
        bookings: data.reservations.data?.length,
        quotes: data.quotes.data?.length,
        wishlist: wishItems.length,
        notices: unreadCount,
    };

    const photoOf = (productId: string) => productById.get(productId)?.mainImages.find(isUsableImage) || '';

    const logout = async () => {
        try {
            await api.auth.logout();
        } catch {
            // ignore
        }
        queryClient.removeQueries({ queryKey: ['authMe'] });
        queryClient.removeQueries({ queryKey: ['myPage'] });
        queryClient.removeQueries({ queryKey: ['wishlistIds'] });
        setUser(null);
        window.location.assign('/');
    };

    return {
        meQuery, me, ...data, quotesQuery: data.quotes, wishlist, wishItems, wishLoading: homeLoading && wishlist.ids.length > 0,
        productById, regionOf, photoOf, bookings, quotes, active, reviewable, counts, unreadCount, now, today, logout,
    };
}

export type MyModel = ReturnType<typeof useMyModel>;

/** Name shown in the profile band: the account name, else the part of the e-mail before @. */
export const displayName = (me: { name?: string; email?: string }) => me.name || me.email?.split('@')[0] || 'お客様';
