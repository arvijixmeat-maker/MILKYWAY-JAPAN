import React from 'react';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { DesktopLayout } from '../components/layout-desktop/DesktopLayout';
import { MyWishlist } from '../components/mypage-seed/MyTours';

export const Wishlist: React.FC = () => {
    const isDesktop = useIsDesktop();
    if (isDesktop) {
        return (
            <DesktopLayout>
                <MyWishlist pc />
            </DesktopLayout>
        );
    }
    return <MyWishlist pc={false} />;
};
