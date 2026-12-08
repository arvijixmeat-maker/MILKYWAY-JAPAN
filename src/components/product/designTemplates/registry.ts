import type { DesignTemplateDef } from './types';
import { horseTrekFields, horseTrekSectionDefs } from './horseTrekFields';
import HorseTrekTemplate from './HorseTrekTemplate';
import HorseTrekMobileTemplate from './HorseTrekMobileTemplate';
import { makeBoardTemplate, type Board, type BoardFieldsFile } from './boards/BoardTemplate';
import winterData from './boards/winter/fields.json';
import milky3Data from './boards/milky3/fields.json';
import { SCENE_LIST } from './scenes';
import { routeFields } from './boards/routeSection';

/*
 * 아티팩트 시안에서 옮긴 디자인(node scripts/import-design.mjs <이름> …). 보드 HTML 은 그 상품을 열 때만 따로 받는다.
 * 계획 섹션(「日程」 탭이 가는 곳)은 scripts/designs/<이름>.mjs 의 itinerarySection 과 같아야 한다.
 */
const winter = winterData as BoardFieldsFile;
const WINTER_PLAN = '08 1일차';
const winterTpl = makeBoardTemplate({
    sectionDefs: winter.sectionDefs,
    fields: winter.fields,
    itinerarySection: WINTER_PLAN,
    load: {
        pc: () => import('./boards/winter/pc.json').then((m) => m.default as Board[]),
        mobile: () => import('./boards/winter/mobile.json').then((m) => m.default as Board[]),
    },
});

const milky3 = milky3Data as BoardFieldsFile;
const MILKY3_PLAN = '04 공항 · 일정';
/** 루트 섹션은 승마 트레킹 템플릿과 같은 지도 · 관광 스팟 모양으로(일차 장면에서 자동) */
const MILKY3_ROUTE = '03 루트';
const milky3Fields = [...milky3.fields, ...routeFields(MILKY3_ROUTE)];
const milky3Tpl = makeBoardTemplate({
    sectionDefs: milky3.sectionDefs,
    fields: milky3Fields,
    route: { section: MILKY3_ROUTE, photoKey: 'img_66793730' },
    itinerarySection: MILKY3_PLAN,
    // 일차는 상품 일정 탭에서 고른 장면으로 그린다(고르지 않았으면 시안의 4일 그대로)
    defaultScenes: SCENE_LIST.filter((s) => s.design === 'milky3').map((s) => s.id),
    load: {
        pc: () => import('./boards/milky3/pc.json').then((m) => m.default as Board[]),
        mobile: () => import('./boards/milky3/mobile.json').then((m) => m.default as Board[]),
    },
});

/**
 * 사용 가능한 디자인 템플릿 목록.
 * 새 디자인을 추가할 때: 템플릿 컴포넌트 + 필드 매니페스트를 만들고 여기에 등록한다.
 * 아티팩트 시안이면 scripts/designs/<이름>.mjs 를 만들고 import-design.mjs 를 돌린 뒤 위처럼 묶는다.
 */
export const designTemplates: DesignTemplateDef[] = [
    {
        id: 'horse-trek',
        name: '몽골 승마 트레킹 상세페이지',
        canvasWidth: 860,
        fields: horseTrekFields,
        sectionDefs: horseTrekSectionDefs,
        // 이 섹션까지 렌더한 뒤 상품 일정탭의 일정표를 끼워 넣고, 나머지 섹션으로 이어간다
        itineraryAfter: '12 공항 도착',
        Component: HorseTrekTemplate,
        mobile: {
            canvasWidth: 430,
            Component: HorseTrekMobileTemplate,
        },
    },
    {
        // id 는 scripts/designs/winter.mjs 의 templateId 와 같아야 함(검색엔진용 일정 글 functions/lib/designDays)
        id: 'winter-central',
        name: '겨울 중앙몽골 4박5일 상세페이지 (일정 포함)',
        canvasWidth: 860,
        fields: winter.fields,
        sectionDefs: winter.sectionDefs,
        // 일차별 일정 페이지가 템플릿 안에 있으므로 상품 일정탭의 일정표는 따로 그리지 않는다
        itineraryBuiltIn: WINTER_PLAN,
        Component: winterTpl.pc,
        mobile: { canvasWidth: 430, Component: winterTpl.mobile },
    },
    {
        // id 는 scripts/designs/milky3.mjs 의 templateId 와 같아야 함
        id: 'milky-summer-4d',
        name: '은하수 대자연 만끽 3박4일 상세페이지 (일정 포함)',
        canvasWidth: 860,
        fields: milky3Fields,
        sectionDefs: milky3.sectionDefs,
        itineraryBuiltIn: MILKY3_PLAN,
        usesScenes: true,
        Component: milky3Tpl.pc,
        mobile: { canvasWidth: 430, Component: milky3Tpl.mobile },
    },
];

export function getDesignTemplate(id: string): DesignTemplateDef | undefined {
    return designTemplates.find(t => t.id === id);
}
