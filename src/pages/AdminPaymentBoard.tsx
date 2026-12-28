import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Banknote, CalendarClock, ExternalLink, FileSignature, RefreshCw, Wallet } from 'lucide-react';
import { AdminLayout } from '../components/admin/AdminLayout';
import { Badge, Button, ChipFilter, DataTable, EmptyState, KpiCard, Notice, SearchInput, type Column } from '../components/admin/ui';
import { api } from '../lib/api';
import { requestCustomerMail, useConfirmMailAsk } from '../components/admin/ConfirmMailAsk';
import { shouldAskConfirmMail, type HistoryEntry } from '../lib/customerMail';
import { daysUntil, dayKey, saveTourOps, todayDayKey, type TourOps } from '../components/admin/ops/opsData';
import { BalanceReceiptModal, type BalanceReceipt, type ReceiptsResponse } from '../components/admin/BalanceReceiptPanel';

/**
 * 예약금 · 잔금 수금 체크보드 (2026-12-12, 어드민 남은 개발 2번) — 팀(예약)마다 예약금 입금 · 잔금 현지 수금을 한 줄로.
 *
 * - 예약금 입금 = reservations.deposit_status(예약 상세의 「입금 확인」과 같은 값). 기한 = tour_ops.deposit_due(담당자가 적음).
 * - 잔금 = 현지 현금(엔). 받은 사람 · 역할 · 날 = tour_ops.balance_*(가이드 링크에서 가이드가 적거나 여기서 사무실이 적음),
 *   사무실 확인 = reservations.balance_status. 가이드만 적고 사무실 확인 전이면 「가이드 기록」으로 보이고 「확인」 버튼.
 * - 잔금 기한은 따로 두지 않음 — 현지에서 받으므로 출발일.
 * - 대상 = 취소 · 환불을 뺀 모든 예약(예약 요청 포함 — 예약금을 아직 안 받은 팀도 보여야 함).
 * - 고객이 가이드 화면에서 서명한 잔금 영수증이 있으면 「서명 영수증」 → 모달에서 서명 확인 · 「잔금 처리」(2026-12-12).
 */

interface Row {
    id: string;
    type?: string;
    status?: string;
    reservationNumber?: string | null;
    customerName?: string;
    productName?: string;
    startDate?: string;
    endDate?: string;
    travelers?: number;
    customerEmail?: string | null;
    history?: HistoryEntry[];
    totalPrice?: number;
    depositAmount?: number;
    balanceAmount?: number;
    depositStatus?: string;
    balanceStatus?: string;
}

interface OpsResponse { ready?: boolean; dueReady?: boolean; items?: TourOps[] }
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

type Range = 'month' | 'upcoming' | 'past' | 'all';
type Only = 'all' | 'due';

const HIDDEN = ['cancelled', 'canceled', 'refunded'];
const ROLE_LABEL: Record<string, string> = { guide: '가이드', driver: '기사', office: '사무실', other: '기타' };

const yen = (n: number) => `¥${Math.round(n).toLocaleString('ja-JP')}`;
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : Number(v) || 0);
const noOf = (r: Row) => r.reservationNumber || `#${r.id.slice(0, 8).toUpperCase()}`;
const ymd = (key: string) => (key ? key.replace(/-/g, '.') : '-');

const depositOf = (r: Row) => num(r.depositAmount);
/** 잔금 = 저장된 잔금, 없으면 합계 − 예약금(고객 화면과 같은 규칙) */
const balanceOf = (r: Row) => (num(r.balanceAmount) > 0 ? num(r.balanceAmount) : Math.max(0, num(r.totalPrice) - depositOf(r)));

type BalanceState = 'paid' | 'guide' | 'open';
const balanceState = (r: Row, o?: TourOps): BalanceState => {
    // 여행 완료(completed)는 잔금 수금 완료를 뜻하지 않는다 — 잔금은 balance_status · 가이드 기록으로만 판단
    if (r.balanceStatus === 'paid') return 'paid';
    if (o?.balanceAt) return 'guide';
    return 'open';
};
const depositPaid = (r: Row) => r.depositStatus === 'paid';

export default function AdminPaymentBoard() {
    const [rows, setRows] = useState<Row[]>([]);
    const [ops, setOps] = useState<Map<string, TourOps>>(new Map());
    const [ready, setReady] = useState(true);
    const [dueReady, setDueReady] = useState(true);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    // 알림 종의 「가이드가 받은 잔금」에서 오면(?view=guide) 지난 여행까지 모두 보여 준다
    const fromGuideAlert = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('view') === 'guide';
    const [range, setRange] = useState<Range>(fromGuideAlert ? 'all' : 'upcoming');
    const [only, setOnly] = useState<Only>('due');
    const [q, setQ] = useState('');
    const [busy, setBusy] = useState<string | null>(null);
    const [receipts, setReceipts] = useState<Record<string, BalanceReceipt>>({});
    const [openReceipt, setOpenReceipt] = useState<string | null>(null);
    const { askConfirmMail, confirmMailModal } = useConfirmMailAsk();

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const [list, opsRes, recRes] = await Promise.all([
                api.reservations.list(),
                api.tourOps.list().catch(() => null) as Promise<OpsResponse | null>,
                api.balanceReceipts.list().catch(() => null) as Promise<ReceiptsResponse | null>,
            ]);
            setReceipts(recRes?.receipts || {});
            setRows((Array.isArray(list) ? list : []).filter((r: Row) => !HIDDEN.includes(r.status || '')));
            const map = new Map<string, TourOps>();
            for (const it of Array.isArray(opsRes?.items) ? opsRes.items : []) if (it?.reservationId) map.set(it.reservationId, it);
            const tableReady = !!opsRes && opsRes.ready !== false;
            setOps(map);
            setReady(tableReady);
            setDueReady(tableReady && opsRes?.dueReady !== false);
        } catch (e) {
            setError(errText(e));
        } finally {
            setLoading(false);
        }
    }, []);
    useEffect(() => { load(); }, [load]);

    const today = todayDayKey();

    /** 기간 칩과 표가 쓰는 같은 기준 — 위 숫자(KPI)도 이 기준으로 센다 */
    const inRange = useCallback((r: Row) => {
        const start = dayKey(r.startDate);
        const end = dayKey(r.endDate) || start;
        if (range === 'upcoming') return !(end && end < today);
        if (range === 'month') {
            const d = daysUntil(r.startDate);
            return !(d === null || d > 31 || (end && end < today));
        }
        if (range === 'past') return !!(end && end < today);
        return true;
    }, [range, today]);

    const filtered = useMemo(() => {
        const needle = q.trim().toLowerCase();
        return rows
            .filter((r) => {
                if (!inRange(r)) return false;
                if (only === 'due') {
                    const open = !depositPaid(r) || balanceState(r, ops.get(r.id)) !== 'paid';
                    if (!open) return false;
                }
                if (needle) {
                    const hay = [r.customerName, r.productName, noOf(r)].join(' ').toLowerCase();
                    if (!hay.includes(needle)) return false;
                }
                return true;
            })
            .sort((a, b) => {
                const ka = dayKey(a.startDate) || '9999';
                const kb = dayKey(b.startDate) || '9999';
                return range === 'past' ? kb.localeCompare(ka) : ka.localeCompare(kb);
            });
    }, [rows, ops, inRange, only, q, range]);

    // 위 숫자 — 표와 같은 기간(기간 칩)으로 센다. 검색어·「받을 돈 남은 팀만」에는 흔들리지 않는다.
    const kpi = useMemo(() => {
        let depCount = 0, depSum = 0, lateCount = 0, balCount = 0, balSum = 0, guideCount = 0;
        for (const r of rows) {
            if (!inRange(r)) continue;
            const o = ops.get(r.id);
            if (!depositPaid(r)) {
                depCount += 1; depSum += depositOf(r);
                if (o?.depositDue && o.depositDue < today) lateCount += 1;
            }
            const bs = balanceState(r, o);
            if (bs === 'open') { balCount += 1; balSum += balanceOf(r); }
            if (bs === 'guide') guideCount += 1;
        }
        return { depCount, depSum, lateCount, balCount, balSum, guideCount };
    }, [rows, ops, inRange]);

    // 기간 칩과 상관없이 — 가이드가 받았다고 적었고 사무실 확인 전인 팀(지난 여행이 표에서 빠져도 놓치지 않게)
    const guideAll = useMemo(() => rows.filter((r) => balanceState(r, ops.get(r.id)) === 'guide' && ops.get(r.id)?.balanceRole === 'guide'), [rows, ops]);
    const guideOutside = guideAll.filter((r) => !inRange(r)).length;

    const patchRow = (id: string, patch: Partial<Row>) => setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    const putOps = (saved: TourOps) => setOps((prev) => new Map(prev).set(saved.reservationId, saved));

    const run = async (id: string, fn: () => Promise<void>) => {
        setBusy(id);
        try { await fn(); } catch (e) { alert(`저장하지 못했습니다: ${errText(e)}`); } finally { setBusy(null); }
    };

    const toggleDeposit = (r: Row) => run(r.id, async () => {
        const next = depositPaid(r) ? 'unpaid' : 'paid';
        if (next === 'unpaid' && !window.confirm(`${r.customerName || '이 팀'}의 예약금을 「미납」으로 되돌릴까요?`)) return;
        // 입금 확인도 직접 확정의 하나 — 고객에게 메일을 보낼지 먼저 묻는다 (이미 나갔으면 묻지 않음)
        let send = false;
        if (next === 'paid') {
            const fresh = await api.reservations.get(r.id) as Row;
            if (fresh?.depositStatus !== 'paid' && shouldAskConfirmMail({
                before: { status: fresh?.status, depositStatus: fresh?.depositStatus }, after: { status: fresh?.status, depositStatus: 'paid' },
                email: fresh?.customerEmail, history: fresh?.history, lastDay: dayKey(r.endDate) || dayKey(r.startDate), today,
            })) {
                const answer = await askConfirmMail({ customerName: r.customerName, email: String(fresh.customerEmail) });
                if (answer === 'cancel') return;
                send = answer === 'send';
            }
        }
        await api.reservations.update(r.id, { depositStatus: next });
        patchRow(r.id, { depositStatus: next });
        if (send) alert((await requestCustomerMail(r.id, 'confirm')).message);
    });

    const setDue = (r: Row, value: string) => run(r.id, async () => {
        putOps(await saveTourOps(r.id, { depositDue: value }));
    });

    const markBalance = (r: Row) => run(r.id, async () => {
        const o = ops.get(r.id);
        if (balanceState(r, o) === 'open') {
            const by = window.prompt(`${r.customerName || '이 팀'}의 잔금 ${yen(balanceOf(r))}을 받은 사람 이름을 적어 주세요.`, '사무실');
            if (by === null) return;
            if (ready) putOps(await saveTourOps(r.id, { balanceBy: by.trim() || '사무실', balanceRole: 'office', balanceAt: today }));
        }
        await api.reservations.update(r.id, { balanceStatus: 'paid' });
        patchRow(r.id, { balanceStatus: 'paid' });
    });

    const undoBalance = (r: Row) => run(r.id, async () => {
        if (!window.confirm(`${r.customerName || '이 팀'}의 잔금 수금 기록을 지우고 「미수」로 되돌릴까요?`)) return;
        await api.reservations.update(r.id, { balanceStatus: 'unpaid' });
        patchRow(r.id, { balanceStatus: 'unpaid' });
        if (ready && ops.get(r.id)?.balanceAt) putOps(await saveTourOps(r.id, { balanceBy: '', balanceRole: '', balanceAt: '' }));
    });

    const columns: Column<Row>[] = [
        {
            key: 'start', header: '출발', width: 120, render: (r) => {
                const d = daysUntil(r.startDate);
                return (
                    <div>
                        <div className="tnum">{ymd(dayKey(r.startDate))}</div>
                        {d !== null && d >= 0 && <div style={{ fontSize: 12, color: d <= 7 ? 'var(--mw-error-ink)' : 'var(--mw-muted)' }}>{d === 0 ? '오늘 출발' : `D-${d}`}</div>}
                    </div>
                );
            },
        },
        {
            key: 'team', header: '팀', wrap: true, render: (r) => (
                <div>
                    <div style={{ fontWeight: 700 }}>{r.customerName || '-'} <span style={{ fontWeight: 400, color: 'var(--mw-muted)' }}>· {num(r.travelers) || '-'}명</span></div>
                    <div style={{ fontSize: 12, color: 'var(--mw-muted)' }}>{noOf(r)} · {r.productName || '-'}</div>
                </div>
            ),
        },
        { key: 'total', header: '합계', align: 'right', numeric: true, width: 110, render: (r) => yen(num(r.totalPrice)) },
        {
            key: 'dep', header: '예약금', width: 250, render: (r) => {
                const o = ops.get(r.id);
                const paid = depositPaid(r);
                const late = !paid && !!o?.depositDue && o.depositDue < today;
                return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span className="tnum">{yen(depositOf(r))}</span>
                            <Badge tone={paid ? 'paid' : 'wait'} small>{paid ? '입금' : late ? '기한 지남' : '미납'}</Badge>
                            <Button size="sm" variant={paid ? 'link' : 'soft'} disabled={busy === r.id} onClick={() => toggleDeposit(r)}>
                                {paid ? '되돌리기' : '입금 확인'}
                            </Button>
                        </div>
                        {!paid && (
                            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: late ? 'var(--mw-error-ink)' : 'var(--mw-muted)' }}>
                                기한
                                <input
                                    type="date"
                                    className="inp"
                                    style={{ height: 30, fontSize: 12, padding: '0 8px', width: 140 }}
                                    value={o?.depositDue || ''}
                                    disabled={!dueReady || busy === r.id}
                                    onChange={(e) => setDue(r, e.target.value)}
                                    aria-label={`${r.customerName || ''} 예약금 입금 기한`}
                                />
                            </label>
                        )}
                    </div>
                );
            },
        },
        {
            key: 'bal', header: '잔금 (현지 현금)', width: 260, render: (r) => {
                const o = ops.get(r.id);
                const bs = balanceState(r, o);
                const who = o?.balanceBy ? `${o.balanceBy}${o.balanceRole ? ` (${ROLE_LABEL[o.balanceRole] || o.balanceRole})` : ''}${o.balanceAt ? ` · ${ymd(o.balanceAt)}` : ''}` : '';
                return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span className="tnum">{yen(balanceOf(r))}</span>
                            <Badge tone={bs === 'paid' ? 'paid' : bs === 'guide' ? 'sent' : 'wait'} small>
                                {bs === 'paid' ? '받음' : bs === 'guide' ? '가이드 기록' : '미수'}
                            </Badge>
                            {bs === 'paid'
                                ? <Button size="sm" variant="link" disabled={busy === r.id} onClick={() => undoBalance(r)}>되돌리기</Button>
                                : <Button size="sm" variant="soft" disabled={busy === r.id} onClick={() => markBalance(r)}>{bs === 'guide' ? '확인' : '받음 표시'}</Button>}
                        </div>
                        {who && <div style={{ fontSize: 12, color: 'var(--mw-muted)' }}>{who}</div>}
                        {receipts[r.id] && (
                            <Button size="sm" variant={bs === 'paid' ? 'link' : 'outline'} icon={<FileSignature size={14} />} onClick={() => setOpenReceipt(r.id)}>
                                서명 영수증{bs !== 'paid' ? ' · 잔금 처리' : ''}
                            </Button>
                        )}
                    </div>
                );
            },
        },
        {
            key: 'open', header: '', width: 48, align: 'center', render: (r) => (
                <a className="btn btn-sm btn-link" href={`/admin/reservations?open=${r.id}`} aria-label={`${r.customerName || ''} 예약 상세 열기`} title="예약 상세">
                    <ExternalLink size={16} strokeWidth={1.5} />
                </a>
            ),
        },
    ];

    return (
        <AdminLayout
            activePage="payments"
            title="수금 체크보드"
            description="팀마다 예약금 입금 · 잔금 현지 수금을 한눈에"
            actions={<Button icon={<RefreshCw />} onClick={load}>새로고침</Button>}
        >
            <div className="route-anim" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {!loading && !ready && (
                    <Notice icon={<AlertTriangle size={18} />}>
                        현장 배정 표가 아직 없어 기한 · 받은 사람은 저장되지 않습니다(입금 · 수금 표시는 됩니다). /api/migrate-db 를 한 번 열어 주세요.
                    </Notice>
                )}
                {!loading && ready && !dueReady && (
                    <Notice icon={<AlertTriangle size={18} />}>
                        예약금 기한 칸이 아직 없습니다. /api/migrate-db 를 한 번 열면 기한을 적을 수 있습니다.
                    </Notice>
                )}
                {error && <Notice error>불러오지 못했습니다: {error}</Notice>}
                {!loading && guideAll.length > 0 && (
                    <Notice
                        icon={<Banknote size={18} />}
                        action={guideOutside > 0 ? <Button size="sm" onClick={() => setRange('all')}>전체 기간 보기</Button> : undefined}
                    >
                        가이드가 현지에서 잔금을 받았다고 기록한 팀이 {guideAll.length}팀 있습니다. 받은 돈을 맞춰 보고 「확인」을 눌러 주세요.
                        {guideOutside > 0 && ` 그중 ${guideOutside}팀은 지금 기간에서 빠져 있습니다.`}
                    </Notice>
                )}

                <div className="kpi-grid">
                    <KpiCard icon={<Wallet size={18} />} label="예약금 미납" tone={kpi.depCount ? 'red' : 'gray'} loading={loading}
                        value={`${kpi.depCount}팀`} sub={kpi.depCount ? `${yen(kpi.depSum)}${kpi.lateCount ? ` · 기한 지남 ${kpi.lateCount}팀` : ''}` : '모두 입금'} />
                    <KpiCard icon={<Banknote size={18} />} label="잔금 미수" tone={kpi.balCount ? 'accent' : 'gray'} loading={loading}
                        value={`${kpi.balCount}팀`} sub={kpi.balCount ? yen(kpi.balSum) : '모두 받음'} />
                    <KpiCard icon={<CalendarClock size={18} />} label="가이드 기록 · 확인 전" loading={loading}
                        value={`${kpi.guideCount}팀`} sub="가이드가 받았다고 적은 잔금" />
                </div>

                <div className="filterbar">
                    <SearchInput placeholder="고객 · 상품 · 예약번호 검색" value={q} onChange={(e) => setQ(e.target.value)} width={280} />
                    <ChipFilter<Range>
                        label="기간"
                        value={range}
                        onChange={setRange}
                        options={[
                            { value: 'month', label: '한 달 안 출발' },
                            { value: 'upcoming', label: '앞으로 · 진행 중' },
                            { value: 'past', label: '지난 여행' },
                            { value: 'all', label: '전체' },
                        ]}
                    />
                    <ChipFilter<Only>
                        label="수금 상태"
                        value={only}
                        onChange={setOnly}
                        options={[
                            { value: 'due', label: '받을 돈 남은 팀만' },
                            { value: 'all', label: '모든 팀' },
                        ]}
                    />
                </div>

{(() => {
                    const rr = openReceipt ? rows.find((x) => x.id === openReceipt) : undefined;
                    return (
                        <BalanceReceiptModal
                            receipt={openReceipt ? receipts[openReceipt] || null : null}
                            teamName={rr?.customerName || ''}
                            balancePaid={rr?.balanceStatus === 'paid'}
                            onClose={() => setOpenReceipt(null)}
                            onProcessed={(rec) => {
                                setReceipts((prev) => ({ ...prev, [rec.reservationId]: rec }));
                                patchRow(rec.reservationId, { balanceStatus: 'paid' });
                            }}
                        />
                    );
                })()}

                {confirmMailModal}
                                <DataTable<Row>
                    columns={columns}
                    rows={filtered}
                    rowKey={(r) => r.id}
                    loading={loading}
                    minWidth={980}
                    caption="예약금 · 잔금 수금 현황"
                    empty={<EmptyState icon={<Wallet size={28} strokeWidth={1.5} />}>{only === 'due' ? '받을 돈이 남은 팀이 없습니다.' : '해당하는 예약이 없습니다.'}</EmptyState>}
                />
            </div>
        </AdminLayout>
    );
}
