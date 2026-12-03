import { useId } from 'react';
import type { ComponentPropsWithRef, CSSProperties, ReactNode } from 'react';
import { CheckGlyph } from './icons';
import { cx, flag, SWITCH_ROLE, useControllable } from './util';

type ButtonBase = Omit<ComponentPropsWithRef<'button'>, 'prefix' | 'onChange'>;

export interface ChipToggleButtonProps extends ButtonBase {
    size?: 'small' | 'medium';
    selected?: boolean;
    defaultSelected?: boolean;
    onSelectedChange?: (selected: boolean) => void;
    prefixIcon?: ReactNode;
    suffixIcon?: ReactNode;
}

/** Round chip that stays on / off (filters). Selected = dark gray fill. */
export function ChipToggleButton({
    size = 'medium', selected, defaultSelected = false, onSelectedChange, prefixIcon, suffixIcon,
    type = 'button', className, children, onClick, ...rest
}: ChipToggleButtonProps) {
    const [on, setOn] = useControllable(selected, defaultSelected, onSelectedChange);
    return (
        <button
            aria-pressed={on}
            {...rest}
            type={type}
            data-kind="toggle"
            data-size={size}
            data-selected={flag(on)}
            className={cx('sd-reset-btn sd-chip sd-focus', className)}
            onClick={(e) => { onClick?.(e); if (!e.defaultPrevented) setOn(!on); }}
        >
            {prefixIcon ? <span className="sd-icon-slot" data-pos="prefix">{prefixIcon}</span> : null}
            <span>{children}</span>
            {suffixIcon ? <span className="sd-icon-slot">{suffixIcon}</span> : null}
        </button>
    );
}

export interface ChoiceItem<V extends string = string> {
    value: V;
    label: ReactNode;
    disabled?: boolean;
}

export interface ChipRadioGroupProps<V extends string = string> {
    size?: 'small' | 'medium';
    items: Array<ChoiceItem<V> & { prefixIcon?: ReactNode; suffixIcon?: ReactNode }>;
    value?: V;
    defaultValue?: V;
    onValueChange?: (value: V) => void;
    'aria-label'?: string;
    className?: string;
    style?: CSSProperties;
}

/** One-of-many chips, 8px apart, wrapping. */
export function ChipRadioGroup<V extends string = string>({
    size = 'medium', items, value, defaultValue, onValueChange, className, style, ...aria
}: ChipRadioGroupProps<V>) {
    const [current, setCurrent] = useControllable<V | undefined>(value, defaultValue, onValueChange as (v: V | undefined) => void);
    return (
        <div role="radiogroup" {...aria} className={className} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, ...style }}>
            {items.map((item) => (
                <ChipToggleButton
                    key={item.value}
                    role="radio"
                    aria-pressed={undefined}
                    aria-checked={current === item.value}
                    size={size}
                    selected={current === item.value}
                    disabled={item.disabled}
                    prefixIcon={item.prefixIcon}
                    suffixIcon={item.suffixIcon}
                    onClick={(e) => { e.preventDefault(); setCurrent(item.value); }}
                >
                    {item.label}
                </ChipToggleButton>
            ))}
        </div>
    );
}

export interface BoxToggleButtonProps extends ButtonBase {
    size?: 'xsmall' | 'small' | 'medium' | 'large';
    variant?: 'primary' | 'primary-low' | 'secondary';
    selected?: boolean;
    defaultSelected?: boolean;
    onSelectedChange?: (selected: boolean) => void;
    prefixIcon?: ReactNode;
    suffixIcon?: ReactNode;
}

/** Square toggle (「フォロー」 ↔ 「フォロー中」 style). */
export function BoxToggleButton({
    size = 'medium', variant = 'secondary', selected, defaultSelected = false, onSelectedChange, prefixIcon, suffixIcon,
    type = 'button', className, children, onClick, ...rest
}: BoxToggleButtonProps) {
    const [on, setOn] = useControllable(selected, defaultSelected, onSelectedChange);
    return (
        <button
            {...rest}
            type={type}
            aria-pressed={on}
            data-size={size}
            data-variant={variant}
            data-selected={flag(on)}
            className={cx('sd-reset-btn sd-box-toggle sd-focus', className)}
            onClick={(e) => { onClick?.(e); if (!e.defaultPrevented) setOn(!on); }}
        >
            {prefixIcon ? <span className="sd-icon-slot">{prefixIcon}</span> : null}
            <span>{children}</span>
            {suffixIcon ? <span className="sd-icon-slot">{suffixIcon}</span> : null}
        </button>
    );
}

type InputBase = Omit<ComponentPropsWithRef<'input'>, 'size' | 'type' | 'checked' | 'defaultChecked' | 'onChange'>;

export interface CheckboxProps extends InputBase {
    size?: 'small' | 'medium' | 'large';
    shape?: 'squared' | 'circular' | 'ghost';
    bold?: boolean;
    checked?: boolean;
    defaultChecked?: boolean;
    indeterminate?: boolean;
    onCheckedChange?: (checked: boolean) => void;
    children?: ReactNode;
}

/** Checkbox with its label. The real <input> stays in the label for keyboard and screen readers. */
export function Checkbox({
    size = 'medium', shape = 'squared', bold = false, checked, defaultChecked = false, indeterminate = false,
    onCheckedChange, disabled, className, style, children, ...rest
}: CheckboxProps) {
    const [on, setOn] = useControllable(checked, defaultChecked, onCheckedChange);
    return (
        <label
            className={cx('sd-check', className)}
            style={style}
            data-size={size}
            data-shape={shape}
            data-bold={flag(bold)}
            data-on={flag(on || indeterminate)}
            data-disabled={flag(disabled)}
        >
            <input
                {...rest}
                type="checkbox"
                className="sd-visually-hidden"
                checked={on}
                disabled={disabled}
                aria-checked={indeterminate ? 'mixed' : undefined}
                onChange={(e) => setOn(e.target.checked)}
            />
            <span className="sd-check__box" aria-hidden="true">
                {indeterminate
                    ? <span className="sd-check__dash" />
                    : <span className="sd-check__glyph"><CheckGlyph /></span>}
            </span>
            {children ? <span>{children}</span> : null}
        </label>
    );
}

export interface RadioGroupProps<V extends string = string> {
    size?: 'small' | 'medium' | 'large';
    items: ChoiceItem<V>[];
    value?: V;
    defaultValue?: V;
    onValueChange?: (value: V) => void;
    name?: string;
    orientation?: 'vertical' | 'horizontal';
    'aria-label'?: string;
    'aria-labelledby'?: string;
    className?: string;
    style?: CSSProperties;
}

/** Round radio buttons with labels. */
export function RadioGroup<V extends string = string>({
    size = 'medium', items, value, defaultValue, onValueChange, name, orientation = 'vertical', className, style, ...aria
}: RadioGroupProps<V>) {
    const autoName = useId();
    const [current, setCurrent] = useControllable<V | undefined>(value, defaultValue, onValueChange as (v: V | undefined) => void);
    return (
        <div role="radiogroup" {...aria} className={cx('sd-radio-group', className)} data-orientation={orientation} style={style}>
            {items.map((item) => {
                const on = current === item.value;
                return (
                    <label key={item.value} className="sd-radio" data-size={size} data-on={flag(on)} data-disabled={flag(item.disabled)}>
                        <input
                            type="radio"
                            className="sd-visually-hidden"
                            name={name ?? autoName}
                            value={item.value}
                            checked={on}
                            disabled={item.disabled}
                            onChange={() => setCurrent(item.value)}
                        />
                        <span className="sd-radio__ring" aria-hidden="true"><span className="sd-radio__dot" /></span>
                        <span>{item.label}</span>
                    </label>
                );
            })}
        </div>
    );
}

/**
 * The radio circle alone, for card-style choices whose own button carries role="radio" (tour head-count / option cards).
 * Mint ring with a dark dot when checked; decorative (aria-hidden).
 */
export function RadioMark({ checked }: { checked: boolean }) {
    return (
        <span className="sd-radio__ring" data-on={flag(checked)} aria-hidden="true">
            <span className="sd-radio__dot" />
        </span>
    );
}

export interface SwitchProps extends InputBase {
    checked?: boolean;
    defaultChecked?: boolean;
    onCheckedChange?: (checked: boolean) => void;
}

/** On / off switch (52×30 track). Give it an aria-label (it is its own <label>, so do not wrap it in another). */
export function Switch({ checked, defaultChecked = false, onCheckedChange, disabled, className, style, ...rest }: SwitchProps) {
    const [on, setOn] = useControllable(checked, defaultChecked, onCheckedChange);
    return (
        <label className={cx('sd-switch', className)} style={style} data-on={flag(on)} data-disabled={flag(disabled)}>
            <input
                {...rest}
                type="checkbox"
                role={SWITCH_ROLE}
                className="sd-visually-hidden"
                checked={on}
                disabled={disabled}
                onChange={(e) => setOn(e.target.checked)}
            />
            <span className="sd-switch__track" aria-hidden="true">
                <span className="sd-switch__handle" />
            </span>
        </label>
    );
}
