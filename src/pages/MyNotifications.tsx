import React from 'react';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { DesktopLayout } from '../components/layout-desktop/DesktopLayout';
import { MyNotices } from '../components/mypage-seed/MyNotices';

export const MyNotifications: React.FC = () => {
    const isDesktop = useIsDesktop();
    if (isDesktop) {
        return (
            <DesktopLayout>
                <MyNotices pc />
            </DesktopLayout>
        );
    }
    return <MyNotices pc={false} />;
};
