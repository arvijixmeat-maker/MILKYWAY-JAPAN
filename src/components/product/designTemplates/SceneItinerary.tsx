import { ScaledDesign } from './DesignBlockView';
import { makeBoardTemplate } from './boards/BoardTemplate';
import type { SceneDay } from './scenes/types';

/**
 * 상세페이지 시안이 없는 상품의 「日程」 — 일정 탭에서 장면을 고른 일차가 하나라도 있으면
 * 시안 안에서와 같은 일차 화면(장면, 장면 없는 일차는 기본 일차 모양)으로 그린다.
 * 장면을 하나도 고르지 않은 상품은 예전처럼 ItineraryAccordion.
 */
const Days = makeBoardTemplate({
    load: { pc: async () => [], mobile: async () => [] },
    sectionDefs: [],
    fields: [],
    defaultScenes: [],
    scenesOnly: true,
});
const none = () => '';

export function SceneItinerary({ days, variant }: { days: SceneDay[]; variant: 'desktop' | 'mobile' }) {
    const mobile = variant === 'mobile';
    const Tpl = mobile ? Days.mobile : Days.pc;
    return (
        <ScaledDesign canvasWidth={mobile ? 430 : 860}>
            <Tpl v={none} days={days} />
        </ScaledDesign>
    );
}
