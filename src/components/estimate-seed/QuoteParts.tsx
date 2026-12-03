import { useRef, type CSSProperties, type ReactNode } from 'react';
import { LINE_URL } from '../common-shell/seed';
import { SIcon } from '../common-shell/ShellIcons';
import { BI } from '../reservation-shared/bookingShared';
import { MPhoto } from '../mobile/mobileUi';
import { useSpotImages } from '../../hooks/useSpotImages';
import { Q_FLOW, Q_REGIONS, Q_SECTIONS, type QuoteRequest } from './quoteSeed';
import { Q_CHECK, Q_INPUT, Q_RED, errBorder, jpDateText, scrollToSection, useQGo } from './quoteUi';
import { SEED } from '../../design-system';

/* Building blocks of the custom-quote pages (Claude Design QuoteLanding / Quote / QuoteDone); `pc` picks the PC sizes. */

const LINE_FILL = 'M12 4C7 4 3 7.1 3 11c0 2.4 1.6 4.6 4 5.9L6.3 20l3.9-2.3c.6.1 1.2.1 1.8.1 5 0 9-3.1 9-7s-4-6.8-9-6.8z';
const UNSET = '未選択';

/** ホーム › … breadcrumb of the PC pages. */
export function QCrumbs({ trail }: { trail: { label: string; to?: string }[] }) {
    const go = useQGo();
    return (
        <nav aria-label="現在地" style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: SEED.color.gray600 }}>
            {trail.map((t, i) => (
                <span key={t.label} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    {i > 0 && <span aria-hidden="true">›</span>}
                    {t.to ? (
                        <a href={t.to} onClick={(e) => { e.preventDefault(); go(t.to as string); }} style={{ color: SEED.color.gray600, textDecoration: 'none' }}>{t.label}</a>
                    ) : (
                        <span aria-current="page" style={{ color: SEED.color.gray900, fontWeight: 700 }}>{t.label}</span>
                    )}
                </span>
            ))}
        </nav>
    );
}

/** Green 「無料でお見積もり →」 button. */
export function QCta({ label = '無料でお見積もり', onClick, arrow = true, style }: { label?: string; onClick: () => void; arrow?: boolean; style?: CSSProperties }) {
    return (
        <button
            type="button"
            onClick={onClick}
            style={{ height: 56, padding: '0 28px', border: 'none', borderRadius: SEED.radius.medium, background: SEED.color.primary, color: SEED.color.onPrimary, fontFamily: 'inherit', fontSize: 17, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: 'pointer', ...style }}
        >
            {label}
            {arrow && <SIcon d={BI.arrow} size={18} width={2} />}
        </button>
    );
}

/** Round green LINE mark (the brand colour of LINE). */
export function LineMark({ size = 22 }: { size?: number }) {
    return (
        <span aria-hidden="true" style={{ flex: 'none', width: size, height: size, borderRadius: size * 0.28, background: '#06C755', color: SEED.color.gray00, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width={size * 0.66} height={size * 0.66} viewBox="0 0 24 24"><path fill="currentColor" d={LINE_FILL} /></svg>
        </span>
    );
}

/** Outlined 「LINEで相談する」 link. */
export function QLineLink({ label, height = 52, style }: { label: string; height?: number; style?: CSSProperties }) {
    return (
        <a
            href={LINE_URL}
            target="_blank"
            rel="noopener noreferrer"
            style={{ height, borderRadius: SEED.radius.medium, boxSizing: 'border-box', border: `1px solid ${SEED.color.gray300}`, background: SEED.color.gray00, color: SEED.color.gray900, fontSize: 15, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, textDecoration: 'none', whiteSpace: 'nowrap', ...style }}
        >
            <LineMark />
            {label}
        </a>
    );
}

/** The three-step flow: a row of dots above the form, cards on the phone, rows on the landing page. */
export function QFlow({ variant }: { variant: 'pcRow' | 'mCards' | 'mList' | 'pcList' }) {
    const dot = (i: number, size: number) => (
        <span
            style={{
                flex: 'none', width: size, height: size, borderRadius: 9999, boxSizing: 'border-box', fontSize: size > 26 ? 13 : size > 22 ? 12 : 11, fontWeight: 700,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                ...(i === 0 ? { background: SEED.color.gray900, color: SEED.color.gray00 } : { background: SEED.color.gray00, border: `1.5px solid ${variant === 'pcRow' || variant === 'mCards' ? SEED.color.gray200 : SEED.color.gray300}`, color: SEED.color.gray700 }),
            }}
        >
            {i + 1}
        </span>
    );
    if (variant === 'pcRow') {
        return (
            <div className="q-flowwrap" style={{ margin: '24px 0 0', padding: '18px 0 0', borderTop: `1px solid ${SEED.color.gray200}` }}>
            <ol aria-label="お手続きの流れ" className="q-flow" style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', gap: 16 }}>
                {Q_FLOW.map((s, i) => (
                    <li key={s.title} style={{ flex: '0 1 auto', minWidth: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
                        {i > 0 && <span className="q-flow-arrow" style={{ display: 'flex' }}><SIcon d={BI.next} size={16} width={2} style={{ color: SEED.color.gray400, marginRight: 2 }} /></span>}
                        {dot(i, 26)}
                        <span style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
                            <span style={{ fontSize: 14, fontWeight: 700, color: SEED.color.gray900, whiteSpace: 'nowrap' }}>{s.title}</span>
                            <span style={{ fontSize: 12, color: SEED.color.gray600, whiteSpace: 'nowrap' }}>{s.sub}</span>
                        </span>
                    </li>
                ))}
            </ol>
            </div>
        );
    }
    if (variant === 'mCards') {
        return (
            <ol aria-label="お手続きの流れ" style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', gap: 6 }}>
                {Q_FLOW.map((s, i) => (
                    <li key={s.title} style={{ flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6, padding: '12px 10px', borderRadius: SEED.radius.medium, background: SEED.color.gray50 }}>
                        {dot(i, 22)}
                        <span style={{ fontSize: 13, fontWeight: 700, color: SEED.color.gray900, lineHeight: 1.35 }}>{s.title}</span>
                        <span style={{ fontSize: 11, color: SEED.color.gray600 }}>{i === 1 ? '24時間以内に' : s.sub}</span>
                    </li>
                ))}
            </ol>
        );
    }
    // Landing: 依頼フォーム入力 → お見積書のお届け → ご予約確定
    const pc = variant === 'pcList';
    const rows = [Q_FLOW[0], { title: 'お見積書のお届け', sub: 'スピーディーにご案内' }, { title: 'ご予約確定', sub: 'お見積もり確認後' }];
    return (
        <ol style={{ margin: pc ? 0 : '20px 0 0', padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: pc ? 10 : 8 }}>
            {rows.map((s, i) => (
                <li key={s.title} style={{ display: 'flex', alignItems: 'center', gap: pc ? 14 : 12, padding: pc ? '16px 18px' : '14px 16px', borderRadius: SEED.radius.medium, background: SEED.color.gray50 }}>
                    {dot(i, pc ? 28 : 26)}
                    <span style={{ fontSize: pc ? 16 : 14, fontWeight: 700, color: SEED.color.gray900 }}>{s.title}</span>
                    <span style={{ marginLeft: 'auto', fontSize: pc ? 14 : 12, color: SEED.color.gray500 }}>{s.sub}</span>
                </li>
            ))}
        </ol>
    );
}

/** Photo block with rounded corners (at most 8 — Seed card radius); `h` is the fixed height. */
export function QPhoto({ src, alt, h, r, sizes, eager }: { src: string; alt: string; h: number | string; r: number; sizes?: string; eager?: boolean }) {
    return (
        <span style={{ position: 'relative', display: 'block', width: '100%', height: h, borderRadius: Math.min(r, 8), overflow: 'hidden', background: SEED.color.gray100 }}>
            <MPhoto src={src} alt={alt} eager={eager} sizes={sizes} />
        </span>
    );
}

/* ------------------------------------------------------------------ form pieces */

/** White section card with the numbered (or checked) head and 入力済み / 必須 state. */
export function QSection({ index, done, pc, children }: { index: number; done: boolean; pc: boolean; children: ReactNode }) {
    const s = Q_SECTIONS[index];
    const box = pc ? 36 : 30;
    return (
        <section
            id={s.id}
            aria-labelledby={`${s.id}-h`}
            style={{
                background: SEED.color.gray00, scrollMarginTop: pc ? 80 : 110,
                ...(pc ? { border: `1px solid ${SEED.color.gray200}`, borderRadius: SEED.radius.medium, padding: '28px 32px' } : { padding: '24px 20px', borderBottom: `8px solid ${SEED.color.gray50}` }),
            }}
        >
            <div style={{ display: 'flex', alignItems: 'center', gap: pc ? 14 : 12, margin: pc ? '-4px 0 22px' : '0 0 18px', paddingBottom: pc ? 18 : 14, borderBottom: `1px solid ${SEED.color.gray100}` }}>
                <span aria-hidden="true" style={{ flex: 'none', width: box, height: box, borderRadius: SEED.radius.medium, background: done ? SEED.color.gray900 : SEED.color.gray100, color: done ? SEED.color.gray00 : SEED.color.gray700, fontSize: 14, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', fontVariantNumeric: 'tabular-nums' }}>
                    {done ? <SIcon d={Q_CHECK} size={pc ? 18 : 16} width={2.6} /> : String(index + 1).padStart(2, '0')}
                </span>
                <span style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <h2 id={`${s.id}-h`} style={{ margin: 0, fontSize: pc ? 19 : 17, fontWeight: 700, color: SEED.color.gray900 }}>{s.title}</h2>
                    <span style={{ fontSize: pc ? 13 : 12, color: SEED.color.gray600 }}>{s.sub}</span>
                </span>
                <span style={{ flex: 'none', fontSize: 12, fontWeight: 700, color: done ? SEED.color.gray900 : SEED.color.gray400 }}>{done ? '入力済み' : '必須'}</span>
            </div>
            {children}
        </section>
    );
}

export const Req = () => <span style={{ color: SEED.color.mint600 }}>*</span>;
const Opt = ({ text }: { text: string }) => <span style={{ fontWeight: 400, fontSize: 12, color: SEED.color.gray600 }}>{text}</span>;

/** Question line above a chip row. */
export function QAsk({ children, required, note }: { children: ReactNode; required?: boolean; note?: string }) {
    return (
        <p style={{ margin: '0 0 10px', fontSize: 14, fontWeight: 700, color: SEED.color.gray900 }}>
            {children} {required && <Req />} {note && <Opt text={note} />}
        </p>
    );
}

/** Pill chip; `wrap` rows wrap on PC, the phone scrolls them sideways. */
export function QChips({ opts, isOn, onPick, pc }: { opts: string[]; isOn: (v: string) => boolean; onPick: (v: string) => void; pc: boolean }) {
    return (
        <div className={pc ? undefined : 'sh-hscroll'} style={pc ? { display: 'flex', flexWrap: 'wrap', gap: 8 } : { display: 'flex', gap: 8, overflowX: 'auto', margin: '0 -20px', padding: '0 20px' }}>
            {opts.map((o) => {
                const on = isOn(o);
                return (
                    <button
                        key={o}
                        type="button"
                        aria-pressed={on}
                        onClick={() => onPick(o)}
                        style={{ flex: 'none', height: 40, padding: '0 16px', borderRadius: 9999, border: on ? `1.5px solid ${SEED.color.gray900}` : `1px solid ${SEED.color.gray200}`, background: on ? SEED.color.gray900 : SEED.color.gray00, color: on ? SEED.color.gray00 : SEED.color.gray700, fontFamily: 'inherit', fontSize: 14, fontWeight: on ? 700 : 400, cursor: 'pointer', whiteSpace: 'nowrap' }}
                    >
                        {o}
                    </button>
                );
            })}
        </div>
    );
}

/** Small grey note with an info mark. */
export function QTip({ children, style }: { children: ReactNode; style?: CSSProperties }) {
    return (
        <p style={{ margin: '10px 0 0', display: 'flex', gap: 6, fontSize: 12, lineHeight: '18px', color: SEED.color.gray600, ...style }}>
            <span style={{ flex: 'none', height: 18, display: 'flex', alignItems: 'center' }}><SIcon d={BI.info} size={14} width={1.8} /></span>
            <span>{children}</span>
        </p>
    );
}

const boxMark = (on: boolean) => (
    <span aria-hidden="true" style={{ flex: 'none', width: 22, height: 22, borderRadius: 7, boxSizing: 'border-box', border: on ? 'none' : `1.5px solid ${SEED.color.gray300}`, background: on ? SEED.color.gray900 : SEED.color.gray00, color: SEED.color.gray00, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {on && <SIcon d={Q_CHECK} size={14} width={3} />}
    </span>
);

/** Full-width checkbox row (エリアをまかせる / 個人情報の同意). */
export function QCheckRow({ on, onToggle, title, sub, required, dashed, grey, style }: {
    on: boolean; onToggle: () => void; title: string; sub: string; required?: boolean; dashed?: boolean; grey?: boolean; style?: CSSProperties;
}) {
    return (
        <button
            type="button"
            role="checkbox"
            aria-checked={on}
            onClick={onToggle}
            style={{ width: '100%', padding: '16px 18px', borderRadius: SEED.radius.medium, border: on ? `1.5px solid ${SEED.color.gray900}` : `1px ${dashed ? 'dashed' : 'solid'} ${SEED.color.gray200}`, background: grey ? SEED.color.gray50 : SEED.color.gray00, fontFamily: 'inherit', textAlign: 'left', display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer', ...style }}
        >
            {boxMark(on)}
            <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ fontSize: grey ? 14 : 15, fontWeight: 700, color: SEED.color.gray900 }}>{title} {required && <Req />}</span>
                <span style={{ fontSize: 12, color: SEED.color.gray600, lineHeight: 1.5 }}>{sub}</span>
            </span>
        </button>
    );
}

/** Labelled input; `error` turns the border red and shows the message under it. */
export function QField({ label, required, optional, error, full, children }: { label: string; required?: boolean; optional?: boolean; error?: string; full?: boolean; children: ReactNode }) {
    return (
        <label style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0, gridColumn: full ? '1 / -1' : undefined }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: SEED.color.gray900 }}>
                {label} {required && <Req />} {optional && <span style={{ fontWeight: 400, color: SEED.color.gray600 }}>（任意）</span>}
            </span>
            {children}
            {error && <span role="alert" style={{ fontSize: 12, color: Q_RED }}>{error}</span>}
        </label>
    );
}


/** Area cards; a picked area opens its places (round photos from the admin tourist spots). */
export function QRegionCards({ q, pc }: { q: QuoteRequest; pc: boolean }) {
    const { pick } = useSpotImages();
    return (
        <div role="group" aria-label="ツアーエリア" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {Q_REGIONS.map((r) => {
                const on = q.f.regions.includes(r.key);
                const picked = r.spots.filter((s) => q.f.spots.includes(s.label));
                return (
                    <div key={r.key} style={{ border: on ? `1.5px solid ${SEED.color.gray900}` : `1px solid ${SEED.color.gray200}`, borderRadius: SEED.radius.medium, background: SEED.color.gray00, overflow: 'hidden' }}>
                        <button
                            type="button"
                            role="checkbox"
                            aria-checked={on}
                            onClick={() => q.toggleRegion(r.key)}
                            style={{ width: '100%', padding: 12, border: 'none', background: 'transparent', fontFamily: 'inherit', textAlign: 'left', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: pc ? 16 : 12 }}
                        >
                            <span style={{ flex: 'none', position: 'relative', width: pc ? 96 : 72, height: pc ? 72 : 56, borderRadius: SEED.radius.medium, overflow: 'hidden', background: SEED.color.gray100 }}>
                                <img src={r.img} alt="" loading="lazy" decoding="async" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                            </span>
                            <span style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                                <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                    <span style={{ fontSize: pc ? 16 : 15, fontWeight: 700, color: SEED.color.gray900 }}>{r.label}</span>
                                    <span style={{ height: 20, padding: '0 7px', borderRadius: 5, background: SEED.color.gray100, color: SEED.color.gray700, fontSize: 11, fontWeight: 700, display: 'inline-flex', alignItems: 'center', whiteSpace: 'nowrap' }}>{r.badge}</span>
                                </span>
                                <span style={{ fontSize: pc ? 13 : 12, lineHeight: 1.5, color: SEED.color.gray600 }}>{r.desc}</span>
                            </span>
                            <span aria-hidden="true" style={{ flex: 'none', width: 22, height: 22, borderRadius: 9999, boxSizing: 'border-box', border: on ? 'none' : `1.5px solid ${SEED.color.gray300}`, background: on ? SEED.color.gray900 : SEED.color.gray00, color: SEED.color.gray00, display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: pc ? 6 : 2 }}>
                                {on && <SIcon d={Q_CHECK} size={13} width={3} />}
                            </span>
                        </button>
                        {on && (r.spots.length > 0 || r.note) && (
                            <div style={{ margin: '0 12px 12px', padding: pc ? '14px 16px' : '14px 12px', borderRadius: SEED.radius.medium, background: SEED.color.gray50 }}>
                                {r.spots.length > 0 && (
                                    <>
                                        <p style={{ margin: '0 0 10px', fontSize: 13, fontWeight: 700, color: SEED.color.gray900 }}>
                                            行ってみたい場所 <Opt text="任意 · 複数選択可" />
                                        </p>
                                        <div style={{ display: 'grid', gridTemplateColumns: pc ? 'repeat(auto-fill, minmax(84px, 1fr))' : 'repeat(4, 1fr)', gap: pc ? '14px 8px' : '14px 4px' }}>
                                            {r.spots.map((s) => {
                                                const sel = q.f.spots.includes(s.label);
                                                const img = pick(s.keys);
                                                return (
                                                    <button key={s.label} type="button" aria-pressed={sel} onClick={() => q.toggleSpot(s.label)} style={{ padding: 0, border: 'none', background: 'transparent', fontFamily: 'inherit', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, minWidth: 0 }}>
                                                        <span style={{ position: 'relative', width: 64, height: 64, borderRadius: 9999, boxSizing: 'border-box', border: sel ? `2px solid ${SEED.color.gray900}` : '2px solid transparent', padding: 2, background: SEED.color.gray00 }}>
                                                            <span style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 9999, overflow: 'hidden', background: SEED.color.gray100, color: SEED.color.gray500, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                                {img ? <MPhoto src={img} alt="" sizes="64px" /> : <SIcon d={MAP_PIN} size={22} width={1.6} />}
                                                            </span>
                                                            {sel && (
                                                                <span aria-hidden="true" style={{ position: 'absolute', right: -2, bottom: -2, width: 20, height: 20, borderRadius: 9999, background: SEED.color.gray900, border: `2px solid ${SEED.color.gray00}`, boxSizing: 'border-box', color: SEED.color.gray00, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                                    <SIcon d={Q_CHECK} size={10} width={3.4} />
                                                                </span>
                                                            )}
                                                        </span>
                                                        <span style={{ fontSize: 12, fontWeight: sel ? 700 : 400, color: SEED.color.gray900, textAlign: 'center', lineHeight: 1.3, wordBreak: 'keep-all', overflowWrap: 'anywhere' }}>{s.label}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        {picked.length > 0 && (
                                            <p style={{ margin: '12px 0 0', paddingTop: 10, borderTop: `1px solid ${SEED.color.gray200}`, fontSize: 12, color: SEED.color.gray700 }}>
                                                <strong style={{ color: SEED.color.gray900 }}>{picked.length}か所選択</strong> · {picked.map((s) => s.label).join('、')}
                                            </p>
                                        )}
                                    </>
                                )}
                                {r.note && <QTip style={r.spots.length ? undefined : { margin: 0 }}>{r.note}</QTip>}
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
}

const MAP_PIN = 'M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11zM14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z';

/** Adults / children / infants counters. */
export function QPeople({ q, pc }: { q: QuoteRequest; pc: boolean }) {
    const rows: { key: 'adult' | 'child' | 'infant'; label: string; sub: string; min: number }[] = [
        { key: 'adult', label: '大人', sub: '12歳以上', min: 1 },
        { key: 'child', label: '子ども', sub: '2〜11歳', min: 0 },
        { key: 'infant', label: '幼児', sub: '2歳未満', min: 0 },
    ];
    const stepBtn = (disabled: boolean): CSSProperties => ({
        width: 32, height: 32, borderRadius: 9999, border: `1px solid ${SEED.color.gray200}`, background: SEED.color.gray00, color: disabled ? SEED.color.gray300 : SEED.color.gray900,
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, cursor: disabled ? 'default' : 'pointer',
    });
    return (
        <div style={{ border: `1px solid ${SEED.color.gray200}`, borderRadius: SEED.radius.medium }}>
            {rows.map((r, i) => {
                const n = q.f[r.key];
                return (
                    <div key={r.key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: pc ? '14px 18px' : '14px 16px', borderBottom: i < rows.length - 1 ? `1px solid ${SEED.color.gray100}` : 'none' }}>
                        <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                            <span style={{ fontSize: 15, fontWeight: 700, color: SEED.color.gray900 }}>{r.label}</span>
                            <span style={{ fontSize: 12, color: SEED.color.gray600 }}>{r.sub}</span>
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', height: 40, padding: '0 4px', borderRadius: 9999, background: SEED.color.gray50 }}>
                            <button type="button" aria-label={`${r.label}を減らす`} disabled={n <= r.min} onClick={() => q.set(r.key, Math.max(r.min, n - 1))} style={stepBtn(n <= r.min)}>
                                <SIcon d={BI.minus} size={16} width={2} />
                            </button>
                            <span aria-live="polite" style={{ minWidth: 44, textAlign: 'center', fontSize: 15, fontWeight: 700, color: SEED.color.gray900, fontVariantNumeric: 'tabular-nums' }}>{n}名</span>
                            <button type="button" aria-label={`${r.label}を増やす`} disabled={n >= 20} onClick={() => q.set(r.key, Math.min(20, n + 1))} style={stepBtn(n >= 20)}>
                                <SIcon d={BI.plus} size={16} width={2} />
                            </button>
                        </span>
                    </div>
                );
            })}
        </div>
    );
}

/** Eight thin bars of the form progress. */
export function QSegments({ done, h = 6, gap = 4, round = true, style }: { done: boolean[]; h?: number; gap?: number; round?: boolean; style?: CSSProperties }) {
    return (
        <div aria-hidden="true" style={{ display: 'grid', gridTemplateColumns: `repeat(${done.length}, 1fr)`, gap, ...style }}>
            {done.map((d, i) => (
                <span key={Q_SECTIONS[i].id} style={{ height: h, borderRadius: round ? 9999 : 0, background: d ? SEED.color.mint500 : SEED.color.gray100 }} />
            ))}
        </div>
    );
}

const Dash = () => <div aria-hidden="true" style={{ height: 0, borderTop: `1.5px dashed ${SEED.color.gray200}`, margin: '16px 0' }} />;

/** Ticket-style summary shown once every section is filled. */
export function QReceipt({ q, pc }: { q: QuoteRequest; pc: boolean }) {
    const d = new Date();
    return (
        <div style={{ position: 'relative', background: SEED.color.gray00, borderRadius: '16px 16px 0 0', boxShadow: '0 10px 30px rgba(0,0,0,0.08)', padding: pc ? '26px 24px 30px' : '24px 20px 28px' }}>
            <div style={{ textAlign: 'center' }}>
                <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.2em', color: SEED.color.gray500 }}>QUOTE REQUEST</span>
                <h2 style={{ margin: '6px 0 2px', fontSize: 20, fontWeight: 700, color: SEED.color.gray900 }}>お見積もり依頼フォーム</h2>
                <span style={{ fontSize: 12, color: SEED.color.gray600 }}>{`${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()} · 入力完了`}</span>
            </div>
            <Dash />
            <p style={{ margin: 0, fontSize: 17, fontWeight: 700, lineHeight: 1.4, color: SEED.color.gray900 }}>{q.headline}</p>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: SEED.color.gray600 }}>{q.subline}</p>
            <Dash />
            <dl style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 9 }}>
                {q.receipt.map((x) => (
                    <div key={x.k} style={{ display: 'flex', alignItems: 'baseline', gap: 8, fontSize: 13 }}>
                        <dt style={{ flex: 'none', color: SEED.color.gray600 }}>{x.k}</dt>
                        <span aria-hidden="true" style={{ flex: '1 1 auto', minWidth: 12, borderBottom: `1px dotted ${SEED.color.gray200}`, transform: 'translateY(-3px)' }} />
                        <dd style={{ margin: 0, flex: '0 1 auto', maxWidth: '62%', textAlign: 'right', fontWeight: 700, color: SEED.color.gray900, overflowWrap: 'anywhere' }}>{x.v}</dd>
                    </div>
                ))}
            </dl>
            <Dash />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                <span style={{ fontSize: 14, fontWeight: 700, color: SEED.color.gray900 }}>お見積もり金額</span>
                <span style={{ fontSize: 14, fontWeight: 700, color: SEED.color.mint600 }}>24時間以内にご案内</span>
            </div>
            <p style={{ margin: '6px 0 0', fontSize: 12, color: SEED.color.gray600 }}>無料 · お気軽に · 日本語スタッフがメール・LINEでお送りします</p>
            <div aria-hidden="true" style={{ margin: '20px auto 0', width: 200, height: 38, background: `repeating-linear-gradient(90deg, ${SEED.color.gray900} 0 2px, transparent 2px 4px, ${SEED.color.gray900} 4px 5px, transparent 5px 8px, ${SEED.color.gray900} 8px 11px, transparent 11px 13px)`, opacity: 0.85 }} />
            <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: -10, height: 10, background: `radial-gradient(circle at 8px 0, ${SEED.color.gray00} 7px, transparent 7.5px) 0 0 / 16px 10px repeat-x` }} />
        </div>
    );
}

/** 「ご依頼の旅行」 head + six choice tiles that jump to their section. */
export function QTripHead({ q, pc }: { q: QuoteRequest; pc: boolean }) {
    return (
        <>
            <div style={pc ? { padding: '22px 22px 18px', background: SEED.color.gray50, borderBottom: `1px solid ${SEED.color.gray200}` } : undefined}>
                <span style={{ fontSize: 12, color: SEED.color.gray600 }}>ご依頼の旅行</span>
                <p style={{ margin: pc ? '6px 0 0' : '4px 0 0', fontSize: pc ? 19 : 17, fontWeight: 700, lineHeight: 1.4, color: q.hasHeadline ? SEED.color.gray900 : SEED.color.gray500 }}>{q.headline}</p>
                <p style={{ margin: pc ? '4px 0 0' : '2px 0 0', fontSize: pc ? 13 : 12, color: SEED.color.gray600 }}>{q.subline}</p>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: pc ? '14px 12px' : 12, ...(pc ? { padding: '18px 22px 0' } : { marginTop: 14, paddingTop: 14, borderTop: `1px solid ${SEED.color.gray100}` }) }}>
                {q.tiles.map((x) => (
                    <button key={x.label} type="button" onClick={() => scrollToSection(x.href)} style={{ display: 'flex', flexDirection: 'column', gap: pc ? 3 : 2, minWidth: 0, padding: 0, border: 'none', background: 'transparent', fontFamily: 'inherit', textAlign: 'left', cursor: 'pointer' }}>
                        <span style={{ fontSize: 11, color: SEED.color.gray500 }}>{x.label}</span>
                        <span style={{ maxWidth: '100%', fontSize: 13, fontWeight: x.value ? 700 : 400, color: x.value ? SEED.color.gray900 : SEED.color.gray400, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{x.value || UNSET}</span>
                    </button>
                ))}
            </div>
        </>
    );
}

/**
 * Date (or date + time) field whose text is always Japanese: the native field keeps the calendar
 * picker, its own text is hidden, and 「2027年8月1日（日）」 is drawn over it.
 */
export function QDateInput({ value, onChange, min, time = false, bad = false, pad = 16, compact = false }: {
    value: string;
    onChange: (v: string) => void;
    min?: string;
    time?: boolean;
    bad?: boolean;
    pad?: number;
    /** Narrow phone column: smaller text, no weekday. */
    compact?: boolean;
}) {
    const ref = useRef<HTMLInputElement>(null);
    const openPicker = () => {
        try {
            ref.current?.showPicker?.();
        } catch {
            /* some browsers only allow the picker from a direct tap; the field still works */
        }
    };
    return (
        <span style={{ position: 'relative', display: 'block' }}>
            <input
                ref={ref}
                type={time ? 'datetime-local' : 'date'}
                lang="ja"
                value={value}
                min={min}
                onChange={(e) => onChange(e.target.value)}
                onClick={openPicker}
                style={{ ...Q_INPUT, padding: `0 ${pad}px`, ...errBorder(bad), color: 'transparent', caretColor: 'transparent', cursor: 'pointer' }}
            />
            <span aria-hidden="true" style={{ position: 'absolute', top: 0, bottom: 0, left: pad + 1, right: compact ? 34 : 40, display: 'flex', alignItems: 'center', pointerEvents: 'none', fontSize: compact ? 14 : 15, color: value ? SEED.color.gray900 : SEED.color.gray400, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {value ? jpDateText(value, time, !compact) : time ? '年 / 月 / 日 --:--' : '年 / 月 / 日'}
            </span>
        </span>
    );
}
