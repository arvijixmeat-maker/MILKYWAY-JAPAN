/**
 * 합계 · 예약금을 고쳤을 때 저장된 잔금(reservations.balance_amount)을 어떻게 할지 — 서버(functions/api/reservations.ts)와 관리자 화면 공용.
 *
 * 예전에는 합계만 바뀌고 잔금은 옛 값이 남아, 가이드 화면 · 서명 영수증 · 계약서 · 수금 체크보드가 틀린 금액을 보여 줬다(MN022).
 *   - 잔금이 「합계 − 예약금」 그대로였으면 새 금액으로 다시 계산
 *   - 이미 받은 잔금(입금 처리 또는 가이드가 받았다고 기록)은 그대로 둔다 — 받은 금액의 기록이므로
 *   - 「합계 − 예약금」과 다르게 적혀 있던 잔금도 그대로 둔다 — 관리자가 확인한 뒤에만 바꾼다
 */
export type BalanceOutcome = '' | 'updated' | 'kept_paid' | 'kept_guide' | 'kept_custom';

export interface BalanceState {
    total: number;
    deposit: number;
    balance: number;
    paid: boolean;
}

export const toAmount = (v: unknown): number => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
};

export const expectedBalance = (total: unknown, deposit: unknown): number => Math.max(0, toAmount(total) - toAmount(deposit));

export const decideBalance = (
    before: BalanceState,
    after: { total: number; deposit: number; paid: boolean },
    guideCollected = false,
): { outcome: BalanceOutcome; balance: number } => {
    const keep = (outcome: BalanceOutcome) => ({ outcome, balance: before.balance });
    if (after.total === before.total && after.deposit === before.deposit) return keep('');
    const next = expectedBalance(after.total, after.deposit);
    if (next === before.balance) return keep('');
    // 이번 저장으로 처음 입금 처리되는 것이면 새 금액을 받은 것이다
    if (before.paid && after.paid) return keep('kept_paid');
    if (guideCollected) return keep('kept_guide');
    // 0 은 「적힌 잔금 없음」 — 고객 · 가이드 화면도 0 이면 합계 − 예약금으로 읽는다
    if (before.balance > 0 && before.balance !== expectedBalance(before.total, before.deposit)) return keep('kept_custom');
    return { outcome: 'updated', balance: next };
};
