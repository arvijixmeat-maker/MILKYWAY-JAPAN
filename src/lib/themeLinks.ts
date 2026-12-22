/**
 * テーマページ(/theme/<slug>)の名前と住所 — 푸터(PC · 휴대폰)와 테마 페이지가 같이 쓰는 목록 하나.
 * 새 테마 페이지는 여기에 먼저 적는다: 적으면 푸터에 바로 나오고, tourThemes.ts 의 slug 는 이 목록에 있는 것만 쓸 수 있다.
 * (푸터는 모든 화면에 있으므로 본문이 든 tourThemes.ts 를 불러오지 않게 따로 둔다.)
 */
export const THEME_LINKS = [
    { slug: 'milky-way', label: '星空・天の川' },
    { slug: 'terelj', label: 'テレルジ' },
    { slug: 'khuvsgul', label: 'フブスグル湖' },
    // 푸터에 「ゴビ砂漠ツアー」(/category/gobi-desert)가 따로 있어 이름을 나눔
    { slug: 'gobi', label: 'ゴビ砂漠', footerLabel: 'ゴビ砂漠の見どころ' },
    { slug: 'naadam', label: 'ナーダム祭' },
    { slug: 'winter', label: '冬のモンゴル' },
] as const satisfies ReadonlyArray<{ slug: string; label: string; footerLabel?: string }>;

export type ThemeSlug = (typeof THEME_LINKS)[number]['slug'];

export const themePath = (slug: string) => `/theme/${slug}`;
export const themeLabel = (slug: ThemeSlug): string => THEME_LINKS.find((t) => t.slug === slug)?.label ?? slug;

/** 푸터 「テーマで探す」 */
export const FOOTER_THEMES = THEME_LINKS.map((t) => ({ label: 'footerLabel' in t ? t.footerLabel : t.label, path: themePath(t.slug) }));
