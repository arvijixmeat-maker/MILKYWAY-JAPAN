import React from 'react';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { DesktopLayout } from '../components/layout-desktop/DesktopLayout';
import { MyTop } from '../components/mypage-seed/MyTop';

export const MyPage: React.FC = () => {
    const isDesktop = useIsDesktop();
    if (isDesktop) {
        return (
            <DesktopLayout>
                <MyTop pc />
            </DesktopLayout>
        );
    }
    return <MyTop pc={false} />;
};
