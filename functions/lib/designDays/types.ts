/** 일차별 일정을 스스로 그리는 디자인 템플릿의 일차 글 (scripts/import-design.mjs 가 만듦) */
export interface DesignDay {
    day: number;
    /** 이 일차가 들어 있는 템플릿 섹션 — 관리자가 섹션을 빼면 이 일차도 쓰지 않는다 */
    section: string;
    heading: string;
    subtitle: string;
    desc: string;
    keys: { lines: string | null; stay: string | null; breakfast: string | null; lunch: string | null; dinner: string | null };
}

export interface DesignDays {
    templateId: string;
    days: DesignDay[];
    /** 일차 입력칸(d1_…)의 시안 기본값 */
    defaults: Record<string, string>;
}
