import type { DayInfoContent, DetailContentBlock, TimelineContent } from '../../../../types/product';
import { SCENE_BOARDS, SCENE_LIST } from '../boards/sceneIndex';
import type { SceneBoard, SceneDay, SceneMeta } from './types';

export type { SceneBoard, SceneDay, SceneMeta } from './types';
export { SCENE_LIST };

const byId = new Map(SCENE_LIST.map((s) => [s.id, s]));
export const getScene = (id: string | undefined) => (id ? byId.get(id) : undefined);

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
 * 상품 일정 탭(itineraryBlocks)을 일차 목록으로. 장면을 고른 일차가 하나도 없으면 null —
 * 그때 템플릿은 시안의 기본 일차를 그대로 그린다.
 * 장면 안의 칸은 그 일차의 일정 탭 값으로만 채운다(장면 기본값으로 메우지 않음 — 지운 칸은 지운 대로).
 */
export function sceneDaysFromItinerary(blocks: DetailContentBlock[] | undefined): SceneDay[] | null {
    const list = blocks ?? [];
    if (!list.some((b) => b.type === 'dayInfo' && str((b.content as DayInfoContent)?.sceneId))) return null;
    const days: SceneDay[] = [];
    let lines: string[] = [];
    let cur: SceneDay | null = null;
    const flush = () => { if (cur) { cur.values.lines = lines.join('\n'); days.push(cur); } lines = []; };
    for (const b of list) {
        if (b.type === 'dayInfo') {
            flush();
            const d = (b.content ?? {}) as DayInfoContent;
            const meal = (v: string | undefined) => str(v) || '-';
            cur = {
                day: days.length + 1,
                sceneId: str(d.sceneId) || undefined,
                values: {
                    day: String(days.length + 1),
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
                },
            };
        } else if (b.type === 'timeline' && cur) {
            const t = str((b.content as TimelineContent)?.title);
            if (t) lines.push(t);
        }
    }
    flush();
    return days;
}
