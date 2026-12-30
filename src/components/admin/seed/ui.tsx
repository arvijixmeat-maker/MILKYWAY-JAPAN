import React, { useEffect, useId, useRef } from 'react';
import { SdIcon, type SdIconName } from './icons';
import { s } from './style';

/** Seed 디자인 시스템 부품 — 시안이 쓰는 크기(small) · 색 그대로 */

type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'white' | 'danger';
interface ButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'type'> {
    variant?: ButtonVariant;
    size?: 'xsmall' | 'small';
    full?: boolean;
    href?: string;
    target?: string;
}
export const BoxButton: React.FC<ButtonProps> = ({ variant = 'tertiary', size = 'small', full, href, target, className = '', children, ...rest }) => {
    const cls = `sdx-btn sdx-btn-${variant}${size === 'xsmall' ? ' xs' : ''}${full ? ' full' : ''} ${className}`;
    if (href && !rest.disabled) {
        return (
            <a className={cls} href={href} target={target} rel={target ? 'noopener noreferrer' : undefined} title={rest.title} aria-label={rest['aria-label']}>
                {children}
            </a>
        );
    }
    return <button type="button" className={cls} {...rest}>{children}</button>;
};

export const TextButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { href?: string }> = ({ href, className = '', children, ...rest }) => (
    href
        ? <a className={`sdx-textbtn ${className}`} href={href}>{children}</a>
        : <button type="button" className={`sdx-textbtn ${className}`} {...rest}>{children}</button>
);

/** 40px 네모 아이콘 버튼 */
export const IconButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { icon: SdIconName; label: string; size?: number; plain?: boolean; iconSize?: number }> = ({
    icon, label, size = 40, plain, iconSize = 18, className = '', style, ...rest
}) => (
    <button
        type="button" aria-label={label} title={label} className={`sdx-iconbtn${plain ? ' plain' : ''} ${className}`}
        style={{ width: size, height: size, ...style }} {...rest}
    >
        <SdIcon name={icon} size={iconSize} />
    </button>
);

export const InlineAlert: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <div role="status" className="sdx-alert"><span>{children}</span></div>
);

interface FieldShell { label?: React.ReactNode; help?: React.ReactNode; className?: string; style?: React.CSSProperties }
type InputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'prefix' | 'style'> & FieldShell & { suffix?: React.ReactNode };

export const TextField = React.forwardRef<HTMLInputElement, InputProps>(({ label, help, className = '', style, suffix, id, ...rest }, ref) => {
    const auto = useId();
    const fid = id || auto;
    return (
        <div className={`sdx-field ${className}`} style={style}>
            {label && <label className="sdx-label" htmlFor={fid}>{label}</label>}
            <div className={`sdx-box${rest.readOnly ? ' ro' : ''}${rest.disabled ? ' off' : ''}`}>
                <input id={fid} ref={ref} {...rest} />
                {suffix && <span className="sdx-suffix">{suffix}</span>}
            </div>
            {help && <p className="sdx-help">{help}</p>}
        </div>
    );
});
TextField.displayName = 'TextField';

/** 금액 · 숫자 칸 — 쉼표를 넣어 보여 주고 숫자만 돌려준다 */
export const NumberField: React.FC<Omit<InputProps, 'value' | 'onChange'> & { value: number | string; onValue: (raw: string) => void }> = ({ value, onValue, ...rest }) => {
    const digits = String(value ?? '').replace(/[^\d]/g, '');
    return (
        <TextField
            inputMode="numeric" {...rest}
            value={digits ? Number(digits).toLocaleString('ja-JP') : ''}
            onChange={(e) => onValue(e.target.value.replace(/[^\d]/g, ''))}
        />
    );
};

export const SelectBox: React.FC<Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'style' | 'onChange'> & FieldShell & { onValue: (v: string) => void }> = ({
    label, help, className = '', style, id, onValue, children, ...rest
}) => {
    const auto = useId();
    const fid = id || auto;
    return (
        <div className={`sdx-field ${className}`} style={style}>
            {label && <label className="sdx-label" htmlFor={fid}>{label}</label>}
            <div className={`sdx-box sdx-select${rest.disabled ? ' off' : ''}`}>
                <select id={fid} {...rest} onChange={(e) => onValue(e.target.value)}>{children}</select>
                <span className="sdx-chev"><SdIcon name="down" size={18} /></span>
            </div>
            {help && <p className="sdx-help">{help}</p>}
        </div>
    );
};

export const MultilineTextField = React.forwardRef<HTMLTextAreaElement, Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'style'> & FieldShell>(({
    label, help, className = '', style, id, ...rest
}, ref) => {
    const auto = useId();
    const fid = id || auto;
    return (
        <div className={`sdx-field ${className}`} style={style}>
            {label && <label className="sdx-label" htmlFor={fid}>{label}</label>}
            <div className="sdx-area"><textarea id={fid} ref={ref} {...rest} /></div>
            {help && <p className="sdx-help">{help}</p>}
        </div>
    );
});
MultilineTextField.displayName = 'MultilineTextField';

export const Checkbox: React.FC<{ checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; children: React.ReactNode }> = ({ checked, onChange, disabled, children }) => (
    <label className={`sdx-check${disabled ? ' off' : ''}`}>
        <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
        <span className="sdx-check-box" aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.500 4.500 4.500L19 7.500" /></svg>
        </span>
        <span>{children}</span>
    </label>
);

export const ChipToggleButton: React.FC<{ selected: boolean; onClick: () => void; children: React.ReactNode; title?: string }> = ({ selected, onClick, children, title }) => (
    <button type="button" className="sdx-chip" aria-pressed={selected} onClick={onClick} title={title}>{children}</button>
);

/** 회색 작은 알약 (0 / 2 완료 …) */
export const Pill: React.FC<{ children: React.ReactNode; tone?: 'gray' | 'mint' | 'red' | 'blue' }> = ({ children, tone = 'gray' }) => (
    <span className={`sdx-pill ${tone}`}>{children}</span>
);

export const Progress: React.FC<{ percent: number }> = ({ percent }) => (
    <div className="sdx-progress"><div style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} /></div>
);

/** 흰 카드(테두리 · 라운드 20) + 제목 줄 */
export const Panel: React.FC<{ title: React.ReactNode; sub?: React.ReactNode; right?: React.ReactNode; style?: React.CSSProperties; className?: string; id?: string; children?: React.ReactNode }> = ({
    title, sub, right, style, className = '', id, children,
}) => (
    <section className={`sdx-panel ${className}`} style={style} id={id}>
        <div style={s('min-height:28px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px')}>
            <div style={{ minWidth: 0 }}>
                <h2 style={s('font-size:18px;font-weight:bold;line-height:135%')}>{title}</h2>
                {sub && <p style={s('margin-top:2px;font-size:13px;line-height:150%;color:(gray-700)')}>{sub}</p>}
            </div>
            {right}
        </div>
        {children}
    </section>
);

/** 이름 · 값 줄 */
export const InfoList: React.FC<{ rows: Array<[string, React.ReactNode] | null | false | undefined> }> = ({ rows }) => (
    <dl className="sdx-info">
        {rows.filter((r): r is [string, React.ReactNode] => !!r).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
    </dl>
);

/** 머리 부분의 네모 칸 — 누르면 그 단계 · 그 묶음으로 */
export const Tile: React.FC<{
    icon: SdIconName; label: string; value: React.ReactNode; note?: React.ReactNode; current?: boolean; onClick?: () => void; href?: string; valueSize?: number;
}> = ({ icon, label, value, note, current, onClick, href, valueSize = 28 }) => {
    const inner = (
        <>
            <span style={s('display:flex;align-items:center;gap:10px')}>
                <span className="sdx-tile-ico"><SdIcon name={icon} /></span>
                <span style={s('font-size:14px;font-weight:bold;line-height:135%')}>{label}</span>
            </span>
            <span style={s('display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:2px 8px')}>
                <span className="num" style={{ fontSize: valueSize, fontWeight: 'bold', lineHeight: '120%' }}>{value}</span>
                <span className="sdx-tile-note">{note}</span>
            </span>
        </>
    );
    if (href) return <a className="sdx-tile" href={href}>{inner}</a>;
    if (!onClick) return <div className="sdx-tile still">{inner}</div>;
    return <button type="button" className="sdx-tile" aria-current={current ? 'true' : undefined} onClick={onClick}>{inner}</button>;
};

/** 오른쪽에서 여는 창 — 등록 · 선택 · 전환 (휴대폰에서는 화면 전체) */
export const Sheet: React.FC<{
    title: string; description?: React.ReactNode; width?: number; onClose: () => void; footer?: React.ReactNode; locked?: boolean;
    /** 문서 편집기 위에서 열 때 */
    over?: boolean; children: React.ReactNode;
}> = ({ title, description, width = 560, onClose, footer, locked, over, children }) => {
    const titleId = useId();
    const boxRef = useRef<HTMLElement>(null);
    const closeRef = useRef(onClose);
    const lockRef = useRef(!!locked);
    useEffect(() => { closeRef.current = onClose; lockRef.current = !!locked; });
    useEffect(() => {
        const prev = document.activeElement as HTMLElement | null;
        boxRef.current?.focus();
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'Escape' || lockRef.current) return;
            e.stopPropagation();
            closeRef.current();
        };
        document.addEventListener('keydown', onKey);
        const overflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = overflow;
            prev?.focus?.();
        };
    }, []);
    return (
        <div className={`seed sdx-scrim${over ? ' over' : ''}`} data-mw-overlay onMouseDown={(e) => { if (!locked && e.target === e.currentTarget) onClose(); }}>
            <section ref={boxRef} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className="sdx-sheet" style={{ width }}>
                <div className="sdx-sheet-head">
                    <div>
                        <h1 id={titleId} style={s('font-size:24px;font-weight:bold;line-height:135%')}>{title}</h1>
                        {description && <p style={s('margin-top:4px;font-size:14px;line-height:150%;color:(gray-700)')}>{description}</p>}
                    </div>
                    <button type="button" className="sdx-close" aria-label="닫기" disabled={locked} onClick={onClose}><SdIcon name="close" size={20} /></button>
                </div>
                <div className="sdx-sheet-body">{children}</div>
                {footer && <div className="sdx-sheet-foot">{footer}</div>}
            </section>
        </div>
    );
};

/** 목록이 비었을 때 */
export const Empty: React.FC<{ children: React.ReactNode }> = ({ children }) => <div className="sdx-empty">{children}</div>;
