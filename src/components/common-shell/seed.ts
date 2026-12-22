import { SEED } from '../../design-system';
import { CATEGORY_THEMES } from '../../lib/categoryThemes';

export const LINE_URL = 'https://line.me/ti/p/2mQyucsGcT';
export const PHONE_HQ = '+976 9594 5838';

/** Main navigation shared by the PC nav row, the mobile nav row and the drawer. */
export const MAIN_NAV: { label: string; path: string; match: (p: string) => boolean }[] = [
    { label: 'ツアー一覧', path: '/products', match: (p) => p === '/products' || p.startsWith('/products/') || p.startsWith('/tours/') || p.startsWith('/category/') },
    { label: '旅仲間募集', path: '/travel-mates', match: (p) => p.startsWith('/travel-mates') },
    { label: '口コミ', path: '/reviews', match: (p) => p.startsWith('/reviews') },
    { label: '旅行ガイド', path: '/travel-guide', match: (p) => p.startsWith('/travel-guide') },
    { label: 'お見積もり', path: '/custom-estimate', match: (p) => p.startsWith('/custom-estimate') || p.startsWith('/estimate') },
];

/** 目的地別ツアー (강토, 2026-12-22) — 「ツアー一覧」 바로 뒤. PC 는 펼침 메뉴, 휴대폰은 시트 · 전체 메뉴 목록이 같이 쓴다. */
export const DESTINATION_NAV = {
    label: '目的地別ツアー',
    items: [
        { label: 'ゴビ砂漠', path: '/theme/gobi' },
        { label: '中央モンゴル', path: '/theme/central-mongolia' },
        { label: '乗馬旅行', path: '/theme/horse-riding' },
        { label: 'フブスグル湖', path: '/theme/khuvsgul' },
    ],
    all: { label: 'すべてのツアーを見る', path: '/products' },
    match: (p: string) => Object.values(CATEGORY_THEMES).some((t) => p === `/theme/${t}`),
};

export const PROMO_NAV = { label: '特集', path: '/promotions', match: (p: string) => p.startsWith('/promotions') };

/** Keywords for the search panel and the rolling ticker next to it. */
export const REC_KEYWORDS = ['温泉', 'ゴビ砂漠', '乗馬旅行', '星空ツアー', 'フブスグル', 'テレルジ', '中央モンゴル', '冬の天の川ツアー'];
export const TICKER_WORDS = ['温泉', 'ゴビ砂漠', '乗馬', '星空', 'フブスグル'];

/** Stroke icon path data (24px grid) copied from the design. */
export const SI = {
    search: 'M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0zM20 20l-3.5-3.5',
    bell: 'M6 9a6 6 0 0 1 12 0c0 6 2.5 8 2.5 8h-17S6 15 6 9zM10 20.5a2.2 2.2 0 0 0 4 0',
    heart: 'M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.4 12 20 12 20z',
    user: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM4 21a8 8 0 0 1 16 0',
    calendarCheck: 'M5 4.5h14a2 2 0 0 1 2 2V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2zM3 9.5h18M8 2.5v4M16 2.5v4M9 15l2 2 4-4',
    home: 'M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
    menu: 'M4 6h16M4 12h16M4 18h16',
    close: 'M6 6l12 12M18 6L6 18',
    chevronLeft: 'M15 6l-6 6 6 6',
    phone: 'M5 4h3.5l1.5 4-2 1.5a11 11 0 0 0 6.5 6.5l1.5-2 4 1.5V19a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
    chat: 'M4 5h16v11H9l-5 4z',
    mapPin: 'M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM14.5 9.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
    external: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
    bed: 'M3 18V7M3 13h18v5M21 13a3 3 0 0 0-3-3h-7v3M8.5 10a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z',
    award: 'M17 9A5 5 0 1 1 7 9a5 5 0 0 1 10 0zM8.5 12.5L7 21l5-3 5 3-1.5-8.5',
    check: 'M5 12.5l4.5 4.5L19 7.5',
    checkCircle: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM8 12.5l2.5 2.5L16 9.5',
    alertCircle: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM12 7.5v5M12 16.2v.3',
    alertTriangle: 'M12 4l9 16H3zM12 10v4M12 17v.3',
    info: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM12 11v5.5M12 7.8v.3',
    star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z',
    copy: 'M10 8h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM15 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h4',
    navigate: 'M20.5 3.5L3.5 11l7 2.5 2.5 7z',
    chevronRight: 'M9 6l6 6-6 6',
    chevronDown: 'M6 9l6 6 6-6',
    chevronUp: 'M6 15l6-6 6 6',
    arrowRight: 'M5 12h14M13 6l6 6-6 6',
    gift: 'M4.5 8h15a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM5 12v8.5h14V12M12 8v12.5M12 8C10 4 6.5 4.5 7.5 7c.4 1 2.5 1 4.5 1zM12 8c2-4 5.5-3.5 4.5-1-.4 1-2.5 1-4.5 1z',
    headset:
        'M4 14v-2a8 8 0 0 1 16 0v2M4.5 14h1A1.5 1.5 0 0 1 7 15.5v3A1.5 1.5 0 0 1 5.5 20h-1A1.5 1.5 0 0 1 3 18.5v-3A1.5 1.5 0 0 1 4.5 14zM18.5 14h1a1.5 1.5 0 0 1 1.5 1.5v3a1.5 1.5 0 0 1-1.5 1.5h-1a1.5 1.5 0 0 1-1.5-1.5v-3a1.5 1.5 0 0 1 1.5-1.5zM19 20a3 3 0 0 1-3 2h-3',
    line: 'M12 4c-4.7 0-8.5 3-8.5 6.7 0 2.4 1.6 4.5 4 5.7L6.8 20l4-2.6c.4 0 .8.1 1.2.1 4.7 0 8.5-3 8.5-6.8S16.7 4 12 4z',
    instagram: 'M8.5 3.5h7a5 5 0 0 1 5 5v7a5 5 0 0 1-5 5h-7a5 5 0 0 1-5-5v-7a5 5 0 0 1 5-5zM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM17 7h.01',
    share: 'M20.5 5.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM8.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM20.5 18.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM8.2 10.8l7.6-4.1M8.2 13.2l7.6 4.1',
    pen: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
    youtube: 'M6.5 5h11a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4h-11a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4zM10 9v6l5-3z',
    flag: 'M5 21V4M5 4h11l-2 4 2 4H5',
    tours: 'M5.5 7h13a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM8.5 7V5a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v2M3.5 12.5h17',
    quote: 'M14 2.5H7a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7.5zM14 2.5v5h5M12 11v6M9 14h6',
    mates: 'M12.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.5a6.5 6.5 0 0 1 3 5.5',
    compass: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM15.5 8.5l-2 5-5 2 2-5z',
    review: 'M5 4.5h15a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H9l-5 4v-16a1 1 0 0 1 1-1zM12 8l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4z',
    history: 'M3.5 12a8.5 8.5 0 1 0 2.5-6M3 4v4h4M12 7.5V12l3 2',
    faq: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM9.5 9.5a2.5 2.5 0 0 1 4.9.7c0 1.7-2.4 2.1-2.4 3.6M12 17h.01',
    mail: 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3.5 6.5l8.5 6 8.5-6',
} as const;

/** 푸터 「テーマで探す」 — PC(DesktopFooter) · 휴대폰(MobileShell) 공용. 이름과 순서는 오너가 정함(2026-12-22). 모두 테마 페이지(lib/tourThemes.ts)로. */
export const FOOTER_THEMES: { label: string; path: string }[] = [
    { label: '中央モンゴル', path: '/theme/central-mongolia' },
    { label: '乗馬旅行', path: '/theme/horse-riding' },
    { label: 'フブスグル湖', path: '/theme/khuvsgul' },
    { label: 'ゴビ砂漠', path: '/theme/gobi' },
];

/** Keyframes and hover rules the inline styles cannot express. Rendered once by each shell. */
export const SHELL_CSS = `
.sh-gnb{border-bottom:3px solid transparent}
.sh-gnb[aria-current="page"]{border-bottom-color:${SEED.color.mint500}}
@media (hover: hover){.sh-gnb:hover{border-bottom-color:${SEED.color.mint500}}.sh-link:hover{color:${SEED.color.gray900}!important}}
.sh-nav-row{column-gap:24px}.sh-nav-main{column-gap:28px}.sh-nav-sub{column-gap:24px}
.sh-dd-link{display:flex;align-items:center;min-height:44px;padding:0 24px;color:${SEED.color.gray900};font-size:15px;text-decoration:none;white-space:nowrap;box-sizing:border-box}
.sh-dd-link[aria-current="page"]{font-weight:700;color:${SEED.color.mint700}}
.sh-dd-link:focus-visible{outline:2px solid ${SEED.color.gray900};outline-offset:-2px}
@media (hover: hover){.sh-dd-link:hover{background:${SEED.color.gray50}}}
@media (max-width: 1139px){.sh-nav-row,.sh-nav-main,.sh-nav-sub{column-gap:16px}.sh-nav-row .sh-gnb,.sh-nav-row .sh-nav-menu{font-size:15px!important}}
@keyframes sh-kw-roll{0%,14%{transform:translateY(0)}17%,31%{transform:translateY(-24px)}34%,48%{transform:translateY(-48px)}51%,65%{transform:translateY(-72px)}68%,82%{transform:translateY(-96px)}85%,100%{transform:translateY(-120px)}}
.sh-kw-track{animation:sh-kw-roll 15s ease-in-out infinite}
@keyframes sh-partner-move{from{transform:translateX(0)}to{transform:translateX(-50%)}}
.sh-partner-track{animation:sh-partner-move 40s linear infinite}
.sh-partner-wrap:hover .sh-partner-track{animation-play-state:paused}
.sh-hscroll{scrollbar-width:none;-ms-overflow-style:none}
.sh-hscroll::-webkit-scrollbar{display:none}
@media (prefers-reduced-motion: reduce){.sh-kw-track,.sh-partner-track{animation:none}}
`;
