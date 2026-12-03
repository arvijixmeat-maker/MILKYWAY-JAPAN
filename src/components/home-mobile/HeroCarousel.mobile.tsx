import { useCallback, useEffect, useRef, useState, type UIEvent } from 'react';
import { isUsableImage } from '../desktop-primitives/mwTokens';
import { SEED } from '../../design-system';
import type { HomeProduct } from '../home-desktop/homeDesktopData';
import { MPhoto } from '../mobile/mobileUi';
import { SI } from '../common-shell/seed';
import { SIcon } from '../common-shell/ShellIcons';
import { linkTo, useGo, useHeroSlides } from './homeMobileData';

/* Claude Design 「홈·공통」 HomeMobile: 334×176 banners, 8px apart, neighbours peeking on both sides. */
const GAP = 8;
const SIDE = 20;
const RATIO = '334 / 176';
// Darker on the left where the copy sits, so it stays legible over busy photos.
const SHADE = 'linear-gradient(90deg, rgba(0,0,0,0.62) 0%, rgba(0,0,0,0.38) 48%, rgba(0,0,0,0.06) 100%)';
const TEXT_SHADOW = '0 1px 6px rgba(0,0,0,0.35)';

/** One line fits under the title, so only the first sentence of a longer sub line is shown. */
const firstSentence = (t: string) => t.match(/^.+?。/)?.[0] ?? t;
const PAUSE_ICON = 'M9 6v12M15 6v12';
const PLAY_ICON = 'M8 5.5v13l10.5-6.5z';

const slideBox = {
    position: 'relative',
    // The row's side padding is the peek, so 100% of its content box is already the 334px-wide slide.
    flex: '0 0 100%',
    aspectRatio: RATIO,
    borderRadius: SEED.radius.medium,
    overflow: 'hidden',
    scrollSnapAlign: 'center',
    color: '#fff',
    background: SEED.color.gray100,
} as const;

/** Swipeable hero banners; advances on its own until the visitor touches it or presses pause. */
export function HeroCarouselMobile({ products }: { products: HomeProduct[] }) {
    const go = useGo();
    const { slides, isLoading } = useHeroSlides(products);
    const n = slides.length;

    const rowRef = useRef<HTMLDivElement>(null);
    const idxRef = useRef(0);
    const pausedUntil = useRef(0);
    const [idx, setIdx] = useState(0);
    const [playing, setPlaying] = useState(true);

    const scrollTo = useCallback((i: number) => {
        const el = rowRef.current;
        const child = el?.children[i] as HTMLElement | undefined;
        if (!el || !child) return;
        el.scrollTo({ left: child.offsetLeft - SIDE, behavior: 'smooth' });
    }, []);

    useEffect(() => {
        if (n < 2 || !playing) return;
        const t = window.setInterval(() => {
            if (Date.now() < pausedUntil.current || document.visibilityState !== 'visible') return;
            scrollTo((idxRef.current + 1) % n);
        }, 4500);
        return () => window.clearInterval(t);
    }, [n, playing, scrollTo]);

    const onScroll = (e: UIEvent<HTMLDivElement>) => {
        const el = e.currentTarget;
        const first = el.children[0] as HTMLElement | undefined;
        const w = first ? first.offsetWidth + GAP : 1;
        const i = Math.max(0, Math.min(n - 1, Math.round(el.scrollLeft / w)));
        if (i !== idxRef.current) {
            idxRef.current = i;
            setIdx(i);
        }
    };

    const active = Math.min(idx, n - 1);
    const all = linkTo(go, '/promotions');

    return (
        <section aria-roledescription="carousel" aria-label="特集" style={{ padding: '14px 0 0' }}>
            <div style={{ position: 'relative' }}>
                <div
                    ref={rowRef}
                    onScroll={onScroll}
                    onTouchStart={() => { pausedUntil.current = Date.now() + 6000; }}
                    data-noscroll=""
                    style={{ display: 'flex', gap: GAP, overflowX: 'auto', scrollSnapType: 'x mandatory', scrollbarWidth: 'none', padding: `0 ${SIDE}px`, scrollPadding: `0 ${SIDE}px` }}
                >
                    {isLoading ? (
                        <div aria-hidden="true" style={slideBox} />
                    ) : (
                        slides.map((s, k) => (
                            <a
                                key={s.key}
                                {...linkTo(go, s.path)}
                                aria-roledescription="slide"
                                aria-label={`${k + 1} / ${n}`}
                                style={{ ...slideBox, textDecoration: 'none', background: SEED.color.mint800 }}
                            >
                                {/* The first slide is the page's largest paint; MPhoto requests it at the shown size. */}
                                {isUsableImage(s.img) && (
                                    <MPhoto
                                        src={s.img}
                                        alt={`${s.title.replace(/\n/g, ' ')}｜モンゴル旅行・モンゴルツアー専門 Milkyway Japan`}
                                        priority={k === 0}
                                        sizes="(max-width: 480px) 90vw, 440px"
                                    />
                                )}
                                <span style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: SHADE }} />
                                {/* Tag, title and sub stack on the left over the shaded side; the controls own the bottom-right corner. */}
                                <div style={{ position: 'absolute', left: 20, right: 20, top: 18, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6, pointerEvents: 'none' }}>
                                    {s.eyebrow && (
                                        <span style={{ maxWidth: '100%', boxSizing: 'border-box', marginBottom: 2, padding: '3px 8px', borderRadius: 9999, background: 'rgba(255,255,255,0.18)', border: '1px solid rgba(255,255,255,0.35)', fontSize: 10.5, fontWeight: 700, letterSpacing: '0.06em', lineHeight: 1.3, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                            {s.eyebrow}
                                        </span>
                                    )}
                                    {/* Admin titles carry their own line breaks; longer ones wrap instead of being cut. */}
                                    <h2 style={{ margin: 0, fontSize: 'clamp(17px,5.2vw,21px)', fontWeight: 700, lineHeight: 1.36, letterSpacing: '-0.01em', lineBreak: 'strict', color: '#fff', textShadow: TEXT_SHADOW, whiteSpace: 'pre-line', overflowWrap: 'anywhere', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                                        {s.title}
                                    </h2>
                                    {(s.sub || s.label) && (
                                        <p style={{ margin: 0, maxWidth: '80%', fontSize: 12.5, fontWeight: 400, lineHeight: 1.5, color: 'rgba(255,255,255,0.9)', textShadow: TEXT_SHADOW, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                            {firstSentence(s.sub || s.label)}
                                        </p>
                                    )}
                                </div>
                            </a>
                        ))
                    )}
                </div>

                {/* Lives outside the slide links (no nested anchors), pinned to the centred slide's corner. */}
                {!isLoading && n > 0 && (
                    <div style={{ position: 'absolute', right: SIDE + 12, bottom: 12, display: 'flex', alignItems: 'center', height: 30, padding: '0 4px 0 2px', borderRadius: 9999, background: 'rgba(0,0,0,0.45)', color: '#fff' }}>
                        {n > 1 && (
                            <button
                                type="button"
                                aria-label={playing ? '自動再生を停止' : '自動再生を開始'}
                                onClick={() => setPlaying((p) => !p)}
                                style={{ width: 28, height: 28, border: 'none', background: 'transparent', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, cursor: 'pointer' }}
                            >
                                {playing ? <SIcon d={PAUSE_ICON} size={12} width={2.2} /> : <SIcon d={PLAY_ICON} size={11} width={1.5} style={{ fill: 'currentColor' }} />}
                            </button>
                        )}
                        <span aria-live="polite" style={{ fontSize: 12, fontWeight: 700, paddingLeft: n > 1 ? 0 : 8 }}>
                            {active + 1}
                            <span style={{ fontWeight: 400, color: 'rgba(255,255,255,0.7)' }}>/{n}</span>
                        </span>
                        <a {...all} style={{ display: 'inline-flex', alignItems: 'center', gap: 3, height: 28, padding: '0 6px 0 8px', color: '#fff', fontSize: 12, fontWeight: 700, textDecoration: 'none' }}>
                            すべて見る
                            <SIcon d={SI.chevronRight} size={12} width={2.4} />
                        </a>
                    </div>
                )}
            </div>
        </section>
    );
}
