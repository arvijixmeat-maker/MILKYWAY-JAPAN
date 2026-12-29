import { previewContext } from './lib/gobiLocalPreview';
import { tourFare } from '../src/lib/tourFare';
import { SEO_CONSTANTS } from '../src/constants/seo';
import { BLOG_ID_PREFIX, seedBlogPostsOnce } from './lib/blogSeed';
import { SITE_ARTICLE_IDS, seedSiteArticlesOnce } from './lib/articleSeed';
import { seedMagazineSeoOnce } from './lib/magazineSeoSeed';
import { isAppRoute, oldSiteRedirect } from './lib/siteRoutes';
import { findMagazine } from './lib/magazineLookup';
import { dbTimeIso, isLiveMagazine, publicMagazineRow } from '../src/lib/magazineSchedule';
import { faqPageLd, magazinePath, parseSeoMeta, seoDescriptionOf, seoTitleOf } from '../src/lib/magazineSeo';
import { productIdFromSlug, productPath, removedTourTo, TOUR_SLUGS } from '../src/lib/tourPath';
import { findTheme, themePath } from '../src/lib/tourThemes';
import { categoryOfTheme, movedCategoryPath, themeProducts } from '../src/lib/categoryThemes';
import { findCategorySeo } from '../src/lib/categorySeo';
import { reviewsPageBody, type ReviewRow } from './lib/preRender';
import { productImageSet } from '../src/utils/productImage';
import { tourListHtml } from './lib/tourListHtml';
import { categoryBody, guideBody, themeBody, matchesCategory, notFoundBody, parseCustomSceneTexts, parseRouteTexts, productBody, routeIdsOfRaw, type CustomSceneText, type ProductRow, type RouteText } from './lib/preRender';

interface Env {
    DB: D1Database;
}

// Helper to construct absolute image URLs
const getAbsoluteImageUrl = (url: string) => {
    if (!url) return `${SEO_CONSTANTS.SITE_URL}${SEO_CONSTANTS.OG_IMAGE}`;
    if (url.startsWith('http')) return url;
    return `${SEO_CONSTANTS.SITE_URL}${url.startsWith('/') ? url : `/${url}`}`;
};

/** Original (Korean) post URL of a translated magazine post. */
const blogSource = (raw: unknown): string | undefined => {
    try { const m = typeof raw === 'string' ? JSON.parse(raw) : null; return typeof m?.source === 'string' ? m.source : undefined; } catch { return undefined; }
};

/** 카테고리 관리에 올린 대표 사진 — 공유 카드(og:image)에 쓴다 */
const categoryHero = (category: Record<string, unknown>): string => {
    const usable = (v: unknown): v is string => typeof v === 'string' && !!v.trim() && !v.startsWith('data:');
    let list: unknown = category.landing_hero_images;
    try { if (typeof list === 'string') list = JSON.parse(list); } catch { /* no slider images */ }
    return [...(Array.isArray(list) ? list : []), category.landing_hero_image, category.image].find(usable)?.trim() ?? '';
};

// 301 redirects from legacy hand-coded SEO pages.
// Targets must exist (verify before adding), and must be the final address (no redirect chains).
const LEGACY_REDIRECTS: Record<string, string> = {
    '/gobi-desert': '/theme/gobi',
    '/horse-riding-tour': '/theme/horse-riding',
    '/mongol-travel': '/travel-guide',
    '/mongol-tour': '/products',
};

// Per-page SEO configurations for static routes
const STATIC_PAGE_META: Record<string, { title: string; description: string }> = {
    '/products': {
        title: 'モンゴルツアー一覧｜日程・料金で比べるモンゴル旅行 | Milkyway Japan',
        description: 'モンゴル乗馬旅行、ゴビ砂漠ツアー、テレルジ国立公園、フブスグル湖など、地域・テーマ別にモンゴルツアーをお探しいただけます。日本語ガイド同行で安心。'
    },
    '/travel-guide': {
        title: 'モンゴル旅行ガイド | Milkyway Japan',
        description: 'モンゴルの大自然、遊牧文化、おすすめスポット、持ち物リストなど、モンゴル旅行前に知っておきたい情報をまとめてご紹介。'
    },
    '/travel-guide/list': {
        title: '旅行ガイド記事一覧 | Milkyway Japan',
        description: 'モンゴル旅行ガイドと旅行マガジンの記事一覧。キーワード検索やカテゴリで記事を探せます。'
    },
    '/travel-guide/magazine': {
        title: '旅行マガジン | モンゴリア銀河系 | Milkyway Japan',
        description: 'モンゴル現地旅行会社のスタッフが書いた、フブスグル・ゴビ砂漠・ウランバートルの体験記と旅のヒント。'
    },
    '/faq': {
        title: 'よくある質問（FAQ） | Milkyway Japan',
        description: 'モンゴル旅行に関するよくある質問と回答。予約方法、ツアー内容、持ち物、ビザ、決済・キャンセルなど、モンゴルツアーの疑問を解決します。'
    },
    '/reviews': {
        title: 'お客様のモンゴル旅行レビュー | Milkyway Japan',
        description: 'モンゴルツアーに参加されたお客様のリアルな旅行レビュー。実際の体験談でツアー選びの参考にしてください。'
    },
    '/custom-estimate': {
        title: 'モンゴル旅行の無料お見積もり｜オーダーメイド・貸切ツアー | Milkyway Japan',
        description: '人数・日程・行きたい場所をお知らせいただくだけで、モンゴル旅行のオーダーメイドお見積書を無料でお作りします。専用車・日本語ガイド付きの貸切ツアー。'
    },
    '/travel-mates': {
        title: '同行者募集 | Milkyway Japan',
        description: 'モンゴル旅行の同行者を募集・検索。一人旅が不安な方も、旅仲間を見つけてモンゴルツアーを一緒に楽しみましょう。'
    },
    '/promotions': {
        title: '旅行企画展｜モンゴル旅行の特集・キャンペーン | Milkyway Japan',
        description: 'モンゴル旅行の特集やキャンペーンをまとめてご紹介。ゴビ砂漠・乗馬・中央モンゴルなど、テーマ別のモンゴルツアー特集からお選びいただけます。'
    },
    '/booking-flow': {
        title: 'ご予約の流れ | Milkyway Japan',
        description: 'モンゴル旅行・モンゴルツアーのご予約の流れをご案内します。ツアー選び・無料のお見積もりから、予約金のお支払い、ご出発までの手順をまとめました。'
    },
    '/contact': {
        title: 'お問い合わせ | Milkyway Japan',
        description: 'Milkyway Japan（モンゴル旅行・モンゴルツアー専門の現地旅行社）へのお問い合わせ。ご予約・お支払い・ツアー内容のご質問を日本語で承ります。'
    },
    '/terms-of-service': {
        title: '利用規約 | Milkyway Japan',
        description: 'モンゴリア銀河系の利用規約です。'
    },
    '/privacy-policy': {
        title: 'プライバシーポリシー | Milkyway Japan',
        description: 'モンゴリア銀河系のプライバシーポリシー（個人情報保護方針）です。'
    },
    '/about': {
        title: '会社案内 – モンゴル現地の旅行会社 | Milkyway Japan',
        description: 'モンゴル現地の旅行会社「モンゴリア銀河系（天の川）」。韓国でホテル経営学科を卒業しモンゴルで暮らす代表と副代表が設立した家族経営の旅行会社です。日本人旅行客に合わせた日程とリーズナブルな価格で、どこにもないモンゴル旅行をご提案します。'
    }
};

/** 투어 목록 상품이 들어갈 자리 표시(#root 바로 뒤) */
const TOUR_LIST_SLOT = '<!--mw-tour-list-->';

export const onRequestGet: PagesFunction<Env> = async (rawContext) => {
    const context = previewContext(rawContext); // 미리보기 전용(병합 금지)
    const url = new URL(context.request.url);
    const path = url.pathname;

    // www.mongolryokou.com served the same site as a second copy (Google counted the pages as
    // duplicates) — send it to the main host. Preview hosts (*.pages.dev) are left alone.
    if (url.hostname === `www.${new URL(SEO_CONSTANTS.SITE_URL).hostname}`) {
        // 끝 슬래시도 여기서 같이 떼서 한 번에 보낸다.
        const wwwPath = path.length > 1 ? (path.replace(/\/+$/, '') || '/') : path;
        return Response.redirect(`${SEO_CONSTANTS.SITE_URL}${movedCategoryPath(wwwPath) ?? wwwPath}${url.search}`, 301);
    }

    // 끝 슬래시 주소(/products/ · /travel-guide/<글>/ 등)는 같은 화면이 200 으로 한 벌 더 열렸다(글은 제목까지 홈 것) —
    // Search Console 「중복 · 다른 표준 선택」. 루트 말고는 슬래시 없는 주소로 한 번에 301(쿼리 유지).
    // 미리보기(*.pages.dev)에서도 확인할 수 있게 지금 호스트 그대로 보낸다(www 는 바로 위에서 이미 처리).
    if (path.length > 1 && path.endsWith('/')) {
        const bare = path.replace(/\/+$/, '') || '/';
        return Response.redirect(`${url.origin}${movedCategoryPath(bare) ?? bare}${url.search}`, 301);
    }

    // 빌드 파일(/assets/*)이 없을 때 _redirects 의 `/* /index.html 200` 이 홈 HTML 을 200 으로 돌려줬다. 배포가 바뀌는
    // 몇 분 사이에 그 응답이 .js 주소로 브라우저에 저장되면 사이트가 로딩 화면에서 멈춘다(2026-12-22). 없으면 404, 저장 금지.
    if (path.startsWith('/assets/')) {
        const asset = await context.next();
        if (!(asset.headers.get('content-type') || '').includes('text/html')) return asset;
        return new Response('Not found', {
            status: 404,
            headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
        });
    }

    // 가이드 전용 링크(/guide/:token) — 검색 · 캐시 · 리퍼러로 토큰이 새지 않게 첫 HTML 에 헤더만 붙여 그대로 돌려준다.
    if (/^\/guide\/[^/]+\/?$/.test(path)) {
        const res = await context.next();
        const headers = new Headers(res.headers);
        headers.set('X-Robots-Tag', 'noindex, nofollow');
        headers.set('Referrer-Policy', 'no-referrer');
        headers.set('Cache-Control', 'no-store');
        // 카톡 · 라인 미리보기 카드 — 홈페이지 광고 문구 대신 「ガイド用」 페이지임을 알린다.
        // 투어 · 고객 정보는 넣지 않는다(카드는 대화방 누구에게나 보이고, 크롤러가 API 를 부르지도 않음).
        const GUIDE_TITLE = 'ガイド用ツアーページ | Milkyway Japan';
        const GUIDE_DESC = '担当ガイド専用のツアー情報ページです。日程・ホテル・精算・残金を確認できます。';
        const setContent = (value: string) => ({ element: (el: any) => { el.setAttribute('content', value); } });
        const rewritten = new HTMLRewriter()
            .on('title', { element: (el) => { el.setInnerContent(GUIDE_TITLE); } })
            .on('meta[name="description"]', setContent(GUIDE_DESC))
            .on('meta[property="og:title"]', setContent(GUIDE_TITLE))
            .on('meta[property="og:description"]', setContent(GUIDE_DESC))
            .on('meta[name="twitter:title"]', setContent(GUIDE_TITLE))
            .on('meta[name="twitter:description"]', setContent(GUIDE_DESC))
            .on('meta[property="og:url"]', { element: (el) => { el.remove(); } })
            .on('link[rel="canonical"]', { element: (el) => { el.remove(); } })
            .transform(new Response(res.body, { status: res.status, headers }));
        return rewritten;
    }

    // Legacy Redirects
    if (path.startsWith('/shop_view') || url.searchParams.has('idx')) {
        return Response.redirect(`${SEO_CONSTANTS.SITE_URL}/products`, 301);
    }
    // 매거진 글 끝 「お見積もり」 링크가 없는 주소 /quote 로 나간 적이 있다(2026-12-11) — 견적 화면으로.
    if (/^\/quote\/?$/i.test(path)) {
        return Response.redirect(`${SEO_CONSTANTS.SITE_URL}/custom-estimate${url.search}`, 301);
    }
    // 미리보기(*.pages.dev)에서는 그 안에서 확인할 수 있게 같은 호스트로 보낸다
    const redirectHost = url.hostname.endsWith('.pages.dev') ? url.origin : SEO_CONSTANTS.SITE_URL;
    // 흰색 테마 페이지가 대신하는 카테고리 4개(2026-12-22)
    const movedCategory = movedCategoryPath(path);
    if (movedCategory) {
        return Response.redirect(`${redirectHost}${movedCategory}${url.search}`, 301);
    }
    if (LEGACY_REDIRECTS[path]) {
        return Response.redirect(`${redirectHost}${LEGACY_REDIRECTS[path]}`, 301);
    }
    const oldPage = oldSiteRedirect(path);
    if (oldPage) {
        return Response.redirect(`${redirectHost}${oldPage}`, 301);
    }
    const removedTour = removedTourTo(path.match(/^\/(?:products|tours)\/([^/]+)\/?$/)?.[1]);
    if (removedTour) {
        return Response.redirect(`${redirectHost}${removedTour}`, 301);
    }
    // 상품 예전 주소(/products/<id>) → 읽기 쉬운 주소(/tours/<slug>) (2026-12-17). 표에 없는 상품은 그대로.
    const oldProduct = path.match(/^\/products\/([^/]+)\/?$/);
    if (oldProduct) {
        let pid = oldProduct[1];
        try { pid = decodeURIComponent(pid); } catch { /* keep raw */ }
        if (TOUR_SLUGS[pid]) {
            return Response.redirect(`${redirectHost}${productPath(pid)}${url.search}`, 301);
        }
    }

    // 1. Get the original response from the asset (usually index.html for unknown routes in an SPA)
    const response = await context.next();

    // Only process responses that are HTML. We don't want to rewrite assets, images, API JSON, etc.
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('text/html')) {
        return response;
    }


    let pageTitle = SEO_CONSTANTS.TITLE;
    let pageDescription = SEO_CONSTANTS.DESCRIPTION;
    let pageImage = getAbsoluteImageUrl(SEO_CONSTANTS.OG_IMAGE);
    const pageUrl = url.href;
    let canonicalUrl = `${SEO_CONSTANTS.SITE_URL}${path === '/' ? '/' : path.replace(/\/$/, '')}`;
    // 글 화면이면 og:type article · 게시/수정 시각
    let articleMeta: { published?: string; modified?: string } | null = null;

    // Server-rendered JSON-LD blocks. These are appended inside <head> so that crawlers
    // that do NOT execute JavaScript (LINE, Kakao, Facebook, some Rich Results previewers)
    // can still see structured data. React's react-helmet still injects its own blocks
    // client-side — schema.org allows multiple valid JSON-LD scripts on one page.
    const extraJsonLd: string[] = [];

    // Page-specific text for the visually hidden `.pre-render-seo` block in index.html. React
    // replaces it on mount; crawlers reading the first HTML otherwise saw the same home-page
    // text on every URL (most tour pages were "crawled – currently not indexed").
    let preRenderHtml: string | null = null;

    // 홈 첫 화면 속도(2026-12-22): 배너를 첫 HTML 에 같이 실어 API 를 한 번 덜 기다리게 하고,
    // 첫 배너 사진을 HTML 을 읽자마자 받기 시작하게 한다(휴대폰 · PC 가 쓰는 크기 그대로).
    const headFirst: string[] = [];
    const headLast: string[] = [];
    if (path === '/') {
        try {
            const [banners, eventBanners] = await Promise.all([
                context.env.DB.prepare('SELECT * FROM banners ORDER BY sort_order ASC').all<Record<string, unknown>>(),
                context.env.DB.prepare('SELECT * FROM event_banners ORDER BY sort_order ASC').all<Record<string, unknown>>(),
            ]);
            const list = banners.results || [];
            const json = JSON.stringify({ banners: list, eventBanners: eventBanners.results || [] }).replace(/</g, '\\u003c');
            headLast.push(`<script>window.__HOME_BANNERS__=${json}</script>`);
            const first = list[0];
            const img = first ? String(first.pc_image || first.image || '') : '';
            const set = img && !img.startsWith('data:') ? productImageSet(img) : undefined;
            if (set) {
                const attr = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
                // 화면의 MPhoto 와 같은 srcset · sizes 라야 같은 파일을 두 번 받지 않는다(useIsDesktop 기준 1024px).
                headFirst.push(`<link rel="preload" as="image" fetchpriority="high" imagesrcset="${attr(set)}" imagesizes="(max-width: 480px) 90vw, 440px" media="(max-width: 1023px)">`);
                headFirst.push(`<link rel="preload" as="image" fetchpriority="high" imagesrcset="${attr(set)}" imagesizes="840px" media="(min-width: 1024px)">`);
            }
        } catch (e) { console.error('[home] banners', e); }
    }
    // 투어 목록 첫 화면 속도(2026-12-23): 상품과 맨 앞 사진 미리 받기를 첫 HTML 에 같이 싣는다. DB 를 기다리느라 HTML 이
    // 늦어지지 않게 앞부분(JS · CSS · 로딩 표시)은 먼저 보내고, 이건 #root 바로 뒤에 붙인다 — 화면 JS 는 HTML 을 다 읽은 뒤에 돈다.
    const isTourList = path === '/products';
    const tourList = isTourList
        ? tourListHtml(context.env.DB, url.searchParams).catch((e) => { console.error('[products] list', e); return ''; /* 화면이 API 로 받는다 */ })
        : null;

    // Check static routes first
    const normalizedPath = path.replace(/\/$/, '') || '/';
    if (STATIC_PAGE_META[normalizedPath]) {
        pageTitle = STATIC_PAGE_META[normalizedPath].title;
        pageDescription = STATIC_PAGE_META[normalizedPath].description;
    }

    // Paths the app has no screen for answer 404 (they used to be 200 copies of the home page).
    // Files (anything with an extension, e.g. the Search Console verification .html) are real assets.
    let notFound = !normalizedPath.includes('.') && !isAppRoute(normalizedPath);

    // 口コミ一覧: 승인된 리뷰 글을 첫 HTML 에(구글이 화면을 그리기 전에도 읽게)
    if (normalizedPath === '/reviews') {
        try {
            const r = await context.env.DB.prepare('SELECT user_name, rating, content, title, created_at, product_name FROM reviews WHERE is_approved = 1 ORDER BY created_at DESC').all<ReviewRow>();
            preRenderHtml = reviewsPageBody(r.results || []);
        } catch (e) { console.error('[reviews] list', e); }
    }

    try {
        // --- Logic for Products ---
        const productMatch = path.match(/^\/products\/([^/]+)$/);
        const tourMatch = path.match(/^\/tours\/([^/]+)\/?$/);
        const categoryMatch = path.match(/^\/category\/([^/]+)$/);
        const themeMatch = path.match(/^\/theme\/([^/]+)\/?$/);
        // /tours/<slug> = 같은 상품 화면. 모르는 slug 는 404.
        const productId = tourMatch ? productIdFromSlug(decodeURIComponent(tourMatch[1])) : productMatch ? decodeURIComponent(productMatch[1]) : null;
        if (tourMatch && !productId) notFound = true;
        if (productId) {
            const product = await context.env.DB.prepare('SELECT * FROM products WHERE id = ? LIMIT 1').bind(productId).first<ProductRow>();
            if (product) product.price = tourFare(product).price; // 화면 카드와 같은 금액
            if (!product) notFound = true;
            if (product) {
                pageTitle = `${product.name} | Milkyway Japan`;
                pageDescription = product.description || SEO_CONSTANTS.DESCRIPTION;
                // 「일차 장면 관리」에서 만든 장면을 고른 일차가 있으면 그 장면의 일본어 글도 첫 HTML 에
                let customScenes: Map<string, CustomSceneText> | undefined;
                if (String(product.itinerary_blocks ?? '').includes('"sceneId":"cs-')) {
                    try {
                        const row = await context.env.DB.prepare('SELECT value FROM settings WHERE key = ?').bind('day_scenes').first<{ value: string }>();
                        customScenes = parseCustomSceneTexts(row?.value);
                    } catch { /* 설정을 못 읽어도 일정 글은 그대로 */ }
                }
                // 「지역 루트」에서 만든 루트(rt-…)를 고른 상품이면 그 루트의 일본어 글도
                let routes: Map<string, RouteText> | undefined;
                if (routeIdsOfRaw(product.detail_blocks).some((id) => id.startsWith('rt-'))) {
                    try {
                        const row = await context.env.DB.prepare('SELECT value FROM settings WHERE key = ?').bind('route_blocks').first<{ value: string }>();
                        routes = parseRouteTexts(row?.value);
                    } catch { /* 설정을 못 읽어도 나머지 글은 그대로 */ }
                }
                // 승인된 리뷰(상품 화면 ProductDetail 과 같은 조건: 이 상품 · 승인 · 최신순)
                let reviews: ReviewRow[] = [];
                try {
                    const r = await context.env.DB.prepare('SELECT user_name, rating, content, title, created_at FROM reviews WHERE product_id = ? AND is_approved = 1 ORDER BY created_at DESC').bind(product.id).all<ReviewRow>();
                    reviews = r.results || [];
                } catch (e) { console.error('[product] reviews', e); }
                preRenderHtml = productBody(product, customScenes, routes, reviews);

                // Parse images if stored as stringified JSON
                let images: string[] = [];
                try {
                    images = typeof product.main_images === 'string' ? JSON.parse(product.main_images) : (product.main_images || []);
                } catch { /* not JSON — no images */ }
                const absoluteImages = (Array.isArray(images) ? images : [])
                    .filter((img: string) => img && !img.startsWith('data:'))
                    .map((img: string) => getAbsoluteImageUrl(img));

                if (absoluteImages.length > 0) {
                    pageImage = absoluteImages[0];
                }

                // Build Product + BreadcrumbList JSON-LD on the server so crawlers that
                // don't run JS still see structured data (LINE, Kakao, FB, some previewers).
                const priceValidUntil = new Date(new Date().setFullYear(new Date().getFullYear() + 1))
                    .toISOString().split('T')[0];

                const productLd: Record<string, unknown> = {
                    '@context': 'https://schema.org/',
                    '@type': ['Product', 'TouristTrip'],
                    name: product.name,
                    image: absoluteImages.length > 0 ? absoluteImages : undefined,
                    description: product.description || SEO_CONSTANTS.DESCRIPTION,
                    brand: { '@type': 'Brand', name: 'Milkyway Japan' },
                    category: product.category || 'モンゴルツアー',
                    touristType: product.category || 'モンゴルツアー',
                    ...(product.duration ? {
                        additionalProperty: [
                            { '@type': 'PropertyValue', name: '所要時間', value: product.duration }
                        ]
                    } : {}),
                    // 화면 ProductDetail 과 같은 계산: 승인 리뷰 평균(소수 1자리) · 건수, 최신 5건
                    ...(reviews.length ? {
                        aggregateRating: {
                            '@type': 'AggregateRating',
                            ratingValue: Number((reviews.reduce((s, r) => s + (Number(r.rating) || 0), 0) / reviews.length).toFixed(1)),
                            reviewCount: reviews.length,
                            bestRating: 5,
                            worstRating: 1,
                        },
                        review: reviews.slice(0, 5).map((r) => ({
                            '@type': 'Review',
                            author: { '@type': 'Person', name: r.user_name || '匿名' },
                            datePublished: r.created_at ? String(r.created_at).split(' ')[0] : undefined,
                            reviewRating: { '@type': 'Rating', ratingValue: Number(r.rating) || 5, bestRating: 5, worstRating: 1 },
                            reviewBody: r.content || r.title || '',
                            name: r.title || undefined,
                        })),
                    } : {}),
                    // 금액을 아직 정하지 않은 상품(0)은 ¥0 상품으로 읽히지 않게 offers 를 넣지 않는다
                    offers: Number(product.price) > 0 ? {
                        '@type': 'Offer',
                        url: pageUrl,
                        priceCurrency: 'JPY',
                        price: product.price,
                        priceValidUntil: priceValidUntil,
                        itemCondition: 'https://schema.org/NewCondition',
                        availability: product.status === 'active'
                            ? 'https://schema.org/InStock'
                            : 'https://schema.org/OutOfStock',
                        seller: { '@type': 'Organization', name: 'Milkyway Japan' },
                        // Tour bookings are digital — no shipping is required. Declaring a
                        // free, zero-delay shipping policy satisfies Google's Merchant Listing
                        // requirement and avoids the "shippingDetails missing" warning.
                        shippingDetails: {
                            '@type': 'OfferShippingDetails',
                            shippingRate: { '@type': 'MonetaryAmount', value: 0, currency: 'JPY' },
                            shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'JP' },
                            deliveryTime: {
                                '@type': 'ShippingDeliveryTime',
                                handlingTime: { '@type': 'QuantitativeValue', minValue: 0, maxValue: 0, unitCode: 'DAY' },
                                transitTime: { '@type': 'QuantitativeValue', minValue: 0, maxValue: 0, unitCode: 'DAY' },
                            },
                        },
                        // The deposit is non-refundable (it prepays the hotels and camps), so the policy
                        // is "not permitted"; declaring a policy is what satisfies Google's requirement.
                        hasMerchantReturnPolicy: {
                            '@type': 'MerchantReturnPolicy',
                            applicableCountry: 'JP',
                            returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted',
                        },
                    } : undefined,
                };
                // 금액도 후기도 없는 상품: Google 은 Product 에 offers · review · aggregateRating 중 하나를 요구하므로
                // 여행 일정(TouristTrip)으로만 알린다. 금액이나 후기가 생기면 저절로 Product 로. 화면 ProductDetail 과 같게 둘 것
                extraJsonLd.push(JSON.stringify(productLd.offers || reviews.length ? productLd : {
                    '@context': 'https://schema.org/',
                    '@type': 'TouristTrip',
                    name: productLd.name,
                    image: productLd.image,
                    description: productLd.description,
                    url: canonicalUrl,
                    touristType: productLd.touristType,
                    provider: { '@type': 'TravelAgency', name: 'Milkyway Japan', url: SEO_CONSTANTS.SITE_URL },
                }));

                const breadcrumbLd = {
                    '@context': 'https://schema.org',
                    '@type': 'BreadcrumbList',
                    itemListElement: [
                        { '@type': 'ListItem', position: 1, name: 'ホーム', item: `${SEO_CONSTANTS.SITE_URL}/` },
                        { '@type': 'ListItem', position: 2, name: 'モンゴルツアー商品', item: `${SEO_CONSTANTS.SITE_URL}/products` },
                        { '@type': 'ListItem', position: 3, name: product.name, item: canonicalUrl },
                    ],
                };
                extraJsonLd.push(JSON.stringify(breadcrumbLd));
            }
        }
        // --- Logic for Category landing pages ---
        // (They used to keep the home page's title and description in the first HTML.)
        else if (categoryMatch) {
            const slug = decodeURIComponent(categoryMatch[1]);
            const category = await context.env.DB.prepare('SELECT * FROM categories WHERE id = ? LIMIT 1').bind(slug).first<Record<string, unknown>>();
            if (!category) notFound = true;
            if (category) {
                const name = String(category.name || '');
                const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : '');
                const catSeo = findCategorySeo(slug);
                pageTitle = `${catSeo?.title || name} | Milkyway Japan`;
                pageDescription = catSeo?.description || str(category.landing_hero_subtitle) || str(category.description) || `${name}のモンゴルツアーをご案内します。`;

                const hero = categoryHero(category);
                if (hero) pageImage = getAbsoluteImageUrl(hero);

                // Same matching as the category page (src/pages/CategoryPage.tsx).
                const { results } = await context.env.DB.prepare(
                    "SELECT id, name, category, tags, duration, price, pricing_options, status FROM products WHERE status = 'active' ORDER BY sort_order ASC"
                ).all<ProductRow>();
                const tours = (results || []).filter((p) => matchesCategory(p, slug, name));
                const catArticles: Array<{ path: string; title: string }> = [];
                if (catSeo?.articles.length) {
                    try {
                        const keys = catSeo.articles;
                        const marks = keys.map(() => '?').join(',');
                        const { results: mags } = await context.env.DB.prepare(`SELECT * FROM magazines WHERE slug IN (${marks}) OR id IN (${marks})`).bind(...keys, ...keys).all<Record<string, unknown>>();
                        for (const key of keys) {
                            const m = (mags || []).find((r) => r.slug === key || r.id === key);
                            if (m && isLiveMagazine(m as never)) catArticles.push({ path: magazinePath({ id: String(m.id), slug: (m.slug as string | null) ?? null }), title: String(m.title ?? '') });
                        }
                    } catch (e) { console.error('[category] magazines', e); }
                }
                preRenderHtml = categoryBody({
                    guide: catSeo,
                    articles: catArticles,
                    name,
                    title: str(category.landing_hero_title) || name,
                    lead: pageDescription,
                    gridTitle: str(category.landing_product_grid_title) || `${name}のツアー`,
                    tours,
                });

                extraJsonLd.push(JSON.stringify({
                    '@context': 'https://schema.org',
                    '@type': 'BreadcrumbList',
                    itemListElement: [
                        { '@type': 'ListItem', position: 1, name: 'ホーム', item: `${SEO_CONSTANTS.SITE_URL}/` },
                        { '@type': 'ListItem', position: 2, name: 'ツアー商品', item: `${SEO_CONSTANTS.SITE_URL}/products` },
                        { '@type': 'ListItem', position: 3, name, item: canonicalUrl },
                    ],
                }));
                if (tours.length > 0) {
                    extraJsonLd.push(JSON.stringify({
                        '@context': 'https://schema.org',
                        '@type': 'ItemList',
                        name: `${name}のツアー商品`,
                        itemListElement: tours.slice(0, 20).map((p, i) => ({
                            '@type': 'ListItem',
                            position: i + 1,
                            url: `${SEO_CONSTANTS.SITE_URL}${productPath(p.id)}`,
                            name: p.name,
                        })),
                    }));
                }
            }
        }
        // --- テーマ別ページ (/theme/:slug) ---
        else if (themeMatch) {
            const theme = findTheme(decodeURIComponent(themeMatch[1]));
            if (!theme) notFound = true;
            else {
                pageTitle = `${theme.title} | Milkyway Japan`;
                pageDescription = theme.description;
                canonicalUrl = `${SEO_CONSTANTS.SITE_URL}${themePath(theme.slug)}`;
                const marks = (n: number) => Array.from({ length: n }, () => '?').join(',');
                let tours: ProductRow[] = [];
                const categoryId = categoryOfTheme(theme.slug);
                if (categoryId) {
                    // 카테고리를 대신하는 테마 — 상품은 카테고리를 따라간다(화면 ThemePage 와 같은 규칙)
                    const category = await context.env.DB.prepare('SELECT * FROM categories WHERE id = ? LIMIT 1').bind(categoryId).first<Record<string, unknown>>();
                    const { results } = await context.env.DB.prepare("SELECT * FROM products WHERE status = 'active' ORDER BY sort_order ASC").all<ProductRow>();
                    tours = themeProducts(theme.productIds, results || [], categoryId, String(category?.name || ''));
                    const hero = category ? categoryHero(category) : '';
                    if (hero) pageImage = getAbsoluteImageUrl(hero);
                } else if (theme.productIds.length) {
                    const { results } = await context.env.DB.prepare(`SELECT * FROM products WHERE id IN (${marks(theme.productIds.length)})`).bind(...theme.productIds).all<ProductRow>();
                    tours = themeProducts(theme.productIds, results || []);
                }
                const articles: Array<{ path: string; title: string }> = [];
                try {
                    const keys = theme.articles;
                    const { results } = await context.env.DB.prepare(`SELECT * FROM magazines WHERE slug IN (${marks(keys.length)}) OR id IN (${marks(keys.length)})`).bind(...keys, ...keys).all<Record<string, unknown>>();
                    for (const key of keys) {
                        const m = (results || []).find((r) => r.slug === key || r.id === key);
                        if (m && isLiveMagazine(m as never)) articles.push({ path: magazinePath({ id: String(m.id), slug: (m.slug as string | null) ?? null }), title: String(m.title ?? '') });
                    }
                } catch (e) { console.error('[theme] magazines', e); }
                preRenderHtml = themeBody(theme, tours, articles);
                extraJsonLd.push(JSON.stringify({
                    '@context': 'https://schema.org',
                    '@type': 'BreadcrumbList',
                    itemListElement: [
                        { '@type': 'ListItem', position: 1, name: 'ホーム', item: `${SEO_CONSTANTS.SITE_URL}/` },
                        { '@type': 'ListItem', position: 2, name: theme.label, item: canonicalUrl },
                    ],
                }));
                if (tours.length) {
                    extraJsonLd.push(JSON.stringify({
                        '@context': 'https://schema.org',
                        '@type': 'ItemList',
                        name: `${theme.label}のツアー`,
                        itemListElement: tours.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SEO_CONSTANTS.SITE_URL}${productPath(p.id)}`, name: p.name })),
                    }));
                }
            }
        }
        // --- Logic for Travel Guides (Magazines) ---
        else {
            const guideMatch = path.match(/^\/travel-guide\/([^/]+)$/);
            if (guideMatch && !STATIC_PAGE_META[normalizedPath]) {
                let guideId = guideMatch[1];
                try { guideId = decodeURIComponent(guideId); } catch { /* keep raw */ }
                try {
                    // Translated blog posts are seeded on first read — make sure they exist before the lookup.
                    if (guideId.startsWith(BLOG_ID_PREFIX)) await seedBlogPostsOnce(context.env.DB);
                    if (SITE_ARTICLE_IDS.has(guideId)) await seedSiteArticlesOnce(context.env.DB);
                    try { await seedMagazineSeoOnce(context.env.DB); } catch (e) { console.error('[magazines seo seed] failed', e); }
                    // ID 또는 영문 주소(slug)로 찾음 — slug 칸이 없으면(마이그레이션 전) ID 로만
                    const guide = await findMagazine(context.env.DB, guideId);
                    // 임시저장 · 예약 발행 전 글은 없는 글처럼 404 + noindex (src/lib/magazineSchedule.ts)
                    const guidePublished = !!guide && isLiveMagazine(guide);
                    if (!guidePublished) notFound = true;
                    if (guide && guidePublished) {
                        // 영문 주소가 있는 글을 예전 ID 주소로 열면 새 주소로 301 (예전 링크 · 검색 결과도 그대로 이어짐)
                        const slug = typeof guide.slug === 'string' ? guide.slug : '';
                        if (slug && slug !== guideId) {
                            return Response.redirect(`${SEO_CONSTANTS.SITE_URL}${magazinePath({ id: String(guide.id), slug })}${url.search}`, 301);
                        }
                        canonicalUrl = `${SEO_CONSTANTS.SITE_URL}${magazinePath({ id: String(guide.id), slug })}`;
                        const seo = parseSeoMeta(guide.seo_meta);
                        pageTitle = `${seoTitleOf(guide, seo)} | Milkyway Japan`;
                        pageDescription = seoDescriptionOf(guide, seo) || SEO_CONSTANTS.DESCRIPTION;
                        articleMeta = { published: dbTimeIso(publicMagazineRow(guide).created_at), modified: dbTimeIso(guide.updated_at || guide.created_at) };

                        const imageStr = (guide.thumbnail || guide.image) as string;
                        const absoluteGuideImage = imageStr ? getAbsoluteImageUrl(imageStr) : pageImage;
                        if (imageStr) {
                            pageImage = absoluteGuideImage;
                        }

                        const articleLd = {
                            '@context': 'https://schema.org',
                            '@type': 'BlogPosting',
                            headline: guide.title,
                            description: pageDescription,
                            image: [absoluteGuideImage],
                            datePublished: articleMeta.published,
                            dateModified: articleMeta.modified,
                            author: {
                                '@type': guide.author ? 'Person' : 'Organization',
                                name: guide.author || 'Milkyway Japan',
                                // 작성자 url — 글쓴이는 회사 스태프라 회사 소개 페이지(리치 결과 「url 누락」 경고)
                                url: guide.author ? `${SEO_CONSTANTS.SITE_URL}/about` : SEO_CONSTANTS.SITE_URL,
                            },
                            publisher: {
                                '@type': 'Organization',
                                name: 'Milkyway Japan',
                                logo: {
                                    '@type': 'ImageObject',
                                    url: `${SEO_CONSTANTS.SITE_URL}/favicon.png`,
                                },
                            },
                            mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl },
                            articleSection: guide.category || undefined,
                            inLanguage: 'ja',
                            ...(blogSource(guide.blog_meta) ? { isBasedOn: blogSource(guide.blog_meta) } : {}),
                        };
                        extraJsonLd.push(JSON.stringify(articleLd));

                        const breadcrumbLd = {
                            '@context': 'https://schema.org',
                            '@type': 'BreadcrumbList',
                            itemListElement: [
                                { '@type': 'ListItem', position: 1, name: 'ホーム', item: `${SEO_CONSTANTS.SITE_URL}/` },
                                { '@type': 'ListItem', position: 2, name: '旅行ガイド', item: `${SEO_CONSTANTS.SITE_URL}/travel-guide` },
                                { '@type': 'ListItem', position: 3, name: guide.title, item: canonicalUrl },
                            ],
                        };
                        extraJsonLd.push(JSON.stringify(breadcrumbLd));
                        const faqLd = faqPageLd(seo.faq, canonicalUrl);
                        if (faqLd) extraJsonLd.push(JSON.stringify(faqLd));

                        preRenderHtml = guideBody({
                            title: String(guide.title || ''),
                            subtitle: String(guide.subtitle || ''),
                            content: typeof guide.content === 'string' ? guide.content : '',
                            faq: seo.faq,
                        });
                    }
                } catch (e) {
                    console.log("Guide meta fetch skipped/failed:", e);
                }
            }
        }

    } catch (error) {
        console.error("Meta injection DB error:", error);
        // On error, we just fallback to default meta tags (do not block the user response)
    }

    // 2. Use HTMLRewriter to update existing tags in-place.
    //    Crawlers (LINE, Facebook, Twitter) read the FIRST occurrence,
    //    so we must replace — not append — the tags already in index.html.
    const escape = (s: string) => s.replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    // Only the app shell (index.html served for an unknown path) is a 404 — not a real HTML file
    // Pages serves without its extension (e.g. the Search Console verification file).
    if (notFound && !(await response.clone().text()).includes('<div id="root">')) notFound = false;

    if (notFound) {
        pageTitle = 'ページが見つかりません | Milkyway Japan';
        pageDescription = 'お探しのページは見つかりませんでした。移動または削除された可能性があります。';
        pageImage = getAbsoluteImageUrl(SEO_CONSTANTS.OG_IMAGE);
        preRenderHtml = notFoundBody();
        extraJsonLd.length = 0;
    }

    const rewritten = new HTMLRewriter()
        .on('title', {
            element(el) { el.setInnerContent(pageTitle); }
        })
        .on('meta[name="description"]', {
            element(el) { el.setAttribute('content', pageDescription); }
        })
        .on('link[rel="canonical"]', {
            element(el) {
                if (notFound) el.remove();
                else el.setAttribute('href', canonicalUrl);
            }
        })
        // hreflang 은 index.html 에 홈 주소로 고정돼 있었다(모든 화면이 「일본어판 = 홈」이라고 알림) — 그 화면 자신으로.
        .on('link[rel="alternate"][hreflang]', {
            element(el) {
                if (notFound) el.remove();
                else el.setAttribute('href', canonicalUrl);
            }
        })
        .on('meta[property="og:type"]', {
            element(el) { if (articleMeta && !notFound) el.setAttribute('content', 'article'); }
        })
        .on('div.pre-render-seo', {
            element(el) { if (preRenderHtml) el.setInnerContent(preRenderHtml, { html: true }); }
        })
        // Open Graph — replace existing tags in index.html
        .on('meta[property="og:title"]', {
            element(el) { el.setAttribute('content', escape(pageTitle)); }
        })
        .on('meta[property="og:description"]', {
            element(el) { el.setAttribute('content', escape(pageDescription)); }
        })
        .on('meta[property="og:image"]', {
            element(el) { el.setAttribute('content', pageImage); }
        })
        .on('meta[property="og:url"]', {
            element(el) { el.setAttribute('content', pageUrl); }
        })
        // Twitter Card — replace existing tags
        .on('meta[name="twitter:title"]', {
            element(el) { el.setAttribute('content', escape(pageTitle)); }
        })
        .on('meta[name="twitter:description"]', {
            element(el) { el.setAttribute('content', escape(pageDescription)); }
        })
        .on('meta[name="twitter:image"]', {
            element(el) { el.setAttribute('content', pageImage); }
        })
        .on('div#root', {
            element(el) {
                if (tourList) el.after(TOUR_LIST_SLOT, { html: true });
            }
        })
        // 투어 목록 화면 파일 이름(빌드 때 vite.config.ts 가 적어 둠) — 목록에서만 미리 받게 바꾸고 다른 화면에서는 뺀다
        .on('meta[name="mw-tour-list-files"]', {
            element(el) {
                const files = isTourList ? (el.getAttribute('content') || '').split(' ').filter(Boolean) : [];
                el.replace(files.map((f) => `<link rel="modulepreload" crossorigin href="${f}">`).join(''), { html: true });
            }
        })
        // Append server-rendered JSON-LD blocks inside <head> so crawlers without JS see them.
        // Escape `</script>` inside payloads (JSON.stringify leaves forward slashes raw).
        .on('head', {
            element(el) {
                for (const h of headFirst) el.prepend(h, { html: true });
                for (const h of headLast) el.append(h, { html: true });
                if (notFound) el.append('<meta name="robots" content="noindex">', { html: true });
                if (articleMeta && !notFound) {
                    if (articleMeta.published) el.append(`<meta property="article:published_time" content="${escape(articleMeta.published)}">`, { html: true });
                    if (articleMeta.modified) el.append(`<meta property="article:modified_time" content="${escape(articleMeta.modified)}">`, { html: true });
                }
                for (const ld of extraJsonLd) {
                    const safe = ld.replace(/<\/script>/gi, '<\\/script>');
                    el.append(`<script type="application/ld+json" data-ssr-ld>${safe}</script>`, { html: true });
                }
            }
        })
        .transform(response);

    if (tourList && !notFound) {
        // HTMLRewriter 는 기다리는 동안 앞부분을 내보내지 않으므로 직접 나눠 보낸다
        const [before, after = ''] = (await rewritten.text()).split(TOUR_LIST_SLOT);
        const enc = new TextEncoder();
        const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
        const send = async () => {
            const writer = writable.getWriter();
            await writer.write(enc.encode(before));
            await writer.write(enc.encode((await tourList) + after));
            await writer.close();
        };
        context.waitUntil(send().catch(() => { /* 손님이 화면을 닫음 */ }));
        const streamed = new Headers(rewritten.headers);
        streamed.delete('Content-Length');
        return new Response(readable, { status: rewritten.status, headers: streamed });
    }
    if (!notFound) return rewritten;
    const headers = new Headers(rewritten.headers);
    headers.set('Cache-Control', 'no-cache');
    return new Response(rewritten.body, { status: 404, headers });
};

