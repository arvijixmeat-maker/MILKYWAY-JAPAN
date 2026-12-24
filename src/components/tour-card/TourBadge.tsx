import type { CSSProperties, ReactNode } from 'react';
import { SEED } from '../../design-system';
import { KIND_LABEL, tourKind, type TourKind } from '../../lib/tourKind';

/*
 * 상품 사진 왼쪽 위 모서리의 구분 배지. 색 · 크기 · 그림은 강토의 시안 「상품 3종 구분」(2026-12-24) 값 그대로라 디자인 시스템 색으로 바꾸지 않는다.
 * l = PC 120×24(그림 있음), s = 휴대폰 목록 84×20(글만).
 */
const LOOK: Record<TourKind, { bg: string; fg: string; icon: ReactNode; move: string; text: string; small: string }> = {
    full: {
        bg: 'radial-gradient(80% 170% at 100% 110%, #4FE5A8 0%, rgba(79,229,168,0) 100%), #F1F6F5', fg: '#00332E',
        icon: <svg width="12.6" height="12.6" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8l3.1 6.5 7.1 1-5.2 4.9 1.3 7.1L12 17.9l-6.3 3.4L7 14.2 1.8 9.3l7.1-1z" fill="#00332E" /></svg>,
        move: 'translate(-0.75px, -0.12px)', text: 'translate(-0.75px, 1.12px)', small: 'translate(-0.62px, 1.37px)',
    },
    value: {
        bg: 'radial-gradient(75% 170% at 100% 110%, #7A7F86 0%, rgba(122,127,134,0) 100%), #0B0C0E', fg: '#ffffff',
        icon: (
            <svg width="12.54" height="8.938" viewBox="0 0 28 20" aria-hidden="true">
                <path d="M11.3 0h5.4v2.2h-5.4z" fill="#ffffff" />
                <path d="M11 3h6C21.5 4 25.2 6 27.3 8.6c.4.6 0 1.2-.7 1.2H1.4c-.7 0-1.1-.6-.7-1.2C2.8 6 6.5 4 11 3z" fill="#ffffff" />
                <path d="M2.8 11h22.4v8.2a.8.8 0 0 1-.8.8H3.6a.8.8 0 0 1-.8-.8z" fill="#ffffff" />
                <path d="M11.5 12.6h5V20h-5z" fill="#0B0C0E" />
            </svg>
        ),
        move: 'translate(-0.38px, 0)', text: 'translate(-0.38px, 0.87px)', small: 'translate(-0.25px, 1.12px)',
    },
    local: {
        bg: 'radial-gradient(80% 170% at 100% 110%, #FEE500 0%, rgba(254,229,0,0) 100%), #F7F7F2', fg: '#00332E',
        icon: (
            <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 1.5a8 8 0 0 0-8 8c0 5.7 8 13 8 13s8-7.3 8-13a8 8 0 0 0-8-8z" fill="#00332E" />
                <circle cx="12" cy="9.500" r="3" fill="#FFFBEF" />
            </svg>
        ),
        move: 'translate(-0.19px, -0.5px)', text: 'translate(-0.19px, 0.75px)', small: 'translate(0.38px, 1.12px)',
    },
};

/** 사진 칸(position: relative, overflow: hidden) 안에 넣는다. bottom: 왼쪽 위에 순위 숫자가 있는 사진에서 왼쪽 아래로 */
export function TourBadge({ p, ...rest }: { p: { packageType?: string | null; tags?: unknown }; small?: boolean; bottom?: boolean }) {
    return <TourBadgeByKind kind={tourKind(p)} {...rest} />;
}

export function TourBadgeByKind({ kind, small = false, bottom = false }: { kind: TourKind | null; small?: boolean; bottom?: boolean }) {
    if (!kind) return null;
    const L = LOOK[kind];
    const size: CSSProperties = small
        ? { width: 84, height: 20, fontSize: 11, fontWeight: 800, lineHeight: '20px', letterSpacing: '-0.02em' }
        : { width: 120, height: 24, gap: 5, fontSize: 13, fontWeight: 700, lineHeight: '24px', letterSpacing: 0 };
    return (
        <span
            style={{
                position: 'absolute', left: 0, ...(bottom ? { bottom: 0, borderRadius: '0 8px 0 0' } : { top: 0, borderRadius: '0 0 8px 0' }), boxSizing: 'border-box',
                display: 'flex', alignItems: 'center', justifyContent: 'center', background: L.bg, color: L.fg, fontFamily: SEED.font, whiteSpace: 'nowrap', pointerEvents: 'none', ...size,
            }}
        >
            {!small && <span style={{ flex: 'none', width: 13, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: L.move }}>{L.icon}</span>}
            <span style={{ transform: small ? L.small : L.text }}>{KIND_LABEL[kind]}</span>
        </span>
    );
}

/** 시안의 사진 테두리 — 밝은 배지 · 하늘이 흰 바탕에 묻히지 않게 */
export const PhotoEdge = ({ radius = 8 }: { radius?: number | string }) => (
    <span aria-hidden="true" style={{ position: 'absolute', inset: 0, border: '1px solid rgba(10,31,27,.2)', borderRadius: radius, pointerEvents: 'none' }} />
);
