/**
 * 현장 배정(차량 · 기사 · 가이드 · 공항 픽업) 공용 데이터 — 숙소배정 화면의 「날짜별 배정」 · 「차량 · 기사」 탭과
 * 예약별 입력칸이 같이 쓴다 (2026-12-11, 관리자 개선 계획 8번).
 *
 * - 차량 · 기사 목록: settings `private_ops_fleet`(JSON, 관리자만 읽음 — 기사 전화번호). 마이그레이션 없음.
 * - 예약별 배정: `tour_ops` 표(`/api/tour-ops`, functions/lib/tourOps.ts). 표가 없으면 ready=false.
 * - 가이드: 예전처럼 예약의 assignedGuide(가이드 관리의 id 포함).
 */
import { api } from '../../../lib/api';

export const FLEET_KEY = 'private_ops_fleet';

export interface OpsVehicle {
    id: string;
    /** 차종 — 오너가 직접 적음(푸르공 · 스타렉스 · 알파드 …) */
    type: string;
    plate: string;
    seats?: number;
    memo?: string;
    /** 숨김 = 고르기에서만 빠짐(이미 배정한 예약은 그대로) */
    hidden?: boolean;
}
export interface OpsDriver {
    id: string;
    name: string;
    phone: string;
    memo?: string;
    hidden?: boolean;
}
export interface OpsFleet { vehicles: OpsVehicle[]; drivers: OpsDriver[] }

export interface TourOps {
    reservationId: string;
    vehicleId: string;
    driverId: string;
    pickupAt: string;
    flightNo: string;
    note: string;
    balanceBy: string;
    balanceRole: string;
    balanceAt: string;
    /** 예약금 입금 기한 「YYYY-MM-DD」(수금 체크보드) */
    depositDue: string;
    /** 마지막 날 샌딩 장소 */
    dropoff: string;
    updatedAt: string;
}
export type TourOpsPatch = Partial<Omit<TourOps, 'reservationId' | 'updatedAt'>>;

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

export const parseFleet = (value: unknown): OpsFleet => {
    let raw: any = value;
    if (typeof raw === 'string') {
        try { raw = JSON.parse(raw); } catch { raw = null; }
    }
    return {
        vehicles: arr<OpsVehicle>(raw?.vehicles).filter((v) => v && v.id),
        drivers: arr<OpsDriver>(raw?.drivers).filter((d) => d && d.id),
    };
};

export const loadFleet = async (): Promise<OpsFleet> => {
    const res: any = await api.settings.get(FLEET_KEY);
    return parseFleet(res?.value);
};

/**
 * 차량 · 기사 하나를 저장(같은 id 면 바꾸고, 없으면 덧붙임) 또는 지움.
 * 다른 화면에서 동시에 고친 것을 덮어쓰지 않게 최신 목록을 다시 읽어 그 하나만 바꾼다.
 */
export async function saveFleetItem(kind: 'vehicles', item: OpsVehicle | { id: string; remove: true }): Promise<OpsFleet>;
export async function saveFleetItem(kind: 'drivers', item: OpsDriver | { id: string; remove: true }): Promise<OpsFleet>;
export async function saveFleetItem(kind: keyof OpsFleet, item: any): Promise<OpsFleet> {
    const latest = await loadFleet();
    const list: any[] = latest[kind];
    const next = 'remove' in item
        ? list.filter((x) => x.id !== item.id)
        : list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
    const fleet = { ...latest, [kind]: next } as OpsFleet;
    await api.settings.save(FLEET_KEY, JSON.stringify(fleet));
    return fleet;
}

export const newFleetId = (prefix: 'v' | 'd') => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const vehicleLabel = (v?: OpsVehicle | null) => (v ? [v.type, v.plate].map((s) => (s || '').trim()).filter(Boolean).join(' ') || '이름 없는 차량' : '');
export const driverLabel = (d?: OpsDriver | null) => (d ? (d.name || '').trim() || '이름 없는 기사' : '');

/** 모든 예약의 배정 — ready=false 면 /api/migrate-db 전 */
export const loadTourOps = async (): Promise<{ ready: boolean; dropoffReady: boolean; map: Map<string, TourOps> }> => {
    const res: any = await api.tourOps.list();
    const map = new Map<string, TourOps>();
    for (const it of arr<TourOps>(res?.items)) if (it?.reservationId) map.set(it.reservationId, it);
    return { ready: res?.ready !== false, dropoffReady: res?.dropoffReady === true, map };
};

export const saveTourOps = async (reservationId: string, patch: TourOpsPatch): Promise<TourOps> =>
    api.tourOps.save(reservationId, patch as Record<string, string>);

// ── 날짜 ──

/** 「YYYY-MM-DD」(로컬). 읽을 수 없으면 '' */
export const dayKey = (value?: string | null): string => {
    if (!value) return '';
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value));
    if (m) return `${m[1]}-${m[2]}-${m[3]}`;
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const todayDayKey = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
/** 오늘부터 출발일까지 남은 날 수(오늘 출발 = 0, 지난 출발은 음수). 날짜가 없으면 null */
export const daysUntil = (start?: string | null): number | null => {
    const k = dayKey(start);
    if (!k) return null;
    const [y, m, d] = k.split('-').map(Number);
    const t = new Date();
    const today = Date.UTC(t.getFullYear(), t.getMonth(), t.getDate());
    return Math.round((Date.UTC(y, m - 1, d) - today) / 86400000);
};

// ── 겹침 ──

export interface OpsTrip {
    id: string;
    label: string;
    start: string; // YYYY-MM-DD
    end: string;
    vehicleId?: string;
    driverId?: string;
    guideKey?: string;
}
export interface OpsConflict { kind: 'vehicle' | 'driver' | 'guide'; other: OpsTrip }

/**
 * 같은 차량 · 기사 · 가이드가 날짜가 겹치는 두 예약에 들어간 경우. 출발일 = 앞 팀 귀국일은
 * 하루가 겹치므로 경고(공항에서 바로 다음 팀을 받는 경우도 확인이 필요해서).
 */
export const findConflicts = (trips: OpsTrip[]): Map<string, OpsConflict[]> => {
    const out = new Map<string, OpsConflict[]>();
    const add = (id: string, c: OpsConflict) => out.set(id, [...(out.get(id) || []), c]);
    const valid = trips.filter((t) => t.start);
    for (let i = 0; i < valid.length; i++) {
        for (let j = i + 1; j < valid.length; j++) {
            const a = valid[i], b = valid[j];
            const aEnd = a.end || a.start, bEnd = b.end || b.start;
            if (a.start > bEnd || b.start > aEnd) continue;
            for (const kind of ['vehicle', 'driver', 'guide'] as const) {
                const ka = kind === 'vehicle' ? a.vehicleId : kind === 'driver' ? a.driverId : a.guideKey;
                const kb = kind === 'vehicle' ? b.vehicleId : kind === 'driver' ? b.driverId : b.guideKey;
                if (ka && kb && ka === kb) { add(a.id, { kind, other: b }); add(b.id, { kind, other: a }); }
            }
        }
    }
    return out;
};

export const CONFLICT_LABEL: Record<OpsConflict['kind'], string> = { vehicle: '차량', driver: '기사', guide: '가이드' };

/** 가이드를 겹침 비교용 키로 — 가이드 관리 id, 없으면(직접 적은 이름) 이름 */
export const guideKeyOf = (g?: { id?: string; name?: string } | null) => (g?.id ? `id:${g.id}` : g?.name?.trim() ? `nm:${g.name.trim()}` : '');
