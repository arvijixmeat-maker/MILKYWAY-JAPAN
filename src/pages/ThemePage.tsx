import React, { Suspense, lazy, useEffect, useMemo } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { SEO } from '../components/seo/SEO';
import { useHomeData } from '../hooks/useHomeData';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { useWishlist } from '../hooks/useWishlist';
import { TourCard } from '../components/tour-card/TourCard';
import { TOUR_ROWS } from '../components/tour-card/tourRows';
import { BlogTile } from '../components/guide-seed/GuideParts';
import { useGuideData } from '../components/guide-seed/guideData';
import { linkTo, useGo } from '../components/home-mobile/homeMobileData';
import { BoxButtonLink, SEED, Spinner } from '../design-system';
import { TOUR_THEMES, findTheme, themePath } from '../lib/tourThemes';
import { categoryOfTheme, themeProducts } from '../lib/categoryThemes';
import type { HomeProduct } from '../components/home-desktop/homeDesktopData';
import { productPath } from '../lib/tourPath';
import { CENTRAL_THEME } from '../lib/centralTheme';
import { GOBI_THEME } from '../lib/gobiTheme';
import { HORSE_THEME } from '../lib/horseTheme';
import { KH_THEME } from '../lib/khuvsgulTheme';
import { guidePath } from '../components/guide-seed/guideTheme';
import type { WhiteTheme } from '../lib/whiteTheme';
import type { ThemeArticle } from '../components/theme-white/ThemeWhite';
import type { ThemeArt } from '../components/theme-white/art';

/** 専用の画面(시안 「몽골 테마 소개 화이트 버전」)があるテーマ — 화면은 하나, 글과 그림만 테마마다 다르다 */
const screen = (t: WhiteTheme, loadArt: () => Promise<{ default: ThemeArt }>) => lazy(async () => {
    const [{ ThemeWhite }, { default: art }] = await Promise.all([import('../components/theme-white/ThemeWhite'), loadArt()]);
    return { default: (props: { pc: boolean; tours: HomeProduct[]; articles: ThemeArticle[] }) => <ThemeWhite t={t} art={art} {...props} /> };
});
const SCREENS: Record<string, ReturnType<typeof screen>> = {
    khuvsgul: screen(KH_THEME, () => import('../components/theme-white/khuvsgulArt')),
    gobi: screen(GOBI_THEME, () => import('../components/theme-white/gobiArt')),
    'central-mongolia': screen(CENTRAL_THEME, () => import('../components/theme-white/centralArt')),
    'horse-riding': screen(HORSE_THEME, () => import('../components/theme-white/horseArt')),
};

const SITE = 'https://mongolryokou.com';
/** 数字・英字は Montserrat、文章は Pretendard JP */
const NUM = `'Montserrat', ${SEED.font}`;
// 가이드 화면(GuideTour)과 같은 방법 · 같은 id 로 한 번만 불러온다
const useMontserrat = () => useEffect(() => {
    if (document.getElementById('mw-font-montserrat')) return;
    const l = document.createElement('link');
    l.id = 'mw-font-montserrat'; l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Montserrat:wght@500;700;800&display=swap';
    document.head.appendChild(l);
}, []);

/**
 * テーマ別ページ(/theme/:slug) — 星空・テレルジ・フブスグル・ゴビ・中央モンゴル・乗馬・ナーダム・冬。
 * ツアーと記事の選び方は src/lib/tourThemes.ts。民트는 견적 버튼에만.
 */
export const ThemePage: React.FC = () => {
    const { slug } = useParams<{ slug: string }>();
    const theme = findTheme(slug);
    const pc = useIsDesktop();
    const go = useGo();
    const wishlist = useWishlist();
    const { data, isLoading } = useHomeData();
    const { all: articles, loading: loadingArticles } = useGuideData();
    useMontserrat();

    const tours = useMemo(() => {
        if (!theme) return [];
        const categoryId = categoryOfTheme(theme.slug);
        return themeProducts(theme.productIds, data.products, categoryId, data.categories.find((c) => c.id === categoryId)?.name);
    }, [theme, data.products, data.categories]);
    const related = useMemo(() => {
        if (!theme) return [];
        return theme.articles.map((key) => articles.find((a) => a.slug === key || a.id === key)).filter((a): a is NonNullable<typeof a> => !!a);
    }, [theme, articles]);

    if (!theme) return <Navigate to="/products" replace />;

    const breadcrumbLd = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'ホーム', item: `${SITE}/` },
            { '@type': 'ListItem', position: 2, name: theme.label, item: `${SITE}${themePath(theme.slug)}` },
        ],
    };
    const itemListLd = tours.length ? {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: `${theme.label}のツアー`,
        itemListElement: tours.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}${productPath(p.id)}`, name: p.name })),
    } : null;

    const seo = (
        <SEO
            title={theme.title}
            description={theme.description}
            canonical={themePath(theme.slug)}
            structuredData={itemListLd ? [breadcrumbLd, itemListLd] : [breadcrumbLd]}
        />
    );

    const Screen = SCREENS[theme.slug];
    if (Screen) {
        return (
            <>
                {seo}
                <Suspense fallback={<div style={{ display: 'flex', justifyContent: 'center', padding: '160px 0' }}><Spinner /></div>}>
                    <Screen key={pc ? 'pc' : 'm'} pc={pc} tours={tours} articles={related.map((a) => ({ path: guidePath(a), title: a.title }))} />
                </Suspense>
            </>
        );
    }

    const wrap: React.CSSProperties = pc
        ? { maxWidth: 1120, margin: '0 auto', padding: '0 32px', boxSizing: 'border-box' }
        : { padding: '0 20px' };
    const h2: React.CSSProperties = { margin: 0, fontSize: pc ? 24 : 20, fontWeight: 700, lineHeight: 1.4, color: SEED.color.gray900 };
    const count = (n: number) => <span style={{ fontFamily: NUM, fontSize: pc ? 16 : 14, fontWeight: 700, color: SEED.color.gray600, marginLeft: 8 }}>{n}</span>;
    const quoteCta = (
        <BoxButtonLink {...linkTo(go, '/custom-estimate')} size={pc ? 'large' : 'medium'} variant="primary">無料でお見積もり</BoxButtonLink>
    );

    return (
        <main style={{ fontFamily: SEED.font, background: SEED.color.gray00, color: SEED.color.gray900, paddingBottom: pc ? 104 : 56 }}>
            {seo}

            <header style={{ ...wrap, paddingTop: pc ? 32 : 16, display: 'flex', flexDirection: 'column', gap: pc ? 16 : 12 }}>
                <nav aria-label="現在地" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: pc ? 13 : 12, color: SEED.color.gray600 }}>
                    <a {...linkTo(go, '/')} style={{ color: SEED.color.gray600, textDecoration: 'none' }}>ホーム</a>
                    <span aria-hidden="true">/</span>
                    <span style={{ color: SEED.color.gray900 }}>{theme.label}</span>
                </nav>
                <h1 style={{ margin: 0, fontSize: pc ? 32 : 24, fontWeight: 700, lineHeight: 1.35, wordBreak: 'keep-all', overflowWrap: 'anywhere' }}>{theme.h1}</h1>
                <p style={{ margin: 0, maxWidth: 760, fontSize: pc ? 16 : 15, lineHeight: 1.8, color: SEED.color.gray700 }}>{theme.lead}</p>
            </header>

            <section aria-label={`${theme.label}のポイント`} style={{ ...wrap, marginTop: pc ? 40 : 28 }}>
                <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: pc ? 'repeat(3, 1fr)' : '1fr', gap: pc ? 20 : 12 }}>
                    {theme.points.map((pt, i) => (
                        <li key={pt.h} style={{ border: `1px solid ${SEED.color.gray200}`, borderRadius: SEED.radius.medium, padding: pc ? 24 : 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
                            <span style={{ fontFamily: NUM, fontSize: 13, fontWeight: 700, color: SEED.color.gray500 }}>{String(i + 1).padStart(2, '0')}</span>
                            <h2 style={{ margin: 0, fontSize: pc ? 17 : 16, fontWeight: 700, lineHeight: 1.5 }}>{pt.h}</h2>
                            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.75, color: SEED.color.gray700 }}>{pt.t}</p>
                        </li>
                    ))}
                </ol>
            </section>

            <section aria-labelledby="theme-tours" style={{ ...wrap, marginTop: pc ? 72 : 48, display: 'flex', flexDirection: 'column', gap: pc ? 24 : 16 }}>
                <h2 id="theme-tours" style={h2}>{theme.label}のツアー{!isLoading && tours.length > 0 && count(tours.length)}</h2>
                {isLoading && theme.productIds.length > 0 ? (
                    <div style={{ display: 'flex', justifyContent: 'center', padding: '48px 0' }}><Spinner /></div>
                ) : tours.length > 0 ? (
                    <div style={pc ? { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '36px 20px' } : TOUR_ROWS}>
                        {tours.map((p, i) => (
                            <TourCard key={p.id} p={p} pc={pc} row={!pc} sizes={pc ? '340px' : '124px'} eager={i < 3} fav={wishlist.has(p.id)} onFav={() => wishlist.toggle(p)} />
                        ))}
                    </div>
                ) : (
                    <div style={{ background: SEED.color.gray100, borderRadius: SEED.radius.medium, padding: pc ? '32px 28px' : '24px 20px', display: 'flex', flexDirection: pc ? 'row' : 'column', alignItems: pc ? 'center' : 'flex-start', justifyContent: 'space-between', gap: 16 }}>
                        <p style={{ margin: 0, fontSize: pc ? 16 : 15, lineHeight: 1.75, color: SEED.color.gray800 }}>{theme.noTourNote}</p>
                        <span style={{ flex: 'none' }}>{quoteCta}</span>
                    </div>
                )}
            </section>

            {(loadingArticles || related.length > 0) && (
                <section aria-labelledby="theme-articles" style={{ ...wrap, marginTop: pc ? 72 : 48, display: 'flex', flexDirection: 'column', gap: pc ? 24 : 16 }}>
                    <h2 id="theme-articles" style={h2}>{theme.label}の旅行ガイド</h2>
                    {loadingArticles ? (
                        <div style={{ display: 'flex', justifyContent: 'center', padding: '48px 0' }}><Spinner /></div>
                    ) : (
                        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: pc ? 'repeat(4, 1fr)' : 'repeat(2, 1fr)', gap: pc ? 20 : 12 }}>
                            {related.map((a) => <li key={a.id}><BlogTile item={a} pc={pc} /></li>)}
                        </ul>
                    )}
                </section>
            )}

            <nav aria-labelledby="theme-others" style={{ ...wrap, marginTop: pc ? 72 : 48, display: 'flex', flexDirection: 'column', gap: 16 }}>
                <h2 id="theme-others" style={h2}>ほかのテーマから探す</h2>
                <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {TOUR_THEMES.filter((t) => t.slug !== theme.slug).map((t) => (
                        <li key={t.slug}>
                            <a {...linkTo(go, themePath(t.slug))} style={{ height: 40, padding: '0 16px', borderRadius: 9999, border: `1px solid ${SEED.color.gray300}`, display: 'inline-flex', alignItems: 'center', fontSize: 14, fontWeight: 700, color: SEED.color.gray900, textDecoration: 'none' }}>{t.label}</a>
                        </li>
                    ))}
                    <li>
                        <a {...linkTo(go, '/products')} style={{ height: 40, padding: '0 16px', borderRadius: 9999, border: `1px solid ${SEED.color.gray300}`, display: 'inline-flex', alignItems: 'center', fontSize: 14, fontWeight: 700, color: SEED.color.gray900, textDecoration: 'none' }}>すべてのツアー</a>
                    </li>
                </ul>
            </nav>

            {tours.length > 0 && (
                <section aria-label="ご相談" style={{ ...wrap, marginTop: pc ? 72 : 48 }}>
                    <div style={{ background: SEED.color.gray100, borderRadius: SEED.radius.medium, padding: pc ? '32px 28px' : '24px 20px', display: 'flex', flexDirection: pc ? 'row' : 'column', alignItems: pc ? 'center' : 'flex-start', justifyContent: 'space-between', gap: 16 }}>
                        <p style={{ margin: 0, fontSize: pc ? 16 : 15, lineHeight: 1.75, color: SEED.color.gray800 }}>日程や人数に合わせたアレンジもできます。お気軽にご相談ください。</p>
                        <span style={{ flex: 'none' }}>{quoteCta}</span>
                    </div>
                </section>
            )}
        </main>
    );
};

export default ThemePage;
