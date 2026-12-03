import { useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { Crumbs, MIcon, MyLoading } from '../mypage-seed/MyParts';
import { BLOG_CATS, guideTabs, useGuideData, type BlogCat } from './guideData';
import { HERO_MOBILE, HERO_PHOTOS, THEMES } from './guideMedia';
import { BlogTile, CtaBanner, GLink, GuideFeature, GuideSearch, LineTabs, MilkyWayCalendar, MoreLink, Pic, PillChips, ReviewStrip, SectionHead } from './GuideParts';
import { G, GI, GUIDE_CSS, GUIDE_ROUTES } from './guideTheme';
import { SEED } from '../../design-system';

const searchPath = (q: string) => (q ? `${GUIDE_ROUTES.list}?q=${encodeURIComponent(q)}` : GUIDE_ROUTES.list);

/** 旅行ガイド home (Claude Design: Guide / GuideMobile). */
export function GuideHome({ pc }: { pc: boolean }) {
    const navigate = useNavigate();
    const { loading, guides, blogs, categories } = useGuideData();
    const [cat, setCat] = useState('all');
    const [bcat, setBcat] = useState<'all' | BlogCat>('all');
    const [moreBlog, setMoreBlog] = useState(false);

    const search = (q: string) => { navigate(searchPath(q)); window.scrollTo(0, 0); };
    const tabs = guideTabs(guides, categories);
    const items = guides.filter((g) => cat === 'all' || g.cat === cat);
    const curName = tabs.find((t) => t.key === cat)?.label || '';
    const bcats = [{ key: 'all' as const, label: 'すべて' }, ...BLOG_CATS.filter((c) => blogs.some((b) => b.blog?.cat === c.key))];
    const bAll = blogs.filter((b) => bcat === 'all' || b.blog?.cat === bcat);
    const bLimit = pc ? 12 : 9;
    const posts = moreBlog ? bAll : bAll.slice(0, bLimit);

    const wrap: CSSProperties = pc ? { maxWidth: 1120, margin: '0 auto', padding: '104px 32px 0', boxSizing: 'border-box' } : { padding: '64px 20px 0' };

    const hero = pc ? (
        <section aria-labelledby="g-title" style={{ maxWidth: 1120, margin: '0 auto', padding: '20px 32px 0', boxSizing: 'border-box' }}>
            <Crumbs items={[{ label: 'ホーム', path: '/' }, { label: '旅行ガイド' }]} />
            <div style={{ marginTop: 24, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '40px 56px' }}>
                <div style={{ flex: '1 1 420px', minWidth: 0 }}>
                    <h1 id="g-title" style={{ margin: '0 0 20px', fontSize: 52, lineHeight: 1.22, fontWeight: 700, letterSpacing: -1, color: SEED.color.gray900 }}>
                        まだ知らない<br /><span style={{ color: G.green }}>モンゴル</span>に出会える<br />いちばんの近道
                    </h1>
                    <p style={{ margin: '0 0 28px', maxWidth: 440, fontSize: 16, lineHeight: 1.75, color: SEED.color.gray600 }}>
                        大自然や遊牧文化、季節ごとの持ち物や天気まで。出発前に知っておきたい情報を、現地旅行会社がまとめました。
                    </p>
                    <GuideSearch pc onSearch={search} placeholder="知りたい旅行情報を検索してみましょう" />
                    <div style={{ marginTop: 18, display: 'flex', alignItems: 'center', gap: '6px 14px', flexWrap: 'wrap', fontSize: 14 }}>
                        <span style={{ fontWeight: 700, color: SEED.color.gray900 }}>よく検索されるテーマ</span>
                        {THEMES.map((t) => <GLink key={t.word} to={searchPath(t.word)} style={{ color: SEED.color.gray600 }}>#{t.word}</GLink>)}
                    </div>
                </div>
                <div aria-hidden="true" style={{ flex: '1 1 440px', minWidth: 0, display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: '140px 140px 140px', gap: 14 }}>
                    {[
                        { grid: { gridColumn: 1, gridRow: '1 / 3', marginTop: 36 } },
                        { grid: { gridColumn: 2, gridRow: '1 / 2' } },
                        { grid: { gridColumn: 2, gridRow: '2 / 4' } },
                        { grid: { gridColumn: 1, gridRow: '3 / 4', marginTop: 36 } },
                    ].map((c, i) => (
                        <span key={i} style={{ position: 'relative', borderRadius: SEED.radius.medium, overflow: 'hidden', background: SEED.color.gray100, ...c.grid }}>
                            <Pic src={HERO_PHOTOS[i]} sizes="260px" eager={i < 2} />
                        </span>
                    ))}
                </div>
            </div>
        </section>
    ) : (
        <section aria-labelledby="g-title" style={{ padding: '12px 16px 0' }}>
            <div style={{ position: 'relative', height: 300, borderRadius: SEED.radius.medium, overflow: 'hidden', background: SEED.color.gray900 }}>
                <Pic src={HERO_MOBILE} sizes="100vw" eager style={{ background: SEED.color.gray900 }} />
                <span aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(10,12,15,0.1) 0%, rgba(10,12,15,0.25) 45%, rgba(10,12,15,0.8) 100%)' }} />
                <div style={{ position: 'absolute', left: 20, right: 20, bottom: 44, color: SEED.color.gray00, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <span style={{ alignSelf: 'flex-start', height: 24, padding: '0 10px', borderRadius: 9999, background: 'rgba(255,255,255,0.2)', fontSize: 11, fontWeight: 700, display: 'inline-flex', alignItems: 'center' }}>モンゴル旅行ガイド</span>
                    <h1 id="g-title" style={{ margin: 0, fontSize: 26, lineHeight: 1.3, fontWeight: 700, letterSpacing: -0.5 }}>まだ知らないモンゴルに<br />出会えるいちばんの近道</h1>
                </div>
            </div>
            <GuideSearch pc={false} floating onSearch={search} placeholder="旅行情報を検索" />
            <nav aria-label="よく検索されるテーマ" className="gd-hscroll" style={{ margin: '20px -16px 0', padding: '0 16px', display: 'flex', gap: 10, overflowX: 'auto' }}>
                {THEMES.map((t) => (
                    <GLink key={t.word} to={searchPath(t.word)} style={{ flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, width: 64, color: SEED.color.gray800 }}>
                        <span style={{ position: 'relative', width: 56, height: 56, borderRadius: 9999, overflow: 'hidden', background: SEED.color.gray100, border: `2px solid ${SEED.color.gray00}`, boxShadow: `0 0 0 1px ${SEED.color.gray200}` }}>
                            <Pic src={t.img} sizes="112px" />
                        </span>
                        <span style={{ fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap' }}>{t.word}</span>
                    </GLink>
                ))}
            </nav>
        </section>
    );

    return (
        <main style={{ background: SEED.color.gray00, paddingBottom: pc ? 0 : 8 }}>
            <style>{GUIDE_CSS}</style>
            {hero}

            <section aria-labelledby="g-list" style={wrap}>
                <SectionHead id="g-list" pc={pc} title="最新ガイド" action={<MoreLink to={GUIDE_ROUTES.list} label={pc ? 'ガイドをすべて見る' : 'すべて見る'} pc={pc} />} />
                <div style={{ marginBottom: pc ? 32 : 0 }}>
                    <LineTabs items={tabs} value={cat} onChange={setCat} pc={pc} label="ガイドのカテゴリ" />
                </div>
                {loading ? <MyLoading /> : items.length ? (
                    <GuideFeature items={items} pc={pc} />
                ) : (
                    <div style={{ marginTop: pc ? 0 : 20, padding: pc ? '56px 20px' : '40px 16px', borderRadius: SEED.radius.medium, background: SEED.color.gray50, textAlign: 'center' }}>
                        <p style={{ margin: '0 0 6px', fontSize: pc ? 16 : 15, fontWeight: 700, color: SEED.color.gray900 }}>「{curName}」のガイドは準備中です</p>
                        <p style={{ margin: '0 0 18px', fontSize: 14, color: SEED.color.gray600 }}>新しい記事をまもなく公開します。それまでほかのガイドをどうぞ。</p>
                        <button type="button" onClick={() => setCat('all')} style={{ height: 44, padding: '0 18px', borderRadius: 9999, border: `1px solid ${SEED.color.gray300}`, background: SEED.color.gray00, fontFamily: 'inherit', fontSize: 14, fontWeight: 700, color: SEED.color.gray900, cursor: 'pointer' }}>ガイド一覧を見る</button>
                    </div>
                )}
            </section>

            {blogs.length > 0 && (
                <section aria-labelledby="g-blog" style={wrap}>
                    <SectionHead id="g-blog" pc={pc} title="旅行マガジン"
                        sub={pc ? '現地スタッフが実際に歩いたツアーの体験記と旅のヒントをお届けします。' : 'スタッフが綴る、リアルな旅のストーリー'}
                        action={<MoreLink to={GUIDE_ROUTES.magazine} label={pc ? 'マガジンをすべて見る' : 'すべて見る'} pc={pc} />}
                    />
                    <div style={{ marginBottom: pc ? 24 : 16 }}>
                        <PillChips items={bcats} value={bcat} onChange={(k) => { setBcat(k); setMoreBlog(false); }} pc={pc} label="マガジンのカテゴリ" scroll={!pc} />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: pc ? 'repeat(auto-fill, minmax(160px, 1fr))' : 'repeat(3, 1fr)', gap: pc ? 16 : 8 }}>
                        {posts.map((b) => <BlogTile key={b.id} item={b} pc={pc} dense />)}
                    </div>
                    {!moreBlog && bAll.length > bLimit && (
                        <div style={pc ? { marginTop: 32, display: 'flex', justifyContent: 'center' } : { marginTop: 16 }}>
                            <button type="button" onClick={() => setMoreBlog(true)} style={{ height: 48, width: pc ? undefined : '100%', padding: pc ? '0 28px' : 0, borderRadius: pc ? 9999 : 12, border: `1px solid ${SEED.color.gray300}`, background: SEED.color.gray00, fontFamily: 'inherit', fontSize: 14, fontWeight: 700, color: SEED.color.gray900, cursor: 'pointer' }}>記事をもっと見る</button>
                        </div>
                    )}
                </section>
            )}

            <section aria-labelledby="g-cal" style={wrap}>
                <SectionHead id="g-cal" pc={pc} title="リアルタイム天の川カレンダー" sub="月の明るさを毎日計算して、天の川が見やすい夜をお知らせします。" />
                <MilkyWayCalendar pc={pc} />
            </section>

            <section aria-labelledby="g-review" style={wrap}>
                <SectionHead id="g-review" pc={pc} title={pc ? '信頼できる旅の口コミ、REAL VIEW' : '信頼できる旅の口コミ'} sub="実際に旅したお客様の、リアルな口コミです" />
                <ReviewStrip pc={pc} />
                <div style={pc ? { marginTop: 40, display: 'flex', justifyContent: 'center' } : { marginTop: 20 }}>
                    <GLink to="/reviews" style={{ height: pc ? 52 : 48, padding: pc ? '0 40px' : 0, borderRadius: SEED.radius.medium, border: `1px solid ${SEED.color.gray900}`, background: SEED.color.gray00, color: SEED.color.gray900, fontSize: pc ? 15 : 14, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, boxSizing: 'border-box' }}>
                        口コミをもっと見る<MIcon d={GI.chevron} size={16} width={2} />
                    </GLink>
                </div>
            </section>

            <CtaBanner pc={pc} />
        </main>
    );
}
