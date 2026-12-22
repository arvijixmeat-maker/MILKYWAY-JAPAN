import { factItems } from '../../lib/tourFacts';
import { FactLine } from '../tour-card/FactLine';
import { useState } from 'react';
import { MPhoto } from '../mobile/mobileUi';
import { useRecentActions } from '../mypage-desktop/useMyPageData';
import { MIcon, MyButton, MyCard, MyCardHead, MyEmpty, MyLoading, MyMobileFrame, MyPcFrame, PillTabs, Thumb } from './MyParts';
import { MI, groupByDay, recentCard, tourCard, useMyGo, useMyModel, type MyModel, type TourCard } from './mySeed';
import { SEED } from '../../design-system';
import { productPath } from '../../lib/tourPath';

type Plan = 'all' | 'full' | 'value';

const PLAN_TABS: Array<[Plan, string]> = [['all', 'すべて'], ['full', 'フルパッケージ'], ['value', 'コスパ重視']];

/** Adds or removes a tour from the wishlist, also when it is no longer in the published list. */
function useWishToggle(m: MyModel) {
    return (c: TourCard) =>
        m.wishlist.toggle(m.productById.get(c.productId) ?? { id: c.productId, name: c.title, price: c.price, category: c.region, mainImages: c.image ? [c.image] : [] });
}

/** お気に入り (Claude Design: MyWishlist / MyWishlistMobile). */
export function MyWishlist({ pc }: { pc: boolean }) {
    const m = useMyModel();
    const go = useMyGo();
    const toggle = useWishToggle(m);
    const [plan, setPlan] = useState<Plan>('all');
    const items = m.wishItems;
    const shown = items.filter((c) => plan === 'all' || c.plan === plan);
    const tabs = PLAN_TABS.map(([key, label]) => ({ key, label, count: key === 'all' ? items.length : items.filter((c) => c.plan === key).length }));
    const empty = (
        <MyEmpty pc={pc} d={MI.heart} title="まだお気に入りのツアーはありません" text="ツアー詳細で♡を押すと、ここに保存できます。" action={{ label: 'ツアーを見る', onClick: () => go('/products') }} />
    );
    const grid = m.wishLoading ? <MyLoading /> : items.length === 0 ? empty : shown.length === 0 ? (
        <div style={{ padding: '40px 20px', textAlign: 'center', fontSize: 14, color: SEED.color.gray600 }}>このタイプのツアーはありません。</div>
    ) : (
        <div style={pc ? { marginTop: 20, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '28px 18px' } : { padding: '16px 20px 28px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '22px 12px' }}>
            {shown.map((c) => <WishCard key={c.productId} c={c} pc={pc} onRemove={() => toggle(c)} />)}
        </div>
    );

    if (pc) {
        return (
            <MyPcFrame m={m} current="wishlist">
                <MyCard>
                    <MyCardHead title="お気に入り" count={m.wishLoading ? undefined : items.length} sub="♡を押したツアーをまとめました。料金や日程を比べてみましょう。" />
                    {items.length > 0 && <PillTabs pc label="ツアーのタイプ" items={tabs} value={plan} onChange={setPlan} />}
                    {grid}
                </MyCard>
            </MyPcFrame>
        );
    }
    return (
        <MyMobileFrame m={m} title="お気に入り">
            {items.length > 0 && <PillTabs pc={false} label="ツアーのタイプ" items={tabs} value={plan} onChange={setPlan} />}
            {grid}
        </MyMobileFrame>
    );
}

function PlanBadge({ c, pc }: { c: TourCard; pc: boolean }) {
    if (!c.planLabel) return null;
    const full = c.plan === 'full';
    return (
        <span
            style={{
                position: 'absolute', left: pc ? 10 : 8, top: pc ? 10 : 8, height: pc ? 26 : 22, padding: pc ? '0 9px' : '0 7px', borderRadius: 8, display: 'inline-flex', alignItems: 'center', gap: pc ? 4 : 3,
                background: full ? SEED.color.primary : SEED.color.gray00, color: full ? SEED.color.onPrimary : SEED.color.gray900, fontSize: pc ? 12 : 11, fontWeight: 700, boxShadow: '0 1px 3px rgba(0,0,0,0.12)',
            }}
        >
            {full && <MIcon d={MI.star} size={pc ? 12 : 11} width={2} />}
            {c.planLabel}
        </span>
    );
}

function WishCard({ c, pc, onRemove }: { c: TourCard; pc: boolean; onRemove: () => void }) {
    const go = useMyGo();
    const path = productPath(c.productId);
    const sub = [c.region, c.days].filter(Boolean).join(' · ');
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: pc ? 8 : 6, minWidth: 0 }}>
            <div style={{ position: 'relative', aspectRatio: pc ? '4 / 3' : '1 / 1', borderRadius: 8, overflow: 'hidden', background: SEED.color.gray100 }}>
                <a href={path} onClick={(e) => { e.preventDefault(); go(path); }} aria-hidden="true" tabIndex={-1} style={{ position: 'absolute', inset: 0 }}>
                    <MPhoto src={c.image || undefined} alt={c.title} sizes={pc ? '280px' : '45vw'} />
                </a>
                <PlanBadge c={c} pc={pc} />
                <button
                    type="button"
                    aria-label={`${c.title}をお気に入りから外す`}
                    onClick={onRemove}
                    style={{ position: 'absolute', right: pc ? 8 : 2, top: pc ? 8 : 2, width: pc ? 34 : 44, height: pc ? 34 : 44, padding: 0, border: 0, borderRadius: '50%', background: pc ? SEED.color.gray00 : 'transparent', color: SEED.color.gray900, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                >
                    <span style={{ width: 30, height: 30, borderRadius: '50%', background: SEED.color.gray00, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d={MI.heart} fill={SEED.color.mint500} stroke={SEED.color.mint500} strokeWidth="1.6" strokeLinejoin="round" /></svg>
                    </span>
                </button>
            </div>
            {c.facts?.theme
                ? <span style={{ fontSize: 12, fontWeight: 700, color: SEED.color.mint700 }}>{c.facts.theme}</span>
                : sub && <span style={{ fontSize: pc ? 12 : 11, color: SEED.color.gray600 }}>{sub}</span>}
            <a
                href={path}
                onClick={(e) => { e.preventDefault(); go(path); }}
                style={{ fontSize: pc ? 15 : 14, fontWeight: 700, lineHeight: 1.45, color: SEED.color.gray900, textDecoration: 'none', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
            >
                {c.title}
            </a>
            <FactLine items={factItems(c.days, c.facts)} fontSize={12} />
            {c.priceText && (
                <span style={{ fontSize: pc ? 17 : 15, fontWeight: 700, color: SEED.color.gray900 }}>
                    {c.priceText}
                    <span style={{ fontSize: pc ? 13 : 12, fontWeight: 400, color: SEED.color.gray600 }}> 〜</span>
                </span>
            )}
        </div>
    );
}

/** 最近見たツアー (Claude Design: MyRecent / MyRecentMobile). */
export function MyRecent({ pc }: { pc: boolean }) {
    const m = useMyModel();
    const go = useMyGo();
    const toggle = useWishToggle(m);
    const actions = useRecentActions(m.me?.id);
    const items = m.recent.data ?? [];
    const loading = m.recent.isPending;
    const groups = groupByDay(items, (r) => r.viewedAt, m.now).map((g) => ({
        label: g.label,
        cards: g.items.map((r) => {
            const p = m.productById.get(r.productId);
            return p ? tourCard(p, m.regionOf) : recentCard(r);
        }),
    }));
    const clearBtn = items.length > 0 && (
        <MyButton variant="tertiary" size="small" onClick={actions.clear} style={pc ? { height: 40, padding: '0 16px', fontSize: 14 } : undefined}>
            すべて削除
        </MyButton>
    );
    const body = loading ? <MyLoading /> : items.length === 0 ? (
        <MyEmpty pc={pc} d={MI.recent} title="最近見たツアーはありません" text="ツアーを見ると、ここに記録されます。" action={{ label: 'ツアーを見る', onClick: () => go('/products') }} />
    ) : (
        <div style={pc ? { marginTop: 12 } : { padding: '0 20px 24px' }}>
            {groups.map((g) => (
                <div key={g.label} style={{ marginTop: pc ? 20 : 18 }}>
                    <p style={{ margin: '0 0 4px', fontSize: 13, fontWeight: 700, color: SEED.color.gray900 }}>{g.label}</p>
                    {g.cards.map((c) => (
                        <RecentRow key={c.productId} c={c} pc={pc} liked={m.wishlist.has(c.productId)} onLike={() => toggle(c)} onRemove={() => actions.remove(c.productId)} />
                    ))}
                </div>
            ))}
        </div>
    );

    if (pc) {
        return (
            <MyPcFrame m={m} current="recent">
                <MyCard>
                    <MyCardHead title="最近見たツアー" count={loading ? undefined : items.length} sub="最近見たツアーを最大20件まで表示します。" action={clearBtn} />
                    {body}
                </MyCard>
            </MyPcFrame>
        );
    }
    return (
        <MyMobileFrame m={m} title="最近見たツアー">
            {items.length > 0 && <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '12px 20px 0' }}>{clearBtn}</div>}
            {body}
        </MyMobileFrame>
    );
}

function RecentRow({ c, pc, liked, onLike, onRemove }: { c: TourCard; pc: boolean; liked: boolean; onLike: () => void; onRemove: () => void }) {
    const go = useMyGo();
    const path = productPath(c.productId);
    const sub = (pc ? [c.planLabel, c.region, c.days] : [c.planLabel, c.days]).filter(Boolean).join(' · ');
    const round = (on?: boolean) => ({
        width: 36, height: 36, padding: 0, borderRadius: '50%', border: pc ? `1px solid ${SEED.color.gray200}` : 0, background: pc ? SEED.color.gray00 : 'transparent',
        color: on ? SEED.color.mint500 : pc ? SEED.color.gray900 : SEED.color.gray900, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0,
    });
    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: pc ? 16 : 12, padding: pc ? '14px 0' : '12px 0', borderBottom: `1px solid ${SEED.color.gray100}` }}>
            <a href={path} onClick={(e) => { e.preventDefault(); go(path); }} aria-hidden="true" tabIndex={-1}>
                <Thumb src={c.image} alt={c.title} w={pc ? 96 : 72} h={72} r={6} />
            </a>
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: pc ? 4 : 3 }}>
                {sub && <span style={{ fontSize: pc ? 12 : 11, color: SEED.color.gray600 }}>{sub}</span>}
                <a href={path} onClick={(e) => { e.preventDefault(); go(path); }} style={{ fontSize: pc ? 15 : 14, fontWeight: 700, lineHeight: 1.4, color: SEED.color.gray900, textDecoration: 'none', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: pc ? 'nowrap' : 'normal' }}>
                    {c.title}
                </a>
                {c.priceText && (
                    <span style={{ fontSize: pc ? 15 : 14, fontWeight: 700, color: SEED.color.gray900 }}>
                        {c.priceText}
                        <span style={{ fontSize: pc ? 12 : 11, fontWeight: 400, color: SEED.color.gray600 }}> 〜</span>
                    </span>
                )}
            </div>
            <div style={{ display: 'flex', gap: pc ? 8 : 2 }}>
                <button type="button" aria-label={liked ? `${c.title}をお気に入りから外す` : `${c.title}をお気に入りに追加`} aria-pressed={liked} onClick={onLike} style={round(liked)}>
                    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d={MI.heart} fill={liked ? SEED.color.mint500 : 'none'} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /></svg>
                </button>
                <button type="button" aria-label={`${c.title}を履歴から削除`} onClick={onRemove} style={{ ...round(), color: pc ? SEED.color.gray600 : SEED.color.gray500 }}>
                    <MIcon d={MI.close} size={16} />
                </button>
            </div>
        </div>
    );
}
