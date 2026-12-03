import type { ComponentPropsWithRef, ReactNode } from 'react';
import { cx, flag } from './util';

type ButtonBase = Omit<ComponentPropsWithRef<'button'>, 'prefix'>;

export type BoxButtonSize = 'xsmall' | 'small' | 'medium' | 'large' | 'xlarge';
export type BoxButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'danger' | 'outlined' | 'ghost';

export interface BoxButtonProps extends ButtonBase {
    size?: BoxButtonSize;
    variant?: BoxButtonVariant;
    /** Shows a spinner and blocks clicks (the button keeps its width). */
    loading?: boolean;
    fullWidth?: boolean;
    prefix?: ReactNode;
    suffix?: ReactNode;
}

/** Main button. Heights 32 / 40 / 48 / 56 / 64, radius 8, bold. */
export function BoxButton({
    size = 'medium', variant = 'primary', loading = false, fullWidth = false, prefix, suffix,
    type = 'button', disabled, className, children, ...rest
}: BoxButtonProps) {
    return (
        <button
            {...rest}
            type={type}
            disabled={disabled || loading}
            aria-busy={loading || undefined}
            data-loading={flag(loading)}
            data-size={size}
            data-variant={variant}
            data-full={flag(fullWidth)}
            className={cx('sd-box-btn', className)}
        >
            {loading
                ? <span className="sd-box-btn__spinner" aria-hidden="true" />
                : prefix ? <span className="sd-icon-slot">{prefix}</span> : null}
            {children}
            {suffix ? <span className="sd-icon-slot">{suffix}</span> : null}
        </button>
    );
}

export interface BoxButtonLinkProps extends Omit<ComponentPropsWithRef<'a'>, 'prefix'> {
    size?: BoxButtonSize;
    variant?: BoxButtonVariant;
    fullWidth?: boolean;
    prefix?: ReactNode;
    suffix?: ReactNode;
}

/** BoxButton look for a link (PayPal, LINE …). External links open in a new tab with rel=noopener. */
export function BoxButtonLink({
    size = 'medium', variant = 'primary', fullWidth = false, prefix, suffix, className, children, target, rel, ...rest
}: BoxButtonLinkProps) {
    return (
        <a
            {...rest}
            target={target}
            rel={target === '_blank' ? rel ?? 'noopener noreferrer' : rel}
            data-size={size}
            data-variant={variant}
            data-full={flag(fullWidth)}
            className={cx('sd-box-btn', className)}
        >
            {prefix ? <span className="sd-icon-slot">{prefix}</span> : null}
            {children}
            {suffix ? <span className="sd-icon-slot">{suffix}</span> : null}
        </a>
    );
}

export interface TextButtonProps extends ButtonBase {
    size?: 'small' | 'medium' | 'large';
    variant?: 'primary' | 'secondary' | 'secondary-low' | 'accent' | 'danger';
    buttonStyle?: 'basic' | 'underlined';
    bold?: boolean;
    prefixIcon?: ReactNode;
    suffixIcon?: ReactNode;
}

/** Text-only button for low-emphasis actions (「もっと見る」「変更」…). */
export function TextButton({
    size = 'medium', variant = 'secondary', buttonStyle = 'basic', bold = false, prefixIcon, suffixIcon,
    type = 'button', className, children, ...rest
}: TextButtonProps) {
    return (
        <button
            {...rest}
            type={type}
            data-size={size}
            data-variant={variant}
            data-bold={flag(bold)}
            data-underlined={flag(buttonStyle === 'underlined')}
            className={cx('sd-reset-btn sd-text-btn sd-focus', className)}
        >
            {prefixIcon ? <span className="sd-icon-slot">{prefixIcon}</span> : null}
            <span>{children}</span>
            {suffixIcon ? <span className="sd-icon-slot">{suffixIcon}</span> : null}
        </button>
    );
}

export interface ChipButtonProps extends ButtonBase {
    size?: 'small' | 'medium';
    /** Number shown after the label in the brand colour (e.g. a result count). */
    count?: ReactNode;
    prefixIcon?: ReactNode;
    suffixIcon?: ReactNode;
}

/** Round outlined chip that runs an action (opens a filter, a sheet …). */
export function ChipButton({ size = 'medium', count, prefixIcon, suffixIcon, type = 'button', className, children, ...rest }: ChipButtonProps) {
    return (
        <button {...rest} type={type} data-kind="action" data-size={size} className={cx('sd-reset-btn sd-chip sd-focus', className)}>
            {prefixIcon ? <span className="sd-icon-slot" data-pos="prefix">{prefixIcon}</span> : null}
            <span>{children}</span>
            {count != null ? <span className="sd-chip__count">{count}</span> : null}
            {suffixIcon ? <span className="sd-icon-slot">{suffixIcon}</span> : null}
        </button>
    );
}
