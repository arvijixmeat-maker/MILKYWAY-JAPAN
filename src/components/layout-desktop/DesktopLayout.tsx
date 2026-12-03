import type { ReactNode } from 'react';
import { DesktopHeader } from './DesktopHeader';
import { DesktopFooter } from './DesktopFooter';
import { SEED } from '../../design-system';

interface DesktopLayoutProps {
    children: ReactNode;
}

export function DesktopLayout({ children }: DesktopLayoutProps) {
    return (
        <div style={{ minHeight: '100vh', background: SEED.color.gray00, color: SEED.color.gray900, fontFamily: SEED.font, WebkitFontSmoothing: 'antialiased' }}>
            <DesktopHeader />
            <main>{children}</main>
            <DesktopFooter />
        </div>
    );
}
