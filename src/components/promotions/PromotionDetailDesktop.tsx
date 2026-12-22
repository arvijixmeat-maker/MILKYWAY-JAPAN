import type { CSSProperties } from 'react';
import { BoxButtonLink, SEED, Spinner } from '../../design-system';
import { discountPct, useHomeReviews } from '../home-desktop/homeDesktopData';
import { linkTo, useGo } from '../home-mobile/homeMobileData';
import { useWishlist } from '../../hooks/useWishlist';
import { TourCard } from '../tour-card/TourCard';
import { PromoHero } from './PromoHero';
import type { PromotionDetailView } from './promotionsData';

const crumb: CSSProperties = { color: SEED.color.gray600, textDecoration: 'none' };

/** PC 旅行企画展 detail: breadcrumb, the promotion's card as a hero, then its tours in the tour-list grid. */
export function PromotionDetailDesktop({ view }: { view: PromotionDetailView }) {
    const go = useGo();
    const { stats } = useHomeReviews();
    const wishlist = useWishlist();
    const { item, tours, isLoading, toursLoading } = view;

    const link = (path: string) => linkTo((to) => { go(to); window.scrollTo(0, 0); }, path);

    return (
        <section style={{ maxWidth: 1200, margin: '0 auto', padding: '24px 24px 104px', display: 'flex', flexDirection: 'column', gap: 32, color: SEED.color.gray900 }}>
            <nav aria-label="パンくずリスト" style={{ display: 'flex', gap: 8, fontSize: 13, color: SEED.color.gray600, minWidth: 0 }}>
                <a {...link('/')} style={crumb}>ホーム</a>
                <span aria-hidden="true">›</span>
                <a {...link('/promotions')} style={{ ...crumb, flexShrink: 0 }}>旅行企画展</a>
                {item && (
                    <>
                        <span aria-hidden="true">›</span>
                        <span style={{ color: SEED.color.gray900, fontWeight: 700, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.title}</span>
                    </>
                )}
            </nav>

            {isLoading ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '80px 0' }}><Spinner /></div>
            ) : !item ? (
                <div style={{ borderRadius: 8, background: SEED.color.gray50, padding: '64px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, textAlign: 'center' }}>
                    <h1 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>お探しの企画展は見つかりませんでした。</h1>
                    <p style={{ margin: 0, fontSize: 14, color: SEED.color.gray600 }}>公開が終了している場合がございます。開催中の企画展は一覧からご覧ください。</p>
                    <BoxButtonLink {...link('/promotions')} size="medium" style={{ marginTop: 8 }}>旅行企画展の一覧へ</BoxButtonLink>
                </div>
            ) : (
                <>
                    <PromoHero item={item} pc />

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, marginTop: 8 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 16, flexWrap: 'wrap', paddingBottom: 16, borderBottom: `1px solid ${SEED.color.gray200}` }}>
                            <h2 style={{ margin: 0, fontSize: 24, fontWeight: 700, lineHeight: 1.3 }}>この企画展のツアー</h2>
                            {!toursLoading && tours.length > 0 && (
                                <span style={{ fontSize: 15, color: SEED.color.gray600 }}>
                                    <strong style={{ fontSize: 20, fontWeight: 700, color: SEED.color.gray900 }}>{tours.length}</strong> 件のツアー
                                </span>
                            )}
                        </div>

                        {toursLoading ? (
                            <div style={{ display: 'flex', justifyContent: 'center', padding: '56px 0' }}><Spinner /></div>
                        ) : tours.length > 0 ? (
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,250px),1fr))', gap: '40px 20px' }}>
                                {tours.map((p) => (
                                    <TourCard key={p.id} p={p} pc sizes="300px" off={discountPct(p)} fav={wishlist.has(p.id)} onFav={() => wishlist.toggle(p)} stat={stats[p.id]} />
                                ))}
                            </div>
                        ) : (
                            <div style={{ borderRadius: 8, background: SEED.color.mint50, padding: '64px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, textAlign: 'center' }}>
                                <p style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>この企画展のツアーは、ただいま準備中です。</p>
                                <p style={{ margin: 0, fontSize: 14, color: SEED.color.gray600 }}>ほかのツアーをご覧いただくか、ご希望に合わせたお見積もりをご利用ください。</p>
                                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 6 }}>
                                    <BoxButtonLink {...link('/products')} size="medium" variant="outlined">ツアー商品を見る</BoxButtonLink>
                                    <BoxButtonLink {...link('/custom-estimate')} size="medium">お見積もり</BoxButtonLink>
                                </div>
                            </div>
                        )}
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'center' }}>
                        <a {...link('/promotions')} style={{ fontSize: 14, fontWeight: 700, color: SEED.color.gray900, textDecoration: 'none' }}>← 旅行企画展の一覧へ</a>
                    </div>

                    {/* The empty state already offers the quote button. */}
                    {tours.length > 0 && (
                        <div style={{ borderRadius: 8, padding: '36px 40px', background: SEED.color.mint50, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
                                <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.06em', color: SEED.color.mint700 }}>CUSTOM TOUR</span>
                                <span style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.45 }}>あなただけの特別なプランを、1分でリクエスト</span>
                                <span style={{ fontSize: 14, lineHeight: 1.7, color: SEED.color.gray600 }}>日本語スタッフが24時間以内にご返信。お見積もりは無料です。</span>
                            </div>
                            <BoxButtonLink {...link('/custom-estimate')} size="large" style={{ padding: '0 36px' }}>お見積もり</BoxButtonLink>
                        </div>
                    )}
                </>
            )}
        </section>
    );
}
