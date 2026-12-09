import type { DesignTemplateDef } from './types';
import { horseTrekFields, horseTrekSectionDefs } from './horseTrekFields';
import HorseTrekTemplate from './HorseTrekTemplate';
import HorseTrekMobileTemplate from './HorseTrekMobileTemplate';
import { makeBoardTemplate, type Board, type BoardFieldsFile } from './boards/BoardTemplate';
import milky3Data from './boards/milky3/fields.json';
import gobiData from './boards/gobi/fields.json';
import centralData from './boards/centralcommon/fields.json';
import { SCENE_LIST } from './scenes';

/*
 * 아티팩트 시안에서 옮긴 디자인(node scripts/import-design.mjs <이름> …). 보드 HTML 은 그 상품을 열 때만 따로 받는다.
 * 계획 섹션(「日程」 탭이 가는 곳)은 scripts/designs/<이름>.mjs 의 itinerarySection 과 같아야 한다.
 */
const milky3 = milky3Data as BoardFieldsFile;
const MILKY3_PLAN = '04 공항 · 일정';
/** 상품이 지역 루트 블록을 고르면 이 섹션 대신 그 블록(routes/RouteCanvas — 같은 디자인)을 그린다 */
const MILKY3_ROUTE = '03 루트';
// 루트 섹션(「03 루트」)은 시안의 디자인 그대로 그린다(2026-12-08 오너 결정) — 승마 트레킹 모양의 지도 · 관광 스팟으로
// 바꿔 그리려면 makeBoardTemplate 에 route: { section, photoKey } 와 routeFields(section) 입력칸을 준다(boards/routeSection.ts).
const milky3Fields = milky3.fields;
const milky3Tpl = makeBoardTemplate({
    sectionDefs: milky3.sectionDefs,
    fields: milky3Fields,
    itinerarySection: MILKY3_PLAN,
    routePanel: MILKY3_ROUTE,
    // 일차는 상품 일정 탭에서 고른 장면으로 그린다(고르지 않았으면 시안의 4일 그대로)
    defaultScenes: SCENE_LIST.filter((s) => s.design === 'milky3').map((s) => s.id),
    load: {
        pc: () => import('./boards/milky3/pc.json').then((m) => m.default as Board[]),
        mobile: () => import('./boards/milky3/mobile.json').then((m) => m.default as Board[]),
    },
});

/*
 * 고비사막 공통 상세(scripts/designs/gobi.mjs) — 고비 상품이 같이 쓰는 안내 · 숙소 · 차량 · 식사 · 루트 · 특별한 순간.
 * 일차 보드가 없어, 상품 일정 탭의 일정을 「03 루트」 바로 뒤에 끼운다(itineraryAfter — 승마 트레킹 템플릿과 같은 길).
 * 그 자리는 늘 새 일차 화면(dayByDay — TourItinerary: 장면을 고른 일차는 장면, 장면 없는 일차는 DAY 상자).
 */
const gobi = gobiData as BoardFieldsFile;
const GOBI_ROUTE = '03 루트';
const gobiTpl = makeBoardTemplate({
    sectionDefs: gobi.sectionDefs,
    fields: gobi.fields,
    routePanel: GOBI_ROUTE,
    load: {
        pc: () => import('./boards/gobi/pc.json').then((m) => m.default as Board[]),
        mobile: () => import('./boards/gobi/mobile.json').then((m) => m.default as Board[]),
    },
});

/*
 * 중앙몽골 공통 상세(scripts/designs/centralcommon.mjs) — 고비 공통과 같은 모양(아티팩트 「공통 디자인 (日本語)」).
 * 일차는 상품 일정 탭의 일차를 「03 루트」 바로 뒤에 새 일차 화면으로 그린다(중앙몽골 여행지 장면 등).
 */
const central = centralData as BoardFieldsFile;
const CENTRAL_ROUTE = '03 루트';
const centralTpl = makeBoardTemplate({
    sectionDefs: central.sectionDefs,
    fields: central.fields,
    routePanel: CENTRAL_ROUTE,
    load: {
        pc: () => import('./boards/centralcommon/pc.json').then((m) => m.default as Board[]),
        mobile: () => import('./boards/centralcommon/mobile.json').then((m) => m.default as Board[]),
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
        // id 는 scripts/designs/milky3.mjs 의 templateId 와 같아야 함
        id: 'milky-summer-4d',
        name: '은하수 대자연 만끽 3박4일 상세페이지 (일정 포함)',
        canvasWidth: 860,
        fields: milky3Fields,
        sectionDefs: milky3.sectionDefs,
        itineraryBuiltIn: MILKY3_PLAN,
        usesScenes: true,
        routePanel: MILKY3_ROUTE,
        // 상품 편집 「상세 정보」 탭의 시안 카드가 쓰는 기본값 — 시안 표지의 상품명 · 기간, 대표 사진 = 표지 사진
        product: { name: '銀河の大自然満喫ツアー', duration: '3泊4日', category: '中央モンゴル', coverKey: 'img_fe1bbe2f' },
        Component: milky3Tpl.pc,
        mobile: { canvasWidth: 430, Component: milky3Tpl.mobile },
    },
    {
        // id 는 scripts/designs/gobi.mjs 의 templateId 와 같아야 함
        id: 'gobi-signature',
        name: '고비사막 대자연 투어 공통 상세페이지 (일차는 일정 탭)',
        canvasWidth: 860,
        fields: gobi.fields,
        sectionDefs: gobi.sectionDefs,
        itineraryAfter: GOBI_ROUTE,
        dayByDay: true,
        routePanel: GOBI_ROUTE,
        // 루트를 고르지 않은 상품은 일정 탭 일차로 「03 루트」(머리 글 · 위 사진은 시안 고비 루트)
        autoRoute: { text: 'gobi' },
        // 기간은 상품마다 달라 비움. 카테고리 이름이 없으면(로컬 DB 등) 건너뜀
        product: { name: 'ゴビ砂漠 大自然ツアー', duration: '', category: 'ゴビ砂漠', coverKey: 'img_fe1bbe2f' },
        Component: gobiTpl.pc,
        mobile: { canvasWidth: 430, Component: gobiTpl.mobile },
    },
    {
        // id 는 scripts/designs/centralcommon.mjs 의 templateId 와 같아야 함
        id: 'central-signature',
        name: '중앙몽골 공통 상세페이지 (일차는 일정 탭)',
        canvasWidth: 860,
        fields: central.fields,
        sectionDefs: central.sectionDefs,
        itineraryAfter: CENTRAL_ROUTE,
        dayByDay: true,
        routePanel: CENTRAL_ROUTE,
        autoRoute: { text: 'centralcommon' },
        // 기간은 상품마다 달라 비움. 카테고리 이름이 없으면(로컬 DB 등) 건너뜀
        product: { name: '銀河砂漠＆温泉満喫ツアー', duration: '', category: '中央モンゴル', coverKey: 'img_fe1bbe2f' },
        Component: centralTpl.pc,
        mobile: { canvasWidth: 430, Component: centralTpl.mobile },
    },
];

export function getDesignTemplate(id: string): DesignTemplateDef | undefined {
    return designTemplates.find(t => t.id === id);
}
