import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Calculator, ChevronRight, CircleCheck, ImageIcon, ListPlus, Plus, RefreshCw, RotateCcw, Trash2 } from 'lucide-react';
import { SettlePickSheet, type PickData } from './SettlePickSheet';
import { useSettleLang } from './settleLang';
import { api } from '../../lib/api';
import { Badge, Button, Modal, Notice } from './ui';
import { fmtAdminDateTime } from './ui/date';

/**
 * 가이드 경비 정산서 (관리자, 2026-12-12 오너 요청) — 서버 규칙은 functions/lib/tourSettlements.ts.
 * 사무실: 출발 전에 「가이드에게 준 현금(선지급)」과 항목별 예정(인원 × 단가)을 적는다 → 가이드 링크 「精算」 탭에 그대로 보임.
 * 가이드: 항목마다 실제 금액 · 예정 밖 비용 · 영수증 사진 · 메모를 적고 「提出」 → 여기서 표로 보고 「승인」.
 * 금액 단위는 ₮(투그릭). 예정과 실제의 차이가 마이너스면 「초과 지출」.
 */

export type SettleKind = 'expense' | 'stay' | 'guide' | 'extra';
export interface SettleRow { id: string; kind: SettleKind; label: string; qty: number; unit: number; actual: number | null; note: string; byGuide?: boolean; noRate?: boolean; day?: number; cat?: string; rateId?: string; slot?: 'meal' }
export interface Settlement {
    reservationId: string;
    status: 'editing' | 'submitted' | 'approved';
    title: string;
    advance: number;
    rows: SettleRow[];
    guideNote: string;
    returned: boolean;
    photos: { id: string; at: string; rowId?: string }[];
    adminNote: string;
    guideName: string;
    createdAt: string;
    updatedAt: string;
    submittedAt: string;
    approvedAt: string;
    /** 비용 담당자 확정 — 이때부터 가이드 「精算」 탭에 보임 */
    confirmedAt?: string;
    /** 이 투어 환율(¥1 = ₮, 0 = 단가표 기본값) — 수익 계산용, 가이드에게 안 보냄 */
    yenRate?: number;
}
interface GetResponse { ready?: boolean; settlement?: Settlement | null; draft?: Settlement; pick?: PickData }

const KIND_LABEL: Record<SettleKind, string> = { expense: '경비', stay: '숙박', guide: '인건비', extra: '예정 밖' };
const STATUS_META: Record<Settlement['status'], { label: string; tone: 'new' | 'wait' | 'paid' }> = {
    editing: { label: '작성 중', tone: 'new' },
    submitted: { label: '제출됨 · 승인 대기', tone: 'wait' },
    approved: { label: '승인됨', tone: 'paid' },
};
export const settleStatusMeta = STATUS_META;

export const tug = (n: number) => `₮${Math.round(n || 0).toLocaleString('ja-JP')}`;
const signedTug = (n: number) => (n < 0 ? `−${tug(-n)}` : tug(n));
const planOf = (r: SettleRow) => Math.round((r.qty || 0) * (r.unit || 0));
const num = (v: string) => { const n = Number(String(v).replace(/[^\d.]/g, '')); return Number.isFinite(n) ? n : 0; };
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const newId = () => `o${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

export const totalsOf = (s: Pick<Settlement, 'advance' | 'rows'>) => {
    const plan = s.rows.reduce((sum, r) => sum + planOf(r), 0);
    const actual = s.rows.reduce((sum, r) => sum + (r.actual ?? 0), 0);
    return { plan, actual, diff: plan - actual, left: s.advance - actual };
};

const box: React.CSSProperties = { border: '1px solid var(--mw-line)', borderRadius: 8, background: 'var(--mw-surface)' };
const field: React.CSSProperties = {
    height: 34, border: '1px solid var(--mw-field-line)', borderRadius: 6, padding: '0 8px', font: 'inherit', fontSize: 13,
    background: 'var(--mw-surface)', color: 'var(--mw-ink)', minWidth: 0, width: '100%',
};
const th: React.CSSProperties = { padding: '8px 10px', fontSize: 12, fontWeight: 700, color: 'var(--mw-muted)', textAlign: 'left', whiteSpace: 'nowrap', borderBottom: '1px solid var(--mw-line)' };
const td: React.CSSProperties = { padding: '8px 10px', fontSize: 13, borderBottom: '1px solid var(--mw-line)', verticalAlign: 'middle' };
const numCell: React.CSSProperties = { ...td, textAlign: 'right', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' };
const over: React.CSSProperties = { color: 'var(--mw-error)', fontWeight: 700 };
const missing = (r: SettleRow) => !!r.noRate && !r.unit && !r.byGuide;
const NoRate = () => { const { L } = useSettleLang(); return <Badge tone="wait" small>{L('단가 없음')}</Badge>; };

/** 합계 줄 네 칸 — 선지급 · 예정 · 실제 · 남은 돈(또는 초과 지출) */
const Totals: React.FC<{ s: Pick<Settlement, 'advance' | 'rows'> }> = ({ s }) => {
    const { L } = useSettleLang();
    const t = totalsOf(s);
    const cells: [string, string, boolean][] = [
        [L('가이드에게 준 현금'), tug(s.advance), false],
        [L('예정 합계'), tug(t.plan), false],
        [L('실제 합계'), tug(t.actual), t.actual > t.plan && t.plan > 0],
        [t.left >= 0 ? L('남은 돈(돌려받을 돈)') : L('초과 지출(가이드가 더 씀)'), tug(Math.abs(t.left)), t.left < 0],
    ];
    return (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
            {cells.map(([k, v, warn]) => (
                <div key={k} style={{ ...box, padding: '10px 12px', borderColor: warn ? 'var(--mw-error)' : 'var(--mw-line)' }}>
                    <div style={{ fontSize: 12, color: warn ? 'var(--mw-error)' : 'var(--mw-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                        {warn && <AlertTriangle size={13} strokeWidth={1.8} />}{k}
                    </div>
                    <div style={{ fontSize: 17, fontWeight: 700, marginTop: 2, fontVariantNumeric: 'tabular-nums', ...(warn ? { color: 'var(--mw-error)' } : {}) }}>{v}</div>
                </div>
            ))}
        </div>
    );
};

/** 사무실이 예정을 적는 편집표 (작성 중일 때) */
const PlanEditor: React.FC<{ value: Settlement; onChange: (s: Settlement) => void; pick?: PickData | null }> = ({ value, onChange, pick }) => {
    const { L } = useSettleLang();
    const [picking, setPicking] = useState(false);
    const setRow = (id: string, p: Partial<SettleRow>) => onChange({ ...value, rows: value.rows.map((r) => (r.id === id ? { ...r, ...p, ...('unit' in p && p.unit ? { noRate: false } : {}) } : r)) });
    const move = (i: number, d: number) => {
        const rows = [...value.rows];
        const j = i + d;
        if (j < 0 || j >= rows.length) return;
        [rows[i], rows[j]] = [rows[j], rows[i]];
        onChange({ ...value, rows });
    };
    return (
        <div style={{ display: 'grid', gap: 12 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
                <label style={{ display: 'grid', gap: 4, fontSize: 12, color: 'var(--mw-muted)' }}>
                    {L('정산서 제목(가이드 화면에는 안 보임)')}
                    <input style={field} value={value.title} maxLength={120} onChange={(e) => onChange({ ...value, title: e.target.value })} />
                </label>
                <label style={{ display: 'grid', gap: 4, fontSize: 12, color: 'var(--mw-muted)' }}>
                    {L('가이드에게 준 현금(₮)')}
                    <input style={{ ...field, textAlign: 'right' }} inputMode="numeric" value={value.advance ? value.advance.toLocaleString('ja-JP') : ''}
                        placeholder="0" onChange={(e) => onChange({ ...value, advance: num(e.target.value) })} />
                </label>
            </div>
            <div style={{ overflowX: 'auto', ...box }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 720 }}>
                    <thead>
                        <tr>
                            <th style={th}>{L('구분')}</th><th style={th}>{L('항목(날짜 · 내용)')}</th>
                            <th style={{ ...th, textAlign: 'right' }}>{L('수량')}</th><th style={{ ...th, textAlign: 'right' }}>{L('단가 ₮')}</th>
                            <th style={{ ...th, textAlign: 'right' }}>{L('예정')}</th><th style={{ ...th, textAlign: 'right' }}>{L('실제(가이드)')}</th><th style={th} />
                        </tr>
                    </thead>
                    <tbody>
                        {value.rows.map((r, i) => (
                            <tr key={r.id}>
                                <td style={{ ...td, width: 96 }}>
                                    {r.byGuide ? <Badge tone="sent" small>{L('가이드 추가')}</Badge> : (
                                        <select style={field} value={r.kind} onChange={(e) => setRow(r.id, { kind: e.target.value as SettleKind })}>
                                            {(['expense', 'stay', 'guide'] as SettleKind[]).map((k) => <option key={k} value={k}>{L(KIND_LABEL[k])}</option>)}
                                        </select>
                                    )}
                                </td>
                                <td style={td}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                        <input style={field} value={r.label} maxLength={80} disabled={r.byGuide} onChange={(e) => setRow(r.id, { label: e.target.value })} />
                                        {missing(r) && <NoRate />}
                                    </div>
                                </td>
                                <td style={{ ...td, width: 70 }}>
                                    <input style={{ ...field, textAlign: 'right' }} inputMode="numeric" value={r.qty || ''} disabled={r.byGuide}
                                        onChange={(e) => setRow(r.id, { qty: num(e.target.value) })} />
                                </td>
                                <td style={{ ...td, width: 120 }}>
                                    <input style={{ ...field, textAlign: 'right' }} inputMode="numeric" value={r.unit ? r.unit.toLocaleString('ja-JP') : ''} disabled={r.byGuide}
                                        onChange={(e) => setRow(r.id, { unit: num(e.target.value) })} />
                                </td>
                                <td style={numCell}>{tug(planOf(r))}</td>
                                <td style={{ ...numCell, color: 'var(--mw-muted)' }}>{r.actual == null ? '—' : tug(r.actual)}</td>
                                <td style={{ ...td, whiteSpace: 'nowrap', width: 100 }}>
                                    <button type="button" className="btn btn-link btn-sm" aria-label={L('위로')} onClick={() => move(i, -1)} disabled={i === 0}>↑</button>
                                    <button type="button" className="btn btn-link btn-sm" aria-label={L('아래로')} onClick={() => move(i, 1)} disabled={i === value.rows.length - 1}>↓</button>
                                    <button type="button" className="btn btn-link btn-sm" aria-label={L('줄 삭제')}
                                        onClick={() => onChange({ ...value, rows: value.rows.filter((x) => x.id !== r.id) })}><Trash2 size={14} strokeWidth={1.5} /></button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {pick && pick.items.length > 0 && (
                    <Button size="sm" variant="primary" icon={<ListPlus size={14} strokeWidth={1.5} />} onClick={() => setPicking(true)}>{L('단가표에서 고르기')}</Button>
                )}
                {(['expense', 'stay', 'guide'] as SettleKind[]).map((k) => (
                    <Button key={k} size="sm" icon={<Plus size={14} strokeWidth={1.5} />}
                        onClick={() => onChange({ ...value, rows: [...value.rows, { id: newId(), kind: k, label: k === 'guide' ? 'Жолоочийн өдрийн цалин' : '', qty: 1, unit: 0, actual: null, note: '' }] })}>
                        {L(KIND_LABEL[k])} {L('줄 추가')}
                    </Button>
                ))}
            </div>
            <label style={{ display: 'grid', gap: 4, fontSize: 12, color: 'var(--mw-muted)' }}>
                {L('사무실 메모(가이드에게 안 보임 — 예약금 · 잔금 · 환율 등)')}
                <textarea style={{ ...field, height: 72, padding: 8 }} value={value.adminNote} maxLength={1000}
                    onChange={(e) => onChange({ ...value, adminNote: e.target.value })} />
            </label>
            {picking && pick && (
                <SettlePickSheet data={pick} rows={value.rows} onClose={() => setPicking(false)} onChange={(rows) => {
                    // 선지급이 예정 합계와 같았으면(직접 바꾸지 않았으면) 새 합계로 따라감
                    const prev = value.rows.reduce((a, r) => a + planOf(r), 0);
                    const next = rows.reduce((a, r) => a + planOf(r), 0);
                    onChange({ ...value, rows, advance: value.advance === prev ? next : value.advance });
                }} />
            )}
        </div>
    );
};

/** 예정 · 실제 · 차액 비교표 (제출 · 승인 뒤, 또는 작성 중 미리보기) */
const CompareTable: React.FC<{ s: Settlement }> = ({ s }) => {
    const { L } = useSettleLang();
    const t = totalsOf(s);
    return (
        <div style={{ overflowX: 'auto', ...box }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 640 }}>
                <thead>
                    <tr>
                        <th style={th}>№</th><th style={th}>{L('구분')}</th><th style={th}>{L('항목')}</th>
                        <th style={{ ...th, textAlign: 'right' }}>{L('수량 × 단가')}</th><th style={{ ...th, textAlign: 'right' }}>{L('예정')}</th>
                        <th style={{ ...th, textAlign: 'right' }}>{L('실제')}</th><th style={{ ...th, textAlign: 'right' }}>{L('차액')}</th>
                    </tr>
                </thead>
                <tbody>
                    {s.rows.map((r, i) => {
                        const p = planOf(r);
                        const d = r.actual == null ? null : p - r.actual;
                        return (
                            <tr key={r.id}>
                                <td style={{ ...td, color: 'var(--mw-muted)' }}>{i + 1}</td>
                                <td style={td}>{r.byGuide ? <Badge tone="sent" small>{L('예정 밖')}</Badge> : L(KIND_LABEL[r.kind])}</td>
                                <td style={td}>{r.label || '—'} {missing(r) && <NoRate />}</td>
                                <td style={{ ...numCell, color: 'var(--mw-muted)' }}>{r.unit ? `${r.qty} × ${tug(r.unit)}` : ''}</td>
                                <td style={numCell}>{p ? tug(p) : '—'}</td>
                                <td style={numCell}>{r.actual == null ? <span style={{ color: 'var(--mw-muted)' }}>{L('미입력')}</span> : tug(r.actual)}</td>
                                <td style={{ ...numCell, ...(d != null && d < 0 ? over : {}) }}>{d == null ? '' : d < 0 ? `${L('초과')} ${signedTug(d)}` : signedTug(d)}</td>
                            </tr>
                        );
                    })}
                    <tr>
                        <td style={{ ...td, fontWeight: 700 }} colSpan={4}>{L('합계')}</td>
                        <td style={{ ...numCell, fontWeight: 700 }}>{tug(t.plan)}</td>
                        <td style={{ ...numCell, fontWeight: 700 }}>{tug(t.actual)}</td>
                        <td style={{ ...numCell, fontWeight: 700, ...(t.diff < 0 ? over : {}) }}>{t.diff < 0 ? `${L('초과')} ${signedTug(t.diff)}` : signedTug(t.diff)}</td>
                    </tr>
                </tbody>
            </table>
        </div>
    );
};

/** 예약 상세 · 가이드 정산 목록이 같이 쓰는 본문 */
export const SettlementPanel: React.FC<{ reservationId: string; onChanged?: () => void }> = ({ reservationId, onChanged }) => {
    const { L, lang, setLang } = useSettleLang();
    const [refilled, setRefilled] = useState(false);
    const [loading, setLoading] = useState(true);
    const [ready, setReady] = useState(true);
    const [saved, setSaved] = useState<Settlement | null>(null);
    const [draft, setDraft] = useState<Settlement | null>(null);
    const [pick, setPick] = useState<PickData | null>(null);
    const [edit, setEdit] = useState<Settlement | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [photo, setPhoto] = useState('');

    const load = useCallback(async () => {
        setLoading(true); setError('');
        try {
            const res = (await api.settlements.get(reservationId)) as GetResponse;
            setReady(res.ready !== false);
            setSaved(res.settlement ?? null);
            setDraft(res.draft ?? null);
            setPick(res.pick ?? null);
            setEdit(null);
        } catch (e) { setError(errText(e)); } finally { setLoading(false); }
    }, [reservationId]);
    useEffect(() => { void load(); }, [load]);

    const act = async (fn: () => Promise<any>) => {
        setBusy(true); setError('');
        try {
            const res = await fn();
            if (res?.settlement) setSaved(res.settlement);
            setEdit(null);
            onChanged?.();
            try { sessionStorage.removeItem('mw-admin-pending'); } catch { /* 무방 */ }
        } catch (e) { setError(errText(e)); } finally { setBusy(false); }
    };
    const save = () => edit && act(() => api.settlements.save(reservationId, {
        title: edit.title, advance: edit.advance, rows: edit.rows, adminNote: edit.adminNote, baseUpdatedAt: saved?.updatedAt || '',
    }));

    const s = saved;
    const meta = s ? STATUS_META[s.status] : null;
    const filled = useMemo(() => (s ? s.rows.filter((r) => r.actual != null).length : 0), [s]);

    if (loading) return <div style={{ fontSize: 13, color: 'var(--mw-muted)', padding: 8 }}>{L('정산서를 불러오는 중…')}</div>;
    if (!ready) return <Notice icon={<AlertTriangle size={16} />}>{L('정산서 표가 아직 없습니다. 관리자 로그인 상태에서 /api/migrate-db 를 한 번 열어 주세요.')}</Notice>;

    if (edit) {
        return (
            <div style={{ display: 'grid', gap: 12 }}>
                {edit.rows.some(missing) && (
                    <Notice icon={<AlertTriangle size={16} />}>
                        {L('단가표에 없는 항목')} {edit.rows.filter(missing).length}{L('줄이 「단가 없음」으로 표시돼 있습니다. 여기서 단가를 적거나, 메뉴 「정산 단가표」에 넣은 뒤 「단가표로 다시 채우기」를 누르세요.')}
                    </Notice>
                )}
                {draft && !edit.rows.some((r) => r.actual != null) && (
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                        <Button size="sm" icon={<RefreshCw size={14} strokeWidth={1.5} />} onClick={async () => {
                            // 최신 단가표로 다시 계산한 초안을 받아 사무실 줄 · 선지급을 바꾼다(가이드가 더한 줄은 그대로)
                            setBusy(true); setError('');
                            try {
                                const res = (await api.settlements.get(reservationId)) as GetResponse;
                                const d = res.draft || draft;
                                setDraft(d);
                                if (res.pick) setPick(res.pick);
                                // 단가표에서 골라 넣은 줄은 남기고, 그 날 식사를 골랐으면 초안의 빈 점심 자리는 뺀다
                                const picked = edit.rows.filter((r) => r.rateId && !r.byGuide);
                                const mealDays = new Set(picked.filter((r) => r.day != null && (res.pick || pick)?.items.some((i) => i.id === r.rateId && i.cat === 'meal')).map((r) => r.day));
                                const base = d.rows.filter((r) => !(r.slot === 'meal' && mealDays.has(r.day))).map((r) => ({ ...r }));
                                const rows = [...base];
                                picked.forEach((p) => {
                                    let at = -1;
                                    rows.forEach((r, i) => { if (p.day != null && r.day != null && r.day <= p.day) at = i; });
                                    if (p.day == null) rows.push(p); else rows.splice(at + 1, 0, p);
                                });
                                const advance = rows.reduce((a, r) => a + planOf(r), 0);
                                setEdit({ ...edit, advance, rows: [...rows, ...edit.rows.filter((r) => r.byGuide)] });
                                setRefilled(true);
                            } catch (e) { setError(errText(e)); } finally { setBusy(false); }
                        }} disabled={busy}>{L('단가표로 다시 채우기')}</Button>
                        {refilled && <span style={{ fontSize: 12, color: 'var(--mw-muted)' }}>{L('지금 단가표로 다시 채웠습니다(골라 넣은 줄은 그대로). 저장해야 반영됩니다.')}</span>}
                    </div>
                )}
                <PlanEditor value={edit} onChange={setEdit} pick={pick} />
                <Totals s={edit} />
                {error && <Notice error>{error}</Notice>}
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                    <Button onClick={() => setEdit(null)} disabled={busy}>{L('취소')}</Button>
                    <Button variant="primary" onClick={save} disabled={busy}>{busy ? L('저장 중…') : saved?.confirmedAt ? L('저장 · 가이드 화면에 반영') : L('저장')}</Button>
                </div>
            </div>
        );
    }

    if (!s) {
        return (
            <div style={{ display: 'grid', gap: 10 }}>
                <div style={{ fontSize: 13, color: 'var(--mw-muted)', lineHeight: 1.6 }}>
                    {L('아직 정산서가 없습니다. 담당 가이드를 배정하면 「정산 단가표」와 일정 · 숙소 · 인원 · 일수로 초안이 저절로 만들어집니다.')} ({draft?.rows.length ?? 0})
                    {' '}{L('지금 만들려면 아래 버튼 — 확인 · 수정 후 「확정」해야 가이드 링크 「Тооцоо」 탭에 보입니다.')}
                </div>
                {error && <Notice error>{error}</Notice>}
                <div><Button variant="primary" icon={<Calculator size={15} strokeWidth={1.5} />} disabled={!draft}
                    onClick={() => draft && setEdit({ ...draft, rows: draft.rows.map((r) => ({ ...r })) })}>{L('정산서 만들기')}</Button></div>
            </div>
        );
    }

    return (
        <div style={{ display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                {meta && <Badge tone={meta.tone}>{L(meta.label)}</Badge>}
                {s.status === 'editing' && (s.confirmedAt
                    ? <Badge tone="confirmed">{L('확정 · 가이드에게 보임')}</Badge>
                    : <Badge tone="wait">{L('확정 전 · 가이드에게 안 보임')}</Badge>)}
                <span style={{ fontSize: 12, color: 'var(--mw-muted)' }}>
                    {s.guideName && `${L('가이드')} ${s.guideName} · `}{L('실제 입력')} {filled}/{s.rows.length}
                    {s.submittedAt && ` · ${L('제출')} ${fmtAdminDateTime(s.submittedAt)}`}
                    {s.approvedAt && ` · ${L('승인')} ${fmtAdminDateTime(s.approvedAt)}`}
                </span>
                <span style={{ flex: 1 }} />
                <Button size="sm" icon={<RefreshCw size={14} strokeWidth={1.5} />} onClick={load} disabled={busy}>{L('새로고침')}</Button>
                <Button size="sm" onClick={() => setLang(lang === 'mn' ? 'ko' : 'mn')}>{lang === 'mn' ? '한국어' : 'Монгол'}</Button>
            </div>
            {s.rows.some(missing) && (
                <Notice icon={<AlertTriangle size={16} />}>{L('단가 없음')}: {s.rows.filter(missing).length} — {L('「예정 · 선지급 고치기」에서 단가를 적어 주세요.')}</Notice>
            )}
            <Totals s={s} />
            <CompareTable s={s} />
            {(s.guideNote || s.returned || s.adminNote) && (
                <div style={{ display: 'grid', gap: 6, fontSize: 13, lineHeight: 1.6 }}>
                    {s.guideNote && <div><b>{L('가이드 메모')}</b> · {s.guideNote}</div>}
                    <div><b>{L('남은 돈 반환')}</b> · {s.returned ? L('가이드가 「돌려줬다」고 체크함') : L('체크 안 함')}</div>
                    {s.adminNote && <div style={{ color: 'var(--mw-muted)' }}><b>{L('사무실 메모')}</b> · {s.adminNote}</div>}
                </div>
            )}
            <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--mw-muted)', marginBottom: 6 }}>{L('영수증 사진')} ({s.photos.length})</div>
                {s.photos.length > 0 ? (
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {s.photos.map((p) => {
                            const row = p.rowId ? s.rows.find((r) => r.id === p.rowId) : undefined;
                            return (
                                <div key={p.id} style={{ width: 84 }}>
                                    <button type="button" onClick={() => setPhoto(api.settlements.photoUrl(reservationId, p.id))}
                                        style={{ width: 84, height: 84, borderRadius: 6, overflow: 'hidden', border: '1px solid var(--mw-line)', padding: 0, cursor: 'zoom-in', background: 'var(--mw-bg)' }}>
                                        <img src={api.settlements.photoUrl(reservationId, p.id)} alt={L('영수증')} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                                    </button>
                                    <div style={{ fontSize: 11, color: 'var(--mw-muted)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{row ? row.label || L('추가 비용') : L('기타 영수증')}</div>
                                </div>
                            );
                        })}
                    </div>
                ) : <div style={{ fontSize: 13, color: 'var(--mw-muted)', display: 'flex', alignItems: 'center', gap: 4 }}><ImageIcon size={14} strokeWidth={1.5} />{L('없음')}</div>}
            </div>
            {error && <Notice error>{error}</Notice>}
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                {s.status === 'editing' && <Button onClick={() => { setRefilled(false); setEdit({ ...s, rows: s.rows.map((r) => ({ ...r })) }); }} disabled={busy}>{L('예정 · 선지급 고치기')}</Button>}
                {s.status === 'editing' && s.confirmedAt && filled === 0 && s.photos.length === 0 && (
                    <Button disabled={busy} onClick={() => act(() => api.settlements.confirm(reservationId, true))}>{L('확정 취소')}</Button>
                )}
                {s.status === 'editing' && !s.confirmedAt && (
                    <Button variant="primary" icon={<CircleCheck size={15} strokeWidth={1.5} />} disabled={busy}
                        onClick={() => act(() => api.settlements.confirm(reservationId))}>{L('확정 · 가이드에게 보이기')}</Button>
                )}
                {s.status === 'submitted' && <Button icon={<RotateCcw size={14} strokeWidth={1.5} />} disabled={busy}
                    onClick={() => act(() => api.settlements.reopen(reservationId))}>{L('가이드에게 다시 고치게 하기')}</Button>}
                {s.status === 'submitted' && <Button variant="primary" icon={<CircleCheck size={15} strokeWidth={1.5} />} disabled={busy}
                    onClick={() => act(() => api.settlements.approve(reservationId))}>{L('정산 승인')}</Button>}
                {s.status === 'approved' && <Button disabled={busy} onClick={() => act(() => api.settlements.approve(reservationId, true))}>{L('승인 취소')}</Button>}
            </div>
            <Modal open={!!photo} onClose={() => setPhoto('')} title={L('영수증 사진')} size="lg">
                {photo && <img src={photo} alt={L('영수증')} style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 6 }} />}
            </Modal>
        </div>
    );
};

/** 접이식 카드 — 예약 상세 「가이드·숙소」 칸에 넣는다 */
export const SettlementCard: React.FC<{ reservationId: string }> = ({ reservationId }) => {
    const { L } = useSettleLang();
    const [open, setOpen] = useState(false);
    return (
        <div style={{ ...box, padding: 14 }}>
            <button type="button" onClick={() => setOpen((v) => !v)}
                style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--mw-ink)', font: 'inherit' }}>
                <Calculator size={16} strokeWidth={1.5} />
                <span style={{ fontSize: 14, fontWeight: 700 }}>{L('가이드 경비 정산서')}</span>
                <span style={{ fontSize: 12, color: 'var(--mw-muted)' }}>{L('선지급 · 예정 · 실제 · 영수증')}</span>
                <span style={{ flex: 1 }} />
                <span style={{ fontSize: 12, color: 'var(--mw-muted)' }}>{open ? L('접기') : L('펼치기')}</span>
            </button>
            <a href={`/admin/settlements/${reservationId}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginTop: 8, fontSize: 13, fontWeight: 700, color: 'var(--mw-green-700)', textDecoration: 'none' }}>
                {L('수익 · 일자별 · 영수증 자세히 보기')}<ChevronRight size={14} strokeWidth={1.5} />
            </a>
            {open && <div style={{ marginTop: 12 }}><SettlementPanel reservationId={reservationId} /></div>}
        </div>
    );
};
