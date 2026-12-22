// 자동 생성 파일 — node scripts/import-design.mjs <이름> <아티팩트 폴더> 로 다시 만들 것(손으로 고치지 말 것)
import type { DesignScene, DesignSceneSet } from './types';
import { CENTRAL } from './central';
import { GOBIDEST } from './gobidest';
import { HOVSDEST } from './hovsdest';
import { MILKY3 } from './milky3';

export type { DesignScene, DesignSceneSet } from './types';

const SETS: DesignSceneSet[] = [CENTRAL, GOBIDEST, HOVSDEST, MILKY3];
/** 일차를 장면으로 그리는 디자인 템플릿 — 템플릿 id → 장면 묶음 */
export const SCENE_SETS = new Map<string, DesignSceneSet>(SETS.filter((s) => s.templateId).map((s) => [s.templateId, s]));
/** 장면 id → 장면 글 (다른 시안의 장면도 고를 수 있음) */
export const SCENES = new Map<string, DesignScene>(SETS.flatMap((s) => s.scenes.map((x) => [x.id, x] as const)));
