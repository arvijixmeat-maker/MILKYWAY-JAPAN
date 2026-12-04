import { useNavigate } from 'react-router-dom';
import { SEED, Spinner } from '../../design-system';
import { PromoCard } from './PromoCard';
import { PromoTab } from './PromoTab';
import { usePromoFilter, usePromotions } from './promotionsData';

/** PC 旅行企画展 (Claude Design "Milkyway Japan Home" › Promotions). */
export function PromotionsDesktop() {
    const navigate = useNavigate();
    const { items, groups, isLoading } = usePromotions();
    const { tabs, current, setCurrent, list } = usePromoFilter(items, groups);

    return (
        <section style={{ maxWidth: 1200, margin: '0 auto', padding: '24px 24px 104px', display: 'flex', flexDirection: 'column', gap: 32, color: SEED.color.gray900 }}>
            <nav aria-label="パンくずリスト" style={{ display: 'flex', gap: 8, fontSize: 13, color: SEED.color.gray600 }}>
                <a href="/" onClick={(e) => { e.preventDefault(); navigate('/'); }} style={{ color: SEED.color.gray600, textDecoration: 'none' }}>ホーム</a>
                <span aria-hidden="true">›</span>
                <span style={{ color: SEED.color.gray900, fontWeight: 700 }}>旅行企画展</span>
            </nav>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: -4 }}>
                <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: '0.06em', color: SEED.color.mint700 }}>SPECIAL EXHIBITION</span>
                <h1 style={{ margin: 0, fontSize: 'clamp(32px,4.2vw,44px)', fontWeight: 700, lineHeight: 1.2 }}>旅行企画展</h1>
                <p style={{ margin: 0, fontSize: 15, lineHeight: 1.8, color: SEED.color.gray600 }}>モンゴル旅行の特集・キャンペーンをまとめてご紹介します。</p>
            </div>

            {isLoading ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '56px 0' }}><Spinner /></div>
            ) : items.length === 0 ? (
                <div style={{ borderRadius: 8, background: SEED.color.gray50, padding: '56px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, textAlign: 'center' }}>
                    <p style={{ margin: 0, fontSize: 15, color: SEED.color.gray700 }}>現在ご案内中の特集はありません。</p>
                    <a href="/products" onClick={(e) => { e.preventDefault(); navigate('/products'); }} style={{ fontSize: 14, fontWeight: 700, color: SEED.color.mint700, textDecoration: 'none' }}>
                        ツアー商品を見る →
                    </a>
                </div>
            ) : (
                <>
                    <div style={{ display: 'flex', justifyContent: tabs.length > 0 ? 'space-between' : 'flex-end', alignItems: 'flex-end', gap: 16, borderBottom: `1px solid ${SEED.color.gray200}` }}>
                        {tabs.length > 0 && (
                            <div role="tablist" aria-label="企画展の種類" style={{ display: 'flex', gap: 28, overflowX: 'auto', scrollbarWidth: 'none', marginBottom: -1 }}>
                                {tabs.map((c) => (
                                    <PromoTab key={c} label={c} on={c === current} onSelect={() => setCurrent(c)} height={52} fontSize={15} />
                                ))}
                            </div>
                        )}
                        <span style={{ flexShrink: 0, fontSize: 14, color: SEED.color.gray600, paddingBottom: 16 }}>
                            全 <strong style={{ color: SEED.color.gray900, fontWeight: 700 }}>{list.length}</strong>件
                        </span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,300px),1fr))', gap: 20 }}>
                        {list.map((item) => (
                            <PromoCard key={item.key} item={item} variant="desktop" />
                        ))}
                    </div>
                </>
            )}
        </section>
    );
}
