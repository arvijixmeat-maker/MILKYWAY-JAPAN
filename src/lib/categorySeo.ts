/**
 * カテゴリーページ(/category/:slug)の検索向け文言。DBのカテゴリー文言は見せ方用なので、
 * 検索で狙う言葉はここでコードとして持つ。画面(CategoryPage)とサーバー(functions/[[path]].ts)が同じ文を使う。
 * 事実はツアー説明・カテゴリー説明・記事にあるものだけ。
 */
export interface CategorySeo {
    /** <title> の前半(" | Milkyway Japan" は自動で付く) */
    title: string;
    description: string;
    /** ページ下の案内ブロックの見出し */
    heading: string;
    lead: string;
    points: Array<{ h: string; t: string }>;
    articlesHeading: string;
    /** 旅行ガイド記事の slug */
    articles: string[];
}

export const CATEGORY_SEO: Record<string, CategorySeo> = {
    'horse-riding-tour': {
        title: 'モンゴル乗馬旅行・乗馬ツアー｜初心者も日本語ガイド同行で安心',
        description: 'モンゴルの大草原を馬で駆ける乗馬旅行・乗馬ツアー。遊牧民のゲルに泊まり、夜は満天の星空。乗馬が初めての方も日本語ガイド同行で安心です。食事・宿泊・送迎込み、ウランバートル発着の4泊5日。',
        heading: 'モンゴル乗馬旅行の楽しみ方',
        lead: '地平線まで続く草原を、馬に乗って進む。モンゴルの乗馬旅行は、遊牧民の暮らしにいちばん近い旅のかたちです。現地の旅行会社として、乗馬が初めての方でも楽しめる日程をご用意しています。',
        points: [
            { h: '初めての乗馬でも日本語ガイドが同行', t: '馬への乗り方から歩かせ方まで、日本語ガイドがそばでお手伝いします。経験がない方も安心してご参加ください。' },
            { h: '遊牧民のゲルに泊まり、夜は星空', t: '日中は草原を馬で進み、夜はゲルに泊まります。街の明かりがない草原では、満天の星空が広がります。' },
            { h: '食事・宿泊・送迎込みの4泊5日', t: 'ウランバートル発着で、食事・宿泊・送迎はすべてツアー代金に含まれます。日程や人数のアレンジもご相談いただけます。' },
        ],
        articlesHeading: '乗馬旅行の前に読みたい旅行ガイド',
        articles: ['mongolia-horse-riding-guide', 'terelj-national-park-guide', 'terelj-mini-gobi-5-days'],
    },
};

export const findCategorySeo = (slug: string | undefined): CategorySeo | undefined => (slug ? CATEGORY_SEO[slug] : undefined);
