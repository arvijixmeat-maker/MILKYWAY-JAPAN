import { getCustomScene, type SceneMeta } from '../product/designTemplates/scenes';

/**
 * 일차 장면 고르기의 분류 탭(관리자 전용). 장면 목록(boards/sceneIndex.ts · scenes.json)은 import-design 스크립트가
 * 만드므로 분류는 여기서 손으로 정한다 — 새 시안 묶음(고비 · 트레킹 등)을 넣으면 여기에 한 줄 추가.
 * 장면이 하나도 없는 분류는 탭을 그리지 않는다.
 */
export const SCENE_GROUPS = ['공통 (도착 · 공항)', '중앙몽골', '고비사막', '홉스굴', '트레킹 · 승마', '복합'] as const;
export type SceneGroup = (typeof SCENE_GROUPS)[number];

/** 어느 묶음에 넣어도 같은 날(도착 · 귀국 · 시내 공연) */
const COMMON_REGIONS = new Set(['ウランバートル', '空港', 'ノマディックショー']);
/** 시안 묶음 → 분류 */
const DESIGN_GROUP: Record<string, SceneGroup> = {
    central: '중앙몽골',
    milky3: '중앙몽골',
    gobidest: '고비사막',
};
/** 같은 분류 안에서 어느 시안의 장면인지 (카드 꼬리표) */
const DESIGN_TAG: Record<string, string> = {
    central: '중앙몽골 시안',
    milky3: '은하수 3박4일 시안',
    gobidest: '고비사막 시안',
};

const isGroup = (g: string | undefined): g is SceneGroup => !!g && (SCENE_GROUPS as readonly string[]).includes(g);

export const sceneGroupOf = (s: SceneMeta): SceneGroup => {
    // 「일차 장면 관리」에서 만든 장면은 관리자가 고른 분류
    const custom = getCustomScene(s.id);
    if (custom) return isGroup(custom.group) ? custom.group : '복합';
    return COMMON_REGIONS.has(s.region) ? '공통 (도착 · 공항)' : DESIGN_GROUP[s.design] ?? '복합';
};
export const sceneDesignTag = (s: SceneMeta) => DESIGN_TAG[s.design] ?? s.designName ?? s.design;
