import React from 'react';
import { useParams } from 'react-router-dom';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { DesktopLayout } from '../components/layout-desktop/DesktopLayout';
import { GuideArticle } from '../components/guide-seed/GuideArticle';

/** /travel-guide/:id — guide or magazine article (SEO is set inside GuideArticle). */
export const TravelGuideDetail: React.FC = () => {
    const { id = '' } = useParams<{ id: string }>();
    const pc = useIsDesktop();
    if (pc) return <DesktopLayout><GuideArticle key={id} id={id} pc /></DesktopLayout>;
    return <GuideArticle key={id} id={id} pc={false} />;
};
