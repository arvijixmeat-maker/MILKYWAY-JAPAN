import { useMemo, useState } from 'react';
import { SIcon } from '../common-shell/ShellIcons';
import { categoryImage, inCategory, isPublished } from '../home-desktop/homeDesktopData';
import { firstImage } from '../home-seed/seedHome';
import { BI } from '../reservation-shared/bookingShared';
import { TourListCard } from '../tours-seed/ToursParts';
import { useHomeData } from '../../hooks/useHomeData';
import { useWishlist } from '../../hooks/useWishlist';
import { QCrumbs, QLineLink } from './QuoteParts';
import { Q_CHECK, useQGo } from './quoteUi';
import { SEED } from '../../design-system';

/*
 * /estimate-complete — 「お見積もりのご依頼を受け付けました」 (Claude Design QuoteDone / QuoteDoneMobile).
 * The saved request arrives as router state (id → request number and the quote page link).
 */

const STEPS = ['依頼受付', 'お見積もり作成中', 'お見積書のお届け', 'ご予約'];

/** Area circles + up to four tours of the picked area. */
function ToursWhileWaiting({ pc }: { pc: boolean }) {
    const go = useQGo();
    const wishlist = useWishlist();
    const { data } = useHomeData();
    const products = useMemo(() => data.products.filter(isPublished), [data.products]);
    const [area, setArea] = useState('all');
    const regions = [
        { id: 'all', label: 'すべて', img: firstImage(products.find((p) => firstImage(p))) },
        ...data.categories.map((c) => ({ id: c.id, label: c.name, img: categoryImage(c) || firstImage(products.find((p) => inCategory(p, c) && firstImage(p))) })),
    ];
    const cat = data.categories.find((c) => c.id === area);
    const items = products.filter((p) => !cat || inCategory(p, cat)).sort((a, b) => Number(b.isPopular) * 2 + Number(b.isFeatured) - (Number(a.isPopular) * 2 + Number(a.isFeatured))).slice(0, 4);
    if (products.length === 0) return null;
    const size = pc ? 148 : 72;
    const listPath = cat ? `/products?category=${cat.id}` : '/products';

    return (
        <section aria-labelledby="qd-tours" style={pc ? { maxWidth: 1120, margin: '0 auto', padding: '72px 32px 0', boxSizing: 'border-box' } : { padding: '28px 0 0' }}>
            <div style={{ padding: pc ? 0 : '0 20px', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: pc ? 24 : 12 }}>
                <div>
                    <h2 id="qd-tours" style={{ margin: pc ? '0 0 6px' : '0 0 4px', fontSize: pc ? 24 : 18, fontWeight: 700, color: SEED.color.gray900 }}>{pc ? 'お見積もりを待つ間に、ツアーを見てみる' : 'ツアーを見てみる'}</h2>
                    <p style={{ margin: 0, fontSize: pc ? 14 : 13, color: SEED.color.gray600 }}>{pc ? 'エリア別の人気ツアーを見てみましょう。' : 'お見積もりを待つ間に、ぜひご覧ください。'}</p>
                </div>
                <a href={listPath} onClick={(e) => { e.preventDefault(); go(listPath); }} style={{ flex: 'none', fontSize: pc ? 14 : 13, fontWeight: 700, color: SEED.color.gray700, textDecoration: 'none' }}>{pc ? 'すべてのツアーを見る ›' : 'すべて ›'}</a>
            </div>
            <div role="radiogroup" aria-label="エリア" className={pc ? undefined : 'sh-hscroll'} style={pc ? { marginTop: 32, display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: regions.length > 5 ? 20 : 36 } : { marginTop: 18, padding: '4px 20px', display: 'flex', gap: 14, overflowX: 'auto' }}>
                {regions.map((r) => {
                    const on = area === r.id;
                    return (
                        <button key={r.id} type="button" role="radio" aria-checked={on} onClick={() => setArea(r.id)} style={pc
                            ? { flex: 'none', position: 'relative', width: size, height: size, padding: 0, border: 'none', borderRadius: 9999, overflow: 'hidden', background: SEED.color.gray200, fontFamily: 'inherit', cursor: 'pointer', outline: on ? `2px solid ${SEED.color.gray900}` : '2px solid transparent', outlineOffset: 3 }
                            : { flex: 'none', width: 76, padding: 0, border: 'none', background: 'transparent', fontFamily: 'inherit', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}
                        >
                            {pc ? (
                                <>
                                    {r.img && <img src={r.img} alt="" loading="lazy" decoding="async" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
                                    <span aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `rgba(0,0,0,${on ? 0.25 : 0.4})` }} />
                                    <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 14px', textAlign: 'center', color: SEED.color.gray00, fontSize: 17, fontWeight: 700, lineHeight: 1.25, wordBreak: 'keep-all', textShadow: '0 1px 4px rgba(0,0,0,0.35)' }}>{r.label}</span>
                                </>
                            ) : (
                                <>
                                    <span style={{ position: 'relative', width: size, height: size, borderRadius: 9999, overflow: 'hidden', background: SEED.color.gray200, outline: on ? `2px solid ${SEED.color.gray900}` : '2px solid transparent', outlineOffset: 2, display: 'block' }}>
                                        {r.img && <img src={r.img} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
                                    </span>
                                    <span style={{ fontSize: 12, fontWeight: on ? 700 : 400, color: SEED.color.gray900, textAlign: 'center', lineHeight: 1.3, wordBreak: 'keep-all' }}>{r.label}</span>
                                </>
                            )}
                        </button>
                    );
                })}
            </div>
            {items.length > 0 ? (
                <div style={pc ? { marginTop: 40, display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 24 } : { marginTop: 20, padding: '0 20px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px 12px' }}>
                    {items.map((p) => (
                        <TourListCard key={p.id} p={p} pc={pc} categories={data.categories} fav={wishlist.has(p.id)} onFav={() => wishlist.toggle(p)} />
                    ))}
                </div>
            ) : (
                <div style={{ margin: pc ? '40px 0 0' : '20px 20px 0', padding: pc ? '48px 24px' : '36px 16px', borderRadius: SEED.radius.medium, background: pc ? SEED.color.gray00 : SEED.color.gray50, border: pc ? `1px solid ${SEED.color.gray200}` : 'none', textAlign: 'center', fontSize: pc ? 14 : 13, color: SEED.color.gray600 }}>
                    このエリアのツアーは現在準備中です。
                </div>
            )}
        </section>
    );
}

export function QuoteDoneView({ pc, estimate }: { pc: boolean; estimate: { id?: string } }) {
    const go = useQGo();
    const id = typeof estimate.id === 'string' ? estimate.id : '';
    const quotePath = id ? `/estimate/${id}` : '/mypage/estimates';
    return (
        <div lang="ja" style={{ background: pc ? SEED.color.gray50 : SEED.color.gray00, color: SEED.color.gray900, fontFamily: pc ? SEED.font : undefined, paddingBottom: pc ? 96 : 32 }}>
            <div style={pc ? { maxWidth: 1120, margin: '0 auto', padding: '20px 32px 0', boxSizing: 'border-box' } : undefined}>
                {pc && <QCrumbs trail={[{ label: 'ホーム', to: '/' }, { label: 'お見積もり', to: '/custom-estimate' }, { label: '依頼完了' }]} />}
                <section aria-labelledby="qd-title" style={pc ? { margin: '56px auto 0', maxWidth: 640, textAlign: 'center' } : { padding: '36px 20px 32px', textAlign: 'center', borderBottom: `8px solid ${SEED.color.gray50}` }}>
                    <span aria-hidden="true" style={{ width: 56, height: 56, margin: '0 auto', borderRadius: 9999, background: SEED.color.primary, color: SEED.color.onPrimary, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <SIcon d={Q_CHECK} size={28} width={2.6} />
                    </span>
                    <h1 id="qd-title" style={{ margin: '20px 0 8px', fontSize: pc ? 28 : 21, fontWeight: 700, lineHeight: 1.4, color: SEED.color.gray900 }}>お見積もりのご依頼を{pc ? '' : <br />}受け付けました。</h1>
                    <p style={{ margin: 0, fontSize: pc ? 15 : 13, lineHeight: 1.6, color: SEED.color.gray600 }}>
                        {pc ? '担当者が確認のうえ、営業時間内で24時間以内にご連絡いたします。' : <>担当者が確認のうえ、<br />営業時間内で24時間以内にご連絡いたします。</>}
                    </p>
                    {id && (
                        <p style={{ margin: '14px 0 0', fontSize: 13, color: SEED.color.gray500 }}>
                            リクエスト番号<strong style={{ marginLeft: 6, color: SEED.color.gray900, letterSpacing: '0.02em' }}>{id.slice(0, 8).toUpperCase()}</strong>
                        </p>
                    )}

                    <div style={{ marginTop: pc ? 36 : 28, padding: pc ? '28px 28px 0' : '20px 16px 0', borderRadius: SEED.radius.medium, background: SEED.color.gray00, border: `1px solid ${SEED.color.gray200}`, textAlign: 'left', overflow: 'hidden' }}>
                        <ol aria-label="お見積もりの進行状況" style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', gap: pc ? 12 : 6 }}>
                            {STEPS.map((label, i) => {
                                const now = i === 0;
                                return (
                                    <li key={label} aria-current={now || undefined} style={{ flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
                                        <span aria-hidden="true" style={{ height: 4, borderRadius: 9999, background: now ? SEED.color.gray900 : SEED.color.gray200 }} />
                                        <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: pc ? 11 : 10, fontWeight: 700, letterSpacing: '0.04em', color: now ? SEED.color.gray900 : SEED.color.gray500 }}>
                                                STEP {i + 1}
                                                {now && (
                                                    <span style={{ width: 16, height: 16, borderRadius: 9999, background: SEED.color.gray900, color: SEED.color.gray00, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                                                        <SIcon d={Q_CHECK} size={10} width={3.4} />
                                                    </span>
                                                )}
                                            </span>
                                            <span style={{ fontSize: pc ? 15 : 12, fontWeight: now ? 700 : 400, color: now ? SEED.color.gray900 : SEED.color.gray500, lineHeight: 1.35, overflowWrap: 'anywhere' }}>{label}</span>
                                        </span>
                                    </li>
                                );
                            })}
                        </ol>
                        <div style={{ margin: pc ? '24px -28px 0' : '20px -16px 0', padding: pc ? '14px 28px' : '12px 16px', background: SEED.color.gray50, borderTop: `1px solid ${SEED.color.gray100}`, display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: pc ? 13 : 12, lineHeight: 1.6, color: SEED.color.gray700 }}>
                            <SIcon d={BI.info} size={16} width={1.8} style={{ marginTop: 2 }} />
                            お見積書の準備ができしだい、メール・LINEでお知らせします。
                        </div>
                    </div>

                    <div style={{ margin: '28px 0 0', display: 'flex', gap: 10 }}>
                        <QLineLink label={pc ? 'LINEで相談する' : 'LINEで相談'} style={{ flex: '1 1 0', fontSize: pc ? 15 : 14 }} />
                        <a href={quotePath} onClick={(e) => { e.preventDefault(); go(quotePath); }} style={{ flex: '1 1 0', height: 52, borderRadius: SEED.radius.medium, boxSizing: 'border-box', fontSize: pc ? 15 : 14, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none', border: `1px solid ${SEED.color.primary}`, background: SEED.color.primary, color: SEED.color.onPrimary, whiteSpace: 'nowrap' }}>
                            お見積書を確認する
                        </a>
                    </div>
                </section>
            </div>

            <ToursWhileWaiting pc={pc} />

            <div style={{ marginTop: pc ? 48 : 32, textAlign: 'center' }}>
                <a href="/" onClick={(e) => { e.preventDefault(); go('/'); }} style={{ fontSize: pc ? 14 : 13, color: SEED.color.gray600, textDecoration: 'underline', textUnderlineOffset: 3 }}>ホームに戻る</a>
            </div>
        </div>
    );
}
