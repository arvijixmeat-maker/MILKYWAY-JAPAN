import { useEffect, useSyncExternalStore } from 'react';
import { api } from '../../../../lib/api';
import routeText from './routeText.json';
import milky3Fields from '../boards/milky3/fields.json';
import gobiFields from '../boards/gobi/fields.json';
import type { AutoMapPoint } from './autoRoute';

/**
 * 지역 루트 블록(상품관리 4차 요청 「패널 블록 분리」 3번 패널) — 지역마다 하나(중앙몽골 · 고비 · 홉스굴 · 트레킹 …).
 * 상품 「상세 정보」 탭에서 골라(여러 개 가능 — 중앙 + 고비 결합 투어) 상세페이지에 끼운다.
 * 화면 모양은 은하수 3박4일 시안의 「03 루트」 그대로(RouteCanvas): 위 사진 띠 · 영문 라벨 · 제목 · 소개 · 흰 카드(제목 · 지도 · 경유지 목록).
 *
 * 저장: settings 의 route_blocks 한 칸(RouteBlock[] JSON, id `rt-…`) — 마이그레이션 없음. 읽을 때는 `?key=route_blocks` 로 그 칸만.
 * 내장 블록(코드): 시안의 루트 그대로 「중앙몽골 · 은하수 3박4일」 · 「고비사막 대자연 투어」 — 지도는 시안의 SVG. 고칠 때는 「복제」해서 고침.
 * 상품에는 상세 블록 `{ type: 'route', content: { ids: [...] } }` 하나로 저장.
 */
export interface RouteStop {
    /** 동그라미 안 글 (예: 1日目 · 2〜3日目) */
    day: string;
    /** 경유지 이름 (민트 굵은 글) */
    name: string;
    /** 설명 */
    desc: string;
    /** 이동 시간 (예: 車で約5時間) — 비우면 안 나옴 */
    move: string;
}

export interface RouteBlock {
    /** `rt-` (관리자가 만든 것) 또는 `route-` (코드에 내장) */
    id: string;
    /** 관리자에게 보이는 이름 (한국어) */
    name: string;
    /** 분류 (한국어, 고르기 탭) */
    group: string;
    /* ── 고객 화면 (일본어) ── */
    /** 맨 위 작은 영문 라벨 (예: CENTRAL MONGOLIA ROUTE) */
    label: string;
    /** 큰 제목 — 줄을 바꾸면 화면에서도 바뀜 */
    title: string;
    /** 지역 소개 2〜3문장 */
    intro: string;
    /** 휴대폰에서만 다른 소개 글(내장 시안 루트 — 시안의 휴대폰 보드 문구) */
    introMobile?: string;
    /** 위 사진 띠 */
    photo: string;
    photoAlt: string;
    /** 흰 카드 제목 */
    cardTitle: string;
    /** 카드 맨 아래 작은 메모(예: ※ 상품에 따라 순서가 다름) */
    note?: string;
    /** 루트 지도 그림(올린 사진) — 있으면 이것 */
    mapImage: string;
    /** 시안 지도(SVG)를 쓰는 내장 블록 · 그 복제본 — 지도 그림을 올리면 그것이 먼저 */
    mapSvg?: RouteMapKey;
    /** 일정 탭의 일차로 그리는 지도(autoRoute.ts — 저장하지 않고 상품 화면에서 그때그때 만듦) */
    auto?: { points: AutoMapPoint[]; order: number[] };
    stops: RouteStop[];
    active: boolean;
    updatedAt?: string;
    /** 코드에 내장된 블록 — 관리 화면에서 고치지 않고 복제해서 씀 */
    builtin?: boolean;
}

/** 시안 지도(SVG) — routes/routeAssets.json 의 svg 키(scripts/extract-route-assets.mjs) */
export type RouteMapKey = 'milky3' | 'gobi';
const MAP_KEYS: RouteMapKey[] = ['milky3', 'gobi'];

export const ROUTE_PREFIX = 'rt-';
export const ROUTE_SETTING_KEY = 'route_blocks';
export const MAX_ROUTE_STOPS = 12;
export const isCustomRouteId = (id: string | undefined) => !!id && id.startsWith(ROUTE_PREFIX);

/** 상품 상세 블록 type 'route' 의 content */
export interface RouteBlockContent { ids: string[] }

type Fields = { fields: { key: string; default?: string }[] };
/** 시안 「03 루트」 그대로 — 지도 · 사진 · 글 모두 시안 값 */
const builtin = (id: string, name: string, group: string, key: RouteMapKey, fields: Fields): RouteBlock => {
    const t = routeText[key];
    return {
        id, name, group,
        label: t.label, title: t.title, intro: t.intro, introMobile: t.introMobile,
        photo: fields.fields.find((f) => f.key === t.photoKey)?.default ?? '',
        photoAlt: t.photoAlt, cardTitle: t.cardTitle, note: t.note || undefined,
        mapImage: '', mapSvg: key, stops: t.stops, active: true, builtin: true,
    };
};
export const BUILTIN_ROUTES: RouteBlock[] = [
    builtin('route-milky3-central', '중앙몽골 · 은하수 3박4일 (시안)', '중앙몽골', 'milky3', milky3Fields as Fields),
    builtin('route-gobi-signature', '고비사막 대자연 투어 (시안)', '고비사막', 'gobi', gobiFields as Fields),
];

const str = (v: unknown, max = 4000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const url = (v: unknown) => { const s = str(v, 1000); return s.startsWith('/') || /^https?:\/\//i.test(s) ? s : ''; };

/** 저장된 값을 믿지 않고 모양을 맞춘다 */
export function normalizeRoute(raw: unknown): RouteBlock | null {
    if (!raw || typeof raw !== 'object') return null;
    const r = raw as Record<string, unknown>;
    const id = str(r.id, 60);
    if (!isCustomRouteId(id)) return null;
    return {
        id,
        name: str(r.name, 80) || id,
        group: str(r.group, 40) || '복합',
        label: str(r.label, 60),
        title: str(r.title, 200),
        intro: str(r.intro, 1000),
        photo: url(r.photo),
        photoAlt: str(r.photoAlt, 120),
        cardTitle: str(r.cardTitle, 200),
        note: str(r.note, 300) || undefined,
        mapImage: url(r.mapImage),
        mapSvg: MAP_KEYS.find((k) => k === r.mapSvg),
        stops: (Array.isArray(r.stops) ? r.stops : []).slice(0, MAX_ROUTE_STOPS).flatMap((x) => {
            const s = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
            const stop = { day: str(s.day, 20), name: str(s.name, 80), desc: str(s.desc, 400), move: str(s.move, 40) };
            return stop.day || stop.name || stop.desc ? [stop] : [];
        }),
        active: r.active !== false,
        updatedAt: str(r.updatedAt, 40) || undefined,
    };
}

export function parseRoutes(raw: unknown): RouteBlock[] {
    let list: unknown = raw;
    if (typeof raw === 'string') { try { list = JSON.parse(raw); } catch { list = []; } }
    return (Array.isArray(list) ? list : []).flatMap((x) => { const r = normalizeRoute(x); return r ? [r] : []; });
}

/** 상품 상세 블록들 → 고른 루트 id(순서대로) */
export function routeIdsOf(blocks: { type?: string; content?: unknown }[] | undefined): string[] {
    const b = (blocks ?? []).find((x) => x?.type === 'route');
    const ids = (b?.content as RouteBlockContent | undefined)?.ids;
    return Array.isArray(ids) ? ids.filter((x): x is string => typeof x === 'string' && !!x) : [];
}

/* ── 한 번만 받아 두는 목록 + 바뀌면 다시 그리기 ── */
let routes: RouteBlock[] = [];
let byId = new Map<string, RouteBlock>();
let status: 'idle' | 'loading' | 'ready' | 'error' = 'idle';
let pending: Promise<RouteBlock[]> | null = null;
let version = 0;
const listeners = new Set<() => void>();
const builtinById = new Map(BUILTIN_ROUTES.map((r) => [r.id, r]));

function set(list: RouteBlock[], st: typeof status) {
    routes = list;
    byId = new Map(list.map((r) => [r.id, r]));
    status = st;
    version += 1;
    listeners.forEach((fn) => fn());
}

export function loadRoutes(force = false): Promise<RouteBlock[]> {
    if (pending && !force) return pending;
    if (status === 'idle') status = 'loading';
    pending = api.settings.get(ROUTE_SETTING_KEY)
        .then((res: { value?: unknown } | null) => { const list = parseRoutes(res?.value); set(list, 'ready'); return list; })
        .catch(() => { set(routes, 'error'); return routes; });
    return pending;
}

/** 관리자 화면이 저장한 직후 — 다시 받지 않고 바로 반영 */
export const replaceRoutes = (list: RouteBlock[]) => set(list, 'ready');
export const getRoute = (id: string | undefined): RouteBlock | undefined => (id ? builtinById.get(id) ?? byId.get(id) : undefined);
/** 고르기 목록 — 내장 + 관리자가 만든 것(숨김 제외) */
export const pickableRoutes = (): RouteBlock[] => [...BUILTIN_ROUTES, ...routes.filter((r) => r.active)];
export const routesReady = () => status === 'ready' || status === 'error';

const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
/** 목록이 바뀌면 다시 그린다. need = 관리자가 만든 루트가 필요한 화면일 때만 받으러 감 */
export function useRoutes(need = true): number {
    useEffect(() => { if (need && status === 'idle') void loadRoutes(); }, [need]);
    return useSyncExternalStore(subscribe, () => version, () => version);
}
