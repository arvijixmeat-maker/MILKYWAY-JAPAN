import { useEffect, useMemo, type MouseEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { googleLoginUrl, loginReturnPath } from '../mypage-mobile/googleLogin';
import { useMe } from '../mypage-desktop/useMyPageData';
import gerRiver from '../../assets/quote/ger-river.jpg';
import camelLine from '../../assets/quote/hero-camel-line.jpg';
import erdeneZuu from '../../assets/quote/region-erdene-zuu.jpg';
import gerCamp from '../../assets/quote/why-ger-camp.jpg';
import sunsetCamel from '../../assets/quote/why-sunset-camel.jpg';
import logo from '../../assets/logo_ja_white.png';
import { SEED } from '../../design-system';

/** Photos chosen by the owner; any photo put in assets/login/ is added to the wall as well. */
const EXTRA_PHOTOS = Object.values(import.meta.glob<string>('../../assets/login/*.{jpg,jpeg,png,webp}', { eager: true, import: 'default' }));
const PHOTOS = [camelLine, erdeneZuu, gerRiver, sunsetCamel, gerCamp, ...EXTRA_PHOTOS];

const CSS = `
@keyframes lw-up { from { transform: translateY(0) } to { transform: translateY(-50%) } }
@keyframes lw-down { from { transform: translateY(-50%) } to { transform: translateY(0) } }
@keyframes lw-in { from { opacity: 0; transform: translateY(16px) } to { opacity: 1; transform: none } }
.lw-col { animation: lw-up linear infinite; will-change: transform }
.lw-col[data-dir="down"] { animation-name: lw-down }
.lw-in { opacity: 0; animation: lw-in .7s ease-out forwards }
@media (hover: hover) { .lw-google:hover { background: ${SEED.color.gray100} } }
.lw-google:active { transform: scale(.98) }
.lw-back:hover { background: rgba(255,255,255,0.12) }
@media (prefers-reduced-motion: reduce) { .lw-col { animation: none } .lw-in { opacity: 1; animation: none } }
`;

/** One column of photos that keeps drifting; the list is doubled so the loop has no seam. */
function PhotoColumn({ photos, dir, seconds, offset }: { photos: string[]; dir: 'up' | 'down'; seconds: number; offset: number }) {
    const twice = [...photos, ...photos];
    return (
        <div style={{ flex: 1, minWidth: 0, position: 'relative', overflow: 'hidden', marginTop: offset }}>
            <div className="lw-col" data-dir={dir} style={{ animationDuration: `${seconds}s`, display: 'flex', flexDirection: 'column' }}>
                {twice.map((src, i) => (
                    <div key={i} style={{ aspectRatio: '3 / 4', borderRadius: SEED.radius.medium, overflow: 'hidden', background: '#1B2530', marginBottom: 12, flexShrink: 0 }}>
                        <img src={src} alt="" loading={i < 3 ? 'eager' : 'lazy'} decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                    </div>
                ))}
            </div>
        </div>
    );
}

function GoogleMark() {
    return (
        <svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
        </svg>
    );
}

/**
 * Login (PC and phone): a dark wall of Mongolia photos drifting up and down, with the logo,
 * a short message and the Google button. Google is the only customer login, and a first
 * login also creates the account.
 */
export function LoginWall({ pc }: { pc: boolean }) {
    const navigate = useNavigate();
    const location = useLocation();
    const queryClient = useQueryClient();
    const { data: me } = useMe();
    // Back to the page that asked for a login, otherwise on to the my page.
    const target = loginReturnPath(location.state) ?? '/mypage';

    // Coming back from the OAuth round trip (or the back/forward cache) must not reuse a
    // "logged out" answer cached before the login.
    useEffect(() => {
        const refresh = () => { void queryClient.invalidateQueries({ queryKey: ['authMe'] }, { cancelRefetch: false }); };
        const onShow = (e: PageTransitionEvent) => { if (e.persisted) refresh(); };
        refresh();
        window.addEventListener('pageshow', onShow);
        return () => window.removeEventListener('pageshow', onShow);
    }, [queryClient]);

    const columns = useMemo(() => {
        const count = pc ? 5 : 3;
        const perColumn = Math.max(4, PHOTOS.length);
        // Each column starts at a different photo so neighbours never line up.
        return Array.from({ length: count }, (_, c) => Array.from({ length: perColumn }, (_, i) => PHOTOS[(c * 2 + i) % PHOTOS.length]));
    }, [pc]);

    if (me) return <Navigate to={target} replace />;

    const back = () => {
        if (window.history.length > 1) navigate(-1);
        else navigate('/');
    };
    const open = (path: string) => (e: MouseEvent) => {
        e.preventDefault();
        navigate(path);
        window.scrollTo(0, 0);
    };
    const link = { color: 'rgba(255,255,255,0.78)', textDecoration: 'underline', textUnderlineOffset: 2 } as const;

    return (
        <div data-mw-overlay="" style={{ position: 'fixed', inset: 0, zIndex: 60, background: '#05090D', overflow: 'hidden', fontFamily: SEED.font, color: SEED.color.gray00 }}>
            <style>{CSS}</style>

            <div aria-hidden="true" style={{ position: 'absolute', inset: pc ? '-40px -20px' : '-40px -12px', display: 'flex', gap: 12, opacity: 0.62, pointerEvents: 'none' }}>
                {columns.map((photos, i) => (
                    <PhotoColumn key={i} photos={photos} dir={i % 2 ? 'down' : 'up'} seconds={[64, 76, 58, 70, 82][i]} offset={i % 2 ? -60 : 0} />
                ))}
            </div>
            <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(5,9,13,0.55) 0%, rgba(5,9,13,0.35) 30%, rgba(5,9,13,0.6) 60%, rgba(5,9,13,0.92) 100%)', pointerEvents: 'none' }} />

            <button
                type="button"
                className="lw-back"
                aria-label="戻る"
                onClick={back}
                style={{ position: 'absolute', top: 'max(12px, env(safe-area-inset-top))', left: 12, zIndex: 2, width: 44, height: 44, padding: 0, border: 0, borderRadius: '50%', background: 'transparent', color: SEED.color.gray00, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
            >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
            </button>

            <main style={{ position: 'relative', zIndex: 1, height: '100%', overflowY: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '72px 24px calc(32px + env(safe-area-inset-bottom))', boxSizing: 'border-box', textAlign: 'center' }}>
                <div className="lw-in" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <img src={logo} alt="モンゴリア銀河 — モンゴル現地専門旅行会社" style={{ width: pc ? 176 : 150, height: 'auto', filter: 'drop-shadow(0 4px 16px rgba(0,0,0,0.45))' }} />
                    <h1 style={{ margin: pc ? '28px 0 0' : '22px 0 0', fontSize: pc ? 40 : 30, fontWeight: 700, lineHeight: 1.35, letterSpacing: '0.01em', textShadow: '0 2px 18px rgba(0,0,0,0.5)' }}>
                        夢に見たモンゴル、<br />旅のはじまり
                    </h1>
                    <p style={{ margin: '14px 0 0', fontSize: pc ? 16 : 14, lineHeight: 1.75, color: 'rgba(255,255,255,0.85)', textShadow: '0 1px 10px rgba(0,0,0,0.5)' }}>
                        ログインして、モンゴル旅行のツアーを<br />もっと便利にご覧ください。
                    </p>
                </div>

                <div className="lw-in" style={{ animationDelay: '.2s', width: '100%', maxWidth: 340, marginTop: pc ? 44 : 40, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
                    <button
                        type="button"
                        className="lw-google"
                        onClick={() => { window.location.href = googleLoginUrl(target); }}
                        style={{ width: '100%', height: 56, border: 0, borderRadius: 9999, background: SEED.color.gray00, color: SEED.color.gray900, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, fontFamily: 'inherit', fontSize: 16, fontWeight: 700, cursor: 'pointer', boxShadow: '0 10px 30px rgba(0,0,0,0.35)', transition: 'transform .15s ease, background .15s ease' }}
                    >
                        <GoogleMark />
                        Googleで5秒ではじめる
                    </button>
                    <span style={{ fontSize: 12, lineHeight: 1.7, color: 'rgba(255,255,255,0.72)' }}>初めての方もGoogleアカウントでそのまま会員登録できます。</span>
                </div>

                <p className="lw-in" style={{ animationDelay: '.35s', margin: '28px 0 0', fontSize: 11, lineHeight: 1.8, color: 'rgba(255,255,255,0.6)' }}>
                    ログインすると、<a href="/terms-of-service" onClick={open('/terms-of-service')} style={link}>利用規約</a>および
                    <a href="/privacy-policy" onClick={open('/privacy-policy')} style={link}>プライバシーポリシー</a>に同意したことになります。
                </p>
            </main>
        </div>
    );
}
