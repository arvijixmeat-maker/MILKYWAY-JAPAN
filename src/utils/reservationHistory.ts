// 예약 타임라인(history) 항목 중 고객에게 보여 주면 안 되는 관리자 전용 항목.
// - 어드민 화면(AdminReservationManage)은 「관리자 메모」 비공개 칸으로 따로 보여 준다.
// - 고객 API(functions/api/reservations.ts)와 고객 마이페이지(MyBookingDetail)는 이것을 걸러 낸다.

/** 管理側だけが読むタイムライン項目の type。新しい内部メモ種別を足すときはここに追加する。 */
export const INTERNAL_HISTORY_TYPES: readonly string[] = ['admin_memo'];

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
