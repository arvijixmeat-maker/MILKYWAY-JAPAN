import { useEffect, useState } from 'react';
import {
    BedDouble, Calculator, CalendarDays, CircleHelp, ContactRound, FolderTree, Hotel, House, Images, Inbox, ListOrdered, LayoutDashboard,
    LayoutTemplate, Luggage, Megaphone, CalendarRange, MountainSnow, Newspaper, ReceiptText, Send, Star, Ticket, UsersRound, type LucideIcon,
} from 'lucide-react';
import { api } from '../../lib/api';

/** 관리자 메뉴 — 사이드바 · 모바일 「더보기」 · 검색창이 모두 이 목록을 쓴다. */
export interface AdminNavItem {
    id: string;
    icon: LucideIcon;
    label: string;
    href: string;
}
export interface AdminNavGroup { key: string; label: string; items: AdminNavItem[] }

export const ADMIN_NAV: AdminNavGroup[] = [
    {
        key: 'ops', label: '운영', items: [
            { id: 'dashboard', icon: LayoutDashboard, label: '대시보드', href: '/admin' },
            { id: 'reservations', icon: Ticket, label: '통합 예약 관리', href: '/admin/reservations' },
            { id: 'quotes', icon: ReceiptText, label: '맞춤견적 관리', href: '/admin/quotes' },
            { id: 'accommodation-ops', icon: BedDouble, label: '숙소배정', href: '/admin/accommodation-ops' },
            { id: 'settle-rates', icon: ListOrdered, label: '정산 단가표', href: '/admin/settle-rates' },
            { id: 'guide-send', icon: Send, label: '가이드 링크 주기', href: '/admin/guide-send' },
            { id: 'settlements', icon: Calculator, label: '지출 관리', href: '/admin/settlements' },
            { id: 'calendar', icon: CalendarDays, label: '투어 캘린더', href: '/admin/calendar' },
            { id: 'guides', icon: UsersRound, label: '가이드 관리', href: '/admin/guides' },
        ],
    },
    {
        key: 'content', label: '콘텐츠', items: [
            { id: 'products', icon: Luggage, label: '상품 관리', href: '/admin/products' },
            { id: 'day-scenes', icon: CalendarRange, label: '일차 장면 관리', href: '/admin/day-scenes' },
            { id: 'magazines', icon: Newspaper, label: '매거진 관리', href: '/admin/magazines' },
            { id: 'templates', icon: LayoutTemplate, label: '템플릿 관리', href: '/admin/templates' },
            { id: 'reviews', icon: Star, label: '후기 관리', href: '/admin/reviews' },
            { id: 'faq', icon: CircleHelp, label: 'FAQ 관리', href: '/admin/faq' },
            { id: 'inquiries', icon: Inbox, label: '문의 관리', href: '/admin/inquiries' },
        ],
    },
    {
        key: 'site', label: '사이트 설정', items: [
            { id: 'banners', icon: House, label: '홈 화면 관리', href: '/admin/banners' },
            { id: 'promotions', icon: Megaphone, label: '여행기획전 관리', href: '/admin/promotions' },
            { id: 'categories', icon: FolderTree, label: '카테고리 관리', href: '/admin/categories' },
            { id: 'hotels', icon: Hotel, label: '호텔 마스터', href: '/admin/hotels' },
            { id: 'tourist-spots', icon: MountainSnow, label: '관광지 마스터', href: '/admin/tourist-spots' },
            { id: 'design-spots', icon: Images, label: '여행지 사진', href: '/admin/design-spots' },
            { id: 'guide-intro', icon: ContactRound, label: '가이드 소개 (공통)', href: '/admin/guide-intro' },
        ],
    },
];

/** 휴대폰 하단 탭 — 현장에서 가장 자주 여는 세 화면 + 「메뉴」(전체 메뉴 시트) */
export const MOBILE_TABS: { id: string; icon: LucideIcon; label: string; href: string }[] = [
    { id: 'dashboard', icon: LayoutDashboard, label: '홈', href: '/admin' },
    { id: 'reservations', icon: Ticket, label: '예약', href: '/admin/reservations' },
    { id: 'accommodation-ops', icon: BedDouble, label: '배정', href: '/admin/accommodation-ops' },
];

/** 메뉴 id → 상단 바에 보여 줄 분류 이름 (대시보드는 분류 없이 이름만) */
export const navGroupLabel = (pageId: string): string | undefined => {
    if (pageId === 'dashboard') return undefined;
    return ADMIN_NAV.find((g) => g.items.some((i) => i.id === pageId))?.label;
};

/** 관리자가 먼저 움직여야 하는 건수 — 메뉴 옆 숫자와 알림에 쓴다. */
export interface AdminPending {
    /** 새로 들어온 견적 요청 */
    newQuotes: number;
    /** 고객이 예약을 요청한 건 */
    requested: number;
    /** 아직 읽지 않은 문의 */
    newInquiries: number;
    /** 가이드가 「잔금 받음」으로 적었고 사무실은 아직 확인 안 한 팀(지난 여행 포함) */
    guideBalances?: number;
    /** 그 예약이 하나뿐이면 예약 ID — 알림을 누르면 바로 그 예약을 연다 */
    guideBalanceId?: string;
    /** 가이드 등록 화면(/guide-register)으로 들어와 승인을 기다리는 가이드 */
    pendingGuides?: number;
    /** 등록 화면으로 들어와 자동 승인(활성)된 가이드 중, 관리자가 「가이드 관리」를 마지막으로 연 뒤에 들어온 사람 */
    newGuides?: number;
    /** 가이드가 제출했고 사무실 승인 전인 경비 정산서 */
    settlements?: number;
}

const CACHE_KEY = 'mw-admin-pending';
const TTL_MS = 60_000;

const readCache = (): (AdminPending & { at: number }) | null => {
    try {
        const raw = sessionStorage.getItem(CACHE_KEY);
        if (!raw) return null;
        const v = JSON.parse(raw);
        return typeof v?.at === 'number' ? v : null;
    } catch { return null; }
};

const CLOSED_STATUSES = ['cancelled', 'canceled', 'refunded'];

/** 가이드가 잔금 받음을 적었는데 사무실 확인(balance_status = paid) 전인 예약 — 받은 금액이 달라 자동으로 「입금」이 되지 않은 건과 예전 기록 */
export const guideBalanceIds = (reservations: unknown, ops: any): string[] => {
    if (!Array.isArray(reservations)) return [];
    const items: any[] = Array.isArray(ops?.items) ? ops.items : [];
    const guideIds = new Set(items.filter((o) => o?.balanceAt && o?.balanceRole === 'guide').map((o) => o.reservationId));
    if (guideIds.size === 0) return [];
    return reservations.filter((r: any) => guideIds.has(r?.id) && r?.balanceStatus !== 'paid' && !CLOSED_STATUSES.includes(r?.status || '')).map((r: any) => String(r.id));
};
/** 잔금 미입금만 걸러서 여는 통합 예약 관리 */
export const UNPAID_BALANCE_HREF = '/admin/reservations?pay=unpaid';

/** 관리자가 「가이드 관리」를 마지막으로 연 시각(ms) — 이 브라우저에만 적어 둔다. 처음이면 지금으로 시작(예전 가이드를 새 등록으로 세지 않음). */
const GUIDES_SEEN_KEY = 'mw-admin-guides-seen';
const readGuidesSeen = (): number => {
    try {
        const v = Number(localStorage.getItem(GUIDES_SEEN_KEY));
        if (v > 0) return v;
        const now = Date.now();
        localStorage.setItem(GUIDES_SEEN_KEY, String(now));
        return now;
    } catch { return Date.now(); }
};
/** 「가이드 관리」를 열면 부른다 — 새 등록 숫자를 지우고 알림 숫자를 다시 세게 한다. */
export const markGuidesSeen = () => {
    try {
        localStorage.setItem(GUIDES_SEEN_KEY, String(Date.now()));
        sessionStorage.removeItem(CACHE_KEY);
    } catch { /* 저장 못 해도 무방 */ }
};
/** guides.created_at = SQLite datetime('now')(UTC, "YYYY-MM-DD HH:MM:SS") 또는 ISO */
const guideCreatedMs = (v: unknown): number => {
    if (typeof v !== 'string' || !v) return 0;
    const iso = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(v) ? `${v.replace(' ', 'T')}Z` : v;
    const t = Date.parse(iso);
    return Number.isFinite(t) ? t : 0;
};
export const countGuides = (guides: unknown): { pendingGuides: number; newGuides: number } => {
    if (!Array.isArray(guides)) return { pendingGuides: 0, newGuides: 0 };
    const seen = readGuidesSeen();
    const rows = guides as { status?: string; created_at?: string; createdAt?: string }[];
    return {
        pendingGuides: rows.filter((g) => g?.status === 'pending').length,
        newGuides: rows.filter((g) => (g?.status || 'active') === 'active' && guideCreatedMs(g?.created_at ?? g?.createdAt) > seen).length,
    };
};

/** 고객이 견적에서 「예약 요청」을 누르면 예약이 아니라 견적의 상태가 바뀐다 — 예약 쪽은 관리자가 직접 그 상태로 둔 경우만 */
export const countBookingRequests = (rows: unknown): number =>
    (Array.isArray(rows) ? rows as { status?: string }[] : []).filter((r) => r?.status === 'reservation_requested').length;
/** 예약 요청이 들어 있는 목록(맞춤 견적)을 「예약 요청」만 걸러서 연다 */
export const BOOKING_REQUESTS_HREF = '/admin/quotes?view=requested';

const isNewQuote = (q: any) => q?.status === 'new' || q?.status === 'pending';

/**
 * 처리 대기 건수. 메뉴를 옮길 때마다 페이지가 새로 열리므로 1분 동안은 브라우저에 적어 둔 값을 쓴다.
 * 불러오지 못한 항목은 0 으로 둔다(숫자가 안 보일 뿐 화면은 그대로).
 */
export const useAdminPending = (): AdminPending | null => {
    const [pending, setPending] = useState<AdminPending | null>(() => readCache());

    useEffect(() => {
        const cached = readCache();
        if (cached && Date.now() - cached.at < TTL_MS) return;
        let alive = true;
        const timer = window.setTimeout(async () => {
            const [reservations, quotes, inquiries, ops, guides, settles] = await Promise.all([
                api.reservations.list().catch(() => null),
                api.quotes.list().catch(() => null),
                api.inquiries.list('new').catch(() => null),
                api.tourOps.list().catch(() => null),
                api.tourGuides.list().catch(() => null),
                api.settlements.list().catch(() => null),
            ]);
            if (!alive) return;
            const balanceIds = guideBalanceIds(reservations, ops);
            const next: AdminPending = {
                newQuotes: Array.isArray(quotes) ? quotes.filter(isNewQuote).length : 0,
                requested: countBookingRequests(quotes) + countBookingRequests(reservations),
                newInquiries: Array.isArray(inquiries) ? inquiries.length : 0,
                guideBalances: balanceIds.length,
                guideBalanceId: balanceIds.length === 1 ? balanceIds[0] : undefined,
                ...countGuides(guides),
                settlements: Array.isArray(settles?.items) ? settles.items.filter((x: any) => x?.status === 'submitted').length : 0,
            };
            setPending(next);
            try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ...next, at: Date.now() })); } catch { /* 저장 못 해도 무방 */ }
        }, 400);
        return () => { alive = false; window.clearTimeout(timer); };
    }, []);

    return pending;
};

/** 메뉴 옆에 붙는 숫자 (0 이면 표시하지 않음) */
export const navCount = (pageId: string, p: AdminPending | null): number => {
    if (!p) return 0;
    if (pageId === 'reservations') return p.newQuotes + p.requested;
    if (pageId === 'inquiries') return p.newInquiries;
    if (pageId === 'settlements') return p.settlements ?? 0;
    if (pageId === 'guides') return (p.pendingGuides ?? 0) + (p.newGuides ?? 0);
    return 0;
};
