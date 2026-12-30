import type { DesignTemplateDef } from './types';
import { horseTrekFields, horseTrekSectionDefs } from './horseTrekFields';
import HorseTrekTemplate from './HorseTrekTemplate';
import HorseTrekMobileTemplate from './HorseTrekMobileTemplate';
import type { BoardFieldsFile } from './boards/BoardTemplate';
import centralData from './boards/centralsummer/fields.json';
import ridingData from './boards/riding/fields.json';
import { CentralSummerMobile, CentralSummerPc, regionTemplate } from './boards/centralsummer/CentralSummerTemplate';
import { COVERS, coversOf, regionFields, type RegionId } from './boards/centralsummer/regions';

/*
 * 아티팩트 시안에서 옮긴 디자인(node scripts/import-design.mjs <이름> …). 보드 HTML 은 그 상품을 열 때만 따로 받는다.
 * 계획 섹션(「日程」 탭이 가는 곳)은 scripts/designs/<이름>.mjs 의 itinerarySection 과 같아야 한다.
 *
 * 은하수 3박4일(milky-summer-4d)은 2026-12-09 오너 요청으로 목록에서 뺌(쓰는 상품 0개). boards/milky3 파일은 남김 —
 * 모든 루트가 쓰는 CSS · 자동 루트 지도 바탕(extract-route-assets.mjs) · 내장 루트 route-milky3-central · 장면 글이 거기서 나옴.
 */
/*
 * 중앙몽골 공통 상세(boards/centralsummer) — 2026-12-23 오너 요청으로 새 시안(아티팩트 「중앙몽골 공통 상세페이지」 일본어)으로 바꿈.
 * 숙소 날짜 · 코스 지도와 목록 · 여행지는 상품 일정 탭의 일차에서 채우고, 일차 화면은 「특전」 뒤, 마지막 사진 모음(「특별한 순간」)은 일정이 끝난 뒤에 둔다(2026-12-23 오너 요청).
 * 예전 시안(boards/centralcommon)은 홉스굴 공통 · 자동 루트 글(routeText.json)이 거기서 나와 남겨 둔다.
 */
const central = centralData as unknown as BoardFieldsFile;
const ridingBoard = ridingData as unknown as BoardFieldsFile;
const ridingTemplate = regionTemplate('riding');

const CENTRAL_PERKS = '특전';
/* 상품별 표지 사진 — 중앙몽골 · 고비 · 홉스굴 · 승마 17개 상품이 모두 다른 사진(2026-12-23 오너 요청, regionPhotos.json 의 covers) */
const CENTRAL_COVERS = coversOf(['prod-1771904050522', 'prod-1773292439567', 'prod-1772687629599', 'prod-1774837755080']);

/*
 * 고비사막 · 홉스굴 공통 상세 — 중앙몽골 공통과 같은 배치 · 같은 순서(디자인 → 일정 → 마지막 사진 모음), 글 · 사진 · 지도만 지역에 맞게
 * (boards/centralsummer/regions.ts, 2026-12-23 오너 요청). 숙소(고급 · 일반 게르), 현지 출발, 식사, 체험은 상품 일정에서 가려내므로
 * 홉스굴 세 템플릿은 같은 화면을 쓴다(상품에 저장된 id 때문에 셋 다 남김).
 * 예전 보드(boards/gobi · boards/khuvsgul)는 내장 루트 블록 · 장면이 쓰고 있어 파일은 남겨 둔다.
 */
const regionDef = (region: RegionId, id: string, name: string, product: DesignTemplateDef['product'], products: string[]): DesignTemplateDef => {
    const tpl = regionTemplate(region);
    return {
        id, name, canvasWidth: 860, product,
        fields: regionFields(region, central.fields, COVERS[products[0]]),
        sectionDefs: central.sectionDefs,
        itineraryAfter: CENTRAL_PERKS,
        dayByDay: true,
        productDefaults: coversOf(products),
        Component: tpl.pc,
        mobile: { canvasWidth: 430, Component: tpl.mobile },
    };
};
const khuvsgulProduct = { name: 'フブスグル湖と大自然ツアー', duration: '', category: 'フブスグル湖', coverKey: 'cover' };
const kh = (...n: number[]) => n.map((i) => `prod-179791600000${i}`);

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
    regionDef('gobi', 'gobi-signature', '고비사막 공통 상세페이지 (일차는 일정 탭)', { name: 'ゴビ砂漠 大自然ツアー', duration: '', category: 'ゴビ砂漠', coverKey: 'cover' }, ['prod-1779090515350', 'prod-1780986540559']),
    {
        id: 'central-signature',
        name: '중앙몽골 공통 상세페이지 (일차는 일정 탭)',
        canvasWidth: 860,
        fields: central.fields,
        sectionDefs: central.sectionDefs,
        itineraryAfter: CENTRAL_PERKS,
        dayByDay: true,
        // 기간은 상품마다 달라 비움. 카테고리 이름이 없으면(로컬 DB 등) 건너뜀
        product: { name: '銀河砂漠＆温泉満喫ツアー', duration: '', category: '中央モンゴル', coverKey: 'cover' },
        productDefaults: CENTRAL_COVERS,
        Component: CentralSummerPc,
        mobile: { canvasWidth: 430, Component: CentralSummerMobile },
    },
    regionDef('khuvsgul', 'khuvsgul-signature', '홉스굴 공통 상세페이지 · 풀패키지 (일차는 일정 탭)', khuvsgulProduct, kh(1, 3)),
    regionDef('khuvsgul', 'khuvsgul-standard', '홉스굴 공통 상세페이지 · 실속형 일반 게르 (일차는 일정 탭)', khuvsgulProduct, kh(2, 4)),
    regionDef('khuvsgul', 'khuvsgul-arrival', '홉스굴 공통 상세페이지 · 1일차부터 관광 (일차는 일정 탭)', khuvsgulProduct, kh(5, 6, 7, 8, 9)),
    {
        // 승마 시안(아티팩트 「승마 여행 공통」 일본어, 2026-12-30 오너 요청) — 순서는 다른 상품과 같다: 디자인 → 일정 → 마지막 사진 모음
        id: 'riding-signature', name: '승마 공통 상세페이지 (일차는 일정 탭)', canvasWidth: 860,
        product: { name: 'モンゴル乗馬旅行', duration: '4泊5日', category: 'モンゴル乗馬旅行', coverKey: 'cover' },
        fields: ridingBoard.fields,
        sectionDefs: ridingBoard.sectionDefs,
        itineraryAfter: CENTRAL_PERKS,
        dayByDay: true,
        productDefaults: coversOf(['prod-1775007433482', ...[1, 2, 3, 4].map((i) => `prod-179853000000${i}`)]),
        Component: ridingTemplate.pc,
        mobile: { canvasWidth: 430, Component: ridingTemplate.mobile },
    },
];

export function getDesignTemplate(id: string): DesignTemplateDef | undefined {
    return designTemplates.find(t => t.id === id);
}
