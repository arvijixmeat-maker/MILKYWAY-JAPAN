import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calculator, Lock, Plus, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { fmtAdminDateTime } from './ui/date';

/**
 * 간이 마진 계산기 (내부 전용, 2026-12-12 어드민 남은 개발 3번).
 * 원가(차량 · 가이드 · 숙박 …)를 ₮ 또는 ¥ 로 적으면 판매가(이 견적 · 예약의 총액)와 비교해 예상 마진 · 마진율을 보여 준다.
 * 저장 = `margin_sheets` 표(`/api/margins`, 관리자만) — 고객 견적서 · 공개 화면은 이 표를 읽지 않는다.
 * 금액 자동 계산(원가표 · 환율 연동, 2026-11-18 되돌림)은 하지 않음: 원가 · 환율은 담당자가 적는다.
 */

export type MarginOwnerKind = 'quote' | 'reservation';

type Currency = 'MNT' | 'JPY';
interface Row { cat: string; memo: string; amount: number; currency: Currency }

const CATS = ['차량', '가이드', '기사', '숙박', '식사', '입장료 · 체험', '유류비', '항공 · 기차', '기타'];
const STARTER: Row[] = ['차량', '가이드', '기사', '숙박'].map((cat) => ({ cat, memo: '', amount: 0, currency: 'MNT' as Currency }));

const num = (v: string) => {
    const n = Number(String(v).replace(/[^\d.]/g, ''));
    return Number.isFinite(n) ? n : 0;
};
const yen = (n: number) => `¥${Math.round(n).toLocaleString('ja-JP')}`;
const tug = (n: number) => `₮${Math.round(n).toLocaleString('ja-JP')}`;
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

const box: React.CSSProperties = { border: '1px solid var(--mw-line)', borderRadius: 8, background: 'var(--mw-surface)' };
const field: React.CSSProperties = {
    height: 36, border: '1px solid var(--mw-field-line)', borderRadius: 8, padding: '0 10px', font: 'inherit', fontSize: 13,
    background: 'var(--mw-surface)', color: 'var(--mw-ink)', minWidth: 0,
};
const smallBtn: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: 4, height: 32, padding: '0 10px', borderRadius: 8, border: '1px solid var(--mw-line)',
    background: 'var(--mw-surface)', color: 'var(--mw-ink)', fontSize: 12, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap',
};

export const MarginCalculator: React.FC<{
    kind: MarginOwnerKind;
    ownerId: string;
    /** 판매가 = 이 견적 · 예약의 총액(¥). 화면에서 바꾸면 바로 다시 계산 */
    saleTotal: number;
    people?: number;
    /** 처음에 펼쳐 둘지 */
    defaultOpen?: boolean;
}> = ({ kind, ownerId, saleTotal, people = 0, defaultOpen = false }) => {
    const [open, setOpen] = useState(defaultOpen);
    const [rows, setRows] = useState<Row[]>(STARTER);
    const [rate, setRate] = useState(0);
    const [ready, setReady] = useState(true);
    const [loaded, setLoaded] = useState(false);
    const [dirty, setDirty] = useState(false);
    const [saving, setSaving] = useState(false);
    const [savedAt, setSavedAt] = useState('');
    const [error, setError] = useState('');
    const loadedFor = useRef('');

    useEffect(() => {
        if (!open || !ownerId || loadedFor.current === `${kind}:${ownerId}`) return;
        loadedFor.current = `${kind}:${ownerId}`;
        let alive = true;
        (async () => {
            try {
                const res = await api.margins.get(kind, ownerId) as { ready?: boolean; sheet?: { rows?: Row[]; rate?: number; updatedAt?: string } | null; lastRate?: number };
                if (!alive) return;
                setReady(res?.ready !== false);
                if (res?.sheet) {
                    setRows(res.sheet.rows?.length ? res.sheet.rows : STARTER);
                    setRate(res.sheet.rate || res.lastRate || 0);
                    setSavedAt(res.sheet.updatedAt || '');
                } else {
                    setRows(STARTER);
                    setRate(res?.lastRate || 0);
                }
                setDirty(false);
            } catch (e) {
                if (alive) setError(errText(e));
            } finally {
                if (alive) setLoaded(true);
            }
        })();
        return () => { alive = false; };
    }, [open, kind, ownerId]);

    const calc = useMemo(() => {
        let mnt = 0, jpy = 0;
        for (const r of rows) {
            if (r.currency === 'JPY') jpy += r.amount; else mnt += r.amount;
        }
        const mntInYen = rate > 0 ? mnt / rate : 0;
        const cost = jpy + mntInYen;
        const margin = saleTotal - cost;
        const pct = saleTotal > 0 ? (margin / saleTotal) * 100 : 0;
        return { mnt, jpy, cost, margin, pct, missingRate: mnt > 0 && rate <= 0 };
    }, [rows, rate, saleTotal]);

    const update = (i: number, patch: Partial<Row>) => { setRows((list) => list.map((r, k) => (k === i ? { ...r, ...patch } : r))); setDirty(true); };
    const remove = (i: number) => { setRows((list) => list.filter((_, k) => k !== i)); setDirty(true); };
    const add = (cat = '기타') => { setRows((list) => [...list, { cat, memo: '', amount: 0, currency: 'MNT' }]); setDirty(true); };

    const save = async () => {
        setSaving(true);
        setError('');
        try {
            const res = await api.margins.save(kind, ownerId, { rows: rows.filter((r) => r.amount > 0 || r.memo.trim()), rate }) as { sheet?: { updatedAt?: string } };
            setSavedAt(res?.sheet?.updatedAt || new Date().toISOString());
            setDirty(false);
        } catch (e) {
            setError(errText(e));
        } finally {
            setSaving(false);
        }
    };

    const tone = calc.margin < 0 ? 'var(--mw-error-ink)' : 'var(--mw-green-700)';

    return (
        <section style={{ ...box, padding: 0, overflow: 'hidden' }} aria-label="간이 마진 계산기 (내부 전용)">
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '12px 14px', border: 0, background: 'var(--mw-gray-50)', cursor: 'pointer', textAlign: 'left', color: 'var(--mw-ink)' }}
            >
                <Calculator size={16} strokeWidth={1.5} aria-hidden="true" />
                <span style={{ fontSize: 14, fontWeight: 700 }}>마진 계산</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 11, color: 'var(--mw-muted)' }}>
                    <Lock size={12} strokeWidth={1.5} aria-hidden="true" />내부 전용 · 고객 화면에 나가지 않음
                </span>
                <span style={{ flex: 1 }} />
                {loaded && calc.cost > 0 && (
                    <span style={{ fontSize: 13, fontWeight: 700, color: tone, whiteSpace: 'nowrap' }}>
                        {yen(calc.margin)} · {calc.pct.toFixed(1)}%
                    </span>
                )}
                <span style={{ fontSize: 12, color: 'var(--mw-muted)' }}>{open ? '접기' : '펼치기'}</span>
            </button>

            {open && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 14 }}>
                    {!ready && (
                        <p style={{ margin: 0, fontSize: 12, color: 'var(--mw-warn-ink)' }}>
                            마진 표가 아직 없어 계산만 되고 저장은 되지 않습니다. /api/migrate-db 를 한 번 열어 주세요.
                        </p>
                    )}
                    {!loaded ? (
                        <p style={{ margin: 0, fontSize: 13, color: 'var(--mw-muted)' }}>불러오는 중…</p>
                    ) : (<>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                            {rows.map((r, i) => (
                                <div key={i} style={{ display: 'grid', gridTemplateColumns: 'minmax(96px,120px) minmax(0,1fr) minmax(110px,140px) 64px 32px', gap: 6, alignItems: 'center' }}>
                                    <select aria-label="항목" value={r.cat} onChange={(e) => update(i, { cat: e.target.value })} style={field}>
                                        {(CATS.includes(r.cat) ? CATS : [r.cat, ...CATS]).map((c) => <option key={c} value={c}>{c}</option>)}
                                    </select>
                                    <input aria-label="메모" placeholder="메모 (예: 스타렉스 5일)" value={r.memo} onChange={(e) => update(i, { memo: e.target.value })} style={field} />
                                    <input
                                        aria-label="금액"
                                        inputMode="numeric"
                                        placeholder="0"
                                        value={r.amount ? r.amount.toLocaleString('ja-JP') : ''}
                                        onChange={(e) => update(i, { amount: num(e.target.value) })}
                                        style={{ ...field, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}
                                    />
                                    <select aria-label="통화" value={r.currency} onChange={(e) => update(i, { currency: e.target.value === 'JPY' ? 'JPY' : 'MNT' })} style={{ ...field, padding: '0 6px' }}>
                                        <option value="MNT">₮</option>
                                        <option value="JPY">¥</option>
                                    </select>
                                    <button type="button" aria-label={`${r.cat} 줄 지우기`} onClick={() => remove(i)} style={{ ...smallBtn, padding: 0, width: 32, justifyContent: 'center', border: 0, background: 'transparent', color: 'var(--mw-muted)' }}>
                                        <Trash2 size={15} strokeWidth={1.5} />
                                    </button>
                                </div>
                            ))}
                            <div>
                                <button type="button" onClick={() => add()} style={smallBtn}><Plus size={14} strokeWidth={1.5} />원가 줄 추가</button>
                            </div>
                        </div>

                        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--mw-gray-800)' }}>
                            환율 ¥1 =
                            <input
                                aria-label="환율 (1엔당 투그릭)"
                                inputMode="decimal"
                                placeholder="예: 22.5"
                                value={rate || ''}
                                onChange={(e) => { setRate(num(e.target.value)); setDirty(true); }}
                                style={{ ...field, width: 100, textAlign: 'right' }}
                            />
                            ₮
                            <span style={{ fontSize: 12, color: 'var(--mw-muted)' }}>직접 적음 (지난번 값이 기본)</span>
                        </label>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))', gap: 8 }}>
                            <Stat label="판매가 (총액)" value={yen(saleTotal)} sub={people > 0 ? `1인 ${yen(saleTotal / people)}` : undefined} />
                            <Stat
                                label="원가 합계"
                                value={yen(calc.cost)}
                                sub={[calc.mnt > 0 ? tug(calc.mnt) : '', calc.jpy > 0 ? `${yen(calc.jpy)} 직접` : ''].filter(Boolean).join(' + ') || undefined}
                            />
                            <Stat label="예상 마진" value={yen(calc.margin)} color={tone} sub={people > 0 ? `1인 ${yen(calc.margin / people)}` : undefined} />
                            <Stat label="마진율" value={saleTotal > 0 ? `${calc.pct.toFixed(1)}%` : '-'} color={tone} sub="마진 ÷ 판매가" />
                        </div>
                        {calc.missingRate && (
                            <p style={{ margin: 0, fontSize: 12, color: 'var(--mw-error-ink)' }}>₮ 원가가 있는데 환율이 비어 있어 원가에 넣지 못했습니다. 환율을 적어 주세요.</p>
                        )}
                        {saleTotal <= 0 && (
                            <p style={{ margin: 0, fontSize: 12, color: 'var(--mw-muted)' }}>1인 요금(총액)을 넣으면 마진이 계산됩니다.</p>
                        )}

                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                            <button
                                type="button"
                                onClick={save}
                                disabled={saving || !ready || !dirty}
                                style={{ ...smallBtn, background: dirty && ready ? 'var(--mw-primary)' : 'var(--mw-gray-100)', color: dirty && ready ? 'var(--mw-on-primary)' : 'var(--mw-muted)', border: 0, cursor: saving || !ready || !dirty ? 'default' : 'pointer' }}
                            >
                                {saving ? '저장 중…' : dirty ? '원가 저장' : '저장됨'}
                            </button>
                            {savedAt && !dirty && <span style={{ fontSize: 12, color: 'var(--mw-muted)' }}>마지막 저장 {fmtAdminDateTime(savedAt)}</span>}
                            {error && <span role="alert" style={{ fontSize: 12, color: 'var(--mw-error-ink)' }}>{error}</span>}
                        </div>
                    </>)}
                </div>
            )}
        </section>
    );
};

const Stat: React.FC<{ label: string; value: string; sub?: string; color?: string }> = ({ label, value, sub, color }) => (
    <div style={{ ...box, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span style={{ fontSize: 12, color: 'var(--mw-muted)' }}>{label}</span>
        <span style={{ fontSize: 17, fontWeight: 700, color: color || 'var(--mw-ink)', fontVariantNumeric: 'tabular-nums' }}>{value}</span>
        {sub && <span style={{ fontSize: 11, color: 'var(--mw-muted)' }}>{sub}</span>}
    </div>
);
