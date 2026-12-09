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

/**
 * 시안 밖에서 일차 화면으로 그려도 되는가 — 모든 일차에 장면이 있을 때만.
 * 장면 없는 일차의 기본 모양은 일정 제목만 그려 일정 사진 · 설명이 고객 화면에서 사라지므로,
 * 일부 일차만 장면을 고른 상품은 예전 일정표 그대로 둔다(시안 안의 일차는 예전처럼 하나만 있어도 장면 화면).
 */
export const allDaysHaveScenes = (days: SceneDay[] | null | undefined): days is SceneDay[] =>
    !!days && days.length > 0 && days.every((d) => !!d.sceneId);

export function SceneItinerary({ days, variant }: { days: SceneDay[]; variant: 'desktop' | 'mobile' }) {
    const mobile = variant === 'mobile';
    const Tpl = mobile ? Days.mobile : Days.pc;
    return (
        <ScaledDesign canvasWidth={mobile ? 430 : 860}>
            <Tpl v={none} days={days} />
        </ScaledDesign>
    );
}
