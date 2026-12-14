import type { DesignTemplateDef } from './types';
import { horseTrekFields, horseTrekSectionDefs } from './horseTrekFields';
import HorseTrekTemplate from './HorseTrekTemplate';
import HorseTrekMobileTemplate from './HorseTrekMobileTemplate';
import { makeBoardTemplate, type Board, type BoardFieldsFile } from './boards/BoardTemplate';
import gobiData from './boards/gobi/fields.json';
import centralData from './boards/centralcommon/fields.json';

/*
 * 아티팩트 시안에서 옮긴 디자인(node scripts/import-design.mjs <이름> …). 보드 HTML 은 그 상품을 열 때만 따로 받는다.
 * 계획 섹션(「日程」 탭이 가는 곳)은 scripts/designs/<이름>.mjs 의 itinerarySection 과 같아야 한다.
 *
 * 은하수 3박4일(milky-summer-4d)은 2026-12-09 오너 요청으로 목록에서 뺌(쓰는 상품 0개). boards/milky3 파일은 남김 —
 * 모든 루트가 쓰는 CSS · 자동 루트 지도 바탕(extract-route-assets.mjs) · 내장 루트 route-milky3-central · 장면 글이 거기서 나옴.
 */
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

/*
 * 중앙몽골 상품별 표지 사진(2026-12-14 오너 요청) — 상품마다 다른 사진, 겹치지 않게.
 * img_fe1bbe2f = 맨 위 표지(MILKY WAY SUMMER ADVENTURE), img_10bb7083 = 「07 ツアー表紙」(シグネチャーコース).
 * 사진은 public/img/central/. 관리자에서 그 상품에 사진을 올리면 그게 먼저다.
 */
const CENTRAL_PRODUCT_PHOTOS: Record<string, Record<string, string>> = {
    // 銀河の大自然満喫ツアー 3泊4日
    'prod-1771904050522': { img_fe1bbe2f: '/img/central/lake-road.webp', img_10bb7083: '/img/central/horse-caravan-forest.webp' },
    // 銀河の大自然満喫ツアー 4泊5日
    'prod-1773292439567': { img_fe1bbe2f: '/img/central/steppe-herder.webp', img_10bb7083: '/img/central/river-canyon.webp' },
    // 銀河砂漠＆温泉満喫ツアー 4泊5日
    'prod-1772687629599': { img_fe1bbe2f: '/img/central/ger-family.webp', img_10bb7083: '/img/central/mother-child-horse.webp' },
    // 銀河砂漠＆温泉満喫ツアー 5泊6日
    'prod-1774837755080': { img_fe1bbe2f: '/img/central/ger-camp-steppe.webp', img_10bb7083: '/img/central/forest-trail-rider.webp' },
};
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
        productDefaults: CENTRAL_PRODUCT_PHOTOS,
        Component: centralTpl.pc,
        mobile: { canvasWidth: 430, Component: centralTpl.mobile },
    },
];

export function getDesignTemplate(id: string): DesignTemplateDef | undefined {
    return designTemplates.find(t => t.id === id);
}
