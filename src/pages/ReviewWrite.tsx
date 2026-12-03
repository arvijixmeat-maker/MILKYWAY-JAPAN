import React from 'react';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { DesktopLayout } from '../components/layout-desktop/DesktopLayout';
import { ReviewWriteView } from '../components/reviews-seed/ReviewWriteView';

export const ReviewWrite: React.FC = () => {
    const isDesktop = useIsDesktop();
    if (isDesktop) {
        return (
            <DesktopLayout>
                <ReviewWriteView pc />
            </DesktopLayout>
        );
    }
    return <ReviewWriteView pc={false} />;
};
