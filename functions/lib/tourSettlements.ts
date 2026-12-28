/**
 * 투어 경비 정산서 (2026-12-12, 오너 요청) — 투어 전에 가이드에게 주던 몽골어 「경비 정산서」 종이를 화면으로.
 *
 * - 사무실(관리자)이 예약마다 정산서를 미리 만든다: 가이드에게 준 현금(advance) · 항목별 계획 비용(인원 × 단가).
 *   처음 열면 일정 · 숙소에서 항목을 자동으로 채운 초안을 보여 준다(저장 전에는 DB 에 없음).
 * - 가이드는 가이드 링크(/guide/:token) 「精算」 탭에서 실제 비용을 적고 영수증 사진을 붙인 뒤 「提出」.
 *   제출 전 입력은 서버에 그때그때 저장(휴대폰에만 두지 않음). 제출하면 가이드는 고칠 수 없고, 관리자가 「다시 열기」하면 다시 고칠 수 있다.
 * - 관리자: 예약 상세 「가이드 정산」 카드 · 메뉴 「가이드 정산」 · 알림 종 「가이드 정산 · 제출됨」 → 「승인」.
 * - 저장 = D1 `tour_settlements`(예약당 한 줄, 내용은 JSON) — /api/migrate-db 한 번. 표가 없으면 가이드 화면은 예전 계산기(휴대폰 저장).
 * - 영수증 사진 = R2 `private/settlements/<예약 ID>/<사진 ID>.<확장자>` — `/api/images` 는 `private/` 를 내주지 않는다.
 * - 통화는 투그릭(₮). 가이드 화면은 일본어, 관리자 화면은 한국어. 항목 이름은 담당자가 적은 그대로 가이드에게 보인다.
 */

import { HANGUL, activeOf, rate, emptyRates, labelOf, matches, type RateItem, type SettleRates, type StaffSetup } from './settleRates';

export const TOUR_SETTLEMENTS_TABLE_SQL = `
    CREATE TABLE IF NOT EXISTS tour_settlements (
        reservation_id TEXT PRIMARY KEY,
        status TEXT,
        data TEXT,
        advance INTEGER,
        plan_total INTEGER,
        actual_total INTEGER,
        guide_name TEXT,
        created_at TEXT,
        updated_at TEXT,
        submitted_at TEXT,
        approved_at TEXT
    )
`;

export type SettleStatus = 'editing' | 'submitted' | 'approved';
export type SettleKind = 'expense' | 'stay' | 'guide' | 'extra';

export interface SettleRow {
    id: string;
    kind: SettleKind;
    /** 날짜 · 내용(예: 09/20 昼食) — 담당자가 적은 그대로 */
    label: string;
    /** 인원 · 방 수 · 일수 */
    qty: number;
    /** 단가(₮) */
    unit: number;
    /** 실제 비용(₮) — 가이드가 적음, 아직이면 null */
    actual: number | null;
    /** 가이드 메모 */
    note: string;
    /** 가이드가 더한 항목(기타 비용) — 가이드가 지울 수 있음 */
    byGuide?: boolean;
    /** 단가표에서 단가를 못 찾은 항목(관리자 화면 「단가 없음」) */
    noRate?: boolean;
    /** 몇 일차 비용인지(1부터) — 없으면 투어 전체(일당 등). 가이드 화면이 날짜별 카드로 묶음 */
    day?: number;
    /** 가이드가 더한 항목의 종류(가이드 화면 「支出を追加」) */
    cat?: ExtraCat;
    /** 단가표에서 골라 넣은 항목의 ID(관리자 「단가표에서 고르기」) */
    rateId?: string;
    /** 'meal' = 점심 자리(단가표에서 식사를 고르면 이 줄을 바꿈) */
    slot?: 'meal';
}

export type ExtraCat = 'meal' | 'entry' | 'activity' | 'fuel' | 'stay' | 'other';
const CATS: ExtraCat[] = ['meal', 'entry', 'activity', 'fuel', 'stay', 'other'];

/** rowId = 그 항목의 영수증(가이드가 항목에서 찍음), 없으면 그 밖의 영수증 */
export interface SettlePhoto { id: string; key: string; type: string; at: string; rowId?: string }

export interface Settlement {
    reservationId: string;
    status: SettleStatus;
    title: string;
    /** 투어 전에 가이드에게 준 현금(₮) */
    advance: number;
    rows: SettleRow[];
    /** 가이드가 사무실에 남기는 말 */
    guideNote: string;
    /** 남은 돈을 사무실에 돌려줬는지(가이드가 표시) */
    returned: boolean;
    photos: SettlePhoto[];
    /** 사무실 메모(가이드 화면에는 보내지 않음) */
    adminNote: string;
    guideName: string;
    createdAt: string;
    updatedAt: string;
    submittedAt: string;
    approvedAt: string;
    /** 비용 담당자가 확정한 시각 — 이때부터 가이드 「精算」 탭에 보인다 */
    confirmedAt: string;
    /** 이 투어의 환율 ¥1 = ₮(0 = 단가표 기본값) — 수익 계산용, 가이드에게 안 보냄 */
    yenRate: number;
}

export const MAX_ROWS = 80;
export const MAX_PHOTOS = 40;
export const PHOTO_MAX_BYTES = 2_000_000;
export const PHOTO_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export const isMissingSettlementTable = (e: unknown) => /no such table/i.test(e instanceof Error ? e.message : String(e));

const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v)).slice(0, max);
const money = (v: unknown): number => {
    const n = Number(typeof v === 'string' ? v.replace(/[,\s₮¥]/g, '') : v);
    return Number.isFinite(n) ? Math.max(0, Math.min(Math.round(n), 9_999_999_999)) : 0;
};
const count = (v: unknown): number => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(0, Math.min(Math.round(n * 100) / 100, 9999)) : 0;
};
const KINDS: SettleKind[] = ['expense', 'stay', 'guide', 'extra'];

export const planOf = (r: Pick<SettleRow, 'qty' | 'unit'>) => Math.round((r.qty || 0) * (r.unit || 0));

export const totalsOf = (s: Pick<Settlement, 'rows' | 'advance'>) => {
    const plan = s.rows.reduce((sum, r) => sum + planOf(r), 0);
    const actual = s.rows.reduce((sum, r) => sum + (r.actual ?? 0), 0);
    return { plan, actual, diff: plan - actual, left: (s.advance || 0) - actual };
};

export const cleanRow = (v: any, byGuideDefault = false): SettleRow | null => {
    if (!v || typeof v !== 'object') return null;
    const label = str(v.label, 80);
    const kind = KINDS.includes(v.kind) ? v.kind : 'expense';
    const actual = v.actual === null || v.actual === undefined || v.actual === '' ? null : money(v.actual);
    const row: SettleRow = {
        id: str(v.id, 40) || crypto.randomUUID().slice(0, 8),
        kind,
        label,
        qty: count(v.qty),
        unit: money(v.unit),
        actual,
        note: str(v.note, 200),
    };
    if (v.byGuide ?? byGuideDefault) row.byGuide = true;
    if (v.noRate && !row.unit) row.noRate = true;
    const day = Math.round(Number(v.day));
    if (Number.isFinite(day) && day >= 1 && day <= 60) row.day = day;
    if (CATS.includes(v.cat)) row.cat = v.cat;
    const rateId = str(v.rateId, 40);
    if (rateId && !row.byGuide) row.rateId = rateId;
    if (v.slot === 'meal' && !row.byGuide) row.slot = 'meal';
    return row;
};

export const emptySettlement = (reservationId: string): Settlement => ({
    reservationId, status: 'editing', title: '', advance: 0, rows: [], guideNote: '', returned: false, photos: [],
    adminNote: '', guideName: '', createdAt: '', updatedAt: '', submittedAt: '', approvedAt: '', confirmedAt: '', yenRate: 0,
});

export const rowToSettlement = (row: Record<string, unknown>): Settlement => {
    let data: any = {};
    try { data = JSON.parse(String(row.data || '{}')) || {}; } catch { data = {}; }
    const status = (['editing', 'submitted', 'approved'].includes(String(row.status)) ? row.status : 'editing') as SettleStatus;
    return {
        ...emptySettlement(str(row.reservation_id, 80)),
        status,
        title: str(data.title, 120),
        advance: money(row.advance ?? data.advance),
        rows: (Array.isArray(data.rows) ? data.rows : []).map((r: any) => cleanRow(r)).filter(Boolean).slice(0, MAX_ROWS) as SettleRow[],
        guideNote: str(data.guideNote, 1000),
        returned: !!data.returned,
        photos: (Array.isArray(data.photos) ? data.photos : []).filter((p: any) => p && p.id && p.key).slice(0, MAX_PHOTOS),
        adminNote: str(data.adminNote, 1000),
        guideName: str(row.guide_name, 80),
        createdAt: str(row.created_at, 40),
        updatedAt: str(row.updated_at, 40),
        submittedAt: str(row.submitted_at, 40),
        approvedAt: str(row.approved_at, 40),
        // 예전(확정 단계 전) 정산서는 이미 가이드가 보던 것 — 확정된 것으로 본다
        confirmedAt: str(data.confirmedAt, 40) || (data.confirmedAt === undefined ? str(row.created_at, 40) : ''),
        yenRate: rate(data.yenRate),
    };
};

/** 예약의 정산서. 없으면 null, 표가 없으면 undefined. */
export const getSettlement = async (db: D1Database, reservationId: string): Promise<Settlement | null | undefined> => {
    try {
        const row = await db.prepare('SELECT * FROM tour_settlements WHERE reservation_id = ?').bind(reservationId).first();
        return row ? rowToSettlement(row as Record<string, unknown>) : null;
    } catch (e) {
        if (isMissingSettlementTable(e)) return undefined;
        throw e;
    }
};

/** 목록(관리자) — 표가 없으면 null */
export const listSettlements = async (db: D1Database): Promise<Settlement[] | null> => {
    try {
        const res = await db.prepare('SELECT * FROM tour_settlements ORDER BY updated_at DESC').all();
        return ((res.results || []) as Record<string, unknown>[]).map(rowToSettlement);
    } catch (e) {
        if (isMissingSettlementTable(e)) return null;
        throw e;
    }
};

export const putSettlement = async (db: D1Database, s: Settlement): Promise<Settlement> => {
    const now = new Date().toISOString();
    const t = totalsOf(s);
    const next: Settlement = { ...s, updatedAt: now, createdAt: s.createdAt || now };
    const data = JSON.stringify({
        title: next.title, advance: next.advance, rows: next.rows, guideNote: next.guideNote,
        returned: next.returned, photos: next.photos, adminNote: next.adminNote, confirmedAt: next.confirmedAt || '', yenRate: next.yenRate || 0,
    });
    await db.prepare(`INSERT INTO tour_settlements
        (reservation_id, status, data, advance, plan_total, actual_total, guide_name, created_at, updated_at, submitted_at, approved_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(reservation_id) DO UPDATE SET status = excluded.status, data = excluded.data, advance = excluded.advance,
            plan_total = excluded.plan_total, actual_total = excluded.actual_total, guide_name = excluded.guide_name,
            updated_at = excluded.updated_at, submitted_at = excluded.submitted_at, approved_at = excluded.approved_at`)
        .bind(next.reservationId, next.status, data, next.advance, t.plan, t.actual, next.guideName,
            next.createdAt, next.updatedAt, next.submittedAt || null, next.approvedAt || null)
        .run();
    return next;
};

/** 가이드 화면에 보낼 모양(사무실 메모 · 사진 저장 위치 빼고) */
export const forGuide = (s: Settlement) => ({
    status: s.status,
    title: s.title,
    advance: s.advance,
    rows: s.rows,
    guideNote: s.guideNote,
    returned: s.returned,
    photos: s.photos.map((p) => ({ id: p.id, at: p.at, ...(p.rowId ? { rowId: p.rowId } : {}) })),
    updatedAt: s.updatedAt,
    submittedAt: s.submittedAt,
    approvedAt: s.approvedAt,
    saved: !!s.createdAt,
});

/** 가이드에게 보여도 되는지(비용 담당자 확정 뒤, 또는 이미 제출 · 승인) */
export const visibleToGuide = (s: Settlement | null | undefined) => !!s && (!!s.confirmedAt || s.status !== 'editing');

const mmdd = (date: string) => (/^\d{4}-\d{2}-\d{2}/.test(date) ? `${date.slice(5, 7)}/${date.slice(8, 10)}` : '');
const addDays = (date: string, n: number) => {
    if (!/^\d{4}-\d{2}-\d{2}/.test(date)) return '';
    const d = new Date(`${date.slice(0, 10)}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
};

/** 예약 날짜 → 한국 · 몽골 날짜(YYYY-MM-DD). 예전 예약은 「2026-09-19T15:00:00.000Z」(= 한국 9/20 0시)처럼 UTC 로 저장돼 있음 */
export const localDate = (v: unknown) => {
    const s = str(v, 40);
    if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
        const t = Date.parse(s);
        if (Number.isFinite(t)) return new Date(t + 9 * 3_600_000).toISOString().slice(0, 10);
    }
    return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : '';
};

/** 출발 ~ 도착일 사이 일수(양끝 포함), 날짜가 없거나 이상하면 0 */
export const daysBetween = (start: string, end: string) => {
    if (!/^\d{4}-\d{2}-\d{2}/.test(start) || !/^\d{4}-\d{2}-\d{2}/.test(end)) return 0;
    const n = Math.round((Date.parse(`${end.slice(0, 10)}T00:00:00Z`) - Date.parse(`${start.slice(0, 10)}T00:00:00Z`)) / 86_400_000) + 1;
    return n >= 1 && n <= 60 ? n : 0;
};

/**
 * 정산서 「단가표에서 고르기」에 쓰는 투어 정보 — 인원 · 방 · 일차별 날짜(예약 상품이든 견적 예약이든 같은 모양).
 * 날짜는 일정의 date → 없으면 출발일 + (일차 − 1). 일정이 없으면 출발 · 도착일로 일수를 셈.
 */
export const pickContext = (reservation: any, days: any[]) => {
    const start = localDate(reservation?.start_date);
    const travelers = Math.max(1, Number(reservation?.travelers) || 1);
    const list = Array.isArray(days) ? days : [];
    const n = list.length || daysBetween(start, localDate(reservation?.end_date)) || 1;
    return {
        travelers,
        rooms: Math.ceil(travelers / 2),
        days: Array.from({ length: n }, (_, i) => ({
            day: Number(list[i]?.day) || i + 1,
            date: (/^\d{4}-\d{2}-\d{2}/.test(str(list[i]?.date, 10)) ? str(list[i]?.date, 10) : addDays(start, i)) || '',
            title: str(list[i]?.title, 60),
        })),
    };
};

/**
 * 일정 · 숙소 · 인원 · 일수와 정산 단가표(settleRates.ts)로 만든 정산서 초안(저장하지 않음).
 * - 昼食: 점심이 있는 날, 단가표 식사(점심 글에 키워드가 있으면 그것, 없으면 키워드 없는 기본 식사) × 인원(+가이드 · 기사)
 * - 입장료 · 체험: 그날 제목 · 일정 글에 키워드가 있는 단가 × 인원
 * - 燃料: 그날 맞는 코스(정액, 또는 리터 × 리터당), 없으면 키워드 없는 기본 코스
 * - 숙박: 호텔 마스터 연결 또는 숙소 이름 키워드 → 1실 1박 × 방 수
 * - 인건비: 가이드 · 기사 일당 × 일수 / 기타: 한 번 · 하루마다 · 1인당
 * 단가를 못 찾은 항목은 unit 0 + noRate(관리자 화면 「단가 없음」). 가이드에게 줄 현금(advance) = 계획 합계.
 */
export const draftFromItinerary = (reservation: any, days: any[], guideName: string, rates: SettleRates = emptyRates(), setup: StaffSetup = 'split'): Settlement => {
    const s = emptySettlement(str(reservation?.id, 80));
    const start = localDate(reservation?.start_date);
    const travelers = Math.max(1, Number(reservation?.travelers) || 1);
    const list = Array.isArray(days) ? days : [];
    // 일정이 없는 예약(견적 예약 등)은 출발 · 도착일로 일수를 센다
    const dayCount = list.length || daysBetween(start, localDate(reservation?.end_date)) || 1;
    const dayLabel = (d: any, i: number) => mmdd(str(d?.date, 10)) || mmdd(addDays(start, i)) || `${Number(d?.day) || i + 1}-р өдөр`;
    const dayText = (d: any) => [d?.title, d?.region, d?.summary, ...(Array.isArray(d?.activities) ? d.activities : [])
        .flatMap((a: any) => (typeof a === 'string' ? [a] : [a?.title, a?.description]))]
        .filter((x) => typeof x === 'string').join(' ');
    const people = (it: RateItem) => travelers + (it.staff ? 2 : 0);
    const label = (it: RateItem, fallback: string) => {
        const l = labelOf(it);
        return HANGUL.test(l) ? fallback : l;
    };
    const rows: SettleRow[] = [];
    let n = 0;
    let curDay = 0;
    const add = (kind: SettleKind, lbl: string, qty: number, unit: number, noRate = false) => {
        const row: SettleRow = { id: `a${++n}`, kind, label: lbl.slice(0, 80), qty, unit, actual: null, note: '' };
        if (noRate || !unit) row.noRate = true;
        if (curDay) row.day = curDay;
        rows.push(row);
    };
    const dayNo = (d: any, i: number) => Number(d?.day) || i + 1;

    // 식사
    const meals = activeOf(rates, 'meal');
    list.forEach((d, i) => {
        curDay = dayNo(d, i);
        const lunch = d?.meals?.lunch;
        if (!lunch) return;
        const text = typeof lunch === 'string' ? lunch : '';
        const it = meals.find((m) => m.keywords.length && matches(m, text)) || meals.find((m) => !m.keywords.length);
        if (it) add('expense', `${dayLabel(d, i)} ${label(it, 'Өдрийн хоол')}`, people(it), it.price);
        else { add('expense', `${dayLabel(d, i)} Өдрийн хоол`, travelers, 0, true); rows[rows.length - 1].slot = 'meal'; }
    });
    // 입장료 · 체험
    const entries = [...activeOf(rates, 'entry'), ...activeOf(rates, 'activity')].filter((it) => it.keywords.length);
    list.forEach((d, i) => {
        curDay = dayNo(d, i);
        const text = dayText(d);
        entries.filter((it) => matches(it, text)).forEach((it) =>
            add('expense', `${dayLabel(d, i)} ${label(it, it.cat === 'entry' ? 'Тасалбар' : 'Үйл ажиллагаа')}`, people(it), it.price));
    });
    // 연료
    const fuels = activeOf(rates, 'fuel');
    let fuelRows = 0;
    list.forEach((d, i) => {
        curDay = dayNo(d, i);
        const text = dayText(d);
        const it = fuels.find((f) => f.keywords.length && matches(f, text)) || fuels.find((f) => !f.keywords.length);
        if (!it) return;
        fuelRows++;
        const name = `${dayLabel(d, i)} ${label(it, 'Шатахуун')}`;
        if (it.price > 0) add('expense', name, 1, it.price);
        else if (it.liters) add('expense', `${name}（${it.liters}L）`, it.liters, rates.fuelPerLiter, !rates.fuelPerLiter);
        else add('expense', name, 1, 0, true);
    });
    curDay = 0;
    if (!fuelRows) add('expense', 'Шатахуун (бензин)', 1, 0, true);
    // 숙박
    const stays = activeOf(rates, 'stay');
    list.forEach((d, i) => {
        curDay = dayNo(d, i);
        const acc = d?.accommodation;
        const accName = str(acc?.name, 60) || str(acc?.location, 60);
        if (!acc || !accName) return;
        const rooms = Number(acc.roomCount) > 0 ? Number(acc.roomCount) : 1;
        const it = stays.find((x) => x.hotelId && acc.id && x.hotelId === String(acc.id)) || stays.find((x) => x.keywords.length && matches(x, accName));
        const shown = it && (HANGUL.test(accName) || !accName) ? label(it, 'Байр') : accName;
        add('stay', `${dayLabel(d, i)} ${shown}`, rooms, it ? it.price : 0, !it);
    });
    curDay = 0;
    // 인건비
    const staff = activeOf(rates, 'staff');
    // 가이드 겸 기사(한 사람) = 한 줄, 아니면 가이드 + 기사 두 줄 (2026-12-28 오너 「Гажо = 가이드 겸 기사」)
    const combo = staff.find((x) => x.role === 'guide_driver');
    if (setup === 'combo' && combo) {
        add('guide', `Хөтөч-жолоочийн өдрийн цалин (${dayCount} өдөр)`, dayCount, combo.price, !combo.price);
    } else {
        const guide = staff.find((x) => (x.role || 'guide') === 'guide');
        const driver = staff.find((x) => x.role === 'driver');
        add('guide', `Хөтөчийн өдрийн цалин (${dayCount} өдөр)`, dayCount, guide?.price || 0, !guide);
        add('guide', `Жолоочийн өдрийн цалин (${dayCount} өдөр)`, dayCount, driver?.price || 0, !driver);
    }
    // 공통 항목 — 모든 투어(또는 찾을 말이 일정에 있는 투어 · 최소 일수 이상)에 투어 조건대로 계산
    const others = activeOf(rates, 'other');
    const nights = Math.max(dayCount - 1, 0);
    others.forEach((it) => {
        if (it.minDays && dayCount < it.minDays) return;
        // 찾을 말이 있으면 그 말이 나오는 날만(투어 전체 항목은 하루라도 있으면 한 번)
        const hitDays = list.map((d, i) => (!it.keywords.length || matches(it, dayText(d)) ? i : -1)).filter((i) => i >= 0);
        if (it.keywords.length && !hitDays.length) return;
        const ppl = people(it);
        const basis = it.basis || 'once';
        const name = label(it, 'Бусад');
        const perDay = basis === 'day' || basis === 'personDay' || basis === 'night';
        if (perDay) {
            // 1박마다 = 마지막 날 빼고, 찾을 말이 있으면 맞는 날만
            const usable = (list.length ? hitDays : [0]).filter((i) => basis !== 'night' || i < dayCount - 1);
            if (!usable.length) return;
            const each = basis === 'personDay' ? ppl : 1;
            if (it.split && list.length) {
                usable.forEach((i) => { curDay = dayNo(list[i], i); add('expense', `${dayLabel(list[i], i)} ${name}`, each, it.price); });
                curDay = 0;
                return;
            }
            const count = it.keywords.length ? usable.length : (basis === 'night' ? nights : dayCount);
            if (!count) return;
            const unitWord = basis === 'night' ? 'шөнө' : 'өдөр';
            const detail = basis === 'personDay' ? `${ppl} хүн × ${count} ${unitWord}` : `${count} ${unitWord}`;
            add('expense', `${name} (${detail})`, each * count, it.price);
            return;
        }
        add('expense', basis === 'person' ? `${name} (${ppl} хүн)` : name, basis === 'person' ? ppl : 1, it.price);
    });
    if (!others.length) add('expense', 'Ус', 1, 0, true);

    const draft: Settlement = { ...s, title: str(reservation?.product_name, 120), rows, guideName };
    return { ...draft, advance: totalsOf(draft).plan };
};
