import React, { useEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import { useLocation } from 'react-router-dom';
import { SEO_CONSTANTS } from '../../constants/seo';

/** 첫 HTML 을 받은 주소 — 서버 JSON-LD(data-ssr-ld)는 이 주소의 것이다. */
const SSR_LD_PATH = typeof window === 'undefined' ? '' : (window.location.pathname === '/' ? '/' : window.location.pathname.replace(/\/$/, ''));

interface SEOProps {
    title?: string;
    description?: string;
    keywords?: string;
    image?: string;
    url?: string;
    canonical?: string;
    robots?: string;
    structuredData?: Record<string, any> | Record<string, any>[];
    /** og:type — 글 화면은 'article' */
    type?: 'website' | 'article';
}

export const SEO: React.FC<SEOProps> = ({
    title,
    description,
    keywords,
    image,
    url,
    canonical,
    robots,
    structuredData,
    type = 'website',
}) => {
    const metaTitle = title
        ? `${title} | Milkyway Japan`
        : SEO_CONSTANTS.TITLE;

    const metaDescription = description || SEO_CONSTANTS.DESCRIPTION;
    const metaKeywords = keywords || SEO_CONSTANTS.KEYWORDS;
    const metaImage = image ? (image.startsWith('http') ? image : `${SEO_CONSTANTS.SITE_URL}${image}`) : `${SEO_CONSTANTS.SITE_URL}${SEO_CONSTANTS.OG_IMAGE}`;
    // Without an explicit canonical the page points at itself (query string dropped). It used to fall
    // back to the home URL, which told search engines that e.g. the terms page duplicates the home page.
    const { pathname } = useLocation();
    const selfPath = pathname === '/' ? '/' : pathname.replace(/\/$/, '');
    const canonicalUrl = `${SEO_CONSTANTS.SITE_URL}${canonical ?? url ?? selfPath}`;
    const metaUrl = url ? `${SEO_CONSTANTS.SITE_URL}${url}` : canonicalUrl;

    // Normalize structuredData to always be an array
    const structuredDataArray = structuredData
        ? (Array.isArray(structuredData) ? structuredData : [structuredData])
        : [];

    // 첫 HTML 에 서버(functions/[[path]].ts)가 넣은 JSON-LD(data-ssr-ld)와 여기서 넣는 것이 같은 종류면
    // 화면에 두 벌이 생긴다(Search Console 매거진 글: BlogPosting · BreadcrumbList · FAQPage 각 2벌).
    // 같은 @type 의 서버 것은 지우고, 다른 화면으로 넘어가면 처음 주소용 서버 것은 모두 지운다.
    const clientLdTypes = structuredDataArray.map((d) => String(d?.['@type'] ?? '')).join('|');
    useEffect(() => {
        if (typeof document === 'undefined') return;
        const types = new Set(clientLdTypes.split('|').filter(Boolean));
        const firstPath = SSR_LD_PATH;
        const here = pathname === '/' ? '/' : pathname.replace(/\/$/, '');
        document.querySelectorAll('script[type="application/ld+json"][data-ssr-ld]').forEach((el) => {
            if (here !== firstPath) { el.remove(); return; }
            let t = '';
            try { t = String(JSON.parse(el.textContent || '{}')?.['@type'] ?? ''); } catch { /* keep */ }
            if (t && types.has(t)) el.remove();
        });
    }, [clientLdTypes, pathname]);

    return (
        <Helmet htmlAttributes={{ lang: 'ja' }}>
            <title>{metaTitle}</title>
            <meta name="description" content={metaDescription} />
            <meta name="keywords" content={metaKeywords} />
            {robots && <meta name="robots" content={robots} />}

            {/* Canonical URL */}
            <link rel="canonical" href={canonicalUrl} />

            {/* Open Graph / Facebook */}
            <meta property="og:type" content={type} />
            <meta property="og:locale" content="ja_JP" />
            <meta property="og:url" content={metaUrl} />
            <meta property="og:title" content={metaTitle} />
            <meta property="og:description" content={metaDescription} />
            <meta property="og:image" content={metaImage} />
            <meta property="og:site_name" content="Milkyway Japan" />

            {/* Twitter */}
            <meta property="twitter:card" content="summary_large_image" />
            <meta property="twitter:url" content={metaUrl} />
            <meta property="twitter:title" content={metaTitle} />
            <meta property="twitter:description" content={metaDescription} />
            <meta property="twitter:image" content={metaImage} />

            {/* Structured Data (JSON-LD) — supports single or multiple schemas */}
            {structuredDataArray.map((data, index) => (
                <script key={`jsonld-${index}`} type="application/ld+json">
                    {JSON.stringify(data)}
                </script>
            ))}
        </Helmet>
    );
};

