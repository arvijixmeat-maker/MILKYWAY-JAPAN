import type { DesignTemplateDef } from './types';
import { horseTrekFields, horseTrekSectionDefs } from './horseTrekFields';
import HorseTrekTemplate from './HorseTrekTemplate';
import HorseTrekMobileTemplate from './HorseTrekMobileTemplate';
import { winterFields, winterSectionDefs } from './winter/winterFields';
import { WINTER_ITINERARY_SECTION, WinterMobileTemplate, WinterTemplate } from './winter/WinterTemplate';

/**
 * 사용 가능한 디자인 템플릿 목록.
 * 새 디자인을 추가할 때: 템플릿 컴포넌트 + 필드 매니페스트를 만들고 여기에 등록한다.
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
        // functions/lib/winterDays.ts 의 WINTER_TEMPLATE_ID 와 같아야 함(검색엔진용 일정 글)
        id: 'winter-central',
        name: '겨울 중앙몽골 4박5일 상세페이지 (일정 포함)',
        canvasWidth: 860,
        fields: winterFields,
        sectionDefs: winterSectionDefs,
        // 일차별 일정 페이지가 템플릿 안에 있으므로 상품 일정탭의 일정표는 따로 그리지 않는다
        itineraryBuiltIn: WINTER_ITINERARY_SECTION,
        Component: WinterTemplate,
        mobile: {
            canvasWidth: 430,
            Component: WinterMobileTemplate,
        },
    },
];

export function getDesignTemplate(id: string): DesignTemplateDef | undefined {
    return designTemplates.find(t => t.id === id);
}
