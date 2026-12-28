import React, { useCallback, useRef, useState } from 'react';
import { Button, Modal } from './ui';
import { api } from '../../lib/api';
import type { HistoryEntry } from '../../lib/customerMail';

export type ConfirmMailAnswer = 'send' | 'skip' | 'cancel';
type Ask = { customerName?: string; email: string };

/**
 * 직접 확정할 때 「고객에게 확정 메일을 보낼까요?」 — 답하기 전에는 아무것도 저장 · 발송하지 않는다.
 * send = 확정하고 메일 발송 · skip = 메일 없이 확정 · cancel = 되돌리기(창 닫기)
 */
export function useConfirmMailAsk() {
    const [ask, setAsk] = useState<Ask | null>(null);
    const answerRef = useRef<((a: ConfirmMailAnswer) => void) | null>(null);

    const askConfirmMail = useCallback((next: Ask) => new Promise<ConfirmMailAnswer>((resolve) => {
        answerRef.current?.('cancel');
        answerRef.current = resolve;
        setAsk(next);
    }), []);
    const answer = (a: ConfirmMailAnswer) => {
        const done = answerRef.current;
        answerRef.current = null;
        setAsk(null);
        done?.(a);
    };

    const confirmMailModal: React.ReactNode = (
        <Modal
            open={!!ask} onClose={() => answer('cancel')} size="sm" lockBackdrop
            title="고객에게 확정 메일을 보낼까요?"
            description={ask ? `${ask.customerName || '고객'} 님 · ${ask.email}` : undefined}
            footer={<>
                <Button onClick={() => answer('skip')}>메일 없이 확정</Button>
                <Button variant="primary" onClick={() => answer('send')}>메일 보내고 확정</Button>
            </>}
        >
            <p className="cell-muted" style={{ margin: 0, fontSize: 14, lineHeight: 1.6 }}>
                예약번호, 일정, 금액과 앞으로의 진행 순서가 일본어로 나가요. 창을 닫으면 확정하지 않고 그대로 둬요.
            </p>
        </Modal>
    );
    return { askConfirmMail, confirmMailModal };
}

const SKIP_KO: Record<string, string> = {
    already: '확정 메일은 이미 나간 적이 있어 다시 보내지 않았어요.',
    pending: 'PayPal 결제의 자동 메일이 나가는 중이라 따로 보내지 않았어요.',
    filled: '고객이 이미 계약서를 작성해서 보내지 않았어요.',
    not_sent: '계약서를 먼저 고객에게 발송해 주세요.',
    no_email: '고객 이메일 주소가 없어 보내지 못했어요.',
    not_confirmed: '예약이 확정되지 않아 확정 메일을 보내지 않았어요.',
    not_pending: '이미 진행된 예약이라 접수 메일을 보내지 않았어요.',
    failed: '메일이 나가지 않았어요. 예약 상세의 처리 이력에서 다시 보낼 수 있어요.',
};

/** 메일 발송 요청 → 화면에 보여 줄 한 줄과 새 처리 이력 */
export async function requestCustomerMail(
    reservationId: string, kind: 'confirm' | 'contract_reminder' | 'request',
): Promise<{ emailed: boolean; message: string; history?: HistoryEntry[] }> {
    try {
        const res = await api.reservations.customerMail(reservationId, kind) as { emailed?: boolean; skipped?: string; history?: HistoryEntry[] };
        return {
            emailed: !!res?.emailed,
            message: res?.emailed ? '고객에게 메일을 보냈어요.' : (SKIP_KO[res?.skipped || ''] || SKIP_KO.failed),
            history: res?.history,
        };
    } catch (e) {
        console.error('customer mail request failed', e);
        return { emailed: false, message: '메일을 보냈는지 확인하지 못했어요. 예약을 다시 열어 처리 이력을 확인해 주세요.' };
    }
}
