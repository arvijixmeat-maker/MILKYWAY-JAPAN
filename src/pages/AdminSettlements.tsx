import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Calculator, ChevronRight } from 'lucide-react';
import { AdminLayout } from '../components/admin/AdminLayout';
import { Badge, EmptyState, Notice } from '../components/admin/ui';
import { settleStatusMeta } from '../components/admin/SettlementPanel';
import { fmtAdminDate } from '../components/admin/ui/date';
import { api } from '../lib/api';
import { useSettleLang } from '../components/admin/settleLang';
import {
    LangSwitch, MarginChip, marginTone, panel, pctOf, profitOf, tugOf, useMontserrat, yenOf, eyebrow,
} from '../components/admin/settleShared';

/**
 * 가이드 정산 목록 (2026-12-12, 오너 요청으로 다시 짬) — `/admin/settlements/profit`(지출 관리 상단 「수익 보기」).
 * 투어마다 판매가(예약 합계 ¥) · 원가(정산서 — 실제가 있으면 실제, 없으면 예정) · 수익 · 마진율을 한 줄로 비교.
 * 위 숫자는 지금 걸린 필터 안의 합계. 줄을 누르면 투어별 정산 상세(`/admin/settlements/:rid/profit`, 탭).
 * 환율 = 정산서 자체 값 → 없으면 단가표 기본값(`private_settle_rates.yenRate`). 수익은 관리자만.
 */

interface Item {
    reservationId: string;
    status: 'editing' | 'submitted' | 'approved';
    title: string;
    advance: number;
    guideName: string;
    plan: number;
    actual: number;
    diff: number;
    left: number;
    cost?: number;
    rowCount?: number;
    filled?: number;
    yenRate?: number;
    photos: number;
    updatedAt: string;
    submittedAt: string;
    approvedAt: string;
}
type Filter = 'submitted' | 'editing' | 'approved' | 'all';
type Sort = 'recent' | 'start' | 'lowest';
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

const AdminSettlements: React.FC = () => {
    useMontserrat();
    const { L, lang, setLang } = useSettleLang();
    const [items, setItems] = useState<Item[]>([]);
    const [resv, setResv] = useState<Record<string, any>>({});
    const [baseRate, setBaseRate] = useState(0);
    const [ready, setReady] = useState(true);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [filter, setFilter] = useState<Filter>('all');
    const [onlyWeak, setOnlyWeak] = useState(false);
    const [sort, setSort] = useState<Sort>('recent');

    const load = useCallback(async () => {
        setLoading(true); setError('');
        try {
            const [list, reservations, rates] = await Promise.all([
                api.settlements.list(), api.reservations.list().catch(() => []), api.settlements.rates().catch(() => null),
            ]);
            setReady(list?.ready !== false);
            setItems(Array.isArray(list?.items) ? list.items : []);
            const map: Record<string, any> = {};
            (Array.isArray(reservations) ? reservations : []).forEach((r: any) => { if (r?.id) map[r.id] = r; });
            setResv(map);
            setBaseRate(Number(rates?.rates?.yenRate) || 0);
        } catch (e) { setError(errText(e)); } finally { setLoading(false); }
    }, []);
    useEffect(() => { void load(); }, [load]);

    const enriched = useMemo(() => items.map((i) => {
        const r = resv[i.reservationId];
        const sales = Number(r?.totalPrice) || 0;
        const p = profitOf(sales, i.cost ?? (i.actual || i.plan), i.yenRate || baseRate);
        return { i, r, p, tone: marginTone(p) };
    }), [items, resv, baseRate]);

    const counts = useMemo(() => ({
        submitted: items.filter((i) => i.status === 'submitted').length,
        editing: items.filter((i) => i.status === 'editing').length,
        approved: items.filter((i) => i.status === 'approved').length,
    }), [items]);

    const rows = useMemo(() => {
        const list = enriched
            .filter((x) => filter === 'all' || x.i.status === filter)
            .filter((x) => !onlyWeak || x.tone === 'loss' || x.tone === 'low');
        const key = (x: typeof list[number]) => String(x.i.submittedAt || x.i.updatedAt);
        if (sort === 'start') return list.sort((a, b) => String(a.r?.startDate || '9').localeCompare(String(b.r?.startDate || '9')));
        if (sort === 'lowest') return list.sort((a, b) => (a.p.margin ?? 9) - (b.p.margin ?? 9));
        return list.sort((a, b) => key(b).localeCompare(key(a)));
    }, [enriched, filter, onlyWeak, sort]);

    const kpi = useMemo(() => {
        const known = rows.filter((x) => x.p.profit !== null);
        const sales = known.reduce((a, x) => a + x.p.sales, 0);
        const cost = known.reduce((a, x) => a + (x.p.costYen || 0), 0);
        return { sales, cost, profit: sales - cost, margin: sales ? (sales - cost) / sales : null, missing: rows.length - known.length };
    }, [rows]);
    const weakCount = enriched.filter((x) => x.tone === 'loss' || x.tone === 'low').length;

    const Chip: React.FC<{ on: boolean; onClick: () => void; children: React.ReactNode }> = ({ on, onClick, children }) => (
        <button type="button" className={`st-chip${on ? ' on' : ''}`} aria-pressed={on} onClick={onClick}>{children}</button>
    );

    return (
        <AdminLayout activePage="settlements" title={L('가이드 정산')} actions={<LangSwitch lang={lang} setLang={setLang} />}>
            <div className="stack" style={{ gap: 16 }}>
                {!ready && <Notice icon={<AlertTriangle size={16} />}>{L('정산서 표가 아직 없습니다. 관리자 로그인 상태에서 /api/migrate-db 를 한 번 열어 주세요.')}</Notice>}
                {error && <Notice error>{error}</Notice>}

                <div style={{ ...panel, padding: 18, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 16 }}>
                    {[
                        [L('판매가 합계'), yenOf(kpi.sales)],
                        [L('원가 합계'), yenOf(kpi.cost)],
                        [L('수익 합계'), yenOf(kpi.profit)],
                        [L('평균 마진율'), pctOf(kpi.margin)],
                    ].map(([label, value], n) => (
                        <div key={n} style={{ display: 'grid', gap: 4 }}>
                            <span style={eyebrow}>{label}</span>
                            <span className="st-num" style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.15, color: n === 2 && kpi.profit < 0 ? 'var(--mw-error-text)' : undefined }}>{loading ? '—' : value}</span>
                        </div>
                    ))}
                    {kpi.missing > 0 && !loading && (
                        <span style={{ gridColumn: '1 / -1', fontSize: 12, color: 'var(--mw-muted)' }}>
                            {L('환율이나 판매가가 없어 합계에서 뺀 투어')} {kpi.missing} — {L('정산 단가표에 환율을 적으면 계산돼요.')}
                        </span>
                    )}
                </div>

                <div style={{ display: 'grid', gap: 10 }}>
                    <div className="st-chips">
                        <Chip on={filter === 'all'} onClick={() => setFilter('all')}>{L('전체')} {items.length}</Chip>
                        <Chip on={filter === 'submitted'} onClick={() => setFilter('submitted')}>{L('제출됨 · 승인 대기')} {counts.submitted}</Chip>
                        <Chip on={filter === 'editing'} onClick={() => setFilter('editing')}>{L('작성 중')} {counts.editing}</Chip>
                        <Chip on={filter === 'approved'} onClick={() => setFilter('approved')}>{L('승인됨')} {counts.approved}</Chip>
                        <Chip on={onlyWeak} onClick={() => setOnlyWeak(!onlyWeak)}>{L('손실 · 낮은 마진')} {weakCount}</Chip>
                    </div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12, color: 'var(--mw-muted)', flexWrap: 'wrap' }}>
                        <span>{L('정렬')}</span>
                        <div className="st-chips">
                            <Chip on={sort === 'recent'} onClick={() => setSort('recent')}>{L('최근 제출')}</Chip>
                            <Chip on={sort === 'start'} onClick={() => setSort('start')}>{L('출발일')}</Chip>
                            <Chip on={sort === 'lowest'} onClick={() => setSort('lowest')}>{L('마진 낮은 순')}</Chip>
                        </div>
                    </div>
                </div>

                <div style={{ ...panel, overflow: 'hidden' }}>
                    {loading && <div style={{ padding: 18, fontSize: 13, color: 'var(--mw-muted)' }}>{L('불러오는 중…')}</div>}
                    {!loading && rows.length === 0 && (
                        <EmptyState icon={<Calculator size={22} strokeWidth={1.5} />}>
                            {L('정산서가 없습니다. 예약 상세 「가이드 경비 정산서」에서 만들 수 있어요.')}
                        </EmptyState>
                    )}
                    {!loading && rows.map(({ i, r, p }, n) => {
                        const meta = settleStatusMeta[i.status];
                        const progress = i.rowCount ? `${i.filled || 0}/${i.rowCount}` : '';
                        return (
                            <a key={i.reservationId} href={`/admin/settlements/${i.reservationId}/profit`} className="st-row"
                                style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '14px 16px', borderTop: n ? '1px solid var(--mw-line)' : 'none', textDecoration: 'none', color: 'var(--mw-ink)' }}>
                                <div style={{ flex: 1, minWidth: 0, display: 'grid', gap: 4 }}>
                                    <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                                        <Badge tone={meta.tone} small>{L(meta.label)}</Badge>
                                        <span className="st-num" style={{ fontSize: 12, fontWeight: 700, color: 'var(--mw-muted)' }}>
                                            {r?.reservationNumber || `#${i.reservationId.slice(0, 8).toUpperCase()}`}
                                        </span>
                                        {i.left < 0 && <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--mw-error-text)' }}>{L('가이드 초과')} {tugOf(-i.left)}</span>}
                                    </div>
                                    <span style={{ fontSize: 15, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r?.productName || i.title}</span>
                                    <span style={{ fontSize: 12, color: 'var(--mw-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                        {[r?.startDate ? fmtAdminDate(r.startDate) : '', r?.customerName, i.guideName ? `${L('가이드')} ${i.guideName}` : '', progress ? `${L('확인')} ${progress}` : '', i.photos ? `${L('영수증')} ${i.photos}` : '']
                                            .filter(Boolean).join(' · ')}
                                    </span>
                                </div>
                                <div style={{ display: 'grid', gap: 4, justifyItems: 'end', flex: 'none' }}>
                                    <span className="st-num" style={{ fontSize: 17, fontWeight: 700, color: p.profit !== null && p.profit < 0 ? 'var(--mw-error-text)' : undefined }}>
                                        {p.profit === null ? tugOf(p.costTug) : yenOf(p.profit)}
                                    </span>
                                    <MarginChip p={p} L={L} />
                                </div>
                                <ChevronRight size={16} strokeWidth={1.5} style={{ color: 'var(--mw-gray-500)', flex: 'none' }} />
                            </a>
                        );
                    })}
                </div>
            </div>
        </AdminLayout>
    );
};

export default AdminSettlements;
