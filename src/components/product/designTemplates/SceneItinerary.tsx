import type { ReactNode } from 'react';
import { ScaledDesign } from './DesignBlockView';
import { makeBoardTemplate } from './boards/BoardTemplate';
import type { SceneDay } from './scenes/types';

/**
 * 시안 장면(보드 HTML)을 고른 연속된 일차들 — TourItinerary 가 시안 장면 일차만 묶어서 넘긴다
 * 직접 만든 장면(「일차 장면 관리」)의 일차는 같은 캔버스 안에서 renderDay(React)로 그린다. 장면 없는 일차는 TourItinerary 가 따로.
 */
const Days = makeBoardTemplate({
    load: { pc: async () => [], mobile: async () => [] },
    sectionDefs: [],
    fields: [],
    defaultScenes: [],
    scenesOnly: true,
});
const none = () => '';

export function SceneItinerary({ days, variant, renderDay }: { days: SceneDay[]; variant: 'desktop' | 'mobile'; renderDay?: (day: SceneDay, variant: 'pc' | 'mobile') => ReactNode }) {
    const mobile = variant === 'mobile';
    const Tpl = mobile ? Days.mobile : Days.pc;
    return (
        <ScaledDesign canvasWidth={mobile ? 430 : 860}>
            <Tpl v={none} days={days} renderDay={renderDay} />
        </ScaledDesign>
    );
}
