/**
 * 가이드의 일본어 능력(JLPT) 등급 · 역할(가이드만 / 가이드 겸 기사) · 차량 — 화면 공용.
 * 저장 칸 · 서버 쪽 확인은 functions/lib/guideProfile.ts (guides.jlpt_level · guide_role · has_vehicle · vehicle_model · vehicle_seats · vehicle_photos).
 * 가이드 겸 기사 = 자기 차로 운전(차종 · 차량 사진 1장 이상 필수, 2026-12-12 오너 요청).
 */

export const JLPT_LEVELS = ['N1', 'N2', 'N3', 'N4', 'N5', 'none'] as const;
export type JlptLevel = (typeof JLPT_LEVELS)[number];
export type GuideRole = 'guide' | 'guide_driver';

/** 등록 화면(일본어) 칩 이름 */
export const JLPT_LABEL_JA: Record<JlptLevel, string> = { N1: 'N1', N2: 'N2', N3: 'N3', N4: 'N4', N5: 'N5', none: '資格なし' };
/** 어드민(한국어) 이름 */
export const JLPT_LABEL_KO: Record<JlptLevel, string> = { N1: 'N1', N2: 'N2', N3: 'N3', N4: 'N4', N5: 'N5', none: '자격 없음' };
export const ROLE_LABEL_KO: Record<GuideRole, string> = { guide: '가이드', guide_driver: '가이드 겸 기사' };

export interface GuideProfile {
    jlptLevel: JlptLevel | '';
    guideRole: GuideRole;
    hasVehicle: boolean | null;
    vehicleModel: string;
    vehicleSeats: number;
    /** 차량 사진 주소(/api/images/guides/vehicle_…) */
    vehiclePhotos: string[];
}

export const MAX_VEHICLE_PHOTOS = 3;

const isJlpt = (v: unknown): v is JlptLevel => typeof v === 'string' && (JLPT_LEVELS as readonly string[]).includes(v);

/** /api/tour-guides 한 줄(snake_case) → 화면 모양 */
type Row = Record<string, unknown> | null | undefined;

const photosOf = (v: unknown): string[] => {
    let arr: unknown = v;
    if (typeof v === 'string') { try { arr = JSON.parse(v); } catch { arr = []; } }
    return Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string' && !!x) : [];
};

export function guideProfileOf(input: unknown): GuideProfile {
    const row: Row = input && typeof input === 'object' ? (input as Record<string, unknown>) : null;
    const jlpt = row?.jlpt_level ?? row?.jlptLevel;
    const role = row?.guide_role ?? row?.guideRole;
    const has = row?.has_vehicle ?? row?.hasVehicle;
    return {
        jlptLevel: isJlpt(jlpt) ? jlpt : '',
        guideRole: role === 'guide_driver' ? 'guide_driver' : 'guide',
        hasVehicle: has === 1 || has === true ? true : has === 0 || has === false ? false : null,
        vehicleModel: String(row?.vehicle_model ?? row?.vehicleModel ?? ''),
        vehicleSeats: Number(row?.vehicle_seats ?? row?.vehicleSeats ?? 0) || 0,
        vehiclePhotos: photosOf(row?.vehicle_photos ?? row?.vehiclePhotos),
    };
}

/** 저장할 때 보내는 칸(snake_case) */
export const guideProfilePayload = (p: GuideProfile) => ({
    jlpt_level: p.jlptLevel,
    guide_role: p.guideRole,
    has_vehicle: p.guideRole === 'guide_driver' ? 1 : null,
    vehicle_model: p.guideRole === 'guide_driver' ? p.vehicleModel.trim() : '',
    vehicle_seats: p.guideRole === 'guide_driver' ? p.vehicleSeats : 0,
    vehicle_photos: p.guideRole === 'guide_driver' ? p.vehiclePhotos : [],
});

/** JLPT 숫자(N1=1 … N5=5, 없음/모름=9) — 「N2 이상」 같은 필터용 */
export const jlptRank = (lv: JlptLevel | '') => (lv && lv !== 'none' ? Number(lv.slice(1)) : 9);

/** 어드민 필터 값: 'all' | 'N1' | 'N2' | 'N3' (그 등급 이상) */
export type JlptFilter = 'all' | 'N1' | 'N2' | 'N3';
export const JLPT_FILTERS: { value: JlptFilter; label: string }[] = [
    { value: 'all', label: '전체 일본어' },
    { value: 'N1', label: 'N1' },
    { value: 'N2', label: 'N2 이상' },
    { value: 'N3', label: 'N3 이상' },
];
export const passesJlpt = (p: GuideProfile, f: JlptFilter) => f === 'all' || jlptRank(p.jlptLevel) <= Number(f.slice(1));

export type RoleFilter = 'all' | GuideRole;
export const ROLE_FILTERS: { value: RoleFilter; label: string }[] = [
    { value: 'all', label: '전체 역할' },
    { value: 'guide', label: '가이드만' },
    { value: 'guide_driver', label: '가이드 겸 기사' },
];
export const passesRole = (p: GuideProfile, f: RoleFilter) => f === 'all' || p.guideRole === f;

/** 차량 한 줄(어드민) — 가이드 겸 기사일 때만 */
export function vehicleTextKo(p: GuideProfile): string {
    if (p.guideRole !== 'guide_driver') return '';
    if (p.hasVehicle === false) return '자기 차 없음';
    if (p.hasVehicle !== true && !p.vehicleModel) return '차량 미입력';
    return [p.vehicleModel || '차종 미입력', p.vehicleSeats ? `손님 ${p.vehicleSeats}명까지` : '', p.vehiclePhotos.length ? `사진 ${p.vehiclePhotos.length}장` : '사진 없음'].filter(Boolean).join(' · ');
}

/** 고르기 목록에 붙이는 짧은 표시: 「N1 · 가이드 겸 기사(랜드크루저)」 */
export function guideTagKo(p: GuideProfile): string {
    const jlpt = p.jlptLevel ? `일본어 ${JLPT_LABEL_KO[p.jlptLevel]}` : '';
    const role = p.guideRole === 'guide_driver'
        ? `가이드 겸 기사${p.vehicleModel ? `(${p.vehicleModel})` : ''}`
        : '';
    return [jlpt, role].filter(Boolean).join(' · ');
}
