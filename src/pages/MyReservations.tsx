import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { DesktopLayout } from '../components/layout-desktop/DesktopLayout';
import { MyBookings } from '../components/mypage-seed/MyBookings';
import { MyQuotes } from '../components/mypage-seed/MyQuotes';

export const MyReservations: React.FC = () => {
    const isDesktop = useIsDesktop();
    const [searchParams] = useSearchParams();
    // Old links used ?tab=quotes for the quote list.
    const Screen = searchParams.get('tab') === 'quotes' ? MyQuotes : MyBookings;
    if (isDesktop) {
        return (
            <DesktopLayout>
                <Screen pc />
            </DesktopLayout>
        );
    }
    return <Screen pc={false} />;
};
