/* Colors, icons, paths and CSS of the travel guide screens. */
import { SEED } from '../../design-system';
import { magazinePath } from '../../lib/magazineSeo';

/** Guide accents on the Seed mint scale (star · moon are the Milky Way calendar illustration). */
export const G = {
    green: SEED.color.mint600,
    deep: SEED.color.mint800,
    mint: SEED.color.mint100,
    pale: SEED.color.mint50,
    soft: SEED.color.mint50,
    star: '#5FD4B3',
    moon: '#F2C94C',
} as const;

/** Stroke icons drawn in the boards. */
export const GI = {
    search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5L20 20',
    chevron: 'M9 5l7 7-7 7',
    back: 'M15 5l-7 7 7 7',
    arrow: 'M5 12h14M13 6l6 6-6 6',
    check: 'M5 12.5l4.5 4.5L19 7.5',
    grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
    list: 'M4 6h16M4 12h16M4 18h16',
    link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
    doc: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
    chat: 'M4 5h16v11H9l-5 4zM8 10h8M8 13h5',
    sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z',
    user: 'M15.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM5 20c1.2-3.5 4-5 7-5s5.8 1.5 7 5',
    play: 'M21 8.5c0-1.7-1.3-3-3-3H6c-1.7 0-3 1.3-3 3v7c0 1.7 1.3 3 3 3h12c1.7 0 3-1.3 3-3zM10 9.5v5l4.5-2.5z',
    external: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
    x: 'M4 4l16 16M20 4L4 20',
} as const;

/** 글 주소 — 영문 주소(slug)가 있으면 그것, 없으면 ID. ID 문자열만 넘겨도 된다. */
export const guidePath = (g: string | { id: string; slug?: string | null }) =>
    typeof g === 'string' ? `/travel-guide/${g}` : magazinePath(g);
export const GUIDE_ROUTES = {
    home: '/travel-guide',
    list: '/travel-guide/list',
    magazine: '/travel-guide/magazine',
} as const;

/** Horizontal scrollers without bars + the article body typography (board: GuideDetail). */
export const GUIDE_CSS = `
.gd-hscroll{scrollbar-width:none}.gd-hscroll::-webkit-scrollbar{display:none}
.gd-body{color:${SEED.color.gray800};word-break:normal;overflow-wrap:anywhere}
.gd-body>*:first-child{margin-top:0}
.gd-body p{margin:0 0 22px;font-size:17px;line-height:1.9}
.gd-body h2{margin:56px 0 20px;font-size:26px;line-height:1.4;font-weight:700;letter-spacing:-.3px;color:${SEED.color.gray900}}
.gd-body h3{margin:40px 0 16px;font-size:21px;line-height:1.45;font-weight:700;color:${SEED.color.gray900}}
.gd-body h2[data-n]::before{content:attr(data-n);margin-right:12px;font-size:15px;font-weight:700;color:${SEED.color.mint600};font-variant-numeric:tabular-nums}
.gd-body figure{margin:32px 0}
.gd-body img{display:block;max-width:100%;height:auto;border-radius:8px}
.gd-body figcaption,.gd-body .mw-caption{margin-top:10px;font-size:13px;line-height:1.6;color:${SEED.color.gray600}}
.gd-body blockquote{margin:40px 0;padding:0;text-align:center;font-size:21px;line-height:1.6;font-weight:700;color:${SEED.color.gray900}}
.gd-body blockquote p{margin:0;font-size:inherit;line-height:inherit}
.gd-body blockquote::before{content:"\\201C";display:block;font-size:40px;line-height:1;color:${SEED.color.mint500}}
.gd-body hr{margin:48px 0;border:none;border-top:1px solid ${SEED.color.gray200}}
.gd-body ul,.gd-body ol{margin:0 0 24px;padding-left:1.4em;font-size:17px;line-height:1.9}
.gd-body a{color:${SEED.color.mint700};text-decoration:underline;text-underline-offset:3px}
.gd-body table{width:100%;border-collapse:collapse;margin:0 0 24px;font-size:15px}
.gd-body th,.gd-body td{border:1px solid ${SEED.color.gray200};padding:10px 12px;text-align:left}
.gd-body th{background:${SEED.color.gray50};font-weight:700;color:${SEED.color.gray900}}
.gd-body .mw-review{margin:0 0 28px;padding:20px 22px;border-radius:8px;background:${SEED.color.mint50}}
.gd-body .mw-review p{margin:0 0 12px;font-size:15px;line-height:1.85;color:${SEED.color.gray800}}
.gd-body .mw-review p:last-child{margin-bottom:0}
.gd-body .mw-review .mw-review-label{font-size:12px;font-weight:700;color:${SEED.color.mint700}}
.gd-m .gd-body p,.gd-m .gd-body ul,.gd-m .gd-body ol{font-size:16px;line-height:1.85;margin-bottom:18px}
.gd-m .gd-body h2{margin:44px 0 16px;font-size:21px}
.gd-m .gd-body h3{margin:32px 0 12px;font-size:18px}
.gd-m .gd-body figure{margin:24px 0}
.gd-m .gd-body img{border-radius:8px}
.gd-m .gd-body blockquote{margin:32px 0;font-size:18px}
`;
