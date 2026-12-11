import { useState, type CSSProperties } from 'react';
import type { TourPricingOption } from '../../types/product';
import { SIcon } from '../common-shell/ShellIcons';
import { isUsableImage } from '../desktop-primitives/mwTokens';
import {
    BI, BK_WEEK, addDays, fmtLong, fmtShort, optionPriceLabel, sameDay, startOfToday, yenJa,
} from './bookingShared';
import { ChipButton, RadioMark, SEED } from '../../design-system';

/** STEP 1 pickers: departure calendar, head-count tiers, the per-person rate list and the option radios. */

const NUM: CSSProperties = { fontVariantNumeric: 'tabular-nums' };

/* ------------------------------------------------------------------ calendar */

/**
 * Month calendar for the departure date. Past days cannot be picked — the only availability rule the site has.
 * The return day is departure + nights; days in between get a grey band.
 */
export function SeedCalendar({ pc, value, onChange, nights }: { pc: boolean; value: Date | null; onChange: (d: Date) => void; nights: number }) {
    const today = startOfToday();
    const [ym, setYm] = useState(() => {
        const seed = value ?? today;
        return { y: seed.getFullYear(), m: seed.getMonth() };
    });
    const { y, m } = ym;
    const first = new Date(y, m, 1).getDay();
    const dim = new Date(y, m + 1, 0).getDate();
    const end = value ? addDays(value, nights) : null;
    const noPrev = y < today.getFullYear() || (y === today.getFullYear() && m <= today.getMonth());
    const move = (k: number) => {
        const nd = new Date(y, m + k, 1);
        setYm({ y: nd.getFullYear(), m: nd.getMonth() });
    };
    const label = `${y}年${m + 1}月`;
    const nav: CSSProperties = { width: pc ? 40 : 36, height: pc ? 40 : 36, borderRadius: 9999, border: `1px solid ${SEED.color.gray200}`, background: SEED.color.gray00, color: SEED.color.gray900, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 };
    const cellH = pc ? 52 : 48;
    const dayH = pc ? 44 : 42;

    return (
        <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: pc ? 12 : 8 }}>
                <button type="button" aria-label="前の月" onClick={() => { if (!noPrev) move(-1); }} disabled={noPrev} style={{ ...nav, opacity: noPrev ? 0.35 : 1, cursor: noPrev ? 'default' : 'pointer' }}>
                    <SIcon d={BI.back} size={18} width={1.8} />
                </button>
                <span aria-live="polite" style={{ fontSize: pc ? 18 : 16, fontWeight: 700, color: SEED.color.gray900 }}>{label}</span>
                <button type="button" aria-label="次の月" onClick={() => move(1)} style={{ ...nav, cursor: 'pointer' }}>
                    <SIcon d={BI.next} size={18} width={1.8} />
                </button>
            </div>
            <div role="grid" aria-label={`${label}のカレンダー`} style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', rowGap: pc ? 4 : 0 }}>
                {BK_WEEK.map((w) => (
                    <span key={w} style={{ height: pc ? 36 : 30, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: pc ? 12 : 11, fontWeight: 400, color: SEED.color.gray500 }}>{w}</span>
                ))}
                {Array.from({ length: first }, (_, i) => <span key={`b${i}`} style={{ height: cellH }} />)}
                {Array.from({ length: dim }, (_, i) => {
                    const date = new Date(y, m, i + 1);
                    const off = date < today;
                    const isStart = sameDay(date, value);
                    const isEnd = nights > 0 && sameDay(date, end);
                    const inRange = !!value && !!end && date > value && date < end;
                    const banded = nights > 0 && (isStart || isEnd || inRange);
                    const sel = isStart || isEnd;
                    const tag = isStart ? '出発' : isEnd ? '帰着' : '';
                    const bandRadius = isStart ? `8px 0 0 8px` : isEnd ? `0 8px 8px 0` : 0;
                    return (
                        <div key={i} style={{ height: cellH, padding: `${(cellH - dayH) / 2}px 0`, boxSizing: 'border-box' }}>
                            <div style={{ height: dayH, display: 'flex', alignItems: 'center', justifyContent: 'center', background: banded ? SEED.color.gray50 : 'transparent', borderRadius: bandRadius }}>
                                <button
                                    type="button"
                                    className="bk-day"
                                    disabled={off}
                                    aria-pressed={isStart}
                                    data-sel={sel || undefined}
                                    aria-label={`${fmtLong(date)}${tag ? `（${tag}）` : ''}`}
                                    onClick={() => onChange(date)}
                                    style={{
                                        width: pc ? 48 : 42, height: dayH, borderRadius: 8, border: 'none', padding: 0,
                                        background: sel ? SEED.color.gray900 : 'transparent', color: sel ? SEED.color.gray00 : off ? SEED.color.gray400 : SEED.color.gray900,
                                        fontFamily: 'inherit', fontSize: pc ? 15 : 14, fontWeight: sel ? 700 : 400, cursor: off ? 'default' : 'pointer',
                                        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 0,
                                    }}
                                >
                                    {i + 1}
                                    {tag && <span style={{ fontSize: pc ? 9 : 8, lineHeight: pc ? '10px' : '9px', fontWeight: 700, color: SEED.color.mint400 }}>{tag}</span>}
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>
            {pc && (
                <div style={{ marginTop: 16, paddingTop: 16, borderTop: `1px solid ${SEED.color.gray100}`, display: 'flex', gap: 20, fontSize: 12, color: SEED.color.gray600 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span style={{ width: 14, height: 14, borderRadius: 9999, background: SEED.color.gray900 }} />出発日・帰着日</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span style={{ width: 14, height: 14, borderRadius: 4, background: SEED.color.gray50, border: `1px solid ${SEED.color.gray200}`, boxSizing: 'border-box' }} />旅行期間</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span style={{ color: SEED.color.gray400, fontWeight: 700 }}>12</span>予約不可</span>
                </div>
            )}
        </div>
    );
}

/** Box under the calendar once a date is picked: 出発 → 帰着, the length chip and 「選び直す」. */
export function PickedRange({ pc, start, end, length, onReset }: { pc: boolean; start: Date; end: Date | null; length: string; onReset: () => void }) {
    const reset = (
        <ChipButton size="small" onClick={onReset} style={{ flex: 'none' }}>選び直す</ChipButton>
    );
    const icon = (
        <span style={{ flex: 'none', width: pc ? 40 : 32, height: pc ? 40 : 32, borderRadius: 8, background: SEED.color.gray50, color: SEED.color.gray900, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <SIcon d={BI.calendar} size={pc ? 20 : 18} width={1.6} />
        </span>
    );
    if (!pc) {
        return (
            <div style={{ marginTop: 12, padding: '12px 14px', border: `1px solid ${SEED.color.gray200}`, borderRadius: 8, display: 'flex', alignItems: 'center', gap: 10 }}>
                {icon}
                <span style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 700, color: SEED.color.gray900, whiteSpace: 'nowrap', overflow: 'hidden' }}>
                    {fmtShort(start)}
                    {end && (
                        <>
                            <span style={{ color: SEED.color.gray600, display: 'flex' }}><SIcon d={BI.arrow} size={14} width={1.8} /></span>
                            {fmtShort(end)}
                        </>
                    )}
                </span>
                {reset}
            </div>
        );
    }
    const part = (k: string, d: Date) => (
        <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={{ fontSize: 11, color: SEED.color.gray600 }}>{k}</span>
            <span style={{ fontSize: 16, fontWeight: 700, color: SEED.color.gray900 }}>{fmtShort(d)}</span>
        </span>
    );
    return (
        <div style={{ marginTop: 16, padding: '16px 20px', border: `1px solid ${SEED.color.gray200}`, borderRadius: 8, background: SEED.color.gray00, display: 'flex', alignItems: 'center', gap: 16 }}>
            {icon}
            <div style={{ flex: '1 1 auto', display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                {part('出発', start)}
                {end && (
                    <>
                        <span style={{ color: SEED.color.gray600, display: 'flex' }}><SIcon d={BI.arrow} size={18} width={1.6} /></span>
                        {part('帰着', end)}
                    </>
                )}
                {length && <span style={{ height: 26, padding: '0 10px', borderRadius: 9999, background: SEED.color.gray50, color: SEED.color.gray900, fontSize: 12, fontWeight: 700, display: 'inline-flex', alignItems: 'center' }}>{length}</span>}
            </div>
            {reset}
        </div>
    );
}

/* ------------------------------------------------------------------ head count */

/** PC: one radio card per price tier (2名 … 6名) with the per-person price. */
export function TierGridPC({ tiers, people, onPick }: { tiers: TourPricingOption[]; people: number; onPick: (n: number) => void }) {
    // Columns come from .bk-tiers in BK_CSS: up to 5, and 3 in a narrow column so the price is never cut.
    const cols = Math.min(Math.max(tiers.length, 1), 5);
    return (
        <div className="bk-tierwrap">
        <div role="radiogroup" aria-label="人数" className="bk-tiers" style={{ display: 'grid', gap: 10, ['--bk-cols' as string]: cols, ['--bk-cols-narrow' as string]: Math.min(cols, 3) } as CSSProperties}>
            {tiers.map((t) => {
                const on = t.people === people;
                return (
                    <button
                        key={t.people}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => onPick(t.people)}
                        style={{ height: 96, padding: '14px 12px 12px', borderRadius: 8, border: on ? `1.5px solid ${SEED.color.gray900}` : `1px solid ${SEED.color.gray200}`, background: SEED.color.gray00, cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'stretch', textAlign: 'left', fontFamily: 'inherit', boxSizing: 'border-box', minWidth: 0 }}
                    >
                        <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <span style={{ fontSize: 17, fontWeight: 700, color: SEED.color.gray900 }}>{t.people}名</span>
                            <RadioMark checked={on} />
                        </span>
                        <span style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <span style={{ fontSize: 11, color: SEED.color.gray600 }}>お一人様料金</span>
                            <span style={{ fontSize: 15, fontWeight: 700, color: on ? SEED.color.mint700 : SEED.color.gray900, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', ...NUM }}>{yenJa(t.pricePerPerson)}</span>
                        </span>
                    </button>
                );
            })}
        </div>
        </div>
    );
}

/** "105,000円" → "10.5万円" so five chips fit a 390px screen. */
const shortYen = (n: number): string => (n >= 10000 ? `${Number((n / 10000).toFixed(n % 1000 === 0 ? 1 : 2))}万円` : yenJa(n));

/** Mobile: compact tier chips; the cheapest tier carries a 「最安」 badge. */
export function TierGridM({ tiers, people, onPick }: { tiers: TourPricingOption[]; people: number; onPick: (n: number) => void }) {
    const cols = Math.min(Math.max(tiers.length, 1), 5);
    const low = Math.min(...tiers.map((t) => t.pricePerPerson));
    const varied = tiers.some((t) => t.pricePerPerson !== low);
    return (
        <div role="radiogroup" aria-label="人数別のお一人様料金" style={{ marginTop: 16, display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: '14px 6px' }}>
            {tiers.map((t) => {
                const on = t.people === people;
                return (
                    <button
                        key={t.people}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => onPick(t.people)}
                        style={{ position: 'relative', height: 72, padding: 0, borderRadius: 8, border: on ? `1.5px solid ${SEED.color.gray900}` : `1px solid ${SEED.color.gray200}`, background: on ? SEED.color.gray50 : SEED.color.gray00, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, fontFamily: 'inherit', boxSizing: 'border-box', minWidth: 0 }}
                    >
                        {varied && t.pricePerPerson === low && (
                            <span style={{ position: 'absolute', top: -9, left: '50%', transform: 'translateX(-50%)', height: 18, padding: '0 6px', borderRadius: 9999, background: SEED.color.gray900, color: SEED.color.gray00, fontSize: 10, fontWeight: 700, display: 'inline-flex', alignItems: 'center', whiteSpace: 'nowrap' }}>最安</span>
                        )}
                        <span style={{ fontSize: 14, fontWeight: 700, color: SEED.color.gray900 }}>{t.people}名</span>
                        <span style={{ fontSize: 12, fontWeight: on ? 700 : 400, color: on ? SEED.color.mint700 : SEED.color.gray600, whiteSpace: 'nowrap', ...NUM }}>{shortYen(t.pricePerPerson)}</span>
                    </button>
                );
            })}
        </div>
    );
}

/** Mobile − n名 + stepper; it walks the price tiers so only priced head counts can be picked. */
export function CounterM({ tiers, people, onPick }: { tiers: TourPricingOption[]; people: number; onPick: (n: number) => void }) {
    const idx = tiers.findIndex((t) => t.people === people);
    const canDec = idx > 0;
    const canInc = idx >= 0 && idx < tiers.length - 1;
    const btn: CSSProperties = { width: 36, height: 36, borderRadius: 9999, border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 };
    return (
        <div style={{ flex: 'none', display: 'flex', alignItems: 'center', height: 44, padding: '0 4px', borderRadius: 9999, background: SEED.color.gray50 }}>
            <button type="button" aria-label="人数を減らす" disabled={!canDec} onClick={() => canDec && onPick(tiers[idx - 1].people)} style={{ ...btn, background: SEED.color.gray00, color: canDec ? SEED.color.gray900 : SEED.color.gray400, border: `1px solid ${SEED.color.gray200}`, cursor: canDec ? 'pointer' : 'default' }}>
                <SIcon d={BI.minus} size={18} width={2} />
            </button>
            <span aria-live="polite" style={{ minWidth: 48, textAlign: 'center', fontSize: 17, fontWeight: 700, color: SEED.color.gray900 }}>{people}名</span>
            <button type="button" aria-label="人数を増やす" disabled={!canInc} onClick={() => canInc && onPick(tiers[idx + 1].people)} style={{ ...btn, background: canInc ? SEED.color.gray900 : SEED.color.gray300, color: SEED.color.gray00, cursor: canInc ? 'pointer' : 'default' }}>
                <SIcon d={BI.plus} size={18} width={2} />
            </button>
        </div>
    );
}

/** Bar list of the per-person price by head count (PC popover and the mobile 料金表). */
export function RateList({ tiers, people, onPick, compact }: { tiers: TourPricingOption[]; people: number; onPick: (n: number) => void; compact?: boolean }) {
    const top = Math.max(...tiers.map((t) => t.pricePerPerson), 1);
    return (
        <div role="radiogroup" aria-label="人数を選択" style={{ display: 'flex', flexDirection: 'column', gap: compact ? 2 : 4 }}>
            {tiers.map((t) => {
                const on = t.people === people;
                return (
                    <button
                        key={t.people}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => onPick(t.people)}
                        style={{ display: 'grid', gridTemplateColumns: '34px 1fr auto', alignItems: 'center', gap: compact ? 10 : 12, height: compact ? 32 : 38, padding: compact ? '0 4px' : '0 10px', border: 'none', borderRadius: 8, background: on && !compact ? SEED.color.mint50 : 'transparent', fontFamily: 'inherit', cursor: 'pointer', textAlign: 'left' }}
                    >
                        <span style={{ fontSize: compact ? 12 : 13, fontWeight: on ? 700 : 400, color: SEED.color.gray900 }}>{t.people}名</span>
                        <span aria-hidden="true" style={{ height: 6, borderRadius: 9999, background: compact ? SEED.color.gray00 : SEED.color.gray100, overflow: 'hidden' }}>
                            <span style={{ display: 'block', height: '100%', width: `${Math.round((t.pricePerPerson / top) * 100)}%`, borderRadius: 9999, background: on ? SEED.color.mint400 : SEED.color.gray300 }} />
                        </span>
                        <span style={{ fontSize: compact ? 12 : 14, fontWeight: 700, color: on ? SEED.color.mint700 : SEED.color.gray900, whiteSpace: 'nowrap', ...NUM }}>{yenJa(t.pricePerPerson)}</span>
                    </button>
                );
            })}
        </div>
    );
}

/** Deposit / balance note under the rate list: one deposit per booking, whatever the headcount. */
export function RateNote({ deposit }: { deposit: number }) {
    if (deposit <= 0) return null;
    return (
        <div style={{ marginTop: 14, padding: '12px 14px', borderRadius: 8, background: SEED.color.gray50, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, lineHeight: '18px', color: SEED.color.gray700 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span><strong style={{ color: SEED.color.gray900 }}>予約金</strong> 1組 {yenJa(deposit)}（人数にかかわらず）</span>
                <span style={{ color: SEED.color.gray600 }}>PayPal · ご予約後にご案内</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span><strong style={{ color: SEED.color.gray900 }}>残金</strong> 残りの金額</span>
                <span style={{ color: SEED.color.gray600 }}>現地で日本円の現金 · ガイドにお支払い</span>
            </div>
        </div>
    );
}

/* ------------------------------------------------------------------ options */

export interface BookingOptionItem {
    id: string;
    name: string;
    description?: string;
    priceModifier: number;
    isDefault?: boolean;
    imageUrl?: string;
}

/** Radio list for the admin-managed accommodation / vehicle options. */
export function OptionList({ pc, options, selectedId, onSelect, label }: { pc: boolean; options: BookingOptionItem[]; selectedId: string; onSelect: (id: string) => void; label: string }) {
    return (
        <div role="radiogroup" aria-label={label} style={{ display: 'flex', flexDirection: 'column', gap: pc ? 10 : 8 }}>
            {options.map((o) => {
                const on = o.id === selectedId;
                return (
                    <button
                        key={o.id}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => onSelect(o.id)}
                        style={{ display: 'flex', alignItems: 'center', gap: pc ? 14 : 12, padding: pc ? '16px 18px' : '14px', borderRadius: 8, border: on ? `1.5px solid ${SEED.color.gray900}` : `1px solid ${SEED.color.gray200}`, background: SEED.color.gray00, fontFamily: 'inherit', textAlign: 'left', cursor: 'pointer', color: SEED.color.gray900, minWidth: 0, boxSizing: 'border-box' }}
                    >
                        <RadioMark checked={on} />
                        {isUsableImage(o.imageUrl) && (
                            <img src={o.imageUrl} alt="" loading="lazy" decoding="async" style={{ flex: 'none', width: 44, height: 44, borderRadius: 8, objectFit: 'cover' }} />
                        )}
                        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: pc ? 15 : 14, fontWeight: 700 }}>
                                {o.name}
                                {o.isDefault && <span style={{ height: 20, padding: '0 7px', borderRadius: 6, background: SEED.color.gray100, display: 'inline-flex', alignItems: 'center', fontSize: 11, fontWeight: 700, color: SEED.color.gray700 }}>基本</span>}
                            </span>
                            {o.description && <span style={{ fontSize: 12, lineHeight: 1.6, color: SEED.color.gray600 }}>{o.description}</span>}
                        </span>
                        <span style={{ flex: 'none', fontSize: 13, fontWeight: 700, color: on ? SEED.color.mint700 : SEED.color.gray600, whiteSpace: 'nowrap', ...NUM }}>{optionPriceLabel(o.priceModifier, o.isDefault)}</span>
                    </button>
                );
            })}
        </div>
    );
}
