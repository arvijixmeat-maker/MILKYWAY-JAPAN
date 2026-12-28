/**
 * 예약 뒤에 고객에게 나가는 메일의 기록 규칙 — 서버 · 관리자 화면 · 고객 화면이 같이 쓴다.
 * 기록은 모두 reservations.history 에 남는다(새 표 · 새 칸 없음).
 */

export type CustomerMailKind = 'request' | 'confirm' | 'itinerary' | 'contract' | 'contract_reminder' | 'guide';

export const MAIL_LABEL_KO: Record<CustomerMailKind, string> = {
    request: '예약 접수 메일',
    confirm: '확정 안내 메일',
    itinerary: '확정 일정표 메일',
    contract: '여행 계약서 메일',
    contract_reminder: '계약서 작성 요청 메일',
    guide: '가이드 · 숙소 안내 메일',
};

export interface HistoryEntry {
    type?: string;
    timestamp?: string;
    /** 결제 웹훅 · 후기 메일이 쓰는 시각 칸 */
    date?: string;
    description?: string;
    detail?: string;
    mail?: string;
    reason?: string;
    eventId?: string;
    depositPaid?: boolean;
}

export const historyAt = (e: HistoryEntry | null | undefined): string => String(e?.timestamp || e?.date || '');

const asList = (history: unknown): HistoryEntry[] => (Array.isArray(history) ? history.filter((e) => e && typeof e === 'object') : []);

/** 확정(또는 입금 확인) 메일이 실제로 나간 적이 있는지 — PayPal 자동 메일과 직접 보낸 메일 모두 */
export const confirmMailSent = (history: unknown): boolean =>
    asList(history).some((e) => e.type === 'payment_confirmation_email_sent' || e.type === 'confirmation_email_sent');

/** 이미 보낸 확정 메일에 「예약금 입금 확인」이 들어 있었는지 — 있으면 PayPal 웹훅이 같은 내용을 또 보내지 않는다 */
export const depositMailSent = (history: unknown): boolean =>
    asList(history).some((e) => e.type === 'payment_confirmation_email_sent' || (e.type === 'confirmation_email_sent' && e.depositPaid === true));

/** 방금 들어온 PayPal 결제의 자동 메일이 아직 처리 중인지(결과 기록 전 2분) */
export const autoMailPending = (history: unknown, nowMs: number): boolean => {
    const list = asList(history);
    return list.some((e) => {
        if (e.type !== 'payment_confirmed') return false;
        const at = Date.parse(historyAt(e));
        if (!Number.isFinite(at) || nowMs - at > 2 * 60 * 1000) return false;
        return !list.some((x) => (x.type === 'payment_confirmation_email_sent' || x.type === 'payment_confirmation_email_failed') && x.eventId === e.eventId);
    });
};

/** 이 기록이 메일 실패라면 어떤 메일인지 */
export const failedMailKind = (e: HistoryEntry | null | undefined): CustomerMailKind | null => {
    if (e?.type === 'payment_confirmation_email_failed') return 'confirm';
    if (e?.type === 'customer_mail_failed' && e.mail && e.mail in MAIL_LABEL_KO) return e.mail as CustomerMailKind;
    return null;
};

const isSuccessOf = (e: HistoryEntry, kind: CustomerMailKind): boolean => {
    const text = String(e.description || '');
    if (kind === 'confirm') return e.type === 'payment_confirmation_email_sent' || e.type === 'confirmation_email_sent';
    if (kind === 'itinerary') return e.type === 'email' && text.includes('日程');
    if (kind === 'contract') return e.type === 'email' && text.includes('契約');
    if (kind === 'contract_reminder') return e.type === 'contract_reminder' || e.type === 'contract_submitted';
    if (kind === 'guide') return e.type === 'modification' && text.includes('ご案内を送信しました');
    return e.type === 'request_email_sent';
};

/** 다시 보내야 하는 실패인지 — 같은 메일의 마지막 실패이고, 그 뒤에 나간 적이 없을 때만 */
export const needsResend = (history: unknown, entry: HistoryEntry): boolean => {
    const kind = failedMailKind(entry);
    if (!kind) return false;
    const at = historyAt(entry);
    return !asList(history).some((e) => {
        const later = historyAt(e) > at;
        return later && (isSuccessOf(e, kind) || failedMailKind(e) === kind);
    });
};

/** 메일 서비스가 돌려준 오류 → 관리자가 읽을 한국어 한 줄 */
export const mailErrorKo = (raw: unknown): string => {
    const t = String(raw || '');
    if (/API key|RESEND_API_KEY|restricted_api_key/i.test(t)) return '메일 서비스 키 문제';
    if (/not verified|domain/i.test(t)) return '메일 도메인 인증 문제';
    if (/quota|rate.?limit|too many/i.test(t)) return '메일 발송 한도 초과';
    if (/`to`|invalid.*(email|recipient|address)|email is missing/i.test(t)) return '고객 이메일 주소 문제';
    return '메일 서비스 오류';
};

/** 문장(description) 없이 종류만 저장된 기록의 문구. 관리자 = 한국어 */
export const adminHistoryText = (e: HistoryEntry): { title: string; detail: string } => {
    const kind = failedMailKind(e);
    if (kind) return { title: `${MAIL_LABEL_KO[kind]}이 고객에게 나가지 않았어요`, detail: mailErrorKo(e.reason) };
    switch (e.type) {
        case 'payment_confirmed': return { title: 'PayPal 예약금 입금 확인', detail: '' };
        case 'payment_confirmation_email_sent': return { title: '입금 확인 메일 발송', detail: '' };
        case 'confirmation_email_sent': return { title: '확정 안내 메일 발송', detail: '' };
        case 'request_email_sent': return { title: '예약 접수 메일 발송', detail: '' };
        case 'contract_reminder': return { title: '계약서 작성 요청 메일 발송', detail: '' };
        case 'contract_submitted': return { title: '고객이 계약서를 작성했어요', detail: '' };
        case 'reminder_sent': return { title: '예약금 안내 메일 발송', detail: '' };
        case 'review_request_processing': return { title: '후기 요청 메일 발송 중', detail: '' };
        case 'review_request_sent': return { title: '후기 요청 메일 발송', detail: '' };
        case 'review_submitted': return { title: '고객이 후기를 남겼어요', detail: '' };
        default: return { title: String(e.description || '기록'), detail: String(e.detail || '') };
    }
};

/** 고객 타임라인용 일본어 문구 — 문장 없이 저장된 기록이 빈 줄로 보이지 않게 */
const CUSTOMER_TEXT_JA: Record<string, string> = {
    payment_confirmed: '予約金のご入金を確認しました。',
    payment_confirmation_email_sent: 'ご入金確認のメールをお送りしました。',
    reminder_sent: '予約金のご案内メールをお送りしました。',
    review_request_sent: 'レビューのご案内メールをお送りしました。',
    review_submitted: 'レビューをご投稿いただきました。',
};
export const customerHistoryText = (e: HistoryEntry): string => String(e.description || CUSTOMER_TEXT_JA[String(e.type || '')] || '');

/** 고객이 계약서를 작성(제출)했는지 */
export const contractFilled = (contractData: unknown): boolean => {
    const cd = contractData as { customerSubmittedAt?: string; agreement?: { agreed?: boolean }; travelers?: { name?: string }[] } | null | undefined;
    return !!cd && (!!cd.customerSubmittedAt || !!cd.agreement?.agreed || !!cd.travelers?.[0]?.name);
};

const BOOKED = new Set(['confirmed', 'paid']);
type Snapshot = { status?: string | null; depositStatus?: string | null };

/** 이번 저장이 「직접 확정」인지 — 예약 확정(또는 결제 완료)으로 바꾸거나 예약금 입금 확인을 누른 때 */
export const isManualConfirm = (before: Snapshot, after: Snapshot): boolean => {
    if (after.status === 'cancelled' || after.status === 'completed') return false;
    const nowBooked = BOOKED.has(String(after.status)) && !BOOKED.has(String(before.status)) && before.status !== 'completed';
    return nowBooked || (after.depositStatus === 'paid' && before.depositStatus !== 'paid');
};

/** 확정 메일을 보낼지 물어볼지 — 메일 주소가 있고, 아직 보낸 적이 없고, 여행이 끝나지 않은 예약만 */
export const shouldAskConfirmMail = (p: {
    before: Snapshot; after: Snapshot; email?: string | null; history?: unknown; lastDay?: string | null; today: string;
}): boolean => {
    if (!isManualConfirm(p.before, p.after)) return false;
    if (!String(p.email || '').trim() || confirmMailSent(p.history)) return false;
    return !(p.lastDay && p.lastDay < p.today);
};

/** 다른 곳(PayPal 등)에서 그사이 추가된 기록을 잃지 않게 합친다 */
export const mergeHistory = (mine: unknown, latest: unknown): HistoryEntry[] => {
    const base = asList(mine);
    const seen = new Set(base.map((e) => JSON.stringify(e)));
    return [...base, ...asList(latest).filter((e) => !seen.has(JSON.stringify(e)))]
        .map((e, i) => ({ e, i }))
        .sort((a, b) => historyAt(a.e).localeCompare(historyAt(b.e)) || a.i - b.i)
        .map(({ e }) => e);
};
