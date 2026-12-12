import { Hono } from 'hono';
import { isAdminRequest } from '../lib/adminAuth';
import { isMissingTable, linkState, looksLikeToken } from '../lib/guideLinks';
import { buildItineraryDays, parseNestedJson } from '../lib/itineraryDays';
import { listTourOps, saveTourOps } from '../lib/tourOps';
import {
    SIGNATURE_MAX, SIGNATURE_RE, isMissingReceiptTable, isPng, latestReceipt, pngBytes,
} from '../lib/balanceReceipts';

/**
 * 가이드 전용 모바일 화면(/guide/:token)용 공개 API — 로그인 없음, 토큰이 열쇠.
 * GET /api/guide-view/:token          → 투어 한 건의 현장 정보
 * PUT /api/guide-view/:token/balance  → 현지 잔금 받음 / 취소 { collected, by }
 * POST /api/guide-view/:token/receipt → 고객이 서명한 잔금 영수증 { signerName, collectedBy, signature(PNG data URL) }
 *
 * 고객 개인정보는 현장에 필요한 것만: 대표자 이름 · 인원 · 항공편 · 고객 요청 메모.
 * 메일 · 전화 · 여권 · 생년월일 · 서명 · 결제 링크 · 관리자 메모는 보내지 않는다.
 * 토큰이 틀리거나 끊긴 링크는 모두 같은 404(어떤 이유인지 알려 주지 않음).
 */
const app = new Hono<{ Bindings: Env }>();

const GONE = { error: 'このリンクは無効か、期限が切れています。' };

const noStore = (c: any) => {
    c.header('Cache-Control', 'no-store');
    c.header('X-Robots-Tag', 'noindex, nofollow');
    c.header('Referrer-Policy', 'no-referrer');
};

/** 토큰 → 살아 있는 링크와 예약. 아니면 null. */
const resolve = async (db: D1Database, token: string) => {
    if (!looksLikeToken(token)) return null;
    let link: Record<string, any> | null = null;
    try {
        link = (await db.prepare('SELECT * FROM guide_links WHERE token = ?').bind(token).first()) as Record<string, any> | null;
    } catch (e) {
        if (isMissingTable(e)) return null;
        throw e;
    }
    if (!link) return null;
    const reservation = (await db.prepare('SELECT * FROM reservations WHERE id = ?').bind(link.reservation_id).first()) as Record<string, any> | null;
    if (!reservation) return null;
    const state = linkState(link as { created_at: string; revoked_at?: string | null }, reservation);
    if (!state.active) return null;
    return { link, reservation, state };
};

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v));
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

/** 일본어 가나가 들어 있으면 「객실 · 등급 설명」(예: 高級ゲル（4名1室）, 4つ星ホテル)으로 본다 */
const hasKana = (v: string) => /[\u3040-\u30ff]/.test(v);

/**
 * 숙소 이름 정리. 호텔 마스터의 name_kr에는 실제 이름(대개 영어), name_local에는
 * 일본어 객실 · 등급 설명이 들어 있는 경우가 많다 → 실제 이름을 크게, 설명은 따로.
 */
const stayNames = (h: any, acc: any) => {
    const kr = str(h?.name_kr);
    const local = str(h?.name_local);
    const accName = str(acc?.name);
    const candidates = [kr, local, accName].filter(Boolean);
    const realNames = candidates.filter((n) => !hasKana(n));
    const name = realNames[0] || kr || accName || local;
    const altName = realNames.find((n) => n !== name) || '';
    const roomType = [local, accName, kr].find((n) => n && hasKana(n) && n !== name) || '';
    return { name, altName, roomType };
};

/** 경비 계산기 저장 키 — 예약 기준(링크를 다시 만들어도 같음). 예약 ID 자체는 노출하지 않는다. */
const calcKeyOf = async (reservationId: string) => {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`guide-calc:${reservationId}`));
    return [...new Uint8Array(buf)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
};

/**
 * 고객 요청 메모에 고객이 직접 적은 연락처(메일 · 전화 · LINE ID)는 가이드에게 보내지 않는다.
 * 날짜(8자리 이하 숫자) · 항공편명은 그대로 둔다.
 */
const maskContacts = (text: string): string => text
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '［メール非表示］')
    .replace(/(?:LINE|ライン|ﾗｲﾝ)\s*(?:ID|ＩＤ)?\s*[:：]\s*@?[\w.\-]+|(?:LINE|ライン|ﾗｲﾝ)\s*(?:ID|ＩＤ)\s*@?[\w.\-]+/gi, 'LINE［非表示］')
    .replace(/[+＋]?[0-9０-９][0-9０-９\s\-‐－ー()（）]{6,}[0-9０-９]/g, (m) => ((m.match(/[0-9０-９]/g) || []).length >= 9 ? '［電話番号非表示］' : m));

const flight = (f: any) => (f && typeof f === 'object' ? { date: str(f.date), time: str(f.time), flight: str(f.flight) } : null);

/** 몽골 시각 오늘(YYYY-MM-DD) */
const todayUB = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);

app.get('/:token', async (c) => {
    noStore(c);
    const db = c.env.DB;
    const found = await resolve(db, c.req.param('token'));
    if (!found) return c.json(GONE, 404);
    const { link, reservation: r, state } = found;

    const { assignedGuide, days } = await buildItineraryDays(db, r);

    // 숙소: 호텔 마스터의 현장 정보(전화 · 체크인/아웃 · 지도)
    const hotelIds = [...new Set(days.map((d: any) => str(d?.accommodation?.id)).filter(Boolean))];
    const hotels: Record<string, any> = {};
    for (const id of hotelIds) {
        try {
            const h = await db.prepare('SELECT * FROM hotels WHERE id = ?').bind(id).first();
            if (h) hotels[id] = h;
        } catch { /* 호텔 마스터가 없으면 이름만 */ }
    }
    const mapUrl = (h: any, fallbackAddress: string) => {
        if (h?.map_url && /^https?:\/\//i.test(String(h.map_url))) return String(h.map_url);
        const lat = Number(h?.latitude); const lng = Number(h?.longitude);
        if (h?.latitude != null && h?.longitude != null && Number.isFinite(lat) && Number.isFinite(lng)) {
            return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
        }
        const q = str(h?.address) || fallbackAddress;
        return q ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}` : '';
    };

    const outDays = days.map((d: any) => {
        const acc = d?.accommodation || null;
        const h = acc?.id ? hotels[str(acc.id)] : null;
        return {
            day: num(d.day),
            date: str(d.date),
            title: str(d.title),
            region: str(d.region),
            summary: str(d.summary),
            move: str(d.move),
            note: str(d.note),
            activities: (Array.isArray(d.activities) ? d.activities : []).map((a: any) => ({
                time: str(a?.time),
                title: str(a?.title),
                description: str(a?.description),
            })).filter((a: any) => a.title || a.description),
            meals: d.meals && typeof d.meals === 'object' ? d.meals : {},
            stay: acc ? {
                ...stayNames(h, acc),
                type: str(acc.type),
                address: str(h?.address) || str(acc.location),
                phone: str(h?.phone),
                checkIn: str(h?.check_in),
                checkOut: str(h?.check_out),
                mapUrl: mapUrl(h, str(acc.location)),
                roomCount: acc.roomCount != null ? num(acc.roomCount) : null,
                occupancy: str(acc.occupancy),
            } : null,
        };
    });

    const cd = parseNestedJson(r.contract_data, {}) || {};
    const opsList = await listTourOps(db);
    const ops = (opsList || []).find((o) => o.reservationId === r.id) || null;

    // 차량 · 기사(설정 private_ops_fleet)
    let vehicle: { type: string; plate: string } | null = null;
    let driver: { name: string; phone: string } | null = null;
    if (ops && (ops.vehicleId || ops.driverId)) {
        try {
            const row: any = await db.prepare("SELECT value FROM settings WHERE key = 'private_ops_fleet'").first();
            const fleet = parseNestedJson(row?.value, {}) || {};
            const v = (fleet.vehicles || []).find((x: any) => x?.id === ops.vehicleId);
            const dr = (fleet.drivers || []).find((x: any) => x?.id === ops.driverId);
            if (v) vehicle = { type: str(v.type), plate: str(v.plate) };
            if (dr) driver = { name: str(dr.name), phone: str(dr.phone) };
        } catch { /* 목록이 없으면 비움 */ }
    }

    const receipt = await latestReceipt(db, str(r.id)).catch(() => undefined);

    const total = num(r.total_price);
    const deposit = num(r.deposit_amount);
    const balance = num(r.balance_amount) > 0 ? num(r.balance_amount) : Math.max(0, total - deposit);

    // 열어 본 시각(관리자 화면에 「마지막 열람」) — 실패해도 화면은 그대로.
    // 관리자가 ?preview=1로 미리 보면 기록하지 않는다(가이드가 연 것처럼 보이지 않게).
    const preview = c.req.query('preview') === '1' && (await isAdminRequest(c).catch(() => false));
    if (!preview) {
        try {
            await db.prepare('UPDATE guide_links SET last_opened_at = ? WHERE token = ?').bind(new Date().toISOString(), link.token).run();
        } catch { /* ignore */ }
    }

    return c.json({
        expiresAt: state.expiresAt,
        preview,
        calcKey: await calcKeyOf(str(r.id)),
        tour: {
            reservationNumber: str(r.reservation_number),
            productName: str(r.product_name),
            leadName: str(r.customer_name),
            travelers: num(r.travelers),
            startDate: str(r.start_date),
            endDate: str(r.end_date),
            arrival: flight(cd.arrival),
            departure: flight(cd.departure),
            pickupAt: ops?.pickupAt || '',
            pickupFlight: ops?.flightNo || '',
            customerNote: maskContacts(str(r.notes)),
            fieldNote: ops?.note || '',
            guideName: str(assignedGuide?.name),
            vehicle,
            driver,
        },
        days: outDays,
        balance: {
            amount: balance,
            depositPaid: str(r.deposit_status) === 'paid',
            collected: !!ops?.balanceAt,
            collectedBy: ops?.balanceBy || '',
            collectedRole: ops?.balanceRole || '',
            collectedAt: ops?.balanceAt || '',
            /** tour_ops 표가 없으면 체크를 저장할 수 없음 */
            canSave: opsList !== null,
            /** 사무실이 잔금 처리를 끝냈는지(reservations.balance_status) */
            officeDone: str(r.balance_status) === 'paid',
            /** 고객이 서명한 영수증(서명 그림은 보내지 않음) · 표가 없으면 canSign=false */
            receipt: receipt ? { signedAt: receipt.signedAt, signerName: receipt.signerName, status: receipt.status } : null,
            canSign: receipt !== undefined,
        },
    });
});

app.put('/:token/balance', async (c) => {
    noStore(c);
    const db = c.env.DB;
    const found = await resolve(db, c.req.param('token'));
    if (!found) return c.json(GONE, 404);
    let body: any = {};
    try { body = await c.req.json(); } catch { /* 빈 요청 */ }
    const id = String(found.reservation.id);
    const current = ((await listTourOps(db)) || []).find((o) => o.reservationId === id);

    if (body?.collected) {
        const by = str(body.by).slice(0, 80);
        if (!by) return c.json({ error: '受け取った人の名前を入力してください。' }, 400);
        const saved = await saveTourOps(db, id, { balanceBy: by, balanceRole: 'guide', balanceAt: todayUB() });
        if (!saved) return c.json({ error: '現在保存できません。事務所に連絡してください。' }, 503);
        return c.json({ collected: true, collectedBy: saved.balanceBy, collectedRole: saved.balanceRole, collectedAt: saved.balanceAt });
    }
    // 취소: 가이드가 체크한 것만 가이드가 지울 수 있다(사무실이 기록한 수금은 그대로)
    if (current?.balanceAt && current.balanceRole && current.balanceRole !== 'guide') {
        return c.json({ error: '事務所で記録された入金は、ここでは取り消せません。' }, 409);
    }
    const saved = await saveTourOps(db, id, { balanceBy: '', balanceRole: '', balanceAt: '' });
    if (!saved) return c.json({ error: '現在保存できません。事務所に連絡してください。' }, 503);
    return c.json({ collected: false, collectedBy: '', collectedRole: '', collectedAt: '' });
});

const MAX_RECEIPTS_PER_RESERVATION = 10;

app.post('/:token/receipt', async (c) => {
    noStore(c);
    const db = c.env.DB;
    const found = await resolve(db, c.req.param('token'));
    if (!found) return c.json(GONE, 404);
    const r = found.reservation;
    const id = String(r.id);

    let body: any = {};
    try { body = await c.req.json(); } catch { /* 빈 요청 */ }
    const signerName = str(body?.signerName).slice(0, 100);
    const collectedBy = str(body?.collectedBy).slice(0, 80);
    const sig = typeof body?.signature === 'string' ? body.signature : '';
    if (!signerName) return c.json({ error: 'お名前を入力してください。' }, 400);
    if (!collectedBy) return c.json({ error: '受け取った人の名前を入力してください。' }, 400);
    if (!SIGNATURE_RE.test(sig) || sig.length > SIGNATURE_MAX) return c.json({ error: '署名データが正しくありません。書き直してください。' }, 400);
    let bytes: Uint8Array;
    try { bytes = pngBytes(sig); } catch { return c.json({ error: '署名データが正しくありません。書き直してください。' }, 400); }
    if (!isPng(bytes)) return c.json({ error: '署名データが正しくありません。書き直してください。' }, 400);

    if (str(r.balance_status) === 'paid') return c.json({ error: 'この残金はすでに事務所で精算済みです。' }, 409);
    if (!c.env.BUCKET) return c.json({ error: '現在保存できません。事務所に連絡してください。' }, 503);

    // 같은 예약의 제출 수 제한(실수로 여러 번 눌러도 R2 가 쌓이지 않게)
    try {
        const cnt: any = await db.prepare('SELECT COUNT(*) AS n FROM balance_receipts WHERE reservation_id = ?').bind(id).first();
        if (Number(cnt?.n) >= MAX_RECEIPTS_PER_RESERVATION) return c.json({ error: '提出回数の上限に達しました。事務所に連絡してください。' }, 429);
    } catch (e) {
        if (isMissingReceiptTable(e)) return c.json({ error: '現在保存できません。事務所に連絡してください。' }, 503);
        throw e;
    }

    const total = num(r.total_price);
    const deposit = num(r.deposit_amount);
    const amount = num(r.balance_amount) > 0 ? num(r.balance_amount) : Math.max(0, total - deposit);
    let guideName = '';
    try { guideName = str(JSON.parse(String(r.assigned_guide || 'null'))?.name); } catch { /* 없음 */ }

    const receiptId = crypto.randomUUID();
    const key = `private/receipts/${id}/${receiptId}.png`;
    const signedAt = new Date().toISOString();
    await c.env.BUCKET.put(key, bytes, { httpMetadata: { contentType: 'image/png' } });
    try {
        await db.batch([
            db.prepare("UPDATE balance_receipts SET status = 'replaced' WHERE reservation_id = ? AND status = 'submitted'").bind(id),
            db.prepare(`INSERT INTO balance_receipts (id, reservation_id, amount, signer_name, collected_by, guide_name, r2_key, status, signed_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, 'submitted', ?)`).bind(receiptId, id, Math.round(amount), signerName, collectedBy, guideName, key, signedAt),
        ]);
    } catch (e) {
        await c.env.BUCKET.delete(key).catch(() => undefined);
        throw e;
    }

    // 수금 체크보드의 「가이드 기록」도 같이 — 사무실이 적은 기록은 덮어쓰지 않는다
    const current = ((await listTourOps(db)) || []).find((o) => o.reservationId === id);
    let ops = current || null;
    if (!(current?.balanceAt && current.balanceRole && current.balanceRole !== 'guide')) {
        ops = await saveTourOps(db, id, { balanceBy: collectedBy, balanceRole: 'guide', balanceAt: todayUB() });
    }

    return c.json({
        receipt: { signedAt, signerName, status: 'submitted' },
        collected: !!ops?.balanceAt,
        collectedBy: ops?.balanceBy || '',
        collectedRole: ops?.balanceRole || '',
        collectedAt: ops?.balanceAt || '',
    });
});

export default app;
