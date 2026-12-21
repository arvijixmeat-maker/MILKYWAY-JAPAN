import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import type { DesignBlockContent, DetailContentBlock, DetailSlide, DividerContent, TourProduct } from '../../../types/product';
import { ImageLightbox } from '../../common/ImageLightbox';
import { ResponsiveProductImage } from '../../common/ResponsiveProductImage';
import { SEED } from '../../../design-system';
import DesignBlockView, { ScaledDesign } from '../designTemplates/DesignBlockView';
import { RouteCanvas, RouteStack } from '../designTemplates/routes/RouteCanvas';
import { routeIdsOf, type RouteBlock } from '../designTemplates/routes/routeBlocks';
import { autoRouteFromDays } from '../designTemplates/routes/autoRoute';
import routeText from '../designTemplates/routes/routeText.json';
import { getCustomScene, getScene, isCustomSceneId, sceneDaysFromItinerary, useCustomScenes } from '../designTemplates/scenes';
import { DesignItinerary } from '../designTemplates/DesignItinerary';
import { getDesignTemplate } from '../designTemplates/registry';
import { productTitleValues, splitProductTitle } from '../designTemplates/boards/productTitle';
import type { SceneDay } from '../designTemplates/scenes/types';
import { DayScreen } from './DayScreens';
import { TourItinerary } from './TourItinerary';
import { priceRowsFromOptions } from '../designTemplates/pricing';
import { designHasOwnItinerary, designShowsItinerary, designTakesRoute, detailFlags, groupItinerary, tourImageAlt } from './productDetailData';

/**
 * Admin-authored tour content (detail blocks, photo groups) and the all-photos overlay, shared by
 * the PC and mobile tour detail and the itinerary accordion. `compact` switches to the mobile sizes.
 */

const hideBroken = (e: { currentTarget: HTMLImageElement }) => {
    e.currentTarget.style.visibility = 'hidden';
};

export { SlideGroup } from './SlideGroup';
import { SlideGroup } from './SlideGroup';

/**
 * 詳細情報: the admin-authored detail content (long images, slides, dividers, design templates).
 * A design template draws the day-by-day itinerary inside itself; that slot is the 日程 tab target.
 */
export function DetailBlocks({ product, compact = false }: { product: TourProduct; compact?: boolean }) {
    const blocks: DetailContentBlock[] = product.detailBlocks ?? [];
    const { hasItinerary } = detailFlags(product);
    const variant = compact ? 'mobile' : 'desktop';
    const imageStyle: CSSProperties = { width: '100%', height: 'auto', display: 'block', borderRadius: compact ? 0 : 8 };
    // Mobile detail content runs edge to edge, like the uploaded long artwork it usually is.
    const wrap: CSSProperties = { display: 'flex', flexDirection: 'column', gap: compact ? 24 : 28, margin: compact ? '0 -16px' : 0, minWidth: 0 };
    const priceRows = priceRowsFromOptions(product.pricingOptions);
    // 일정 탭에서 장면을 고른 일차들 — 장면 템플릿이 일차 화면으로 그린다
    const sceneDays = sceneDaysFromItinerary(product.itineraryBlocks);
    // 시안 안의 일차 중 직접 만든 장면 · 장면 없는 일차는 React(DayScreens)로 — 사진 · 설명이 빠지지 않게
    const renderDay = (d: SceneDay, v: 'pc' | 'mobile') => <DayScreen day={d} productName={product.name} variant={v} />;
    // The first template that draws the itinerary carries the 日程 tab's anchor.
    const planAnchor = blocks.findIndex((b) => b.type === 'design'
        && (designShowsItinerary(b.content as DesignBlockContent) || designHasOwnItinerary(b.content as DesignBlockContent)));
    // 지역 루트 블록(상품 「상세 정보」 탭에서 고른 것, 순서대로). 시안에 루트 섹션이 있으면(milky3 「03 루트」) 그 자리에, 없으면 블록 위치에 따로
    const routeIds = routeIdsOf(blocks);
    const routeHost = routeIds.length ? blocks.findIndex((b) => b.type === 'design' && designTakesRoute(b.content as DesignBlockContent)) : -1;
    /*
     * 루트를 고르지 않은 상품: 시안이 autoRoute 이면(고비 · 중앙몽골 공통) 일정 탭의 일차로 루트 목록 · 지도를 만든다(routes/autoRoute.ts).
     * 일차 번호는 일차 화면(TourItinerary)과 같은 groupItinerary. 지도에 찍히는 곳이 2곳 미만이면 시안의 루트 그대로.
     */
    const autoHost = routeIds.length ? -1 : blocks.findIndex((b) => b.type === 'design' && designTakesRoute(b.content as DesignBlockContent)
        && !!getDesignTemplate((b.content as DesignBlockContent)?.templateId ?? '')?.autoRoute);
    const days = useMemo(() => groupItinerary(product).days, [product]);
    const customVersion = useCustomScenes(autoHost >= 0 && days.some((d) => isCustomSceneId(d.info.sceneId)));
    const autoKey = autoHost >= 0 ? getDesignTemplate((blocks[autoHost].content as DesignBlockContent).templateId)?.autoRoute?.text : undefined;
    const auto = useMemo(() => (autoHost < 0 ? null : autoRouteFromDays(days, (id) => {
        const m = getScene(id);
        if (!m) return undefined;
        // 직접 만든 장면은 굵은 한 줄(subtitle)을 설명 기본값으로
        return { place: m.place, region: m.region, subtitle: m.subtitle || (isCustomSceneId(id) ? getCustomScene(id!)?.subtitle ?? '' : '') };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- customVersion: 직접 만든 장면 목록을 받은 뒤 다시
    }, autoKey)), [autoHost, autoKey, days, customVersion]);
    const autoText = autoHost >= 0 ? routeText[getDesignTemplate((blocks[autoHost].content as DesignBlockContent).templateId)!.autoRoute!.text] : null;
    const autoRouteOf = (tv: (key: string) => string): RouteBlock | null => {
        if (!auto || !autoText) return null;
        const t = splitProductTitle(product.name ?? '', product.duration ?? '');
        return {
            id: 'auto', name: '', group: '', active: true, mapImage: '',
            // 머리 글: 시안 루트의 영문 라벨 · 카드 제목 · 위 사진, 제목은 상품명(+ 기간). 시안의 소개 글 · ※ 메모는 그 시안 투어 이야기라 뺌
            label: autoText.label,
            title: t.duration ? `${t.name}
${t.duration}` : t.name,
            intro: '',
            photo: tv(autoText.photoKey ?? ''),
            photoAlt: autoText.photoAlt,
            cardTitle: autoText.cardTitle,
            stops: auto.stops,
            auto: { points: auto.points, order: auto.order },
        };
    };
    const renderRoute = (v: 'pc' | 'mobile', tv: (key: string) => string) => {
        if (routeIds.length) return <RouteStack ids={routeIds} variant={v} />;
        const r = autoRouteOf(tv);
        return r ? <RouteCanvas route={r} variant={v} /> : null;
    };
    const standaloneRoutes = routeIds.length > 0 && routeHost < 0 ? (
        <ScaledDesign canvasWidth={compact ? 430 : 860}>
            <RouteStack ids={routeIds} variant={compact ? 'mobile' : 'pc'} />
        </ScaledDesign>
    ) : null;

    if (blocks.some((b) => b.type !== 'route')) {
        return (
            <div style={wrap}>
                {blocks.map((b, i) => {
                    const key = b.id || i;
                    if (b.type === 'route') return standaloneRoutes ? <div key={key}>{standaloneRoutes}</div> : null;
                    if (b.type === 'image') {
                        const url = typeof b.content === 'string' ? b.content : '';
                        if (!url) return null;
                        return <ResponsiveProductImage key={key} src={url} alt={`${product.name} 詳細${i + 1}｜モンゴル旅行・モンゴルツアー`} loading="lazy" decoding="async" onError={hideBroken} style={imageStyle} />;
                    }
                    if (b.type === 'slide') return <SlideGroup key={key} slide={b.content as DetailSlide} productName={product.name} compact={compact} bleed={compact} />;
                    if (b.type === 'divider') {
                        const divider = b.content as DividerContent;
                        return <div key={key} style={{ height: divider.height, margin: compact ? '0 16px' : 0, borderBottom: divider.style === 'line' ? `1px solid ${SEED.color.gray200}` : 'none' }} />;
                    }
                    if (b.type === 'design') {
                        // A template with its own day pages (winter) skips the itinerary-tab timeline.
                        const own = designHasOwnItinerary(b.content as DesignBlockContent);
                        const dayByDay = !!getDesignTemplate((b.content as DesignBlockContent)?.templateId ?? '')?.dayByDay;
                        return (
                            <div key={key} style={{ borderRadius: compact ? 0 : 8, overflow: 'hidden' }}>
                                <DesignBlockView
                                    content={b.content as DesignBlockContent}
                                    variant={variant}
                                    planAnchorId={own && i === planAnchor ? 'td-plan' : undefined}
                                    itinerarySlot={hasItinerary && !own ? (
                                        <div id={i === planAnchor ? 'td-plan' : undefined} style={{ scrollMarginTop: 140 }}>
                                            {/* 장면을 고른 일차가 하나라도 있으면 새 일차 화면(장면 없는 일차도 모두 펼침), 하나도 없으면 예전 일정표 */}
                                            {sceneDays || dayByDay
                                                ? <TourItinerary product={product} compact={compact} bleed={false} />
                                                : <DesignItinerary product={product} variant={variant} />}
                                        </div>
                                    ) : undefined}
                                    valueOverrides={{ ...productTitleValues(product.name, product.duration), ...(priceRows ? { price_rows: priceRows } : {}) }}
                                    productId={product.id}
                                    days={sceneDays}
                                    renderDay={renderDay}
                                    renderRoute={i === routeHost || (i === autoHost && auto) ? renderRoute : undefined}
                                />
                            </div>
                        );
                    }
                    return null;
                })}
            </div>
        );
    }

    return (
        <div style={wrap}>
            {standaloneRoutes}
            {(product.detailImages ?? []).map((img, i) => (
                <ResponsiveProductImage key={i} src={img} alt={`${product.name} 詳細${i + 1}｜モンゴル旅行・モンゴルツアー`} loading="lazy" decoding="async" onError={hideBroken} style={imageStyle} />
            ))}
            {(product.detailSlides ?? []).map((s) => (
                <SlideGroup key={s.id} slide={s} productName={product.name} compact={compact} bleed={compact} />
            ))}
        </div>
    );
}

// ───────────────────────── all-photos overlay ─────────────────────────

/** 全ての写真: every gallery photo in a grid; a photo opens the zoom viewer. */
export function PhotoOverlay({ title, images, onClose }: { title: string; images: string[]; onClose: () => void }) {
    const [zoom, setZoom] = useState<number | null>(null);

    useEffect(() => {
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && zoom === null) onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => {
            document.body.style.overflow = prev;
            window.removeEventListener('keydown', onKey);
        };
    }, [onClose, zoom]);

    return (
        <div role="dialog" aria-modal="true" aria-label="全ての写真" data-mw-overlay="" style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(10,31,46,0.92)', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '16px 24px', color: '#FFFFFF' }}>
                <span style={{ fontSize: 15, fontWeight: 700, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}・写真 {images.length}枚</span>
                <button type="button" onClick={onClose} aria-label="閉じる" style={{ width: 44, height: 44, flexShrink: 0, border: 0, borderRadius: '50%', background: 'rgba(255,255,255,0.12)', fontSize: 22, color: '#FFFFFF', cursor: 'pointer', padding: 0 }}>×</button>
            </div>
            <div style={{ flex: 1, overflowY: 'auto', padding: '0 24px 32px' }}>
                <div style={{ maxWidth: 1000, margin: '0 auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,300px),1fr))', gap: 10 }}>
                    {images.map((img, i) => (
                        <button key={i} type="button" onClick={() => setZoom(i)} aria-label={`写真${i + 1}を拡大`} style={{ position: 'relative', width: '100%', aspectRatio: '4/3', borderRadius: 8, overflow: 'hidden', background: '#1F3647', border: 0, padding: 0, cursor: 'zoom-in' }}>
                            <ResponsiveProductImage src={img} alt={tourImageAlt(title, i)} loading="lazy" decoding="async" onError={hideBroken} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                        </button>
                    ))}
                </div>
            </div>
            {zoom !== null && <ImageLightbox images={images} startIndex={zoom} onClose={() => setZoom(null)} />}
        </div>
    );
}
