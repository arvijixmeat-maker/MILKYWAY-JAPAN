import type { DayInfoContent } from '../../../../types/product';
import routeText from './routeText.json';
import mapPlaces from './mapPlaces.json';
import { MAP_DESTINATIONS } from '../mapDestinations';
import type { RouteStop } from './routeBlocks';

/**
 * 일정 탭의 일차로 만드는 루트(고비 · 중앙몽골 공통 상세페이지의 「03 루트」 자리 — registry 의 autoRoute).
 *   목록: 일차마다 한 줄 — 「N日目」 · 이름(일차 제목 → 장면 지역명) · 이동 시간 · 설명
 *         설명 = 장면의 시안 루트 문장(그 상품 시안의 루트 목록 글 우선). 일차 「요약」 을 장면 한 줄 소개와 다르게 고쳐 썼으면 그 글.
 *         (장면을 고르면 요약에 한 줄 소개가 미리 들어가므로, 손대지 않은 요약은 「안 고친 것」으로 본다)
 *   지도: 일차의 장소(장면 지점 → 장면 지역명 → 일차 제목에 든 지명)를 public/designs/mongolia-map.html 의 GAZETTEER 좌표로 찍는다.
 *         같은 곳은 동그라미 하나(번호 「1・5」), 지명을 모르는 일차(노마딕 쇼 등)는 목록에만.
 * 시안 글을 새로 지어내지 않는다 — 장면 기본 설명은 시안의 루트 목록(routeText.json) 문장 그대로(「3泊4日の」 같은 기간만 뺌).
 */

/** 장면 정보 중 루트에 쓰는 것 (scenes/types 의 SceneMeta 일부) */
export interface RouteSceneInfo { place?: string; region: string; subtitle: string }

type TextKey = keyof typeof routeText;
/**
 * 장면 → 시안 루트 목록의 같은 장소 줄(시안마다 몇 번째 줄인지). 상품 시안(prefer)의 줄이 있으면 그것, 없으면 맨 앞에 적은 것.
 * 예: 테를지 — 중앙몽골 공통 「…ホルホグの夕食…」, 고비 공통 「…乗馬トレッキングで草原の一日…」
 */
type Lines = Partial<Record<TextKey, number>>;
const UB: Lines = { centralcommon: 0, gobi: 0, milky3: 0 };
const ELSEN: Lines = { centralcommon: 2, milky3: 1 };
const TERELJ: Lines = { centralcommon: 3, gobi: 7, milky3: 2 };
const AIRPORT: Lines = { centralcommon: 4, gobi: 8, milky3: 3 };
const SCENE_DESC: Record<string, Lines> = {
    'central-ulaanbaatar': UB,
    'milky3-ub-arrival': UB,
    'central-tsenkher': { centralcommon: 1 },
    'central-elsen': ELSEN,
    'milky3-elsen': ELSEN,
    'central-terelj': TERELJ,
    'milky3-terelj': TERELJ,
    'central-airport': AIRPORT,
    'milky3-departure': AIRPORT,
    'gobi-baga-gazriin': { gobi: 1 },
    'gobi-ikh-gazriin': { gobi: 2 },
    'gobi-yolyn-am': { gobi: 3 },
    'gobi-khongoryn-els': { gobi: 4 },
    'gobi-bayanzag': { gobi: 5 },
    'gobi-tsagaan-suvarga': { gobi: 6 },
};
/** 「4泊5日の旅を締めくくります」 → 「旅を締めくくります」 (상품마다 기간이 다름) */
const stripDuration = (s: string) => s.replace(/[0-9０-９]+泊[0-9０-９]+日の/g, '');

/** 도착(첫날) · 출발(마지막 날) 글 — 다른 날에 쓰면 틀린 말(고비 투어가 출발 전날 UB 로 돌아오는 날 「空港でガイドと合流」) */
const FIRST_DAY_ONLY = new Set(['central-ulaanbaatar', 'milky3-ub-arrival']);
const LAST_DAY_ONLY = new Set(['central-airport', 'milky3-departure']);

export function sceneRouteDesc(sceneId: string | undefined, pos: { first: boolean; last: boolean } = { first: true, last: true }, prefer?: TextKey): string {
    const lines = sceneId ? SCENE_DESC[sceneId] : undefined;
    if (!lines) return '';
    if ((FIRST_DAY_ONLY.has(sceneId!) && !pos.first) || (LAST_DAY_ONLY.has(sceneId!) && !pos.last)) return '';
    const key = prefer && lines[prefer] !== undefined ? prefer : (Object.keys(lines)[0] as TextKey);
    return stripDuration(routeText[key].stops[lines[key]!]?.desc ?? '');
}

/* ── 장소 → 경도 · 위도 ── */
const norm = (s: string) => s.replace(/[（(][^）)]*[）)]/g, '').replace(/[\s·・,、=＝\-－]/g, '').toLowerCase();
const GAZ = mapPlaces as unknown as Record<string, [number, number]>;
const gazOf = (ko: string) => GAZ[ko] ?? GAZ[ko.replace(/\s+/g, '')];
const PLACES = [
    ...Object.entries(GAZ).map(([k, v]) => ({ k: norm(k), lonLat: v })),
    // 관리자 여행지 목록의 일본어 표기(「ムルン」 「オンギ寺院」 …)도 같은 좌표로
    ...MAP_DESTINATIONS.flatMap((d) => { const v = gazOf(d.ko); return v ? [{ k: norm(d.ja), lonLat: v }] : []; }),
];
const exact = new Map(PLACES.map((p) => [p.k, p.lonLat]));

/**
 * 이름에 든 지명 → 좌표. 정확히 같은 이름이 먼저, 아니면 글 안에 든 지명 중 가장 뒤에 나오는 것(「ウランバートル → テレルジ」 = 도착지),
 * 같은 자리면 긴 것. 두 글자 지명(「ゴビ」 등)은 글 전체가 그 이름일 때만.
 */
export function lonLatOf(name: string | undefined): [number, number] | null {
    const k = norm(name ?? '');
    if (!k) return null;
    const hit = exact.get(k);
    if (hit) return hit;
    let best: { end: number; len: number; lonLat: [number, number] } | null = null;
    for (const p of PLACES) {
        if (p.k.length < 3) continue;
        const i = k.lastIndexOf(p.k);
        if (i < 0) continue;
        const end = i + p.k.length;
        if (!best || end > best.end || (end === best.end && p.k.length > best.len)) best = { end, len: p.k.length, lonLat: p.lonLat };
    }
    return best?.lonLat ?? null;
}

/**
 * 경도 · 위도 → 시안 지도(760×450) 좌표. 시안 지도의 경위선(경도 85〜120 · 위도 40 · 45 · 50)에 맞춘 식으로,
 * 몽골 윤곽 꼭짓점(Natural Earth 50m) 전체에서 오차 0.3px 이내를 확인함.
 */
const CX = [399.84735, 222.23642, -8.14047, -0.36608, -40.76203, 0.01263, -0.01617, 0.06226, -0.60469];
const CY = [221.15737, -5.55898, -326.02989, -13.91287, 1.02723, 0.49553, 2.56605, 0.00077, -0.0038];
export function project([lon, lat]: [number, number]): [number, number] {
    const u = (lon - 105) / 10;
    const v = (lat - 47) / 10;
    const t = [1, u, v, u * u, u * v, v * v, u * u * v, u * v * v, u * u * u];
    return [t.reduce((s, x, i) => s + x * CX[i], 0), t.reduce((s, x, i) => s + x * CY[i], 0)];
}

/* ── 일차 → 루트 ── */
export interface AutoMapPoint {
    /** 지도 좌표 (760×450) */
    x: number;
    y: number;
    /** 동그라미 안 번호 (같은 곳을 여러 날 — 「1・5」) */
    num: string;
    /** 지도 글자 */
    label: string;
}
export interface AutoRoute {
    stops: RouteStop[];
    points: AutoMapPoint[];
    /** 지나는 순서(일차 순, points 의 번호) — 지도 선 */
    order: number[];
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/**
 * days = 고객 화면 일차 화면과 같은 묶음 · 번호(productDetailData 의 groupItinerary). 지도에 찍히는 곳이 2곳 미만이면 null(시안 그대로).
 */
export function autoRouteFromDays(days: { info: DayInfoContent }[], sceneOf: (id: string | undefined) => RouteSceneInfo | undefined, prefer?: TextKey): AutoRoute | null {
    const stops: RouteStop[] = [];
    const located: { day: number; label: string; lonLat: [number, number] }[] = [];
    days.forEach(({ info }, i) => {
        const day = i + 1;
        const sceneId = str(info.sceneId) || undefined;
        const scene = sceneOf(sceneId);
        const title = str(info.title);
        const name = title || scene?.region || '';
        // 요약을 장면 한 줄 소개와 다르게 고쳐 썼으면 그 글, 아니면 시안 루트 문장 → 한 줄 소개
        const summary = str(info.description);
        const edited = summary && summary !== str(scene?.subtitle) ? summary : '';
        stops.push({
            day: `${day}日目`,
            name,
            desc: edited || sceneRouteDesc(sceneId, { first: i === 0, last: i === days.length - 1 }, prefer) || summary || scene?.subtitle || '',
            move: str(info.moveTime),
        });
        const lonLat = lonLatOf(scene?.place) ?? lonLatOf(scene?.region) ?? lonLatOf(title);
        if (lonLat) located.push({ day, label: name, lonLat });
    });
    // 같은 곳(좌표가 같음)은 동그라미 하나
    const points: (AutoMapPoint & { key: string })[] = [];
    const order: number[] = [];
    for (const l of located) {
        const key = l.lonLat.join(',');
        let at = points.findIndex((p) => p.key === key);
        if (at >= 0) {
            if (!points[at].num.split('・').includes(String(l.day))) points[at].num += `・${l.day}`;
        } else {
            const [x, y] = project(l.lonLat);
            at = points.push({ key, x, y, num: String(l.day), label: l.label }) - 1;
        }
        if (order[order.length - 1] !== at) order.push(at);
    }
    if (points.length < 2) return null;
    return { stops, points: points.map((p) => ({ x: p.x, y: p.y, num: p.num, label: p.label })), order };
}
