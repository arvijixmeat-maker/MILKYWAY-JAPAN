import type { CSSProperties } from 'react';
import { SEED } from '../../design-system';

/** Stroke icon drawn from SI path data; colour follows currentColor. */
export function SIcon({ d, size = 24, width = 1.6, style }: { d: string; size?: number; width?: number; style?: CSSProperties }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none', ...style }}>
            <path d={d} />
        </svg>
    );
}

export function MongoliaFlag({ height = 9 }: { height?: number }) {
    return (
        <svg width={height * 2} height={height} viewBox="0 0 48 24" role="img" aria-label="モンゴル国旗" style={{ flex: 'none', borderRadius: 2 }}>
            <rect width="48" height="24" fill="#C4272F" />
            <rect x="16" width="16" height="24" fill="#015197" />
            <g fill="#F9CF02">
                <path d="M8 2.2l0.9 1.8h-1.8z" />
                <path d="M6.6 3.6l0.7 1.4h-1.4zM9.4 3.6l0.7 1.4h-1.4z" />
                <circle cx="8" cy="6.8" r="1.3" />
                <path d="M5.8 8.2a2.2 2.2 0 0 0 4.4 0a2.2 1.4 0 0 1 -4.4 0z" />
                <path d="M6 10.6h4l-2 1.6z" />
                <rect x="6" y="12.6" width="4" height="0.8" />
                <circle cx="8" cy="16" r="2" />
                <rect x="6" y="18.6" width="4" height="0.8" />
                <path d="M6 20h4l-2 1.6z" />
                <rect x="3.6" y="10.6" width="1.2" height="11" />
                <rect x="11.2" y="10.6" width="1.2" height="11" />
            </g>
            <path d="M8 14a1 1 0 0 1 0 2a1 1 0 0 0 0 2a2 2 0 0 1 0-4z" fill="#C4272F" />
        </svg>
    );
}

export function KoreaFlag({ height = 9 }: { height?: number }) {
    const bars = (rows: [number, number][][]) =>
        rows.flatMap((row, ri) => row.map(([x, w], i) => <rect key={`${ri}-${i}`} x={x} y={-3.1 + ri * 2.4} width={w} height="1.4" />));
    const full: [number, number][] = [[-3.6, 7.2]];
    const split: [number, number][] = [[-3.6, 3.1], [0.5, 3.1]];
    return (
        <svg width={height * 1.5} height={height} viewBox="0 0 36 24" role="img" aria-label="韓国国旗" style={{ flex: 'none', borderRadius: 2, boxShadow: `0 0 0 1px ${SEED.color.gray300}` }}>
            <rect width="36" height="24" fill="#ffffff" />
            <g transform="rotate(33.69 18 12)">
                <circle cx="18" cy="12" r="6" fill="#0047A0" />
                <path d="M12 12A6 6 0 0 1 24 12A3 3 0 0 1 18 12A3 3 0 0 0 12 12Z" fill="#CD2E3A" />
            </g>
            <g fill="#000000">
                <g transform="translate(7.85 5.23) rotate(303.69)">{bars([full, full, full])}</g>
                <g transform="translate(28.15 5.23) rotate(56.31)">{bars([split, full, split])}</g>
                <g transform="translate(7.85 18.77) rotate(236.31)">{bars([full, split, full])}</g>
                <g transform="translate(28.15 18.77) rotate(123.69)">{bars([split, split, split])}</g>
            </g>
        </svg>
    );
}
