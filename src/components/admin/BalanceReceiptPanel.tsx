import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, FileSignature } from 'lucide-react';
import { api } from '../../lib/api';
import { Badge, Button, Modal } from './ui';
import { fmtAdminDateTime } from './ui/date';

/**
 * 고객이 서명한 잔금 영수증 (2026-12-12) — functions/lib/balanceReceipts.ts
 * 가이드 화면 「お金 → 残金」에서 고객이 서명 · 제출하면 여기(예약 상세 · 수금 체크보드)로 들어온다.
 * 「잔금 처리」 = POST /api/balance-receipts/:id/process → 예약의 잔금 상태가 「입금」으로 바뀜.
 */

export interface BalanceReceipt {
    id: string;
    reservationId: string;
    amount: number;
    signerName: string;
    collectedBy: string;
    guideName: string;
    status: 'submitted' | 'processed' | 'replaced';
    signedAt: string;
    processedAt: string;
}

export interface ReceiptsResponse { ready?: boolean; receipts?: Record<string, BalanceReceipt> }

const yen = (n: number) => `¥${Math.round(n || 0).toLocaleString('ja-JP')}`;
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** 영수증 내용 + 서명 + 「잔금 처리」 버튼 */
export const BalanceReceiptView: React.FC<{
    receipt: BalanceReceipt;
    balancePaid: boolean;
    onProcessed: (r: BalanceReceipt) => void;
}> = ({ receipt, balancePaid, onProcessed }) => {
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const done = receipt.status === 'processed' || balancePaid;

    const process = async () => {
        if (!window.confirm(`잔금 ${yen(receipt.amount)}을 받은 것으로 처리할까요? 예약의 잔금 상태가 「입금」으로 바뀝니다.`)) return;
        setBusy(true);
        setErr('');
        try {
            const res = await api.balanceReceipts.process(receipt.id);
            onProcessed({ ...receipt, ...(res?.receipt || {}), status: 'processed' });
        } catch (e) {
            setErr(errText(e));
        } finally {
            setBusy(false);
        }
    };

    const row = (label: string, value: React.ReactNode) => (
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 13, padding: '6px 0', borderBottom: '1px solid var(--mw-line)' }}>
            <span style={{ color: 'var(--mw-muted)' }}>{label}</span>
            <span style={{ fontWeight: 700, textAlign: 'right' }}>{value}</span>
        </div>
    );

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 14 }}>
                    <FileSignature size={16} strokeWidth={1.5} />고객 서명 영수증
                </span>
                <Badge tone={done ? 'paid' : 'sent'} small>{done ? '잔금 처리됨' : '처리 전'}</Badge>
            </div>
            <div>
                {row('금액', <span className="tnum">{yen(receipt.amount)}</span>)}
                {row('서명한 고객', receipt.signerName || '-')}
                {row('받은 사람', receipt.collectedBy || '-')}
                {receipt.guideName && row('담당 가이드', receipt.guideName)}
                {row('서명 시각', fmtAdminDateTime(receipt.signedAt))}
                {receipt.processedAt && row('처리 시각', fmtAdminDateTime(receipt.processedAt))}
            </div>
            <div style={{ border: '1px solid var(--mw-line)', borderRadius: 8, background: 'var(--mw-surface)', padding: 8 }}>
                <img
                    src={api.balanceReceipts.imageUrl(receipt.id)}
                    alt={`${receipt.signerName || '고객'} 서명`}
                    style={{ display: 'block', width: '100%', maxHeight: 180, objectFit: 'contain' }}
                />
            </div>
            {err && <div style={{ fontSize: 12.5, color: 'var(--mw-error-ink)' }}>처리하지 못했습니다: {err}</div>}
            {!done && (
                <Button variant="primary" block icon={<CheckCircle2 size={16} />} disabled={busy} onClick={process}>
                    {busy ? '처리 중…' : '잔금 처리'}
                </Button>
            )}
        </div>
    );
};

/** 예약 상세용 — 그 예약의 최신 영수증이 있을 때만 보임 */
export const BalanceReceiptPanel: React.FC<{
    reservationId: string;
    balancePaid: boolean;
    onProcessed: () => void;
}> = ({ reservationId, balancePaid, onProcessed }) => {
    const [receipt, setReceipt] = useState<BalanceReceipt | null>(null);

    const load = useCallback(async () => {
        try {
            const res = (await api.balanceReceipts.list()) as ReceiptsResponse;
            setReceipt(res?.receipts?.[reservationId] || null);
        } catch { setReceipt(null); }
    }, [reservationId]);
    useEffect(() => { load(); }, [load]);

    if (!receipt) return null;
    return (
        <div className="card" style={{ marginTop: 12, padding: 14 }}>
            <BalanceReceiptView
                receipt={receipt}
                balancePaid={balancePaid}
                onProcessed={(r) => { setReceipt(r); onProcessed(); }}
            />
        </div>
    );
};

/** 수금 체크보드용 — 모달 */
export const BalanceReceiptModal: React.FC<{
    receipt: BalanceReceipt | null;
    teamName: string;
    balancePaid: boolean;
    onClose: () => void;
    onProcessed: (r: BalanceReceipt) => void;
}> = ({ receipt, teamName, balancePaid, onClose, onProcessed }) => (
    <Modal open={!!receipt} onClose={onClose} title={`${teamName || '팀'} · 잔금 영수증`} size="sm">
        {receipt && <BalanceReceiptView receipt={receipt} balancePaid={balancePaid} onProcessed={onProcessed} />}
    </Modal>
);
