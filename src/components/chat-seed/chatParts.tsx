import type { ReactNode } from 'react';
import { useIsDesktop } from '../../hooks/useIsDesktop';
import { DesktopLayout } from '../layout-desktop/DesktopLayout';
import { MobileShell } from '../mobile/MobileShell';
import { SEO } from '../seo/SEO';
import { BoxButton, SEED } from '../../design-system';

/** Mobile shell or PC layout around a chat screen (720px column on PC). */
export function ChatFrame({ title, onBack, bottomBar, children }: { title: string; onBack: () => void; bottomBar?: ReactNode; children: ReactNode }) {
    const isDesktop = useIsDesktop();
    const seo = <SEO title={title} robots="noindex, nofollow" />;
    if (isDesktop) {
        return (
            <>
                {seo}
                <DesktopLayout>
                    <div style={{ maxWidth: 720, margin: '0 auto', padding: '40px 24px 80px' }}>
                        <h1 style={{ margin: '0 0 24px', fontSize: 28, fontWeight: 700, color: SEED.color.gray900 }}>{title}</h1>
                        {children}
                        {bottomBar}
                    </div>
                </DesktopLayout>
            </>
        );
    }
    return (
        <>
            {seo}
            <MobileShell title={title} onBack={onBack} footer={false} bottomBar={bottomBar}>
                {children}
            </MobileShell>
        </>
    );
}

/** Centered message with an optional action, for empty / signed-out states. */
export function ChatEmpty({ icon, title, text, action }: { icon: string; title: string; text?: string; action?: { label: string; onClick: () => void } }) {
    return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: '64px 20px', textAlign: 'center', color: SEED.color.gray900 }}>
            <span style={{ width: 56, height: 56, borderRadius: 999, background: SEED.color.gray100, color: SEED.color.gray600, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icon} /></svg>
            </span>
            <p style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{title}</p>
            {text && <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: SEED.color.gray600 }}>{text}</p>}
            {action && (
                <BoxButton size="medium" variant="primary" onClick={action.onClick} style={{ marginTop: 8 }}>
                    {action.label}
                </BoxButton>
            )}
        </div>
    );
}
