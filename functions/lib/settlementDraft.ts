import { buildItineraryDays } from './itineraryDays';
import { loadRates } from './settleRates';
import { draftFromItinerary, getSettlement, putSettlement } from './tourSettlements';

/**
 * 담당 가이드를 배정하면(가이드 링크 발급) 단가표 + 예약의 일정 · 숙소 · 인원 · 일수로 정산서 초안을 저장해 둔다.
 * - 이미 정산서가 있으면 건드리지 않는다(담당자가 고친 값 유지). 표가 없으면(/api/migrate-db 전) 아무것도 안 함.
 * - 저장만 하고 확정하지 않는다 — 비용 담당자가 예약 상세에서 보고 「확정」해야 가이드 「精算」 탭에 보인다.
 * - 실패해도 예약 저장은 그대로(호출하는 쪽에서 무시).
 */
export const ensureSettlementDraft = async (db: D1Database, reservationId: string): Promise<'created' | ''> => {
    const current = await getSettlement(db, reservationId);
    if (current !== null) return '';
    const r: any = await db.prepare('SELECT * FROM reservations WHERE id = ?').bind(reservationId).first();
    if (!r) return '';
    const { assignedGuide, days } = await buildItineraryDays(db, r);
    const draft = draftFromItinerary(r, days, String(assignedGuide?.name || '').slice(0, 80), await loadRates(db));
    await putSettlement(db, draft);
    return 'created';
};
