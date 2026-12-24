import { useEffect, useRef, useState } from 'react';
import { useHomeData } from '../../hooks/useHomeData';
import { useWishlist } from '../../hooks/useWishlist';
import { BenefitBandDesktop, MagazineDesktop } from '../home-desktop/HomeSections.desktop';
import { SeedRoundButton } from '../home-seed/SeedParts';
import { MLoading, MPhoto } from '../mobile/mobileUi';
import { BestList, CountPill, Crumbs, PlanRadios, QueryChip, SortSelect, SuggestList, ToursEmpty } from '../tours-seed/ToursParts';
import { TourCard } from '../tour-card/TourCard';
import { useTourList, type TourList } from '../tours-seed/toursSeed';
import { SEED } from '../../design-system';

/* PC tour list (Claude Design 「홈·공통」 Tours). */

const CIRCLE = 180;
// 32 (the design has 40) lets five areas fit the 1056px column without arrows.
const CIRCLE_GAP = 32;

/** Round area photos; arrows appear when they do not all fit. */
function RegionCircles({ t }: { t: TourList }) {
    const ref = useRef<HTMLDivElement>(null);
    const [edge, setEdge] = useState({ start: true, end: true });
    const read = () => {
        const el = ref.current;
        if (el) setEdge({ start: el.scrollLeft <= 2, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 });
    };
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        // The row grows once the categories load, so watch the circles as well as the viewport.
        const ro = new ResizeObserver(read);
        ro.observe(el);
        if (el.firstElementChild) ro.observe(el.firstElementChild);
        return () => ro.disconnect();
    }, []);
    const move = (d: number) => ref.current?.scrollBy({ left: d * (CIRCLE + CIRCLE_GAP), behavior: 'smooth' });
    const fits = edge.start && edge.end;
    return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 20 }}>
            {!fits && <SeedRoundButton dir="prev" label="前のエリア" disabled={edge.start} onClick={() => move(-1)} style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.06)', border: `1px solid ${SEED.color.gray200}` }} />}
            <div ref={ref} onScroll={read} className="sh-hscroll" style={{ flex: '1 1 auto', minWidth: 0, overflowX: 'auto', scrollBehavior: 'smooth', padding: '8px 6px' }}>
                <div role="radiogroup" aria-label="エリア" style={{ display: 'flex', gap: CIRCLE_GAP, width: 'max-content', margin: '0 auto' }}>
                    {t.regions.map((r) => {
                        const on = r.id === t.areaId;
                        return (
                            <button
                                key={r.id}
                                type="button"
                                role="radio"
                                aria-checked={on}
                                onClick={() => t.setArea(r.id)}
                                style={{
                                    flex: 'none', position: 'relative', width: CIRCLE, height: CIRCLE, padding: 0, border: 'none', borderRadius: 9999, overflow: 'hidden',
                                    background: SEED.color.gray200, fontFamily: 'inherit', cursor: 'pointer', outline: on ? `3px solid ${SEED.color.mint400}` : 'none', outlineOffset: 3,
                                }}
                            >
                                <MPhoto src={r.img} sizes={`${CIRCLE}px`} siteSizes={`${CIRCLE * 2}px`} />
                                <span aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `rgba(0,0,0,${on ? 0.28 : 0.4})` }} />
                                <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 18px', textAlign: 'center', color: SEED.color.gray00, textShadow: '0 1px 4px rgba(0,0,0,0.35)', fontSize: 20, fontWeight: 700, lineHeight: 1.25, wordBreak: 'keep-all' }}>
                                    {r.label}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>
            {!fits && <SeedRoundButton dir="next" label="次のエリア" disabled={edge.end} onClick={() => move(1)} style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.06)', border: `1px solid ${SEED.color.gray200}` }} />}
        </div>
    );
}

/** Once the area circles scroll away, a bar with area tabs, plan and sort sticks under the header. */
function StuckBar({ t }: { t: TourList }) {
    const [top, setTop] = useState<number | null>(null);
    useEffect(() => {
        const onScroll = () => {
            const header = document.querySelector('header');
            setTop(window.scrollY > 420 ? Math.max(0, header?.getBoundingClientRect().bottom ?? 0) : null);
        };
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);
    if (top === null) return null;
    return (
        <nav aria-label="エリアから探す" style={{ position: 'fixed', top, left: 0, right: 0, zIndex: 40, background: SEED.color.gray00, borderBottom: `1px solid ${SEED.color.gray200}`, boxShadow: '0 2px 6px rgba(0,0,0,0.06)' }}>
            <div style={{ maxWidth: 1120, margin: '0 auto', padding: '0 32px', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24 }}>
                <div className="sh-hscroll" style={{ display: 'flex', alignItems: 'stretch', gap: 36, overflowX: 'auto', minWidth: 0 }}>
                    {t.regions.map((r) => {
                        const on = r.id === t.areaId;
                        return (
                            <button
                                key={r.id}
                                type="button"
                                aria-pressed={on}
                                onClick={() => t.setArea(r.id)}
                                style={{
                                    flex: 'none', height: 64, padding: '3px 4px 0', border: 'none', borderBottom: `3px solid ${on ? SEED.color.mint500 : 'transparent'}`, background: 'transparent',
                                    fontFamily: 'inherit', fontSize: 16, lineHeight: 1, fontWeight: on ? 700 : 400, color: on ? SEED.color.gray900 : SEED.color.gray600, cursor: 'pointer', whiteSpace: 'nowrap', boxSizing: 'border-box',
                                }}
                            >
                                {r.label}
                            </button>
                        );
                    })}
                </div>
                <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 12 }}>
                    <PlanRadios opts={t.planOpts} plan={t.plan} onPlan={t.setPlan} height={36} />
                    <SortSelect sort={t.sort} onSort={t.setSort} height={36} />
                </div>
            </div>
        </nav>
    );
}

export function TourListDesktop() {
    const t = useTourList();
    const wishlist = useWishlist();
    const { data } = useHomeData();

    return (
        <div style={{ fontFamily: SEED.font }}>
            <StuckBar t={t} />
            <div style={{ maxWidth: 1120, margin: '0 auto', padding: '32px 32px 0', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 32 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <Crumbs pc />
                    <h1 style={{ margin: 0, fontSize: 32, fontWeight: 700, lineHeight: 1.3, color: SEED.color.gray900 }}>モンゴルツアー一覧</h1>
                    <QueryChip query={t.query} onClear={t.clearQuery} />
                </div>

                <RegionCircles t={t} />

                <section aria-label="ツアーを探す" style={{ border: `1px solid ${SEED.color.gray200}`, borderRadius: SEED.radius.medium, padding: '8px 24px' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 16px', padding: '14px 0' }}>
                        <span style={{ flex: 'none', width: 72, fontSize: 14, fontWeight: 700, color: SEED.color.gray900 }}>プラン</span>
                        <div style={{ flex: '1 1 auto' }}>
                            <PlanRadios opts={t.planOpts} plan={t.plan} onPlan={t.setPlan} height={40} />
                        </div>
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 10, fontSize: 14, fontWeight: 700, color: SEED.color.gray900 }}>
                            並び替え
                            <SortSelect sort={t.sort} onSort={t.setSort} height={40} />
                        </label>
                    </div>
                </section>

                {t.isLoading ? (
                    // 상품을 받는 동안 한 화면 높이를 잡아 둔다 — 아래 매거진 · 푸터가 밀려나지 않게(CLS)
                    <div style={{ minHeight: '100vh' }}><MLoading /></div>
                ) : (
                    <>
                        <BestList title={t.bestTitle} list={t.best} pc />

                        <section aria-label="ツアー一覧" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                            <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 10, fontSize: 24, fontWeight: 700, lineHeight: 1.35, color: SEED.color.gray900 }}>
                                {t.listTitle}<CountPill n={t.items.length} pc />
                            </h2>
                            {t.items.length > 0 ? (
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '40px 24px' }}>
                                    {t.items.map((p, i) => (
                                        <TourCard key={p.id} p={p} pc sizes="(max-width: 1120px) 33vw, 340px" siteSizes="(max-width: 1120px) 38vw, 383px" eager={i < 6} fav={wishlist.has(p.id)} onFav={() => wishlist.toggle(p)} />
                                    ))}
                                </div>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 40, padding: '24px 0 8px' }}>
                                    <ToursEmpty title={t.emptyTitle} onShowAll={t.showAll} pc />
                                    <SuggestList list={t.suggest} />
                                </div>
                            )}
                        </section>
                    </>
                )}
            </div>

            <BenefitBandDesktop />
            <MagazineDesktop magazines={data.magazines} top={80} />
        </div>
    );
}
