// 자동 생성 파일 — node scripts/import-design.mjs <이름> <아티팩트 폴더> 로 다시 만들 것(손으로 고치지 말 것)
import type { DesignDays } from './types';
import { WINTER } from './winter';

export type { DesignDay, DesignDays } from './types';

/** 일차별 일정을 스스로 그리는 디자인 템플릿 — 템플릿 id → 일차별 글 */
export const DESIGN_DAYS = new Map<string, DesignDays>(
    [WINTER].map((d) => [d.templateId, d]),
);
