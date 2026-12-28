import React, { useMemo, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { Button, Modal } from './ui';
import { useSettleLang } from './settleLang';
import type { SettleKind, SettleRow } from './SettlementPanel';

/**
 * 정산서 「단가표에서 고르기」 (2026-12-13 오너 선택 「항상 자동 + 정산 때 골라 넣기」).
 * 날짜(일차) → 분류 → 항목을 누르면 인원 · 방 수 · 일수로 수량이 맞춰진 줄이 바로 들어간다.
 * 예약 상품이든 견적 예약이든 서버 GET /api/settlements/:rid 의 `pick`(인원 · 일차 · 단가표)만 쓴다.
 * 식사를 고르면 그날 「단가 없음」 점심 자리(slot 'meal')를 그 식사로 바꾼다.
 */

type Cat = 'meal' | 'entry' | 'activity' | 'fuel' | 'stay' | 'staff' | 'other';
type Basis = 'person' | 'once' | 'day' | 'personDay' | 'night';
export interface PickItem {
    id: string; cat: Cat; name: string; label: string; price: number; keywords: string[]; mode: 'auto' | 'pick';
    basis?: Basis; staff?: boolean; liters?: number; role?: 'guide' | 'driver' | 'guide_driver'; active: boolean;
}
export interface PickData {
    travelers: number;
    rooms: number;
    days: { day: number; date: string; title: string }[];
    fuelPerLiter: number;
    items: PickItem[];
}

const CATS: Cat[] = ['meal', 'entry', 'activity', 'stay', 'fuel', 'other', 'staff'];
const CAT_LABEL: Record<Cat, string> = { meal: '식사', entry: '입장료', activity: '체험', fuel: '연료', stay: '숙박', staff: '인건비', other: '공통 항목' };
/** 가이드에게 보이는 이름이 한글이면 대신 쓰는 몽골어 */
const FALLBACK: Record<Cat, string> = { meal: 'Хоол', entry: 'Тасалбар', activity: 'Үйл ажиллагаа', fuel: 'Шатахуун', stay: 'Байр', staff: 'Цалин', other: 'Бусад' };
const HANGUL = /[ᄀ-ᇿ㄰-㆏가-힯]/;
const tug = (n: number) => `₮${Math.round(n || 0).toLocaleString('ja-JP')}`;
const mmdd = (d: string) => (/^\d{4}-\d{2}-\d{2}/.test(d) ? `${d.slice(5, 7)}/${d.slice(8, 10)}` : '');
const newId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const kindOf = (c: Cat): SettleKind => (c === 'stay' ? 'stay' : c === 'staff' ? 'guide' : 'expense');

type W = { p: string; d: string; n: string; room: string; once: string };
const WORDS: Record<'ko' | 'mn', W> = {
    ko: { p: '명', d: '일', n: '박', room: '방', once: '1회' },
    mn: { p: ' хүн', d: ' өдөр', n: ' шөнө', room: 'Өрөө', once: '1 удаа' },
};

/** 고른 범위(하루 / 투어 전체)에서 이 항목의 수량 · 단가 · 계산 설명 */
export const quoteFor = (it: PickItem, d: PickData, whole: boolean, w: W = WORDS.ko) => {
    const ppl = d.travelers + (it.staff ? 2 : 0);
    const days = d.days.length || 1;
    const span = whole ? days : 1;
    const nights = whole ? Math.max(days - 1, 0) : 1;
    switch (it.cat) {
        case 'meal': case 'entry': case 'activity':
            return { qty: ppl * span, unit: it.price, how: whole ? `${ppl}${w.p} × ${span}${w.d}` : `${ppl}${w.p}` };
        case 'stay':
            return { qty: d.rooms * nights, unit: it.price, how: whole ? `${w.room} ${d.rooms} × ${nights}${w.n}` : `${w.room} ${d.rooms}` };
        case 'fuel':
            if (it.price) return { qty: span, unit: it.price, how: `${span}${w.d}` };
            return { qty: (it.liters || 0) * span, unit: d.fuelPerLiter, how: `${it.liters || 0}L${whole ? ` × ${span}${w.d}` : ''}` };
        case 'staff':
            return { qty: span, unit: it.price, how: `${span}${w.d}` };
        default: {
            const b = it.basis || 'once';
            if (b === 'person') return { qty: ppl, unit: it.price, how: `${ppl}${w.p}` };
            if (b === 'personDay') return { qty: ppl * span, unit: it.price, how: whole ? `${ppl}${w.p} × ${span}${w.d}` : `${ppl}${w.p}` };
            if (b === 'day') return { qty: span, unit: it.price, how: `${span}${w.d}` };
            if (b === 'night') return { qty: nights, unit: it.price, how: `${nights}${w.n}` };
            return { qty: 1, unit: it.price, how: w.once };
        }
    }
};

/** 줄 하나 만들기 + 넣을 자리(그날 마지막 줄 뒤) */
export const addPicked = (rows: SettleRow[], it: PickItem, d: PickData, day: number | null): SettleRow[] => {
    const whole = day === null;
    const q = quoteFor(it, d, whole);
    const name = HANGUL.test(it.label || '') || !(it.label || it.name) ? (HANGUL.test(it.name) ? FALLBACK[it.cat] : it.name) : (it.label || it.name);
    const date = whole ? '' : mmdd(d.days.find((x) => x.day === day)?.date || '');
    const label = `${date ? `${date} ` : ''}${name}`.slice(0, 80);
    const row: SettleRow = {
        id: newId(), kind: kindOf(it.cat), label, qty: Math.round(q.qty * 100) / 100, unit: q.unit, actual: null, note: '',
        ...(whole ? {} : { day: day as number }), ...(q.unit ? {} : { noRate: true }), rateId: it.id,
    } as SettleRow;
    // 식사: 그날 비어 있는 점심 자리를 바꿈
    if (it.cat === 'meal' && !whole) {
        const slot = rows.findIndex((r) => r.day === day && !r.byGuide && r.actual == null && (r.slot === 'meal' || (r.noRate && !r.unit && /Өдрийн хоол/.test(r.label))));
        if (slot >= 0) return rows.map((r, i) => (i === slot ? { ...row, id: r.id } : r));
    }
    if (whole) return [...rows, row];
    let at = -1;
    rows.forEach((r, i) => { if (r.day != null && r.day <= (day as number)) at = i; });
    const out = [...rows];
    out.splice(at + 1, 0, row);
    return out;
};

export const SettlePickSheet: React.FC<{ data: PickData; rows: SettleRow[]; onChange: (rows: SettleRow[]) => void; onClose: () => void }> = ({ data, rows, onChange, onClose }) => {
    const { L, lang } = useSettleLang();
    const w = WORDS[lang === 'ko' ? 'ko' : 'mn'];
    const [day, setDay] = useState<number | null>(data.days[0]?.day ?? null);
    const cats = useMemo(() => CATS.filter((c) => data.items.some((i) => i.cat === c)), [data.items]);
    const [cat, setCat] = useState<Cat>(cats[0] || 'meal');
    const [added, setAdded] = useState<Record<string, number>>({});
    const list = data.items.filter((i) => i.cat === cat).sort((a, b) => (a.mode === b.mode ? 0 : a.mode === 'pick' ? -1 : 1));
    const inDay = (id: string) => rows.filter((r) => r.rateId === id && (day === null ? r.day == null : r.day === day)).length;
    const total = Object.values(added).reduce((a, n) => a + n, 0);

    const pick = (it: PickItem) => {
        onChange(addPicked(rows, it, data, day));
        setAdded((a) => ({ ...a, [it.id]: (a[it.id] || 0) + 1 }));
    };

    return (
        <Modal open onClose={onClose} title={L('단가표에서 고르기')} size="md"
            footer={<>
                <span style={{ flex: 1, fontSize: 13, color: 'var(--mw-muted)' }}>{total ? `${total}${L('줄 넣음')}` : `${data.travelers}${L('명')} · ${data.days.length}${L('일')}`}</span>
                <Button variant="primary" onClick={onClose}>{L('완료')}</Button>
            </>}>
            <div style={{ display: 'grid', gap: 14 }}>
                <div style={{ display: 'grid', gap: 6 }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--mw-muted)' }}>{L('날짜')}</span>
                    <div className="st-chips" role="tablist">
                        {data.days.map((d) => (
                            <button key={d.day} type="button" role="tab" aria-selected={day === d.day} className={`st-chip${day === d.day ? ' on' : ''}`} onClick={() => setDay(d.day)}>
                                <span className="st-num">{d.day}{L('일차')}</span>{mmdd(d.date) && <span className="st-num" style={{ fontSize: 12, opacity: 0.75 }}>{mmdd(d.date)}</span>}
                            </button>
                        ))}
                        <button type="button" role="tab" aria-selected={day === null} className={`st-chip${day === null ? ' on' : ''}`} onClick={() => setDay(null)}>{L('투어 전체')}</button>
                    </div>
                </div>
                <div style={{ display: 'grid', gap: 6 }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--mw-muted)' }}>{L('분류')}</span>
                    <div className="st-chips" role="tablist">
                        {cats.map((c) => (
                            <button key={c} type="button" role="tab" aria-selected={cat === c} className={`st-chip${cat === c ? ' on' : ''}`} onClick={() => setCat(c)}>{L(CAT_LABEL[c])}</button>
                        ))}
                    </div>
                </div>
                <div style={{ border: '1px solid var(--mw-line)', borderRadius: 8, overflow: 'hidden' }}>
                    {list.length === 0 && <div style={{ padding: 14, fontSize: 13, color: 'var(--mw-muted)' }}>{L('이 분류에 항목이 없습니다.')}</div>}
                    {list.map((it) => {
                        const q = quoteFor(it, data, day === null, w);
                        const n = inDay(it.id);
                        return (
                            <button key={it.id} type="button" className="st-row" onClick={() => pick(it)}>
                                <span style={{ flex: 1, minWidth: 0 }}>
                                    <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 700 }}>
                                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.name || it.label}</span>
                                        {it.mode === 'auto' && <span style={{ flex: 'none', fontSize: 11, fontWeight: 400, color: 'var(--mw-muted)' }}>{L('자동')}</span>}
                                    </span>
                                    <span className="st-num" style={{ display: 'block', fontSize: 12, color: 'var(--mw-muted)', marginTop: 2 }}>
                                        {q.how} × {q.unit ? tug(q.unit) : L('단가 없음')}
                                    </span>
                                </span>
                                <span className="st-num" style={{ fontSize: 15, fontWeight: 700, flex: 'none' }}>{tug(q.qty * q.unit)}</span>
                                <span aria-hidden style={{
                                    flex: 'none', width: 30, height: 30, borderRadius: 999, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                                    border: n ? '0' : '1px solid var(--mw-line)', background: n ? 'var(--mw-accent)' : 'none', color: n ? 'var(--mw-on-dark)' : 'var(--mw-ink)',
                                }}>
                                    {n ? (n > 1 ? <span className="st-num" style={{ fontSize: 12, fontWeight: 700 }}>{n}</span> : <Check size={15} strokeWidth={2} />) : <Plus size={15} strokeWidth={1.5} />}
                                </span>
                            </button>
                        );
                    })}
                </div>
                <p style={{ margin: 0, fontSize: 12, color: 'var(--mw-muted)', lineHeight: 1.6 }}>
                    {L('누르면 바로 정산서에 한 줄 들어갑니다. 수량 · 단가는 정산서 표에서 고칠 수 있어요. 식사를 고르면 그날 비어 있는 점심 자리를 바꿉니다.')}
                </p>
            </div>
        </Modal>
    );
};
