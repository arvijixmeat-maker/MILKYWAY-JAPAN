import { useEffect, useSyncExternalStore } from 'react';
import { api } from '../../../../lib/api';
import type { SceneMeta } from './types';

/**
 * 관리자가 「일차 장면 관리」에서 직접 만든 장면(고비 · 홉스굴 · 트레킹 …).
 * 시안에서 떼어 낸 장면(boards/sceneIndex.ts — 스크립트 결과)과 달리 사진 · 글을 관리자가 넣고, 고객 화면은 React(CustomSceneDay)로 그린다.
 *
 * 저장 위치: settings 테이블의 day_scenes 한 칸(CustomScene[] JSON) — 마이그레이션 없음.
 * 읽을 때는 `?key=day_scenes` 로 그 칸만 받는다.
 */
export interface CustomSceneCard {
    image: string;
    /** 사진 위 제목 (일본어 — 고객 화면) */
    title: string;
    /** 설명 글 (일본어). 있으면 화면 폭 큰 사진, 없으면 작은 사진 카드 */
    body: string;
}

export interface CustomSceneActivity {
    /** sceneIcons.ts 의 id */
    icon: string;
    /** 아이콘 아래 글 (일본어) */
    label: string;
}

export interface CustomScene {
    /** `cs-` 로 시작 — 시안 장면 id 와 겹치지 않게 */
    id: string;
    /** 관리자에게 보이는 이름 (한국어 — 고객 화면에 나오지 않음) */
    name: string;
    /** 일정 탭 장면 고르기의 분류 (한국어 — 고객 화면에 나오지 않음) */
    group: string;
    /** 루트 지도 지점(mapDestinations 의 ko 이름, 선택) */
    place?: string;
    /* ── 아래는 고객 화면 글 · 사진 (일본어) — 화면 모양은 CustomSceneCanvas(시안 「중앙몽골 여행지」 장면과 같은 배치) ── */
    /** 「N日目」 옆 지역 이름. 일차 제목을 비우면 이것 */
    region: string;
    /** 제목 아래 굵은 한 줄 */
    subtitle: string;
    /** 그 아래 소개 2〜3줄 */
    intro: string;
    /** 위 사진 — 1장이면 한 장, 3장이면 큰 사진 + 작은 사진 2장 */
    photos: string[];
    /** 식사 위 민트 영문 라벨 (예: GOBI) */
    label: string;
    /** 일정 제목 아래 부제 */
    timelineSub: string;
    /** 숙소 편의 표시 (예: シャワー可) */
    amenities: string[];
    /** 활동 아이콘 */
    activities: CustomSceneActivity[];
    /** 아래 사진 (최대 12) */
    cards: CustomSceneCard[];
    /** 맨 아래 TIP */
    tip: string;
    /** 이 장면으로 일차를 넣을 때 미리 채우는 값(일정 탭에서 상품마다 고침) */
    defaults: {
        move: string; breakfast: string; lunch: string; dinner: string;
        stay: string; stay_title: string; stay_desc: string; stay_note: string; stay_img: string;
        lines: string;
    };
    /** false = 일정 탭 고르기에서 숨김(이미 쓰는 상품은 그대로 그림) */
    active: boolean;
    updatedAt?: string;
}

export const MAX_SCENE_CARDS = 12;

export const CUSTOM_SCENE_PREFIX = 'cs-';
export const CUSTOM_SCENE_DESIGN = 'custom';
export const SETTING_KEY = 'day_scenes';
export const isCustomSceneId = (id: string | undefined) => !!id && id.startsWith(CUSTOM_SCENE_PREFIX);

const str = (v: unknown, max = 4000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const url = (v: unknown) => { const s = str(v, 1000); return s.startsWith('/') || /^https?:\/\//i.test(s) ? s : ''; };

/** 저장된 값을 믿지 않고 모양을 맞춘다 */
export function normalizeScene(raw: unknown): CustomScene | null {
    if (!raw || typeof raw !== 'object') return null;
    const r = raw as Record<string, unknown>;
    const id = str(r.id, 60);
    if (!isCustomSceneId(id)) return null;
    const d = (r.defaults && typeof r.defaults === 'object' ? r.defaults : {}) as Record<string, unknown>;
    const obj = (x: unknown) => (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
    const photos = (Array.isArray(r.photos) ? r.photos : [r.heroImage]).map(url).filter(Boolean).slice(0, 3);
    return {
        id,
        name: str(r.name, 80) || id,
        group: str(r.group, 40) || '복합',
        place: str(r.place, 60) || undefined,
        region: str(r.region, 60),
        subtitle: str(r.subtitle, 120) || str(r.heroTitle, 120),
        intro: str(r.intro, 2000),
        photos,
        label: str(r.label, 40),
        timelineSub: str(r.timelineSub, 120),
        amenities: (Array.isArray(r.amenities) ? r.amenities : []).map((x) => str(x, 30)).filter(Boolean).slice(0, 6),
        activities: (Array.isArray(r.activities) ? r.activities : []).slice(0, 8).flatMap((x) => {
            const a = obj(x);
            const label = str(a.label, 30);
            return label ? [{ icon: str(a.icon, 40), label }] : [];
        }),
        cards: (Array.isArray(r.cards) ? r.cards : []).slice(0, MAX_SCENE_CARDS).flatMap((x) => {
            const c = obj(x);
            const image = url(c.image);
            const title = str(c.title, 120) || str(c.caption, 120);
            const body = str(c.body, 1000);
            return image || title || body ? [{ image, title, body }] : [];
        }),
        tip: str(r.tip, 600),
        defaults: {
            move: str(d.move, 60), breakfast: str(d.breakfast, 40), lunch: str(d.lunch, 40), dinner: str(d.dinner, 40),
            stay: str(d.stay, 120), stay_title: str(d.stay_title, 120), stay_desc: str(d.stay_desc, 600), stay_note: str(d.stay_note, 120),
            stay_img: url(d.stay_img), lines: str(d.lines, 2000),
        },
        active: r.active !== false,
        updatedAt: str(r.updatedAt, 40) || undefined,
    };
}

export function parseScenes(raw: unknown): CustomScene[] {
    let list: unknown = raw;
    if (typeof raw === 'string') { try { list = JSON.parse(raw); } catch { list = []; } }
    return (Array.isArray(list) ? list : []).flatMap((x) => { const s = normalizeScene(x); return s ? [s] : []; });
}

/** 직접 만든 장면 → 일정 탭 · 그리기가 쓰는 장면 정보 모양 */
export const customSceneMeta = (s: CustomScene): SceneMeta => ({
    id: s.id,
    name: s.name,
    design: CUSTOM_SCENE_DESIGN,
    designName: '직접 만든 장면',
    region: s.region,
    place: s.place,
    // 일차 요약은 미리 채우지 않음 — 장면 화면이 굵은 한 줄 · 소개를 장면에서 그린다
    subtitle: '',
    desc: '',
    defaults: { ...s.defaults, room: '' },
    thumb: s.photos[0] || s.cards.find((c) => c.image)?.image || '',
});

/* ── 한 번만 받아 두는 목록 + 바뀌면 다시 그리기 ── */
let scenes: CustomScene[] = [];
let byId = new Map<string, CustomScene>();
let status: 'idle' | 'loading' | 'ready' | 'error' = 'idle';
let pending: Promise<CustomScene[]> | null = null;
let version = 0;
const listeners = new Set<() => void>();

function set(list: CustomScene[], st: typeof status) {
    scenes = list;
    byId = new Map(list.map((s) => [s.id, s]));
    status = st;
    version += 1;
    listeners.forEach((fn) => fn());
}

export function loadCustomScenes(force = false): Promise<CustomScene[]> {
    if (pending && !force) return pending;
    if (status === 'idle') status = 'loading';
    pending = api.settings.get(SETTING_KEY)
        .then((res: { value?: unknown } | null) => { const list = parseScenes(res?.value); set(list, 'ready'); return list; })
        .catch(() => { set(scenes, 'error'); return scenes; });
    return pending;
}

/** 관리자 화면이 저장한 직후 — 다시 받지 않고 바로 반영 */
export const replaceCustomScenes = (list: CustomScene[]) => set(list, 'ready');

export const getCustomScene = (id: string | undefined) => (id ? byId.get(id) : undefined);
export const customScenes = () => scenes;
export const customScenesReady = () => status === 'ready' || status === 'error';

const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
/** 목록이 바뀌면 다시 그린다. need = 직접 만든 장면이 필요한 화면일 때만 받으러 감 */
export function useCustomScenes(need = true): number {
    useEffect(() => { if (need && status === 'idle') void loadCustomScenes(); }, [need]);
    return useSyncExternalStore(subscribe, () => version, () => version);
}
