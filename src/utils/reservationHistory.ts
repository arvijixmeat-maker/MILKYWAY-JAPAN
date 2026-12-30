// 예약 타임라인(history) 항목 중 고객에게 보여 주면 안 되는 관리자 전용 항목.
// - 어드민 화면(AdminReservationManage)은 「관리자 메모」 비공개 칸으로 따로 보여 준다.
// - 고객 API(functions/api/reservations.ts)와 고객 마이페이지(MyBookingDetail)는 이것을 걸러 낸다.

/** 管理側だけが読むタイムライン項目の type。新しい内部メモ種別を足すときはここに追加する。 */
export const INTERNAL_HISTORY_TYPES: readonly string[] = [
    'admin_memo',
    // 관리자가 입금 확인 · 취소를 누른 기록 (누가 · 언제)
    'admin_payment',
    // 고객 메일 실패 · 발송 중 표시는 관리자만 본다
    'customer_mail_failed', 'payment_confirmation_email_failed', 'review_request_processing',
];

/** お客様に見せてはいけない内部メモかどうか。 */
export function isInternalHistoryEntry(entry: unknown): boolean {
    const type = (entry as { type?: unknown } | null | undefined)?.type;
    return !!type && INTERNAL_HISTORY_TYPES.includes(String(type));
}

/** 주어진 타임라인에서 내부 메모만 제거한 새 배열 — 관리자에게는 원본 그대로 돌려준다. */
export function filterHistoryForViewer<T>(entries: T[] | null | undefined, isAdmin: boolean): T[] {
    const list = Array.isArray(entries) ? entries : [];
    return isAdmin ? list : list.filter((entry) => !isInternalHistoryEntry(entry));
}

/**
 * 예약·견적 상태 코드 → 고객에게 보여 줄 일본어 라벨.
 * 처리 이력(status_change)을 만들 때도 같은 표를 써서, 어드민에서 바꾼 상태가
 * 고객 타임라인에 한국어로 남지 않게 한다.
 */
export const STATUS_LABEL_JA: Record<string, string> = {
    new: '新規リクエスト',
    pending: '新規リクエスト',
    processing: 'お見積り作成中',
    answered: 'お見積り送付済み',
    reservation_requested: '予約リクエスト',
    pending_payment: '入金待ち',
    paid: 'お支払い完了',
    confirmed: '予約確定',
    completed: 'ツアー完了',
    converted: '予約確定',
    cancelled: 'キャンセル',
    canceled: 'キャンセル',
    on_hold: '保留',
    hold: '保留',
};

/** 상태 코드의 일본어 라벨 (모르는 코드는 코드 그대로). */
export function statusLabelJa(status: string | null | undefined): string {
    const key = String(status || '');
    return STATUS_LABEL_JA[key] || key;
}

/**
 * 예전에 어드민이 한국어 라벨로 저장해 둔 처리 이력 문구를 일본어로 바꿀 때 쓰는 대응표.
 * (`ご予約ステータスが変更されました: 예약 확정` → `…: 予約確定`)
 * 긴 라벨부터 바꾸도록 정렬해 쓴다 — `취소`가 `취소됨`·`취소·환불`을 먼저 먹지 않게.
 */
const LEGACY_STATUS_LABEL_JA: Record<string, string> = {
    '신규 요청': '新規リクエスト',
    '견적 작성중': 'お見積り作成中',
    '견적 작성 중': 'お見積り作成中',
    '견적 발송됨': 'お見積り送付済み',
    '견적 발송 완료': 'お見積り送付済み',
    '예약 요청': '予約リクエスト',
    '입금 대기': '入金待ち',
    '결제 완료': 'お支払い完了',
    '예약 확정': '予約確定',
    '예약 전환': '予約確定',
    '여행 완료': 'ツアー完了',
    '취소 · 환불': 'キャンセル・返金',
    '취소·환불': 'キャンセル・返金',
    '취소됨': 'キャンセル',
    '취소': 'キャンセル',
    '보류': '保留',
};

const LEGACY_STATUS_LABELS = Object.entries(LEGACY_STATUS_LABEL_JA).sort((a, b) => b[0].length - a[0].length);

/**
 * 고객에게 보여 주는 처리 이력 문구.
 * 이미 DB에 한국어로 저장된 옛 이력도 DB를 고치지 않고 화면에서 일본어로 보이게 한다.
 */
export function localizeHistoryDescription(description: unknown): string {
    const text = typeof description === 'string' ? description : '';
    if (!text) return '';
    let out = text;
    for (const [ko, ja] of LEGACY_STATUS_LABELS) {
        if (out.includes(ko)) out = out.split(ko).join(ja);
    }
    return out;
}
