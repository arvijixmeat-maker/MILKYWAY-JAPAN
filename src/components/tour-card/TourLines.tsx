import type { CSSProperties, ReactNode } from 'react';
import { SEED } from '../../design-system';
import type { TourFacts } from '../../lib/tourFacts';

/* 상품명 아래 두 줄 — 숙소 · 픽업(강토 시안 「상품 3종 구분」, 2026-12-24). 휴대폰의 좁은 칸에서만 줄이 바뀐다. */

const BED = <><path d="M2.5 19V6M2.5 16h19M21.5 19v-5.5a3 3 0 0 0-3-3h-8V16M2.5 11h8" /><circle cx="6.3" cy="8.3" r="1.8" /></>;
const VAN = (
    <>
        <path d="M4.5 17H3a1 1 0 0 1-1-1V7.5A1.5 1.5 0 0 1 3.5 6H17c1.3 0 2.3.8 2.8 2l2 4.5c.1.3.2.6.2.9V16a1 1 0 0 1-1 1h-1.5M9 17h6M2 12h19.5M8 6v6M14 6v6" />
        <circle cx="6.8" cy="17.3" r="2" /><circle cx="17.2" cy="17.3" r="2" />
    </>
);
const CLOCK = <><circle cx="12" cy="12" r="9" /><path d="M12 7v5.2l3.2 2" /></>;

function Line({ icon, strong, children }: { icon: ReactNode; strong?: boolean; children: ReactNode }) {
    return (
        <span style={{ display: 'flex', alignItems: 'flex-start', gap: 6, color: strong ? SEED.color.gray900 : SEED.color.gray700, fontWeight: strong ? 700 : 400 }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={SEED.color.gray600} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none' }}>{icon}</svg>
            <span style={{ minWidth: 0 }}>{children}</span>
        </span>
    );
}

export function TourLines({ facts, fontSize, style }: { facts?: TourFacts; fontSize: number | string; style?: CSSProperties }) {
    if (!facts?.stay && !facts?.pickup) return null;
    return (
        <span style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize, lineHeight: '18px', letterSpacing: '-0.03em', ...style }}>
            {facts.stay && <Line icon={BED}>{facts.stay}</Line>}
            {facts.pickup && <Line icon={facts.dayOne ? CLOCK : VAN} strong={facts.dayOne}>{facts.pickup}</Line>}
        </span>
    );
}
