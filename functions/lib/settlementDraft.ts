import { buildItineraryDays } from './itineraryDays';
import { loadRates, type SettleRates, type StaffSetup } from './settleRates';
import { draftFromItinerary, getSettlement, putSettlement } from './tourSettlements';

/**
 * 투어 인건비 구성(2026-12-28 오너 「Гажо = 가이드 겸 기사」): 배정된 가이드(예약 assigned_guide 의 전화 → 이름)를
 * 가이드 명단(guides.guide_role)에서 찾아 'guide_driver' 면 가이드 겸 기사 한 줄(combo), 'guide' 면 가이드 + 기사 두 줄(split).
 * 명단에서 못 찾으면(가이드 미배정 · 이름이 다름) 단가표에 가이드 겸 기사 줄이 있으면 combo, 없으면 split.
 */
export const staffSetupOf = async (db: D1Database, reservation: any, rates: SettleRates): Promise<StaffSetup> => {
    const hasCombo = rates.items.some((i) => i.active && i.cat === 'staff' && i.role === 'guide_driver');
    if (!hasCombo) return 'split';
    let g: any = null;
    try { g = JSON.parse(String(reservation?.assigned_guide || 'null')); } catch { g = null; }
    const phone = String(g?.phone || '').replace(/\D/g, '');
    const name = String(g?.name || '').trim().toLowerCase();
    if (phone || name) {
        try {
            const rows = ((await db.prepare('SELECT name, phone, guide_role FROM guides').all()).results || []) as any[];
            const hit = (phone && rows.filter((r) => String(r.phone || '').replace(/\D/g, '').endsWith(phone.slice(-8)))) || [];
            const byName = rows.filter((r) => String(r.name || '').trim().toLowerCase() === name);
            const found = hit.length === 1 ? hit[0] : byName.length === 1 ? byName[0] : null;
            if (found) return found.guide_role === 'guide_driver' ? 'combo' : 'split';
        } catch { /* guide_role 칸이 없으면(마이그레이션 전) 아래 기본 */ }
    }
    return 'combo';
};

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
    const rates = await loadRates(db);
    const draft = draftFromItinerary(r, days, String(assignedGuide?.name || '').slice(0, 80), rates, await staffSetupOf(db, r, rates));
    await putSettlement(db, draft);
    return 'created';
};
