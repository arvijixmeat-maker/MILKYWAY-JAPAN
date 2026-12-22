import type { CSSProperties } from 'react';
import { SEED } from '../../design-system';
import { DAY_ONE_LABEL, isDayOneTour } from '../../lib/dayOneTour';

/** 1일차 아침 출발 배지 — 여행 타입 배지와 같은 모양 · 크기(부르는 곳에서 style 로 맞춤), 색만 진한 회색. 해당 상품이 아니면 안 그림 */
export function DayOneBadge({ tags, style }: { tags: unknown; style?: CSSProperties }) {
    if (!isDayOneTour(tags)) return null;
    return (
        <span
            style={{
                display: 'inline-flex', alignItems: 'center', boxSizing: 'border-box', height: 24, padding: '0 8px', borderRadius: 6, flexShrink: 0,
                background: SEED.color.gray900, color: SEED.color.gray00, fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap', pointerEvents: 'none', ...style,
            }}
        >
            {DAY_ONE_LABEL}
        </span>
    );
}
