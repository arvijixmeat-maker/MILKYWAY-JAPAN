import { useWishlist } from '../../hooks/useWishlist';
import { BenefitBandMobile, MagazineMobile } from '../home-mobile/HomeSections.mobile';
import { useHomeData } from '../../hooks/useHomeData';
import { useFirstScreenDone } from '../../hooks/useFirstScreenDone';
import { useMobileShell } from '../mobile/mobileShellContext';
import { MLoading, MPhoto } from '../mobile/mobileUi';
import { BestList, CountPill, Crumbs, PlanRadios, QueryChip, SortSelect, ToursEmpty } from '../tours-seed/ToursParts';
import { TourCard } from '../tour-card/TourCard';
import { TOUR_ROWS } from '../tour-card/tourRows';
import { useTourList } from '../tours-seed/toursSeed';
import { SEED } from '../../design-system';

/** Mobile tour list (Claude Design 「홈·공통」 ToursMobile). */
export function TourListMobile() {
    const t = useTourList();
    const { stickyTop } = useMobileShell();
    const wishlist = useWishlist();
    const { data } = useHomeData();
    const firstScreenDone = useFirstScreenDone();

    return (
        <div style={{ fontFamily: SEED.font }}>
            <div style={{ padding: '16px 20px 12px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                <Crumbs />
                <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: SEED.color.gray900 }}>モンゴルツアー一覧</h1>
                <QueryChip query={t.query} onClear={t.clearQuery} />
            </div>

            <div style={{ padding: '8px 0 4px' }}>
                <div role="radiogroup" aria-label="エリア" className="sh-hscroll" style={{ display: 'flex', gap: 8, overflowX: 'auto', padding: '4px 20px' }}>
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
                                    flex: 'none', display: 'inline-flex', alignItems: 'center', gap: 10, height: 48, padding: '0 18px 0 4px', borderRadius: 9999,
                                    border: on ? `1.5px solid ${SEED.color.gray900}` : `1px solid ${SEED.color.gray200}`, background: SEED.color.gray00, fontFamily: 'inherit', fontSize: 14,
                                    fontWeight: on ? 700 : 400, color: SEED.color.gray900, whiteSpace: 'nowrap', cursor: 'pointer', boxSizing: 'border-box',
                                }}
                            >
                                <span style={{ position: 'relative', flex: 'none', width: 40, height: 40, borderRadius: 9999, overflow: 'hidden', background: SEED.color.gray100 }}>
                                    <MPhoto src={r.img} sizes="48px" siteSizes="96px" small />
                                </span>
                                <span>{r.label}</span>
                            </button>
                        );
                    })}
                </div>
            </div>

            <div style={{ position: 'sticky', top: stickyTop, zIndex: 8, background: SEED.color.gray00, borderBottom: `1px solid ${SEED.color.gray200}`, padding: '10px 20px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <PlanRadios plan={t.plan} onPlan={t.setPlan} height={34} style={{ flex: '1 1 auto', minWidth: 0, overflowX: 'auto' }} />
                <SortSelect sort={t.sort} onSort={t.setSort} height={34} short />
            </div>

            {t.isLoading ? (
                // 상품을 받는 동안 한 화면 높이를 잡아 둔다 — 아래 매거진 · 푸터가 밀려나지 않게(CLS)
                <div style={{ minHeight: '100vh' }}><MLoading /></div>
            ) : (
                <>
                    <BestList title={t.bestTitle} list={t.best} />

                    <section aria-label="ツアー一覧" style={{ padding: '32px 20px 0', display: 'flex', flexDirection: 'column', gap: 16 }}>
                        <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8, fontSize: 18, fontWeight: 700, color: SEED.color.gray900 }}>
                            {t.listTitle}<CountPill n={t.items.length} />
                        </h2>
                        {t.items.length > 0 ? (
                            <div style={TOUR_ROWS}>
                                {t.items.map((p, i) => (
                                    <TourCard key={p.id} p={p} row sizes="124px" siteSizes="182px" eager={i < 4} hold={i >= 4 && !firstScreenDone} fav={wishlist.has(p.id)} onFav={() => wishlist.toggle(p)} />
                                ))}
                            </div>
                        ) : (
                            <ToursEmpty title={t.emptyTitle} onShowAll={t.showAll} />
                        )}
                    </section>
                </>
            )}

            <BenefitBandMobile />
            {firstScreenDone && <MagazineMobile magazines={data.magazines} />}
        </div>
    );
}
