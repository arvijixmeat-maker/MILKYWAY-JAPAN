import { useState } from 'react';
import { LINE_URL } from '../common-shell/seed';
import { Crumbs, MIcon, MyLoading } from '../mypage-seed/MyParts';
import { BLOG_CATS, BLOG_SERIES, useGuideData, type BlogCat } from './guideData';
import { MAGAZINE_HERO } from './guideMedia';
import { BlogTile, GLink, Pic, PillChips } from './GuideParts';
import { G, GI, GUIDE_CSS, guidePath } from './guideTheme';
import { SEED } from '../../design-system';

/** 旅行マガジン (Claude Design: BlogList / BlogListMobile) — translated posts of our Korean blog. */
export function BlogListView({ pc }: { pc: boolean }) {
    const { loading, blogs } = useGuideData();
    const [cat, setCat] = useState<'all' | BlogCat>('all');
    const posts = blogs.filter((b) => cat === 'all' || b.blog?.cat === cat);
    const chips = [{ key: 'all' as const, label: 'すべて' }, ...BLOG_CATS.filter((c) => blogs.some((b) => b.blog?.cat === c.key))];
    const latest = blogs[0];
    // Series read from the first episode.
    const series = BLOG_SERIES.map((x) => {
        const ps = blogs.filter((b) => b.blog?.cat === x.key).sort((a, b) => (a.blog?.no || 0) - (b.blog?.no || 0) || a.time - b.time);
        return { ...x, posts: ps };
    }).filter((x) => x.posts.length > 0);
    const pickSeries = (k: BlogCat) => {
        setCat(cat === k ? 'all' : k);
        document.getElementById('b-all')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    const wrap = pc ? { maxWidth: 1120, margin: '0 auto', padding: '0 32px', boxSizing: 'border-box' as const } : { padding: '0 20px' };

    return (
        <main style={{ background: SEED.color.gray00, paddingBottom: pc ? 104 : 48 }}>
            <style>{GUIDE_CSS}</style>
            <section aria-labelledby="b-title" style={{ ...wrap, paddingTop: pc ? 20 : 12 }}>
                {pc && <Crumbs items={[{ label: 'ホーム', path: '/' }, { label: '旅行ガイド', path: '/travel-guide' }, { label: '旅行マガジン' }]} />}
                <div style={{ marginTop: pc ? 24 : 0, position: 'relative', borderRadius: SEED.radius.medium, overflow: 'hidden', minHeight: pc ? 320 : 280, display: 'flex', alignItems: 'flex-end', background: SEED.color.gray900 }}>
                    <Pic src={latest?.img || MAGAZINE_HERO} sizes={pc ? '1056px' : '100vw'} eager style={{ background: SEED.color.gray900 }} />
                    <span aria-hidden="true" style={{ position: 'absolute', inset: 0, background: pc ? 'linear-gradient(90deg, rgba(10,12,15,0.82) 0%, rgba(10,12,15,0.55) 50%, rgba(10,12,15,0.15) 100%)' : 'linear-gradient(180deg, rgba(10,12,15,0.2) 0%, rgba(10,12,15,0.85) 100%)' }} />
                    <div style={{ position: 'relative', width: '100%', boxSizing: 'border-box', padding: pc ? 44 : 20, display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: pc ? 24 : 16, color: SEED.color.gray00 }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: pc ? 12 : 8, maxWidth: 560 }}>
                            <span style={{ alignSelf: 'flex-start', height: pc ? 28 : 24, padding: '0 12px', borderRadius: 9999, background: 'rgba(255,255,255,0.18)', fontSize: pc ? 12 : 11, fontWeight: 700, display: 'inline-flex', alignItems: 'center' }}>MAGAZINE</span>
                            <h1 id="b-title" style={{ margin: 0, fontSize: pc ? 40 : 26, lineHeight: 1.3, fontWeight: 700, letterSpacing: pc ? -0.6 : -0.4 }}>モンゴリア銀河系<br />旅行マガジン</h1>
                            <p style={{ margin: 0, fontSize: pc ? 16 : 14, lineHeight: 1.7, color: 'rgba(255,255,255,0.85)' }}>
                                現地旅行会社のスタッフが実際に歩いたツアーの体験記や旅のヒントを集めました。
                            </p>
                        </div>
                        {latest && (
                            <GLink to={guidePath(latest.id)} style={{ flex: 'none', height: pc ? 52 : 48, padding: '0 24px', borderRadius: 9999, background: SEED.color.gray00, color: SEED.color.gray900, fontSize: 15, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                                最新の記事を読む<MIcon d={GI.arrow} size={18} width={2} />
                            </GLink>
                        )}
                    </div>
                </div>
            </section>

            {loading ? <div style={{ ...wrap, paddingTop: 48 }}><MyLoading /></div> : (
                <>
                    {series.length > 0 && (
                        <section aria-labelledby="b-series" style={{ ...wrap, paddingTop: pc ? 80 : 44 }}>
                            <h2 id="b-series" style={{ margin: pc ? '0 0 24px' : '0 0 16px', fontSize: pc ? 26 : 20, fontWeight: 700, color: SEED.color.gray900 }}>シリーズで読む</h2>
                            <div className={pc ? undefined : 'gd-hscroll'} style={pc ? { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 20 } : { display: 'flex', gap: 12, overflowX: 'auto', margin: '0 -20px', padding: '0 20px' }}>
                                {series.map((se) => {
                                    const on = cat === se.key;
                                    const imgs = [se.posts[0], se.posts[1] || se.posts[0], se.posts[2] || se.posts[0]].map((p) => p.img);
                                    return (
                                        <button key={se.key} type="button" aria-pressed={on} onClick={() => pickSeries(se.key)}
                                            style={{ ...(pc ? {} : { flex: '0 0 280px' }), padding: 0, border: `1px solid ${on ? SEED.color.gray900 : SEED.color.gray200}`, borderRadius: SEED.radius.medium, background: SEED.color.gray00, color: SEED.color.gray900, fontFamily: 'inherit', textAlign: 'left', cursor: 'pointer', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
                                        >
                                            <span style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gridTemplateRows: '1fr 1fr', gap: 3, height: pc ? 180 : 150, width: '100%' }}>
                                                {imgs.map((src, i) => (
                                                    <span key={i} style={{ position: 'relative', overflow: 'hidden', background: SEED.color.gray100, ...(i === 0 ? { gridRow: '1 / 3' } : {}) }}>
                                                        <Pic src={src} sizes={i === 0 ? '240px' : '120px'} />
                                                    </span>
                                                ))}
                                            </span>
                                            <span style={{ boxSizing: 'border-box', padding: pc ? '20px 22px 22px' : '16px 18px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, width: '100%' }}>
                                                <span style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
                                                    <span style={{ fontSize: 12, fontWeight: 700, color: G.green }}>シリーズ</span>
                                                    <strong style={{ fontSize: pc ? 19 : 17, lineHeight: 1.35, fontWeight: 700 }}>{se.name}</strong>
                                                    <span style={{ fontSize: pc ? 14 : 13, lineHeight: 1.5, color: SEED.color.gray700 }}>{se.desc}</span>
                                                </span>
                                                <span style={{ flex: 'none', height: 32, padding: '0 12px', borderRadius: 9999, background: on ? G.mint : SEED.color.gray900, color: on ? G.deep : SEED.color.gray00, fontSize: 14, fontWeight: 700, display: 'inline-flex', alignItems: 'center' }}>全{se.posts.length}話</span>
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </section>
                    )}

                    <section aria-labelledby="b-all" id="b-all" style={{ ...wrap, paddingTop: pc ? 80 : 44, scrollMarginTop: pc ? 96 : 120 }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16, marginBottom: pc ? 24 : 16 }}>
                            <h2 id="b-all-title" style={{ margin: 0, fontSize: pc ? 26 : 20, fontWeight: 700, color: SEED.color.gray900 }}>すべての記事 <span style={{ fontSize: pc ? 18 : 15, fontWeight: 400, color: SEED.color.gray500 }}>{posts.length}</span></h2>
                            <div style={pc ? undefined : { width: '100%' }}>
                                <PillChips items={chips} value={cat} onChange={setCat} pc={pc} label="マガジンのカテゴリ" scroll={!pc} />
                            </div>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: pc ? 'repeat(auto-fill, minmax(170px, 1fr))' : 'repeat(2, 1fr)', gap: pc ? 16 : 10 }}>
                            {posts.map((b) => <BlogTile key={b.id} item={b} pc={pc} />)}
                        </div>

                        <GLink to={LINE_URL} external
                            style={{ marginTop: pc ? 56 : 40, boxSizing: 'border-box', minHeight: pc ? 190 : 140, padding: pc ? '32px 48px' : '24px 20px', borderRadius: SEED.radius.medium, background: G.pale, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: pc ? 32 : 12, color: SEED.color.gray900 }}
                        >
                            <span style={{ display: 'flex', flexDirection: 'column', gap: pc ? 12 : 8, minWidth: 0 }}>
                                <span style={{ fontSize: pc ? 24 : 17, lineHeight: 1.45, fontWeight: 700, letterSpacing: pc ? -0.3 : 0 }}>旅の相談は<br />LINEでお気軽にどうぞ</span>
                                <span style={{ fontSize: pc ? 14 : 12, color: SEED.color.gray600 }}>#フブスグル #ゴビ砂漠 #個人旅行 #旅のヒント</span>
                                <span style={{ alignSelf: 'flex-start', marginTop: 4, fontSize: 14, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>LINEで友だち追加<MIcon d={GI.chevron} size={16} width={2} /></span>
                            </span>
                            <span aria-hidden="true" style={{ position: 'relative', flex: 'none', width: pc ? 230 : 110, height: pc ? 150 : 90 }}>
                                <span style={{ position: 'absolute', left: 0, top: 0, width: pc ? 150 : 86, height: pc ? 150 : 86, borderRadius: 9999, overflow: 'hidden', border: `4px solid ${SEED.color.gray00}`, boxShadow: '0 6px 20px rgba(18,178,140,0.15)', boxSizing: 'border-box', background: SEED.color.gray100 }}>
                                    <Pic src={(blogs[1] || latest)?.img || MAGAZINE_HERO} sizes="300px" />
                                </span>
                                <span style={{ position: 'absolute', left: pc ? 122 : 62, top: pc ? 58 : 40, width: pc ? 88 : 50, height: pc ? 88 : 50, borderRadius: 9999, background: SEED.color.primary, border: `4px solid ${SEED.color.gray00}`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', color: SEED.color.onPrimary }}>
                                    <MIcon d={GI.chat} size={pc ? 36 : 22} width={1.8} />
                                </span>
                            </span>
                        </GLink>
                    </section>
                </>
            )}
        </main>
    );
}
