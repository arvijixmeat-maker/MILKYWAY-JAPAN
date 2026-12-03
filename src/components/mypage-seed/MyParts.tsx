import type { CSSProperties, ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { S, S_FONT } from '../common-shell/seed';
import { MPhoto } from '../mobile/mobileUi';
import { MobileShell } from '../mobile/MobileShell';
import { MI, MY_MENU, chipTone, displayName, menuItem, useMyGo, type MyKey, type MyModel } from './mySeed';

/* Shared pieces of the redesigned My Page (PC frame, chips, tabs, empty states, buttons). */

export function MIcon({ d, size = 20, width = 1.7, color = 'currentColor', style }: { d: string; size?: number; width?: number; color?: string; style?: CSSProperties }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0, display: 'block', ...style }}>
            <path d={d} />
        </svg>
    );
}

export function Chip({ label, tone = 'plain', small }: { label: string; tone?: Parameters<typeof chipTone>[0]; small?: boolean }) {
    return (
        <span style={{ ...chipTone(tone), height: 22, padding: '0 8px', borderRadius: 6, boxSizing: 'border-box', fontSize: small ? 11 : 12, fontWeight: 700, display: 'inline-flex', alignItems: 'center', whiteSpace: 'nowrap', flexShrink: 0 }}>
            {label}
        </span>
    );
}

/** Round count next to a menu item. */
export function CountPill({ n }: { n: number }) {
    return (
        <span style={{ marginLeft: 'auto', minWidth: 20, height: 20, padding: '0 6px', boxSizing: 'border-box', borderRadius: 9999, background: S.g100, color: S.g700, fontSize: 11, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
            {n}
        </span>
    );
}

/** Pill tablist (すべて / お支払い待ち …); scrolls sideways on phones. */
export function PillTabs<K extends string>({ items, value, onChange, pc, label }: {
    items: Array<{ key: K; label: string; count?: number }>;
    value: K;
    onChange: (k: K) => void;
    pc: boolean;
    label: string;
}) {
    return (
        <div
            role="tablist"
            aria-label={label}
            className="my-hscroll"
            style={pc ? { display: 'flex', gap: 6, flexWrap: 'wrap', margin: '20px 0 4px' } : { display: 'flex', gap: 6, padding: '12px 20px', overflowX: 'auto', background: S.white }}
        >
            {items.map((t) => {
                const on = t.key === value;
                return (
                    <button
                        key={t.key}
                        type="button"
                        role="tab"
                        aria-selected={on}
                        onClick={() => onChange(t.key)}
                        style={{
                            height: pc ? 36 : 34, padding: pc ? '0 14px' : '0 12px', borderRadius: 9999, flexShrink: 0, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap',
                            border: `1px solid ${on ? S.g900 : S.g200}`, background: on ? S.g900 : S.white, color: on ? S.white : S.g700,
                        }}
                    >
                        {t.label}
                        {t.count !== undefined && <span style={{ fontWeight: 500 }}> {t.count}</span>}
                    </button>
                );
            })}
        </div>
    );
}

/** Rounded photo box (MPhoto requests a size that fits). */
export function Thumb({ src, alt, w, h, r, sizes }: { src: string; alt: string; w: number | string; h: number | string; r: number; sizes?: string }) {
    return (
        <span style={{ position: 'relative', display: 'block', width: w, height: h, borderRadius: r, overflow: 'hidden', background: S.g100, flexShrink: 0 }}>
            <MPhoto src={src || undefined} alt={alt} sizes={sizes ?? `${typeof w === 'number' ? w * 2 : 240}px`} style={{ background: S.g100 }} />
        </span>
    );
}

const btnBase: CSSProperties = {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, boxSizing: 'border-box', borderRadius: 10, cursor: 'pointer',
    fontFamily: 'inherit', fontWeight: 700, textDecoration: 'none', whiteSpace: 'nowrap',
};

/** Seed BoxButton: primary = brand fill, tertiary = outlined. */
export function MyButton({ children, onClick, href, external, variant = 'primary', size = 'medium', full, disabled, style }: {
    children: ReactNode;
    onClick?: () => void;
    href?: string;
    external?: boolean;
    variant?: 'primary' | 'tertiary';
    size?: 'small' | 'medium' | 'large';
    full?: boolean;
    disabled?: boolean;
    style?: CSSProperties;
}) {
    const h = size === 'small' ? 36 : size === 'large' ? 52 : 44;
    const st: CSSProperties = {
        ...btnBase, height: h, padding: size === 'small' ? '0 14px' : '0 18px', fontSize: size === 'large' ? 15 : size === 'small' ? 13 : 14,
        width: full ? '100%' : undefined, borderRadius: size === 'large' ? 12 : 10,
        ...(variant === 'primary' ? { border: 0, background: S.brand500, color: S.white } : { border: `1px solid ${S.g300}`, background: S.white, color: S.g900 }),
        ...(disabled ? { background: S.g100, color: S.g500, border: 0, cursor: 'default' } : {}),
        ...style,
    };
    if (href && !disabled) {
        return (
            <a href={href} target={external ? '_blank' : undefined} rel={external ? 'noopener noreferrer' : undefined} onClick={onClick} style={st}>
                {children}
            </a>
        );
    }
    return (
        <button type="button" onClick={onClick} disabled={disabled} style={st}>
            {children}
        </button>
    );
}

/** Empty list: icon tile, title, one line and the next step. */
export function MyEmpty({ d, title, text, action, pc }: { d: string; title: string; text: ReactNode; action?: { label: string; onClick: () => void; d?: string }; pc: boolean }) {
    return (
        <div style={{ padding: pc ? '48px 20px 44px' : '56px 20px 48px', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
            <span style={{ width: pc ? 56 : 52, height: pc ? 56 : 52, borderRadius: 16, background: S.g50, color: S.g500, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <MIcon d={d} size={26} />
            </span>
            <p style={{ margin: '16px 0 0', fontSize: pc ? 16 : 15, fontWeight: 700, color: S.g900 }}>{title}</p>
            <p style={{ margin: '6px 0 0', fontSize: 13, lineHeight: 1.6, color: S.g600 }}>{text}</p>
            {action && (
                <MyButton onClick={action.onClick} style={{ marginTop: 20 }}>
                    {action.d && <MIcon d={action.d} size={16} width={2} />}
                    {action.label}
                </MyButton>
            )}
        </div>
    );
}

export function MyLoading() {
    return <div style={{ padding: '56px 0', textAlign: 'center', fontSize: 13, color: S.g500 }}>読み込み中…</div>;
}

/** Gray note box with the PayPal deposit message (and its button). */
export function DepositNote({ amount, pc, children }: { amount: string; pc: boolean; children?: ReactNode }) {
    return (
        <div style={{ marginTop: pc ? 14 : 12, padding: '12px 14px', borderRadius: 12, background: S.g50, display: 'flex', flexDirection: pc ? 'row' : 'column', alignItems: pc ? 'center' : 'stretch', gap: pc ? 12 : 10 }}>
            <span style={{ flex: 1, minWidth: 0, display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: pc ? 13 : 12, lineHeight: 1.6, color: S.g700 }}>
                <MIcon d={MI.wallet} size={18} color={S.g700} style={{ marginTop: 1 }} />
                <span>
                    予約金<strong style={{ color: S.g900 }}>{amount}</strong>をPayPalでお支払いください。
                    <span style={{ color: S.g500 }}> クレジットカードも利用可</span>
                </span>
            </span>
            {children}
        </div>
    );
}

/** Section card of the PC column (white, 16px radius, hairline). */
export function MyCard({ children, pad = '28px 28px 20px', style }: { children: ReactNode; pad?: string; style?: CSSProperties }) {
    return <section style={{ background: S.white, border: `1px solid ${S.g200}`, borderRadius: 16, padding: pad, boxSizing: 'border-box', ...style }}>{children}</section>;
}

/** Card head: title with count, one line of help and an optional button on the right. */
export function MyCardHead({ title, count, sub, action }: { title: string; count?: number; sub: string; action?: ReactNode }) {
    return (
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
            <div style={{ minWidth: 0 }}>
                <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: S.g900 }}>
                    {title}
                    {count !== undefined && <span style={{ color: S.g500 }}> {count}</span>}
                </h2>
                <p style={{ margin: '6px 0 0', fontSize: 13, lineHeight: 1.6, color: S.g600 }}>{sub}</p>
            </div>
            {action}
        </div>
    );
}

export function Avatar({ src, name, size }: { src?: string; name: string; size: number }) {
    return (
        <span style={{ width: size, height: size, borderRadius: '50%', overflow: 'hidden', flexShrink: 0, background: S.g100, color: S.g500, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {src ? <img src={src} alt={`${name}さんのプロフィール写真`} referrerPolicy="no-referrer" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <MIcon d={MI.user} size={size * 0.5} />}
        </span>
    );
}

const MY_CSS = `.my-hscroll{scrollbar-width:none}.my-hscroll::-webkit-scrollbar{display:none}
.my-nav:hover{background:${S.g50}}.my-nav[aria-current="page"]:hover{background:${S.g100}}
.my-row:hover .my-title{text-decoration:underline}`;

/** Sends signed-out visitors to the login screen (the routes are also behind AuthGuard). */
function useGate(m: MyModel) {
    const location = useLocation();
    if (m.meQuery.isPending || (!m.me && m.meQuery.isFetching)) return 'loading' as const;
    if (!m.me) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
    return null;
}

/**
 * PC frame: profile band (breadcrumb, avatar, stats) over the grouped side menu and the page column.
 * `bare` drops the band and menu and shows only the breadcrumb (the booking detail screen).
 */
export function MyPcFrame({ m, current, crumbs, bare, children }: { m: MyModel; current: MyKey; crumbs?: Array<{ label: string; path?: string }>; bare?: boolean; children: ReactNode }) {
    const go = useMyGo();
    const gate = useGate(m);
    if (gate === 'loading') return <div style={{ padding: 120, textAlign: 'center', fontSize: 14, color: S.g500, fontFamily: S_FONT }}>読み込み中…</div>;
    if (gate) return gate;
    const me = m.me!;
    const name = displayName(me);
    const here = menuItem(current);
    const trail = crumbs ?? (current === 'top' ? [{ label: 'マイページ' }] : [{ label: 'マイページ', path: '/mypage' }, { label: here.label }]);
    if (bare) {
        return (
            <div lang="ja" style={{ background: S.g50, fontFamily: S_FONT, color: S.g900 }}>
                <style>{MY_CSS}</style>
                <div style={{ maxWidth: 1180, margin: '0 auto', padding: '20px 32px 64px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 18 }}>
                    <Crumbs items={[{ label: 'ホーム', path: '/' }, ...trail]} />
                    {children}
                </div>
            </div>
        );
    }
    const stats = [
        { label: '予約', n: m.reservations.data?.length, path: '/mypage/reservations' },
        { label: '進行中', n: m.reservations.data ? m.active : undefined, path: '/mypage/reservations' },
        { label: 'お見積もり', n: m.quotes.length, path: '/mypage/estimates' },
        { label: 'お気に入り', n: m.wishItems.length, path: '/mypage/wishlist' },
    ];

    return (
        <div lang="ja" style={{ background: S.g50, fontFamily: S_FONT, color: S.g900 }}>
            <style>{MY_CSS}</style>
            <section aria-label="マイプロフィール" style={{ background: S.white, borderBottom: `1px solid ${S.g100}` }}>
                <div style={{ maxWidth: 1180, margin: '0 auto', padding: '20px 32px 28px', boxSizing: 'border-box' }}>
                    <Crumbs items={[{ label: 'ホーム', path: '/' }, ...trail]} />
                    <div style={{ marginTop: 22, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 32, flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 16, minWidth: 0 }}>
                            <Avatar src={me.avatarUrl || me.image} name={name} size={64} />
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                                <span style={{ fontSize: 20, fontWeight: 700 }}>{name}さん</span>
                                {me.email && <span style={{ fontSize: 13, color: S.g600, overflow: 'hidden', textOverflow: 'ellipsis' }}>{me.email}</span>}
                                <button type="button" onClick={m.logout} style={{ alignSelf: 'flex-start', padding: 0, border: 0, background: 'none', fontFamily: 'inherit', fontSize: 12, color: S.g500, cursor: 'pointer' }}>
                                    ログアウト
                                </button>
                            </div>
                        </div>
                        <div style={{ display: 'flex' }}>
                            {stats.map((s, i) => (
                                <a
                                    key={s.label}
                                    href={s.path}
                                    onClick={(e) => { e.preventDefault(); go(s.path); }}
                                    style={{ padding: '0 24px', display: 'flex', flexDirection: 'column', gap: 4, textDecoration: 'none', borderLeft: i ? `1px solid ${S.g100}` : 'none' }}
                                >
                                    <span style={{ fontSize: 13, color: S.g600 }}>{s.label}</span>
                                    <span style={{ fontSize: 24, fontWeight: 700, color: S.g900 }}>
                                        {s.n ?? '–'}
                                        <span style={{ fontSize: 14, fontWeight: 500, color: S.g600 }}> 件</span>
                                    </span>
                                </a>
                            ))}
                        </div>
                    </div>
                </div>
            </section>
            <div style={{ maxWidth: 1180, margin: '0 auto', padding: '32px 32px 64px', boxSizing: 'border-box', display: 'flex', gap: 32, alignItems: 'flex-start' }}>
                <nav aria-label="マイページメニュー" style={{ width: 220, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 22, position: 'sticky', top: 24 }}>
                    {MY_MENU.map((g) => (
                        <div key={g.group} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                            <p style={{ margin: '0 0 6px', padding: '0 12px', fontSize: 12, color: S.g500 }}>{g.group}</p>
                            {g.items.map((it) => {
                                const on = it.key === current;
                                const n = m.counts[it.key];
                                return (
                                    <a
                                        key={it.key}
                                        href={it.path}
                                        className="my-nav"
                                        aria-current={on ? 'page' : undefined}
                                        onClick={(e) => { e.preventDefault(); go(it.path); }}
                                        style={{ height: 42, padding: '0 12px', borderRadius: 10, display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, fontWeight: on ? 700 : 500, color: on ? S.g900 : S.g700, background: on ? S.g100 : 'transparent', textDecoration: 'none' }}
                                    >
                                        <MIcon d={it.d} size={18} />
                                        {it.label}
                                        {(it.key === 'bookings' || it.key === 'notices') && !!n && <CountPill n={n} />}
                                    </a>
                                );
                            })}
                        </div>
                    ))}
                </nav>
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>{children}</div>
            </div>
        </div>
    );
}

export function Crumbs({ items }: { items: Array<{ label: string; path?: string }> }) {
    const go = useMyGo();
    return (
        <nav aria-label="現在地" style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: S.g600, flexWrap: 'wrap' }}>
            {items.map((c, i) => (
                <span key={i} style={{ display: 'contents' }}>
                    {i > 0 && <span aria-hidden="true">›</span>}
                    {c.path ? (
                        <a href={c.path} onClick={(e) => { e.preventDefault(); go(c.path!); }} style={{ color: S.g600, textDecoration: 'none' }}>{c.label}</a>
                    ) : (
                        <span aria-current="page" style={{ color: S.g900, fontWeight: 700 }}>{c.label}</span>
                    )}
                </span>
            ))}
        </nav>
    );
}

/** Mobile frame: the site shell with a back bar titled after the screen. */
export function MyMobileFrame({ m, title, back = '/mypage', bottomBar, children }: { m: MyModel; title: string | null; back?: string | null; bottomBar?: ReactNode; children: ReactNode }) {
    const go = useMyGo();
    const gate = useGate(m);
    return (
        <MobileShell title={title ?? undefined} onBack={back ? () => go(back) : undefined} bottomBar={bottomBar}>
            <style>{MY_CSS}</style>
            {gate === 'loading' ? <MyLoading /> : gate || <div lang="ja" style={{ fontFamily: S_FONT, color: S.g900, background: S.white }}>{children}</div>}
        </MobileShell>
    );
}
