import { DayOneBadge } from '../desktop-primitives/DayOneBadge';
import type { CSSProperties, ReactNode } from 'react';
import { SIcon } from '../common-shell/ShellIcons';
import type { HomeProduct } from '../home-desktop/homeDesktopData';
import { linkTo, useGo } from '../home-mobile/homeMobileData';
import { MPhoto } from '../mobile/mobileUi';
import { HI, PRICE_ON_REQUEST, firstImage, hasPrice, packageLabel, yenPrice } from './seedHome';
import { SEED } from '../../design-system';
import { productPath } from '../../lib/tourPath';

/*
 * Building blocks of the Claude Design 「홈·공통」 home body, shared by the PC and phone layouts.
 * `pc` switches to the PC sizes of the same piece.
 */

/** Price with the design's small 「 ~」. */
export function SeedPrice({ n, size, tilde, style }: { n: number; size: number; tilde: number; style?: CSSProperties }) {
    if (!hasPrice(n)) return <span style={{ fontSize: tilde, fontWeight: 700, lineHeight: `${Math.round(size * 1.5)}px`, color: SEED.color.gray700, ...style }}>{PRICE_ON_REQUEST}</span>;
    return (
        <span style={{ fontSize: size, fontWeight: 700, color: SEED.color.gray900, ...style }}>
            {yenPrice(n)}
            <span style={{ fontSize: tilde, fontWeight: 400, color: SEED.color.gray600 }}> ~</span>
        </span>
    );
}

/** White circle heart on tour photos; filled once the tour is in お気に入り. */
export function SeedHeart({ on, onToggle, pc = false }: { on: boolean; onToggle: () => void; pc?: boolean }) {
    const inner = pc ? 32 : 28;
    return (
        <button
            type="button"
            aria-label={on ? 'お気に入りから削除' : 'お気に入りに追加'}
            aria-pressed={on}
            onClick={onToggle}
            style={{ position: 'absolute', right: pc ? 6 : 2, top: pc ? 6 : 2, width: 44, height: 44, border: 'none', background: 'transparent', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
        >
            <span style={{ width: inner, height: inner, borderRadius: 9999, background: SEED.color.gray00, color: on ? SEED.color.mint600 : SEED.color.gray900, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <SIcon d={HI.heart} size={pc ? 18 : 16} width={1.6} style={on ? { fill: 'currentColor' } : undefined} />
            </span>
        </button>
    );
}

interface CardProps {
    p: HomeProduct;
    fav: boolean;
    onFav: () => void;
    pc?: boolean;
    /** Photo shape: phones use squares, the PC grids 4:3 or 16:10. */
    ratio?: string;
    sizes: string;
    style?: CSSProperties;
}

/** Tour card: photo with package badge and heart, then length, name and price. */
export function SeedTourCard({ p, fav, onFav, pc = false, ratio = '1 / 1', sizes, style }: CardProps) {
    const go = useGo();
    const link = linkTo(go, productPath(p.id));
    const badge = packageLabel(p);
    return (
        <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: pc ? 12 : 8, minWidth: 0, color: SEED.color.gray900, ...style }}>
            <div style={{ position: 'relative', aspectRatio: ratio, borderRadius: SEED.radius.medium, overflow: 'hidden', background: SEED.color.gray100 }}>
                <a {...link} tabIndex={-1} aria-hidden="true" style={{ position: 'absolute', inset: 0 }}>
                    <MPhoto src={firstImage(p)} alt={`${p.name}｜モンゴルツアー`} sizes={sizes} />
                </a>
                <span style={{ position: 'absolute', left: pc ? 10 : 8, top: pc ? 10 : 8, display: 'flex', flexDirection: pc ? 'row' : 'column', alignItems: 'flex-start', gap: 4, pointerEvents: 'none' }}>
                    {badge && (
                        <span style={{ height: pc ? 24 : 22, padding: pc ? '0 8px' : '0 6px', display: 'inline-flex', alignItems: 'center', borderRadius: pc ? 6 : 5, background: SEED.color.gray00, color: SEED.color.gray900, fontSize: pc ? 12 : 11, fontWeight: 700 }}>
                            {badge}
                        </span>
                    )}
                    <DayOneBadge tags={p.tags} style={pc ? undefined : { height: 22, padding: '0 6px', borderRadius: 5, fontSize: 11 }} />
                </span>
                <SeedHeart on={fav} onToggle={onFav} pc={pc} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: pc ? 4 : 8 }}>
                {p.duration && <p style={{ margin: 0, fontSize: pc ? 13 : 12, color: SEED.color.gray600 }}>{p.duration}</p>}
                <p
                    style={{
                        margin: 0, fontSize: pc ? 16 : 14, fontWeight: 700, lineHeight: 1.35,
                        ...(pc
                            ? { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }
                            : { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }),
                    }}
                >
                    <a {...link} style={{ color: SEED.color.gray900, textDecoration: 'none' }}>{p.name}</a>
                </p>
                <SeedPrice n={p.price} size={pc ? 18 : 16} tilde={pc ? 14 : 13} style={pc ? { marginTop: 4 } : undefined} />
            </div>
        </div>
    );
}

/** Pill filter chip (phones) — dark when selected. */
export function SeedChip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
    return (
        <button
            type="button"
            role="tab"
            aria-selected={on}
            onClick={onClick}
            style={{
                flex: 'none', display: 'inline-flex', alignItems: 'center', height: 36, padding: '0 14px', border: 'none', borderRadius: 9999,
                background: on ? SEED.color.gray900 : SEED.color.gray00, color: on ? SEED.color.gray00 : SEED.color.gray700, boxShadow: on ? 'none' : `inset 0 0 0 1px ${SEED.color.gray200}`,
                fontFamily: 'inherit', fontSize: 14, fontWeight: on ? 700 : 400, whiteSpace: 'nowrap', cursor: 'pointer',
            }}
        >
            {children}
        </button>
    );
}

/** Five stars, filled up to the rating. */
export function SeedStars({ rating, size = 12 }: { rating: number; size?: number }) {
    return (
        <span role="img" aria-label={`5点満点中${rating}点`} style={{ display: 'flex', gap: 1 }}>
            {[0, 1, 2, 3, 4].map((k) => (
                <SIcon key={k} d={HI.star} size={size} width={0} style={{ fill: k < rating ? SEED.color.mint500 : SEED.color.gray300 }} />
            ))}
        </span>
    );
}

/** 44px round arrow button (carousel controls). */
export function SeedRoundButton({ dir, label, onClick, disabled, shadow, style }: { dir: 'prev' | 'next'; label: string; onClick: () => void; disabled?: boolean; shadow?: boolean; style?: CSSProperties }) {
    return (
        <button
            type="button"
            aria-label={label}
            onClick={onClick}
            disabled={disabled}
            style={{
                width: 44, height: 44, flex: 'none', padding: 0, borderRadius: 9999, background: SEED.color.gray00, color: SEED.color.gray900,
                border: shadow ? 'none' : `1px solid ${SEED.color.gray300}`, boxShadow: shadow ? '0 2px 6px rgba(0,0,0,0.16)' : 'none',
                display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.4 : 1, ...style,
            }}
        >
            <SIcon d={dir === 'prev' ? HI.prev : HI.next} size={20} width={1.8} />
        </button>
    );
}

/** Three-photo collage of a PICK card (one tall photo, two stacked). */
export function SeedCollage({ imgs, height, gap, alt, sizes }: { imgs: [string, string, string]; height: number; gap: number; alt: string; sizes: string }) {
    const cell: CSSProperties = { position: 'relative', borderRadius: SEED.radius.medium, overflow: 'hidden', background: SEED.color.gray100 };
    return (
        <span style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gridTemplateRows: 'repeat(2,minmax(0,1fr))', gap, height }}>
            <span style={{ ...cell, gridRow: 'span 2' }}><MPhoto src={imgs[0]} alt={alt} sizes={sizes} /></span>
            <span style={cell}><MPhoto src={imgs[1]} sizes={sizes} /></span>
            <span style={cell}><MPhoto src={imgs[2]} sizes={sizes} /></span>
        </span>
    );
}
