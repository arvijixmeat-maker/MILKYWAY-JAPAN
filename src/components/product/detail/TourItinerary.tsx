import { useMemo } from 'react';
import type { TourProduct } from '../../../types/product';
import { SceneItinerary, allDaysHaveScenes } from '../designTemplates/SceneItinerary';
import { sceneDaysFromItinerary } from '../designTemplates/scenes';
import { ItineraryAccordion } from './ItineraryAccordion';

/**
 * 상세페이지의 「日程」 본문. 일정 탭에서 모든 일차에 장면을 고른 상품은 새 일차 화면(DAY BY DAY),
 * 아니면 예전 아코디언. 상세페이지 시안이 없어도 일정 탭만으로 새 화면이 나온다.
 */
export function TourItinerary({ product, compact = false }: { product: TourProduct; compact?: boolean }) {
    const days = useMemo(() => sceneDaysFromItinerary(product.itineraryBlocks), [product.itineraryBlocks]);
    if (allDaysHaveScenes(days)) {
        return (
            // 휴대폰은 화면 끝까지(시안과 같은 430px 캔버스) — 섹션 좌우 여백 20px 를 되돌린다
            <div style={compact ? { margin: '0 -20px' } : { borderRadius: 8, overflow: 'hidden' }}>
                <SceneItinerary days={days} variant={compact ? 'mobile' : 'desktop'} />
            </div>
        );
    }
    return <ItineraryAccordion product={product} compact={compact} />;
}
