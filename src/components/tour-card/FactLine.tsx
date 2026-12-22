import type { CSSProperties } from 'react';
import { SEED } from '../../design-system';

/** 얇은 세로줄로 나눈 사실 한 줄. 줄이 바뀌면 줄 맨 앞의 세로줄은 가려진다. */
export function FactLine({ items, fontSize, style }: { items: string[]; fontSize: number; style?: CSSProperties }) {
    const shown = items.filter(Boolean);
    if (!shown.length) return null;
    return (
        <span style={{ display: 'block', overflow: 'hidden', ...style }}>
            <span style={{ display: 'flex', flexWrap: 'wrap', rowGap: 3, marginLeft: -9 }}>
                {shown.map((t) => (
                    <span key={t} style={{ position: 'relative', padding: '0 8px 0 9px', fontSize, lineHeight: 1.45, color: SEED.color.gray700 }}>
                        <span aria-hidden="true" style={{ position: 'absolute', left: 0, top: '22%', bottom: '22%', width: 1, background: SEED.color.gray300 }} />
                        {t}
                    </span>
                ))}
            </span>
        </span>
    );
}
