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
}

export interface SettlePhoto { id: string; key: string; type: string; at: string }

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
}

export const MAX_ROWS = 80;
export const MAX_PHOTOS = 20;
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
    return row;
};

export const emptySettlement = (reservationId: string): Settlement => ({
    reservationId, status: 'editing', title: '', advance: 0, rows: [], guideNote: '', returned: false, photos: [],
    adminNote: '', guideName: '', createdAt: '', updatedAt: '', submittedAt: '', approvedAt: '',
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
        returned: next.returned, photos: next.photos, adminNote: next.adminNote,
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
    photos: s.photos.map((p) => ({ id: p.id, at: p.at })),
    updatedAt: s.updatedAt,
    submittedAt: s.submittedAt,
    approvedAt: s.approvedAt,
    saved: !!s.createdAt,
});

const mmdd = (date: string) => (/^\d{4}-\d{2}-\d{2}/.test(date) ? `${date.slice(5, 7)}/${date.slice(8, 10)}` : '');
const addDays = (date: string, n: number) => {
    if (!/^\d{4}-\d{2}-\d{2}/.test(date)) return '';
    const d = new Date(`${date.slice(0, 10)}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
};

/**
 * 일정 · 숙소로 만든 정산서 초안(저장하지 않음) — 숙박(일차마다), 昼食(점심이 있는 날), 가이드 일당, 燃料, 水.
 * 단가는 비워 둔다(담당자가 적음).
 */
export const draftFromItinerary = (reservation: any, days: any[], guideName: string): Settlement => {
    const s = emptySettlement(str(reservation?.id, 80));
    const start = str(reservation?.start_date, 10);
    const travelers = Math.max(1, Number(reservation?.travelers) || 1);
    const dayLabel = (d: any, i: number) => mmdd(str(d?.date, 10)) || mmdd(addDays(start, i)) || `${Number(d?.day) || i + 1}日目`;
    const rows: SettleRow[] = [];
    let n = 0;
    const add = (kind: SettleKind, label: string, qty: number) => rows.push({ id: `a${++n}`, kind, label, qty, unit: 0, actual: null, note: '' });
    (days || []).forEach((d: any, i: number) => {
        const lunch = d?.meals?.lunch;
        if (lunch) add('expense', `${dayLabel(d, i)} 昼食`, travelers + 1);
    });
    add('expense', '燃料（ガソリン）', 1);
    add('expense', '水', 1);
    (days || []).forEach((d: any, i: number) => {
        const acc = d?.accommodation;
        const name = str(acc?.name, 60) || str(acc?.location, 60);
        if (acc && name) add('stay', `${dayLabel(d, i)} ${name}`, Number(acc.roomCount) > 0 ? Number(acc.roomCount) : 1);
    });
    const dayCount = (days || []).length || 1;
    add('guide', `ガイド日当（${dayCount}日）`, dayCount);
    add('guide', `ドライバー日当（${dayCount}日）`, dayCount);
    return {
        ...s,
        title: str(reservation?.product_name, 120),
        rows,
        guideName,
    };
};
