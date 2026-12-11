import React, { useRef, useState } from 'react';
import { getOptimizedImageUrl } from '../../utils/cloudflareImage';
import { SI } from '../common-shell/seed';
import { SIcon } from '../common-shell/ShellIcons';
import { SEED } from '../../design-system';

interface SimpleSliderProps {
    images: string[];
    altPrefix?: string;
    /** 사진별 설명(alt) — 같은 순서. 빈 칸 · 한글이면 altPrefix 로 만든 기본값. */
    alts?: string[];
}

const GAP = 12;

// Arrows only on wide screens; hover only on devices that can hover (Seed rule).
const SLIDER_CSS = `
.mw-slider-track { scrollbar-width: none; }
.mw-slider-track::-webkit-scrollbar { display: none; }
.mw-slider-arrows { display: none; }
@media (min-width: 768px) { .mw-slider-arrows { display: flex; } }
@media (hover: hover) { .mw-slider-arrow:hover { background: ${SEED.color.gray00}; } }
`;

const ARROW: React.CSSProperties = {
    width: 36, height: 36, border: 'none', borderRadius: 9999, background: 'rgba(255,255,255,0.9)', color: SEED.color.gray900,
    display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0, pointerEvents: 'auto',
    boxShadow: '0 2px 8px rgba(0,0,0,0.18)',
};

export const SimpleSlider: React.FC<SimpleSliderProps> = ({ images, altPrefix = 'モンゴル旅行ガイド', alts }) => {
    const [activeIndex, setActiveIndex] = useState(0);
    const scrollRef = useRef<HTMLDivElement>(null);

    const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
        const el = e.currentTarget;
        const firstCard = el.querySelector<HTMLDivElement>('[data-slide]');
        if (!firstCard) return;
        const index = Math.round(el.scrollLeft / (firstCard.offsetWidth + GAP));
        setActiveIndex(Math.min(Math.max(index, 0), images.length - 1));
    };

    const scrollToIndex = (index: number) => {
        const el = scrollRef.current;
        if (!el) return;
        const firstCard = el.querySelector<HTMLDivElement>('[data-slide]');
        if (!firstCard) return;
        el.scrollTo({ left: index * (firstCard.offsetWidth + GAP), behavior: 'smooth' });
    };

    if (!images || images.length === 0) return null;

    return (
        <div className="magazine-slider-container" style={{ position: 'relative', width: '100%', marginTop: '-1.5em', marginBottom: 20, userSelect: 'none' }}>
            <style>{SLIDER_CSS}</style>
            <div
                ref={scrollRef}
                className="mw-slider-track"
                style={{ display: 'flex', gap: GAP, overflowX: 'auto', scrollSnapType: 'x mandatory', paddingBottom: 12 }}
                onScroll={handleScroll}
            >
                {images.map((src, index) => (
                    <div key={index} data-slide style={{ flex: 'none', width: '88%', aspectRatio: '4 / 3', scrollSnapAlign: 'center' }}>
                        <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: SEED.radius.medium, overflow: 'hidden', background: SEED.color.gray100 }}>
                            <img
                                src={getOptimizedImageUrl(src, 'contentImage')}
                                alt={(alts?.[index] && !/[가-힣]/.test(alts[index]) ? alts[index] : '') || `${altPrefix} 写真${index + 1}｜モンゴル旅行ガイド`}
                                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block', margin: 0 }}
                                loading="lazy"
                                decoding="async"
                            />
                        </div>
                    </div>
                ))}
            </div>

            {/* Counter */}
            <div style={{ position: 'absolute', top: 12, right: '8%', zIndex: 1, pointerEvents: 'none', padding: '2px 8px', borderRadius: 9999, background: 'rgba(0,0,0,0.55)', color: SEED.color.gray00, fontSize: 11, fontWeight: 700 }}>
                {activeIndex + 1} / {images.length}
            </div>

            {/* Dots */}
            {images.length > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginTop: 4 }}>
                    {images.map((_, i) => (
                        <button
                            key={i}
                            type="button"
                            onClick={() => scrollToIndex(i)}
                            aria-label={`写真${i + 1}を表示`}
                            aria-current={i === activeIndex || undefined}
                            style={{
                                width: i === activeIndex ? 20 : 6, height: 6, padding: 0, border: 'none', borderRadius: 9999, cursor: 'pointer',
                                background: i === activeIndex ? SEED.color.primary : SEED.color.gray300, transition: 'width .2s',
                            }}
                        />
                    ))}
                </div>
            )}

            {/* Arrows (768px and up) */}
            <div className="mw-slider-arrows" style={{ position: 'absolute', top: '50%', left: 8, right: 8, transform: 'translateY(-50%)', justifyContent: 'space-between', pointerEvents: 'none' }}>
                {activeIndex > 0 && (
                    <button type="button" className="mw-slider-arrow" onClick={() => scrollToIndex(activeIndex - 1)} aria-label="前の写真" style={ARROW}>
                        <SIcon d={SI.chevronLeft} size={18} width={2} />
                    </button>
                )}
                {activeIndex < images.length - 1 && (
                    <button type="button" className="mw-slider-arrow" onClick={() => scrollToIndex(activeIndex + 1)} aria-label="次の写真" style={{ ...ARROW, marginLeft: 'auto' }}>
                        <SIcon d={SI.chevronRight} size={18} width={2} />
                    </button>
                )}
            </div>
        </div>
    );
};
