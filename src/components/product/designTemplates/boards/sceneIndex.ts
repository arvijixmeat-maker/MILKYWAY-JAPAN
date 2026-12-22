// 자동 생성 파일 — node scripts/import-design.mjs <이름> <아티팩트 폴더> 로 다시 만들 것(손으로 고치지 말 것)
import type { SceneMeta, SceneBoard } from '../scenes/types';
import CENTRAL from './central/scenes.json';
import GOBIDEST from './gobidest/scenes.json';
import HOVSDEST from './hovsdest/scenes.json';
import MILKY3 from './milky3/scenes.json';

/** 모든 시안의 일차 장면(글 · 기본값 · 썸네일). 장면 HTML 은 고를 때 · 그릴 때만 따로 받는다 */
export const SCENE_LIST: SceneMeta[] = [...(CENTRAL as SceneMeta[]), ...(GOBIDEST as SceneMeta[]), ...(HOVSDEST as SceneMeta[]), ...(MILKY3 as SceneMeta[])];

export const SCENE_BOARDS: Record<string, { pc: () => Promise<SceneBoard[]>; mobile: () => Promise<SceneBoard[]> }> = {
    "central": {
        pc: () => import('./central/scenes.pc.json').then((m) => m.default as unknown as SceneBoard[]),
        mobile: () => import('./central/scenes.mobile.json').then((m) => m.default as unknown as SceneBoard[]),
    },
    "gobidest": {
        pc: () => import('./gobidest/scenes.pc.json').then((m) => m.default as unknown as SceneBoard[]),
        mobile: () => import('./gobidest/scenes.mobile.json').then((m) => m.default as unknown as SceneBoard[]),
    },
    "hovsdest": {
        pc: () => import('./hovsdest/scenes.pc.json').then((m) => m.default as unknown as SceneBoard[]),
        mobile: () => import('./hovsdest/scenes.mobile.json').then((m) => m.default as unknown as SceneBoard[]),
    },
    "milky3": {
        pc: () => import('./milky3/scenes.pc.json').then((m) => m.default as unknown as SceneBoard[]),
        mobile: () => import('./milky3/scenes.mobile.json').then((m) => m.default as unknown as SceneBoard[]),
    },
};
