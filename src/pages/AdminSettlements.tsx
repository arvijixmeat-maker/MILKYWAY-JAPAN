import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Calculator, ExternalLink } from 'lucide-react';
import { AdminLayout } from '../components/admin/AdminLayout';
import { Badge, Button, ChipFilter, DataTable, EmptyState, Modal, Notice, type Column } from '../components/admin/ui';
import { SettlementPanel, settleStatusMeta, tug } from '../components/admin/SettlementPanel';
import { fmtAdminDateTime } from '../components/admin/ui/date';
import { api } from '../lib/api';
import { useSettleLang, type SettleLang } from '../components/admin/settleLang';

/**
 * 가이드 경비 정산 목록 (2026-12-12 오너 요청) — `/admin/settlements`.
 * 가이드가 링크 「精算」 탭에서 제출한 정산서를 모아 보고, 누르면 예정 · 실제 · 차액 표와 「승인」.
 * 정산서는 예약 상세 「가이드 경비 정산서」에서 만들고(선지급 · 예정), 가이드가 실제를 적는다.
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
    photos: number;
    updatedAt: string;
    submittedAt: string;
    approvedAt: string;
}
type Filter = 'submitted' | 'editing' | 'approved' | 'all';
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

const AdminSettlements: React.FC = () => {
    const { L, lang, setLang } = useSettleLang();
    const [items, setItems] = useState<Item[]>([]);
    const [resv, setResv] = useState<Record<string, any>>({});
    const [ready, setReady] = useState(true);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [filter, setFilter] = useState<Filter>('submitted');
    const [open, setOpen] = useState<Item | null>(null);

    const load = useCallback(async () => {
        setLoading(true); setError('');
        try {
            const [list, reservations] = await Promise.all([api.settlements.list(), api.reservations.list().catch(() => [])]);
            setReady(list?.ready !== false);
            setItems(Array.isArray(list?.items) ? list.items : []);
            const map: Record<string, any> = {};
            (Array.isArray(reservations) ? reservations : []).forEach((r: any) => { if (r?.id) map[r.id] = r; });
            setResv(map);
        } catch (e) { setError(errText(e)); } finally { setLoading(false); }
    }, []);
    useEffect(() => { void load(); }, [load]);

    const counts = useMemo(() => ({
        submitted: items.filter((i) => i.status === 'submitted').length,
        editing: items.filter((i) => i.status === 'editing').length,
        approved: items.filter((i) => i.status === 'approved').length,
    }), [items]);
    const rows = useMemo(() => items
        .filter((i) => filter === 'all' || i.status === filter)
        .sort((a, b) => String(b.submittedAt || b.updatedAt).localeCompare(String(a.submittedAt || a.updatedAt))), [items, filter]);

    const columns: Column<Item>[] = [
        { key: 'status', header: L('상태'), render: (i) => <Badge tone={settleStatusMeta[i.status].tone} small>{L(settleStatusMeta[i.status].label)}</Badge> },
        {
            key: 'tour', header: L('예약'), wrap: true, render: (i) => {
                const r = resv[i.reservationId];
                return (
                    <div style={{ display: 'grid', gap: 2 }}>
                        <b style={{ fontSize: 13 }}>{r ? `${r.reservationNumber || `#${String(r.id).slice(0, 8).toUpperCase()}`} · ${r.customerName || ''}` : i.reservationId.slice(0, 8)}</b>
                        <span style={{ fontSize: 12, color: 'var(--mw-muted)' }}>{r?.productName || i.title}{r?.startDate ? ` · ${r.startDate} ${L('출발')}` : ''}</span>
                    </div>
                );
            },
        },
        { key: 'guide', header: L('가이드'), render: (i) => i.guideName || '—' },
        { key: 'advance', header: L('선지급'), align: 'right', numeric: true, render: (i) => tug(i.advance) },
        { key: 'plan', header: L('예정'), align: 'right', numeric: true, render: (i) => tug(i.plan) },
        { key: 'actual', header: L('실제'), align: 'right', numeric: true, render: (i) => tug(i.actual) },
        {
            key: 'left', header: L('남은 돈 / 초과'), align: 'right', numeric: true,
            render: (i) => (i.left < 0
                ? <span style={{ color: 'var(--mw-error)', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}><AlertTriangle size={13} strokeWidth={1.8} />{L('초과')} {tug(-i.left)}</span>
                : tug(i.left)),
        },
        { key: 'photos', header: L('영수증'), align: 'right', render: (i) => `${i.photos}` },
        { key: 'at', header: L('제출'), render: (i) => (i.submittedAt ? fmtAdminDateTime(i.submittedAt) : '—') },
    ];

    return (
        <AdminLayout activePage="settlements" title={L('가이드 정산')} description={L('가이드가 링크에서 제출한 투어 경비 정산서 — 예정 · 실제 · 차액을 보고 승인합니다.')}>
            <div className="stack" style={{ gap: 14 }}>
                {!ready && <Notice icon={<AlertTriangle size={16} />}>{L('정산서 표가 아직 없습니다. 관리자 로그인 상태에서 /api/migrate-db 를 한 번 열어 주세요.')}</Notice>}
                {error && <Notice error>{error}</Notice>}
                <ChipFilter<SettleLang> label="언어 · Хэл" value={lang} onChange={setLang} options={[{ value: 'mn', label: 'Монгол' }, { value: 'ko', label: '한국어' }]} />
                <ChipFilter<Filter>
                    label={L('상태')}
                    value={filter}
                    onChange={setFilter}
                    options={[
                        { value: 'submitted', label: L('제출됨 · 승인 대기'), count: counts.submitted },
                        { value: 'editing', label: L('작성 중'), count: counts.editing },
                        { value: 'approved', label: L('승인됨'), count: counts.approved },
                        { value: 'all', label: L('전체'), count: items.length },
                    ]}
                />
                <DataTable<Item>
                    columns={columns}
                    rows={rows}
                    rowKey={(i) => i.reservationId}
                    onRowClick={setOpen}
                    loading={loading}
                    minWidth={980}
                    empty={<EmptyState icon={<Calculator size={22} strokeWidth={1.5} />}>
                        {filter === 'submitted' ? L('승인을 기다리는 정산서가 없습니다.') : L('정산서가 없습니다. 예약 상세 「가이드 경비 정산서」에서 만들 수 있어요.')}
                    </EmptyState>}
                />
            </div>
            <Modal
                open={!!open}
                onClose={() => { setOpen(null); void load(); }}
                title={L('가이드 경비 정산서')}
                description={open ? (resv[open.reservationId]?.productName || open.title) : undefined}
                size="lg"
                footer={open ? <Button href={`/admin/reservations?open=${open.reservationId}`} icon={<ExternalLink size={14} strokeWidth={1.5} />}>{L('예약 상세 열기')}</Button> : undefined}
            >
                {open && <SettlementPanel reservationId={open.reservationId} />}
            </Modal>
        </AdminLayout>
    );
};

export default AdminSettlements;
