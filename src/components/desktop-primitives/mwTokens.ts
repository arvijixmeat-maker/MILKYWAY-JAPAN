/**
 * Helpers left from the first desktop redesign. Colours, fonts and layout now come from
 * the design system (`SEED` in src/design-system) — the old MW palette was removed.
 */

/** Latin display face, only for the logo and decorative lettering. */
export const MW_FONT_EN = "'Unbounded', 'Zen Kaku Gothic New', sans-serif";

export const yen = (n: number) => '¥' + Math.round(n).toLocaleString('ja-JP');

/** True for URLs we can actually render (admin placeholders excluded). */
export const isUsableImage = (url?: string): url is string =>
    !!url && url !== '/og-image.jpg' && (url.startsWith('http') || url.startsWith('/'));

/** Height of the sticky PC nav bar (56px + bottom border); offset for sticky page elements. */
export const MW_STICKY_TOP = 57;

/** Drop leading zero-width spaces / emoji flags that some admin-entered titles start with. */
export const cleanTitle = (t: string) => t.replace(/^[\s\u200B-\u200D\uFEFF]*(?:[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F]+\s*)*/u, '').trim();
