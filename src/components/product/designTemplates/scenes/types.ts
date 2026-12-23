import type { DayInfoContent, DetailContentBlock } from '../../../../types/product';

/**
 * 일차 장면 — 아티팩트 시안의 「N日目」 한 장을 떼어 낸 것(scripts/import-design.mjs).
 * 상품 일정 탭에서 일차마다 장면을 고르면, 그 일차의 이동 시간 · 식사 · 숙소 · 일정 줄을 장면 안에 채워 그린다.
 */
export interface SceneDefaults {
    move: string;
    breakfast: string;
    lunch: string;
    dinner: string;
    stay: string;
    stay_title: string;
    stay_desc: string;
    room: string;
    stay_note: string;
    stay_img: string;
    lines: string;
}

export interface SceneMeta {
    id: string;
    /** 관리자에게 보이는 이름 (한국어) */
    name: string;
    /** 장면이 나온 시안 (boards/<이름>) */
    design: string;
    /** 시안 이름 (관리자 장면 목록의 묶음 제목) */
    designName?: string;
    /** 「N日目」 뒤의 지역 이름 */
    region: string;
    /** 루트 지도의 지점(mapDestinations 의 ko 이름). 비면 지도에 넣지 않는 일차(공항 등) */
    place?: string;
    subtitle: string;
    desc: string;
    defaults: SceneDefaults;
    thumb: string;
}

export interface SceneBoard {
    id: string;
    css: string;
    html: string;
    /** 장면 사진의 시안 값(입력칸 → 주소) — 그리는 템플릿에 그 사진 입력칸이 없으면 이것을 쓴다 */
    photos?: Record<string, string>;
}

/** 그릴 일차 하나 — 장면 id(없으면 기본 일차 모양)와 장면 입력칸(__이름)에 넣을 값 */
export interface SceneDay {
    day: number;
    sceneId?: string;
    /** day · move · breakfast · lunch · dinner · stay · stay_title · stay_desc · room · stay_note · stay_img · lines · title · desc */
    values: Record<string, string>;
    /** 장면 소개글의 출발지를 앞 일차에 맞게 바꿀 때 — [시안 글, 바꿀 글] (scenes/index.ts 의 DEPARTS) */
    depart?: [string, string];
    /** 일정 탭의 원래 일차 정보 · 그 뒤 블록 — 장면 없는 일차를 React(DayScreens)로 모두 펼쳐 그릴 때 */
    info?: DayInfoContent;
    events?: DetailContentBlock[];
}
