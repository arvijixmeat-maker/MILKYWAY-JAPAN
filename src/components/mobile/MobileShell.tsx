import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import logoSquare from '../../assets/new_logo_2026_144.png';
import steppeImg from '../../assets/common/contact-steppe.jpg';
import desertImg from '../../assets/common/contact-desert.jpg';
import searchBanner from '../../assets/common/search-horse.jpg';
import { api } from '../../lib/api';
import { useNotification } from '../../contexts/NotificationContext';
import { MW_FONT_EN, isUsableImage } from '../desktop-primitives/mwTokens';
import { useMe } from '../mypage-desktop/useMyPageData';
import { ConnectSection } from '../common-shell/ConnectSection';
import { FOOTER_THEMES, LINE_URL, MAIN_NAV, PROMO_NAV, REC_KEYWORDS, SHELL_CSS, SI } from '../common-shell/seed';
import { KoreaFlag, MongoliaFlag, SIcon } from '../common-shell/ShellIcons';
import { AppInstallBanner } from './AppInstallBanner';
import { MobileShellContext } from './mobileShellContext';
import { MobileTabBar, OPEN_SEARCH_EVENT } from './MobileTabBar';
import { BottomSheet, BoxButtonLink, SEED } from '../../design-system';
import { tourFare, type TourFare } from '../../lib/tourFare';
import { TourPrice } from '../tour-card/TourPrice';
import { productPath } from '../../lib/tourPath';
import { DESTINATION_NAV } from '../common-shell/seed';

/**
 * Mobile app shell (Claude Design 「홈·공통」 — HomeMobile / MenuMobile / Footer compact).
 * Sticky header (logo, search toggle, notifications, menu), optional back bar, page content,
 * footer and the bottom tab bar (or a page-specific action bar). The home screen also gets
 * the horizontal menu row and the SNS / contact band.
 */
interface MobileShellProps {
    children: ReactNode;
    /** Top-level screens (home, tour list): menu row under the header + SNS / contact band above the footer. */
    home?: boolean;
    /** Back bar title. Omit on screens that render their own title bar (SubPageBar). */
    title?: string;
    onBack?: () => void;
    /** Buttons on the right of the back bar (tour detail: share / save); a home button then joins the back button. */
    barActions?: ReactNode;
    /** SNS / contact band above the footer on a non-home screen (tour detail). */
    connect?: boolean;
    /** Replaces the tab bar (quote form, mate detail). */
    bottomBar?: ReactNode;
    tabBar?: boolean;
    footer?: boolean;
}

const RECENT_KEY = 'mw_recent_searches';
/** Kana / romaji typos mapped to the word tours are actually tagged with. */
const FIXES: Record<string, string> = {
    'ゴビさばく': 'ゴビ砂漠', 'ごび': 'ゴビ', 'ゴビ砂莫': 'ゴビ砂漠', 'じょうば': '乗馬', 'ほしぞら': '星空', 'おんせん': '温泉',
    'らくだ': 'ラクダ', 'てれるじ': 'テレルジ', 'とれっきんぐ': 'トレッキング', gobi: 'ゴビ砂漠',
};
const BACK_BAR_H = 49;
const KW_BTN: CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 40, padding: 0, border: 0, background: 'transparent', color: SEED.color.gray900, fontFamily: 'inherit', fontSize: 15, textAlign: 'left', cursor: 'pointer' };
const BAR_BTN: CSSProperties = { width: 44, height: 44, border: 0, borderRadius: '50%', background: 'transparent', color: SEED.color.gray900, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 };

const NAV_ROW = [{ label: 'ホーム', path: '/', match: (p: string) => p === '/' }, ...MAIN_NAV];

const MENU_GRID: { label: string; path: string; icon: string; tag?: string; dot?: boolean }[] = [
    { label: 'ツアー一覧', path: '/products', icon: SI.tours },
    { label: 'お見積もり', path: '/custom-estimate', icon: SI.quote, tag: 'PICK' },
    { label: '旅仲間募集', path: '/travel-mates', icon: SI.mates, dot: true },
    { label: '旅行ガイド', path: '/travel-guide', icon: SI.compass },
    { label: '口コミ', path: '/reviews', icon: SI.review },
    { label: '特集', path: '/promotions', icon: SI.gift, tag: 'EVENT' },
];

const MY_TRIP: { label: string; path: string; icon: string }[] = [
    { label: '予約履歴', path: '/mypage/reservations', icon: SI.calendarCheck },
    { label: 'お気に入り', path: '/mypage/wishlist', icon: SI.heart },
    { label: '最近見たツアー', path: '/mypage/recently-viewed', icon: SI.history },
];

const FOOT_LINKS: { label: string; path?: string; href?: string }[] = [
    { label: '会社概要', path: '/about' },
    { label: '口コミ', path: '/reviews' },
    { label: 'よくある質問', path: '/faq' },
    { label: 'LINEでお問い合わせ', href: LINE_URL },
    { label: '予約履歴の確認', path: '/mypage/reservations' },
];

interface SearchProduct {
    id: string;
    name: string;
    category: string;
    duration: string;
    fare: TourFare;
    tags: string[];
    image: string;
}

const readRecent = (): string[] => {
    try {
        const v = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
        return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 6) : [];
    } catch {
        return [];
    }
};

const writeRecent = (list: string[]) => {
    try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(list));
    } catch {
        /* storage unavailable — recent searches are a convenience only */
    }
};

const tokens = (q: string) => q.toLowerCase().split(/\s+/).filter(Boolean);

export function MobileShell({ children, home = false, title, onBack, barActions, connect = false, bottomBar, tabBar = true, footer = true }: MobileShellProps) {
    const navigate = useNavigate();
    const location = useLocation();
    const path = location.pathname;
    const queryClient = useQueryClient();
    const { unreadCount } = useNotification();
    const { data: me } = useMe();
    const logged = !!me;

    const hdrRef = useRef<HTMLElement>(null);
    const searchRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const [hdrH, setHdrH] = useState(56);
    const [menuOpen, setMenuOpen] = useState(false);
    const [destOpen, setDestOpen] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);
    const [panelOpen, setPanelOpen] = useState(false);
    const [searchTab, setSearchTab] = useState<'rec' | 'recent'>('rec');
    const [text, setText] = useState('');
    const [recent, setRecent] = useState<string[]>(readRecent);
    const [infoOpen, setInfoOpen] = useState(false);

    // The header changes height when the search row opens; sticky bars follow it.
    useLayoutEffect(() => {
        const el = hdrRef.current;
        if (!el) return;
        const measure = () => setHdrH(Math.round(el.getBoundingClientRect().height));
        measure();
        if (!window.ResizeObserver) return;
        const ro = new ResizeObserver(measure);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    // The tab bar's 検索 tab opens this header's search row.
    useEffect(() => {
        const onOpen = (e: Event) => {
            (e as CustomEvent<{ handled: boolean }>).detail.handled = true;
            setSearchOpen(true);
            setPanelOpen(true);
            setSearchTab('rec');
            window.scrollTo(0, 0);
            window.setTimeout(() => inputRef.current?.focus(), 0);
        };
        window.addEventListener(OPEN_SEARCH_EVENT, onOpen);
        return () => window.removeEventListener(OPEN_SEARCH_EVENT, onOpen);
    }, []);

    // Tapping anywhere outside the search box closes its panel.
    useEffect(() => {
        if (!panelOpen) return;
        const onDown = (e: PointerEvent) => {
            if (searchRef.current && !searchRef.current.contains(e.target as Node)) setPanelOpen(false);
        };
        document.addEventListener('pointerdown', onDown);
        return () => document.removeEventListener('pointerdown', onDown);
    }, [panelOpen]);

    useEffect(() => {
        if (!menuOpen) return;
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false); };
        document.addEventListener('keydown', onKey);
        return () => {
            document.body.style.overflow = prev;
            document.removeEventListener('keydown', onKey);
        };
    }, [menuOpen]);

    // Search suggestions only load once the user opens the search box.
    const { data: products = [] } = useQuery<SearchProduct[]>({
        queryKey: ['headerSearch', 'products'],
        enabled: panelOpen,
        staleTime: 1000 * 60 * 5,
        queryFn: async () => {
            const data = await api.products.list();
            if (!Array.isArray(data)) return [];
            return data
                .filter((p: { status?: string }) => p.status === 'active' || !p.status)
                .map((p: { id: string; name: string; category?: string; duration?: string; price?: number; pricingOptions?: unknown; tags?: string[]; mainImages?: string[] }) => ({
                    id: p.id,
                    name: (p.name || '').trim(),
                    category: p.category || '',
                    duration: p.duration || '',
                    fare: tourFare(p),
                    tags: Array.isArray(p.tags) ? p.tags : [],
                    image: p.mainImages?.[0] || '',
                }));
        },
    });

    const q = text.trim();
    const fix = FIXES[q.toLowerCase()] || '';
    const results = useMemo(() => {
        const toks = tokens(fix || q);
        return toks.length ? products.filter((p) => toks.every((k) => `${p.name} ${p.category} ${p.duration} ${p.tags.join(' ')}`.toLowerCase().includes(k))) : [];
    }, [products, q, fix]);

    const go = (to: string) => {
        setMenuOpen(false);
        setDestOpen(false);
        setPanelOpen(false);
        setSearchOpen(false);
        navigate(to);
        window.scrollTo(0, 0);
    };

    const runSearch = (raw: string) => {
        const word = raw.trim();
        if (!word) return;
        const next = [word, ...recent.filter((x) => x !== word)].slice(0, 6);
        setRecent(next);
        writeRecent(next);
        setText(word);
        go(`/products?q=${encodeURIComponent(word)}`);
    };

    const onSubmit = (e: FormEvent) => {
        e.preventDefault();
        runSearch(fix || text);
    };

    const goBack = () => {
        if (onBack) onBack();
        else if (window.history.length > 1) navigate(-1);
        else go('/');
    };

    const logout = async () => {
        try {
            await api.auth.logout();
        } catch {
            // ignore
        }
        queryClient.removeQueries({ queryKey: ['authMe'] });
        queryClient.removeQueries({ queryKey: ['myPage'] });
        queryClient.removeQueries({ queryKey: ['wishlistIds'] });
        go('/');
    };

    const stickyTop = hdrH - 1 + (title !== undefined ? BACK_BAR_H : 0);
    const shell = useMemo(() => ({ stickyTop }), [stickyTop]);
    const avatar = me?.avatarUrl || me?.image;
    const displayName = me?.name || me?.email?.split('@')[0] || 'お客様';
    const showNavRow = home;

    const iconBtn = { width: 44, height: 44, border: 'none', background: 'transparent', color: SEED.color.gray900, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, cursor: 'pointer', position: 'relative' } as const;

    return (
        <MobileShellContext.Provider value={shell}>
            <style>{SHELL_CSS}</style>
            <div data-mw-actionbar={bottomBar ? '' : undefined} style={{ position: 'relative', minHeight: '100dvh', display: 'flex', flexDirection: 'column', background: SEED.color.gray00, color: SEED.color.gray900, fontFamily: SEED.font, WebkitFontSmoothing: 'antialiased' }}>
                {/* Add to home screen strip (2026-12-03) — above the sticky header, so it scrolls away. */}
                <AppInstallBanner />
                <header ref={hdrRef} style={{ position: 'sticky', top: 0, zIndex: 20, background: SEED.color.gray00, borderBottom: showNavRow ? 'none' : `1px solid ${SEED.color.gray200}` }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 56, padding: '0 8px 0 20px' }}>
                        <a
                            href="/"
                            onClick={(e) => { e.preventDefault(); go('/'); }}
                            aria-label="Milkyway Japan ホーム"
                            style={{ display: 'flex', alignItems: 'center', gap: 8, color: SEED.color.gray900, minWidth: 0, textDecoration: 'none' }}
                        >
                            <img src={logoSquare} alt="" width={34} height={34} style={{ width: 34, height: 34, objectFit: 'contain', flexShrink: 0 }} />
                            <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15, minWidth: 0 }}>
                                <span style={{ fontFamily: MW_FONT_EN, fontWeight: 700, fontSize: 15, letterSpacing: '-0.02em', whiteSpace: 'nowrap' }}>
                                    Milkyway<span style={{ color: SEED.color.mint500 }}> Japan</span>
                                </span>
                                <span style={{ fontSize: 10, color: SEED.color.gray600, whiteSpace: 'nowrap' }}>モンゴル旅行・モンゴルツアー専門</span>
                            </span>
                        </a>
                        <div style={{ display: 'flex' }}>
                            <button
                                type="button"
                                aria-label="検索"
                                aria-expanded={searchOpen}
                                onClick={() => {
                                    const next = !searchOpen;
                                    setSearchOpen(next);
                                    setPanelOpen(next);
                                    setSearchTab('rec');
                                    if (next) window.setTimeout(() => inputRef.current?.focus(), 0);
                                }}
                                style={iconBtn}
                            >
                                <SIcon d={searchOpen ? SI.close : SI.search} size={24} width={1.7} />
                            </button>
                            <a
                                href="/mypage/notifications"
                                aria-label={unreadCount > 0 ? `通知 ${unreadCount}件` : '通知'}
                                onClick={(e) => { e.preventDefault(); go(logged ? '/mypage/notifications' : '/login'); }}
                                style={iconBtn}
                            >
                                <SIcon d={SI.bell} size={24} />
                                {logged && unreadCount > 0 && (
                                    <span aria-hidden="true" style={{ position: 'absolute', top: 9, right: 9, width: 7, height: 7, borderRadius: 9999, background: SEED.color.mint500, border: `2px solid ${SEED.color.gray00}` }} />
                                )}
                            </a>
                            <button type="button" aria-label="メニュー" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)} style={iconBtn}>
                                <SIcon d={SI.menu} size={24} width={1.8} />
                            </button>
                        </div>
                    </div>

                    {searchOpen && (
                        <div ref={searchRef} style={{ position: 'relative', padding: '4px 20px 10px' }}>
                            <form onSubmit={onSubmit} role="search">
                                <label style={{ display: 'flex', alignItems: 'center', gap: 8, height: 44, padding: '0 6px 0 16px', borderRadius: 9999, background: SEED.color.gray100 }}>
                                    <span className="sr-only">ツアーを検索</span>
                                    <input
                                        ref={inputRef}
                                        type="search"
                                        value={text}
                                        onChange={(e) => { setText(e.target.value); setPanelOpen(true); }}
                                        onFocus={() => setPanelOpen(true)}
                                        enterKeyHint="search"
                                        placeholder="冬の天の川ツアー、予約受付中です"
                                        autoComplete="off"
                                        style={{ flex: '1 1 auto', minWidth: 0, border: 'none', outline: 'none', background: 'transparent', fontFamily: 'inherit', fontSize: 16, color: SEED.color.gray900, padding: 0, boxShadow: 'none' }}
                                    />
                                    <button type="submit" aria-label="検索" style={{ width: 36, height: 36, border: 'none', background: 'transparent', color: SEED.color.gray900, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, cursor: 'pointer' }}>
                                        <SIcon d={SI.search} size={20} width={1.8} />
                                    </button>
                                </label>
                            </form>

                            {panelOpen && (
                                <div id="mw-search-panel" style={{ position: 'absolute', left: 20, right: 20, top: 56, zIndex: 25, background: SEED.color.gray00, border: `1px solid ${SEED.color.gray200}`, borderRadius: SEED.radius.medium, boxShadow: '0 8px 24px rgba(0,0,0,0.12)', padding: q ? '16px 0 8px' : 0, maxHeight: '70vh', overflowY: 'auto' }}>
                                    {/* Empty box: the same panel as the PC header — おすすめキーワード / 最近の検索 tabs, then the 乗馬ツアー banner. */}
                                    {!q && (
                                        <>
                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px 0 16px', borderBottom: `1px solid ${SEED.color.gray200}` }}>
                                                <div role="tablist" style={{ display: 'flex', gap: 20 }}>
                                                    {([['rec', 'おすすめキーワード'], ['recent', '最近の検索']] as const).map(([k, label]) => {
                                                        const on = searchTab === k;
                                                        return (
                                                            <button
                                                                key={k}
                                                                type="button"
                                                                role="tab"
                                                                aria-selected={on}
                                                                onClick={() => setSearchTab(k)}
                                                                style={{ height: 48, padding: '0 2px', border: 'none', borderBottom: `2px solid ${on ? SEED.color.gray900 : 'transparent'}`, background: 'transparent', color: on ? SEED.color.gray900 : SEED.color.gray600, fontFamily: 'inherit', fontSize: 14, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}
                                                            >
                                                                {label}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                                <button type="button" aria-label="検索パネルを閉じる" onClick={() => setPanelOpen(false)} style={{ ...iconBtn, color: SEED.color.gray600 }}>
                                                    <SIcon d={SI.close} size={20} width={1.8} />
                                                </button>
                                            </div>
                                            <div style={{ padding: '16px 16px 16px' }}>
                                                {searchTab === 'rec' && (
                                                    <>
                                                        <p style={{ margin: '0 0 8px', fontSize: 15, fontWeight: 700, color: SEED.color.gray900 }}>今が旬のモンゴル旅行</p>
                                                        <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gridTemplateRows: 'repeat(4, auto)', gridAutoFlow: 'column', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: 16 }}>
                                                            {REC_KEYWORDS.map((w, i) => (
                                                                <li key={w}>
                                                                    <button type="button" onClick={() => runSearch(w)} style={KW_BTN}>
                                                                        <span style={{ width: 14, flex: 'none', fontWeight: 700 }}>{i + 1}</span>
                                                                        <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{w}</span>
                                                                    </button>
                                                                </li>
                                                            ))}
                                                        </ol>
                                                    </>
                                                )}
                                                {searchTab === 'recent' && recent.length === 0 && (
                                                    <p style={{ margin: 0, padding: '32px 0', textAlign: 'center', fontSize: 14, color: SEED.color.gray600 }}>最近の検索履歴はありません</p>
                                                )}
                                                {searchTab === 'recent' && recent.length > 0 && (
                                                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                                                        {recent.map((r) => (
                                                            <button key={r} type="button" onClick={() => runSearch(r)} style={KW_BTN}>
                                                                <SIcon d={SI.history} size={18} style={{ color: SEED.color.gray500, flex: 'none' }} />
                                                                <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r}</span>
                                                            </button>
                                                        ))}
                                                        <button
                                                            type="button"
                                                            onClick={() => { setRecent([]); writeRecent([]); }}
                                                            style={{ alignSelf: 'flex-end', minHeight: 40, border: 0, background: 'transparent', fontFamily: 'inherit', fontSize: 13, color: SEED.color.gray600, cursor: 'pointer' }}
                                                        >
                                                            すべて削除
                                                        </button>
                                                    </div>
                                                )}
                                                <a
                                                    href="/theme/horse-riding"
                                                    onClick={(e) => { e.preventDefault(); go('/theme/horse-riding'); }}
                                                    style={{ position: 'relative', display: 'block', marginTop: 16, height: 88, borderRadius: SEED.radius.medium, overflow: 'hidden', textDecoration: 'none' }}
                                                >
                                                    <img src={searchBanner} alt="草原を馬で駆ける旅行者たち" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                                                    <span style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0.2) 60%, rgba(0,0,0,0) 85%)' }} />
                                                    <span style={{ position: 'absolute', left: 16, top: 0, bottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 2, color: SEED.color.gray00 }}>
                                                        <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.9)' }}>草原を駆ける旅</span>
                                                        <span style={{ fontSize: 16, fontWeight: 700 }}>モンゴル乗馬ツアー</span>
                                                        <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.9)' }}>大草原を馬で駆け抜ける旅</span>
                                                    </span>
                                                </a>
                                            </div>
                                        </>
                                    )}
                                    {!!q && (
                                        <>
                                            {!!fix && (
                                                <button type="button" onClick={() => setText(fix)} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 6, padding: '0 16px 10px', border: 0, background: 'transparent', fontFamily: 'inherit', fontSize: 13, color: SEED.color.gray600, cursor: 'pointer', textAlign: 'left' }}>
                                                    もしかして：<strong style={{ color: SEED.color.mint700 }}>{fix}</strong>
                                                </button>
                                            )}
                                            {results.slice(0, 5).map((t) => (
                                                <button key={t.id} type="button" onClick={() => go(productPath(t.id))} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '8px 16px', border: 0, background: 'transparent', fontFamily: 'inherit', cursor: 'pointer', textAlign: 'left' }}>
                                                    <span style={{ width: 48, height: 48, borderRadius: 8, overflow: 'hidden', flexShrink: 0, background: SEED.color.gray100 }}>
                                                        {isUsableImage(t.image) && <img src={t.image} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
                                                    </span>
                                                    <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                                                        <span style={{ fontSize: 14, fontWeight: 700, color: SEED.color.gray900, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.name}</span>
                                                        {t.duration && <span style={{ fontSize: 12, color: SEED.color.gray600 }}>{t.duration}</span>}
                                                        {t.fare.price > 0 && <TourPrice fare={t.fare} size={14} small={12} />}
                                                    </span>
                                                </button>
                                            ))}
                                            {results.length === 0 && (
                                                <span style={{ display: 'block', padding: '12px 16px 16px', fontSize: 13, color: SEED.color.gray600 }}>「{q}」に一致するツアーは見つかりませんでした。</span>
                                            )}
                                            {results.length > 0 && (
                                                <button type="button" onClick={() => runSearch(fix || text)} style={{ width: 'calc(100% - 32px)', margin: '8px 16px 6px', height: 44, border: 0, borderRadius: 8, background: SEED.color.gray900, fontFamily: 'inherit', fontSize: 14, fontWeight: 700, color: SEED.color.gray00, cursor: 'pointer' }}>
                                                    「{q}」の検索結果 {results.length}件をすべて見る
                                                </button>
                                            )}
                                        </>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    {showNavRow && (
                        <nav aria-label="メインメニュー" className="sh-hscroll" style={{ display: 'flex', gap: 22, overflowX: 'auto', padding: '0 20px', borderBottom: `1px solid ${SEED.color.gray200}` }}>
                            {NAV_ROW.map((n) => {
                                const on = n.match(path);
                                return (
                                    <Fragment key={n.path}>
                                        <a
                                            href={n.path}
                                            aria-current={on ? 'page' : undefined}
                                            onClick={(e) => { e.preventDefault(); go(n.path); }}
                                            style={navTab(on)}
                                        >
                                            {n.label}
                                        </a>
                                        {n.path === '/products' && (
                                            <button type="button" aria-haspopup="dialog" aria-expanded={destOpen} onClick={() => setDestOpen(true)} style={{ ...navTab(DESTINATION_NAV.match(path)), gap: 2, background: 'transparent', padding: 0, fontFamily: 'inherit', cursor: 'pointer' }}>
                                                {DESTINATION_NAV.label}
                                                <SIcon d={SI.chevronDown} size={16} width={1.8} />
                                            </button>
                                        )}
                                    </Fragment>
                                );
                            })}
                            <a
                                href={PROMO_NAV.path}
                                aria-current={PROMO_NAV.match(path) ? 'page' : undefined}
                                onClick={(e) => { e.preventDefault(); go(PROMO_NAV.path); }}
                                style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', gap: 4, height: 44, borderBottom: `2px solid ${PROMO_NAV.match(path) ? SEED.color.gray900 : 'transparent'}`, color: SEED.color.gray900, fontSize: 15, fontWeight: 700, textDecoration: 'none', boxSizing: 'border-box', whiteSpace: 'nowrap' }}
                            >
                                {PROMO_NAV.label}
                                <span aria-label="お知らせ" style={{ width: 5, height: 5, borderRadius: 9999, background: SEED.color.mint500 }} />
                            </a>
                        </nav>
                    )}
                </header>

                {title !== undefined && (
                    <div style={{ position: 'sticky', top: hdrH - 1, zIndex: 10, background: 'rgba(255,255,255,0.97)', backdropFilter: 'blur(10px)', borderBottom: `1px solid ${SEED.color.gray200}`, display: 'grid', gridTemplateColumns: barActions ? '88px minmax(0,1fr) 88px' : '44px minmax(0,1fr) 44px', alignItems: 'center', padding: '2px 6px' }}>
                        <span style={{ display: 'flex' }}>
                            <button type="button" onClick={goBack} aria-label="戻る" style={BAR_BTN}>
                                <SIcon d="M15 5l-7 7 7 7" size={22} width={2} />
                            </button>
                            {barActions && (
                                <a href="/" onClick={(e) => { e.preventDefault(); go('/'); }} aria-label="ホーム" style={BAR_BTN}>
                                    <SIcon d={SI.home} size={22} width={1.8} />
                                </a>
                            )}
                        </span>
                        <span style={{ textAlign: 'center', fontSize: 16, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</span>
                        <span style={{ display: 'flex', justifyContent: 'flex-end' }}>{barActions}</span>
                    </div>
                )}

                <main style={{ flex: 1, minWidth: 0 }}>{children}</main>

                {(home || connect) && <ConnectSection compact />}

                {footer && (
                    <footer lang="ja" style={{ marginTop: home || connect ? 0 : 48, background: SEED.color.gray50, color: SEED.color.gray900, padding: '28px 20px 24px' }}>
                        <p style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                            <img src={logoSquare} alt="" width={24} height={24} style={{ width: 24, height: 24, objectFit: 'contain' }} />
                            <span style={{ fontFamily: MW_FONT_EN, fontWeight: 700, fontSize: 16, color: SEED.color.gray900 }}>
                                Milkyway<span style={{ color: SEED.color.mint500 }}> Japan</span>
                            </span>
                        </p>
                        <p style={{ margin: '4px 0 0', fontSize: 12, color: SEED.color.gray600 }}>日本語ガイドと巡る、モンゴル旅行専門の旅行会社</p>
                        <nav aria-labelledby="mw-foot-themes" style={{ marginTop: 18 }}>
                            <h2 id="mw-foot-themes" style={{ margin: 0, fontSize: 13, fontWeight: 700, color: SEED.color.gray900 }}>テーマで探す</h2>
                            <div style={{ display: 'flex', flexWrap: 'wrap', columnGap: 16 }}>
                                {FOOTER_THEMES.map((l) => (
                                    <a key={l.path} href={l.path} onClick={(e) => { e.preventDefault(); go(l.path); }} style={footLink}>{l.label}</a>
                                ))}
                            </div>
                        </nav>
                        <nav aria-label="フッターリンク" style={{ marginTop: 14, display: 'flex', flexWrap: 'wrap', columnGap: 16 }}>
                            {FOOT_LINKS.map((l) =>
                                l.href ? (
                                    <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" style={footLink}>{l.label}</a>
                                ) : (
                                    <a key={l.label} href={l.path} onClick={(e) => { e.preventDefault(); if (l.path) go(l.path); }} style={footLink}>{l.label}</a>
                                ),
                            )}
                        </nav>
                        <div style={{ marginTop: 12, borderTop: `1px solid ${SEED.color.gray200}` }}>
                            <button
                                type="button"
                                aria-expanded={infoOpen}
                                onClick={() => setInfoOpen((v) => !v)}
                                style={{ width: '100%', minHeight: 44, padding: 0, border: 'none', background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: SEED.color.gray700, fontFamily: 'inherit', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
                            >
                                事業者情報
                                <SIcon d={infoOpen ? SI.chevronUp : SI.chevronDown} size={18} width={1.8} />
                            </button>
                            {infoOpen && (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: '4px 0 8px', fontSize: 11, lineHeight: 1.7, color: SEED.color.gray600 }}>
                                    <div>
                                        <p style={infoHead}><MongoliaFlag height={10} />モンゴル本社</p>
                                        <p style={{ margin: 0 }}>Mongolia Milky Way（SUUN ZAM）· 代表 Davaasuren Bilguun</p>
                                        <p style={{ margin: 0 }}>事業者登録番号 9011640064 · 観光事業登録番号 6124313</p>
                                        <p style={{ margin: 0 }}>電話 +976 9594 5838 · +976 8010 7766</p>
                                        <p style={{ margin: 0 }}>ウランバートル市バヤンズルフ区第13ホロー DACOセンター3階306号</p>
                                    </div>
                                    <div>
                                        <p style={infoHead}><KoreaFlag height={10} />韓国代理店</p>
                                        <p style={{ margin: 0 }}>Hello Bolor · 代表 Davaasuren Bolor</p>
                                        <p style={{ margin: 0 }}>事業者登録番号 730-54-00614</p>
                                        <p style={{ margin: 0 }}>通信販売業申告 第2022-ソウル中浪-1776号</p>
                                        <p style={{ margin: 0 }}>メール bolor1@hanmail.net</p>
                                    </div>
                                </div>
                            )}
                        </div>
                        <div style={{ paddingTop: 12, borderTop: `1px solid ${SEED.color.gray200}`, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                            <p style={{ margin: 0, fontSize: 11, color: SEED.color.gray600 }}>© 2026 Mongolia Milky Way.</p>
                            <nav aria-label="規約" style={{ display: 'flex', gap: 14, fontSize: 12 }}>
                                <a href="/terms-of-service" onClick={(e) => { e.preventDefault(); go('/terms-of-service'); }} style={{ color: SEED.color.gray700, textDecoration: 'none' }}>利用規約</a>
                                <a href="/privacy-policy" onClick={(e) => { e.preventDefault(); go('/privacy-policy'); }} style={{ color: SEED.color.gray900, fontWeight: 700, textDecoration: 'none' }}>プライバシーポリシー</a>
                            </nav>
                        </div>
                    </footer>
                )}

                {bottomBar}

                {!bottomBar && tabBar && <MobileTabBar />}

                <BottomSheet open={destOpen} onClose={() => setDestOpen(false)} title={DESTINATION_NAV.label}>
                    <nav aria-label={DESTINATION_NAV.label}>
                        <DestinationRows path={path} go={go} pad={0} />
                    </nav>
                </BottomSheet>

                {menuOpen && (
                    <div lang="ja" role="dialog" aria-modal="true" aria-label="メニュー" data-mw-overlay="" style={{ position: 'fixed', inset: 0, zIndex: 10000, background: SEED.color.gray00, color: SEED.color.gray900, fontFamily: SEED.font, display: 'flex', flexDirection: 'column', overflowY: 'auto' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 56, padding: '0 8px 0 20px', borderBottom: `1px solid ${SEED.color.gray200}` }}>
                            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: SEED.color.gray900 }}>メニュー</h2>
                            <button type="button" aria-label="メニューを閉じる" onClick={() => setMenuOpen(false)} style={iconBtn}>
                                <SIcon d={SI.close} size={24} width={1.8} />
                            </button>
                        </div>

                        <section aria-label="マイアカウント" style={{ padding: '20px 20px 0' }}>
                            {logged ? (
                                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                    <span style={{ width: 40, height: 40, borderRadius: 9999, overflow: 'hidden', flexShrink: 0, background: SEED.color.gray100, color: SEED.color.gray700, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, fontWeight: 700 }}>
                                        {avatar ? <img src={avatar} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : displayName.slice(0, 1).toUpperCase()}
                                    </span>
                                    <a href="/mypage" onClick={(e) => { e.preventDefault(); go('/mypage'); }} style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2, textDecoration: 'none' }}>
                                        <span style={{ fontSize: 17, fontWeight: 700, color: SEED.color.gray900, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{displayName}さん</span>
                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, fontSize: 13, color: SEED.color.gray600 }}>
                                            マイページ<SIcon d={SI.chevronRight} size={14} width={2} />
                                        </span>
                                    </a>
                                    <button type="button" onClick={logout} style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, border: 0, background: 'transparent', padding: 0, fontFamily: 'inherit', fontSize: 13, color: SEED.color.gray600, textDecoration: 'underline', textUnderlineOffset: 3, cursor: 'pointer' }}>
                                        ログアウト
                                    </button>
                                </div>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                        <p style={{ margin: 0, fontSize: 18, fontWeight: 700, lineHeight: 1.4, color: SEED.color.gray900 }}>ログインして、モンゴル旅行の準備を始めましょう</p>
                                        <p style={{ margin: 0, fontSize: 13, color: SEED.color.gray600 }}>予約履歴やお気に入りのツアーをまとめて確認できます</p>
                                    </div>
                                    <div style={{ display: 'flex', gap: 8 }}>
                                        <BoxButtonLink href="/login" onClick={(e) => { e.preventDefault(); go('/login'); }} style={{ flex: '1 1 0' }}>ログイン</BoxButtonLink>
                                        <BoxButtonLink href="/login" variant="tertiary" onClick={(e) => { e.preventDefault(); go('/login'); }} style={{ flex: '1 1 0' }}>新規会員登録</BoxButtonLink>
                                    </div>
                                </div>
                            )}
                            <nav aria-label="わたしの旅" style={{ marginTop: 16, display: 'flex', borderRadius: SEED.radius.medium, background: SEED.color.gray50 }}>
                                {MY_TRIP.map((m) => (
                                    <a
                                        key={m.path}
                                        href={m.path}
                                        onClick={(e) => { e.preventDefault(); go(logged ? m.path : '/login'); }}
                                        style={{ flex: '1 1 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: '14px 0', color: SEED.color.gray900, fontSize: 12, textDecoration: 'none' }}
                                    >
                                        <SIcon d={m.icon} size={22} />
                                        {m.label}
                                    </a>
                                ))}
                            </nav>
                        </section>

                        <section aria-label="メニュー一覧" style={{ paddingTop: 28 }}>
                            <p style={sectionLabel}>MENU</p>
                            <div style={{ margin: '0 20px', display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1, background: SEED.color.gray200, border: `1px solid ${SEED.color.gray200}`, borderRadius: SEED.radius.medium, overflow: 'hidden' }}>
                                {MENU_GRID.map((m) => (
                                    <div key={m.path} style={{ background: SEED.color.gray00 }}>
                                        <a
                                            href={m.path}
                                            onClick={(e) => { e.preventDefault(); go(m.path); }}
                                            style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, height: 88, color: SEED.color.gray900, fontSize: 13, fontWeight: 700, textDecoration: 'none' }}
                                        >
                                            <SIcon d={m.icon} size={26} width={1.5} />
                                            {m.label}
                                            {m.tag && <span style={{ position: 'absolute', right: 8, top: 8, fontSize: 10, fontWeight: 700, color: SEED.color.gray600 }}>{m.tag}</span>}
                                            {m.dot && <span aria-label="お知らせ" style={{ position: 'absolute', right: 12, top: 10, width: 6, height: 6, borderRadius: 9999, background: SEED.color.mint500 }} />}
                                        </a>
                                    </div>
                                ))}
                            </div>
                        </section>

                        <section aria-label={DESTINATION_NAV.label} style={{ paddingTop: 28 }}>
                            <p style={sectionLabel}>{DESTINATION_NAV.label}</p>
                            <DestinationRows path={path} go={go} />
                        </section>

                        <section aria-label="サポート" style={{ paddingTop: 28 }}>
                            <p style={sectionLabel}>SUPPORT</p>
                            <div style={{ display: 'flex', flexDirection: 'column' }}>
                                {([['通知', SI.bell, logged ? '/mypage/notifications' : '/login', logged ? unreadCount : 0], ['よくある質問', SI.faq, '/faq', 0], ['お問い合わせ', SI.mail, '/contact', 0]] as const).map(([label, icon, to, badge]) => (
                                    <a key={label} href={to} onClick={(e) => { e.preventDefault(); go(to); }} style={{ display: 'flex', alignItems: 'center', gap: 14, minHeight: 52, padding: '0 20px', color: SEED.color.gray900, fontSize: 15, textDecoration: 'none' }}>
                                        <span style={{ display: 'flex', color: SEED.color.gray700 }}><SIcon d={icon} size={22} /></span>
                                        <span style={{ flex: '1 1 auto' }}>{label}</span>
                                        {badge > 0 && (
                                            <span style={{ minWidth: 20, height: 20, padding: '0 6px', boxSizing: 'border-box', borderRadius: 9999, background: SEED.color.gray900, color: SEED.color.gray00, fontSize: 11, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                                                {badge > 99 ? '99+' : badge}
                                            </span>
                                        )}
                                        <span style={{ display: 'flex', color: SEED.color.gray500 }}><SIcon d={SI.chevronRight} size={18} width={1.8} /></span>
                                    </a>
                                ))}
                            </div>
                        </section>

                        <section aria-label="お問い合わせ" style={{ margin: '24px 20px 0' }}>
                            <div style={{ display: 'flex', gap: 10 }}>
                                {[
                                    { img: steppeImg, alt: '草原の風景', title: 'CONTACT US', body: 'ご予約・ご相談は\nLINEでかんたんに', cta: 'LINEで相談', href: LINE_URL },
                                    { img: desertImg, alt: 'ミニ砂漠の風景', title: 'オーダーメイド旅行', body: 'モンゴル旅行の手配、\nまだ自分でしていますか？', cta: 'プランを見る', href: '/custom-estimate' },
                                ].map((c) => {
                                    const ext = c.href.startsWith('http');
                                    return (
                                        <div key={c.title} style={{ position: 'relative', flex: '1 1 0', minWidth: 0, height: 176, borderRadius: SEED.radius.medium, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
                                            <img src={c.img} alt={c.alt} loading="lazy" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                                            <span style={{ position: 'absolute', inset: 0, background: 'rgba(23,23,26,0.48)' }} />
                                            <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: '14px 10px', color: SEED.color.gray00 }}>
                                                <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: SEED.color.gray00, whiteSpace: 'nowrap' }}>{c.title}</h3>
                                                <p style={{ margin: 0, fontSize: 11, lineHeight: 1.5, color: 'rgba(255,255,255,0.92)', whiteSpace: 'pre-line' }}>{c.body}</p>
                                                <a
                                                    href={c.href}
                                                    target={ext ? '_blank' : undefined}
                                                    rel={ext ? 'noopener noreferrer' : undefined}
                                                    onClick={ext ? undefined : (e) => { e.preventDefault(); go(c.href); }}
                                                    style={{ marginTop: 6, display: 'inline-flex', alignItems: 'center', gap: 5, height: 32, padding: '0 10px', border: '1px solid rgba(255,255,255,0.85)', borderRadius: 6, color: SEED.color.gray00, fontSize: 12, fontWeight: 700, textDecoration: 'none', whiteSpace: 'nowrap' }}
                                                >
                                                    {ext && <SIcon d={SI.line} size={14} width={2} />}
                                                    {c.cta}
                                                    {!ext && <SIcon d={SI.arrowRight} size={12} width={2.2} />}
                                                </a>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>

                        <a href={LINE_URL} target="_blank" rel="noopener noreferrer" style={{ margin: '16px 20px 32px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44, color: SEED.color.gray700, fontSize: 13, textDecoration: 'none' }}>
                            <SIcon d={SI.line} size={18} width={1.8} />
                            <strong style={{ color: SEED.color.gray900 }}>LINE公式アカウント</strong>からお問い合わせ
                            <SIcon d={SI.chevronRight} size={14} width={2} />
                        </a>
                    </div>
                )}
            </div>
        </MobileShellContext.Provider>
    );
}

/** 目的地別ツアー の一覧（シートと全体メニューで共用） */
function DestinationRows({ path, go, pad = 20 }: { path: string; go: (to: string) => void; pad?: number }) {
    return (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
            {[...DESTINATION_NAV.items, DESTINATION_NAV.all].map((d) => {
                const on = d.path === path && d !== DESTINATION_NAV.all;
                return (
                    <a key={d.path} href={d.path} aria-current={on ? 'page' : undefined} onClick={(e) => { e.preventDefault(); go(d.path); }} style={{ display: 'flex', alignItems: 'center', minHeight: 52, padding: `0 ${pad}px`, color: on ? SEED.color.mint700 : SEED.color.gray900, fontSize: 15, fontWeight: on ? 700 : 400, textDecoration: 'none' }}>
                        <span style={{ flex: '1 1 auto' }}>{d.label}</span>
                        <span style={{ display: 'flex', color: SEED.color.gray500 }}><SIcon d={SI.chevronRight} size={18} width={1.8} /></span>
                    </a>
                );
            })}
        </div>
    );
}

const navTab = (on: boolean): CSSProperties => ({ flex: 'none', display: 'inline-flex', alignItems: 'center', height: 44, border: 0, borderBottom: `2px solid ${on ? SEED.color.gray900 : 'transparent'}`, color: on ? SEED.color.gray900 : SEED.color.gray700, fontSize: 15, fontWeight: on ? 700 : 400, textDecoration: 'none', boxSizing: 'border-box', whiteSpace: 'nowrap' });
const footLink = { display: 'inline-flex', alignItems: 'center', minHeight: 36, color: SEED.color.gray700, fontSize: 13, textDecoration: 'none' } as const;
const infoHead = { margin: '0 0 2px', display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: SEED.color.gray900 } as const;
const sectionLabel = { margin: '0 0 10px', padding: '0 20px', fontSize: 12, fontWeight: 700, letterSpacing: '0.04em', color: SEED.color.gray600 } as const;
