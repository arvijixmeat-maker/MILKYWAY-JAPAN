import React, { type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { SEO } from '../components/seo/SEO';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { DesktopLayout } from '../components/layout-desktop/DesktopLayout';
import { MobileShell } from '../components/mobile/MobileShell';
import { useGuideData, type GuideItem } from '../components/guide-seed/guideData';
import { GUIDE_ROUTES, guidePath } from '../components/guide-seed/guideTheme';
import { GuideHome } from '../components/guide-seed/GuideHome';
import { GuideListView } from '../components/guide-seed/GuideListView';
import { BlogListView } from '../components/guide-seed/BlogListView';

const SITE = 'https://mongolryokou.com';

/** CollectionPage + BreadcrumbList (+ ItemList when articles are given) for a guide index page. */
function collectionLd(path: string, name: string, description: string, crumbs: Array<{ name: string; path: string }>, items?: GuideItem[]) {
    const ld: object[] = [
        {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: `${name} | Milkyway Japan`,
            description,
            url: `${SITE}${path}`,
            inLanguage: 'ja',
            isPartOf: { '@type': 'WebSite', name: 'Milkyway Japan', url: SITE },
        },
        {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [{ name: 'ホーム', path: '/' }, ...crumbs].map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: `${SITE}${c.path}` })),
        },
    ];
    if (items?.length) {
        ld.push({
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            name,
            itemListElement: items.slice(0, 30).map((m, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}${guidePath(m.id)}`, name: m.title })),
        });
    }
    return ld;
}

/** Desktop frame or mobile shell around a guide screen. */
function GuideFrame({ title, back, children }: { title: string; back?: string; children: (pc: boolean) => ReactNode }) {
    const pc = useIsDesktop();
    const navigate = useNavigate();
    if (pc) return <DesktopLayout>{children(true)}</DesktopLayout>;
    return <MobileShell title={title} onBack={back ? () => navigate(back) : undefined}>{children(false)}</MobileShell>;
}

const GUIDE_DESC = 'モンゴル旅行の計画に役立つ旅行ガイド。旅のヒント、地域別の見どころ、現地スタッフの体験記、天の川カレンダーをまとめました。';

/** /travel-guide — 旅行ガイド トップ. */
export const TravelGuide: React.FC = () => {
    const { all } = useGuideData();
    return (
        <>
            <SEO
                title="モンゴル旅行ガイド"
                description={GUIDE_DESC}
                keywords="モンゴル旅行ガイド, モンゴル旅行 準備, モンゴル 観光, フブスグル, ゴビ砂漠, 天の川"
                canonical={GUIDE_ROUTES.home}
                structuredData={collectionLd(GUIDE_ROUTES.home, 'モンゴル旅行ガイド', GUIDE_DESC, [{ name: '旅行ガイド', path: GUIDE_ROUTES.home }], all)}
            />
            <GuideFrame title="旅行ガイド">{(pc) => <GuideHome pc={pc} />}</GuideFrame>
        </>
    );
};

/** /travel-guide/list — すべてのガイド（検索・絞り込み）. */
export const TravelGuideList: React.FC = () => {
    const { all } = useGuideData();
    const desc = 'モンゴル旅行ガイドと旅行マガジンの記事一覧。キーワード検索やカテゴリで記事を探せます。';
    return (
        <>
            <SEO
                title="旅行ガイド記事一覧"
                description={desc}
                keywords="モンゴル旅行 記事, モンゴル旅行ガイド 一覧"
                canonical={GUIDE_ROUTES.list}
                structuredData={collectionLd(GUIDE_ROUTES.list, '旅行ガイド記事一覧', desc, [{ name: '旅行ガイド', path: GUIDE_ROUTES.home }, { name: '記事一覧', path: GUIDE_ROUTES.list }], all)}
            />
            <GuideFrame title="ガイド一覧" back={GUIDE_ROUTES.home}>{(pc) => <GuideListView pc={pc} />}</GuideFrame>
        </>
    );
};

/** /travel-guide/magazine — 旅行マガジン（現地スタッフの体験記）. */
export const TravelMagazine: React.FC = () => {
    const { blogs } = useGuideData();
    const desc = 'モンゴル現地旅行会社のスタッフが書いた、フブスグル・ゴビ砂漠・ウランバートルの体験記と旅のヒント。';
    return (
        <>
            <SEO
                title="旅行マガジン | モンゴリア銀河系"
                description={desc}
                keywords="モンゴル旅行 体験記, フブスグル 旅行記, ゴビ砂漠 ツアー 体験, ウランバートル 個人旅行"
                canonical={GUIDE_ROUTES.magazine}
                structuredData={collectionLd(GUIDE_ROUTES.magazine, '旅行マガジン', desc, [{ name: '旅行ガイド', path: GUIDE_ROUTES.home }, { name: '旅行マガジン', path: GUIDE_ROUTES.magazine }], blogs)}
            />
            <GuideFrame title="旅行マガジン" back={GUIDE_ROUTES.home}>{(pc) => <BlogListView pc={pc} />}</GuideFrame>
        </>
    );
};

