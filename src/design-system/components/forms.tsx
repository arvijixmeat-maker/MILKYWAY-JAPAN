import { useId, useState } from 'react';
import type { ChangeEvent, ComponentPropsWithRef, CSSProperties, ReactNode } from 'react';
import { ChevronDownGlyph } from './icons';
import { cx, flag } from './util';

interface FieldFrame {
    label?: ReactNode;
    /** Small text after the label, e.g. 「任意」 or 「必須」. */
    indicator?: ReactNode;
    description?: ReactNode;
    /** Shown instead of the description while `invalid`. */
    errorMessage?: ReactNode;
    invalid?: boolean;
    className?: string;
    style?: CSSProperties;
}

/** Label, help text and the ids that tie them to the control. */
function useFieldIds(id: string | undefined) {
    const auto = useId();
    const controlId = id ?? `sd-field-${auto}`;
    return { controlId, labelId: `${controlId}-label`, messageId: `${controlId}-message` };
}

function Label({ id, htmlFor, label, indicator }: { id: string; htmlFor: string; label?: ReactNode; indicator?: ReactNode }) {
    if (!label) return null;
    return (
        <label id={id} htmlFor={htmlFor} className="sd-field__label">
            <span>{label}</span>
            {indicator ? <span className="sd-field__indicator">{indicator}</span> : null}
        </label>
    );
}

/** Text length the way the counter shows it (as the visitor sees characters). */
const lengthOf = (v: unknown) => [...String(v ?? '')].length;

type InputBase = Omit<ComponentPropsWithRef<'input'>, 'size' | 'prefix' | 'className' | 'style'>;

export interface TextFieldProps extends InputBase, FieldFrame {
    size?: 'small' | 'medium' | 'large';
    variant?: 'outlined' | 'underlined';
    prefix?: ReactNode;
    suffix?: ReactNode;
    /** Extra style for the <input> itself (style / className go to the outer box). */
    inputStyle?: CSSProperties;
    /** Show the n/max counter when maxLength is set (default true). False keeps the limit without the counter. */
    showCounter?: boolean;
}

/** One-line input with label, help / error text and an optional character counter (maxLength). */
export function TextField({
    size = 'medium', variant = 'outlined', label, indicator, description, errorMessage, invalid = false,
    prefix, suffix, inputStyle, showCounter = true, className, style, id, disabled, readOnly, maxLength, value, defaultValue, onChange, ...rest
}: TextFieldProps) {
    const ids = useFieldIds(id);
    const [innerLen, setInnerLen] = useState(() => lengthOf(defaultValue));
    const count = value !== undefined ? lengthOf(value) : innerLen;
    const message = invalid && errorMessage ? errorMessage : description;
    return (
        <div
            className={cx('sd-field', className)}
            style={style}
            data-size={size}
            data-variant={variant}
            data-invalid={flag(invalid)}
            data-disabled={flag(disabled)}
            data-readonly={flag(readOnly)}
        >
            <Label id={ids.labelId} htmlFor={ids.controlId} label={label} indicator={indicator} />
            <div className="sd-field__control">
                {prefix ? <span className="sd-field__affix">{prefix}</span> : null}
                <input
                    {...rest}
                    id={ids.controlId}
                    className="sd-field__input"
                    style={inputStyle}
                    disabled={disabled}
                    readOnly={readOnly}
                    maxLength={maxLength}
                    value={value}
                    defaultValue={defaultValue}
                    aria-invalid={invalid || undefined}
                    aria-describedby={message ? ids.messageId : undefined}
                    onChange={(e: ChangeEvent<HTMLInputElement>) => { setInnerLen(lengthOf(e.target.value)); onChange?.(e); }}
                />
                {suffix ? <span className="sd-field__affix">{suffix}</span> : null}
            </div>
            {message || (maxLength && showCounter) ? (
                <div className="sd-field__foot">
                    {message ? <span id={ids.messageId} className="sd-field__message">{message}</span> : null}
                    {maxLength && showCounter ? <span className="sd-field__count"><span className="sd-field__count-now">{count}</span>/{maxLength}</span> : null}
                </div>
            ) : null}
        </div>
    );
}

type TextareaBase = Omit<ComponentPropsWithRef<'textarea'>, 'className' | 'style'>;

export interface MultilineTextFieldProps extends TextareaBase, FieldFrame {}

/** Multi-line input (requests, reviews). Counter sits inside the box. */
export function MultilineTextField({
    label, indicator, description, errorMessage, invalid = false, className, style, id, disabled, readOnly,
    maxLength, rows = 4, value, defaultValue, onChange, ...rest
}: MultilineTextFieldProps) {
    const ids = useFieldIds(id);
    const [innerLen, setInnerLen] = useState(() => lengthOf(defaultValue));
    const count = value !== undefined ? lengthOf(value) : innerLen;
    const message = invalid && errorMessage ? errorMessage : description;
    return (
        <div
            className={cx('sd-field', className)}
            style={style}
            data-multiline=""
            data-invalid={flag(invalid)}
            data-disabled={flag(disabled)}
            data-readonly={flag(readOnly)}
        >
            <Label id={ids.labelId} htmlFor={ids.controlId} label={label} indicator={indicator} />
            <div className="sd-field__control">
                <textarea
                    {...rest}
                    id={ids.controlId}
                    className="sd-field__input sd-field__textarea"
                    rows={rows}
                    disabled={disabled}
                    readOnly={readOnly}
                    maxLength={maxLength}
                    value={value}
                    defaultValue={defaultValue}
                    aria-invalid={invalid || undefined}
                    aria-describedby={message ? ids.messageId : undefined}
                    onChange={(e) => { setInnerLen(lengthOf(e.target.value)); onChange?.(e); }}
                />
                {maxLength ? <div className="sd-field__count"><span className="sd-field__count-now">{count}</span>/{maxLength}</div> : null}
            </div>
            {message ? <div className="sd-field__foot"><span id={ids.messageId} className="sd-field__message">{message}</span></div> : null}
        </div>
    );
}

type SelectBase = Omit<ComponentPropsWithRef<'select'>, 'size' | 'className' | 'style' | 'onChange' | 'value' | 'defaultValue'>;

export interface SelectBoxProps extends SelectBase, FieldFrame {
    size?: 'small' | 'medium' | 'large';
    items: Array<{ value: string; label: string; disabled?: boolean }>;
    /** First, unselectable line. */
    placeholder?: string;
    value?: string;
    defaultValue?: string;
    onValueChange?: (value: string) => void;
}

/** Native select (the phone's own picker) styled like the outlined TextField. */
export function SelectBox({
    size = 'medium', items, placeholder = '選択してください', label, indicator, description, errorMessage, invalid = false,
    className, style, id, disabled, value, defaultValue, onValueChange, ...rest
}: SelectBoxProps) {
    const ids = useFieldIds(id);
    const [inner, setInner] = useState(defaultValue ?? '');
    const current = value ?? inner;
    const message = invalid && errorMessage ? errorMessage : description;
    return (
        <div className={cx('sd-field', className)} style={style} data-size={size} data-invalid={flag(invalid)} data-disabled={flag(disabled)}>
            <Label id={ids.labelId} htmlFor={ids.controlId} label={label} indicator={indicator} />
            <div className="sd-field__control">
                <select
                    {...rest}
                    id={ids.controlId}
                    className="sd-field__input sd-field__select"
                    disabled={disabled}
                    value={current}
                    data-empty={flag(!current)}
                    aria-invalid={invalid || undefined}
                    aria-describedby={message ? ids.messageId : undefined}
                    onChange={(e) => { setInner(e.target.value); onValueChange?.(e.target.value); }}
                >
                    <option value="" disabled>{placeholder}</option>
                    {items.map((item) => <option key={item.value} value={item.value} disabled={item.disabled}>{item.label}</option>)}
                </select>
                <ChevronDownGlyph className="sd-field__chevron" />
            </div>
            {message ? <div className="sd-field__foot"><span id={ids.messageId} className="sd-field__message">{message}</span></div> : null}
        </div>
    );
}
