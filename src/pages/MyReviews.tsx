import React from 'react';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { DesktopLayout } from '../components/layout-desktop/DesktopLayout';
import { MyReviews as MyReviewsScreen } from '../components/mypage-seed/MyCommunity';

export const MyReviews: React.FC = () => {
    const isDesktop = useIsDesktop();
    if (isDesktop) {
        return (
            <DesktopLayout>
                <MyReviewsScreen pc />
            </DesktopLayout>
        );
    }
    return <MyReviewsScreen pc={false} />;
};
