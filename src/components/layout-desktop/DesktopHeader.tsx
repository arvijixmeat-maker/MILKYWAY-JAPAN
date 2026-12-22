import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import logoSquare from '../../assets/new_logo_2026_144.png';
import searchBanner from '../../assets/common/search-horse.jpg';
import { api } from '../../lib/api';
import { useWishlist } from '../../hooks/useWishlist';
import { useProductCategories } from '../../hooks/useProductCategories';
import { useNotification } from '../../contexts/NotificationContext';
import { useMe } from '../mypage-desktop/useMyPageData';
import { MW_FONT_EN, isUsableImage } from '../desktop-primitives/mwTokens';
import { MAIN_NAV, PROMO_NAV, REC_KEYWORDS, SHELL_CSS, SI, TICKER_WORDS } from '../common-shell/seed';
import { SIcon } from '../common-shell/ShellIcons';
import { DestinationDropdown } from './DestinationDropdown';
import { tourFare, type TourFare } from '../../lib/tourFare';
import { TourPrice } from '../tour-card/TourPrice';
import { SEED } from '../../design-system';
import { productPath } from '../../lib/tourPath';
import { categoryPath } from '../../lib/categoryThemes';

const RECENT_KEY = 'mw_recent_searches';

interface SearchProduct {
    id: string;
    name: string;
    category: string;
    duration: string;
    fare: TourFare;
    tags: string[];
    image: string;
}

interface SearchMagazine {
    id: string;
    title: string;
    description: string;
    category: string;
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

const tokens = (q: string) => q.split(/[\s\u3000]+/).filter(Boolean);

const ROW: CSSProperties = { maxWidth: 1120, margin: '0 auto', paddingLeft: 32, paddingRight: 32, boxSizing: 'border-box' };

/** PC site header (Claude Design 「홈·공통」): logo, search, keyword ticker, account icons, then the sticky nav row. */
export function DesktopHeader() {
    const navigate = useNavigate();
    const location = useLocation();
    const path = location.pathname;
    const wishlist = useWishlist();
    const { unreadCount } = useNotification();
    const { data: me } = useMe();
    const inputRef = useRef<HTMLInputElement>(null);
    const boxRef = useRef<HTMLFormElement>(null);

    const [text, setText] = useState('');
    const [open, setOpen] = useState(false);
    const [tab, setTab] = useState<'rec' | 'recent'>('rec');
    const [recent, setRecent] = useState<string[]>(readRecent);
    const [menuOpen, setMenuOpen] = useState(false);

    // Close the full menu and the search panel whenever the route changes.
    useEffect(() => {
        setMenuOpen(false);
        setOpen(false);
    }, [path]);

    // Clicking anywhere outside the search box closes its panel.
    useEffect(() => {
        if (!open) return;
        const onDown = (e: PointerEvent) => {
            if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
        };
        document.addEventListener('pointerdown', onDown);
        return () => document.removeEventListener('pointerdown', onDown);
    }, [open]);

    // Search suggestions only load once the user opens the search box.
    const { data: products = [] } = useQuery<SearchProduct[]>({
        queryKey: ['headerSearch', 'products'],
        enabled: open,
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

    const { data: magazines = [] } = useQuery<SearchMagazine[]>({
        queryKey: ['headerSearch', 'magazines'],
        enabled: open,
        staleTime: 1000 * 60 * 5,
        queryFn: async () => {
            const data = await api.magazines.list();
            if (!Array.isArray(data)) return [];
            return data
                .filter((m: { is_active?: unknown; is_published?: unknown }) => m.is_active || m.is_published)
                .map((m: { id: string; title?: string; subtitle?: string; description?: string; category?: string }) => ({
                    id: m.id,
                    title: m.title || '',
                    description: m.subtitle || m.description || '',
                    category: m.category || '',
                }));
        },
    });

    const categories = useProductCategories(menuOpen);

    const q = text.trim();
    const toks = tokens(q);
    const hitTours = useMemo(
        () => (toks.length ? products.filter((p) => toks.every((k) => `${p.name} ${p.category} ${p.duration} ${p.tags.join(' ')}`.includes(k))).slice(0, 5) : []),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [products, q],
    );
    const hitArticles = useMemo(
        () => (toks.length ? magazines.filter((m) => toks.every((k) => `${m.title} ${m.description} ${m.category}`.includes(k))).slice(0, 3) : []),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [magazines, q],
    );

    const closeSearch = () => {
        setOpen(false);
        inputRef.current?.blur();
    };

    const search = (raw: string) => {
        const word = raw.trim();
        if (!word) return;
        const next = [word, ...recent.filter((x) => x !== word)].slice(0, 6);
        setRecent(next);
        writeRecent(next);
        setText(word);
        closeSearch();
        navigate(`/products?q=${encodeURIComponent(word)}`);
    };

    const onSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (q) search(q);
        else inputRef.current?.focus();
    };

    const onConsult = () => {
        if (typeof window.openChannelTalk === 'function') window.openChannelTalk();
        else navigate('/contact');
    };

    const go = (to: string) => {
        setMenuOpen(false);
        navigate(to);
    };

    const menu: { en: string; title: string; items: { label: string; onClick: () => void }[] }[] = [
        {
            en: 'TOURS',
            title: 'ツアー・旅行商品',
            items: [{ label: 'ツアー一覧', onClick: () => go('/products') }, ...categories.map((c) => ({ label: c.name, onClick: () => go(categoryPath(c.id)) }))],
        },
        {
            en: 'GUIDE',
            title: '旅の情報',
            items: [
                { label: '特集', onClick: () => go('/promotions') },
                { label: '旅行ガイド', onClick: () => go('/travel-guide') },
                { label: '口コミ', onClick: () => go('/reviews') },
                { label: '旅仲間募集', onClick: () => go('/travel-mates') },
                { label: '会社概要', onClick: () => go('/about') },
            ],
        },
        {
            en: 'SUPPORT',
            title: 'サポート',
            items: [
                { label: 'お見積もり', onClick: () => go('/custom-estimate') },
                { label: '予約履歴の確認', onClick: () => go('/mypage/reservations') },
                { label: 'よくある質問', onClick: () => go('/faq') },
                { label: 'お問い合わせ', onClick: () => { setMenuOpen(false); onConsult(); } },
            ],
        },
    ];

    const ticker = [...TICKER_WORDS, TICKER_WORDS[0]];
    const recentOn = tab === 'recent';

    return (
        // display: contents — 이 div 가 sticky 메뉴 줄의 부모가 되면 헤더 높이만큼만 붙어 있다가 같이 밀려 올라간다.
        // 상자를 없애 메뉴 줄이 페이지 전체(DesktopLayout)에 붙게 한다(상품 상세의 목차 줄 top=MW_STICKY_TOP 이 이걸 전제).
        <div style={{ display: 'contents', fontFamily: SEED.font, color: SEED.color.gray900 }}>
            <style>{SHELL_CSS}</style>
            <div style={{ background: SEED.color.gray00 }}>
                <div style={{ ...ROW, minHeight: 84, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 24px' }}>
                    <a
                        href="/"
                        onClick={(e) => { e.preventDefault(); navigate('/'); }}
                        style={{ display: 'flex', alignItems: 'center', gap: 10, color: SEED.color.gray900, flexShrink: 0, textDecoration: 'none' }}
                    >
                        <img src={logoSquare} alt="Milkyway Japan" width={44} height={44} style={{ width: 44, height: 44, objectFit: 'contain' }} />
                        <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                            <span style={{ fontFamily: MW_FONT_EN, fontWeight: 700, fontSize: 19, lineHeight: 1.2, letterSpacing: '-0.01em', color: SEED.color.gray900 }}>
                                Milkyway<span style={{ color: SEED.color.mint500 }}> Japan</span>
                            </span>
                            <span style={{ fontSize: 12, color: SEED.color.gray600 }}>モンゴル旅行・モンゴルツアー専門</span>
                        </span>
                    </a>

                    <form ref={boxRef} role="search" onSubmit={onSubmit} style={{ position: 'relative', flex: '1 1 280px', maxWidth: 400 }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 10, height: 46, padding: '0 6px 0 20px', borderRadius: 9999, background: SEED.color.gray100 }}>
                            <span className="sr-only">ツアーを検索</span>
                            <input
                                ref={inputRef}
                                type="search"
                                value={text}
                                onChange={(e) => { setText(e.target.value); setOpen(true); }}
                                onFocus={() => setOpen(true)}
                                onClick={() => setOpen(true)}
                                onKeyDown={(e) => { if (e.key === 'Escape') closeSearch(); }}
                                aria-expanded={open}
                                aria-controls="sh-search-panel"
                                placeholder="冬の天の川ツアー、予約受付中です"
                                autoComplete="off"
                                style={{ flex: '1 1 auto', minWidth: 0, border: 'none', outline: 'none', background: 'transparent', fontFamily: 'inherit', fontSize: 15, color: SEED.color.gray900, padding: 0, boxShadow: 'none' }}
                            />
                            <button type="submit" aria-label="検索" style={{ width: 40, height: 40, border: 'none', background: 'transparent', color: SEED.color.gray900, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}>
                                <SIcon d={SI.search} size={22} width={1.8} />
                            </button>
                        </label>

                        {open && (
                            <div
                                id="sh-search-panel"
                                style={{ position: 'absolute', left: -8, top: 54, zIndex: 60, width: 560, maxWidth: 'calc(100vw - 32px)', background: SEED.color.gray00, border: `1px solid ${SEED.color.gray200}`, borderRadius: SEED.radius.medium, boxShadow: '0 8px 24px rgba(0,0,0,0.12)', overflow: 'hidden' }}
                            >
                                {!q ? (
                                    <>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 24px', borderBottom: `1px solid ${SEED.color.gray200}` }}>
                                            <div role="tablist" style={{ display: 'flex', gap: 24 }}>
                                                {([['rec', 'おすすめキーワード'], ['recent', '最近の検索']] as const).map(([k, label]) => {
                                                    const on = tab === k;
                                                    return (
                                                        <button
                                                            key={k}
                                                            type="button"
                                                            role="tab"
                                                            aria-selected={on}
                                                            onClick={() => setTab(k)}
                                                            style={{ height: 52, padding: '0 4px', border: 'none', borderBottom: `2px solid ${on ? SEED.color.gray900 : 'transparent'}`, background: 'transparent', color: on ? SEED.color.gray900 : SEED.color.gray600, fontFamily: 'inherit', fontSize: 15, fontWeight: 700, cursor: 'pointer' }}
                                                        >
                                                            {label}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                            <button type="button" aria-label="検索パネルを閉じる" onClick={closeSearch} style={{ width: 44, height: 44, marginRight: -12, border: 'none', background: 'transparent', color: SEED.color.gray600, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}>
                                                <SIcon d={SI.close} size={20} width={1.8} />
                                            </button>
                                        </div>
                                        <div style={{ padding: 24 }}>
                                            {!recentOn && (
                                                <>
                                                    <p style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 700, color: SEED.color.gray900 }}>今が旬のモンゴル旅行</p>
                                                    <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gridTemplateRows: 'repeat(4, auto)', gridAutoFlow: 'column', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: 24 }}>
                                                        {REC_KEYWORDS.map((w, i) => (
                                                            <li key={w}>
                                                                <button type="button" onClick={() => search(w)} className="sh-link" style={kwBtn}>
                                                                    <span style={{ width: 14, fontSize: 15, fontWeight: 700, color: SEED.color.gray900 }}>{i + 1}</span>
                                                                    {w}
                                                                </button>
                                                            </li>
                                                        ))}
                                                    </ol>
                                                </>
                                            )}
                                            {recentOn && recent.length === 0 && (
                                                <p style={{ margin: 0, padding: '40px 0', textAlign: 'center', fontSize: 15, color: SEED.color.gray600 }}>最近の検索履歴はありません</p>
                                            )}
                                            {recentOn && recent.length > 0 && (
                                                <div style={{ display: 'flex', flexDirection: 'column' }}>
                                                    {recent.map((w) => (
                                                        <button key={w} type="button" onClick={() => search(w)} className="sh-link" style={kwBtn}>
                                                            <SIcon d={SI.history} size={18} style={{ color: SEED.color.gray500 }} />
                                                            {w}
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
                                                onClick={(e) => { e.preventDefault(); closeSearch(); navigate('/theme/horse-riding'); }}
                                                style={{ position: 'relative', display: 'block', marginTop: 20, height: 96, borderRadius: SEED.radius.medium, overflow: 'hidden', textDecoration: 'none' }}
                                            >
                                                <img src={searchBanner} alt="草原を馬で駆ける旅行者たち" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                                                <span style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0.2) 55%, rgba(0,0,0,0) 80%)' }} />
                                                <span style={{ position: 'absolute', left: 20, top: 0, bottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 4, color: SEED.color.gray00 }}>
                                                    <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.9)' }}>草原を駆ける旅</span>
                                                    <span style={{ fontSize: 18, fontWeight: 700 }}>モンゴル乗馬ツアー</span>
                                                    <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.9)' }}>大草原を馬で駆け抜ける旅</span>
                                                </span>
                                            </a>
                                        </div>
                                    </>
                                ) : (
                                    <div style={{ padding: '16px 16px 20px', display: 'flex', flexDirection: 'column', gap: 14, maxHeight: '70vh', overflowY: 'auto' }}>
                                        {hitTours.length > 0 && (
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                                <span style={dropLabel}>ツアー</span>
                                                {hitTours.map((t) => (
                                                    <HoverButton key={t.id} onClick={() => { closeSearch(); navigate(productPath(t.id)); }} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 8, borderRadius: SEED.radius.medium }}>
                                                        <span style={{ width: 48, height: 48, borderRadius: 8, flexShrink: 0, background: isUsableImage(t.image) ? `center/cover url(${t.image})` : SEED.color.gray100 }} />
                                                        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                                                            <span style={{ fontSize: 14, fontWeight: 700, color: SEED.color.gray900, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                                {t.duration ? `[${t.duration}] ` : ''}{t.name}
                                                            </span>
                                                            <span style={{ fontSize: 12, color: SEED.color.gray600 }}>{t.category}</span>
                                                        </span>
                                                        {t.fare.price > 0 && <span style={{ flexShrink: 0 }}><TourPrice fare={t.fare} size={14} small={12} end /></span>}
                                                    </HoverButton>
                                                ))}
                                            </div>
                                        )}
                                        {hitArticles.length > 0 && (
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: 2, paddingTop: 12, borderTop: `1px solid ${SEED.color.gray200}` }}>
                                                <span style={dropLabel}>旅行ガイド</span>
                                                {hitArticles.map((m) => (
                                                    <HoverButton key={m.id} onClick={() => { closeSearch(); navigate(`/travel-guide/${m.id}`); }} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: SEED.radius.medium, fontSize: 14, color: SEED.color.gray900 }}>
                                                        {m.category && <span style={{ fontSize: 11, fontWeight: 700, color: SEED.color.mint700, background: SEED.color.mint50, padding: '2px 8px', borderRadius: 999, flexShrink: 0 }}>{m.category}</span>}
                                                        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.title}</span>
                                                    </HoverButton>
                                                ))}
                                            </div>
                                        )}
                                        {hitTours.length === 0 && hitArticles.length === 0 && (
                                            <p style={{ margin: 0, padding: '8px 10px', fontSize: 14, color: SEED.color.gray600 }}>「{q}」に一致する候補はありません。</p>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => search(q)}
                                            style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 48, padding: '0 16px', border: 0, borderRadius: SEED.radius.medium, background: SEED.color.gray100, fontFamily: 'inherit', fontSize: 14, fontWeight: 700, color: SEED.color.gray900, cursor: 'pointer' }}
                                        >
                                            「{q}」でツアーを検索
                                            <SIcon d={SI.arrowRight} size={16} width={2} />
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </form>

                    <div className="mw-hide-narrow" style={{ flex: '0 1 200px', minWidth: 0, display: 'flex', alignItems: 'center', gap: 14 }}>
                        <span style={{ fontSize: 13, color: SEED.color.gray600, whiteSpace: 'nowrap' }}>おすすめキーワード</span>
                        <button
                            type="button"
                            aria-label="おすすめキーワードを見る"
                            onClick={() => { setTab('rec'); setOpen(true); inputRef.current?.focus(); }}
                            style={{ flex: '1 1 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, height: 44, border: 0, background: 'transparent', padding: 0, fontFamily: 'inherit', cursor: 'pointer' }}
                        >
                            <span style={{ display: 'block', height: 24, overflow: 'hidden' }}>
                                <span className="sh-kw-track" style={{ display: 'flex', flexDirection: 'column' }}>
                                    {ticker.map((w, i) => (
                                        <span key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, height: 24 }}>
                                            <span style={{ fontSize: 14, fontWeight: 700, color: SEED.color.mint700 }}>{i % TICKER_WORDS.length === 0 ? 'HOT' : i + 1}</span>
                                            <span style={{ fontSize: 14, color: SEED.color.gray900, whiteSpace: 'nowrap' }}>{w}</span>
                                        </span>
                                    ))}
                                </span>
                            </span>
                            <SIcon d={SI.chevronDown} size={18} width={1.8} style={{ color: SEED.color.gray500 }} />
                        </button>
                    </div>

                    <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <IconLink label="通知" icon={SI.bell} badge={me ? unreadCount : 0} onClick={() => navigate(me ? '/mypage/notifications' : '/login')} />
                        <IconLink label="お気に入り" icon={SI.heart} badge={wishlist.count} onClick={() => navigate('/mypage/wishlist')} />
                        <IconLink label={me ? 'マイページ' : 'ログイン'} icon={SI.user} onClick={() => navigate(me ? '/mypage' : '/login')} />
                        <IconLink label="予約確認" icon={SI.calendarCheck} onClick={() => navigate('/mypage/reservations')} />
                    </div>
                </div>
            </div>

            {/* Sticky nav row */}
            <header style={{ position: 'sticky', top: 0, zIndex: 50, background: SEED.color.gray00, borderBottom: `1px solid ${SEED.color.gray200}` }}>
                <div className="sh-nav-row" style={{ ...ROW, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
                    <nav aria-label="メインメニュー" className="sh-nav-main" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center' }}>
                        <button
                            type="button"
                            className="sh-nav-menu"
                            onClick={() => setMenuOpen((v) => !v)}
                            aria-expanded={menuOpen}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 10, height: 56, padding: 0, border: 'none', background: 'transparent', color: SEED.color.mint700, fontFamily: 'inherit', fontSize: 16, fontWeight: 700, cursor: 'pointer' }}
                        >
                            <SIcon d={menuOpen ? SI.close : SI.menu} size={24} width={2} />
                            メニュー
                        </button>
                        {MAIN_NAV.map((it) => (
                            <Fragment key={it.path}>
                                <NavLink href={it.path} on={it.match(path)} onClick={() => go(it.path)}>
                                    {it.label}
                                </NavLink>
                                {it.path === '/products' && <DestinationDropdown path={path} go={go} />}
                            </Fragment>
                        ))}
                    </nav>
                    <nav aria-label="サブメニュー" className="sh-nav-sub" style={{ display: 'flex', alignItems: 'center' }}>
                        <NavLink href={PROMO_NAV.path} on={PROMO_NAV.match(path)} onClick={() => go(PROMO_NAV.path)}>
                            <SIcon d={SI.gift} size={20} width={1.7} style={{ color: SEED.color.mint700 }} />
                            {PROMO_NAV.label}
                            <span aria-label="お知らせ" style={{ width: 6, height: 6, borderRadius: 9999, background: SEED.color.mint500 }} />
                        </NavLink>
                        <NavLink href="/contact" on={path.startsWith('/contact') || path === '/faq'} onClick={() => go('/contact')}>
                            <SIcon d={SI.headset} size={20} width={1.7} style={{ color: SEED.color.mint700 }} />
                            カスタマーセンター
                        </NavLink>
                    </nav>
                </div>

                {menuOpen && (
                    <div style={{ position: 'absolute', left: 0, right: 0, top: '100%', background: SEED.color.gray00, borderBottom: `1px solid ${SEED.color.gray200}`, boxShadow: '0 16px 32px rgba(0,0,0,0.08)' }}>
                        <div style={{ ...ROW, padding: '32px 32px 36px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 32 }}>
                            {menu.map((g) => (
                                <div key={g.en} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                                    <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.04em', color: SEED.color.gray600 }}>{g.en}</span>
                                    <span style={{ fontSize: 16, fontWeight: 700, color: SEED.color.gray900, marginBottom: 4 }}>{g.title}</span>
                                    {g.items.map((it) => (
                                        <button key={it.label} type="button" onClick={it.onClick} className="sh-link" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', fontFamily: 'inherit', fontSize: 14, color: SEED.color.gray700, textAlign: 'left' }}>
                                            {it.label}
                                        </button>
                                    ))}
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </header>
        </div>
    );
}

function NavLink({ href, on, onClick, children }: { href: string; on: boolean; onClick: () => void; children: ReactNode }) {
    return (
        <a
            href={href}
            className="sh-gnb"
            aria-current={on ? 'page' : undefined}
            onClick={(e) => { e.preventDefault(); onClick(); }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 56, color: SEED.color.gray900, fontSize: 16, fontWeight: 700, textDecoration: 'none', boxSizing: 'border-box', whiteSpace: 'nowrap' }}
        >
            {children}
        </a>
    );
}

function HoverButton({ children, onClick, style }: { children: ReactNode; onClick: () => void; style?: CSSProperties }) {
    return (
        <button
            type="button"
            onClick={onClick}
            style={{ border: 0, background: 'transparent', cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit', ...style }}
            onMouseEnter={(e) => (e.currentTarget.style.background = SEED.color.gray50)}
            onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
        >
            {children}
        </button>
    );
}

function IconLink({ label, icon, onClick, badge = 0 }: { label: string; icon: string; onClick: () => void; badge?: number }) {
    return (
        <button
            type="button"
            onClick={onClick}
            style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, minWidth: 56, color: SEED.color.gray900, fontSize: 12, background: 'none', border: 0, padding: 0, cursor: 'pointer', fontFamily: 'inherit' }}
        >
            <SIcon d={icon} size={26} width={1.5} />
            <span>{label}</span>
            {badge > 0 && (
                <span
                    style={{ position: 'absolute', top: -4, right: 8, minWidth: 18, height: 18, padding: '0 5px', boxSizing: 'border-box', borderRadius: 999, background: SEED.color.gray900, color: SEED.color.gray00, fontSize: 10, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                    {badge > 99 ? '99+' : badge}
                </span>
            )}
        </button>
    );
}

const dropLabel: CSSProperties = { fontSize: 12, fontWeight: 700, color: SEED.color.gray600, padding: '0 8px 4px' };
const kwBtn: CSSProperties = { display: 'flex', alignItems: 'center', gap: 14, width: '100%', minHeight: 40, padding: 0, border: 0, background: 'transparent', color: SEED.color.gray900, fontFamily: 'inherit', fontSize: 15, textAlign: 'left', cursor: 'pointer' };
