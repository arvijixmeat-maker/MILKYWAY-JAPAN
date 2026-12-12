import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BottomSheet, BoxButton, Callout, Checkbox, MultilineTextField, TextField, SEED } from '../../design-system';
import { SI } from '../common-shell/seed';
import { SIcon } from '../common-shell/ShellIcons';

/**
 * 가이드 화면 「精算」 탭 — 투어 경비 정산서. 서버 규칙은 functions/lib/tourSettlements.ts.
 * 2026-12-12 오너 피드백 「가이드가 뭐가 뭔지 모르겠다」로 흐름을 다시 짬:
 * - 맨 위 숫자 셋(受け取った金額 · 使った金額 · 残り/超過) + 「N項目中 M項目 確認済み」 진행 막대.
 * - 항목은 일차별 카드(오늘 일차가 먼저 펼쳐짐), 투어 전체 비용(일당 등)은 맨 아래 카드.
 * - 항목 한 줄 = 이름 + 예정 금액 + 「予定どおり」 한 번 탭. 금액이 다르면 줄을 눌러 시트에서 금액 · 영수증 사진 · 메모.
 *   인원 × 단가 계산은 가이드에게 보이지 않음(예정 금액만).
 * - 예정에 없는 지출 = 「Төлөвлөөгүй зардал нэмэх」 → 종류 · 날 → 금액 → 영수증 사진(선택) 3단계.
 * - 모든 항목을 확인해야 「提出へ進む」 → 요약 시트(받은 돈 · 쓴 돈 · 남은 돈/초과 · 날짜별 합계 · 메모 · 반환 체크) → 제출.
 * 입력은 1초 뒤 서버에 자동 저장. 견본(/guide/sample) · 관리자 미리보기는 서버에 보내지 않는다.
 */

export type ExtraCat = 'meal' | 'entry' | 'activity' | 'fuel' | 'stay' | 'other';
export interface SettleRow {
    id: string;
    kind: 'expense' | 'stay' | 'guide' | 'extra';
    label: string;
    qty: number;
    unit: number;
    actual: number | null;
    note: string;
    byGuide?: boolean;
    /** 몇 일차(없으면 투어 전체) */
    day?: number;
    /** 가이드가 더한 지출의 종류 */
    cat?: ExtraCat;
}
export interface GuideSettlement {
    status: 'editing' | 'submitted' | 'approved';
    title: string;
    advance: number;
    rows: SettleRow[];
    guideNote: string;
    returned: boolean;
    photos: { id: string; at: string; url?: string; rowId?: string }[];
    updatedAt: string;
    submittedAt: string;
    approvedAt: string;
    saved: boolean;
}
export interface SettleDay { day: number; date: string; title: string }
type Photo = { id: string; url?: string };

const NUM = `'Montserrat', ${SEED.font}`;
const C = SEED.color;
const card: React.CSSProperties = { background: C.paperDefault, border: `1px solid ${C.gray200}`, borderRadius: 8 };
const muted: React.CSSProperties = { fontSize: 13, color: C.gray600, lineHeight: 1.6 };

const tugrik = (n: number) => `${Math.round(n || 0).toLocaleString('ja-JP')}₮`;
const planOf = (r: SettleRow) => Math.round((r.qty || 0) * (r.unit || 0));
const parseMoney = (s: string): number | null => {
    const t = String(s || '').replace(/[,\s₮]/g, '');
    if (!t) return null;
    const n = Number(t);
    return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
};
const withComma = (n: number | null) => (n == null ? '' : n.toLocaleString('ja-JP'));
const hm = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

const PLUS = 'M12 5v14M5 12h14';
const CAMERA = 'M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z';

/** 예정에 없는 지출의 종류 */
const CATS: { id: ExtraCat; label: string; hint: string; d: string; w?: number }[] = [
    { id: 'meal', label: 'Хоол', hint: 'Жишээ: нэмэлт өдрийн хоол', d: 'M7 3v7a2 2 0 0 0 4 0V3M9 10v11M16 21V3c-2 1.5-3 4-3 7h3' },
    { id: 'entry', label: 'Тасалбар', hint: 'Жишээ: музейн тасалбар', d: 'M3 8h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4zM15 8v10' },
    { id: 'activity', label: 'Үйл ажиллагаа', hint: 'Жишээ: нэмэлт морь унах', d: 'M3 20l6-10 4 6 3-4 5 8z' },
    { id: 'fuel', label: 'Шатахуун', hint: 'Жишээ: нэмэлт бензин', d: 'M5 21V5a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v16M3 21h13M7 9h5M14 10h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V9l-3-3' },
    { id: 'stay', label: 'Байр', hint: 'Жишээ: нэмэлт өрөө', d: SI.bed },
    { id: 'other', label: 'Бусад', hint: 'Жишээ: ус, түлээ', d: 'M6 12h.01M12 12h.01M18 12h.01', w: 3 },
];
const catOf = (id?: string) => CATS.find((c) => c.id === id);

/** 「09/21 昼食」 「2日目 昼食」 → 「昼食」 */
const nameOf = (r: SettleRow) => r.label.replace(/^\s*(\d{1,2}\/\d{1,2}|\d+日目|\d+-р өдөр)\s*/, '').trim() || catOf(r.cat)?.label || 'Бусад';

/** 사진을 긴 변 1600px JPEG 로 줄임(2MB 이하로) */
const shrink = (file: File): Promise<Blob> => new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
        const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
        const cv = document.createElement('canvas');
        cv.width = Math.round(img.width * scale); cv.height = Math.round(img.height * scale);
        cv.getContext('2d')?.drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        cv.toBlob((b) => (b ? resolve(b) : reject(new Error('Зургийг уншиж чадсангүй.'))), 'image/jpeg', 0.82);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Зургийг уншиж чадсангүй.')); };
    img.src = url;
});

const Ico: React.FC<{ d: string; size?: number; w?: number }> = ({ d, size = 18, w = 1.8 }) => <SIcon d={d} size={size} width={w} />;
const IconLabel: React.FC<{ d: string; children: React.ReactNode; size?: number }> = ({ d, children, size = 18 }) => (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Ico d={d} size={size} w={2} />{children}</span>
);

/** 확인 표시(민트 원 + 체크) / 미확인(빈 원) */
const Done: React.FC = () => (
    <span style={{ width: 24, height: 24, borderRadius: 999, background: C.primary, color: C.onPrimary, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
        <Ico d={SI.check} size={14} w={2.4} />
    </span>
);
const Todo: React.FC = () => <span style={{ width: 24, height: 24, borderRadius: 999, border: `2px solid ${C.gray300}`, flex: 'none', boxSizing: 'border-box' }} />;

/** 큰 숫자 한 줄 */
const Figure: React.FC<{ label: string; value: string; strong?: boolean; danger?: boolean }> = ({ label, value, strong, danger }) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
        <span style={{ fontSize: strong ? 15 : 14, fontWeight: strong ? 700 : 400, color: strong ? C.gray900 : C.gray700 }}>{label}</span>
        <span style={{ fontFamily: NUM, fontSize: strong ? 26 : 20, fontWeight: 700, color: danger ? C.danger : C.gray900, whiteSpace: 'nowrap' }}>{value}</span>
    </div>
);
const Totals: React.FC<{ advance: number; used: number }> = ({ advance, used }) => {
    const left = advance - used;
    return (
        <>
            <Figure label="Авсан мөнгө" value={tugrik(advance)} />
            <Figure label="Зарцуулсан мөнгө" value={tugrik(used)} />
            <div style={{ height: 1, background: C.gray200 }} />
            <Figure strong label={left >= 0 ? 'Үлдэгдэл' : 'Хэтэрсэн (өөрөөсөө төлсөн)'} value={tugrik(Math.abs(left))} danger={left < 0} />
        </>
    );
};

export const SettlementView: React.FC<{
    token: string;
    initial: GuideSettlement;
    /** 견본 · 관리자 미리보기 — 서버에 보내지 않음 */
    local: boolean;
    /** 투어 일차(날짜는 「9/21」) */
    days?: SettleDay[];
    /** 여행 중이면 오늘 일차 */
    today?: number | null;
}> = ({ token, initial, local, days = [], today = null }) => {
    const [s, setS] = useState<GuideSettlement>(initial);
    const [dirty, setDirty] = useState(0);
    const [saving, setSaving] = useState(false);
    const [savedAt, setSavedAt] = useState(initial.saved ? initial.updatedAt : '');
    const [err, setErr] = useState('');
    const [busy, setBusy] = useState(false);
    const [editId, setEditId] = useState<string | null>(null);
    const [adding, setAdding] = useState(false);
    const [review, setReview] = useState(false);
    const latest = useRef(s);
    latest.current = s;
    const base = `/api/guide-view/${encodeURIComponent(token)}/settlement`;
    const editable = s.status === 'editing';

    /* ── 날짜별 묶음 ── */
    const groups = useMemo(() => {
        const dayOf = (r: SettleRow): number => {
            if (r.day) return r.day;
            const m = r.label.match(/^\s*(\d{1,2})\/(\d{1,2})/);
            if (m) { const hit = days.find((d) => d.date === `${Number(m[1])}/${Number(m[2])}`); if (hit) return hit.day; }
            const n = r.label.match(/^\s*(\d+)(?:日目|-р өдөр)/);
            return n ? Number(n[1]) : 0;
        };
        const byDay = new Map<number, SettleRow[]>();
        s.rows.forEach((r) => { const k = dayOf(r); byDay.set(k, [...(byDay.get(k) || []), r]); });
        const list = [...byDay.keys()].filter((n) => n > 0).sort((a, b) => a - b).map((n) => {
            const d = days.find((x) => x.day === n);
            return { key: n, title: `${n}-р өдөр`, sub: [d?.date, d?.title].filter(Boolean).join('　'), rows: byDay.get(n) || [] };
        });
        const whole = byDay.get(0);
        if (whole?.length) list.push({ key: 0, title: 'Аялал бүхэлдээ', sub: 'Өдрийн цалин гэх мэт, өдөрт хамааралгүй зардал', rows: whole });
        return list;
    }, [s.rows, days]);

    const [open, setOpen] = useState<Set<number>>(() => {
        if (!editable) return new Set();
        const t = groups.find((g) => g.key === today && g.key > 0);
        const todo = groups.find((g) => g.rows.some((r) => r.actual == null));
        const k = (t && t.rows.some((r) => r.actual == null) ? t : todo || t)?.key;
        return new Set(k == null ? [] : [k]);
    });

    /* ── 저장 ── */
    const call = async (url: string, init: RequestInit) => {
        const res = await fetch(url, { cache: 'no-store', ...init });
        const j = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(j?.error || 'Хадгалж чадсангүй. Интернэт холболтоо шалгана уу.');
        return j.settlement as GuideSettlement;
    };
    const save = async () => {
        if (local) { setSavedAt(new Date().toISOString()); return true; }
        const cur = latest.current;
        setSaving(true);
        try {
            const next = await call(base, {
                method: 'PUT', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ rows: cur.rows, guideNote: cur.guideNote, returned: cur.returned }),
            });
            setS((x) => ({ ...x, status: next.status, photos: next.photos, updatedAt: next.updatedAt, saved: true }));
            setSavedAt(next.updatedAt);
            setErr('');
            return true;
        } catch (e) {
            setErr(e instanceof Error ? e.message : String(e));
            return false;
        } finally {
            setSaving(false);
        }
    };
    useEffect(() => {
        if (!dirty || !editable) return;
        const t = window.setTimeout(() => { void save(); }, 1000);
        return () => window.clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dirty]);

    const edit = (fn: (x: GuideSettlement) => GuideSettlement) => { setS(fn); setDirty((n) => n + 1); };
    const patchRow = (id: string, p: Partial<SettleRow>) => edit((x) => ({ ...x, rows: x.rows.map((r) => (r.id === id ? { ...r, ...p } : r)) }));
    const removeRow = (id: string) => edit((x) => ({ ...x, rows: x.rows.filter((r) => r.id !== id) }));

    /* ── 사진 ── */
    const uploadPhoto = async (file: File | undefined | null, rowId?: string) => {
        if (!file) return;
        setBusy(true); setErr('');
        try {
            const blob = await shrink(file);
            if (local) {
                setS((x) => ({ ...x, photos: [...x.photos, { id: `p${Date.now()}`, at: new Date().toISOString(), url: URL.createObjectURL(blob), ...(rowId ? { rowId } : {}) }] }));
            } else {
                const fd = new FormData();
                fd.append('photo', blob, 'receipt.jpg');
                if (rowId) fd.append('rowId', rowId);
                const next = await call(`${base}/photo`, { method: 'POST', body: fd });
                setS((x) => ({ ...x, photos: next.photos, updatedAt: next.updatedAt, saved: true }));
            }
        } catch (e) {
            setErr(e instanceof Error ? e.message : String(e));
        } finally {
            setBusy(false);
        }
    };
    const removePhoto = async (id: string) => {
        if (local) { setS((x) => ({ ...x, photos: x.photos.filter((p) => p.id !== id) })); return; }
        setBusy(true);
        try {
            const next = await call(`${base}/photo/${id}`, { method: 'DELETE' });
            setS((x) => ({ ...x, photos: next.photos }));
        } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
    };
    const photoSrc = (p: Photo) => p.url || `${base}/photo/${p.id}`;
    const rowPhotos = (id: string) => s.photos.filter((p) => p.rowId === id);
    const otherPhotos = s.photos.filter((p) => !p.rowId || !s.rows.some((r) => r.id === p.rowId));

    /* ── 합계 ── */
    const used = s.rows.reduce((sum, r) => sum + (r.actual ?? 0), 0);
    const left = s.advance - used;
    const done = s.rows.filter((r) => r.actual != null).length;
    const total = s.rows.length;
    const allDone = total > 0 && done === total;

    const submit = async () => {
        setBusy(true); setErr('');
        try {
            if (local) { setS((x) => ({ ...x, status: 'submitted', submittedAt: new Date().toISOString() })); setReview(false); return; }
            if (!(await save())) return;
            const next = await call(`${base}/submit`, { method: 'POST' });
            setS((x) => ({ ...x, status: next.status, submittedAt: next.submittedAt, updatedAt: next.updatedAt }));
            setReview(false);
        } catch (e) {
            setErr(e instanceof Error ? e.message : String(e));
        } finally {
            setBusy(false);
        }
    };

    const toggle = (k: number) => setOpen((o) => { const n = new Set(o); if (n.has(k)) n.delete(k); else n.add(k); return n; });
    const jumpToTodo = () => {
        const g = groups.find((x) => x.rows.some((r) => r.actual == null));
        if (!g) return;
        setOpen((o) => new Set([...o, g.key]));
        window.setTimeout(() => document.getElementById(`settle-day-${g.key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    };

    const editing = editId ? s.rows.find((r) => r.id === editId) || null : null;
    const defaultDay = today && days.some((d) => d.day === today) ? today : (days[0]?.day ?? 0);

    return (
        <div style={{ display: 'grid', gap: 12 }}>
            {s.status === 'approved' && <Callout variant="info">Оффис таны тооцоог баталлаа.</Callout>}
            {s.status === 'submitted' && <Callout variant="normal">{`Оффист илгээлээ (${hm(s.submittedAt)}). Засах шаардлагатай бол оффист холбогдоно уу.`}</Callout>}

            {/* 숫자 셋 + 진행 */}
            <section style={{ ...card, padding: 18, display: 'grid', gap: 10 }}>
                <Totals advance={s.advance} used={used} />
                {editable && (
                    <div style={{ marginTop: 4 }}>
                        <div style={{ height: 8, borderRadius: 999, background: C.gray100, overflow: 'hidden' }}>
                            <div style={{ width: `${total ? (done / total) * 100 : 0}%`, height: '100%', background: C.primary }} />
                        </div>
                        <div style={{ ...muted, fontSize: 12, marginTop: 6, display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                            <span><b style={{ fontFamily: NUM, color: C.gray900 }}>{total}</b> зүйлээс <b style={{ fontFamily: NUM, color: C.gray900 }}>{done}</b> нь шалгагдсан</span>
                            <span>{saving ? 'Хадгалж байна…' : local ? 'Жишээ (хадгалагдахгүй)' : savedAt ? `Хадгалсан ${hm(savedAt)}` : ''}</span>
                        </div>
                    </div>
                )}
            </section>

            {editable && done === 0 && (
                <div style={{ ...card, padding: '12px 14px', background: C.gray50, fontSize: 13, lineHeight: 1.7, color: C.gray700 }}>
                    Төлөвлөсний дагуу зарцуулсан бол <b>«Төлөвлөсөн ёсоор»</b> товчийг дарахад л болно. Дүн өөр бол тухайн мөрийг дарж, зарцуулсан мөнгөө оруулна уу.
                </div>
            )}

            {/* 날짜별 카드 */}
            {groups.map((g) => {
                const gDone = g.rows.filter((r) => r.actual != null).length;
                const isOpen = open.has(g.key);
                const isToday = g.key === today && g.key > 0;
                const allOk = gDone === g.rows.length;
                return (
                    <section key={g.key} id={`settle-day-${g.key}`} style={{ ...card, overflow: 'hidden', scrollMarginTop: 72 }}>
                        <button type="button" onClick={() => toggle(g.key)} aria-expanded={isOpen}
                            style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '14px 16px', minHeight: 60, background: 'none', border: 'none', textAlign: 'left', cursor: 'pointer', font: 'inherit', color: C.gray900 }}>
                            <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                    <span style={{ fontSize: 16, fontWeight: 700 }}>{g.title}</span>
                                    {isToday && <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: C.primary, color: C.onPrimary }}>Өнөөдөр</span>}
                                </div>
                                {g.sub && <div style={{ fontSize: 12, color: C.gray600, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{g.sub}</div>}
                            </div>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13, fontWeight: 700, color: allOk ? C.mint700 : C.gray600, whiteSpace: 'nowrap' }}>
                                {allOk ? <><Ico d={SI.check} size={14} w={2.4} />Шалгасан</> : <span style={{ fontFamily: NUM }}>{gDone}/{g.rows.length}</span>}
                            </span>
                            <span style={{ color: C.gray500, display: 'inline-flex', transform: isOpen ? 'rotate(180deg)' : 'none' }}><Ico d={SI.chevronDown} size={18} /></span>
                        </button>
                        {isOpen && g.rows.map((r) => {
                            const p = planOf(r);
                            const has = r.actual != null;
                            const over = has && !r.byGuide && (r.actual as number) > p;
                            const photos = rowPhotos(r.id).length;
                            return (
                                <div key={r.id} style={{ borderTop: `1px solid ${C.gray200}`, display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px 10px 16px', minHeight: 64 }}>
                                    <button type="button" onClick={() => setEditId(r.id)} disabled={!editable && !photos && !r.note}
                                        style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 10, background: 'none', border: 'none', padding: 0, textAlign: 'left', cursor: 'pointer', font: 'inherit', color: C.gray900 }}>
                                        {has ? <Done /> : <Todo />}
                                        <span style={{ flex: 1, minWidth: 0 }}>
                                            <span style={{ display: 'block', fontSize: 15, fontWeight: 700, wordBreak: 'break-word' }}>
                                                {nameOf(r)}
                                                {r.byGuide && <span style={{ fontSize: 11, fontWeight: 400, color: C.gray600, marginLeft: 6 }}>Төлөвлөөгүй</span>}
                                            </span>
                                            <span style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, fontSize: 13, color: C.gray600, marginTop: 2 }}>
                                                {has ? (
                                                    <>
                                                        <b style={{ fontFamily: NUM, fontSize: 15, color: over ? C.danger : C.gray900 }}>{tugrik(r.actual as number)}</b>
                                                        {!r.byGuide && r.actual !== p && <span style={{ fontFamily: NUM }}>Төлөвлөсөн {tugrik(p)}</span>}
                                                    </>
                                                ) : (
                                                    <span>Төлөвлөсөн <b style={{ fontFamily: NUM, fontSize: 15, color: C.gray900 }}>{tugrik(p)}</b></span>
                                                )}
                                                {photos > 0 && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}><Ico d={CAMERA} size={14} /><span style={{ fontFamily: NUM }}>{photos}</span></span>}
                                            </span>
                                        </span>
                                    </button>
                                    {editable && !has && !r.byGuide && (
                                        <BoxButton size="small" variant="outlined" onClick={() => patchRow(r.id, { actual: p })} style={{ flex: 'none', minWidth: 92 }}>
                                            Төлөвлөсөн ёсоор
                                        </BoxButton>
                                    )}
                                    {editable && has && (
                                        <span style={{ color: C.gray400, display: 'inline-flex', flex: 'none' }}><Ico d={SI.chevronRight} size={18} /></span>
                                    )}
                                </div>
                            );
                        })}
                    </section>
                );
            })}

            {editable && (
                <BoxButton size="large" variant="outlined" onClick={() => setAdding(true)}>
                    <IconLabel d={PLUS} size={20}>Төлөвлөөгүй зардал нэмэх</IconLabel>
                </BoxButton>
            )}

            {/* 그 밖의 영수증 */}
            {(otherPhotos.length > 0 || editable) && (
                <section style={{ ...card, padding: 14, display: 'grid', gap: 10 }}>
                    <div style={{ fontSize: 14, fontWeight: 700 }}>Бусад баримт <span style={{ fontWeight: 400, color: C.gray600 }}>({otherPhotos.length})</span></div>
                    {editable && <div style={{ ...muted, fontSize: 12 }}>Мөр бүрийн баримтын зургийг тухайн мөрийг дарж авна.</div>}
                    <PhotoStrip photos={otherPhotos} src={photoSrc} onRemove={editable ? removePhoto : undefined} />
                    {editable && <CameraButton busy={busy} label="Баримтын зураг авах" onFile={(f) => uploadPhoto(f)} />}
                </section>
            )}

            {!editable && (s.guideNote || s.returned) && (
                <section style={{ ...card, padding: 14, display: 'grid', gap: 6, fontSize: 14 }}>
                    {s.guideNote && <div style={{ whiteSpace: 'pre-wrap' }}><span style={{ color: C.gray600 }}>Оффист үлдээх тэмдэглэл: </span>{s.guideNote}</div>}
                    {s.returned && <div>Үлдсэн мөнгийг оффист буцааж өгсөн</div>}
                </section>
            )}

            {err && <Callout variant="danger">{err}</Callout>}

            {editable && (
                <div style={{ display: 'grid', gap: 8, marginTop: 4 }}>
                    <BoxButton size="large" variant="primary" disabled={!allDone || busy} onClick={() => setReview(true)}>
                        {allDone ? 'Илгээх рүү шилжих' : `Дахиад ${total - done} мөр шалгана уу`}
                    </BoxButton>
                    {!allDone && total > 0 && (
                        <BoxButton size="medium" variant="ghost" onClick={jumpToTodo}>Шалгаагүй мөрүүдийг харах</BoxButton>
                    )}
                </div>
            )}

            {/* 항목 시트 */}
            {editing && (
                <RowSheet key={editing.id} row={editing} editable={editable} busy={busy}
                    photos={rowPhotos(editing.id)} src={photoSrc}
                    onClose={() => setEditId(null)}
                    onSave={(p) => { patchRow(editing.id, p); setEditId(null); }}
                    onDelete={() => { removeRow(editing.id); setEditId(null); }}
                    onPhoto={(f) => uploadPhoto(f, editing.id)} onRemovePhoto={removePhoto} />
            )}

            {/* 지출 추가 */}
            {adding && (
                <AddSheet days={days} defaultDay={defaultDay} busy={busy}
                    onClose={() => setAdding(false)}
                    onAdd={async ({ cat, day, label, amount, file }) => {
                        const id = `g${Date.now().toString(36)}`;
                        const row: SettleRow = { id, kind: 'extra', cat, ...(day ? { day } : {}), label, qty: 0, unit: 0, actual: amount, note: '', byGuide: true };
                        const next = { ...latest.current, rows: [...latest.current.rows, row] };
                        latest.current = next;
                        setS(next);
                        setOpen((o) => new Set([...o, day || 0]));
                        setAdding(false);
                        if (file) {
                            // 사진은 서버에 그 항목이 있어야 붙일 수 있음 → 먼저 저장
                            if (await save()) await uploadPhoto(file, id);
                        } else {
                            setDirty((n) => n + 1);
                        }
                    }} />
            )}

            {/* 제출 전 확인 */}
            {review && (
                <BottomSheet open tall onClose={() => setReview(false)} title="Илгээхийн өмнөх шалгалт"
                    footer={(
                        <div style={{ display: 'grid', gap: 8 }}>
                            <BoxButton size="large" variant="primary" loading={busy} onClick={submit}>Ингээд илгээх</BoxButton>
                            <BoxButton size="medium" variant="ghost" onClick={() => setReview(false)}>Буцах</BoxButton>
                        </div>
                    )}>
                    <div style={{ display: 'grid', gap: 14, paddingBottom: 8 }}>
                        <div style={{ ...card, padding: 16, display: 'grid', gap: 10 }}>
                            <Totals advance={s.advance} used={used} />
                        </div>
                        <div style={{ fontSize: 14, lineHeight: 1.7, padding: '12px 14px', borderRadius: 8, background: left > 0 ? C.mint50 : left < 0 ? C.dangerLow : C.gray50 }}>
                            {left > 0 ? `Үлдсэн ${tugrik(left)}-ийг оффист буцааж өгнө үү.` : left < 0 ? `Та ${tugrik(-left)}-ийг өөрөөсөө төлсөн байна. Оффис тооцоо хийнэ.` : 'Авсан мөнгөө яг бүгдийг нь зарцуулсан.'}
                        </div>
                        <div>
                            <div style={{ fontSize: 13, fontWeight: 700, color: C.gray600, marginBottom: 6 }}>Өдөр бүрийн нийт дүн</div>
                            <div style={card}>
                                {groups.map((g, i) => (
                                    <div key={g.key} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px', borderTop: i ? `1px solid ${C.gray200}` : 'none', fontSize: 14 }}>
                                        <span>{g.title}</span>
                                        <span style={{ fontFamily: NUM, fontWeight: 700 }}>{tugrik(g.rows.reduce((sum, r) => sum + (r.actual ?? 0), 0))}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                        <MultilineTextField label="Оффист үлдээх тэмдэглэл (заавал биш)" rows={3} maxLength={1000} placeholder="Жишээ: тасалбарын үнэ нэмэгдсэн байсан"
                            value={s.guideNote} onChange={(e) => edit((x) => ({ ...x, guideNote: e.target.value }))} />
                        {left > 0 && (
                            <Checkbox checked={s.returned} onCheckedChange={(v) => edit((x) => ({ ...x, returned: !!v }))}>
                                Үлдсэн мөнгийг оффист буцааж өгсөн
                            </Checkbox>
                        )}
                        <div style={{ ...muted, fontSize: 12 }}>Илгээсний дараа энэ хуудсанд засах боломжгүй.</div>
                        {err && <Callout variant="danger">{err}</Callout>}
                    </div>
                </BottomSheet>
            )}
        </div>
    );
};

/* ── 사진 줄 · 카메라 버튼 ── */
const PhotoStrip: React.FC<{ photos: Photo[]; src: (p: Photo) => string; onRemove?: (id: string) => void }> = ({ photos, src, onRemove }) =>
    photos.length ? (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {photos.map((ph) => (
                <div key={ph.id} style={{ position: 'relative', width: 76, height: 76, borderRadius: 6, overflow: 'hidden', background: C.gray100 }}>
                    <img src={src(ph)} alt="Баримт" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                    {onRemove && (
                        <button type="button" aria-label="Зургийг устгах" onClick={() => onRemove(ph.id)}
                            style={{ position: 'absolute', top: 4, right: 4, width: 26, height: 26, borderRadius: 999, border: 'none', background: C.gray900, color: C.gray00, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                            <Ico d={SI.close} size={13} w={2} />
                        </button>
                    )}
                </div>
            ))}
        </div>
    ) : null;

const CameraButton: React.FC<{ busy: boolean; label: string; onFile: (f: File) => void }> = ({ busy, label, onFile }) => {
    const ref = useRef<HTMLInputElement>(null);
    return (
        <>
            <input ref={ref} type="file" accept="image/*" capture="environment" style={{ display: 'none' }}
                onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); if (ref.current) ref.current.value = ''; }} />
            <BoxButton size="medium" variant="outlined" loading={busy} onClick={() => ref.current?.click()}>
                <IconLabel d={CAMERA}>{label}</IconLabel>
            </BoxButton>
        </>
    );
};

/** 금액 입력(큰 숫자) */
const AmountField: React.FC<{ value: string; onChange: (v: string) => void; label: string; autoFocus?: boolean }> = ({ value, onChange, label, autoFocus }) => (
    <TextField size="large" label={label} inputMode="numeric" placeholder="0" autoFocus={autoFocus} suffix="₮"
        value={value} onChange={(e) => onChange(e.target.value.replace(/[^\d,]/g, ''))}
        inputStyle={{ fontFamily: NUM, fontSize: 24, fontWeight: 700 }} />
);

/* ── 항목 시트 ── */
const RowSheet: React.FC<{
    row: SettleRow; editable: boolean; busy: boolean;
    photos: Photo[]; src: (p: Photo) => string;
    onClose: () => void; onSave: (p: Partial<SettleRow>) => void; onDelete: () => void;
    onPhoto: (f: File) => void; onRemovePhoto: (id: string) => void;
}> = ({ row, editable, busy, photos, src, onClose, onSave, onDelete, onPhoto, onRemovePhoto }) => {
    const p = planOf(row);
    const [amount, setAmount] = useState(withComma(row.actual));
    const [note, setNote] = useState(row.note);
    const [label, setLabel] = useState(nameOf(row));
    const value = parseMoney(amount);
    return (
        <BottomSheet open tall onClose={onClose} title={nameOf(row)}
            description={row.byGuide ? 'Төлөвлөөгүй зардал' : `Төлөвлөсөн ${tugrik(p)}`}
            footer={editable ? (
                <div style={{ display: 'grid', gap: 8 }}>
                    <BoxButton size="large" variant="primary" disabled={value == null}
                        onClick={() => onSave({ actual: value, note: note.trim(), ...(row.byGuide ? { label: label.trim() || nameOf(row) } : {}) })}>
                        Энэ дүнгээр баталгаажуулах
                    </BoxButton>
                    {row.actual != null && !row.byGuide && (
                        <BoxButton size="medium" variant="ghost" onClick={() => onSave({ actual: null, note: note.trim() })}>Шалгаагүй болгох</BoxButton>
                    )}
                    {row.byGuide && <BoxButton size="medium" variant="ghost" onClick={onDelete}>Энэ зардлыг устгах</BoxButton>}
                </div>
            ) : undefined}>
            <div style={{ display: 'grid', gap: 14, paddingBottom: 8 }}>
                {editable ? (
                    <>
                        {row.byGuide && (
                            <TextField size="medium" label="Юунд" value={label} maxLength={80} showCounter={false} onChange={(e) => setLabel(e.target.value)} />
                        )}
                        <AmountField label="Зарцуулсан мөнгө" value={amount} onChange={setAmount} />
                        {!row.byGuide && (
                            <div style={{ display: 'flex', gap: 8 }}>
                                <BoxButton size="medium" variant="tertiary" style={{ flex: 1 }} onClick={() => setAmount(withComma(p))}>Төлөвлөсөн ёсоор</BoxButton>
                                <BoxButton size="medium" variant="tertiary" style={{ flex: 1 }} onClick={() => setAmount('0')}>Зарцуулаагүй</BoxButton>
                            </div>
                        )}
                        {value != null && !row.byGuide && value !== p && (
                            <div style={{ fontSize: 13, color: value > p ? C.danger : C.gray700 }}>
                                {value > p ? `Төлөвлөснөөс ${tugrik(value - p)} илүү` : `Төлөвлөснөөс ${tugrik(p - value)} бага`}
                            </div>
                        )}
                    </>
                ) : (
                    <div style={{ fontFamily: NUM, fontSize: 24, fontWeight: 700 }}>{row.actual == null ? 'Оруулаагүй' : tugrik(row.actual)}</div>
                )}
                {(editable || photos.length > 0) && (
                    <div style={{ display: 'grid', gap: 8 }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: C.gray600 }}>Баримт <span style={{ fontWeight: 400 }}>(заавал биш)</span></div>
                        <PhotoStrip photos={photos} src={src} onRemove={editable ? onRemovePhoto : undefined} />
                        {editable && <CameraButton busy={busy} label={photos.length ? 'Дахин зураг авах' : 'Баримтын зураг авах'} onFile={onPhoto} />}
                    </div>
                )}
                {editable ? (
                    <TextField size="medium" label="Тэмдэглэл (заавал биш)" placeholder="Жишээ: 1 хүн цуцалсан" value={note} maxLength={200} showCounter={false} onChange={(e) => setNote(e.target.value)} />
                ) : row.note ? <div style={muted}>Тэмдэглэл: {row.note}</div> : null}
            </div>
        </BottomSheet>
    );
};

/* ── 지출 추가(3단계) ── */
const AddSheet: React.FC<{
    days: SettleDay[]; defaultDay: number; busy: boolean;
    onClose: () => void;
    onAdd: (v: { cat: ExtraCat; day: number; label: string; amount: number; file: File | null }) => void;
}> = ({ days, defaultDay, busy, onClose, onAdd }) => {
    const [step, setStep] = useState(1);
    const [cat, setCat] = useState<ExtraCat | null>(null);
    const [day, setDay] = useState(defaultDay);
    const [amount, setAmount] = useState('');
    const [label, setLabel] = useState('');
    const [file, setFile] = useState<File | null>(null);
    const [preview, setPreview] = useState('');
    const ref = useRef<HTMLInputElement>(null);
    const value = parseMoney(amount);
    const c = CATS.find((x) => x.id === cat);
    useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

    const titles = ['Юунд зарцуулсан бэ?', 'Хэдийг зарцуулсан бэ?', 'Баримтын зураг (заавал биш)'];
    const chip = (on: boolean): React.CSSProperties => ({
        padding: '8px 14px', minHeight: 40, borderRadius: 999, border: `1px solid ${on ? C.gray900 : C.gray200}`, background: on ? C.gray900 : C.paperDefault,
        color: on ? C.gray00 : C.gray900, fontSize: 14, fontWeight: on ? 700 : 400, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap', flex: 'none',
    });
    const finish = () => { if (cat && value != null) onAdd({ cat, day, label: label.trim() || c?.label || 'Бусад', amount: value, file }); };

    return (
        <BottomSheet open tall onClose={onClose} title={titles[step - 1]} description={`${step} / 3`}
            footer={(
                <div style={{ display: 'flex', gap: 8 }}>
                    {step > 1 && <BoxButton size="large" variant="tertiary" style={{ flex: 'none', minWidth: 96 }} onClick={() => setStep(step - 1)}>Буцах</BoxButton>}
                    {step === 1 && <BoxButton size="large" variant="primary" style={{ flex: 1 }} disabled={!cat} onClick={() => setStep(2)}>Дараах</BoxButton>}
                    {step === 2 && <BoxButton size="large" variant="primary" style={{ flex: 1 }} disabled={value == null} onClick={() => setStep(3)}>Дараах</BoxButton>}
                    {step === 3 && <BoxButton size="large" variant="primary" style={{ flex: 1 }} loading={busy} onClick={finish}>{file ? 'Нэмэх' : 'Зураггүй нэмэх'}</BoxButton>}
                </div>
            )}>
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 16, paddingBottom: 8 }}>
                {step === 1 && (
                    <>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                            {CATS.map((x) => {
                                const on = cat === x.id;
                                return (
                                    <button key={x.id} type="button" onClick={() => setCat(x.id)} aria-pressed={on}
                                        style={{ height: 84, borderRadius: 8, border: `${on ? 2 : 1}px solid ${on ? C.gray900 : C.gray200}`, background: on ? C.mint50 : C.paperDefault, display: 'grid', placeItems: 'center', alignContent: 'center', gap: 6, cursor: 'pointer', fontFamily: 'inherit', color: C.gray900 }}>
                                        <Ico d={x.d} size={26} w={x.w ?? 1.8} />
                                        <span style={{ fontSize: 14, fontWeight: 700 }}>{x.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                        {days.length > 0 && (
                            <div>
                                <div style={{ fontSize: 13, fontWeight: 700, color: C.gray600, marginBottom: 8 }}>Хэзээ зарцуулсан бэ?</div>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                    {days.map((d) => (
                                        <button key={d.day} type="button" style={chip(day === d.day)} onClick={() => setDay(d.day)}>{d.day}-р өдөр{d.date ? ` (${d.date})` : ''}</button>
                                    ))}
                                    <button type="button" style={chip(day === 0)} onClick={() => setDay(0)}>Аялал бүхэлдээ</button>
                                </div>
                            </div>
                        )}
                    </>
                )}
                {step === 2 && (
                    <>
                        <AmountField label="Зарцуулсан мөнгө" value={amount} onChange={setAmount} autoFocus />
                        <TextField size="medium" label="Юунд (заавал биш)" placeholder={c?.hint || ''} value={label} maxLength={60} showCounter={false} onChange={(e) => setLabel(e.target.value)} />
                    </>
                )}
                {step === 3 && (
                    <>
                        <div style={{ ...card, padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                            <span style={{ fontSize: 14 }}>{label.trim() || c?.label}{day ? ` (${day}-р өдөр)` : ' (Аялал бүхэлдээ)'}</span>
                            <span style={{ fontFamily: NUM, fontSize: 18, fontWeight: 700 }}>{tugrik(value || 0)}</span>
                        </div>
                        {preview ? (
                            <div style={{ position: 'relative', width: 120, height: 120, borderRadius: 8, overflow: 'hidden', background: C.gray100 }}>
                                <img src={preview} alt="Баримт" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                                <button type="button" aria-label="Зургийг хасах" onClick={() => { setFile(null); setPreview(''); }}
                                    style={{ position: 'absolute', top: 4, right: 4, width: 28, height: 28, borderRadius: 999, border: 'none', background: C.gray900, color: C.gray00, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                                    <Ico d={SI.close} size={14} w={2} />
                                </button>
                            </div>
                        ) : (
                            <>
                                <input ref={ref} type="file" accept="image/*" capture="environment" style={{ display: 'none' }}
                                    onChange={(e) => { const f = e.target.files?.[0]; if (f) { setFile(f); setPreview(URL.createObjectURL(f)); } }} />
                                <BoxButton size="large" variant="outlined" onClick={() => ref.current?.click()}>
                                    <IconLabel d={CAMERA} size={20}>Баримтын зураг авах</IconLabel>
                                </BoxButton>
                                <div style={{ ...muted, fontSize: 12 }}>Баримт байхгүй бол «Зураггүй нэмэх» товчийг дарна уу.</div>
                            </>
                        )}
                    </>
                )}
            </div>
        </BottomSheet>
    );
};
