// 자동 생성 파일 — scripts/import-winter-design.mjs 로 다시 만들 것(손으로 고치지 말 것)
import type { DesignSectionDef, DesignTemplateField } from '../types';
import data from './winterFields.json';

/** PC 보드 하나 = 관리자 섹션 하나 (복제하지 않음) */
export const winterSectionDefs = data.sectionDefs as DesignSectionDef[];

/** 관리자 입력칸 — 식사 · 숙소 · 일정 줄 · 사진 */
export const winterFields = data.fields as DesignTemplateField[];
