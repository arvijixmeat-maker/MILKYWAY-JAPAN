import APP_ROUTES from './appRoutes.json';

/**
 * Which paths the React app has a screen for, so the page function can answer every other
 * path with a real 404 instead of a 200 copy of the home page (Google listed those as
 * duplicates without a canonical, 2026-12-04).
 *
 * appRoutes.json is the <Route path="…"> list of src/App.tsx — `npm run build` fails when the
 * two differ (scripts/check-app-routes.mjs), so a new screen can't go live answering 404.
 */
const PATTERNS: string[][] = (APP_ROUTES as string[]).map((p) => p.split('/').filter(Boolean));

export function isAppRoute(path: string): boolean {
    const segs = path.split('/').filter(Boolean);
    return PATTERNS.some((pat) => pat.length === segs.length && pat.every((s, i) => s.startsWith(':') || s === segs[i]));
}

/**
 * Pages of the old site (before the React rebuild) that Google still crawls, moved to the
 * page that now covers the same thing. Keys are decoded paths; a key also covers everything
 * below it (`/ゴビ砂漠/view/5324901`). Targets must exist — check the sitemap before adding.
 */
const OLD_SITE_REDIRECTS: Array<[string, string]> = [
    ['/中央モンゴル', '/category/central-mongolia'],
    ['/ゴビ砂漠', '/category/gobi-desert'],
    ['/旅行のレビュー', '/reviews'],
    ['/home', '/'],
];

export function oldSiteRedirect(path: string): string | null {
    let decoded = path;
    try { decoded = decodeURIComponent(path); } catch { /* keep the raw path */ }
    for (const [from, to] of OLD_SITE_REDIRECTS) {
        if (decoded === from || decoded.startsWith(`${from}/`)) return to;
    }
    return null;
}
