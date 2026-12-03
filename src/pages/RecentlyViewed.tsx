import React from 'react';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { DesktopLayout } from '../components/layout-desktop/DesktopLayout';
import { MyRecent } from '../components/mypage-seed/MyTours';

export const RecentlyViewed: React.FC = () => {
    const isDesktop = useIsDesktop();
    if (isDesktop) {
        return (
            <DesktopLayout>
                <MyRecent pc />
            </DesktopLayout>
        );
    }
    return <MyRecent pc={false} />;
};
