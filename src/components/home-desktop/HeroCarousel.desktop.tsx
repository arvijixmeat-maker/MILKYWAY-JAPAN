import { useEffect, useRef, useState } from 'react';
import type { HomeData } from '../../hooks/useHomeData';
import { SIcon } from '../common-shell/ShellIcons';
import { isUsableImage } from '../desktop-primitives/mwTokens';
import { HI } from '../home-seed/seedHome';
import { linkTo, useGo, useHeroSlides, type HeroSlide } from '../home-mobile/homeMobileData';
import { MPhoto } from '../mobile/mobileUi';
import { SEED } from '../../design-system';

/* Claude Design 「홈·공통」 Home: an 840×380 banner with its neighbours peeking on both sides. */
const W = 'min(840px, calc(100% - 112px))';
const BOX = { flex: 'none', width: W, aspectRatio: '840 / 380', borderRadius: SEED.radius.medium, overflow: 'hidden', position: 'relative', background: SEED.color.gray100 } as const;
const SIDE_SHADE = 'linear-gradient(90deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.25) 45%, rgba(0,0,0,0) 70%)';
const SHADE = 'linear-gradient(90deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.25) 40%, rgba(0,0,0,0) 65%)';
const SLIDE_MS = 5000;

const alt = (s: HeroSlide) => `${s.title.replace(/\n/g, ' ')}｜モンゴル旅行・モンゴルツアー専門 Milkyway Japan`;

/** A neighbour slide: photo and copy only; clicking it moves the carousel. */
function Side({ s, label, onClick }: { s: HeroSlide; label: string; onClick: () => void }) {
    return (
        <button type="button" aria-label={label} onClick={onClick} style={{ ...BOX, padding: 0, border: 'none', cursor: 'pointer', textAlign: 'left' }}>
            {isUsableImage(s.img) && <MPhoto src={s.img} sizes="840px" />}
            <span style={{ position: 'absolute', inset: 0, background: SIDE_SHADE }} />
            <span style={{ position: 'absolute', left: 44, top: 44, maxWidth: 420, display: 'flex', flexDirection: 'column', gap: 10, color: SEED.color.gray00 }}>
                {s.sub && <span style={{ fontSize: 16, color: 'rgba(255,255,255,0.9)' }}>{s.sub}</span>}
                <span style={{ fontSize: 34, fontWeight: 700, lineHeight: 1.3, whiteSpace: 'pre-line' }}>{s.title}</span>
            </span>
        </button>
    );
}

/** PC hero banners from 「홈 화면 관리 › 메인 배너」; advances every 5s unless hovered. */
export function HeroCarouselDesktop({ products }: { products: HomeData['products'] }) {
    const go = useGo();
    const { slides, isLoading } = useHeroSlides(products, true);
    const n = slides.length;
    const [i, setI] = useState(0);
    const hover = useRef(false);
    const cur = slides[i % n];
    const move = (to: number) => setI(((to % n) + n) % n);

    useEffect(() => {
        if (n < 2) return;
        const t = window.setInterval(() => {
            if (!hover.current && document.visibilityState === 'visible') setI((v) => (v + 1) % n);
        }, SLIDE_MS);
        return () => window.clearInterval(t);
    }, [n]);

    // Same footprint as a single banner while the admin's banners load, so nothing jumps.
    if (isLoading) {
        return (
            <section aria-hidden="true" style={{ padding: '20px 0 76px', overflow: 'hidden' }}>
                <div style={{ display: 'flex', justifyContent: 'center' }}>
                    <div style={BOX} />
                </div>
            </section>
        );
    }

    return (
        <section
            aria-roledescription="carousel"
            aria-label="特集"
            onMouseEnter={() => { hover.current = true; }}
            onMouseLeave={() => { hover.current = false; }}
            style={{ padding: n > 1 ? '20px 0 0' : '20px 0 40px', overflow: 'hidden' }}
        >
            <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
                {n > 1 && <Side s={slides[(i - 1 + n) % n]} label="前の特集を見る" onClick={() => move(i - 1)} />}
                <div aria-roledescription="slide" aria-label={`${(i % n) + 1} / ${n}`} style={BOX}>
                    {isUsableImage(cur.img) && <MPhoto key={cur.key} src={cur.img} alt={alt(cur)} priority={i === 0} sizes="840px" />}
                    <div style={{ position: 'absolute', inset: 0, background: SHADE }} />
                    <div style={{ position: 'absolute', left: 44, top: 44, bottom: 36, maxWidth: 440, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 10, color: SEED.color.gray00 }}>
                        {cur.eyebrow && (
                            <span style={{ height: 26, padding: '0 10px', display: 'inline-flex', alignItems: 'center', borderRadius: 6, background: SEED.color.primary, color: SEED.color.onPrimary, fontSize: 12, fontWeight: 700 }}>{cur.eyebrow}</span>
                        )}
                        {cur.sub && <p style={{ margin: '4px 0 0', fontSize: 16, color: 'rgba(255,255,255,0.9)' }}>{cur.sub}</p>}
                        <h2 style={{ margin: 0, fontSize: 34, fontWeight: 700, lineHeight: 1.3, color: SEED.color.gray00, whiteSpace: 'pre-line' }}>{cur.title}</h2>
                        <a {...linkTo(go, cur.path)} style={{ marginTop: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6, height: 44, padding: '0 18px', borderRadius: 9999, background: SEED.color.gray00, color: SEED.color.gray900, fontSize: 15, fontWeight: 700, textDecoration: 'none' }}>
                            詳しく見る<SIcon d={HI.next} size={16} width={2} />
                        </a>
                    </div>
                    {n > 1 && (
                        <div style={{ position: 'absolute', right: 20, bottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ height: 32, padding: '0 12px', display: 'inline-flex', alignItems: 'center', borderRadius: 9999, background: 'rgba(0,0,0,0.5)', color: SEED.color.gray00, fontSize: 13, fontWeight: 700 }}>
                                {(i % n) + 1} / {n}
                            </span>
                            {(['prev', 'next'] as const).map((d) => (
                                <button
                                    key={d}
                                    type="button"
                                    aria-label={d === 'prev' ? '前の特集' : '次の特集'}
                                    onClick={() => move(d === 'prev' ? i - 1 : i + 1)}
                                    style={{ width: 44, height: 44, border: 'none', borderRadius: 9999, background: SEED.color.gray00, color: SEED.color.gray900, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}
                                >
                                    <SIcon d={d === 'prev' ? HI.prev : HI.next} size={20} width={1.8} />
                                </button>
                            ))}
                        </div>
                    )}
                </div>
                {n > 1 && <Side s={slides[(i + 1) % n]} label="次の特集を見る" onClick={() => move(i + 1)} />}
            </div>
            {n > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', gap: 6, padding: '16px 0 40px' }}>
                    {slides.map((s, k) => (
                        <button
                            key={s.key}
                            type="button"
                            aria-label={`特集${k + 1}を見る`}
                            aria-current={k === i % n || undefined}
                            onClick={() => move(k)}
                            style={{ width: 32, height: 20, border: 'none', background: 'transparent', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                        >
                            <span style={{ display: 'block', width: k === i % n ? 24 : 6, height: 6, borderRadius: 9999, background: k === i % n ? SEED.color.mint500 : SEED.color.gray400, transition: 'width .3s' }} />
                        </button>
                    ))}
                </div>
            )}
        </section>
    );
}
