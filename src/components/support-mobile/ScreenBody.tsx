import type { ReactNode } from 'react';
import { SEED } from '../../design-system';

/**
 * Body of the mobile support screens (FAQ, contact): gray50 page with a short eyebrow + lead,
 * then the screen's cards.
 */
export function ScreenBody({ eyebrow, lead, label, children }: { eyebrow: string; lead: string; label?: string; children: ReactNode }) {
    return (
        <section aria-label={label} style={{ background: SEED.color.gray50, minHeight: '60vh', padding: '16px 16px 36px', display: 'flex', flexDirection: 'column', gap: 16, color: SEED.color.gray900 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '0 2px' }}>
                <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.06em', color: SEED.color.mint700 }}>{eyebrow}</span>
                <span style={{ fontSize: 13, lineHeight: 1.7, color: SEED.color.gray600 }}>{lead}</span>
            </div>
            {children}
        </section>
    );
}
