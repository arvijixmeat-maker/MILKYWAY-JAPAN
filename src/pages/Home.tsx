import React from 'react';
import { useTranslation } from 'react-i18next';
import { SEO } from '../components/seo/SEO';
import { useHomeData } from '../hooks/useHomeData';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { HomeDesktop } from '../components/home-desktop/HomeDesktop';
import { HomeMobile } from '../components/home-mobile/HomeMobile';

export const Home: React.FC = () => {
    const { data, isLoading, error } = useHomeData();
    // The tour list itself failed (not just an empty catalogue): say so instead of 「掲載中のツアーはありません」.
    const loadFailed = !!error && data.products.length === 0;
    const { t } = useTranslation();
    const isDesktop = useIsDesktop();

    const seo = (
        <SEO
            title={t('home.seo_title')}
            description={t('home.seo_description')}
            keywords={t('home.seo_keywords')}
            canonical="/"
            structuredData={[
                {
                    "@context": "https://schema.org",
                    "@type": "TravelAgency",
                    "@id": "https://mongolryokou.com/#organization",
                    "name": "Milkyway Japan",
                    "alternateName": "ミルキーウェイジャパン",
                    "image": "https://mongolryokou.com/og-image.jpg",
                    "url": "https://mongolryokou.com",
                    "email": "info@mongolryokou.com",
                    "address": {
                        "@type": "PostalAddress",
                        "addressCountry": "MN",
                        "addressLocality": "Ulaanbaatar"
                    },
                    "description": t('home.seo_description'),
                    "priceRange": "$$",
                    "areaServed": "JP",
                    "knowsLanguage": ["ja", "mn"],
                    "sameAs": []
                },
                {
                    "@context": "https://schema.org",
                    "@type": "WebSite",
                    "@id": "https://mongolryokou.com/#website",
                    "url": "https://mongolryokou.com",
                    "name": "Milkyway Japan | モンゴル旅行専門",
                    "publisher": { "@id": "https://mongolryokou.com/#organization" },
                    "inLanguage": "ja",
                    "potentialAction": {
                        "@type": "SearchAction",
                        "target": {
                            "@type": "EntryPoint",
                            "urlTemplate": "https://mongolryokou.com/products?q={search_term_string}"
                        },
                        "query-input": "required name=search_term_string"
                    }
                }
            ]}
        />
    );

    // ====== DESKTOP RENDER ======
    if (isDesktop) {
        return (
            <>
                {seo}
                <HomeDesktop data={data} isLoading={isLoading} loadFailed={loadFailed} />
            </>
        );
    }

    // ====== MOBILE RENDER ======
    return (
        <>
            {seo}

            {/* SEO: H1 + Intro (Visually hidden but available for crawlers and screen readers) */}
            <section className="sr-only">
                <h1>モンゴルツアー・モンゴル旅行専門の現地旅行会社</h1>
                <p>
                    Milkyway Japanは日本語ガイド同行で安心のモンゴルツアーをご案内。乗馬旅行、ゴビ砂漠、テレルジ国立公園など多彩なプランをご用意しています。
                </p>
            </section>

            <HomeMobile data={data} isLoading={isLoading} loadFailed={loadFailed} />
        </>
    );
};
