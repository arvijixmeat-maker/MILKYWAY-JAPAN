import { useNavigate } from 'react-router-dom';
import { SEED } from '../../design-system';
import { useMobileShell } from '../mobile/mobileShellContext';
import { MEmpty, MLoading } from '../mobile/mobileUi';
import { PromoCard } from './PromoCard';
import { PromoTab } from './PromoTab';
import { usePromoFilter, usePromotions } from './promotionsData';

/** Mobile 旅行企画展: heading, sticky group tabs + count, and the campaign card grid. */
export function PromotionsMobile() {
    const navigate = useNavigate();
    const { stickyTop } = useMobileShell();
    const { items, groups, isLoading } = usePromotions();
    const { tabs, current, setCurrent, list } = usePromoFilter(items, groups);

    const count = (
        <span style={{ flexShrink: 0, fontSize: 13, color: SEED.color.gray600, whiteSpace: 'nowrap' }}>
            全 <strong style={{ color: SEED.color.gray900, fontWeight: 700 }}>{list.length}</strong>件
        </span>
    );

    return (
        <>
            <section style={{ padding: '16px 16px 0', display: 'flex', flexDirection: 'column', gap: 6, color: SEED.color.gray900 }}>
                <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', color: SEED.color.mint700 }}>SPECIAL EXHIBITION</span>
                <h1 style={{ margin: 0, fontSize: 26, fontWeight: 700, lineHeight: 1.25, whiteSpace: 'nowrap' }}>旅行企画展</h1>
                <p style={{ margin: 0, fontSize: 13, lineHeight: 1.7, color: SEED.color.gray600 }}>
                    モンゴル旅行の特集・キャンペーンをまとめてご紹介します。
                </p>
            </section>

            {isLoading ? (
                <MLoading />
            ) : items.length === 0 ? (
                <div style={{ padding: '24px 16px 36px' }}>
                    <MEmpty text="現在ご案内中の特集はありません。" action={{ label: 'ツアー商品を見る', onClick: () => navigate('/products') }} />
                </div>
            ) : (
                <>
                    {tabs.length > 0 ? (
                        <div style={{ position: 'sticky', top: stickyTop, zIndex: 9, background: SEED.color.gray00, borderBottom: `1px solid ${SEED.color.gray200}`, marginTop: 12, display: 'flex', alignItems: 'center', gap: 12, paddingRight: 16 }}>
                            <div role="tablist" aria-label="企画展の種類" data-noscroll="" style={{ flex: 1, minWidth: 0, display: 'flex', gap: 20, overflowX: 'auto', scrollbarWidth: 'none', padding: '0 16px' }}>
                                {tabs.map((c) => (
                                    <PromoTab key={c} label={c} on={c === current} onSelect={() => setCurrent(c)} height={46} fontSize={14} />
                                ))}
                            </div>
                            {count}
                        </div>
                    ) : (
                        // One group only: no tabs to switch, just the count on the divider line.
                        <div style={{ marginTop: 12, padding: '0 16px 12px', borderBottom: `1px solid ${SEED.color.gray200}`, display: 'flex', justifyContent: 'flex-end' }}>{count}</div>
                    )}

                    <section style={{ padding: '16px 16px 36px', display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 10 }}>
                        {list.map((item, i) => (
                            <PromoCard key={item.key} item={item} variant={i === 0 ? 'wide' : 'small'} />
                        ))}
                    </section>
                </>
            )}
        </>
    );
}
