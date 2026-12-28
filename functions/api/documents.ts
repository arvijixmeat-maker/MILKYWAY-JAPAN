import { Hono } from 'hono';
import { readInvoice } from '../lib/reservationInvoice';
import { sendAdminEmail } from '../lib/adminMail';
import { appendReservationHistory } from '../lib/historyLog';
import { tplAdminContractSubmitted } from './notifications/email';
import { contractFilled } from '../../src/lib/customerMail';
import { stripOpsFromContract } from '../lib/tourOps';
import { buildItineraryDays, decodeTemplateDescription, parseNestedJson } from '../lib/itineraryDays';

type Env = {
    DB: any;
    RESEND_API_KEY?: string;
    ADMIN_EMAIL?: string;
};

const app = new Hono<{ Bindings: Env }>();

// 예약 상품명으로 products 테이블의 포함/불포함(상품관리 입력값)을 로드.
// 일정표·계약서가 동일한 상품 기준 포함/불포함을 노출하도록 단일 출처로 사용.
const loadProductIncExc = async (db: any, productName?: string | null): Promise<{ included: string[]; excluded: string[] }> => {
    const empty = { included: [], excluded: [] };
    if (!productName) return empty;
    try {
        const prod: any = await db.prepare('SELECT included, excluded FROM products WHERE name = ? LIMIT 1').bind(productName).first();
        if (!prod) return empty;
        const arr = (v: any) => {
            try { const p = JSON.parse(v || '[]'); return Array.isArray(p) ? p.filter((x: any) => typeof x === 'string' && x.trim()) : []; }
            catch { return []; }
        };
        return { included: arr(prod.included), excluded: arr(prod.excluded) };
    } catch {
        return empty;
    }
};

// GET /api/documents/itinerary/:reservationId
// Public endpoint — no auth. Returns everything the itinerary page needs.
app.get('/itinerary/:reservationId', async (c) => {
    const reservationId = c.req.param('reservationId');
    const db = c.env.DB;

    const reservation = await db.prepare(
        // 보안: 추측 가능한 예약번호(MNxxx)가 아닌 UUID(reservation.id)로만 조회 — 열거(enumeration) 공격 차단
        'SELECT * FROM reservations WHERE id = ?'
    ).bind(reservationId).first();

    if (!reservation) {
        return c.json({ error: 'Reservation not found' }, 404);
    }

    const { assignedGuide, template, days: mergedDays } = await buildItineraryDays(db, reservation);

    const productIncExc = await loadProductIncExc(db, reservation.product_name);

    return c.json({
        reservation: {
            id: reservation.id,
            reservationNumber: reservation.reservation_number,
            productName: reservation.product_name,
            customerName: reservation.customer_name,
            customerEmail: reservation.customer_email,
            travelers: reservation.travelers,
            startDate: reservation.start_date,
            endDate: reservation.end_date,
            status: reservation.status,
            // 새 확정일정표 디자인의 요금·결제 섹션용 (예약자 본인에게 보내는 링크라 금액 노출 OK)
            totalPrice: reservation.total_price,
            depositAmount: reservation.deposit_amount,
            balanceAmount: reservation.balance_amount,
            depositStatus: reservation.deposit_status,
            createdAt: reservation.created_at,
            updatedAt: reservation.updated_at,
            // 예약금 PayPal 결제 링크 — 미입금일 때만 확정일정표에 「PayPalで支払う」 버튼으로 노출
            paypalPayUrl: reservation.deposit_status === 'paid' ? null : (readInvoice(reservation)?.payUrl || null),
        },
        template,
        guide: assignedGuide,
        days: mergedDays,
        productIncluded: productIncExc.included,
        productExcluded: productIncExc.excluded,
    });
});

// GET /api/documents/contract/:reservationId — public
app.get('/contract/:reservationId', async (c) => {
    const reservationId = c.req.param('reservationId');
    const db = c.env.DB;

    const reservation = await db.prepare(
        // 보안: 추측 가능한 예약번호(MNxxx)가 아닌 UUID(reservation.id)로만 조회 — 열거(enumeration) 공격 차단
        'SELECT * FROM reservations WHERE id = ?'
    ).bind(reservationId).first();

    if (!reservation) {
        return c.json({ error: 'Reservation not found' }, 404);
    }

    let contractData: any = {};
    try { contractData = reservation.contract_data ? JSON.parse(reservation.contract_data) : {}; } catch { contractData = {}; }

    let dailyAccommodations: any[] = [];
    try { dailyAccommodations = reservation.daily_accommodations ? JSON.parse(reservation.daily_accommodations) : []; } catch { dailyAccommodations = []; }

    let assignedGuide: any = null;
    try { assignedGuide = reservation.assigned_guide ? JSON.parse(reservation.assigned_guide) : null; } catch { assignedGuide = null; }

    let template: any = null;
    if (reservation.itinerary_template_id) {
        const t: any = await db.prepare(
            'SELECT * FROM itinerary_templates WHERE id = ?'
        ).bind(reservation.itinerary_template_id).first();
        if (t) {
            const decoded = decodeTemplateDescription(t.description || '');
            template = {
                id: t.id,
                name: t.name,
                description: decoded.description,
                documentSettings: decoded.documentSettings,
                days: (() => {
                    try { return t.days ? JSON.parse(t.days) : []; } catch { return []; }
                })(),
            };
        }
    }

    // 고객별 편집·저장된 문서 설정이 있으면 우선 사용
    const dcc = parseNestedJson(reservation.document_content);
    if (dcc && dcc.documentSettings) {
        template = {
            id: template?.id || 'custom',
            name: dcc.name || template?.name || '',
            description: dcc.description || template?.description || '',
            documentSettings: dcc.documentSettings,
            days: Array.isArray(dcc.days) ? dcc.days : (template?.days || []),
        };
    }

    const templateAccommodations = (template?.days || [])
        .filter((day: any) => day?.accommodation)
        .map((day: any, index: number) => ({
            day: day.day || index + 1,
            accommodation: typeof day.accommodation === 'string' ? { name: day.accommodation } : day.accommodation,
        }));

    const productIncExc = await loadProductIncExc(db, reservation.product_name);

    return c.json({
        reservation: {
            id: reservation.id,
            reservationNumber: reservation.reservation_number,
            productName: reservation.product_name,
            customerName: reservation.customer_name,
            customerEmail: reservation.customer_email,
            customerPhone: reservation.customer_phone,
            travelers: reservation.travelers,
            startDate: reservation.start_date,
            endDate: reservation.end_date,
            status: reservation.status,
            totalPrice: reservation.total_price,
            depositAmount: reservation.deposit_amount,
            balanceAmount: reservation.balance_amount,
            createdAt: reservation.created_at,
        },
        contract: stripOpsFromContract(contractData), // 차량 · 기사(현장 배정)는 고객 문서에 보내지 않음
        template,
        accommodations: dailyAccommodations.length > 0 ? dailyAccommodations : templateAccommodations,
        guide: assignedGuide,
        productIncluded: productIncExc.included,
        productExcluded: productIncExc.excluded,
    });
});

// POST /api/documents/contract/:reservationId/customer — public (link-based)
// 고객이 계약서에서 직접 입력한 여권정보 + 온라인 동의를 저장
app.post('/contract/:reservationId/customer', async (c) => {
    const reservationId = c.req.param('reservationId');
    const db = c.env.DB;

    const reservation: any = await db.prepare(
        // 보안: 추측 가능한 예약번호(MNxxx)가 아닌 UUID(reservation.id)로만 조회 — 열거(enumeration) 공격 차단
        'SELECT * FROM reservations WHERE id = ?'
    ).bind(reservationId).first();

    if (!reservation) {
        return c.json({ error: 'Reservation not found' }, 404);
    }

    let body: any = {};
    try { body = await c.req.json(); } catch { body = {}; }

    let contractData: any = {};
    try { contractData = reservation.contract_data ? JSON.parse(reservation.contract_data) : {}; } catch { contractData = {}; }

    // 알림용 — 처음 작성인지, 다시 냈다면 내용이 바뀌었는지
    const wasFilled = contractFilled(contractData);
    const contentKey = (d: any) => JSON.stringify([d.travelers, d.arrival, d.departure, d.agreement?.name]);
    const before = contentKey(contractData);

    // 여행자 여권정보(고객 입력)와 동의 정보만 병합 — 관리자가 입력한 일정/항공편 등은 유지
    if (Array.isArray(body.travelers)) {
        contractData.travelers = body.travelers.map((t: any) => ({
            name: t.name || '',
            passportName: t.passportName || '',
            birthdate: t.birthdate || '',
            gender: t.gender || '',
            phone: t.phone || '',
        }));
    }
    // 고객이 입력한 왕복 항공편 정보 병합 — 공항 송영 手配용. 값이 있을 때만 덮어써서 관리자 입력 보존
    const hasFlight = (f: any) => f && typeof f === 'object' && (f.date || f.time || f.flight);
    if (hasFlight(body.arrival)) {
        contractData.arrival = { date: body.arrival.date || '', time: body.arrival.time || '', flight: body.arrival.flight || '' };
    }
    if (hasFlight(body.departure)) {
        contractData.departure = { date: body.departure.date || '', time: body.departure.time || '', flight: body.departure.flight || '' };
    }
    if (body.agreement && body.agreement.agreed) {
        // 손글씨 전자서명 — PNG data URL 만, 400KB 이하. 새 서명이 없으면 전에 받은 서명을 유지
        const sig = typeof body.agreement.signature === 'string' ? body.agreement.signature : '';
        const validSig = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(sig) && sig.length <= 400_000;
        if (sig && !validSig) return c.json({ error: '署名データが正しくありません。書き直してから再度お試しください。' }, 400);
        const name = String(body.agreement.name || '').trim().slice(0, 100);
        if (!name) return c.json({ error: '署名欄にお名前を入力してください。' }, 400);
        contractData.agreement = {
            agreed: true,
            name,
            // 동의 시각은 서버 시계로 (고객 기기 시계를 믿지 않는다)
            agreedAt: new Date().toISOString(),
            ...(validSig ? { signature: sig } : contractData.agreement?.signature ? { signature: contractData.agreement.signature } : {}),
        };
    }
    contractData.customerSubmittedAt = new Date().toISOString();

    await db.prepare(
        'UPDATE reservations SET contract_data = ? WHERE id = ?'
    ).bind(JSON.stringify(contractData), reservation.id).run();

    // 관리자에게 알림 — 메일과 처리 이력. 같은 내용을 다시 누른 것은 알리지 않는다. 알림이 실패해도 고객의 제출은 성공이다.
    if (!wasFilled || before !== contentKey(contractData)) {
        const flight = (f: any) => [f?.date, f?.time, f?.flight].filter(Boolean).join(' · ');
        const notify = (async () => {
            await appendReservationHistory(db, reservation.id, {
                type: 'contract_submitted', timestamp: new Date().toISOString(),
                description: wasFilled ? '海外旅行契約書の変更を受け付けました。' : '海外旅行契約書のご記入を受け付けました。',
            });
            await sendAdminEmail(
                c.env, '계약서 작성',
                `【계약서 ${wasFilled ? '변경' : '작성'}】${reservation.reservation_number || ''} ${reservation.customer_name || ''}`,
                tplAdminContractSubmitted({
                    updated: wasFilled,
                    reservationNumber: reservation.reservation_number,
                    customerName: reservation.customer_name,
                    productName: reservation.product_name,
                    arrival: flight(contractData.arrival) || '미입력',
                    departure: flight(contractData.departure) || '미입력',
                    reservationDbId: reservation.id,
                }),
            );
        })().catch((e) => console.error('[contract] admin notice failed', e));
        try { c.executionCtx.waitUntil(notify); } catch { await notify; }
    }

    return c.json({ success: true, contract: stripOpsFromContract(contractData) });
});

export default app;
