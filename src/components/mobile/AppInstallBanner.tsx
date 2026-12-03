import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { externalBrowserUrl, getInstallPrompt, inAppBrowser, isStandalone, runInstallPrompt, subscribeInstall, wasInstalled } from '../../lib/appInstall';
import { SEED } from '../../design-system';

/**
 * 「ホーム画面に追加」 strip at the very top of mobile screens (2026-12-03, same as the Korean site).
 * Close · app icon · copy · 「追加する」. It only appears where one tap really installs:
 * - the browser gave an install signal (Android Chrome / Edge / Samsung Internet …): the browser's install dialog.
 * - LINE and Android in-app browsers cannot install: the button reopens the page in the phone's browser,
 *   where the strip appears again.
 * - iPhone / iPad browsers: Apple blocks install dialogs on the web, so the button shows a one-line
 *   「共有 → ホーム画面に追加」 hint above Safari's toolbar for a few seconds.
 * - Anywhere else that cannot install (other iPhone in-app browsers …): no strip.
 * Closing hides it for 14 days on that device; opened as the app, it never shows.
 */

const HIDE_KEY = 'mw_app_banner_until';
const HIDE_DAYS = 14;
const ICON = '/img/brand/site-app-192.png';

const hiddenNow = () => {
    try {
        return Number(localStorage.getItem(HIDE_KEY) || 0) > Date.now();
    } catch {
        return false;
    }
};
const hideForAWhile = () => {
    try {
        localStorage.setItem(HIDE_KEY, String(Date.now() + HIDE_DAYS * 86_400_000));
    } catch {
        /* storage blocked: hide on this screen only */
    }
};

/** Safari (and Chrome / Edge / Firefox since iOS 16.4) on iPhone / iPad — installable via Share → Add to Home Screen. */
const isIosBrowser = () => {
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent || '';
    const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    return ios && !inAppBrowser(ua);
};

/** Address that reopens this page outside an in-app browser (null when there is none). */
const outsideUrl = () => {
    if (typeof window === 'undefined') return null;
    const kind = inAppBrowser(navigator.userAgent || '');
    return kind ? externalBrowserUrl(window.location.href, kind) : null;
};

export function AppInstallBanner() {
    const [hidden, setHidden] = useState(() => typeof window === 'undefined' || isStandalone() || hiddenNow() || wasInstalled());
    const [canPrompt, setCanPrompt] = useState(() => !!getInstallPrompt());
    const [iosHint, setIosHint] = useState(false);

    useEffect(() => subscribeInstall(() => {
        setCanPrompt(!!getInstallPrompt());
        if (wasInstalled()) setHidden(true);
    }), []);

    const outside = canPrompt ? null : outsideUrl();
    const ios = !canPrompt && !outside && isIosBrowser();
    if (hidden || (!canPrompt && !outside && !ios)) return null;

    const close = () => {
        hideForAWhile();
        setHidden(true);
    };

    const install = async () => {
        if (canPrompt) {
            if (await runInstallPrompt()) setHidden(true);
            return;
        }
        if (outside) window.location.href = outside;
        else if (ios) setIosHint(true);
    };

    return (
        <>
            {iosHint && <IosAddHint onClose={() => setIosHint(false)} />}
            <div role="region" aria-label="アプリのご案内" style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 60, padding: '8px 14px 8px 6px', background: SEED.color.gray900, color: SEED.color.gray00 }}>
                <button type="button" onClick={close} aria-label="アプリのご案内を閉じる"
                    style={{ flex: 'none', width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', border: 'none', background: 'transparent', color: SEED.color.gray500, padding: 0, cursor: 'pointer' }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
                <img src={ICON} alt="" width={40} height={40} style={{ flex: 'none', width: 40, height: 40, borderRadius: 10, background: SEED.color.gray00, objectFit: 'cover' }} />
                <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ fontSize: 12, color: SEED.color.gray500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>ホーム画面に追加すると</span>
                    <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: '-0.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>ワンタップで開けます</span>
                </span>
                <button type="button" onClick={() => { void install(); }}
                    style={{ flex: 'none', height: 36, padding: '0 16px', borderRadius: 9999, border: 'none', background: SEED.color.gray00, color: SEED.color.gray900, fontFamily: 'inherit', fontSize: 14, fontWeight: 700, letterSpacing: '-0.02em', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                    追加する
                </button>
            </div>
        </>
    );
}

const MARK = { display: 'inline-block', verticalAlign: '-4px', flex: 'none' } as const;

/**
 * iPhone: one line above Safari's toolbar — 「共有 → ホーム画面に追加」 and an arrow pointing down.
 * Any tap closes it; it also closes by itself after 8 seconds.
 */
function IosAddHint({ onClose }: { onClose: () => void }) {
    useEffect(() => {
        const t = window.setTimeout(onClose, 8000);
        return () => window.clearTimeout(t);
    }, [onClose]);
    return createPortal(
        <div data-mw-overlay="" onClick={onClose} role="status"
            style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.35)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', padding: '0 16px calc(18px + env(safe-area-inset-bottom))' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '14px 18px', borderRadius: 16, background: SEED.color.gray00, color: SEED.color.gray900, fontSize: 15, fontWeight: 700, letterSpacing: '-0.02em', whiteSpace: 'nowrap', boxShadow: '0 8px 24px rgba(0,0,0,0.18)' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={SEED.color.mint700} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={MARK}>
                        <path d="M12 3v12M8 7l4-4 4 4" /><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />
                    </svg>
                    共有
                </span>
                <span aria-hidden="true" style={{ color: SEED.color.gray500 }}>→</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={SEED.color.mint700} strokeWidth="2" strokeLinecap="round" aria-hidden="true" style={MARK}>
                        <rect x="4" y="4" width="16" height="16" rx="3.5" /><path d="M12 8.5v7M8.5 12h7" />
                    </svg>
                    ホーム画面に追加
                </span>
            </div>
            <svg className="mw-ios-hint-arrow" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={SEED.color.gray00} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ display: 'block', marginTop: 10 }}>
                <path d="M12 4v15M6 13l6 6 6-6" />
            </svg>
            <style>{'@keyframes mwIosHint{0%,100%{transform:translateY(0)}50%{transform:translateY(6px)}}.mw-ios-hint-arrow{animation:mwIosHint 1s ease-in-out infinite}@media (prefers-reduced-motion: reduce){.mw-ios-hint-arrow{animation:none}}'}</style>
        </div>,
        document.body,
    );
}
