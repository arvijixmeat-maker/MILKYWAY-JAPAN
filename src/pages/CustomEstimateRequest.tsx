import React from 'react';

import { SEO } from '../components/seo/SEO';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { DesktopLayout } from '../components/layout-desktop/DesktopLayout';
import { QuoteFormDesktop, QuoteFormMobile } from '../components/estimate-seed/QuoteForm';

/** /custom-estimate/request — the quote request form (?area=central,gobi preselects areas). */
export const CustomEstimateRequest: React.FC = () => {
    const isDesktop = useIsDesktop();
    return (
        <>
            <SEO
                title="お見積もり依頼フォーム｜モンゴル旅行オーダーメイド"
                description="モンゴル旅行のオーダーメイドお見積もり依頼フォームです。3分でご入力いただけます。"
                canonical="/custom-estimate"
            />
            {isDesktop ? (
                <DesktopLayout>
                    <QuoteFormDesktop />
                </DesktopLayout>
            ) : (
                <QuoteFormMobile />
            )}
        </>
    );
};
