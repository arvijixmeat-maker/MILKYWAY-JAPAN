/** 일차 장면의 글 (scripts/import-design.mjs 가 만듦) — 상품 첫 HTML 의 일정 글에 쓴다 */
export interface DesignScene {
    id: string;
    /** 「N日目」 뒤의 지역 이름 (예: エルセンタサルハイ) */
    region: string;
    subtitle: string;
    desc: string;
    /** 장면을 고를 때 일정 탭에 미리 채우는 시안 값 (이동 시간 · 식사 · 숙소 · 일정 줄) */
    defaults: Record<string, string>;
}

export interface DesignSceneSet {
    templateId: string;
    /** 일정 탭에서 장면을 하나도 고르지 않았을 때 그리는 순서 (시안 그대로) */
    defaultScenes: string[];
    scenes: DesignScene[];
}
