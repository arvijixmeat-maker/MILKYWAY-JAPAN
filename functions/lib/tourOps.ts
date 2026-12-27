/**
 * 예약별 현장 배정(차량 · 기사 · 공항 픽업)과 잔금 수금 기록 — 관리자 전용 데이터 (2026-12-11, 개선 계획 8번).
 *
 * reservations 표에 칸을 더하지 않고 따로 둔 이유: reservations 는 drizzle `select()` 로 모든 칸을 읽어서,
 * 운영에서 /api/migrate-db 를 열기 전에 칸이 없으면 예약 조회가 통째로 실패한다(quote_tracking 과 같은 이유).
 * contract_data 에도 넣지 않음: 고객 계약서 화면 · 제출이 그 JSON 을 통째로 읽고 쓴다.
 * 이 표가 없어도(마이그레이션 전) 예약 화면은 그대로 동작하고 배정 기능만 안내가 뜬다.
 *
 * 차량 · 기사 목록 자체는 settings 의 `private_ops_fleet`(관리자만 읽음 — 기사 전화번호).
 */

export const TOUR_OPS_TABLE_SQL = `
    CREATE TABLE IF NOT EXISTS tour_ops (
        reservation_id TEXT PRIMARY KEY,
        vehicle_id TEXT,
        driver_id TEXT,
        pickup_at TEXT,
        flight_no TEXT,
        note TEXT,
        balance_by TEXT,
        balance_role TEXT,
        balance_at TEXT,
        updated_at TEXT,
        deposit_due TEXT,
        dropoff TEXT
    )
`;

/**
 * 나중에 더한 칸 — 이미 만들어진 운영 표에는 /api/migrate-db 가 ALTER 로 붙인다.
 * deposit_due: 예약금 입금 기한(「YYYY-MM-DD」, 담당자가 적음 — 정해진 규칙 없음). 수금 체크보드(2026-12-12).
 * dropoff: 마지막 날 샌딩 장소(공항 · 호텔 등). 예약 진행 「현장 준비」(2026-12-27).
 */
export const TOUR_OPS_ADDED_COLUMNS = ['deposit_due TEXT', 'dropoff TEXT'];

export interface TourOps {
    reservationId: string;
    vehicleId: string;
    driverId: string;
    /** 공항 픽업 시각 「YYYY-MM-DDTHH:MM」(현지 시각, 비면 계약서의 도착 항공편) */
    pickupAt: string;
    flightNo: string;
    note: string;
    /** 잔금(현지 현금)을 받은 사람 이름 · 역할(guide | driver | office | other) · 받은 날 */
    balanceBy: string;
    balanceRole: string;
    balanceAt: string;
    /** 예약금 입금 기한 「YYYY-MM-DD」(비면 기한 없음) */
    depositDue: string;
    /** 마지막 날 샌딩 장소 */
    dropoff: string;
    updatedAt: string;
}

/** 칸 이름(화면) → 표의 칸 · 최대 길이 */
const FIELDS: Record<Exclude<keyof TourOps, 'reservationId' | 'updatedAt'>, [string, number]> = {
    vehicleId: ['vehicle_id', 80],
    driverId: ['driver_id', 80],
    pickupAt: ['pickup_at', 20],
    flightNo: ['flight_no', 40],
    note: ['note', 2000],
    balanceBy: ['balance_by', 80],
    balanceRole: ['balance_role', 20],
    balanceAt: ['balance_at', 20],
    depositDue: ['deposit_due', 10],
    dropoff: ['dropoff', 200],
};

export const isMissingTable = (e: unknown) => /no such table/i.test(e instanceof Error ? e.message : String(e));
/** 마이그레이션 전이라 나중에 더한 칸(deposit_due 등)이 없을 때 */
const isMissingColumn = (e: unknown) => /no such column|has no column named/i.test(e instanceof Error ? e.message : String(e));

const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v));

export const rowToOps = (row: Record<string, unknown>): TourOps => ({
    reservationId: str(row.reservation_id),
    vehicleId: str(row.vehicle_id),
    driverId: str(row.driver_id),
    pickupAt: str(row.pickup_at),
    flightNo: str(row.flight_no),
    note: str(row.note),
    balanceBy: str(row.balance_by),
    balanceRole: str(row.balance_role),
    balanceAt: str(row.balance_at),
    depositDue: str(row.deposit_due),
    dropoff: str(row.dropoff),
    updatedAt: str(row.updated_at),
});

/** 모든 예약의 배정. 표가 없으면 null(마이그레이션 전). */
export const listTourOps = async (db: D1Database): Promise<TourOps[] | null> => {
    try {
        const res = await db.prepare('SELECT * FROM tour_ops').all();
        return ((res.results || []) as Record<string, unknown>[]).map(rowToOps);
    } catch (e) {
        if (isMissingTable(e)) return null;
        throw e;
    }
};

/** 보낸 칸만 바꿔 저장(없으면 새로). 표나 보낸 칸이 아직 없으면(마이그레이션 전) null. */
export const saveTourOps = async (db: D1Database, reservationId: string, patch: Record<string, unknown>): Promise<TourOps | null> => {
    const cols: string[] = [];
    const vals: string[] = [];
    for (const [key, [col, max]] of Object.entries(FIELDS)) {
        if (!(key in patch)) continue;
        cols.push(col);
        vals.push(str(patch[key]).trim().slice(0, max));
    }
    const now = new Date().toISOString();
    try {
        const insertCols = ['reservation_id', ...cols, 'updated_at'];
        const sql = `INSERT INTO tour_ops (${insertCols.join(', ')}) VALUES (${insertCols.map(() => '?').join(', ')})
            ON CONFLICT(reservation_id) DO UPDATE SET ${[...cols, 'updated_at'].map(c => `${c} = excluded.${c}`).join(', ')}`;
        await db.prepare(sql).bind(reservationId, ...vals, now).run();
        const row = await db.prepare('SELECT * FROM tour_ops WHERE reservation_id = ?').bind(reservationId).first();
        return row ? rowToOps(row as Record<string, unknown>) : null;
    } catch (e) {
        if (isMissingTable(e) || isMissingColumn(e)) return null;
        throw e;
    }
};

/**
 * 고객에게 돌려주는 계약 정보에서 현장 배정 칸(차량 · 기사 이름 · 기사 전화)을 뺀다.
 * contract_data.vehicle 은 관리자 가이드 인쇄본용 — 고객 화면은 쓰지 않는다.
 */
export const stripOpsFromContract = <T,>(cd: T): T => {
    if (!cd || typeof cd !== 'object' || Array.isArray(cd)) return cd;
    const { vehicle: _vehicle, ...rest } = cd as Record<string, unknown>;
    return rest as T;
};
