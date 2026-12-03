import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { SEED } from '../../design-system';
import { MobileShell } from '../mobile/MobileShell';
import { useMobileShell } from '../mobile/mobileShellContext';
import { INFO_PAGES, activeInfoKey, infoEntry, type InfoKey } from './infoNav';

interface InfoLayoutMobileProps {
    page: InfoKey;
    /** Replaces the nav title as the page's h1 (the chip label stays as it is). */
    heading?: string;
    children: ReactNode;
}

/** Mobile Info template (Claude Design: "Info Header" + "M Info Nav"): header, sticky chip row, body. */
export function InfoLayoutMobile(props: InfoLayoutMobileProps) {
    return (
        <MobileShell title="ご利用案内">
            <InfoScreen {...props} />
        </MobileShell>
    );
}

function InfoScreen({ page, heading, children }: InfoLayoutMobileProps) {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const { stickyTop } = useMobileShell();
    const info = infoEntry(page);
    const active = activeInfoKey(pathname, page);
    const row = useRef<HTMLElement>(null);

    // Bring the current chip into view without moving the page vertically.
    useEffect(() => {
        const nav = row.current;
        const chip = nav?.querySelector<HTMLElement>('[aria-current="page"]');
        if (nav && chip) nav.scrollLeft = chip.offsetLeft - 16;
    }, [active]);

    const go = (path: string) => (e: MouseEvent) => {
        e.preventDefault();
        navigate(path);
        window.scrollTo(0, 0);
    };

    return (
        <>
            <section style={{ background: SEED.color.gray50 }}>
                <div style={{ padding: '20px 16px 24px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', color: SEED.color.mint700 }}>{info.en}</span>
                    <h1 style={{ margin: 0, fontSize: 28, fontWeight: 700, lineHeight: 1.3, color: SEED.color.gray900 }}>{heading ?? info.title}</h1>
                    <p style={{ margin: 0, fontSize: 15, lineHeight: 1.7, color: SEED.color.gray700 }}>{info.lead}</p>
                </div>
            </section>

            <div style={{ position: 'sticky', top: stickyTop, zIndex: 9, background: 'rgba(255,255,255,0.97)', backdropFilter: 'blur(10px)', borderTop: `1px solid ${SEED.color.gray100}`, borderBottom: `1px solid ${SEED.color.gray100}` }}>
                <nav ref={row} aria-label="ご利用案内・会社情報" data-noscroll="" style={{ display: 'flex', gap: 6, overflowX: 'auto', scrollbarWidth: 'none', padding: '10px 16px' }}>
                    {INFO_PAGES.map((p) => {
                        const on = p.key === active;
                        return (
                            <a
                                key={p.key}
                                href={p.path}
                                onClick={go(p.path)}
                                aria-current={on ? 'page' : undefined}
                                className="sd-focus"
                                style={{
                                    flexShrink: 0, display: 'flex', alignItems: 'center', height: 36, padding: '0 14px', borderRadius: 9999, boxSizing: 'border-box',
                                    border: `1px solid ${on ? SEED.color.gray900 : SEED.color.gray300}`, background: on ? SEED.color.gray900 : SEED.color.gray00,
                                    fontSize: 14, fontWeight: on ? 700 : 400, color: on ? SEED.color.gray00 : SEED.color.gray800, whiteSpace: 'nowrap', textDecoration: 'none',
                                }}
                            >
                                {p.title}
                            </a>
                        );
                    })}
                </nav>
            </div>

            <section style={{ padding: '20px 16px 0', display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>{children}</section>
        </>
    );
}
