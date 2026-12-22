/**
 * テーマ別ページ(/theme/<slug>) — 2026-12-17 SEO.
 * 「星空」「テレルジ」のように目的・地名で探す人の受け皿。ツアーと記事は手で選ぶ(DB は変えない)。
 * 서버(functions/[[path]].ts · sitemap.xml.ts)와 화면(src/pages/ThemePage.tsx)이 같이 쓴다.
 */
import { CATEGORY_SEO } from './categorySeo';
import { CENTRAL_HERO, CENTRAL_POINTS, CENTRAL_TOURS } from './centralTheme';
import { GOBI_HERO, GOBI_POINTS, GOBI_TOURS } from './gobiTheme';
import { HORSE_HERO, HORSE_POINTS, HORSE_TOURS } from './horseTheme';
import { KH_HERO, KH_POINTS, KH_TOURS } from './khuvsgulTheme';

export interface TourTheme {
    slug: string;
    /** 短い呼び名(パンくず・他テーマへのリンク) */
    label: string;
    h1: string;
    /** <title>(「 | Milkyway Japan」は付けない) */
    title: string;
    /** meta description */
    description: string;
    lead: string;
    points: Array<{ h: string; t: string }>;
    productIds: string[];
    /** 関連記事(マガジンの英語スラッグ。スラッグのない記事は ID) */
    articles: string[];
    /** ツアーがないテーマの案内 */
    noTourNote?: string;
}

export const TOUR_THEMES: TourTheme[] = [
    {
        slug: 'milky-way',
        label: '星空・天の川',
        h1: 'モンゴルで星空・天の川を見るツアー',
        title: 'モンゴル星空・天の川ツアー｜ゲルの外に広がる満天の星',
        description: 'モンゴルの草原や砂漠で、天の川がくっきり見える星空ツアー。6〜9月の新月前後が見頃です。日本語ガイド同行、全食事・ゲル宿泊込み。見頃カレンダーと撮影のコツもご紹介します。',
        lead: '街の明かりが届かない草原や砂漠では、夜になるとゲルのすぐ外に天の川が広がります。空気が乾いて澄んでいるモンゴルは、星を見るための旅にぴったりの場所です。',
        points: [
            { h: '見頃は6〜9月の新月前後', t: '月明かりの少ない夜を選ぶと、天の川がいちばんはっきり見えます。日程選びはカレンダー記事をご覧ください。' },
            { h: 'ゲルに泊まるから、夜はそのまま星空へ', t: 'どのツアーも草原や砂漠のゲルキャンプに泊まります。夕食のあとは、外に出るだけで満天の星です。' },
            { h: '砂漠の星空ならゴビへ', t: '人里から遠く離れたゴビ砂漠は、地平線まで星が続きます。日数に余裕がある方におすすめです。' },
        ],
        productIds: [
            'prod-1771904050522', 'prod-1773292439567', 'prod-1772687629599', 'prod-1774837755080',
            'prod-1775701491017', 'prod-1780986540559', 'prod-1779090515350',
        ],
        articles: ['how-to-see-milky-way-mongolia', 'milky-way-calendar-2026-summer', 'mongolia-photography-drone-guide'],
    },
    {
        slug: 'terelj',
        label: 'テレルジ',
        h1: 'テレルジ国立公園に行くモンゴルツアー',
        title: 'テレルジ国立公園ツアー｜亀岩・乗馬・ゲル泊',
        description: 'ウランバートルから近いテレルジ国立公園を訪れるモンゴルツアー。亀岩、アリヤバル寺院、草原での乗馬、ゲル泊を日本語ガイドと楽しめます。日程の違うツアーから選べます。',
        lead: 'テレルジ国立公園は、ウランバートルから車で行ける、いちばん身近な大自然です。奇岩の連なる山あいに草原が広がり、短い日程でもモンゴルらしい景色に出会えます。',
        points: [
            { h: '亀岩とアリヤバル寺院', t: '亀の形をした巨大な岩と、山の斜面に建つ寺院はテレルジを代表する見どころです。' },
            { h: '初めてでも乗れる草原の乗馬', t: '日本語ガイドが同行するので、乗馬が初めての方も安心です。' },
            { h: '短い休みでも行きやすい', t: '3泊4日から選べます。ゴビ砂漠を巡るツアーの最後に立ち寄るプランもあります。' },
        ],
        productIds: [
            'prod-1771904050522', 'prod-1773292439567', 'prod-1772687629599', 'prod-1774837755080',
            'prod-1775007433482', 'prod-1783405016600', 'prod-1775701491017', 'prod-1779090515350',
        ],
        articles: ['terelj-national-park-guide', 'terelj-mini-gobi-5-days', 'mongolia-trekking-hiking-guide'],
    },
    {
        slug: 'khuvsgul',
        label: 'フブスグル湖',
        h1: KH_HERO.title,
        title: 'フブスグル湖ツアー・旅行｜湖畔のゲル・トナカイ・温泉',
        description: 'モンゴル北部のフブスグル湖への旅。湖畔のゲル泊、トナカイと暮らす遊牧民、ボートとカヤック、天の川まで。日本語ガイドと専用車で巡るツアーを日程別に選べます。',
        lead: KH_HERO.sub,
        points: KH_POINTS.items.map((p) => ({ h: p.h.replace('\n', ''), t: p.t.join('') })),
        productIds: KH_TOURS.items.map((t) => t.id),
        articles: ['khuvsgul-trip-1-mini-gobi-orkhon', 'khuvsgul-trip-2-tsenkher-hot-spring', 'khuvsgul-trip-3-lake-ger-reindeer'],
        noTourNote: 'フブスグル湖への旅は、ご希望の日程・人数に合わせて旅程をお作りします。まずは無料お見積もりからご相談ください。',
    },
    {
        // カテゴリーページ(/category/gobi-desert)の代わりも務める — 「ゴビ砂漠ツアー」で探す人もここへ来る(categoryThemes.ts)
        slug: 'gobi',
        label: 'ゴビ砂漠',
        h1: GOBI_HERO.title,
        title: 'ゴビ砂漠ツアー｜ホンゴル砂丘・バヤンザグ・星空の見どころ',
        description: '日本語ガイドと専用車で巡るゴビ砂漠ツアーと見どころのご案内。ホンゴル砂丘、赤い断崖バヤンザグ、氷の残る渓谷ヨーリン・アム、ツァガーン・スヴァルガを地図と写真でご紹介。ラクダ、砂すべり、天の川の夜も。',
        lead: GOBI_HERO.sub,
        points: GOBI_POINTS.items.map((p) => ({ h: p.h.replace('\n', ''), t: p.t.join('') })),
        productIds: GOBI_TOURS.items.map((t) => t.id),
        articles: ['gobi-desert-tour-guide', 'gobi-desert-tour-day1-2-tsagaan-suvarga'],
    },
    {
        // カテゴリーページ(/category/central-mongolia)の代わりも務める(categoryThemes.ts)
        slug: 'central-mongolia',
        label: '中央モンゴル',
        h1: CENTRAL_HERO.title,
        title: '中央モンゴルツアー｜ツェンヘル温泉・ハラホリン・テレルジ',
        description: '日本語ガイドと専用車で巡る中央モンゴルツアーと見どころのご案内。森の露天風呂ツェンヘル温泉、古都ハラホリンのエルデニ・ゾー寺院、ミニゴビのエルセンタサルハイ、オルホン滝、オギー湖、テレルジ国立公園を地図と写真でご紹介します。',
        lead: CENTRAL_HERO.sub,
        points: CENTRAL_POINTS.items.map((p) => ({ h: p.h.replace('\n', ''), t: p.t.join('') })),
        productIds: CENTRAL_TOURS.items.map((t) => t.id),
        articles: ['karakoram-central-mongolia-guide', 'mongolia-hot-springs-tsenkher-guide', 'terelj-national-park-guide'],
    },
    {
        // カテゴリーページ(/category/horse-riding-tour)の代わりも務める。検索で狙う「モンゴル乗馬旅行」の文言はそのまま引き継ぐ
        slug: 'horse-riding',
        label: '乗馬',
        h1: HORSE_HERO.title,
        title: CATEGORY_SEO['horse-riding-tour'].title,
        description: CATEGORY_SEO['horse-riding-tour'].description,
        lead: HORSE_HERO.sub,
        points: HORSE_POINTS.items.map((p) => ({ h: p.h.replace('\n', ''), t: p.t.join('') })),
        productIds: [HORSE_TOURS.feature, ...HORSE_TOURS.items].map((t) => t.id),
        articles: ['mongolia-horse-riding-guide', 'terelj-national-park-guide', 'terelj-mini-gobi-5-days'],
    },
    {
        slug: 'naadam',
        label: 'ナーダム祭',
        h1: 'ナーダム祭に合わせたモンゴル旅行',
        title: 'ナーダム祭ツアー｜競馬・相撲・弓射を見るモンゴル旅行',
        description: '毎年7月11日〜13日に開かれるモンゴル最大の祭り、ナーダム。競馬・相撲・弓射の見どころと、祭りに合わせた旅の組み方をご紹介します。ナーダム期間のツアーは通常2か月前に締め切ります。',
        lead: 'ナーダムは、毎年7月11日〜13日に開かれるモンゴル最大のお祭りです。競馬・相撲・弓射の「男の三種競技」が行われ、ユネスコ無形文化遺産にも登録されています。',
        points: [
            { h: '三つの競技を一度に', t: '子どもたちが乗る草原の競馬、伝統衣装で戦う相撲、正確さを競う弓射。どれも見応えがあります。' },
            { h: '予約はお早めに', t: 'ナーダム期間のツアーは通常2か月前に締め切ります。7月の旅行をお考えの方は、早めにご相談ください。' },
            { h: '草原の旅と組み合わせて', t: '祭りの前後に草原のゲル泊や乗馬を入れると、夏のモンゴルをまるごと楽しめます。' },
        ],
        productIds: [],
        articles: ['naadam-festival-mongolia-guide', 'mongolia-best-season'],
        noTourNote: 'ナーダムに合わせた旅は、ご希望の日程・人数に合わせて旅程をお作りします。まずは無料お見積もりからご相談ください。',
    },
    {
        slug: 'winter',
        label: '冬のモンゴル',
        h1: '冬のモンゴル旅行',
        title: '冬のモンゴル旅行｜氷の祭り・雪原・旧正月',
        description: '10〜4月の冬のモンゴル旅行。雪に覆われた草原、凍った湖の氷の祭り、旧正月ツァガーン・サル。−20℃を下回る日もある冬の服装と過ごし方もご紹介します。',
        lead: '雪に覆われた草原、凍った川、澄みきった青空。冬のモンゴルでは、夏とはまったく違う景色と静けさに出会えます。旅行者が少ないのも冬ならではです。',
        points: [
            { h: '冬のツアーは10〜4月', t: '最低気温が−20℃を下回る日もあります。厚手のダウンや防寒ブーツなど、しっかりした防寒が必要です。' },
            { h: '冬だけの行事', t: '1〜2月ごろには旧正月ツァガーン・サル、3月上旬には北部のフブスグル湖で氷の祭りが開かれます(日程は年によって変わります)。' },
            { h: 'ご希望に合わせて', t: '日数や行き先は、寒さに慣れていない方にも無理のないようにご提案します。' },
        ],
        productIds: [],
        articles: ['mongolia-winter-travel-guide', 'mongolia-best-season'],
        noTourNote: '冬の旅は、ご希望の日程・人数に合わせて旅程をお作りします。まずは無料お見積もりからご相談ください。',
    },
];

export const themePath = (slug: string) => `/theme/${slug}`;
export const findTheme = (slug: string | undefined) => TOUR_THEMES.find((t) => t.slug === slug);
