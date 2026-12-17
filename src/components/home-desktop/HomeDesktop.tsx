import type { HomeData } from '../../hooks/useHomeData';
import { HeroCarouselDesktop } from './HeroCarousel.desktop';
import {
    BenefitBandDesktop,
    MagazineDesktop,
    PickDesktop,
    ReviewsDesktop,
    SeasonToursDesktop,
    ThemesDesktop,
} from './HomeSections.desktop';
import { isPublished, useHomeReviews } from './homeDesktopData';
import { HomeLoadError } from '../home-seed/HomeLoadError';
import { SEED } from '../../design-system';

interface Props {
    data: HomeData;
    isLoading: boolean;
    /** The tour list could not be loaded: show a reload notice instead of the tour sections. */
    loadFailed?: boolean;
}

/**
 * PC home body (Claude Design 「홈·공통」 Home); the header, Connect band and footer come from the
 * layout. The design's video PLAY LIST stays hidden until there are videos.
 */
export function HomeDesktop({ data, isLoading, loadFailed = false }: Props) {
    const { reviews } = useHomeReviews();
    const { categories, magazines } = data;
    const products = data.products.filter(isPublished);

    return (
        <div style={{ fontFamily: SEED.font }}>
            <HeroCarouselDesktop products={products} />

            {/* SEO H1 — visible to crawlers, visually offscreen */}
            <section className="sr-only">
                <h1>モンゴルツアー・モンゴル旅行専門の現地旅行会社</h1>
                <p>
                    Milkyway Japanは日本語ガイド同行で安心のモンゴルツアーをご案内。乗馬旅行、ゴビ砂漠、テレルジ国立公園など多彩なプランをご用意しています。
                </p>
            </section>

            {loadFailed && <HomeLoadError pc />}
            {!isLoading && !loadFailed && (
                <>
                    <SeasonToursDesktop products={products} categories={categories} />
                    <ThemesDesktop products={products} categories={categories} />
                    <BenefitBandDesktop />
                    <PickDesktop products={products} categories={categories} />
                    <ReviewsDesktop reviews={reviews} products={products} />
                </>
            )}

            <MagazineDesktop magazines={magazines} />
        </div>
    );
}
