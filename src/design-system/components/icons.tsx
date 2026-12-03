import type { SVGProps } from 'react';

/**
 * The few glyphs the components draw themselves (24×24, currentColor).
 * Screens keep using their own icon sets; these are only for the components' built-in parts.
 */
type P = SVGProps<SVGSVGElement>;
const base = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true } as const;

export function CloseGlyph(props: P) {
    return <svg {...base} stroke="currentColor" strokeWidth={2} strokeLinecap="round" {...props}><path d="M6 6l12 12M18 6L6 18" /></svg>;
}

export function CheckGlyph(props: P) {
    return <svg {...base} stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
}

export function ChevronDownGlyph(props: P) {
    return <svg {...base} stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M6 9l6 6 6-6" /></svg>;
}

export function ChevronRightGlyph(props: P) {
    return <svg {...base} stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M9 6l6 6-6 6" /></svg>;
}
