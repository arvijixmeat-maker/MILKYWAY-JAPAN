import { Hono } from 'hono';
import { isAdminRequest } from '../lib/adminAuth';
import { isMissingTable, linkState, looksLikeToken } from '../lib/guideLinks';
import { buildItineraryDays, parseNestedJson } from '../lib/itineraryDays';
import { listTourOps } from '../lib/tourOps';
import { SIGNATURE_MAX, SIGNATURE_RE, isPng, latestReceipt, pngBytes } from '../lib/balanceReceipts';
import { cashStateOf, collectBalance, dueOf, isPaid, opsOf } from '../lib/balanceCollect';
import { blockPreviewWrites } from '../lib/previewGuard';
import { assignedGuideName } from '../lib/settlementDraft';
import {
    MAX_PHOTOS, MAX_ROWS, PHOTO_MAX_BYTES, PHOTO_TYPES, SettleError, cashOf, cleanRow, forGuide, getSettlement, lastCash, localDate, mutateSettlement, visibleToGuide,
    type Settlement, type SettleRow,
} from '../lib/tourSettlements';

/**
 * 가이드 전용 모바일 화면(/guide/:token)용 공개 API — 로그인 없음, 토큰이 열쇠.
 * GET /api/guide-view/:token          → 투어 한 건의 현장 정보
 * PUT /api/guide-view/:token/balance  → 고객 잔금 받음(서명 없이) { collected, yen, due }
 * POST /api/guide-view/:token/receipt → 고객이 서명한 잔금 영수증 { signerName, signature(PNG data URL), yen, due }
 *   둘 다 받은 금액이 잔금과 같으면 예약의 잔금 상태가 바로 「입금」이 된다 — functions/lib/balanceCollect.ts
 * PUT    /api/guide-view/:token/settlement/rows/:id → 실제 금액 한 줄 { actual, noReceipt }
 * POST   /api/guide-view/:token/settlement/rows     → 계획에 없던 지출 { id, cat, day, actual }(같은 id 는 한 번만)
 * DELETE /api/guide-view/:token/settlement/rows/:id → 가이드가 더한 지출 지우기
 * POST /api/guide-view/:token/settlement/submit → 제출 { note }(모든 줄에 답하고 잔금을 받은 뒤)
 * POST /api/guide-view/:token/settlement/photo  → 영수증 사진(multipart photo · rowId · id) · DELETE/GET …/photo/:pid
 * PUT  /api/guide-view/:token/settlement        → 예전 화면(휴대폰에 열려 있던 것)이 한꺼번에 저장하던 주소
 *
 * 고객 개인정보는 현장에 필요한 것만: 대표자 이름 · 인원 · 항공편 · 고객 요청 메모.
 * 메일 · 전화 · 여권 · 생년월일 · 서명 · 결제 링크 · 관리자 메모는 보내지 않는다.
 * 토큰이 틀리거나 끊긴 링크는 모두 같은 404(어떤 이유인지 알려 주지 않음).
 */
const app = new Hono<{ Bindings: Env }>();

app.use('*', blockPreviewWrites('プレビュー画面のため保存されません。/ Урьдчилан харах дэлгэц тул хадгалагдахгүй.'));

app.onError((e, c) => {
    if (e instanceof SettleError) return c.json({ error: e.message, ...e.extra }, e.status);
    console.error('guide-view', e);
    return c.json({ error: '現在保存できません。もう一度お試しください。' }, 500);
});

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
    let state = linkState(link as { created_at: string; revoked_at?: string | null }, reservation);
    if (state.reason === 'expired') {
        // 사무실이 정산 때문에 더 열어 둔 링크인지
        const s = await getSettlement(db, String(reservation.id)).catch(() => null);
        if (s?.linkExtraUntil) state = linkState(link as { created_at: string; revoked_at?: string | null }, reservation, Date.now(), s.linkExtraUntil);
    }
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

/** 잔금 카드 — 받아야 할 금액 · 받은 기록 · 가이드가 쓸 돈(¥ × 환율) */
const balanceView = async (db: D1Database, r: Record<string, any>, s: Settlement | null | undefined) => {
    const rid = String(r.id);
    const ops = await opsOf(db, rid).catch(() => undefined);
    const receipt = await latestReceipt(db, rid).catch(() => undefined);
    const state = cashStateOf(r, ops || null, s || null, receipt);
    const log = state.got && s ? lastCash(s) : null;
    const cash = s && visibleToGuide(s) ? cashOf(s, state) : null;
    return {
        /** 지금 받아야 할 잔금(사무실이 이미 받았으면 0) */
        amount: state.due,
        depositPaid: str(r.deposit_status) === 'paid',
        collected: !!ops?.balanceAt,
        collectedBy: ops?.balanceBy || '',
        collectedRole: ops?.balanceRole || '',
        collectedAt: ops?.balanceAt || '',
        /** 가이드가 받은 금액 · 시각 */
        got: state.got,
        gotYen: state.gotYen,
        gotAt: log?.at || receipt?.signedAt || '',
        /** tour_ops 표가 없으면 저장할 수 없음 */
        canSave: ops !== undefined,
        /** 예약의 잔금 상태가 「입금」인지(reservations.balance_status) */
        officeDone: isPaid(r),
        /** 고객이 서명한 영수증(서명 그림은 보내지 않음) · 표가 없으면 canSign=false */
        receipt: receipt ? { signedAt: receipt.signedAt, signerName: receipt.signerName, status: receipt.status } : null,
        canSign: receipt !== undefined,
        /** 가이드가 쓸 돈(₮) — rate 0 = 사무실이 미리 준 현금 */
        cash,
    };
};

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

    const settled = await getSettlement(db, str(r.id)).catch(() => undefined);
    // 비용 담당자가 확정한 정산서만 가이드에게 보인다(그 전에는 「事務所で準備中」)
    const settlement = settled && visibleToGuide(settled) ? forGuide(settled) : null;
    const settlementPending = settled !== undefined && !settlement;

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
            startDate: localDate(r.start_date),
            endDate: localDate(r.end_date),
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
        balance: await balanceView(db, r, settled),
        /** 경비 정산서 — 표가 없으면(/api/migrate-db 전) null → 화면은 「準備中」 안내 */
        settlement,
        /** 표는 있지만 사무실이 아직 확정하지 않음 → 가이드 화면은 「準備中」 안내 */
        settlementPending,
    });
});

/** 저장 뒤 화면이 바로 맞춰지게 최신 정산서 · 잔금을 돌려준다 */
const respond = async (c: any, reservationId: string) => {
    const db = c.env.DB as D1Database;
    const r = (await db.prepare('SELECT * FROM reservations WHERE id = ?').bind(reservationId).first()) as Record<string, any>;
    const s = await getSettlement(db, reservationId).catch(() => undefined);
    const balance = await balanceView(db, r, s);
    return c.json({
        settlement: s && visibleToGuide(s) ? forGuide(s) : null, balance,
        // 예전 화면이 읽던 칸
        receipt: balance.receipt, collected: balance.collected, collectedBy: balance.collectedBy, collectedRole: balance.collectedRole, collectedAt: balance.collectedAt,
    });
};

const bodyOf = async (c: any): Promise<any> => { try { return (await c.req.json()) || {}; } catch { return {}; } };

/** 받은 사람 = 담당 가이드 이름(없으면 링크를 만들 때의 이름) */
const collectorOf = (found: { link: Record<string, any>; reservation: Record<string, any> }, typed: unknown) =>
    (assignedGuideName(found.reservation) || str(found.link.guide_name) || str(typed) || 'ガイド').slice(0, 80);

/** 화면에 보이던 잔금 · 받은 금액 — 예전 화면은 금액을 보내지 않으므로 지금 잔금 전액으로 본다 */
const amountsOf = (r: Record<string, any>, body: any) => {
    const seenDue = body.due === undefined ? dueOf(r) : Math.round(num(body.due));
    return { seenDue, yen: body.yen === undefined ? seenDue : num(body.yen) };
};

app.put('/:token/balance', async (c) => {
    noStore(c);
    const db = c.env.DB;
    const found = await resolve(db, c.req.param('token'));
    if (!found) return c.json(GONE, 404);
    const body = await bodyOf(c);
    if (!body.collected) return c.json({ error: '記録した入金はガイドが取り消せません。事務所に連絡してください。' }, 409);
    await collectBalance(db, c.env.BUCKET as any, found.reservation, { ...amountsOf(found.reservation, body), by: collectorOf(found, body.by) });
    return respond(c, String(found.reservation.id));
});

app.post('/:token/receipt', async (c) => {
    noStore(c);
    const db = c.env.DB;
    const found = await resolve(db, c.req.param('token'));
    if (!found) return c.json(GONE, 404);
    const r = found.reservation;
    const body = await bodyOf(c);
    const signerName = (str(body.signerName) || str(r.customer_name)).slice(0, 100);
    const sig = typeof body.signature === 'string' ? body.signature : '';
    const badSign = () => c.json({ error: '署名データが正しくありません。書き直してください。' }, 400);
    if (!SIGNATURE_RE.test(sig) || sig.length > SIGNATURE_MAX) return badSign();
    let png: Uint8Array;
    try { png = pngBytes(sig); } catch { return badSign(); }
    if (!isPng(png)) return badSign();
    await collectBalance(db, c.env.BUCKET as any, r, { ...amountsOf(r, body), by: collectorOf(found, body.collectedBy), signerName, png });
    return respond(c, String(r.id));
});

/* ── 경비 정산 ── */
const LOCKED = '提出済みです。修正が必要なときは事務所に連絡してください。';
const UNAVAILABLE = '現在保存できません。事務所に連絡してください。';
const ROW_ID = /^[A-Za-z0-9_-]{1,40}$/;

/** 가이드가 고칠 수 있는 정산서에 fn 을 적용 — 확정 전 · 제출 뒤면 막는다 */
const guideEdit = async (db: D1Database, reservationId: string, fn: (s: Settlement) => Settlement): Promise<Settlement> => {
    const saved = await mutateSettlement(db, reservationId, (s) => {
        if (!visibleToGuide(s)) throw new SettleError(UNAVAILABLE, 503);
        if (s.status !== 'editing') throw new SettleError(LOCKED, 409, { locked: true });
        return fn(s);
    });
    if (!saved) throw new SettleError(UNAVAILABLE, 503);
    return saved;
};

const actualOf = (v: unknown): number | null => {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0 || n > 9_999_999_999) throw new SettleError('金額を確認してください。', 400);
    return Math.round(n);
};

app.put('/:token/settlement/rows/:id', async (c) => {
    noStore(c);
    const found = await resolve(c.env.DB, c.req.param('token'));
    if (!found) return c.json(GONE, 404);
    const body = await bodyOf(c);
    const id = c.req.param('id');
    const actual = actualOf(body.actual);
    await guideEdit(c.env.DB, String(found.reservation.id), (s) => {
        const row = s.rows.find((x) => x.id === id);
        if (!row) throw new SettleError('この項目は事務所が変更しました。', 404, { goneRow: true });
        if (row.byGuide && actual === null) throw new SettleError('金額を確認してください。', 400);
        const next: SettleRow = { ...row, actual };
        delete next.noReceipt;
        if (body.noReceipt && actual !== null) next.noReceipt = true;
        return { ...s, rows: s.rows.map((x) => (x.id === id ? next : x)) };
    });
    return respond(c, String(found.reservation.id));
});

const EXTRA_NAME: Record<string, string> = { meal: 'Хоол', entry: 'Тасалбар', activity: 'Үйл ажиллагаа', fuel: 'Шатахуун', stay: 'Байр', other: 'Бусад' };

app.post('/:token/settlement/rows', async (c) => {
    noStore(c);
    const found = await resolve(c.env.DB, c.req.param('token'));
    if (!found) return c.json(GONE, 404);
    const body = await bodyOf(c);
    const id = str(body.id);
    const actual = actualOf(body.actual);
    if (!ROW_ID.test(id) || !id.startsWith('g')) return c.json({ error: UNAVAILABLE }, 400);
    if (!EXTRA_NAME[str(body.cat)] || !actual) return c.json({ error: '金額を確認してください。' }, 400);
    await guideEdit(c.env.DB, String(found.reservation.id), (s) => {
        if (s.rows.some((x) => x.id === id)) return s; // 같은 저장이 두 번 온 것
        if (s.rows.length >= MAX_ROWS) throw new SettleError('項目が多すぎます。事務所に連絡してください。', 400);
        const name = EXTRA_NAME[str(body.cat)];
        const row = cleanRow({ id, kind: 'extra', name, label: name, qty: 0, unit: 0, actual, cat: str(body.cat), day: body.day, byGuide: true });
        return row ? { ...s, rows: [...s.rows, row] } : s;
    });
    return respond(c, String(found.reservation.id));
});

app.delete('/:token/settlement/rows/:id', async (c) => {
    noStore(c);
    const found = await resolve(c.env.DB, c.req.param('token'));
    if (!found) return c.json(GONE, 404);
    const id = c.req.param('id');
    let gone: string[] = [];
    await guideEdit(c.env.DB, String(found.reservation.id), (s) => {
        gone = [];
        const row = s.rows.find((x) => x.id === id);
        if (!row) return s;
        if (!row.byGuide) throw new SettleError('この項目は削除できません。', 409);
        gone = s.photos.filter((p) => p.rowId === id).map((p) => p.key);
        return { ...s, rows: s.rows.filter((x) => x.id !== id), photos: s.photos.filter((p) => p.rowId !== id) };
    });
    for (const key of gone) await c.env.BUCKET?.delete(key).catch(() => undefined);
    return respond(c, String(found.reservation.id));
});

/** 예전 화면(가이드 휴대폰에 열려 있던 것)이 한꺼번에 저장하던 주소 */
app.put('/:token/settlement', async (c) => {
    noStore(c);
    const found = await resolve(c.env.DB, c.req.param('token'));
    if (!found) return c.json(GONE, 404);
    const body = await bodyOf(c);
    const incoming: any[] = Array.isArray(body.rows) ? body.rows : [];
    const byId = new Map(incoming.filter((x) => x && typeof x === 'object').map((x) => [String(x.id), x]));
    await guideEdit(c.env.DB, String(found.reservation.id), (s) => {
        // 사무실이 만든 항목: 실제 비용 · 메모만 바꿈(이름 · 계획은 그대로, 가이드가 지울 수 없음)
        const officeRows: SettleRow[] = s.rows.filter((row) => !row.byGuide).map((row) => {
            const g = byId.get(row.id);
            return (g && cleanRow({ ...row, actual: g.actual, note: g.note })) || row;
        });
        const guideRows = incoming.filter((x) => x?.byGuide).map((x) => cleanRow({ ...x, kind: 'extra' }, true)).filter(Boolean) as SettleRow[];
        return { ...s, rows: [...officeRows, ...guideRows].slice(0, MAX_ROWS), guideNote: str(body.guideNote).slice(0, 1000), returned: !!body.returned };
    });
    return respond(c, String(found.reservation.id));
});

app.post('/:token/settlement/submit', async (c) => {
    noStore(c);
    const db = c.env.DB;
    const found = await resolve(db, c.req.param('token'));
    if (!found) return c.json(GONE, 404);
    const rid = String(found.reservation.id);
    const body = await bodyOf(c);
    const s = await getSettlement(db, rid);
    // 두 번 눌렀거나 이미 제출된 것
    if (s && s.status !== 'editing') return respond(c, rid);
    const b = await balanceView(db, found.reservation, s);
    if (b.amount > 0 && !b.got) return c.json({ error: '先に残金を受け取ってください。' }, 409);
    await guideEdit(db, rid, (x) => {
        const open = x.rows.filter((row) => row.actual === null).length;
        if (open || !x.rows.length) throw new SettleError(`まだ確認していない項目が${open}件あります。`, 409, { open });
        return {
            ...x, status: 'submitted', submittedAt: new Date().toISOString(), sentBackAt: '', askText: '',
            guideNote: body.note === undefined ? x.guideNote : str(body.note).slice(0, 1000),
        };
    });
    return respond(c, rid);
});

app.post('/:token/settlement/photo', async (c) => {
    noStore(c);
    const db = c.env.DB;
    const found = await resolve(db, c.req.param('token'));
    if (!found) return c.json(GONE, 404);
    if (!c.env.BUCKET) return c.json({ error: UNAVAILABLE }, 503);
    const rid = String(found.reservation.id);
    let file: File | null = null;
    let rowId = '';
    let id = '';
    try {
        const form = await c.req.formData();
        const f = form.get('photo');
        file = f && typeof f === 'object' ? (f as File) : null;
        rowId = str(form.get('rowId')).slice(0, 40);
        id = str(form.get('id'));
    } catch { /* 형식 오류 */ }
    const ext = file ? PHOTO_TYPES[file.type] : '';
    if (!file || !ext) return c.json({ error: '写真（JPG・PNG・WebP）を選んでください。' }, 400);
    if (file.size > PHOTO_MAX_BYTES) return c.json({ error: '写真が大きすぎます。' }, 400);
    if (!/^[a-z0-9]{8,24}$/.test(id)) id = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
    const key = `private/settlements/${rid}/${id}.${ext}`;
    // 저장할 수 있는 상태인지 먼저 보고(제출 뒤 · 줄 없음 · 장수 한도) 파일을 올린다
    const check = (s: Settlement) => {
        if (s.photos.some((p) => p.id === id)) return false; // 같은 사진이 두 번 온 것
        if (rowId && !s.rows.some((x) => x.id === rowId)) throw new SettleError('この項目は事務所が変更しました。', 404, { goneRow: true });
        if (s.photos.length >= MAX_PHOTOS) throw new SettleError(`写真は${MAX_PHOTOS}枚までです。`, 400);
        return true;
    };
    let fresh = false;
    await guideEdit(db, rid, (s) => { fresh = check(s); return s; });
    if (fresh) {
        await c.env.BUCKET.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type } });
        const type = file.type;
        try {
            await guideEdit(db, rid, (s) => (check(s) ? {
                ...s, photos: [...s.photos, { id, key, type, at: new Date().toISOString(), ...(rowId ? { rowId } : {}) }],
                // 사진을 올렸으면 「영수증 없음」 표시는 지운다
                rows: s.rows.map((x) => { if (x.id !== rowId || !x.noReceipt) return x; const y = { ...x }; delete y.noReceipt; return y; }),
            } : s));
        } catch (e) {
            await c.env.BUCKET.delete(key).catch(() => undefined);
            throw e;
        }
    }
    return respond(c, rid);
});

app.delete('/:token/settlement/photo/:pid', async (c) => {
    noStore(c);
    const found = await resolve(c.env.DB, c.req.param('token'));
    if (!found) return c.json(GONE, 404);
    const pid = c.req.param('pid');
    let key = '';
    await guideEdit(c.env.DB, String(found.reservation.id), (s) => {
        key = s.photos.find((x) => x.id === pid)?.key || '';
        return key ? { ...s, photos: s.photos.filter((x) => x.id !== pid) } : s;
    });
    if (key) await c.env.BUCKET?.delete(key).catch(() => undefined);
    return respond(c, String(found.reservation.id));
});

app.get('/:token/settlement/photo/:pid', async (c) => {
    const db = c.env.DB;
    const found = await resolve(db, c.req.param('token'));
    if (!found) return c.json(GONE, 404);
    const s = await getSettlement(db, String(found.reservation.id));
    const p = s?.photos.find((x) => x.id === c.req.param('pid'));
    if (!p || !c.env.BUCKET) return c.json({ error: 'not found' }, 404);
    const obj = await c.env.BUCKET.get(p.key);
    if (!obj) return c.json({ error: 'not found' }, 404);
    return new Response(obj.body, { headers: { 'Content-Type': p.type || 'image/jpeg', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex' } });
});

export default app;
