import React from 'react';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { DesktopLayout } from '../components/layout-desktop/DesktopLayout';
import { MyQuotes } from '../components/mypage-seed/MyQuotes';

export const MyEstimates: React.FC = () => {
    const isDesktop = useIsDesktop();
    if (isDesktop) {
        return (
            <DesktopLayout>
                <MyQuotes pc />
            </DesktopLayout>
        );
    }
    return <MyQuotes pc={false} />;
};
