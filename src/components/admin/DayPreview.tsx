import { useDeferredValue, useMemo } from 'react';
import type { DetailContentBlock, TourProduct } from '../../types/product';
import { TourItinerary } from '../product/detail/TourItinerary';
import { isMeaningfulItineraryBlock, type ItineraryBlock } from '../product/detail/productDetailData';

/**
 * 일정 탭의 오른쪽 칸 — 이 일차가 고객 화면(휴대폰 375px)에 나오는 모양 그대로.
 * 고객 화면과 같은 컴포넌트(TourItinerary)를 그대로 쓰므로 장면 · 사진 · 설명 · 숙소 · 식사가 똑같이 보인다.
 * 입력할 때마다 사진을 다시 그리지 않게 입력값은 한 박자 늦춰(useDeferredValue) 받는다.
 */
export function DayPreview({ blocks, dayNo, productName }: { blocks: DetailContentBlock[]; dayNo: number; productName: string }) {
    const deferred = useDeferredValue(blocks);
    const product = useMemo(() => ({ name: productName, itineraryBlocks: deferred }) as unknown as TourProduct, [deferred, productName]);
    const info = deferred[0];
    const shown = !!info && info.type === 'dayInfo' && isMeaningfulItineraryBlock(info as ItineraryBlock);
    return (
        <div className="day-preview">
            <div className="day-preview-head">고객 화면 미리보기 · 휴대폰</div>
            {shown ? (
                <div className="day-preview-body">
                    <TourItinerary product={product} compact dayNoOffset={dayNo - 1} />
                </div>
            ) : (
                <p className="muted" style={{ margin: 0, padding: 16, fontSize: 12.5, lineHeight: 1.7 }}>
                    일차 제목 · 식사 · 숙소 중 하나를 넣거나 일차 장면을 고르면 고객 화면에 이 일차가 나옵니다. 지금은 빈 일차라 고객 화면에서 건너뜁니다.
                </p>
            )}
        </div>
    );
}
