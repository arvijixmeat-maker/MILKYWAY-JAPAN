import { useMemo, useState } from 'react';
import type { TimelineContent, TourProduct } from '../../../types/product';
import { SEED } from '../../../design-system';
import { ImageLightbox } from '../../common/ImageLightbox';
import { SceneItinerary } from '../designTemplates/SceneItinerary';
import { getScene, sceneDayOf, type SceneDay } from '../designTemplates/scenes';
import { DayBody, ItineraryAccordion, type OpenImages } from './ItineraryAccordion';
import { groupItinerary, type ItineraryDay } from './productDetailData';

/**
 * 상세페이지의 「日程」 본문 — 일차가 있는 상품은 모두 새 일차 화면(DAY BY DAY).
 * 장면을 고른 일차는 장면(시안) 화면, 장면이 없는 일차는 그 일차의 일정 항목 · 사진 · 설명 · 숙소 · 식사를
 * 예전 일정표와 같은 내용으로 펼쳐 그린다(아무것도 빠지지 않게 — 본문은 아코디언의 DayBody 를 같이 씀).
 * 일차 묶음 · 번호는 예전 일정표와 같은 groupItinerary. 일차가 없는 상품만 예전 일정표.
 */
type Segment = { kind: 'sceneDays'; days: SceneDay[] } | { kind: 'plainDay'; day: ItineraryDay; no: number };

/** dayNoOffset = 관리자 미리보기(일차 하나만 그릴 때 그 일차 번호 - 1) */
export function TourItinerary({ product, compact = false, dayNoOffset = 0 }: { product: TourProduct; compact?: boolean; dayNoOffset?: number }) {
    const grouped = useMemo(() => groupItinerary(product), [product]);
    const segments = useMemo(() => {
        const out: Segment[] = [];
        grouped.days.forEach((day, i) => {
            const no = i + 1 + dayNoOffset;
            if (!getScene(day.info.sceneId)) { out.push({ kind: 'plainDay', day, no }); return; }
            const lines = day.events.filter((b) => b.type === 'timeline').map((b) => (b.content as TimelineContent)?.title ?? '');
            const sd = sceneDayOf(day.info, lines, no);
            const last = out[out.length - 1];
            if (last?.kind === 'sceneDays') last.days.push(sd);
            else out.push({ kind: 'sceneDays', days: [sd] });
        });
        return out;
    }, [grouped, dayNoOffset]);
    const [lightbox, setLightbox] = useState<{ images: string[]; startIndex: number } | null>(null);
    const openImages: OpenImages = (images, startIndex) => setLightbox({ images, startIndex });

    if (grouped.days.length === 0) return <ItineraryAccordion product={product} compact={compact} />;
    return (
        // 휴대폰은 장면이 화면 끝까지(시안과 같은 430px 캔버스) — 섹션 좌우 여백 20px 를 되돌리고, 장면 없는 일차는 다시 20px 안쪽
        <div style={compact ? { margin: '0 -20px' } : { borderRadius: 8, overflow: 'hidden' }}>
            {segments.map((s) => (s.kind === 'sceneDays'
                ? <SceneItinerary key={`s${s.days[0].day}`} days={s.days} variant={compact ? 'mobile' : 'desktop'} />
                : <PlainDay key={s.day.key} day={s.day} no={s.no} productName={product.name} compact={compact} onOpen={openImages} />))}
            {lightbox && <ImageLightbox images={lightbox.images} startIndex={lightbox.startIndex} onClose={() => setLightbox(null)} />}
        </div>
    );
}

/** 장면 없는 일차 — 장면 화면과 같은 머리(「N日目 지역」) 아래에 그 일차의 일정을 모두 펼친다 */
function PlainDay({ day, no, productName, compact, onOpen }: { day: ItineraryDay; no: number; productName: string; compact: boolean; onOpen: OpenImages }) {
    const c = day.info;
    const title = c.title?.trim();
    const sub = [c.dayDate?.trim(), c.moveTime?.trim()].filter(Boolean).join(' ・ ');
    return (
        <section style={{ padding: compact ? '48px 20px 40px' : '72px 48px 56px', background: SEED.color.paperDefault }}>
            <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: compact ? 12 : 13, fontWeight: 700, letterSpacing: '0.08em', color: SEED.color.mint700 }}>DAY {no}</div>
                <h3 style={{ margin: '8px 0 0', fontSize: compact ? 24 : 32, fontWeight: 700, lineHeight: 1.35, letterSpacing: '-0.03em', color: SEED.color.gray900 }}>
                    {no}日目{title && <span style={{ marginLeft: compact ? 8 : 12, color: SEED.color.mint700 }}>{title}</span>}
                </h3>
                {sub && <div style={{ marginTop: 8, fontSize: 13, color: SEED.color.gray600 }}>{sub}</div>}
            </div>
            <div style={{ maxWidth: 680, margin: `${compact ? 28 : 36}px auto 0` }}>
                <DayBody day={day} productName={productName} compact={compact} onOpen={onOpen} />
            </div>
        </section>
    );
}
