import React from 'react';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { DesktopLayout } from '../components/layout-desktop/DesktopLayout';
import { MyBookingDetail } from '../components/mypage-seed/MyBookingDetail';

export const MyReservationDetail: React.FC = () => {
    const isDesktop = useIsDesktop();
    if (isDesktop) {
        return (
            <DesktopLayout>
                <MyBookingDetail pc />
            </DesktopLayout>
        );
    }
    return <MyBookingDetail pc={false} />;
};
