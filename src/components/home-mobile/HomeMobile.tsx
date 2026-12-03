import type { HomeData } from '../../hooks/useHomeData';
import { S_FONT } from '../common-shell/seed';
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

interface Props {
    data: HomeData;
    isLoading: boolean;
}

/**
 * Mobile home body (Claude Design 「홈·공통」 HomeMobile); the header, Connect band, footer and tab
 * bar come from MobileShell. The design's video PLAY LIST stays hidden until there are videos.
 */
export function HomeMobile({ data, isLoading }: Props) {
    const { reviews } = useHomeReviews();
    const { categories, magazines } = data;
    const products = data.products.filter(isPublished);

    return (
        <div style={{ fontFamily: S_FONT }}>
            <HeroCarouselMobile products={products} />
            <ShortcutMenuMobile />

            {isLoading ? (
                <MLoading />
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
