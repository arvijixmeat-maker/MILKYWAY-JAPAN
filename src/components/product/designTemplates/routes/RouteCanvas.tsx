import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { productImageSet, productImageUrl } from '../../../../utils/productImage';
import { AutoRouteMap } from './AutoRouteMap';
import { getRoute, useRoutes, isCustomRouteId, routesReady, type RouteBlock, type RouteMapKey } from './routeBlocks';

/**
 * 지역 루트 블록 하나 — 은하수 3박4일 시안 「03 루트」(PC 보드 k03 · 휴대폰 km3)와 같은 DOM · 같은 px(고비 공통 시안의 루트도 같은 모양).
 * 움직임(경유지 등장 · 동그라미 반짝임 · 세로 줄 채우기 · 지도 그리기)은 시안 보드의 CSS 를 그대로 쓴다(routes/routeAssets.json,
 * scripts/extract-route-assets.mjs 가 보드에서 떼어 냄) — 그래서 바깥 div 에 시안과 같은 class(wtb-k03 / wtb-km3)와 id(route-list · route-map).
 * 캔버스 폭: PC 860 · 휴대폰 430(보드와 같음) — 화면 폭에 맞춰 줄이는 것은 바깥(ScaledDesign · 보드 캔버스).
 */
export type RouteVariant = 'pc' | 'mobile';

interface Assets { css: Record<RouteVariant, string>; svg: Record<RouteMapKey, Record<RouteVariant, string>>; base: { grid: string; country: string } }
let assets: Assets | null = null;
let loading: Promise<Assets> | null = null;
const loadAssets = () => (loading ??= import('./routeAssets.json').then((m) => { assets = m.default as Assets; return assets; }));

const C = {
    white: 'var(--seed-static-color-static-white)',
    m800: 'var(--seed-scale-color-carrot-800)',
    m100: 'var(--seed-scale-color-carrot-100)',
    primary: 'var(--seed-semantic-color-primary)',
    g50: 'var(--seed-scale-color-gray-50)',
    g300: 'var(--seed-scale-color-gray-300)',
    g500: 'var(--seed-scale-color-gray-500)',
    g600: 'var(--seed-scale-color-gray-600)',
    g700: 'var(--seed-scale-color-gray-700)',
    g900: 'var(--seed-scale-color-gray-900)',
};

/**
 * 시안 보드의 px (PC k03 · 휴대폰 km3).
 * 시안은 위 진한 띠를 섹션 높이의 30% 로 그리는데, 경유지 수가 다른 루트에서는 띠가 소개 글보다 짧아질 수 있어
 * 「제목 · 소개 + 카드에 overlap 만큼 걸침」으로 그린다 — 시안 루트에서 띠 높이가 30% 와 같아지는 값(PC 590 · 휴대폰 333).
 */
const S = {
    pc: {
        w: 860, cls: 'wtb wtb-k03', top: 120, side: 50, bottom: 110, overlap: 68,
        label: 22, h2Top: 18, h2: 60, introTop: 28, intro: 23,
        cardTop: 64, cardPad: '56px 44px 40px', cardTitle: 36, mapTop: 28, listTop: 18,
        noteTop: 24, note: 18, trailLeft: 46, trailInset: 72, rowGap: 26, rowPad: '24px 0', num: 96, numFont: 24, textTop: 8, name: 27, move: 19, moveTop: 6, descTop: 10, desc: 21,
    },
    mobile: {
        w: 430, cls: 'wtb wtb-km3', top: 60, side: 25, bottom: 55, overlap: 24,
        label: 14, h2Top: 9, h2: 33, introTop: 14, intro: 14,
        cardTop: 32, cardPad: '28px 22px 20px', cardTitle: 20, mapTop: 14, listTop: 9,
        noteTop: 14, note: 12, trailLeft: 23, trailInset: 36, rowGap: 13, rowPad: '12px 0', num: 48, numFont: 15, textTop: 4, name: 17, move: 12, moveTop: 3, descTop: 5, desc: 13,
    },
} as const;

const pre: CSSProperties = { whiteSpace: 'pre-line' };

export function RouteCanvas({ route, variant }: { route: RouteBlock; variant: RouteVariant }) {
    const s = S[variant];
    const [a, setA] = useState<Assets | null>(assets);
    useEffect(() => { if (!a) void loadAssets().then(setA); }, [a]);
    const ref = useRef<HTMLDivElement>(null);

    // 시안과 같은 움직임: 루트 목록 · 지도가 화면에 들어오면 .play
    useEffect(() => {
        const root = ref.current;
        if (!root) return;
        const els = Array.from(root.querySelectorAll<HTMLElement>('[id="route-list"],[id="route-map"]'));
        if (!('IntersectionObserver' in window)) { els.forEach((el) => el.classList.add('play')); return; }
        const ios = els.map((el) => {
            const io = new IntersectionObserver((es) => es.forEach((x) => el.classList.toggle('play', x.isIntersecting)), { threshold: 0.15 });
            io.observe(el);
            return io;
        });
        return () => ios.forEach((io) => io.disconnect());
    }, [a, route.mapImage, route.mapSvg, route.stops.length, route.auto]);

    const intro = variant === 'mobile' && route.introMobile ? route.introMobile : route.intro;
    const svg = !route.mapImage && route.mapSvg && a ? a.svg[route.mapSvg]?.[variant] ?? '' : '';
    // React 19 는 객체가 새것이면 글이 같아도 innerHTML 을 다시 넣는다 — 그러면 지도에 붙인 .play 가 사라지고 관찰도 끊김
    const svgHtml = useMemo(() => ({ __html: svg }), [svg]);
    return (
        <div ref={ref} className={s.cls} style={{ width: s.w, margin: '0 auto', background: C.white, color: C.g900, overflow: 'hidden', wordBreak: 'auto-phrase', lineBreak: 'strict' } as CSSProperties}>
            {a && <style>{a.css[variant]}</style>}
            <section style={{ position: 'relative', isolation: 'isolate', background: C.g50, padding: `0 ${s.side}px ${s.bottom}px` }}>
                <div style={{ position: 'relative', isolation: 'isolate', margin: `0 -${s.side}px`, padding: `${s.top}px ${s.side}px ${s.cardTop + s.overlap}px`, background: C.m800 }}>
                {route.photo && (
                    <div aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: -1, overflow: 'hidden', background: C.m800 }}>
                        <img
                            src={productImageUrl(route.photo, 1280)}
                            srcSet={productImageSet(route.photo)}
                            sizes="100vw"
                            alt={route.photoAlt}
                            loading="lazy"
                            decoding="async"
                            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 62%' }}
                        />
                        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(0,40,36,0.62) 0%, rgba(0,40,36,0.5) 55%, rgba(0,40,36,0.72) 100%)' }} />
                    </div>
                )}
                <div style={{ textAlign: 'center', color: C.white }}>
                    {route.label && <div style={{ fontSize: s.label, fontWeight: 700, letterSpacing: '0.06em', color: 'rgba(255,255,255,0.6)' }}>{route.label}</div>}
                    {route.title && <h2 style={{ margin: `${s.h2Top}px 0 0`, fontSize: s.h2, lineHeight: 1.18, fontWeight: 700, letterSpacing: '-0.05em', ...pre }}>{route.title}</h2>}
                    {intro && <div style={{ marginTop: s.introTop, fontSize: s.intro, lineHeight: 1.7, fontWeight: 700, color: 'rgba(255,255,255,0.92)', ...pre }}>{intro}</div>}
                </div>
                </div>
                <div style={{ position: 'relative', marginTop: -s.overlap, padding: s.cardPad, borderRadius: 8, background: C.white }}>
                    {route.cardTitle && <div style={{ textAlign: 'center', fontSize: s.cardTitle, lineHeight: 1.35, fontWeight: 700, letterSpacing: '-0.04em', color: C.m800, ...pre }}>{route.cardTitle}</div>}
                    {route.mapImage ? (
                        <div style={{ marginTop: s.mapTop }}>
                            <img
                                src={productImageUrl(route.mapImage, 1280)}
                                srcSet={productImageSet(route.mapImage)}
                                sizes="100vw"
                                alt={`${route.title.replace(/\s+/g, ' ')} ルートマップ`}
                                loading="lazy"
                                decoding="async"
                                style={{ display: 'block', width: '100%', height: 'auto' }}
                            />
                        </div>
                    ) : route.auto && a ? (
                        <div style={{ marginTop: s.mapTop }}>
                            <AutoRouteMap points={route.auto.points} order={route.auto.order} base={a.base} variant={variant} title={route.title.replace(/\s+/g, ' ')} />
                        </div>
                    ) : svg ? (
                        <div style={{ marginTop: s.mapTop }} dangerouslySetInnerHTML={svgHtml} />
                    ) : null}
                    {route.stops.length > 0 && (
                        <div id="route-list" style={{ position: 'relative', marginTop: s.listTop, display: 'flex', flexDirection: 'column' }}>
                            <div aria-hidden="true" style={{ position: 'absolute', left: s.trailLeft, top: s.trailInset, bottom: s.trailInset, width: 3, borderRadius: 2, background: C.m100 }}>
                                <div className="trail-fill" style={{ position: 'absolute', left: 0, top: 0, width: '100%', borderRadius: 2, background: C.primary }} />
                            </div>
                            {route.stops.map((st, i) => (
                                <div key={i} className="stop-row" style={{ position: 'relative', display: 'flex', gap: s.rowGap, padding: s.rowPad }}>
                                    <div className="stop-num" style={{ position: 'relative', zIndex: 1, flex: `0 0 ${s.num}px`, height: s.num, borderRadius: '50%', background: C.white, border: `2px solid ${C.g300}`, boxSizing: 'border-box', color: C.m800, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: s.numFont, fontWeight: 700, textAlign: 'center', lineHeight: 1.15 }}>{st.day}</div>
                                    <div style={{ flex: 1, paddingTop: s.textTop }}>
                                        <div style={{ fontSize: s.name, fontWeight: 700, letterSpacing: '-0.03em', color: C.m800 }}>{st.name}</div>
                                        {st.move && <div style={{ marginTop: s.moveTop, fontSize: s.move, fontWeight: 700, color: C.g500 }}>{st.move}</div>}
                                        {st.desc && <div style={{ marginTop: s.descTop, fontSize: s.desc, lineHeight: 1.6, fontWeight: 400, color: C.g700, ...pre }}>{st.desc}</div>}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                    {route.note && <div style={{ marginTop: s.noteTop, textAlign: 'center', fontSize: s.note, lineHeight: 1.6, color: C.g600, ...pre }}>{route.note}</div>}
                </div>
            </section>
        </div>
    );
}

/**
 * 상품이 고른 루트들(순서대로) — 결합 투어(중앙 + 고비)는 블록이 차례로 이어진다.
 * 관리자가 만든 루트(rt-…) 목록은 그것을 고른 상품에서만 받는다.
 */
export function RouteStack({ ids, variant }: { ids: string[]; variant: RouteVariant }) {
    const needCustom = ids.some(isCustomRouteId);
    useRoutes(needCustom);
    const list = ids.map((id) => ({ id, r: getRoute(id) }));
    return (
        <>
            {list.map(({ id, r }) => (r
                ? <Fragment key={id}><RouteCanvas route={r} variant={variant} /></Fragment>
                // 관리자가 만든 루트를 아직 받는 중이면 자리만(받은 뒤 없으면 그리지 않음)
                : isCustomRouteId(id) && !routesReady() ? <div key={id} style={{ width: S[variant].w, margin: '0 auto', minHeight: variant === 'pc' ? 1400 : 800 }} /> : null))}
        </>
    );
}

