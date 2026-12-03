/**
 * "Add to home screen" for the customer site (2026-12-03, same as the Korean site).
 * - Android Chrome / Edge / Samsung Internet, desktop Chrome: the browser's install signal
 *   (beforeinstallprompt) is kept and shown from the banner. It can fire before React renders,
 *   so main.tsx starts listening first.
 * - iPhone / iPad: there is no install signal; the banner shows "共有 → ホーム画面に追加".
 * - In-app browsers (LINE, Instagram, …) cannot install: the banner opens the page in the
 *   phone's own browser where possible.
 */

export interface InstallPromptEvent extends Event {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: string }>;
}

let deferred: InstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());

export const getInstallPrompt = () => deferred;
export const wasInstalled = () => installed;

export function subscribeInstall(fn: () => void): () => void {
    listeners.add(fn);
    return () => { listeners.delete(fn); };
}

/** Already opened as the home-screen app. */
export function isStandalone(): boolean {
    if (typeof window === 'undefined') return false;
    const nav = window.navigator as Navigator & { standalone?: boolean };
    return nav.standalone === true || !!window.matchMedia?.('(display-mode: standalone)').matches;
}

/** Shows the browser's install dialog. True when the visitor installed. */
export async function runInstallPrompt(): Promise<boolean> {
    const ev = deferred;
    if (!ev) return false;
    deferred = null;
    notify();
    try {
        await ev.prompt();
        const choice = await ev.userChoice;
        return choice.outcome === 'accepted';
    } catch {
        return false;
    }
}

export type InAppBrowser = 'line' | 'android-app' | 'ios-app' | null;
const OTHER_IN_APP = /Instagram|FBAN|FBAV|FB_IAB|Twitter|YJApp|KAKAOTALK|NAVER\(inapp|; wv\)/i;

/** Which in-app browser the page is in (null for a normal browser). */
export function inAppBrowser(userAgent: string): InAppBrowser {
    if (/\bLine\//i.test(userAgent)) return 'line';
    if (!OTHER_IN_APP.test(userAgent)) return null;
    if (/Android/i.test(userAgent)) return 'android-app';
    return /iPhone|iPad|iPod/i.test(userAgent) ? 'ios-app' : null;
}

/** Address that opens the same page in the phone's own browser (null when there is no way). */
export function externalBrowserUrl(absoluteUrl: string, kind: InAppBrowser): string | null {
    if (kind === 'line') {
        // LINE opens links carrying openExternalBrowser=1 in the default browser (iOS and Android).
        const url = new URL(absoluteUrl);
        url.searchParams.set('openExternalBrowser', '1');
        return url.href;
    }
    if (kind === 'android-app') {
        const url = new URL(absoluteUrl);
        return `intent://${url.host}${url.pathname}${url.search}#Intent;scheme=${url.protocol.replace(':', '')};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(absoluteUrl)};end`;
    }
    return null;
}

let started = false;

/** Once at start-up: keep the install signal and register the (pass-through) service worker. */
export function initAppInstall(): void {
    if (started || typeof window === 'undefined') return;
    started = true;
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferred = e as InstallPromptEvent;
        notify();
    });
    window.addEventListener('appinstalled', () => {
        installed = true;
        deferred = null;
        notify();
    });
    if ('serviceWorker' in navigator && window.isSecureContext) {
        const register = () => { navigator.serviceWorker.register('/sw.js').catch(() => { /* only the install offer is lost */ }); };
        if (document.readyState === 'complete') register();
        else window.addEventListener('load', register, { once: true });
    }
}
