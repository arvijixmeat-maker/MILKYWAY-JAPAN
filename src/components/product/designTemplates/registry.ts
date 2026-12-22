import type { DesignTemplateDef } from './types';
import { horseTrekFields, horseTrekSectionDefs } from './horseTrekFields';
import HorseTrekTemplate from './HorseTrekTemplate';
import HorseTrekMobileTemplate from './HorseTrekMobileTemplate';
import { makeBoardTemplate, type Board, type BoardFieldsFile } from './boards/BoardTemplate';
import gobiData from './boards/gobi/fields.json';
import centralData from './boards/centralcommon/fields.json';
import khuvsgulData from './boards/khuvsgul/fields.json';
import { KHUVSGUL_ARRIVAL_PHOTOS, KHUVSGUL_STANDARD_PHOTOS } from './boards/khuvsgul/standardPhotos';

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

/*
 * 홉스굴 공통 상세(scripts/derive-khuvsgul.mjs) — 중앙몽골 공통과 같은 배치, 글 · 사진만 홉스굴.
 * 풀패키지(고급 게르)와 실속형(일반 게르)은 02 보드(숙소 · 걱정 줄)와 게르 사진만 다르다(boards/khuvsgul/standard.json).
 */
const khuvsgul = khuvsgulData as BoardFieldsFile;
const KHUVSGUL_ROUTE = '03 루트';
const loadKhuvsgul = {
    pc: () => import('./boards/khuvsgul/pc.json').then((m) => m.default as Board[]),
    mobile: () => import('./boards/khuvsgul/mobile.json').then((m) => m.default as Board[]),
};
const standardBoards = async (variant: 'pc' | 'mobile') => {
    const [boards, std] = await Promise.all([loadKhuvsgul[variant](), import('./boards/khuvsgul/standard.json').then((m) => m.default[variant] as Board)]);
    return boards.map((b) => (b.id === std.id ? std : b));
};
const khuvsgulStandardFields = khuvsgul.fields.map((f) => (KHUVSGUL_STANDARD_PHOTOS[f.key] ? { ...f, default: KHUVSGUL_STANDARD_PHOTOS[f.key] } : f));
const khuvsgulTpl = makeBoardTemplate({ sectionDefs: khuvsgul.sectionDefs, fields: khuvsgul.fields, routePanel: KHUVSGUL_ROUTE, load: loadKhuvsgul });
const khuvsgulStandardTpl = makeBoardTemplate({
    sectionDefs: khuvsgul.sectionDefs,
    fields: khuvsgulStandardFields,
    routePanel: KHUVSGUL_ROUTE,
    load: { pc: () => standardBoards('pc'), mobile: () => standardBoards('mobile') },
});

/* 1일차부터 관광하는 홉스굴 상품(호텔 없음 · 돌아오는 밤은 밤기차) — 01 · 02 보드와 게르 · 음식 사진만 다르다(boards/khuvsgul/arrival.json) */
const arrivalBoards = async (variant: 'pc' | 'mobile') => {
    const [boards, own] = await Promise.all([loadKhuvsgul[variant](), import('./boards/khuvsgul/arrival.json').then((m) => m.default[variant] as Board[])]);
    return boards.map((b) => own.find((o) => o.id === b.id) ?? b);
};
const khuvsgulArrivalFields = khuvsgul.fields.map((f) => (KHUVSGUL_ARRIVAL_PHOTOS[f.key] ? { ...f, default: KHUVSGUL_ARRIVAL_PHOTOS[f.key] } : f));
const khuvsgulArrivalTpl = makeBoardTemplate({
    sectionDefs: khuvsgul.sectionDefs,
    fields: khuvsgulArrivalFields,
    routePanel: KHUVSGUL_ROUTE,
    load: { pc: () => arrivalBoards('pc'), mobile: () => arrivalBoards('mobile') },
});

/* 홉스굴 상품별 표지 사진 — 상품마다 다르게(중앙몽골과 같은 방식). img_fe1bbe2f = 맨 위 표지, img_10bb7083 = 「07 ツアー表紙」 */
const KHUVSGUL_PRODUCT_PHOTOS: Record<string, Record<string, string>> = {
    // フブスグル湖と大自然ツアー フルパッケージ
    'prod-1797916000001': { img_fe1bbe2f: '/img/khuvsgul/cover-lake.webp', img_10bb7083: '/img/khuvsgul/cover2-milkyway.webp' },
    // フブスグル湖と大自然ツアー コスパ重視
    'prod-1797916000002': { img_fe1bbe2f: '/img/khuvsgul/cover-meadow.webp', img_10bb7083: '/img/khuvsgul/cover2-horses.webp' },
    // フブスグル湖＆テレルジツアー フルパッケージ
    'prod-1797916000003': { img_fe1bbe2f: '/img/khuvsgul/cover-forest.webp', img_10bb7083: '/img/khuvsgul/cover2-reindeer.webp' },
    // フブスグル湖＆テレルジツアー コスパ重視
    'prod-1797916000004': { img_fe1bbe2f: '/img/khuvsgul/cover-shore.webp', img_10bb7083: '/img/khuvsgul/cover2-woods.webp' },
    // 1일차 아침 출발 — ミニゴビ砂漠 6日間
    'prod-1797916000005': { img_fe1bbe2f: '/img/khuvsgul/cover-riders.webp', img_10bb7083: '/img/khuvsgul/cover2-milkyway.webp' },
    // 1일차 아침 출발 — 温泉・火山湖 7日間 · 8日間
    'prod-1797916000006': { img_fe1bbe2f: '/img/khuvsgul/cover-volcano-lake.webp', img_10bb7083: '/img/khuvsgul/cover2-horses.webp' },
    'prod-1797916000007': { img_fe1bbe2f: '/img/khuvsgul/cover-chuluut.webp', img_10bb7083: '/img/khuvsgul/cover2-woods.webp' },
    // 1일차 아침 출발 — 秘境トレッキング 7日間 · 8日間
    'prod-1797916000008': { img_fe1bbe2f: '/img/khuvsgul/cover-saridag.webp', img_10bb7083: '/img/khuvsgul/cover2-reindeer.webp' },
    'prod-1797916000009': { img_fe1bbe2f: '/img/khuvsgul/cover-crater.webp', img_10bb7083: '/img/khuvsgul/cover2-milkyway.webp' },
};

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
    {
        id: 'khuvsgul-signature',
        name: '홉스굴 공통 상세페이지 · 풀패키지 (일차는 일정 탭)',
        canvasWidth: 860,
        fields: khuvsgul.fields,
        sectionDefs: khuvsgul.sectionDefs,
        itineraryAfter: KHUVSGUL_ROUTE,
        dayByDay: true,
        routePanel: KHUVSGUL_ROUTE,
        autoRoute: { text: 'khuvsgul' },
        product: { name: 'フブスグル湖と大自然ツアー', duration: '', category: 'フブスグル湖', coverKey: 'img_fe1bbe2f' },
        productDefaults: KHUVSGUL_PRODUCT_PHOTOS,
        Component: khuvsgulTpl.pc,
        mobile: { canvasWidth: 430, Component: khuvsgulTpl.mobile },
    },
    {
        id: 'khuvsgul-standard',
        name: '홉스굴 공통 상세페이지 · 실속형 일반 게르 (일차는 일정 탭)',
        canvasWidth: 860,
        fields: khuvsgulStandardFields,
        sectionDefs: khuvsgul.sectionDefs,
        itineraryAfter: KHUVSGUL_ROUTE,
        dayByDay: true,
        routePanel: KHUVSGUL_ROUTE,
        autoRoute: { text: 'khuvsgul' },
        product: { name: 'フブスグル湖と大自然ツアー', duration: '', category: 'フブスグル湖', coverKey: 'img_fe1bbe2f' },
        productDefaults: KHUVSGUL_PRODUCT_PHOTOS,
        Component: khuvsgulStandardTpl.pc,
        mobile: { canvasWidth: 430, Component: khuvsgulStandardTpl.mobile },
    },
    {
        id: 'khuvsgul-arrival',
        name: '홉스굴 공통 상세페이지 · 1일차부터 관광 (일차는 일정 탭)',
        canvasWidth: 860,
        fields: khuvsgulArrivalFields,
        sectionDefs: khuvsgul.sectionDefs,
        itineraryAfter: KHUVSGUL_ROUTE,
        dayByDay: true,
        routePanel: KHUVSGUL_ROUTE,
        autoRoute: { text: 'khuvsgul' },
        product: { name: 'フブスグル湖ツアー', duration: '', category: 'フブスグル湖', coverKey: 'img_fe1bbe2f' },
        productDefaults: KHUVSGUL_PRODUCT_PHOTOS,
        Component: khuvsgulArrivalTpl.pc,
        mobile: { canvasWidth: 430, Component: khuvsgulArrivalTpl.mobile },
    },
];

export function getDesignTemplate(id: string): DesignTemplateDef | undefined {
    return designTemplates.find(t => t.id === id);
}
