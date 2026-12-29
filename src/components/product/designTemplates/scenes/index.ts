import type { DayInfoContent, DetailContentBlock, TimelineContent } from '../../../../types/product';
import { SCENE_BOARDS, SCENE_LIST } from '../boards/sceneIndex';
import type { SceneBoard, SceneDay, SceneMeta } from './types';
import { customSceneMeta, customScenes, getCustomScene } from './custom';

export type { SceneBoard, SceneDay, SceneMeta } from './types';
export { SCENE_LIST };
export { getCustomScene, isCustomSceneId, loadCustomScenes, useCustomScenes, type CustomScene } from './custom';

const byId = new Map(SCENE_LIST.map((s) => [s.id, s]));
/**
 * 장면 정보 — 시안 장면, 없으면 관리자가 직접 만든 장면(custom.ts — 받아 둔 뒤에만 보임).
 * 직접 만든 장면을 쓰는 화면은 useCustomScenes() 로 받은 뒤 다시 그린다.
 */
export const getScene = (id: string | undefined): SceneMeta | undefined => {
    if (!id) return undefined;
    const hit = byId.get(id);
    if (hit) return hit;
    const c = getCustomScene(id);
    return c ? customSceneMeta(c) : undefined;
};
/** 일정 탭에서 고를 수 있는 장면 전체 — 시안 장면 + 켜 둔 직접 만든 장면 */
export const allScenes = (): SceneMeta[] => [...SCENE_LIST, ...customScenes().filter((c) => c.active).map(customSceneMeta)];

type Variant = 'pc' | 'mobile';
const cache = new Map<string, Map<string, SceneBoard>>();
const pending = new Map<string, Promise<Map<string, SceneBoard>>>();

/** 시안 하나의 장면 HTML(PC 또는 휴대폰)을 받아 둔다 — 그 시안의 장면을 그릴 때만 받는다 */
export function loadSceneBoards(design: string, variant: Variant): Promise<Map<string, SceneBoard>> {
    const k = `${design}:${variant}`;
    const hit = cache.get(k);
    if (hit) return Promise.resolve(hit);
    let p = pending.get(k);
    if (!p) {
        const loader = SCENE_BOARDS[design]?.[variant];
        p = (loader ? loader() : Promise.resolve([])).then((list) => {
            const m = new Map(list.map((b) => [b.id, b]));
            cache.set(k, m);
            return m;
        });
        pending.set(k, p);
    }
    return p;
}
export const cachedSceneBoards = (design: string, variant: Variant) => cache.get(`${design}:${variant}`);

/** 장면의 시안 값 그대로 — 일정 탭에서 장면을 하나도 고르지 않은 상품(템플릿 기본 순서)에 쓴다 */
export function sceneDayFromDefaults(scene: SceneMeta, day: number): SceneDay {
    return { day, sceneId: scene.id, values: { ...scene.defaults, day: String(day), title: scene.region, desc: scene.desc } };
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/**
 * 시안 장면 소개글에 적힌 출발지가 앞 일차와 다를 때 바꿀 글 — 「앞 일차 장면>이 일차 장면」.
 * 검색엔진용 숨은 글(functions/lib/preRender.ts 의 DEPARTS)도 같이 고칠 것.
 */
const DEPARTS: Record<string, [string, string]> = {
    'central-kharkhorin>central-tsenkher': ['ウランバートルを出発', 'ハラホリンを出発'],
    'cs-khuvsgul-elsen-arrive>central-tsenkher': ['ウランバートルを出発', 'エルセンタサルハイを出発'],
    // 전날 밤이 게르가 아니라 시내 호텔인 상품
    '>central-airport': ['ゲルキャンプで朝食後', 'ホテルで朝食後'],
    'cs-gobi-ub-return>central-airport': ['ゲルキャンプで朝食後', 'ホテルで朝食後'],
};

/**
 * ヨーリン・アム 장면의 글 · 아이콘 · 사진은 저녁이 허르헉인 시안 — 일정 탭의 저녁이 다른 음식이면 허르헉 부분만 뺀다
 * (테를지에서 허르헉을 먹는 상품에 두 번 나오지 않게. 2026-12-29 오너 요청). 숨은 글(functions/lib/preRender.ts)도 같이 고칠 것.
 */
const KHORKHOG_PARTS = [
    /(?:<br>|\s)*夕食には、モンゴルの伝統料理ホルホグを味わいます。/g,
    /<div style="display:flex;flex-direction:column;align-items:center;gap:\d+px;width:\d+px">(?:(?!<div style="display:flex;flex-direction:column)[\s\S])*?ホルホグ<\/span><\/div>/g,
    /<div style="height:\d+px"><\/div><div data-wcap="img_d65490cd"[\s\S]*?ホルホグで締めくくりましょう。<\/div><\/div><\/div>/g,
];
/** 장면 보드 HTML 을 그 일차에 맞게 — 출발지(DEPARTS) · 허르헉 */
export function sceneHtmlOf(html: string, d: SceneDay): string {
    const out = d.depart ? html.replace(d.depart[0], d.depart[1]) : html;
    const dinner = d.values.dinner ?? '';
    return d.sceneId === 'gobi-yolyn-am' && dinner && !dinner.includes('ホルホグ') ? KHORKHOG_PARTS.reduce((h, re) => h.replace(re, ''), out) : out;
}

/** 일정 탭의 일차 하나(일차 정보 + 일정 항목 제목) → 장면 입력칸 값. 장면 안의 칸은 이 값으로만 채운다. prevSceneId = 앞 일차의 장면 */
export function sceneDayOf(d: DayInfoContent, lines: string[], day: number, prevSceneId?: string): SceneDay {
    const meal = (v: string | undefined) => str(v) || '-';
    return {
        day,
        sceneId: str(d.sceneId) || undefined,
        depart: DEPARTS[`${prevSceneId ?? ''}>${str(d.sceneId)}`],
        values: {
            day: String(day),
            // 장면 일차의 제목이 비면 장면 지역명
            title: str(d.title) || (str(d.sceneId) ? getScene(str(d.sceneId))?.region ?? '' : ''),
            desc: str(d.description),
            move: str(d.moveTime),
            breakfast: meal(d.meals?.breakfast),
            lunch: meal(d.meals?.lunch),
            dinner: meal(d.meals?.dinner),
            stay: str(d.accommodation),
            stay_title: str(d.accommodationSubtitle) || str(d.accommodation),
            stay_desc: str(d.accommodationDescription),
            room: '',
            stay_note: (d.accommodationAmenities ?? []).map(str).filter(Boolean).join('・'),
            stay_img: str(d.accommodationImages?.[0]),
            lines: lines.map(str).filter(Boolean).join('\n'),
        },
    };
}

/**
 * 상품 일정 탭(itineraryBlocks)을 일차 목록으로. 장면을 고른 일차가 하나도 없으면 null —
 * 그때 템플릿은 시안의 기본 일차를 그대로 그린다.
 * 장면 안의 칸은 그 일차의 일정 탭 값으로만 채운다(장면 기본값으로 메우지 않음 — 지운 칸은 지운 대로).
 */
export function sceneDaysFromItinerary(blocks: DetailContentBlock[] | undefined): SceneDay[] | null {
    const list = blocks ?? [];
    if (!list.some((b) => b.type === 'dayInfo' && str((b.content as DayInfoContent)?.sceneId))) return null;
    const days: SceneDay[] = [];
    let info: DayInfoContent | null = null;
    let lines: string[] = [];
    let events: DetailContentBlock[] = [];
    const flush = () => {
        if (info) days.push({ ...sceneDayOf(info, lines, days.length + 1, days[days.length - 1]?.sceneId), info, events });
        lines = [];
        events = [];
    };
    for (const b of list) {
        if (b.type === 'dayInfo') {
            flush();
            info = (b.content ?? {}) as DayInfoContent;
        } else if (info) {
            events.push(b);
            if (b.type === 'timeline') lines.push(str((b.content as TimelineContent)?.title));
        }
    }
    flush();
    return days;
}
