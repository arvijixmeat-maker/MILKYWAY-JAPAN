import { useCallback, useEffect, useRef, useState } from 'react';
import type { ComponentPropsWithRef, CSSProperties, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CloseGlyph } from './icons';
import { SnackbarContext } from './snackbarContext';
import type { SnackbarOptions } from './snackbarContext';
import { cx } from './util';

export type CalloutVariant = 'outline' | 'normal' | 'info' | 'warning' | 'danger';

interface CalloutCommon {
    variant?: CalloutVariant;
    title?: ReactNode;
    children?: ReactNode;
}

export interface CalloutProps extends CalloutCommon, Omit<ComponentPropsWithRef<'div'>, 'title'> {
    icon?: ReactNode;
}

/** Boxed note inside a page (radius 10, 14px text). */
export function Callout({ variant = 'normal', title, icon, className, children, ...rest }: CalloutProps) {
    return (
        <div {...rest} className={cx('sd-callout', className)} data-variant={variant}>
            {icon ? <span className="sd-icon-slot">{icon}</span> : null}
            <div className="sd-callout__body">
                {title ? <strong className="sd-callout__title">{title}</strong> : null}
                {children ? <span>{children}</span> : null}
            </div>
        </div>
    );
}

export interface ActionableCalloutProps extends CalloutCommon, Omit<ComponentPropsWithRef<'button'>, 'title'> {
    /** Glyph at the right edge, usually a chevron. */
    actionIndicator?: ReactNode;
}

/** Callout that is one big button (leads to another screen). */
export function ActionableCallout({ variant = 'normal', title, actionIndicator, className, children, type = 'button', ...rest }: ActionableCalloutProps) {
    return (
        <button {...rest} type={type} className={cx('sd-reset-btn sd-callout sd-focus', className)} data-variant={variant} data-kind="actionable">
            <span className="sd-callout__body">
                {title ? <strong className="sd-callout__title">{title}</strong> : null}
                {children ? <span>{children}</span> : null}
            </span>
            {actionIndicator ? <span className="sd-icon-slot">{actionIndicator}</span> : null}
        </button>
    );
}

export interface DismissableCalloutProps extends CalloutCommon, Omit<ComponentPropsWithRef<'div'>, 'title'> {
    onDismiss?: () => void;
    /** Label of the close button for screen readers. */
    closeLabel?: string;
}

/** Callout with a close button. It hides itself; remember the choice in `onDismiss` if needed. */
export function DismissableCallout({ variant = 'normal', title, onDismiss, closeLabel = '閉じる', className, children, ...rest }: DismissableCalloutProps) {
    const [open, setOpen] = useState(true);
    if (!open) return null;
    return (
        <div {...rest} className={cx('sd-callout', className)} data-variant={variant} data-kind="dismissable">
            <div className="sd-callout__body">
                {title ? <strong className="sd-callout__title">{title}</strong> : null}
                {children ? <span>{children}</span> : null}
            </div>
            <button type="button" aria-label={closeLabel} className="sd-reset-btn sd-callout__close sd-focus" onClick={() => { setOpen(false); onDismiss?.(); }}>
                <CloseGlyph width={18} height={18} />
            </button>
        </div>
    );
}

export interface InlineAlertProps extends ComponentPropsWithRef<'div'> {
    variant?: 'normal' | 'info' | 'success' | 'danger';
    weight?: 'standard' | 'strong';
    icon?: ReactNode;
}

/** Short status line next to the thing it is about (13px). */
export function InlineAlert({ variant = 'normal', weight = 'standard', icon, className, children, ...rest }: InlineAlertProps) {
    return (
        <div role="status" {...rest} className={cx('sd-inline-alert', className)} data-variant={variant} data-weight={weight}>
            {icon ? <span className="sd-icon-slot">{icon}</span> : null}
            <span>{children}</span>
        </div>
    );
}

const SPINNER_COLORS = {
    gray: { head: 'var(--seed-scale-color-gray-400)', track: 'var(--seed-scale-color-gray-alpha-50)' },
    white: { head: 'var(--seed-static-color-static-white)', track: 'var(--seed-static-color-static-white-alpha-200)' },
    primary: { head: 'var(--seed-semantic-color-primary)', track: 'var(--seed-semantic-color-primary-low)' },
} as const;

export interface SpinnerProps {
    size?: 'small' | 'medium';
    variant?: keyof typeof SPINNER_COLORS;
    /** Read out by screen readers. */
    label?: string;
    className?: string;
    style?: CSSProperties;
}

/** Loading ring, 24px (small) or 40px (medium). */
export function Spinner({ size = 'medium', variant = 'gray', label = '読み込み中', className, style }: SpinnerProps) {
    const box = size === 'small' ? 24 : 40;
    const stroke = size === 'small' ? 3 : 4;
    const r = (box - stroke) / 2;
    const c = 2 * Math.PI * r;
    const colors = SPINNER_COLORS[variant];
    return (
        <span role="status" aria-label={label} className={cx('sd-spinner', className)} style={{ width: box, height: box, ...style }}>
            <svg width={box} height={box} viewBox={`0 0 ${box} ${box}`} aria-hidden="true">
                <circle cx={box / 2} cy={box / 2} r={r} fill="none" stroke={colors.track} strokeWidth={stroke} />
                <circle
                    className="sd-spinner__head"
                    cx={box / 2}
                    cy={box / 2}
                    r={r}
                    fill="none"
                    stroke={colors.head}
                    strokeWidth={stroke}
                    strokeLinecap="round"
                    strokeDasharray={c}
                    style={{ '--sd-dash-from': `${c * 0.99}`, '--sd-dash-mid': `${c * 0.25}` } as CSSProperties}
                />
            </svg>
        </span>
    );
}

export interface SnackbarProps {
    message: ReactNode;
    type?: SnackbarOptions['type'];
    icon?: ReactNode;
    actionLabel?: string;
    onAction?: () => void;
    leaving?: boolean;
}

/** The dark pill itself. Normally shown through useSnackbar(); exported for previews. */
export function Snackbar({ message, type = 'default', icon, actionLabel, onAction, leaving }: SnackbarProps) {
    return (
        <div className="sd-snackbar" data-type={type} data-leaving={leaving ? '' : undefined}>
            {icon ? <span className="sd-icon-slot">{icon}</span> : null}
            <span className="sd-snackbar__message">{message}</span>
            {actionLabel ? <button type="button" className="sd-reset-btn sd-snackbar__action sd-focus" onClick={onAction}>{actionLabel}</button> : null}
        </div>
    );
}

/** Put once near the root of a screen tree; children can then call useSnackbar(). One message at a time. */
export function SnackbarProvider({ children }: { children: ReactNode }) {
    const [current, setCurrent] = useState<(SnackbarOptions & { key: number; leaving?: boolean }) | null>(null);
    const timers = useRef<number[]>([]);
    const clearTimers = () => { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = []; };

    const show = useCallback((options: SnackbarOptions) => {
        clearTimers();
        const key = Date.now();
        setCurrent({ ...options, key });
        const duration = options.duration ?? (options.actionLabel ? 5000 : 3000);
        timers.current.push(
            window.setTimeout(() => setCurrent((c) => (c && c.key === key ? { ...c, leaving: true } : c)), duration),
            window.setTimeout(() => setCurrent((c) => (c && c.key === key ? null : c)), duration + 160),
        );
    }, []);
    useEffect(() => clearTimers, []);

    return (
        <SnackbarContext.Provider value={show}>
            {children}
            {typeof document !== 'undefined' && createPortal(
                <div className="sd-snackbar-host sd-root" aria-live="polite">
                    {current ? (
                        <Snackbar
                            key={current.key}
                            message={current.message}
                            type={current.type}
                            icon={current.icon}
                            actionLabel={current.actionLabel}
                            leaving={current.leaving}
                            onAction={() => { current.onAction?.(); clearTimers(); setCurrent(null); }}
                        />
                    ) : null}
                </div>,
                document.body,
            )}
        </SnackbarContext.Provider>
    );
}
