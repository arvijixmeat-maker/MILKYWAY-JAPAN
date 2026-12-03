import React from 'react';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { DesktopLayout } from '../components/layout-desktop/DesktopLayout';
import { ReviewsList } from '../components/reviews-seed/ReviewsList';

export const UserReviews: React.FC = () => {
    const isDesktop = useIsDesktop();
    if (isDesktop) {
        return (
            <DesktopLayout>
                <ReviewsList pc />
            </DesktopLayout>
        );
    }
    return <ReviewsList pc={false} />;
};
