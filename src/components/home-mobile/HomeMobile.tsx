import type { HomeData } from '../../hooks/useHomeData';
import { isPublished, useHomeReviews } from '../home-desktop/homeDesktopData';
import { MLoading } from '../mobile/mobileUi';
import { HeroCarouselMobile } from './HeroCarousel.mobile';
import {
    BenefitBandMobile,
    MagazineMobile,
    PickMobile,
    ReviewsMobile,
    SeasonToursMobile,
    ShortcutMenuMobile,
    ThemesMobile,
} from './HomeSections.mobile';
import { HomeLoadError } from '../home-seed/HomeLoadError';
import { SEED } from '../../design-system';

interface Props {
    data: HomeData;
    isLoading: boolean;
    /** The tour list could not be loaded: show a reload notice instead of the tour sections. */
    loadFailed?: boolean;
}

/**
 * Mobile home body (Claude Design 「홈·공통」 HomeMobile); the header, Connect band, footer and tab
 * bar come from MobileShell. The design's video PLAY LIST stays hidden until there are videos.
 */
export function HomeMobile({ data, isLoading, loadFailed = false }: Props) {
    const { reviews } = useHomeReviews();
    const { categories, magazines } = data;
    const products = data.products.filter(isPublished);

    return (
        <div style={{ fontFamily: SEED.font }}>
            <HeroCarouselMobile products={products} />
            <ShortcutMenuMobile />

            {isLoading ? (
                // 투어 목록을 받는 동안 한 화면 높이를 잡아 둔다 — 아래 매거진 · 푸터가 밀려나지 않게(CLS)
                <div style={{ minHeight: '100vh' }}><MLoading /></div>
            ) : loadFailed ? (
                <HomeLoadError pc={false} />
            ) : (
                <>
                    <SeasonToursMobile products={products} categories={categories} />
                    <ThemesMobile products={products} categories={categories} />
                    <BenefitBandMobile />
                    <PickMobile products={products} categories={categories} />
                    <ReviewsMobile reviews={reviews} products={products} />
                </>
            )}

            <MagazineMobile magazines={magazines} />
        </div>
    );
}
