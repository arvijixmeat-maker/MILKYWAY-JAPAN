import type { MouseEvent, ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { DesktopLayout } from '../layout-desktop/DesktopLayout';
import { SEED } from '../../design-system';
import { MW_STICKY_TOP } from '../desktop-primitives/mwTokens';
import { INFO_GROUPS, INFO_PAGES, activeInfoKey, infoEntry, type InfoKey } from './infoNav';

interface InfoLayoutDesktopProps {
    page: InfoKey;
    /** Replaces the nav title as the page's h1 (the nav label stays as it is). */
    heading?: string;
    children: ReactNode;
}

/** PC Info template (Claude Design: "Info Header" + "Info Nav"): header, sticky side navigation, body. */
export function InfoLayoutDesktop({ page, heading, children }: InfoLayoutDesktopProps) {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const info = infoEntry(page);
    const active = activeInfoKey(pathname, page);

    const go = (path: string) => (e: MouseEvent) => {
        e.preventDefault();
        navigate(path);
        window.scrollTo(0, 0);
    };

    return (
        <DesktopLayout>
            <style>{INFO_CSS}</style>
            <section style={{ background: SEED.color.gray50, borderBottom: `1px solid ${SEED.color.gray100}` }}>
                <div style={{ maxWidth: 1200, margin: '0 auto', padding: '20px 24px 36px', display: 'flex', flexDirection: 'column', gap: 18 }}>
                    <nav aria-label="パンくずリスト" style={{ display: 'flex', gap: 8, fontSize: 12, color: SEED.color.gray600, whiteSpace: 'nowrap' }}>
                        <a href="/" onClick={go('/')} className="info-crumb" style={{ color: SEED.color.gray600, textDecoration: 'none' }}>ホーム</a>
                        <span aria-hidden="true">›</span>
                        <span>{info.group}</span>
                        <span aria-hidden="true">›</span>
                        <span aria-current="page" style={{ color: SEED.color.gray900, fontWeight: 700 }}>{info.title}</span>
                    </nav>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', color: SEED.color.mint700 }}>{info.en}</span>
                        <h1 style={{ margin: 0, fontSize: 'clamp(30px,3.6vw,42px)', fontWeight: 700, lineHeight: 1.25, color: SEED.color.gray900 }}>{heading ?? info.title}</h1>
                        <p style={{ margin: 0, fontSize: 15, color: SEED.color.gray700 }}>{info.lead}</p>
                    </div>
                </div>
            </section>

            <section style={{ maxWidth: 1200, margin: '0 auto', padding: '36px 24px 104px', display: 'flex', gap: 40, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <nav aria-label="ご利用案内・会社情報" style={{ flex: '0 1 240px', minWidth: 200, position: 'sticky', top: MW_STICKY_TOP + 24, display: 'flex', flexDirection: 'column', gap: 18 }}>
                    {INFO_GROUPS.map((group) => (
                        <div key={group} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                            <span style={{ padding: '0 14px 6px', fontSize: 12, fontWeight: 700, color: SEED.color.gray600 }}>{group}</span>
                            {INFO_PAGES.filter((p) => p.group === group).map((p) => {
                                const on = p.key === active;
                                return (
                                    <a
                                        key={p.key}
                                        href={p.path}
                                        onClick={go(p.path)}
                                        aria-current={on ? 'page' : undefined}
                                        className="info-nav-link sd-focus"
                                        style={{
                                            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, height: 44, padding: '0 14px', borderRadius: SEED.radius.medium,
                                            background: on ? SEED.color.mint50 : 'transparent', fontSize: 14, fontWeight: on ? 700 : 400, color: on ? SEED.color.mint800 : SEED.color.gray700,
                                            textDecoration: 'none', boxSizing: 'border-box',
                                        }}
                                    >
                                        {p.title}
                                        <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: on ? SEED.color.primary : 'transparent' }} />
                                    </a>
                                );
                            })}
                        </div>
                    ))}
                </nav>
                <div style={{ flex: '1 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 20 }}>{children}</div>
            </section>
        </DesktopLayout>
    );
}

/** Hover only on devices that can hover (touch keeps the plain state). */
const INFO_CSS = `@media (hover: hover){.info-nav-link:not([aria-current]):hover{background:${SEED.color.gray100}!important;color:${SEED.color.gray900}!important}.info-crumb:hover{color:${SEED.color.gray900}!important}}`;
