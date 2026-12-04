import type { CSSProperties } from 'react';
import { SEED } from '../../design-system';

/**
 * PREMIUM (フルパッケージ) / STANDARD (コスパ重視) pill on PC tour cards — the single badge
 * that replaced BEST / おすすめ / 最安値保証. Renders nothing until the admin sets a 여행 타입.
 * `lg` is the tour-list size (no outline, sits on the photo).
 * PREMIUM = primary fill with the dark-green text; STANDARD = white with mint text.
 */
export function TypePill({ type, lg = false, style }: { type: 'full' | 'value' | null | undefined; lg?: boolean; style?: CSSProperties }) {
    if (type !== 'full' && type !== 'value') return null;
    const full = type === 'full';
    return (
        <span
            style={{
                display: 'inline-flex', alignItems: 'center', boxSizing: 'border-box', borderRadius: 999, whiteSpace: 'nowrap', flexShrink: 0,
                fontWeight: 700, letterSpacing: '0.05em', color: full ? SEED.color.onPrimary : SEED.color.mint700,
                ...(lg
                    ? { height: 24, padding: '0 10px', fontSize: 11, background: full ? SEED.color.primary : 'rgba(255,255,255,0.92)' }
                    : { height: 22, padding: '0 9px', fontSize: 10, background: full ? SEED.color.primary : SEED.color.gray00, border: `1px solid ${full ? SEED.color.primary : SEED.color.mint200}` }),
                ...style,
            }}
        >
            {full ? 'PREMIUM' : 'STANDARD'}
        </span>
    );
}
