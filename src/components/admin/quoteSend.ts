/**
 * 견적 발송 — 맞춤견적 화면과 통합 예약 관리가 같이 쓴다.
 * 내용을 먼저 저장하고 메일을 보낸다. 「발송됨」은 서버가 메일이 나간 뒤에만 기록한다(functions/lib/quoteTracking.ts).
 */
import { api } from '../../lib/api';
import { sendNotificationEmail } from '../../lib/email';
import { sendErrorReason } from './quoteFollowUp';

export interface QuoteMail {
    id: string;
    name: string;
    email: string;
    destination: string;
    userId?: string;
    estimateUrl: string;
    note: string;
    totalAmount: number;
}

export interface QuoteSendForm {
    url: string;
    note: string;
    totalAmount: number;
    deposit: number;
    startDate: string;
    endDate: string;
    itineraryTemplateId?: string;
}

/** unknown = 서버 응답을 받지 못해 나갔는지 알 수 없음 */
export interface QuoteSendResult {
    outcome: 'sent' | 'failed' | 'unknown' | 'byHand';
    /** 서버에 저장된 견적 상태 */
    status?: string;
    error?: string;
    message: string;
}

export const HAND_OVER_CONFIRM = '메일은 보내지 않고 「발송됨 · 직접 전달」로 표시합니다.\n견적 링크를 LINE · Gmail 등으로 이미 보내셨나요?';

/** 저장된 내용 그대로 견적 메일을 보낸다 (목록의 「다시 보내기」도 이것) */
export const sendQuoteMail = async (q: QuoteMail): Promise<QuoteSendResult> => {
    if (!q.email) {
        return { outcome: 'failed', message: '고객 메일 주소가 없어 보내지 못했습니다. 견적 링크를 직접 보낸 뒤 「직접 전달 완료」를 눌러 주세요.' };
    }
    const mail = await sendNotificationEmail(q.email, 'ESTIMATE_COMPLETED', {
        customerName: q.name,
        destination: q.destination,
        estimateUrl: q.estimateUrl,
        adminNote: q.note,
        quoteId: q.id,
        totalAmount: q.totalAmount as unknown as string,
        userId: q.userId,
    });
    const data = mail.data as { emailError?: string; quoteStatus?: string } | undefined;
    if (mail.success) {
        return {
            outcome: 'sent',
            status: data?.quoteStatus,
            message: data?.quoteStatus
                ? `${q.name} 님에게 견적 메일을 보냈습니다.`
                : `${q.name} 님에게 견적 메일은 나갔지만 상태를 저장하지 못했습니다. 다시 보내지 말고 상태만 「발송됨」으로 바꿔 주세요.`,
        };
    }
    if (!data) {
        return { outcome: 'unknown', message: '메일이 나갔는지 확인하지 못했습니다. 새로고침해서 견적 상태를 먼저 확인해 주세요.' };
    }
    return {
        outcome: 'failed',
        status: data.quoteStatus,
        error: data.emailError,
        message: `메일이 나가지 않았습니다. ${sendErrorReason(data.emailError)}\n견적 내용은 저장했습니다. 「다시 보내기」를 누르거나 견적 링크를 직접 보내 주세요.`,
    };
};

/** 견적 내용을 저장하고 보낸다. byHand 면 메일 없이 「직접 전달」로 기록한다. 저장에 실패하면 예외. */
export const saveAndSendQuote = async (
    q: Pick<QuoteMail, 'id' | 'name' | 'email' | 'destination' | 'userId'>,
    form: QuoteSendForm,
    byHand = false,
): Promise<QuoteSendResult> => {
    await api.quotes.update(q.id, {
        ...(byHand ? { status: 'answered' } : {}),
        admin_note: form.note,
        estimate_url: form.url,
        confirmed_price: form.totalAmount || null,
        deposit: form.deposit || null,
        confirmed_start_date: form.startDate || null,
        confirmed_end_date: form.endDate || null,
        itinerary_template_id: form.itineraryTemplateId || null,
    });
    if (byHand) return { outcome: 'byHand', status: 'answered', message: `${q.name} 님 견적을 「발송됨 · 직접 전달」로 표시했습니다.` };
    return sendQuoteMail({ ...q, estimateUrl: form.url, note: form.note, totalAmount: form.totalAmount });
};
