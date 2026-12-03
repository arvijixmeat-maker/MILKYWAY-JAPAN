import React from 'react';
import { useParams } from 'react-router-dom';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { DesktopLayout } from '../components/layout-desktop/DesktopLayout';
import { ReviewDetailView } from '../components/reviews-seed/ReviewDetailView';

export const ReviewDetail: React.FC = () => {
    const isDesktop = useIsDesktop();
    const { id } = useParams<{ id: string }>();
    if (!id) return null;
    // Keyed by id so prev / next starts from a clean state.
    if (isDesktop) {
        return (
            <DesktopLayout>
                <ReviewDetailView key={id} id={id} pc />
            </DesktopLayout>
        );
    }
    return <ReviewDetailView key={id} id={id} pc={false} />;
};
