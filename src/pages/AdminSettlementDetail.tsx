import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, CircleCheck, ExternalLink, ImageIcon, RotateCcw } from 'lucide-react';
import { AdminLayout } from '../components/admin/AdminLayout';
import { Badge, Button, Input, Modal, Notice, Tabs } from '../components/admin/ui';
import { fmtAdminDate, fmtAdminDateTime } from '../components/admin/ui/date';
import { SettlementPanel, settleStatusMeta, type SettleKind, type SettleRow, type Settlement } from '../components/admin/SettlementPanel';
import { useSettleLang } from '../components/admin/settleLang';
import {
    Bar, LangSwitch, MarginChip, TONE_STYLE, costOfRow, eyebrow, marginTone, panel, pctOf, profitOf, tugOf, useMontserrat, yenOf,
} from '../components/admin/settleShared';
import { api } from '../lib/api';

/**
 * 투어별 정산 상세 (2026-12-12 오너 요청 「가이드가 정산을 제출하면 투어별로 자세한 정보가 탭별로, 수익도 쉽게 판단」) —
 * `/admin/settlements/:rid/profit`. 탭: 요약(수익 · 예정 대비 실제 · 현금 · 확인할 것 · 승인) · 일자별 · 영수증 · 정산서(고치기 — SettlementPanel) · 기록.
 * 수익 = 예약 합계(¥) − 원가(정산서 줄: 실제가 있으면 실제, 없으면 예정 ₮ ÷ 환율). 환율 = 이 투어 값(settlement.yenRate) → 없으면 단가표 기본값.
 * 수익 · 환율은 관리자만 보고 가이드에게 보내지 않음.
 */

type Row = SettleRow & { day?: number };
type S = Settlement & { yenRate?: number; rows: Row[] };
type Tab = 'summary' | 'days' | 'photos' | 'edit' | 'log';
const KINDS: SettleKind[] = ['expense', 'stay', 'guide', 'extra'];
const KIND_LABEL: Record<SettleKind, string> = { expense: '경비', stay: '숙박', guide: '인건비', extra: '예정 밖' };
const planOf = (r: Row) => Math.round((r.qty || 0) * (r.unit || 0));
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const num = (v: string) => { const n = Number(String(v).replace(/[^\d.]/g, '')); return Number.isFinite(n) ? n : 0; };
const addDays = (start: string, n: number) => {
    const m = String(start || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return '';
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + n));
    return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
};

const Stat: React.FC<{ label: string; value: string; sub?: string; strong?: boolean; style?: React.CSSProperties }> = ({ label, value, sub, strong, style }) => (
    <div style={{ display: 'grid', gap: 4, ...style }}>
        <span style={eyebrow}>{label}</span>
        <span className="st-num" style={{ fontSize: strong ? 28 : 20, fontWeight: 700, lineHeight: 1.15 }}>{value}</span>
        {sub && <span className="st-num" style={{ fontSize: 12, color: 'var(--mw-muted)' }}>{sub}</span>}
    </div>
);

const AdminSettlementDetail: React.FC = () => {
    useMontserrat();
    const { rid = '' } = useParams();
    const { L, lang, setLang } = useSettleLang();
    const [s, setS] = useState<S | null>(null);
    const [draft, setDraft] = useState<S | null>(null);
    const [ready, setReady] = useState(true);
    const [resv, setResv] = useState<any>(null);
    const [baseRate, setBaseRate] = useState(0);
    const [rateDraft, setRateDraft] = useState('');
    const [tab, setTab] = useState<Tab>('summary');
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [photo, setPhoto] = useState<{ url: string; label: string } | null>(null);

    const load = useCallback(async () => {
        setError('');
        try {
            const [res, r, rates] = await Promise.all([
                api.settlements.get(rid), api.reservations.get(rid).catch(() => null), api.settlements.rates().catch(() => null),
            ]);
            setReady(res?.ready !== false);
            setS(res?.settlement ?? null);
            setDraft(res?.draft ?? null);
            setResv(r);
            setBaseRate(Number(rates?.rates?.yenRate) || 0);
            setRateDraft(res?.settlement?.yenRate ? String(res.settlement.yenRate) : '');
        } catch (e) { setError(errText(e)); } finally { setLoading(false); }
    }, [rid]);
    useEffect(() => { void load(); }, [load]);

    const act = async (fn: () => Promise<any>) => {
        setBusy(true); setError('');
        try {
            const res = await fn();
            if (res?.settlement) { setS(res.settlement); setRateDraft(res.settlement.yenRate ? String(res.settlement.yenRate) : ''); }
            try { sessionStorage.removeItem('mw-admin-pending'); } catch { /* 무방 */ }
        } catch (e) { setError(errText(e)); } finally { setBusy(false); }
    };

    const cur = s || draft;
    const rows: Row[] = cur?.rows || [];
    const rate = s?.yenRate || baseRate;
    const sales = Number(resv?.totalPrice) || 0;
    const costTug = rows.reduce((a, r) => a + costOfRow(r), 0);
    const p = profitOf(sales, costTug, rate);
    const tone = marginTone(p);
    const plan = rows.reduce((a, r) => a + planOf(r), 0);
    const actual = rows.reduce((a, r) => a + (r.actual ?? 0), 0);
    const filled = rows.filter((r) => r.actual !== null).length;
    const advance = cur?.advance || 0;
    const photos = cur?.photos || [];
    const rowLabel = useMemo(() => Object.fromEntries(rows.map((r) => [r.id, r.label])), [rows]);
    const photosOf = (id: string) => photos.filter((ph) => ph.rowId === id);
    const dayName = (n: number) => (lang === 'mn' ? `${n}-р өдөр` : `${n}일차`);

    const warnings = useMemo(() => {
        const w: { text: string; strong?: boolean }[] = [];
        const noRate = rows.filter((r) => r.noRate && !r.unit && !r.byGuide);
        if (noRate.length) w.push({ text: `${L('단가 없음')} ${noRate.length} — ${noRate.slice(0, 3).map((r) => r.label).join(', ')}` });
        const overRows = rows.filter((r) => r.actual !== null && !r.byGuide && r.actual > planOf(r));
        if (overRows.length) w.push({ text: `${L('예정보다 더 쓴 항목')} ${overRows.length} — ${overRows.slice(0, 3).map((r) => r.label).join(', ')}`, strong: true });
        const extra = rows.filter((r) => r.byGuide);
        if (extra.length) w.push({ text: `${L('가이드가 더한 예정 밖 비용')} ${extra.length} · ${tugOf(extra.reduce((a, r) => a + (r.actual ?? 0), 0))}` });
        const noPhoto = rows.filter((r) => r.actual !== null && r.actual > 0 && !photosOf(r.id).length);
        if (noPhoto.length && photos.length) w.push({ text: `${L('영수증 사진이 없는 항목')} ${noPhoto.length}` });
        if (!rate) w.push({ text: L('환율이 없어 엔 수익을 계산할 수 없습니다. 아래에서 환율을 적어 주세요.') });
        if (!sales) w.push({ text: L('예약 합계 금액이 없습니다.') });
        return w;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [rows, photos, rate, sales, L]);

    const byKind = KINDS.map((k) => {
        const rs = rows.filter((r) => r.kind === k);
        return { k, plan: rs.reduce((a, r) => a + planOf(r), 0), cost: rs.reduce((a, r) => a + costOfRow(r), 0), actual: rs.reduce((a, r) => a + (r.actual ?? 0), 0), n: rs.length };
    }).filter((x) => x.n);

    const days = useMemo(() => {
        const map = new Map<number, Row[]>();
        rows.forEach((r) => { const d = r.day && r.day > 0 ? r.day : 0; map.set(d, [...(map.get(d) || []), r]); });
        return [...map.entries()].sort((a, b) => (a[0] || 999) - (b[0] || 999));
    }, [rows]);

    const title = resv?.productName || cur?.title || L('가이드 정산');
    const rno = resv?.reservationNumber || (rid ? `#${rid.slice(0, 8).toUpperCase()}` : '');
    const status = s?.status;
    const meta = status ? settleStatusMeta[status] : null;
    const actualPending = status !== 'submitted' && status !== 'approved';

    const tabs: { value: Tab; label: string; count?: number }[] = [
        { value: 'summary', label: L('요약') },
        { value: 'days', label: L('일자별'), count: days.length },
        { value: 'photos', label: L('영수증'), count: photos.length },
        { value: 'edit', label: L('정산서') },
        { value: 'log', label: L('기록') },
    ];

    const summary = (
        <div style={{ display: 'grid', gap: 14 }}>
            <div style={{ ...panel, padding: 18, display: 'grid', gap: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 15, fontWeight: 700, flex: 1 }}>{L('이 투어 수익')}</span>
                    {actualPending && rows.length > 0 && <span style={{ fontSize: 12, color: 'var(--mw-muted)' }}>{L('실제 금액이 다 오기 전 — 예정으로 계산')}</span>}
                </div>
                <div style={{ ...TONE_STYLE[tone], borderRadius: 8, padding: '14px 16px', display: 'flex', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
                    <div style={{ display: 'grid', gap: 2, flex: 1 }}>
                        <span style={{ fontSize: 12, fontWeight: 700 }}>{tone === 'loss' ? L('손실') : L('예상 수익')}</span>
                        <span className="st-num" style={{ fontSize: 34, fontWeight: 700, lineHeight: 1.1 }}>{p.profit === null ? '—' : yenOf(p.profit)}</span>
                    </div>
                    <div style={{ display: 'grid', gap: 2, textAlign: 'right' }}>
                        <span style={{ fontSize: 12, fontWeight: 700 }}>{L('마진율')}</span>
                        <span className="st-num" style={{ fontSize: 22, fontWeight: 700 }}>{pctOf(p.margin)}</span>
                    </div>
                </div>
                <div className="st-grid2">
                    <Stat label={L('판매가 (예약 합계)')} value={yenOf(sales)} sub={resv?.travelers ? `${resv.travelers}${lang === 'mn' ? ' хүн' : '명'} · ${L('1인당')} ${yenOf(sales / resv.travelers)}` : undefined} />
                    <Stat label={L('원가')} value={p.costYen === null ? tugOf(costTug) : yenOf(p.costYen)} sub={p.costYen === null ? undefined : tugOf(costTug)} />
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, flexWrap: 'wrap', borderTop: '1px solid var(--mw-line)', paddingTop: 14 }}>
                    <div style={{ width: 180 }}>
                        <Input label={L('이 투어 환율 ¥1 = ₮')} inputMode="decimal" value={rateDraft} placeholder={baseRate ? String(baseRate) : '0'} onChange={(e) => setRateDraft(e.target.value)} />
                    </div>
                    <Button size="sm" disabled={busy || !s || num(rateDraft) === (s?.yenRate || 0)} onClick={() => act(() => api.settlements.setFx(rid, num(rateDraft)))}>{L('적용')}</Button>
                    <span style={{ fontSize: 12, color: 'var(--mw-muted)', paddingBottom: 10, flex: '1 1 160px' }}>
                        {s?.yenRate ? L('이 투어만 따로 정한 환율') : `${L('단가표 기본 환율')}${baseRate ? ` ${baseRate}` : ` — ${L('없음')}`}`}
                    </span>
                </div>
            </div>

            {warnings.length > 0 && (
                <div style={{ ...panel, padding: 16, display: 'grid', gap: 10 }}>
                    <span style={{ fontSize: 14, fontWeight: 700 }}>{L('확인할 것')}</span>
                    {warnings.map((w, i) => (
                        <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 13, lineHeight: 1.5, color: w.strong ? 'var(--mw-error-text)' : undefined }}>
                            <AlertTriangle size={15} strokeWidth={1.8} style={{ flex: 'none', marginTop: 2, color: w.strong ? 'var(--mw-error)' : 'var(--mw-warn-ink)' }} />{w.text}
                        </div>
                    ))}
                </div>
            )}

            <div style={{ ...panel, padding: 18, display: 'grid', gap: 14 }}>
                <span style={{ fontSize: 15, fontWeight: 700 }}>{L('예정 대비 실제')}</span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
                    <Stat label={L('예정')} value={tugOf(plan)} />
                    <Stat label={L('실제')} value={tugOf(actual)} sub={`${filled}/${rows.length} ${L('항목 확인')}`} />
                    <Stat label={L('차액')} value={tugOf(plan - actual)} style={plan - actual < 0 && filled ? { color: 'var(--mw-error-text)' } : undefined} />
                </div>
                <div style={{ display: 'grid', gap: 12 }}>
                    {byKind.map((x) => (
                        <div key={x.k} style={{ display: 'grid', gap: 6 }}>
                            <div style={{ display: 'flex', gap: 8, fontSize: 13, alignItems: 'baseline' }}>
                                <span style={{ fontWeight: 700, flex: 1 }}>{L(KIND_LABEL[x.k])}</span>
                                <span className="st-num" style={{ color: 'var(--mw-muted)' }}>{L('예정')} {tugOf(x.plan)}</span>
                                <span className="st-num" style={{ fontWeight: 700, minWidth: 96, textAlign: 'right', color: x.actual > x.plan && x.plan > 0 ? 'var(--mw-error-text)' : undefined }}>{tugOf(x.cost)}</span>
                            </div>
                            <Bar ratio={costTug ? x.cost / costTug : 0} />
                        </div>
                    ))}
                </div>
            </div>

            <div style={{ ...panel, padding: 18, display: 'grid', gap: 14 }}>
                <span style={{ fontSize: 15, fontWeight: 700 }}>{L('가이드 현금')}</span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
                    <Stat label={L('가이드에게 준 현금')} value={tugOf(advance)} />
                    <Stat label={L('실제 합계')} value={tugOf(actual)} />
                    <Stat label={advance - actual >= 0 ? L('돌려받을 돈') : L('가이드가 더 씀')} value={tugOf(Math.abs(advance - actual))}
                        style={advance - actual < 0 ? { color: 'var(--mw-error-text)' } : undefined}
                        sub={advance - actual > 0 && cur?.returned ? L('가이드가 「돌려줬다」고 체크함') : undefined} />
                </div>
            </div>

            {s && (status === 'submitted' || status === 'approved') && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {status === 'submitted' && <Button variant="primary" icon={<CircleCheck size={15} strokeWidth={1.5} />} disabled={busy} onClick={() => act(() => api.settlements.approve(rid))}>{L('정산 승인')}</Button>}
                    {status === 'submitted' && <Button icon={<RotateCcw size={14} strokeWidth={1.5} />} disabled={busy} onClick={() => act(() => api.settlements.reopen(rid))}>{L('가이드에게 다시 고치게 하기')}</Button>}
                    {status === 'approved' && <Button icon={<RotateCcw size={14} strokeWidth={1.5} />} disabled={busy} onClick={() => act(() => api.settlements.approve(rid, true))}>{L('승인 취소')}</Button>}
                </div>
            )}
        </div>
    );

    const daysView = (
        <div style={{ display: 'grid', gap: 12 }}>
            {days.map(([d, rs]) => {
                const dp = rs.reduce((a, r) => a + planOf(r), 0);
                const da = rs.reduce((a, r) => a + (r.actual ?? 0), 0);
                const df = rs.filter((r) => r.actual !== null).length;
                return (
                    <div key={d} style={{ ...panel, overflow: 'hidden' }}>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, padding: '12px 14px', background: 'var(--mw-gray-50)', borderBottom: '1px solid var(--mw-line)', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: 15, fontWeight: 700 }}>{d ? dayName(d) : L('투어 전체')}</span>
                            {d > 0 && resv?.startDate && <span className="st-num" style={{ fontSize: 12, color: 'var(--mw-muted)' }}>{addDays(resv.startDate, d - 1)}</span>}
                            <span style={{ flex: 1 }} />
                            <span className="st-num" style={{ fontSize: 12, color: 'var(--mw-muted)' }}>{L('예정')} {tugOf(dp)}</span>
                            <span className="st-num" style={{ fontSize: 15, fontWeight: 700 }}>{df ? tugOf(da) : '—'}</span>
                        </div>
                        {rs.map((r) => {
                            const rp = planOf(r);
                            const over = r.actual !== null && r.actual > rp && !r.byGuide;
                            const ph = photosOf(r.id);
                            return (
                                <div key={r.id} style={{ display: 'grid', gap: 6, padding: '12px 14px', borderTop: '1px solid var(--mw-line)' }}>
                                    <div style={{ display: 'flex', gap: 10, alignItems: 'baseline' }}>
                                        <span style={{ flex: 1, minWidth: 0, fontSize: 14 }}>
                                            {r.label}
                                            {r.byGuide && <Badge tone="wait" small>{L('예정 밖')}</Badge>}
                                            <span className="st-num" style={{ display: 'block', fontSize: 12, color: 'var(--mw-muted)', marginTop: 2 }}>
                                                {r.byGuide ? L('가이드 추가') : `${r.qty} × ${tugOf(r.unit)} = ${tugOf(rp)}`}
                                            </span>
                                        </span>
                                        <span style={{ textAlign: 'right' }}>
                                            <span className="st-num" style={{ display: 'block', fontSize: 15, fontWeight: 700, color: over ? 'var(--mw-error-text)' : r.actual === null ? 'var(--mw-muted)' : undefined }}>
                                                {r.actual === null ? L('아직') : tugOf(r.actual)}
                                            </span>
                                            {r.actual !== null && !r.byGuide && r.actual !== rp && (
                                                <span className="st-num" style={{ display: 'block', fontSize: 12, color: over ? 'var(--mw-error-text)' : 'var(--mw-muted)' }}>
                                                    {over ? `+${tugOf(r.actual - rp)} ${L('초과')}` : `−${tugOf(rp - r.actual)}`}
                                                </span>
                                            )}
                                        </span>
                                    </div>
                                    {r.note && <div style={{ fontSize: 13, color: 'var(--mw-muted)', lineHeight: 1.5 }}>{r.note}</div>}
                                    {ph.length > 0 && (
                                        <div style={{ display: 'flex', gap: 6 }}>
                                            {ph.map((x) => {
                                                const url = api.settlements.photoUrl(rid, x.id);
                                                return (
                                                    <button key={x.id} type="button" onClick={() => setPhoto({ url, label: r.label })} aria-label={L('영수증')}
                                                        style={{ width: 52, height: 52, padding: 0, border: '1px solid var(--mw-line)', borderRadius: 6, overflow: 'hidden', cursor: 'zoom-in', background: 'var(--mw-gray-50)' }}>
                                                        <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                );
            })}
            {days.length === 0 && <Notice>{L('정산서 항목이 없습니다.')}</Notice>}
        </div>
    );

    const photosView = photos.length === 0 ? <Notice icon={<ImageIcon size={16} />}>{L('아직 영수증 사진이 없습니다.')}</Notice> : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12 }}>
            {photos.map((x) => {
                const url = api.settlements.photoUrl(rid, x.id);
                const label = (x.rowId && rowLabel[x.rowId]) || L('기타 영수증');
                return (
                    <button key={x.id} type="button" onClick={() => setPhoto({ url, label })}
                        style={{ ...panel, padding: 0, overflow: 'hidden', cursor: 'zoom-in', textAlign: 'left', font: 'inherit', color: 'var(--mw-ink)' }}>
                        <img src={url} alt="" loading="lazy" style={{ width: '100%', aspectRatio: '3 / 4', objectFit: 'cover', display: 'block', background: 'var(--mw-gray-50)' }} />
                        <span style={{ display: 'block', padding: '8px 10px', fontSize: 12, lineHeight: 1.4 }}>
                            {label}<span style={{ display: 'block', color: 'var(--mw-muted)' }}>{fmtAdminDateTime(x.at)}</span>
                        </span>
                    </button>
                );
            })}
        </div>
    );

    const log: [string, string][] = cur ? ([
        [L('정산서 만듦'), cur.createdAt],
        [L('확정 · 가이드에게 보임'), cur.confirmedAt || ''],
        [L('가이드 제출'), cur.submittedAt],
        [L('승인됨'), cur.approvedAt],
        [L('마지막 수정'), cur.updatedAt],
    ] as [string, string][]).filter((x) => x[1]).sort((a, b) => a[1].localeCompare(b[1])) : [];
    const logView = (
        <div style={{ display: 'grid', gap: 14 }}>
            <div style={{ ...panel, padding: 18 }}>
                {log.length === 0 ? <span style={{ fontSize: 13, color: 'var(--mw-muted)' }}>{L('아직 기록이 없습니다.')}</span> : (
                    <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 14 }}>
                        {log.map(([label, at], i) => (
                            <li key={i} style={{ display: 'flex', gap: 12, alignItems: 'baseline' }}>
                                <span style={{ width: 8, height: 8, borderRadius: 999, background: i === log.length - 1 ? 'var(--mw-primary)' : 'var(--mw-gray-300)', flex: 'none', transform: 'translateY(-1px)' }} />
                                <span style={{ flex: 1, fontSize: 14 }}>{label}</span>
                                <span className="st-num" style={{ fontSize: 12, color: 'var(--mw-muted)' }}>{fmtAdminDateTime(at)}</span>
                            </li>
                        ))}
                    </ol>
                )}
            </div>
            {(cur?.guideNote || cur?.adminNote) && (
                <div style={{ ...panel, padding: 18, display: 'grid', gap: 12 }}>
                    {cur?.guideNote && <div><div style={eyebrow}>{L('가이드 메모')}</div><p style={{ margin: '4px 0 0', fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{cur.guideNote}</p></div>}
                    {cur?.adminNote && <div><div style={eyebrow}>{L('사무실 메모')}</div><p style={{ margin: '4px 0 0', fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{cur.adminNote}</p></div>}
                </div>
            )}
        </div>
    );

    return (
        <AdminLayout activePage="settlements" title={L('가이드 정산')} actions={<LangSwitch lang={lang} setLang={setLang} />}>
            <div className="stack" style={{ gap: 16 }}>
                <a href="/admin/settlements/profit" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--mw-muted)', textDecoration: 'none', width: 'fit-content' }}>
                    <ArrowLeft size={14} strokeWidth={1.5} />{L('정산 목록')}
                </a>
                {error && <Notice error>{error}</Notice>}
                {!ready && <Notice icon={<AlertTriangle size={16} />}>{L('정산서 표가 아직 없습니다. 관리자 로그인 상태에서 /api/migrate-db 를 한 번 열어 주세요.')}</Notice>}
                {loading ? <div style={{ fontSize: 13, color: 'var(--mw-muted)' }}>{L('불러오는 중…')}</div> : (
                    <>
                        <div style={{ display: 'grid', gap: 8 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <span className="st-num" style={{ fontSize: 13, fontWeight: 700, color: 'var(--mw-muted)' }}>{rno}</span>
                                {meta ? <Badge tone={meta.tone} small>{L(meta.label)}</Badge> : <Badge tone="new" small>{L('정산서 없음')}</Badge>}
                                <MarginChip p={p} L={L} />
                            </div>
                            <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700, lineHeight: 1.3 }}>{title}</h2>
                            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 13, color: 'var(--mw-muted)' }}>
                                {resv?.customerName && <span>{resv.customerName}</span>}
                                {resv?.startDate && <span className="st-num">{fmtAdminDate(resv.startDate)}{resv?.endDate ? ` – ${fmtAdminDate(resv.endDate)}` : ''}</span>}
                                {resv?.travelers ? <span>{resv.travelers}{lang === 'mn' ? ' хүн' : '명'}</span> : null}
                                {cur?.guideName && <span>{L('가이드')} {cur.guideName}</span>}
                                <a href={`/admin/reservations?open=${rid}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--mw-green-700)', textDecoration: 'none' }}>
                                    {L('예약 상세 열기')}<ExternalLink size={12} strokeWidth={1.5} />
                                </a>
                            </div>
                        </div>
                        {!s && ready && <Notice>{L('아직 저장된 정산서가 없어 일정 초안으로 계산했습니다. 「정산서」 탭에서 만들 수 있어요.')}</Notice>}
                        <Tabs<Tab> tabs={tabs} value={tab} onChange={setTab} label={L('가이드 정산')} />
                        {tab === 'summary' && summary}
                        {tab === 'days' && daysView}
                        {tab === 'photos' && photosView}
                        {tab === 'edit' && <div style={{ ...panel, padding: 16 }}><SettlementPanel reservationId={rid} onChanged={() => void load()} /></div>}
                        {tab === 'log' && logView}
                    </>
                )}
            </div>
            <Modal open={!!photo} onClose={() => setPhoto(null)} title={photo?.label || L('영수증')} size="lg">
                {photo && <img src={photo.url} alt={L('영수증')} style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 6 }} />}
            </Modal>
        </AdminLayout>
    );
};

export default AdminSettlementDetail;
