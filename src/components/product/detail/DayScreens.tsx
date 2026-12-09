import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { DayInfoContent, DetailContentBlock } from '../../../types/product';
import { SEED } from '../../../design-system';
import { ImageLightbox } from '../../common/ImageLightbox';
import { getCustomScene } from '../designTemplates/scenes';
import { CustomSceneCanvas, type CanvasVariant } from '../designTemplates/scenes/CustomSceneCanvas';
import type { SceneDay } from '../designTemplates/scenes/types';
import { DayBody, type OpenImages } from './ItineraryAccordion';
import { isMeaningfulItineraryBlock, type ItineraryDay } from './productDetailData';

/**
 * 새 일정 화면(DAY BY DAY)의 일차 한 장 — React 로 그리는 두 가지:
 *  - PlainDay: 장면이 없는 일차. 그 일차의 일정 항목 · 사진 · 설명 · 숙소 · 식사를 예전 일정표와 같은 내용으로 모두 펼침
 *  - 직접 만든 장면(「일차 장면 관리」): CustomSceneCanvas — 시안 장면과 같은 배치 · 크기
 * 시안에서 떼어 낸 장면은 이것이 아니라 보드 HTML(BoardTemplate)로 그린다.
 * 고객 화면이라 글은 일본어 값만 — 장면의 한국어 이름 · 분류는 그리지 않는다.
 */

const pad = (compact: boolean) => (compact ? '48px 20px 40px' : '72px 48px 56px');

function DayHead({ no, title, sub, desc, compact }: { no: number | string; title?: string; sub?: string; desc?: string; compact: boolean }) {
    return (
        <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: compact ? 12 : 13, fontWeight: 700, letterSpacing: '0.08em', color: SEED.color.mint700 }}>DAY {no}</div>
            <h3 style={{ margin: '8px 0 0', fontSize: compact ? 24 : 32, fontWeight: 700, lineHeight: 1.35, letterSpacing: '-0.03em', color: SEED.color.gray900 }}>
                {no}日目{title && <span style={{ marginLeft: compact ? 8 : 12, color: SEED.color.mint700 }}>{title}</span>}
            </h3>
            {sub && <div style={{ marginTop: 8, fontSize: 13, color: SEED.color.gray600 }}>{sub}</div>}
            {desc && <p style={{ margin: '14px auto 0', maxWidth: 600, fontSize: compact ? 14 : 15, lineHeight: 1.8, color: SEED.color.gray700, whiteSpace: 'pre-wrap' }}>{desc}</p>}
        </div>
    );
}

/** 장면 없는 일차 — 장면 화면과 같은 머리(「N日目 지역」) 아래에 그 일차의 일정을 모두 펼친다 */
export function PlainDay({ day, no, productName, compact, onOpen }: { day: ItineraryDay; no: number; productName: string; compact: boolean; onOpen: OpenImages }) {
    const c = day.info;
    const sub = [c.dayDate?.trim(), c.moveTime?.trim()].filter(Boolean).join(' ・ ');
    return (
        <section style={{ padding: pad(compact), background: SEED.color.paperDefault }}>
            <DayHead no={no} title={c.title?.trim()} sub={sub} compact={compact} />
            <div style={{ maxWidth: 680, margin: `${compact ? 28 : 36}px auto 0` }}>
                <DayBody day={day} productName={productName} compact={compact} onOpen={onOpen} />
            </div>
        </section>
    );
}

/** 일차 정보 + 그 뒤의 블록 → 아코디언과 같은 일차 묶음(빈 블록은 뺌) */
export const itineraryDayOf = (key: string, info: DayInfoContent, events: DetailContentBlock[]): ItineraryDay => ({
    key,
    info,
    events: events.filter((b) => b.type !== 'dayInfo' && isMeaningfulItineraryBlock(b)) as ItineraryDay['events'],
});

/**
 * 시안 캔버스(BoardTemplate · SceneItinerary — 폭 PC 860 · 휴대폰 430, 화면에 맞춰 줄어듦) 안에서 React 로 그리는 일차:
 * 직접 만든 장면, 장면 없는 일차. 사진 확대는 이 일차 안에서 연다. 일차 정보도 장면도 없으면(시안 기본 순서) 그리지 않음.
 */
export function DayScreen({ day, productName, variant }: { day: SceneDay; productName: string; variant: CanvasVariant }): ReactNode {
    const [lightbox, setLightbox] = useState<{ images: string[]; startIndex: number } | null>(null);
    const onOpen: OpenImages = (images, startIndex) => setLightbox({ images, startIndex });
    const scene = getCustomScene(day.sceneId);
    let body: ReactNode = null;
    if (scene) body = <CustomSceneCanvas scene={scene} day={day} variant={variant} onOpen={onOpen} />;
    else if (day.info) {
        // 장면 없는 일차는 실제 화면 크기 글자로 만든 화면 — PC 캔버스(실제의 약 1.25배)에서는 zoom 으로 같은 비율에
        body = (
            <div style={variant === 'pc' ? { width: 688, zoom: 1.25, margin: '0 auto', overflow: 'hidden' } : { width: 430, margin: '0 auto', overflow: 'hidden' }}>
                <PlainDay day={itineraryDayOf(`d${day.day}`, day.info, day.events ?? [])} no={day.day} productName={productName} compact={variant === 'mobile'} onOpen={onOpen} />
            </div>
        );
    }
    if (!body) return null;
    return (
        <>
            {body}
            {/* 시안 캔버스는 transform 으로 줄어 있어 fixed 가 화면 기준이 아니게 됨 — 사진 확대는 body 에 */}
            {lightbox && createPortal(<ImageLightbox images={lightbox.images} startIndex={lightbox.startIndex} onClose={() => setLightbox(null)} />, document.body)}
        </>
    );
}
