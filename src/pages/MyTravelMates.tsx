import React from 'react';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { DesktopLayout } from '../components/layout-desktop/DesktopLayout';
import { MyMates } from '../components/mypage-seed/MyCommunity';

export const MyTravelMates: React.FC = () => {
    const isDesktop = useIsDesktop();
    if (isDesktop) {
        return (
            <DesktopLayout>
                <MyMates pc />
            </DesktopLayout>
        );
    }
    return <MyMates pc={false} />;
};
