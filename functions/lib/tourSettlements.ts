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

import { HANGUL, activeOf, guideNameOf, rate, emptyRates, matches, type RateItem, type SettleRates, type StaffSetup } from './settleRates';
import { dayRegions, fitsRegion, hasRegion } from './rateRegions';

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
    /** 분류(단가표와 같음) — 예전 줄에는 없을 수 있음(catOf 로 읽기) */
    cat?: ExtraCat;
    /** 날짜 없이 이름만(가이드 화면 · 지출 관리) — 예전 줄에는 없음(nameOf 로 읽기) */
    name?: string;
    /** 단가표 항목 ID */
    rateId?: string;
    /** 단가표 「영수증 필요 없음」 */
    noRc?: boolean;
    /** 가이드가 「영수증 없음」을 눌렀음 */
    noReceipt?: boolean;
}

export type ExtraCat = 'meal' | 'entry' | 'activity' | 'fuel' | 'stay' | 'staff' | 'other';
const CATS: ExtraCat[] = ['meal', 'entry', 'activity', 'fuel', 'stay', 'staff', 'other'];

/** 줄 이름 — 예전 줄은 label 앞의 날짜(「09/20 」)를 뗀다 */
export const nameOf = (r: Pick<SettleRow, 'name' | 'label'>) => r.name || r.label.replace(/^\s*\d{1,2}\/\d{1,2}\s+/, '') || r.label;
/** 줄 분류 — 예전 줄은 종류와 이름으로 짐작 */
export const catOf = (r: Pick<SettleRow, 'cat' | 'kind' | 'label'>): ExtraCat => {
    if (r.cat) return r.cat;
    if (r.kind === 'stay') return 'stay';
    if (r.kind === 'guide') return 'staff';
    if (/хоол|昼食|夕食|食事/i.test(r.label)) return 'meal';
    if (/шатахуун|бензин|燃料/i.test(r.label)) return 'fuel';
    if (/тасалбар|入場/i.test(r.label)) return 'entry';
    return 'other';
};

/** 고객 잔금을 받은 기록 한 줄 — 예약 「처리 이력」과 지출 관리에 보임(고객 화면에는 안 나감) */
export interface CashLog {
    at: string;
    /** 받은(고친) 사람 이름 */
    by: string;
    role: 'guide' | 'office';
    /** got = 받음, signed = 나중에 서명, fix = 사무실이 금액을 고침, undo = 사무실이 기록을 지움 */
    kind: 'got' | 'signed' | 'fix' | 'cleared';
    /** 받은 금액(¥) */
    yen: number;
    /** 그때 받아야 했던 잔금(¥) */
    due: number;
    signed: boolean;
}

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
    /**
     * 가이드가 쓸 돈 = 고객 잔금(¥) × 환율(「가이드 링크 주기」).
     * cashRate 가 0 이면 예전 방식 — 사무실이 미리 준 현금(advance ₮)을 그대로 씀.
     */
    cashYen: number;
    cashRate: number;
    /** cashYen 을 정할 때의 잔금 — 그 뒤 잔금이 바뀌면 같은 만큼 따라간다(cashOf) */
    cashDue: number;
    cashLog: CashLog[];
    /** 사무실이 직접 저장한 적이 있음(false = 배정 때 저절로 만든 초안 → 단가가 바뀌면 다시 계산) */
    edited: boolean;
    /** 사무실이 가이드에게 돌려보낸 시각 · 고쳐 달라는 말(가이드 화면에 보임 — 한글 없음) */
    sentBackAt: string;
    askText: string;
    /** 투어가 끝난 뒤에도 가이드 링크를 이때까지 열어 둠(ISO, 비면 연장 없음) */
    linkExtraUntil: string;
}

export const MAX_ROWS = 200;
export const MAX_PHOTOS = 80;
const MAX_LOG = 40;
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
    const name = str(v.name, 80);
    if (name) row.name = name;
    const rateId = str(v.rateId, 40);
    if (rateId && !row.byGuide) row.rateId = rateId;
    if (v.noRc) row.noRc = true;
    if (v.noReceipt && row.actual !== null) row.noReceipt = true;
    return row;
};

export const emptySettlement = (reservationId: string): Settlement => ({
    reservationId, status: 'editing', title: '', advance: 0, rows: [], guideNote: '', returned: false, photos: [],
    adminNote: '', guideName: '', createdAt: '', updatedAt: '', submittedAt: '', approvedAt: '', confirmedAt: '', yenRate: 0,
    cashYen: 0, cashRate: 0, cashDue: 0, cashLog: [], edited: false, sentBackAt: '', askText: '', linkExtraUntil: '',
});

const cleanLog = (v: any): CashLog | null => (v && v.at && ['got', 'signed', 'fix', 'cleared'].includes(v.kind) ? {
    at: str(v.at, 40), by: str(v.by, 80), role: v.role === 'office' ? 'office' : 'guide', kind: v.kind, yen: money(v.yen), due: money(v.due), signed: !!v.signed,
} : null);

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
        cashYen: money(data.cashYen),
        cashRate: rate(data.cashRate),
        cashDue: money(data.cashDue),
        cashLog: (Array.isArray(data.cashLog) ? data.cashLog : []).map(cleanLog).filter(Boolean).slice(-MAX_LOG) as CashLog[],
        // 이 칸이 생기기 전 정산서는 사람이 고쳤을 수 있으니 그대로 둔다
        edited: data.edited === undefined ? true : !!data.edited,
        sentBackAt: str(data.sentBackAt, 40),
        askText: str(data.askText, 1000),
        linkExtraUntil: str(data.linkExtraUntil, 40),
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

const dataOf = (s: Settlement) => JSON.stringify({
    title: s.title, advance: s.advance, rows: s.rows, guideNote: s.guideNote, returned: s.returned, photos: s.photos,
    adminNote: s.adminNote, confirmedAt: s.confirmedAt || '', yenRate: s.yenRate || 0,
    cashYen: s.cashYen, cashRate: s.cashRate, cashDue: s.cashDue, cashLog: s.cashLog, edited: s.edited,
    sentBackAt: s.sentBackAt, askText: s.askText, linkExtraUntil: s.linkExtraUntil,
});

/** 수정 시각 — 같은 1/1000초에 두 번 저장해도 값이 달라지게(잠금에 쓰므로) */
const nextStamp = (prev: string) => {
    const now = Date.now();
    const p = Date.parse(prev);
    return new Date(Number.isFinite(p) && p >= now ? p + 1 : now).toISOString();
};

/** 새로 만들기 — 그사이 다른 요청이 만들었으면 만들지 않고 null */
export const insertSettlement = async (db: D1Database, s: Settlement): Promise<Settlement | null> => {
    const now = new Date().toISOString();
    const t = totalsOf(s);
    const next: Settlement = { ...s, createdAt: now, updatedAt: now };
    const res = await db.prepare(`INSERT OR IGNORE INTO tour_settlements
        (reservation_id, status, data, advance, plan_total, actual_total, guide_name, created_at, updated_at, submitted_at, approved_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(next.reservationId, next.status, dataOf(next), next.advance, t.plan, t.actual, next.guideName, now, now, next.submittedAt || null, next.approvedAt || null)
        .run();
    return Number(res.meta?.changes) ? next : null;
};

/** 저장을 멈추고 화면에 이유를 돌려줄 때 */
export class SettleError extends Error {
    status: 400 | 404 | 409 | 503;
    extra: Record<string, unknown>;
    constructor(message: string, status: 400 | 404 | 409 | 503 = 409, extra: Record<string, unknown> = {}) {
        super(message);
        this.status = status;
        this.extra = extra;
    }
}

/**
 * 정산서 고치기 — 읽은 뒤 다른 요청(가이드의 다른 줄 · 사진, 사무실)이 먼저 저장했으면 최신 값에 다시 적용한다.
 * fn 은 최신 정산서를 받아 바꾼 것을 돌려준다(여러 번 불릴 수 있음). 막아야 하면 SettleError 를 던진다. 같은 객체를 돌려주면 저장하지 않는다.
 * 정산서가 없으면 null, 표가 없으면 undefined.
 */
export const mutateSettlement = async (db: D1Database, reservationId: string, fn: (s: Settlement) => Settlement): Promise<Settlement | null | undefined> => {
    for (let i = 0; i < 8; i++) {
        const cur = await getSettlement(db, reservationId);
        if (!cur) return cur;
        const changed = fn(cur);
        if (changed === cur) return cur;
        const t = totalsOf(changed);
        const next: Settlement = { ...changed, reservationId: cur.reservationId, createdAt: cur.createdAt, updatedAt: nextStamp(cur.updatedAt) };
        const res = await db.prepare(`UPDATE tour_settlements SET status = ?, data = ?, advance = ?, plan_total = ?, actual_total = ?, guide_name = ?,
            updated_at = ?, submitted_at = ?, approved_at = ? WHERE reservation_id = ? AND updated_at = ?`)
            .bind(next.status, dataOf(next), next.advance, t.plan, t.actual, next.guideName, next.updatedAt, next.submittedAt || null, next.approvedAt || null,
                cur.reservationId, cur.updatedAt)
            .run();
        if (Number(res.meta?.changes)) return next;
    }
    throw new SettleError('다른 저장과 겹쳤습니다. 잠시 뒤 다시 눌러 주세요.', 409);
};

/* ── 가이드가 쓸 돈 ── */

export interface CashState {
    /** 지금 받아야 할 고객 잔금(¥) — 이미 사무실이 받았으면 0 */
    due: number;
    /** 가이드가 잔금을 받았다고 기록했는지 */
    got: boolean;
    /** 가이드가 실제로 받은 금액(¥) */
    gotYen: number;
}

/** 마지막으로 살아 있는 「받음」 기록(지워졌으면 null) */
export const lastCash = (s: Pick<Settlement, 'cashLog'>): CashLog | null => {
    let hit: CashLog | null = null;
    for (const l of s.cashLog) {
        const prev = hit as CashLog | null;
        if (l.kind === 'cleared') hit = null;
        else if (l.kind === 'signed') hit = prev ? { ...prev, signed: true } : l;
        else hit = l.kind === 'fix' && prev ? { ...prev, yen: l.yen, due: l.due } : l;
    }
    return hit;
};

/**
 * 가이드가 가진 돈. 사무실이 정한 잔금 ¥ 뒤에 예약의 잔금이 바뀌면 바뀐 만큼 따라가고, 받은 금액이 다르면 받은 금액으로 계산한다.
 * ready = 가이드가 이 돈을 이미 손에 쥐었는지(받을 잔금이 남았으면 false).
 */
export const cashOf = (s: Pick<Settlement, 'advance' | 'cashYen' | 'cashRate' | 'cashDue'>, c: CashState) => {
    const ready = c.got || c.due <= 0;
    if (!s.cashRate) return { yen: 0, rate: 0, amount: s.advance, ready };
    const extra = s.cashYen - s.cashDue;
    const yen = Math.max(0, extra + (c.got ? c.gotYen : c.due));
    return { yen, rate: s.cashRate, amount: Math.round(yen * s.cashRate), ready };
};

/** 가이드 화면에 보낼 모양(사무실 메모 · 사진 저장 위치 빼고) */
export const forGuide = (s: Settlement) => ({
    status: s.status,
    title: s.title,
    advance: s.advance,
    rows: s.rows.map((r) => ({ ...r, name: nameOf(r), cat: catOf(r) })),
    guideNote: s.guideNote,
    returned: s.returned,
    photos: s.photos.map((p) => ({ id: p.id, at: p.at, ...(p.rowId ? { rowId: p.rowId } : {}) })),
    updatedAt: s.updatedAt,
    submittedAt: s.submittedAt,
    approvedAt: s.approvedAt,
    /** 사무실이 고쳐 달라고 돌려보낸 말(다시 제출하면 사라짐) */
    askText: s.status === 'editing' && s.sentBackAt ? s.askText : '',
    sentBack: s.status === 'editing' && !!s.sentBackAt,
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
    if (!start || !end) return 0;
    const n = Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000) + 1;
    return n >= 1 && n <= 60 ? n : 0;
};

/** 투어 일수 · 일차별 날짜 — 일정이 있으면 일정, 없으면 출발 · 도착일로 */
export const tourDays = (reservation: any, days: any[]): { day: number; date: string }[] => {
    const start = localDate(reservation?.start_date);
    const list = Array.isArray(days) ? days : [];
    const n = list.length || daysBetween(start, localDate(reservation?.end_date)) || 1;
    return Array.from({ length: n }, (_, i) => ({ day: Number(list[i]?.day) || i + 1, date: localDate(list[i]?.date) || addDays(start, i) }));
};

/** 사무실 화면(예약 상세 정산서)에서 쓰는 줄 이름 — 날짜를 앞에 붙임 */
export const rowLabel = (name: string, date: string) => `${mmdd(date) ? `${mmdd(date)} ` : ''}${name}`.slice(0, 80);

/**
 * 일정 · 숙소 · 인원 · 일수와 정산 단가표(settleRates.ts)로 만든 정산서 초안(저장하지 않음).
 * - 식사: 점심이 있는 날 = 점심 글에 찾을 말이 있는 식사, 없으면 찾을 말 없는 기본 식사 × 인원. 저녁 · 아침 · 일정 글은 찾을 말이 맞을 때만
 * - 입장료 · 체험: 그날 제목 · 일정 글에 찾을 말이 있는 단가 × 인원
 * - 연료: 그날 맞는 코스(정액, 또는 리터 × 리터당), 없으면 찾을 말 없는 기본 코스
 * - 숙박: 호텔 마스터 연결 또는 숙소 이름의 찾을 말 → 팀 전체 1박, 또는 1실 1박 × 방 수
 * - 인건비: 가이드 겸 기사(combo) 한 줄, 아니면 가이드 + 기사(split) 두 줄 × 일수 / 공통: 한 번 · 하루마다 · 1인당
 * 「가이드 포함」 항목의 인원은 combo +1, split +2.
 * 단가를 못 찾은 항목은 unit 0 + noRate(관리자 화면 「단가 없음」). omitNoRate 면 넣지 않는다(「가이드 링크 주기」).
 * 가이드에게 줄 현금(advance) = 계획 합계.
 */
export const draftFromItinerary = (
    reservation: any, days: any[], guideName: string, rates: SettleRates = emptyRates(),
    opts: { setup?: StaffSetup; omitNoRate?: boolean } = {},
): Settlement => {
    const s = emptySettlement(str(reservation?.id, 80));
    const setup = opts.setup || 'split';
    const travelers = Math.max(1, Number(reservation?.travelers) || 1);
    const list = Array.isArray(days) ? days : [];
    const calendar = tourDays(reservation, list);
    const dayCount = calendar.length;
    const crew = setup === 'combo' ? 1 : 2;
    const text = (v: unknown) => (typeof v === 'string' ? v : '');
    const dayText = (d: any) => [d?.title, d?.region, d?.summary, ...(Array.isArray(d?.activities) ? d.activities : [])
        .flatMap((a: any) => (typeof a === 'string' ? [a] : [a?.title, a?.description]))].filter((x) => typeof x === 'string').join(' ');
    const regions = list.map(dayRegions);
    const fits = (it: RateItem, i: number) => fitsRegion(it, regions[i] || []);
    const people = (it: RateItem) => (it.basis === 'day' ? 1 : travelers + (it.staff ? crew : 0));
    const wageDays = (it?: RateItem) => (it?.basis === 'person' ? people(it) : dayCount);
    const nm = (it: RateItem, fallback: string) => guideNameOf(it, rates.items, fallback) || fallback;
    const rows: SettleRow[] = [];
    let n = 0;
    /** at = 일차 번호(0부터), null = 투어 전체 */
    const add = (at: number | null, cat: ExtraCat, name: string, qty: number, unit: number, it?: RateItem) => {
        if (!unit && opts.omitNoRate) return;
        const d = at === null ? null : calendar[at];
        const row: SettleRow = {
            id: `a${++n}`, kind: cat === 'stay' ? 'stay' : cat === 'staff' ? 'guide' : 'expense',
            label: rowLabel(name, d?.date || ''), name: name.slice(0, 80), qty, unit, actual: null, note: '', cat,
        };
        if (!unit) row.noRate = true;
        if (d) row.day = d.day;
        if (it) { row.rateId = it.id; if (it.noRc) row.noRc = true; }
        rows.push(row);
    };

    // 식사
    const meals = activeOf(rates, 'meal');
    list.forEach((d, i) => {
        const lunch = d?.meals?.lunch;
        const used = new Set<string>();
        if (lunch) {
            const it = meals.find((m) => m.keywords.length && matches(m, text(lunch)) && fits(m, i))
                || meals.find((m) => !m.keywords.length && hasRegion(m) && fits(m, i)) || meals.find((m) => !m.keywords.length && !hasRegion(m));
            if (it) { used.add(it.id); add(i, 'meal', nm(it, 'Өдрийн хоол'), people(it), it.price, it); }
            else add(i, 'meal', 'Өдрийн хоол', travelers, 0);
        }
        const rest = [text(d?.meals?.breakfast), text(d?.meals?.dinner), dayText(d)].join(' ');
        meals.filter((m) => m.keywords.length && !used.has(m.id) && matches(m, rest) && fits(m, i)).forEach((it) => add(i, 'meal', nm(it, 'Хоол'), people(it), it.price, it));
    });
    // 입장료 · 체험
    const entries = [...activeOf(rates, 'entry'), ...activeOf(rates, 'activity')].filter((it) => it.keywords.length);
    list.forEach((d, i) => {
        const t = dayText(d);
        entries.filter((it) => matches(it, t) && fits(it, i)).forEach((it) =>
            add(i, it.cat as ExtraCat, nm(it, it.cat === 'entry' ? 'Тасалбар' : 'Үйл ажиллагаа'), people(it), it.price, it));
    });
    // 숙박
    const stays = activeOf(rates, 'stay');
    list.forEach((d, i) => {
        const acc = d?.accommodation;
        const accName = str(acc?.name, 60) || str(acc?.location, 60);
        if (!acc || !accName) return;
        const it = stays.find((x) => x.hotelId && acc.id && x.hotelId === String(acc.id)) || stays.find((x) => x.keywords.length && matches(x, accName));
        const rooms = Number(acc.roomCount) > 0 ? Number(acc.roomCount) : 1;
        add(i, 'stay', it ? nm(it, 'Байр') : HANGUL.test(accName) ? 'Байр' : accName, it?.per === 'team' ? 1 : rooms, it ? it.price : 0, it);
    });
    // 공통 항목 — 모든 투어(또는 찾을 말이 일정에 있는 투어 · 최소 일수 이상)에 투어 조건대로 계산
    const others = activeOf(rates, 'other');
    others.forEach((it) => {
        if (it.minDays && dayCount < it.minDays) return;
        // 찾을 말이 있으면 그 말이 나오는 날만(투어 전체 항목은 하루라도 있으면 한 번)
        const hitDays = calendar.map((_, i) => ((!it.keywords.length || matches(it, dayText(list[i]))) && fits(it, i) ? i : -1)).filter((i) => i >= 0);
        if (!hitDays.length) return;
        const basis = it.basis || 'once';
        const name = nm(it, 'Бусад');
        if (basis === 'day' || basis === 'personDay' || basis === 'night') {
            // 1박마다 = 마지막 날 빼고
            const usable = hitDays.filter((i) => basis !== 'night' || i < dayCount - 1);
            const each = basis === 'personDay' ? people(it) : 1;
            if (!usable.length) return;
            if (it.split) usable.forEach((i) => add(i, 'other', name, each, it.price, it));
            else add(null, 'other', name, each * usable.length, it.price, it);
            return;
        }
        add(null, 'other', name, basis === 'person' ? people(it) : 1, it.price, it);
    });
    if (!others.length) add(null, 'other', 'Ус', 1, 0);
    // 연료
    const fuels = activeOf(rates, 'fuel');
    let fuelRows = 0;
    list.forEach((d, i) => {
        const it = fuels.find((f) => f.keywords.length && matches(f, dayText(d))) || fuels.find((f) => !f.keywords.length);
        if (!it) return;
        fuelRows++;
        const name = nm(it, 'Шатахуун');
        if (it.price > 0 || it.fixed) add(i, 'fuel', name, 1, it.price, it);
        else add(i, 'fuel', name, it.liters || 1, it.liters ? rates.fuelPerLiter : 0, it);
    });
    if (!fuelRows) add(null, 'fuel', 'Шатахуун (бензин)', 1, 0);
    // 인건비 — 가이드 겸 기사(한 사람) = 한 줄, 아니면 가이드 + 기사 두 줄 (2026-12-28 오너 「Гажо = 가이드 겸 기사」)
    const staff = activeOf(rates, 'staff');
    const combo = staff.find((x) => x.role === 'guide_driver');
    if (setup === 'combo' && combo) add(null, 'staff', nm(combo, 'Гажо'), wageDays(combo), combo.price, combo);
    else {
        const guide = staff.find((x) => (x.role || 'guide') === 'guide');
        const driver = staff.find((x) => x.role === 'driver');
        add(null, 'staff', guide ? nm(guide, 'Хөтөч') : 'Хөтөч', wageDays(guide), guide?.price || 0, guide);
        add(null, 'staff', driver ? nm(driver, 'Жолооч') : 'Жолооч', wageDays(driver), driver?.price || 0, driver);
    }

    const result: Settlement = { ...s, title: str(reservation?.product_name, 120), rows: rows.slice(0, MAX_ROWS), guideName };
    return { ...result, advance: totalsOf(result).plan };
};
