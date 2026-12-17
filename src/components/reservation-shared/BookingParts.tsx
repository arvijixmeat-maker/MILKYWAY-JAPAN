import type { CSSProperties, ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { LINE_URL, SI } from '../common-shell/seed';
import { SIcon } from '../common-shell/ShellIcons';
import { isUsableImage, MW_STICKY_TOP } from '../desktop-primitives/mwTokens';
import { DesktopLayout } from '../layout-desktop/DesktopLayout';
import { MPhoto } from '../mobile/mobileUi';
import { BI, BK_RED, BK_STEPS, bareName, type BookingStepNo, type CustomerInfo } from './bookingShared';
import { BoxButton, BoxButtonLink, Checkbox, MultilineTextField, SEED, TextField } from '../../design-system';
import { productPath } from '../../lib/tourPath';

/** Building blocks of the booking screens (Claude Design: Booking / Booking2 / Booking3, BookingM1–M3). */

const NUM_TABULAR: CSSProperties = { fontVariantNumeric: 'tabular-nums' };

/* ------------------------------------------------------------------ buttons */

/** Design-system BoxButton, large and full width. `href` renders a link that opens in a new tab (PayPal). */
export function BkButton({
    children, onClick, href, disabled, variant = 'primary', style,
}: { children: ReactNode; onClick?: () => void; href?: string; disabled?: boolean; variant?: 'primary' | 'tertiary'; style?: CSSProperties }) {
    if (href && !disabled) {
        return <BoxButtonLink href={href} target="_blank" size="large" variant={variant} fullWidth style={style}>{children}</BoxButtonLink>;
    }
    return <BoxButton size="large" variant={variant} fullWidth onClick={onClick} disabled={disabled} style={style}>{children}</BoxButton>;
}

/** LINE link as a tertiary BoxButton (「LINEでお問い合わせ」). */
export function LineButton({ label, height = 48, style }: { label: string; height?: number; style?: CSSProperties }) {
    return (
        <BoxButtonLink
            href={LINE_URL}
            target="_blank"
            size={height <= 40 ? 'small' : 'medium'}
            variant="tertiary"
            fullWidth
            prefix={<SIcon d={SI.line} size={16} width={1.6} style={{ fill: '#06C755', color: '#06C755' }} />}
            style={{ height, fontSize: 14, ...style }}
        >
            {label}
        </BoxButtonLink>
    );
}

/* ------------------------------------------------------------------ steppers */

export function StepperPC({ step }: { step: BookingStepNo }) {
    return (
        <ol aria-label="予約ステップ" style={{ margin: '28px 0 0', padding: 0, listStyle: 'none', display: 'flex', gap: 12 }}>
            {BK_STEPS.map((s, i) => {
                const n = i + 1;
                const done = n < step;
                const on = n === step;
                return (
                    <li key={s.label} aria-current={on || undefined} style={{ flex: '1 1 0', display: 'flex', flexDirection: 'column', gap: 10 }}>
                        <span aria-hidden="true" style={{ height: 4, borderRadius: 9999, background: done || on ? SEED.color.gray900 : SEED.color.gray200 }} />
                        <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 700, letterSpacing: '0.04em', color: done || on ? SEED.color.gray900 : SEED.color.gray400 }}>
                                STEP {n}
                                {done && (
                                    <span style={{ width: 16, height: 16, borderRadius: 9999, background: SEED.color.gray900, color: SEED.color.gray00, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <SIcon d={BI.check} size={11} width={2.4} />
                                    </span>
                                )}
                            </span>
                            <span style={{ fontSize: 15, fontWeight: on ? 700 : 400, color: on ? SEED.color.gray900 : done ? SEED.color.gray700 : SEED.color.gray500 }}>{s.label}</span>
                        </span>
                    </li>
                );
            })}
        </ol>
    );
}

export function StepperM({ step }: { step: BookingStepNo }) {
    return (
        <ol aria-label="予約ステップ" style={{ margin: 0, padding: '16px 20px 4px', listStyle: 'none', display: 'flex', gap: 8 }}>
            {BK_STEPS.map((s, i) => {
                const n = i + 1;
                const done = n < step;
                const on = n === step;
                return (
                    <li key={s.short} aria-current={on || undefined} style={{ flex: '1 1 0', display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
                        <span aria-hidden="true" style={{ height: 3, borderRadius: 9999, background: done || on ? SEED.color.gray900 : SEED.color.gray200 }} />
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 11, fontWeight: done || on ? 700 : 400, color: done || on ? SEED.color.gray900 : SEED.color.gray500, whiteSpace: 'nowrap' }}>
                            {n}. {s.short}
                            {done && <SIcon d={BI.check} size={12} width={2.4} />}
                        </span>
                    </li>
                );
            })}
        </ol>
    );
}

/* ------------------------------------------------------------------ PC page */

/**
 * PC booking page: site header and footer, the white band with back pill, breadcrumb, title and stepper,
 * then the grey body that holds the step's columns.
 */
export function BookingPagePC({
    step, title, sub, productName, productId, onBack, backLabel, children,
}: {
    step: BookingStepNo;
    title: string;
    sub: string;
    productName?: string;
    productId?: string;
    onBack?: () => void;
    backLabel?: string;
    children: ReactNode;
}) {
    const navigate = useNavigate();
    const go = (to: string) => (e: { preventDefault: () => void }) => {
        e.preventDefault();
        navigate(to);
    };
    const name = productName ? bareName(productName) : '';
    const crumb: CSSProperties = { color: SEED.color.gray600, textDecoration: 'none', whiteSpace: 'nowrap' };
    return (
        <DesktopLayout>
            <div lang="ja" style={{ background: SEED.color.gray50, color: SEED.color.gray900, fontFamily: SEED.font }}>
                <div style={{ background: SEED.color.gray00, borderBottom: `1px solid ${SEED.color.gray200}` }}>
                    <div style={{ maxWidth: 1120, margin: '0 auto', padding: '20px 32px 28px', boxSizing: 'border-box' }}>
                        <nav aria-label="現在地" style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 13, color: SEED.color.gray600, minWidth: 0 }}>
                            {onBack && (
                                <button type="button" onClick={onBack} style={{ flex: 'none', height: 34, padding: '0 14px 0 10px', border: `1px solid ${SEED.color.gray200}`, borderRadius: 9999, background: SEED.color.gray00, display: 'inline-flex', alignItems: 'center', gap: 4, color: SEED.color.gray900, fontFamily: 'inherit', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
                                    <SIcon d={BI.back} size={16} width={2} />
                                    {backLabel}
                                </button>
                            )}
                            <a href="/" onClick={go('/')} style={crumb}>ホーム</a>
                            <span aria-hidden="true">›</span>
                            <a href="/products" onClick={go('/products')} style={crumb}>ツアー一覧</a>
                            {name && (
                                <>
                                    <span aria-hidden="true">›</span>
                                    {productId ? (
                                        <a href={productPath(productId)} onClick={go(productPath(productId))} style={{ ...crumb, overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>{name}</a>
                                    ) : (
                                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>{name}</span>
                                    )}
                                </>
                            )}
                            <span aria-hidden="true">›</span>
                            <span style={{ color: SEED.color.gray900, fontWeight: 700, whiteSpace: 'nowrap' }}>予約</span>
                        </nav>
                        <h1 style={{ margin: '24px 0 6px', fontSize: 30, fontWeight: 700, color: SEED.color.gray900 }}>{title}</h1>
                        <p style={{ margin: 0, fontSize: 15, color: SEED.color.gray600 }}>{sub}</p>
                        <StepperPC step={step} />
                    </div>
                </div>
                <div style={{ maxWidth: 1120, margin: '0 auto', padding: '32px 32px 96px', boxSizing: 'border-box' }}>{children}</div>
            </div>
        </DesktopLayout>
    );
}

/** Two columns of the PC body: the step's sections and the sticky summary. */
export function PcColumns({ main, aside }: { main: ReactNode; aside: ReactNode }) {
    return (
        <div style={{ display: 'flex', gap: 32, alignItems: 'flex-start' }}>
            <div style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 20 }}>{main}</div>
            <aside aria-label="予約内容" style={{ flex: '0 0 380px', position: 'sticky', top: MW_STICKY_TOP + 24 }}>{aside}</aside>
        </div>
    );
}

const NumDot = ({ n, size }: { n: number; size: number }) => (
    <span style={{ flex: 'none', width: size, height: size, borderRadius: 9999, background: SEED.color.gray900, color: SEED.color.gray00, fontSize: size > 24 ? 13 : 12, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>{n}</span>
);

/** Numbered white card of the PC body. */
export function SectionPC({
    n, title, sub, right, children, style,
}: { n: number; title: string; sub?: ReactNode; right?: ReactNode; children: ReactNode; style?: CSSProperties }) {
    return (
        <section style={{ background: SEED.color.gray00, border: `1px solid ${SEED.color.gray200}`, borderRadius: 8, padding: '28px 32px', ...style }}>
            <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 20 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 30 }}>
                    <NumDot n={n} size={26} />
                    <h2 style={{ margin: 0, fontSize: 19, fontWeight: 700, color: SEED.color.gray900, lineHeight: '30px' }}>{title}</h2>
                    {right && <span style={{ marginLeft: 'auto', flex: 'none', display: 'flex', alignItems: 'center' }}>{right}</span>}
                </div>
                {sub && <span style={{ paddingLeft: 38, fontSize: 13, lineHeight: 1.6, color: SEED.color.gray600 }}>{sub}</span>}
            </div>
            {children}
        </section>
    );
}

/** Numbered band of the mobile screens, separated by an 8px grey rule. */
export function SectionM({
    n, title, sub, right, last, children,
}: { n: number; title: string; sub?: ReactNode; right?: ReactNode; last?: boolean; children: ReactNode }) {
    return (
        <section style={{ padding: last ? '20px 20px 28px' : '20px 20px 24px', borderBottom: last ? 'none' : `8px solid ${SEED.color.gray50}` }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
                    <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8, fontSize: 17, fontWeight: 700, color: SEED.color.gray900 }}>
                        <NumDot n={n} size={22} />
                        {title}
                    </h2>
                    {sub && <span style={{ paddingLeft: 30, fontSize: 12, lineHeight: 1.5, color: SEED.color.gray600 }}>{sub}</span>}
                </div>
                {right}
            </div>
            {children}
        </section>
    );
}

/* ------------------------------------------------------------------ summary */

/** Thumbnail that falls back to a grey tile when the photo is missing or broken. */
export function Thumb({ src, size, radius, alt = '' }: { src?: string; size: number; radius: number; alt?: string }) {
    return (
        <span style={{ position: 'relative', flex: 'none', width: size, height: size, borderRadius: radius, overflow: 'hidden', background: SEED.color.gray100, display: 'block' }}>
            {isUsableImage(src) && <MPhoto src={src} alt={alt} eager sizes={`${size * 2}px`} />}
        </span>
    );
}

/** Small chip on the summary ("ライト", "中央モンゴル · 3泊4日"). */
export const Chip = ({ children, outline }: { children: ReactNode; outline?: boolean }) => (
    <span style={{ height: 22, padding: '0 7px', borderRadius: 6, border: outline ? `1px solid ${SEED.color.gray200}` : 'none', background: outline ? SEED.color.gray00 : SEED.color.gray100, fontSize: 11, fontWeight: outline ? 700 : 400, color: outline ? SEED.color.gray900 : SEED.color.gray700, display: 'inline-flex', alignItems: 'center', whiteSpace: 'nowrap', boxSizing: 'border-box' }}>{children}</span>
);

/** Icon row of the PC summary ("旅行期間", "人数", options). */
export function AsideRow({ icon, k, v, sub, muted }: { icon: string; k: string; v: string; sub?: string; muted?: boolean }) {
    return (
        <div style={{ display: 'flex', gap: 12, padding: '16px 0', borderBottom: `1px solid ${SEED.color.gray100}` }}>
            <span style={{ flex: 'none', width: 36, height: 36, borderRadius: 8, background: SEED.color.gray50, color: SEED.color.gray700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <SIcon d={icon} size={18} width={1.6} />
            </span>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                <span style={{ fontSize: 12, color: SEED.color.gray600 }}>{k}</span>
                <span style={{ fontSize: 15, fontWeight: 700, color: muted ? SEED.color.gray500 : SEED.color.gray900 }}>{v}</span>
                {sub && <span style={{ fontSize: 12, color: SEED.color.gray600 }}>{sub}</span>}
            </span>
        </div>
    );
}

/** Grey box: travel total, the deposit paid now and the balance paid on site. */
export function PayTotals({
    total, totalNote, deposit, balance, compact,
}: { total: number; totalNote?: string; deposit: number; balance: number; compact?: boolean }) {
    const yen = (n: number) => `${Math.round(n).toLocaleString('ja-JP')}円`;
    return (
        <div style={{ padding: compact ? 16 : 18, borderRadius: 8, background: SEED.color.gray50, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
                <span style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <span style={{ fontSize: 14, fontWeight: 700, color: SEED.color.gray900 }}>旅行代金の合計</span>
                    {totalNote && <span style={{ fontSize: 12, color: SEED.color.gray600 }}>{totalNote}</span>}
                </span>
                <span style={{ fontSize: compact ? 17 : 20, fontWeight: 700, color: SEED.color.gray900, whiteSpace: 'nowrap', ...NUM_TABULAR }}>{yen(total)}</span>
            </div>
            {deposit > 0 && (
                <>
                    <div style={{ height: 1, background: SEED.color.gray200 }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                        <span style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <span style={{ fontSize: 14, fontWeight: 700, color: SEED.color.gray900 }}>お支払い総額</span>
                            <span style={{ fontSize: 12, color: SEED.color.gray600 }}><strong style={{ color: SEED.color.gray900 }}>今お支払い</strong> · 予約金 · PayPal</span>
                        </span>
                        <span style={{ fontSize: 18, fontWeight: 700, color: SEED.color.mint600, whiteSpace: 'nowrap', ...NUM_TABULAR }}>{yen(deposit)}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                        <span style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <span style={{ fontSize: 14, fontWeight: 700, color: SEED.color.gray900 }}>お支払い予定総額</span>
                            <span style={{ fontSize: 12, color: SEED.color.gray600 }}><strong style={{ color: SEED.color.gray700 }}>現地でお支払い</strong> · 残金 · 現金（日本円）</span>
                        </span>
                        <span style={{ fontSize: compact ? 15 : 16, fontWeight: 700, color: SEED.color.gray900, whiteSpace: 'nowrap', ...NUM_TABULAR }}>{yen(balance)}</span>
                    </div>
                </>
            )}
        </div>
    );
}

/** PC summary card: tour, the chosen rows, the totals and the step's button (children). */
export function SummaryCardPC({
    image, name, chips, rows, totals, children,
}: { image?: string; name: string; chips: { label: string; outline?: boolean }[]; rows: ReactNode; totals: ReactNode; children: ReactNode }) {
    return (
        <div style={{ background: SEED.color.gray00, border: `1px solid ${SEED.color.gray200}`, borderRadius: 8, overflow: 'hidden' }}>
            <div style={{ display: 'flex', gap: 14, padding: 20, borderBottom: `1px solid ${SEED.color.gray100}` }}>
                <Thumb src={image} size={84} radius={6} alt={name} />
                <span style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
                    {chips.length > 0 && (
                        <span style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                            {chips.map((c) => <Chip key={c.label} outline={c.outline}>{c.label}</Chip>)}
                        </span>
                    )}
                    <span style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.4, color: SEED.color.gray900 }}>{name}</span>
                </span>
            </div>
            <div style={{ padding: '0 20px' }}>{rows}</div>
            <div style={{ margin: '16px 20px 0' }}>{totals}</div>
            <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>{children}</div>
        </div>
    );
}

/** Mobile: tour thumbnail and name at the top of STEP 1 / 2. */
export function TourHeadM({ image, name, meta }: { image?: string; name: string; meta: string }) {
    return (
        <div style={{ padding: '16px 20px', display: 'flex', gap: 12, alignItems: 'center', borderBottom: `8px solid ${SEED.color.gray50}` }}>
            <Thumb src={image} size={56} radius={6} alt={name} />
            <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                {meta && <span style={{ fontSize: 12, color: SEED.color.gray600 }}>{meta}</span>}
                <span style={{ fontSize: 15, fontWeight: 700, color: SEED.color.gray900, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</span>
            </span>
        </div>
    );
}

/** Mobile sticky bottom bar: the amount on the left, the step's button on the right. */
export function BottomBarM({ caption, amount, button, error }: { caption: ReactNode; amount: string; button: ReactNode; error?: string }) {
    return (
        <div style={{ position: 'sticky', bottom: 0, zIndex: 30, background: SEED.color.gray00, borderTop: `1px solid ${SEED.color.gray200}`, padding: '10px 16px calc(14px + env(safe-area-inset-bottom))', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {error && <span role="alert" style={{ fontSize: 12, lineHeight: 1.5, color: BK_RED }}>{error}</span>}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <span style={{ fontSize: 11, color: SEED.color.gray600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{caption}</span>
                    <span aria-live="polite" style={{ fontSize: 18, fontWeight: 700, color: SEED.color.gray900, whiteSpace: 'nowrap', ...NUM_TABULAR }}>{amount}</span>
                </span>
                <div style={{ flex: 'none', width: 170 }}>{button}</div>
            </div>
        </div>
    );
}

/** Close (×) button for the mobile back bar. */
export function CloseBarButton({ onClick }: { onClick: () => void }) {
    return (
        <button type="button" aria-label="閉じる" onClick={onClick} style={{ width: 44, height: 44, border: 0, borderRadius: '50%', background: 'transparent', color: SEED.color.gray900, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}>
            <SIcon d={BI.close} size={22} width={1.8} />
        </button>
    );
}

/* ------------------------------------------------------------------ STEP 2 blocks */

/** Grey list: 旅行期間 / 人数 (+ options) of STEP 2 section 1. */
export function TripRows({ rows, compact }: { rows: { icon: string; k: string; v: string; sub?: string }[]; compact?: boolean }) {
    return (
        <div style={{ borderRadius: 8, background: SEED.color.gray50, overflow: 'hidden' }}>
            {rows.map((r, i) => (
                <div key={r.k} style={{ display: 'flex', alignItems: 'center', gap: compact ? 10 : 12, minHeight: compact ? 48 : 56, padding: compact ? '8px 14px' : '8px 16px', borderBottom: i < rows.length - 1 ? `1px solid ${SEED.color.gray100}` : 'none', boxSizing: 'border-box' }}>
                    {compact ? (
                        <span style={{ color: SEED.color.gray700, display: 'flex' }}><SIcon d={r.icon} size={18} width={1.6} /></span>
                    ) : (
                        <span style={{ flex: 'none', width: 32, height: 32, borderRadius: 8, background: SEED.color.gray00, color: SEED.color.gray700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <SIcon d={r.icon} size={18} width={1.6} />
                        </span>
                    )}
                    <span style={{ flex: 'none', width: compact ? undefined : 64, fontSize: 13, color: SEED.color.gray600, whiteSpace: 'nowrap' }}>{r.k}</span>
                    {compact ? (
                        <span style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 1, textAlign: 'right' }}>
                            <span style={{ fontSize: 14, fontWeight: 700, color: SEED.color.gray900 }}>{r.v}</span>
                            {r.sub && <span style={{ fontSize: 12, color: SEED.color.gray600 }}>{r.sub}</span>}
                        </span>
                    ) : (
                        <span style={{ flex: '1 1 auto', minWidth: 0, textAlign: 'right', fontSize: 15, fontWeight: 700, color: SEED.color.gray900 }}>
                            {r.v}
                            {r.sub && <span style={{ fontSize: 13, fontWeight: 400, color: SEED.color.gray600 }}> · {r.sub}</span>}
                        </span>
                    )}
                </div>
            ))}
        </div>
    );
}

/**
 * The customer form of STEP 2 (design-system TextField). PC: two columns, mail and requests full width.
 * `data-payment-field` sits on each input so Payment.tsx can scroll to the field with the error.
 */
export function CustomerFields({
    pc, info, onChange, memo, onMemo, error,
}: {
    pc: boolean;
    info: CustomerInfo;
    onChange: (k: keyof CustomerInfo, v: string) => void;
    memo: string;
    onMemo: (v: string) => void;
    error: (field: string) => string | undefined;
}) {
    const full: CSSProperties | undefined = pc ? { gridColumn: '1 / -1' } : undefined;
    const common = (field: keyof CustomerInfo) => ({
        indicator: '必須',
        required: true,
        value: info[field],
        invalid: !!error(field),
        errorMessage: error(field),
        'data-payment-field': field,
        onChange: (e: { target: { value: string } }) => onChange(field, e.target.value),
    });
    return (
        <div style={pc ? { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px 14px' } : { display: 'flex', flexDirection: 'column', gap: 20 }}>
            <TextField {...common('name')} label="お名前（漢字）" type="text" autoComplete="name" placeholder="山田 花子" />
            <TextField
                {...common('nameRomaji')}
                label="お名前（ローマ字・パスポート表記）"
                type="text"
                autoComplete="off"
                autoCapitalize="characters"
                placeholder="YAMADA HANAKO"
                inputStyle={{ textTransform: 'uppercase' }}
                onBlur={(e) => onChange('nameRomaji', e.target.value.toUpperCase())}
            />
            <TextField {...common('phone')} label="携帯電話番号" type="tel" autoComplete="tel" inputMode="tel" placeholder="090-1234-5678" description={pc ? undefined : '現地でのご連絡に使用します。'} />
            <TextField {...common('email')} label="メールアドレス" type="email" autoComplete="email" inputMode="email" placeholder="example@email.com" description="お申込み内容とPayPalのお支払いリンクをこのアドレスにお送りします。" style={full} />
            <MultilineTextField
                label="ご要望・特記事項"
                indicator="任意"
                rows={pc ? 4 : 3}
                placeholder="食物アレルギーやご希望のオプションなどがあればご記入ください"
                value={memo}
                onChange={(e) => onMemo(e.target.value)}
                data-payment-field="memo"
                style={full}
            />
        </div>
    );
}

/** "PayPal | クレジットカード・デビットカードも利用可" line. */
export function PayPalLine({ small }: { small?: boolean }) {
    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: small ? 6 : 8, fontSize: small ? 12 : 13, color: SEED.color.gray600, flexWrap: 'wrap' }}>
            <span style={{ color: SEED.color.gray900, display: 'flex' }}><SIcon d={BI.card} size={small ? 16 : 18} width={1.6} /></span>
            <strong style={{ color: SEED.color.gray900 }}>PayPal</strong>
            <span aria-hidden="true" style={{ width: 1, height: small ? 10 : 11, background: SEED.color.gray200 }} />
            クレジットカード・デビットカードも利用可
        </div>
    );
}

/** Dark-ruled card: the deposit is never refunded (DEPOSIT_POLICY). */
export function CancelPolicy({ policy, compact }: { policy: string; compact?: boolean }) {
    return (
        <div style={{ padding: compact ? '14px 16px' : '18px 20px', borderRadius: 8, border: `1px solid ${SEED.color.gray200}`, borderLeft: `4px solid ${SEED.color.gray900}` }}>
            <p style={{ margin: '0 0 6px', fontSize: compact ? 14 : 15, fontWeight: 700, color: SEED.color.gray900 }}>予約金は返金できません</p>
            <p style={{ margin: 0, fontSize: compact ? 12 : 13, lineHeight: 1.7, color: SEED.color.gray700 }}>{policy}</p>
        </div>
    );
}

export function Bullets({ items, compact, color = SEED.color.gray600 }: { items: string[]; compact?: boolean; color?: string }) {
    return (
        <ul style={{ margin: 0, listStyle: 'disc', padding: compact ? '0 0 0 18px' : '0 0 0 22px', fontSize: compact ? 12 : 13, lineHeight: compact ? 1.8 : 1.9, color }}>
            {items.map((t) => <li key={t}>{t}</li>)}
        </ul>
    );
}

/** Required agreement (design-system Checkbox in a box; terms and privacy links open in a new tab). */
export function AgreeBox({ on, onToggle, error, compact }: { on: boolean; onToggle: () => void; error?: string; compact?: boolean }) {
    return (
        <div data-payment-field="terms" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ background: SEED.color.gray00, border: `1px solid ${error ? BK_RED : on ? SEED.color.gray900 : SEED.color.gray200}`, borderRadius: SEED.radius.medium, padding: compact ? '12px 14px' : '16px 20px' }}>
                <Checkbox size={compact ? 'medium' : 'large'} checked={on} onCheckedChange={onToggle} aria-invalid={!!error || undefined} style={{ alignItems: 'flex-start' }}>
                    <span style={{ display: 'block', paddingTop: compact ? 3 : 6, fontSize: compact ? 13 : 14, lineHeight: 1.6, color: SEED.color.gray700 }}>
                        <strong style={{ color: SEED.color.gray900 }}>【必須】予約内容と予約金のお支払い方法を確認し、キャンセル規定に同意します。</strong>{' '}
                        <a href="/terms-of-service" target="_blank" rel="noopener noreferrer" style={{ color: SEED.color.gray700 }}>利用規約</a>
                        {' · '}
                        <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" style={{ color: SEED.color.gray700 }}>プライバシーポリシー</a>
                    </span>
                </Checkbox>
            </div>
            {error && <span role="alert" style={{ fontSize: 12, color: BK_RED }}>{error}</span>}
        </div>
    );
}
