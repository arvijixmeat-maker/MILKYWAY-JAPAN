import { useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { productImageSet, productImageUrl } from '../../utils/productImage';
import { BoxButton, ChipToggleButton, SEED, Spinner } from '../../design-system';
import { useMobileShell } from './mobileShellContext';
import { D, type QuickMenuItem } from './mobileTheme';

/**
 * Shared atoms for the mobile redesign (Claude Design: "Milkyway Japan Mobile").
 * Colours are Seed tokens (design system, 2026-12-04); one font, weights 400 / 700.
 */

export function Ico({
    d, size = 20, color = 'currentColor', width = 1.8, fill = 'none', style,
}: { d: string; size?: number; color?: string; width?: number; fill?: string; style?: CSSProperties }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={style}>
            <path d={d} />
        </svg>
    );
}

/** Round white heart button that sits on tour photos. */
export function HeartButton({
    on, onClick, size = 36, icon = 17, activeColor = SEED.color.danger, style,
}: { on: boolean; onClick: () => void; size?: number; icon?: number; activeColor?: string; style?: CSSProperties }) {
    const stop = (e: MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        onClick();
    };
    return (
        <button
            type="button"
            onClick={stop}
            aria-label="お気に入り"
            aria-pressed={on}
            style={{ width: size, height: size, border: 0, borderRadius: '50%', background: 'rgba(255,255,255,0.92)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0, ...style }}
        >
            <Ico d={D.heart} size={icon} fill={on ? activeColor : 'none'} color={on ? activeColor : SEED.color.gray900} />
        </button>
    );
}

/** PREMIUM (フルパッケージ) / STANDARD (コスパ重視) pill shown bottom-left on tour photos. */
export function TypeBadge({ type, style }: { type: 'full' | 'value' | null | undefined; style?: CSSProperties }) {
    if (type !== 'full' && type !== 'value') return null;
    const full = type === 'full';
    return (
        <span
            style={{
                fontSize: 10, fontWeight: 700, letterSpacing: '0.04em', padding: '3px 7px', borderRadius: 999,
                background: full ? SEED.color.primary : 'rgba(255,255,255,0.92)', color: full ? SEED.color.onPrimary : SEED.color.mint700, ...style,
            }}
        >
            {full ? 'PREMIUM' : 'STANDARD'}
        </span>
    );
}

/** Illustrated Mongolian traveller: the signed-in avatar when the account has no photo. */
export function TravellerAvatar({ size = 96 }: { size?: number }) {
    return (
        <svg width={size} height={size} viewBox="0 0 96 96" aria-hidden="true">
            <circle cx="48" cy="48" r="48" style={{ fill: SEED.color.mint100 }} />
            <circle cx="78" cy="22" r="10" fill="#FFFFFF" opacity="0.7" />
            <path d="M14 96c2-18 16-28 34-28s32 10 34 28z" style={{ fill: SEED.color.mint700 }} />
            <path d="M48 68l-16 4c4 4 10 7 16 8z" style={{ fill: SEED.color.mint500 }} />
            <path d="M48 68c6 0 12 1 17 4L44 96h-7z" style={{ fill: SEED.color.mint500 }} />
            <path d="M65 72L44 96" stroke="#F2B544" strokeWidth="3.5" fill="none" strokeLinecap="round" />
            <path d="M36 68c3 3 7 4 12 4s9-1 12-4" stroke="#F2B544" strokeWidth="3.5" fill="none" strokeLinecap="round" />
            <circle cx="55" cy="84" r="2" fill="#F2B544" />
            <rect x="42" y="58" width="12" height="12" rx="4" fill="#E9B98F" />
            <ellipse cx="48" cy="48" rx="17" ry="16" fill="#F4C9A0" />
            <ellipse cx="31" cy="50" rx="3" ry="4" fill="#E9B98F" />
            <ellipse cx="65" cy="50" rx="3" ry="4" fill="#E9B98F" />
            <circle cx="41" cy="49" r="2" fill="#0A1F2E" />
            <circle cx="55" cy="49" r="2" fill="#0A1F2E" />
            <ellipse cx="37" cy="55" rx="3.5" ry="2.2" fill="#F08A7A" opacity="0.55" />
            <ellipse cx="59" cy="55" rx="3.5" ry="2.2" fill="#F08A7A" opacity="0.55" />
            <path d="M44 56c2 2 6 2 8 0" stroke="#0A1F2E" strokeWidth="1.6" fill="none" strokeLinecap="round" />
            <path d="M48 12c-12 0-20 10-21 24h42c-1-14-9-24-21-24z" fill="#C8453A" />
            <path d="M40 16l8-6 8 6" stroke="#F2B544" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M48 10v26" stroke="#F2B544" strokeWidth="1.6" opacity="0.8" />
            <circle cx="48" cy="9" r="4" fill="#F2B544" />
            <path d="M24 38c0-5 6-7 12-6 4 .6 8 .6 12 .6s8 0 12-.6c6-1 12 1 12 6 0 3-3 4-6 3-5-1-12-1.5-18-1.5S35 40 30 41c-3 1-6 0-6-3z" fill="#6B4A36" />
            <path d="M26 37c6-2 14-2.5 22-2.5s16 .5 22 2.5" stroke="#8C6649" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        </svg>
    );
}

/** PICK / EVENT pill and the red "N" dot on quick-menu tiles. */
export function QuickMenuBadge({ item, inset = 6 }: { item: QuickMenuItem; inset?: number }) {
    if (item.tag) {
        return (
            <span
                style={{
                    position: 'absolute', top: inset, right: inset, height: 16, padding: '0 6px', borderRadius: 999,
                    background: item.tag === 'PICK' ? SEED.color.primary : 'var(--seed-scale-color-yellow-400)', display: 'flex', alignItems: 'center',
                    fontSize: 9, fontWeight: 700, color: item.tag === 'PICK' ? SEED.color.onPrimary : SEED.color.gray900,
                }}
            >
                {item.tag}
            </span>
        );
    }
    if (item.isNew) {
        return (
            <span
                aria-label="新着"
                style={{
                    position: 'absolute', top: inset, right: inset, width: 16, height: 16, borderRadius: '50%', background: SEED.color.danger,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, fontWeight: 700, color: SEED.color.gray00,
                }}
            >
                N
            </span>
        );
    }
    return null;
}

/**
 * Sticky title bar for screens that carry their own back button, count and action
 * (my page sub screens, notifications …). Sits right under the shell header.
 */
export function SubPageBar({
    title, count, sub, onBack, right, children,
}: { title: string; count?: number | string; sub?: ReactNode; onBack: () => void; right?: ReactNode; children?: ReactNode }) {
    const { stickyTop } = useMobileShell();
    return (
        <div style={{ position: 'sticky', top: stickyTop, zIndex: 10, background: 'rgba(255,255,255,0.97)', backdropFilter: 'blur(10px)', borderBottom: `1px solid ${SEED.color.gray200}`, color: SEED.color.gray900 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '44px minmax(0,1fr) auto', alignItems: 'center', gap: 6, padding: '4px 10px 4px 6px', minHeight: 52, boxSizing: 'border-box' }}>
                <button type="button" onClick={onBack} aria-label="戻る" style={{ width: 44, height: 44, border: 0, borderRadius: '50%', background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}>
                    <Ico d={D.back} size={22} />
                </button>
                <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <h1 style={{ margin: 0, fontSize: 16, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {title}
                        {count !== undefined && <span style={{ fontSize: 14, fontWeight: 700, color: SEED.color.mint700, marginLeft: 6 }}>{count}</span>}
                    </h1>
                    {sub}
                </div>
                {right ?? <span />}
            </div>
            {children}
        </div>
    );
}

/** Small outlined pill button used on the right of a SubPageBar ("すべて削除" …). */
export function BarButton({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            style={{ height: 34, padding: '0 12px', border: `1px solid ${SEED.color.gray300}`, borderRadius: 999, background: SEED.color.gray00, fontFamily: 'inherit', fontSize: 12, fontWeight: 700, color: disabled ? SEED.color.gray400 : SEED.color.gray700, cursor: disabled ? 'default' : 'pointer', whiteSpace: 'nowrap' }}
        >
            {children}
        </button>
    );
}

/** Filter chips row (すべて / 募集中 …) used across list screens. Selected = dark gray fill (Seed chip). */
export function MPills<K extends string>({ items, value, onChange, style }: { items: Array<[K, string]>; value: K; onChange: (k: K) => void; style?: CSSProperties }) {
    return (
        <div data-noscroll="" style={{ display: 'flex', gap: 8, overflowX: 'auto', scrollbarWidth: 'none', ...style }}>
            {items.map(([k, label]) => (
                <ChipToggleButton key={k} size="small" selected={k === value} onSelectedChange={() => onChange(k)} style={{ flexShrink: 0 }}>
                    {label}
                </ChipToggleButton>
            ))}
        </div>
    );
}

/** White empty-state card with an optional mint action. */
export function MEmpty({ text, action }: { text: string; action?: { label: string; onClick: () => void } }) {
    return (
        <div style={{ padding: '44px 20px', borderRadius: 8, background: SEED.color.gray00, border: `1px solid ${SEED.color.gray200}`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, textAlign: 'center' }}>
            <span style={{ fontSize: 14, lineHeight: 1.7, color: SEED.color.gray600 }}>{text}</span>
            {action && <BoxButton size="medium" onClick={action.onClick}>{action.label}</BoxButton>}
        </div>
    );
}

export function MLoading({ pad = 60 }: { pad?: number }) {
    return (
        <div style={{ padding: `${pad}px 20px`, display: 'flex', justifyContent: 'center' }}>
            <Spinner />
        </div>
    );
}

/**
 * Photo that fills its (relatively positioned) parent; neutral tile when there is no image.
 * Uploaded photos are requested at the displayed size through the zone's image service
 * (`sizes` = how wide the photo is shown; the default suits a two-column card). Other
 * sources, and an uploaded photo whose resized variant fails, load as they are.
 */
export function MPhoto({
    src, alt = '', eager, priority, sizes = '(max-width: 480px) 50vw, 240px', style,
}: { src?: string; alt?: string; eager?: boolean; priority?: boolean; sizes?: string; style?: CSSProperties }) {
    const [failedSrc, setFailedSrc] = useState<string | null>(null);
    if (!src) return <span aria-hidden="true" style={{ position: 'absolute', inset: 0, background: SEED.color.gray100, ...style }} />;
    const srcSet = failedSrc === src ? undefined : productImageSet(src);
    return (
        <img
            src={srcSet ? productImageUrl(src, 640) : src}
            srcSet={srcSet}
            sizes={srcSet ? sizes : undefined}
            alt={alt}
            loading={eager || priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : undefined}
            decoding="async"
            onError={() => { if (srcSet) setFailedSrc(src); }}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block', ...style }}
        />
    );
}
