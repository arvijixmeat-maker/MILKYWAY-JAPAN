/**
 * 가이드 프로필의 일본어 능력 등급 · 역할 · 차량 (2026-12-12 오너 요청).
 * 저장 칸(guides): jlpt_level · guide_role · has_vehicle · vehicle_model · vehicle_seats · vehicle_photos — migrate-db 가 추가한다.
 * 가이드 겸 기사는 자기 차를 운전한다 — 등록 화면에서 차종 · 차량 사진(1장 이상)이 필수(오너 요청 2026-12-12).
 * 화면 쪽 같은 값과 이름은 src/lib/guideProfile.ts.
 */

/** JLPT(日本語能力試験) N1~N5, 'none' = 자격 없음 */
export const JLPT_LEVELS = ['N1', 'N2', 'N3', 'N4', 'N5', 'none'] as const;
export type JlptLevel = (typeof JLPT_LEVELS)[number];

/** 'guide' = 가이드만, 'guide_driver' = 가이드 겸 기사 */
export const GUIDE_ROLES = ['guide', 'guide_driver'] as const;
export type GuideRole = (typeof GUIDE_ROLES)[number];

export const isJlpt = (v: unknown): v is JlptLevel => typeof v === 'string' && (JLPT_LEVELS as readonly string[]).includes(v);
export const isGuideRole = (v: unknown): v is GuideRole => typeof v === 'string' && (GUIDE_ROLES as readonly string[]).includes(v);

export interface GuideProfileFields {
    jlptLevel: JlptLevel | '';
    guideRole: GuideRole;
    /** 가이드 겸 기사일 때만: 1 = 자기 차 있음, 0 = 없음, null = 모름/해당 없음 */
    hasVehicle: 0 | 1 | null;
    vehicleModel: string;
    vehicleSeats: number;
    /** 차량 사진 주소(/api/images/… 또는 관리자가 올린 주소) */
    vehiclePhotos: string[];
}

export const MAX_VEHICLE_PHOTOS = 3;

const photoList = (v: unknown): string[] => {
    let arr: unknown = v;
    if (typeof v === 'string') { try { arr = JSON.parse(v); } catch { arr = []; } }
    return Array.isArray(arr)
        ? arr.filter((x): x is string => typeof x === 'string' && /^(\/api\/images\/|https:\/\/)/.test(x)).map((x) => x.slice(0, 500)).slice(0, MAX_VEHICLE_PHOTOS)
        : [];
};

/** 폼 · JSON 어느 쪽 값이든 받아 저장할 모양으로. 기사가 아니면 차량 칸은 비운다. */
export function readGuideProfile(data: Record<string, unknown>): GuideProfileFields {
    const jlpt = String(data.jlpt_level ?? data.jlptLevel ?? '').trim();
    const role = String(data.guide_role ?? data.guideRole ?? '').trim();
    const guideRole: GuideRole = isGuideRole(role) ? role : 'guide';
    const rawHas = data.has_vehicle ?? data.hasVehicle;
    const driver = guideRole === 'guide_driver';
    // 가이드 겸 기사 = 자기 차로 운전. 관리자가 「없음」을 명시한 경우만 0
    const has = !driver ? null
        : rawHas === false || rawHas === 0 || rawHas === '0' || rawHas === 'no' || rawHas === 'false' ? 0 : 1;
    const model = typeof (data.vehicle_model ?? data.vehicleModel) === 'string' ? String(data.vehicle_model ?? data.vehicleModel).trim().slice(0, 80) : '';
    const seats = Math.max(0, Math.min(60, Math.floor(Number(data.vehicle_seats ?? data.vehicleSeats) || 0)));
    return {
        jlptLevel: isJlpt(jlpt) ? jlpt : '',
        guideRole,
        hasVehicle: has,
        vehicleModel: driver && has === 1 ? model : '',
        vehicleSeats: driver && has === 1 ? seats : 0,
        vehiclePhotos: driver && has === 1 ? photoList(data.vehicle_photos ?? data.vehiclePhotos) : [],
    };
}

export const JLPT_LABEL_JA: Record<JlptLevel, string> = { N1: 'N1', N2: 'N2', N3: 'N3', N4: 'N4', N5: 'N5', none: '資格なし' };

/** 관리자 메일 · 표가 없을 때 소개글에 붙이는 한 줄(일본어) */
export function guideProfileLineJa(p: GuideProfileFields): string {
    const parts = [
        `日本語: ${p.jlptLevel ? JLPT_LABEL_JA[p.jlptLevel] : '未入力'}`,
        p.guideRole === 'guide_driver' ? 'ガイド兼ドライバー' : 'ガイドのみ',
    ];
    if (p.guideRole === 'guide_driver') {
        parts.push(p.hasVehicle === 0
            ? '自分の車なし'
            : `車両: ${[p.vehicleModel || '車種未入力', p.vehicleSeats ? `お客様${p.vehicleSeats}名まで` : '', `写真${p.vehiclePhotos.length}枚`].filter(Boolean).join('・')}`);
    }
    return parts.join(' / ');
}

/** guides 표에 새 칸이 아직 없을 때(migrate-db 전) */
export const isMissingColumn = (e: unknown) => /no such column|has no column named/i.test(e instanceof Error ? e.message : String(e));
