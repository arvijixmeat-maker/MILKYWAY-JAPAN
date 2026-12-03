import React from 'react';

import { SEO } from '../components/seo/SEO';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { DesktopLayout } from '../components/layout-desktop/DesktopLayout';
import { QuoteLandingDesktop, QuoteLandingMobile } from '../components/estimate-seed/QuoteLanding';

/** /custom-estimate — introduction of the free custom quote; the form itself is /custom-estimate/request. */
export const CustomEstimate: React.FC = () => {
    const isDesktop = useIsDesktop();
    return (
        <>
            <SEO
                title="モンゴル旅行の無料お見積もり｜オーダーメイド・貸切ツアー"
                description="人数・日程・行きたい場所をお知らせいただくだけで、モンゴル旅行のオーダーメイドお見積書を無料でお作りします。専用車・日本語ガイド付きの貸切ツアー。メール・LINEでご返信します。"
                keywords="モンゴル旅行 見積もり,モンゴル オーダーメイド,モンゴル 貸切ツアー,モンゴル プライベートツアー"
            />
            {isDesktop ? (
                <DesktopLayout>
                    <QuoteLandingDesktop />
                </DesktopLayout>
            ) : (
                <QuoteLandingMobile />
            )}
        </>
    );
};
