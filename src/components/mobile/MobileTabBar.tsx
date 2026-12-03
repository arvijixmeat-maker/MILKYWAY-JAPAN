import { useLocation, useNavigate } from 'react-router-dom';
import { useMe } from '../mypage-desktop/useMyPageData';
import { SI } from '../common-shell/seed';
import { SIcon } from '../common-shell/ShellIcons';
import { SEED } from '../../design-system';

/** Fired by the 検索 tab; MobileShell opens its header search and marks the event handled. */
export const OPEN_SEARCH_EVENT = 'mw:open-search';

type TabKey = 'home' | 'search' | 'reservations' | 'wishlist' | 'my';

const TABS: { key: TabKey; label: string; icon: string; path: string; match: (p: string) => boolean; auth?: boolean }[] = [
    { key: 'home', label: 'ホーム', icon: SI.home, path: '/', match: (p) => p === '/' },
    { key: 'search', label: '検索', icon: SI.search, path: '/products', match: (p) => p === '/products' },
    { key: 'reservations', label: '予約確認', icon: SI.calendarCheck, path: '/mypage/reservations', match: (p) => p.startsWith('/mypage/reservations'), auth: true },
    { key: 'wishlist', label: 'お気に入り', icon: SI.heart, path: '/mypage/wishlist', match: (p) => p.startsWith('/mypage/wishlist'), auth: true },
    {
        key: 'my',
        label: 'マイページ',
        icon: SI.user,
        path: '/mypage',
        match: (p) => p === '/mypage' || (p.startsWith('/mypage/') && !p.startsWith('/mypage/reservations') && !p.startsWith('/mypage/wishlist')) || p === '/login',
    },
];

const STICKY = { position: 'sticky', bottom: 0, width: '100%' } as const;
const FIXED = { position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)', width: '100%', maxWidth: 480 } as const;

/**
 * Bottom tab bar (Claude Design 「홈·공통」 HomeMobile). Inside MobileShell it is sticky at the end
 * of the page column; `fixed` pins it to the viewport for legacy screens that only swap their nav.
 */
export function MobileTabBar({ fixed = false }: { fixed?: boolean }) {
    const navigate = useNavigate();
    const path = useLocation().pathname;
    const { data: me } = useMe();
    const logged = !!me;

    const go = (to: string) => {
        navigate(to);
        window.scrollTo(0, 0);
    };

    const onTab = (t: (typeof TABS)[number]) => {
        if (t.key === 'search') {
            const detail = { handled: false };
            window.dispatchEvent(new CustomEvent(OPEN_SEARCH_EVENT, { detail }));
            if (!detail.handled) go(t.path);
            return;
        }
        go((t.auth || t.key === 'my') && !logged ? '/login' : t.path);
    };

    return (
        <nav
            aria-label="タブメニュー"
            style={{ ...(fixed ? FIXED : STICKY), zIndex: 30, boxSizing: 'border-box', display: 'flex', background: SEED.color.gray00, borderTop: `1px solid ${SEED.color.gray200}`, padding: '0 0 calc(8px + env(safe-area-inset-bottom))', fontFamily: SEED.font }}
        >
            {TABS.map((t) => {
                const on = t.match(path);
                return (
                    <a
                        key={t.key}
                        href={t.path}
                        aria-current={on ? 'page' : undefined}
                        onClick={(e) => { e.preventDefault(); onTab(t); }}
                        style={{ flex: '1 1 0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, height: 56, color: on ? SEED.color.gray900 : SEED.color.gray600, fontSize: 11, fontWeight: on ? 700 : 400, textDecoration: 'none', whiteSpace: 'nowrap' }}
                    >
                        <SIcon d={t.icon} size={24} width={on ? 1.9 : 1.6} />
                        <span>{t.label}</span>
                    </a>
                );
            })}
        </nav>
    );
}
