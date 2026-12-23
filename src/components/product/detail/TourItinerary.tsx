import { useMemo, useState } from 'react';
import type { TimelineContent, TourProduct } from '../../../types/product';
import { ImageLightbox } from '../../common/ImageLightbox';
import { SceneItinerary } from '../designTemplates/SceneItinerary';
import { getScene, isCustomSceneId, sceneDayOf, useCustomScenes, type SceneDay } from '../designTemplates/scenes';
import { DayScreen, PlainDay } from './DayScreens';
import { ItineraryAccordion, type OpenImages } from './ItineraryAccordion';
import { groupItinerary, type ItineraryDay } from './productDetailData';

/**
 * 상세페이지의 「日程」 본문 — 일차가 있는 상품은 모두 새 일차 화면(DAY BY DAY).
 *  - 시안 장면을 고른 일차: 장면(시안) 화면(보드 HTML)
 *  - 직접 만든 장면(「일차 장면 관리」)을 고른 일차: 같은 장면 캔버스 안에서 React(CustomSceneCanvas — 시안 장면과 같은 모양)
 *  - 장면이 없는 일차: 그 일차의 일정 항목 · 사진 · 설명 · 숙소 · 식사를 예전 일정표와 같은 내용으로 펼침(PlainDay)
 * 일차 묶음 · 번호는 예전 일정표와 같은 groupItinerary. 일차가 없는 상품만 예전 일정표.
 */
type Segment =
    | { kind: 'sceneDays'; days: SceneDay[] }
    | { kind: 'plainDay'; day: ItineraryDay; no: number }
    | { kind: 'waiting'; key: string };

/**
 * dayNoOffset = 관리자 미리보기(일차 하나만 그릴 때 그 일차 번호 - 1).
 * bleed = 휴대폰에서 섹션 좌우 여백(20px)을 되돌려 화면 끝까지 — 시안 안의 일정 자리처럼 이미 끝까지인 곳은 false.
 */
export function TourItinerary({ product, compact = false, dayNoOffset = 0, bleed = true }: { product: TourProduct; compact?: boolean; dayNoOffset?: number; bleed?: boolean }) {
    const grouped = useMemo(() => groupItinerary(product), [product]);
    const needCustom = grouped.days.some((d) => isCustomSceneId(d.info.sceneId));
    const customVersion = useCustomScenes(needCustom);
    const segments = useMemo(() => {
        const out: Segment[] = [];
        grouped.days.forEach((day, i) => {
            const no = i + 1 + dayNoOffset;
            const id = day.info.sceneId;
            const lines = () => day.events.filter((b) => b.type === 'timeline').map((b) => (b.content as TimelineContent)?.title ?? '');
            const meta = getScene(id);
            if (!meta) {
                // 직접 만든 장면 목록을 받는 중이면 자리만(받은 뒤 없는 장면이면 장면 없는 일차로)
                if (isCustomSceneId(id) && customVersion === 0) { out.push({ kind: 'waiting', key: day.key }); return; }
                out.push({ kind: 'plainDay', day, no });
                return;
            }
            const sd = sceneDayOf(day.info, lines(), no, grouped.days[i - 1]?.info.sceneId);
            const last = out[out.length - 1];
            if (last?.kind === 'sceneDays') last.days.push(sd);
            else out.push({ kind: 'sceneDays', days: [sd] });
        });
        return out;
    }, [grouped, dayNoOffset, customVersion]);
    const [lightbox, setLightbox] = useState<{ images: string[]; startIndex: number } | null>(null);
    const openImages: OpenImages = (images, startIndex) => setLightbox({ images, startIndex });
    const renderDay = (d: SceneDay, v: 'pc' | 'mobile') => <DayScreen day={d} productName={product.name} variant={v} />;

    if (grouped.days.length === 0) return <ItineraryAccordion product={product} compact={compact} />;
    return (
        // 휴대폰은 장면이 화면 끝까지(시안과 같은 430px 캔버스) — 섹션 좌우 여백 20px 를 되돌리고, 장면 없는 일차는 다시 20px 안쪽
        <div style={compact ? (bleed ? { margin: '0 -20px' } : undefined) : { borderRadius: 8, overflow: 'hidden' }}>
            {segments.map((s) => {
                switch (s.kind) {
                    case 'sceneDays': return <SceneItinerary key={`s${s.days[0].day}`} days={s.days} variant={compact ? 'mobile' : 'desktop'} renderDay={renderDay} />;
                    case 'waiting': return <div key={s.key} style={{ minHeight: compact ? 700 : 900 }} />;
                    default: return <PlainDay key={s.day.key} day={s.day} no={s.no} productName={product.name} compact={compact} onOpen={openImages} />;
                }
            })}
            {lightbox && <ImageLightbox images={lightbox.images} startIndex={lightbox.startIndex} onClose={() => setLightbox(null)} />}
        </div>
    );
}
