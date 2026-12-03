import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import { cx, flag, useControllable } from './util';

export interface TabItem<V extends string = string> {
    value: V;
    label: ReactNode;
    disabled?: boolean;
    /** Small mint dot after the label (something new inside). */
    dot?: boolean;
}

export interface TabsProps<V extends string = string> {
    items: TabItem<V>[];
    value?: V;
    defaultValue?: V;
    onValueChange?: (value: V) => void;
    /** hug: tabs as wide as their text, list starts 16px in. fill: tabs share the width. */
    layout?: 'hug' | 'fill';
    'aria-label'?: string;
    className?: string;
    style?: CSSProperties;
    /** Content of the selected tab (optional — screens may render it themselves). */
    children?: ReactNode;
}

/** Underlined tabs with a sliding 2px indicator. Arrow keys move between tabs. */
export function Tabs<V extends string = string>({
    items, value, defaultValue, onValueChange, layout = 'hug', className, style, children, ...aria
}: TabsProps<V>) {
    const [current, setCurrent] = useControllable<V | undefined>(value, defaultValue ?? items[0]?.value, onValueChange as (v: V | undefined) => void);
    const index = Math.max(0, items.findIndex((item) => item.value === current));
    const refs = useRef<Array<HTMLButtonElement | null>>([]);
    const [bar, setBar] = useState({ left: 0, width: 0 });

    useLayoutEffect(() => {
        const measure = () => {
            const node = refs.current[index];
            if (node) setBar({ left: node.offsetLeft, width: node.offsetWidth });
        };
        measure();
        window.addEventListener('resize', measure);
        return () => window.removeEventListener('resize', measure);
    }, [index, items.length, layout]);

    const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        const step = e.key === 'ArrowRight' ? 1 : -1;
        for (let i = 1; i <= items.length; i++) {
            const next = (index + step * i + items.length) % items.length;
            if (!items[next].disabled) {
                setCurrent(items[next].value);
                refs.current[next]?.focus();
                break;
            }
        }
        e.preventDefault();
    };

    return (
        <div className={className} style={style}>
            <div role="tablist" {...aria} className="sd-tabs__list" data-layout={layout} onKeyDown={onKeyDown}>
                {items.map((item, i) => {
                    const selected = i === index;
                    return (
                        <button
                            key={item.value}
                            ref={(node) => { refs.current[i] = node; }}
                            type="button"
                            role="tab"
                            aria-selected={selected}
                            tabIndex={selected ? 0 : -1}
                            disabled={item.disabled}
                            className="sd-reset-btn sd-tab sd-focus"
                            onClick={() => setCurrent(item.value)}
                        >
                            <span>{item.label}</span>
                            {item.dot ? <span className="sd-tab__dot" aria-hidden="true" /> : null}
                        </button>
                    );
                })}
                <span className="sd-tabs__indicator" aria-hidden="true" style={{ width: bar.width, transform: `translateX(${bar.left}px)` }} />
            </div>
            {children ? <div role="tabpanel">{children}</div> : null}
        </div>
    );
}

const AVATAR = { xxsmall: 20, xsmall: 24, small: 36, medium: 48, large: 64, xlarge: 80, xxlarge: 96 } as const;
const AVATAR_BADGE = { xxsmall: 10, xsmall: 12, small: 20, medium: 24, large: 24, xlarge: 24, xxlarge: 32 } as const;

export interface AvatarProps {
    size?: keyof typeof AVATAR;
    src?: string;
    alt?: string;
    /** Shown when there is no photo (initial, icon …). */
    fallback?: ReactNode;
    badge?: ReactNode;
    className?: string;
    style?: CSSProperties;
}

/** Round profile picture, 20–96px. */
export function Avatar({ size = 'medium', src, alt = '', fallback, badge, className, style }: AvatarProps) {
    const box = AVATAR[size];
    const badgeBox = AVATAR_BADGE[size];
    const [broken, setBroken] = useState(false);
    return (
        <span className={cx('sd-avatar', className)} style={{ width: box, height: box, ...style }} data-has-badge={flag(!!badge)}>
            <span className="sd-avatar__img" style={{ fontSize: Math.round(box * 0.4) }}>
                {src && !broken
                    ? <img src={src} alt={alt} width={box} height={box} loading="lazy" decoding="async" onError={() => setBroken(true)} />
                    : fallback}
            </span>
            {badge ? <span className="sd-avatar__badge" style={{ width: badgeBox, height: badgeBox }}>{badge}</span> : null}
        </span>
    );
}
