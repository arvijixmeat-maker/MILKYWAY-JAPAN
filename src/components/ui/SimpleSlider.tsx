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

// Spacing and alignment live in CSS so the article layout can set them per screen:
// - the slider keeps clear air above and below, so it reads as its own block, not the end of a paragraph;
// - on the mobile article (.gd-m) it runs edge to edge, the first photo lines up with the text column
//   and the next photo peeks in from the right only.
// Arrows only on wide screens; hover only on devices that can hover (Seed rule).
const SLIDER_CSS = `
.mw-slider { position: relative; width: 100%; margin: 36px 0 40px; user-select: none; }
.mw-slider-track { display: flex; gap: ${GAP}px; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; }
.mw-slider-track::-webkit-scrollbar { display: none; }
.mw-slide { flex: none; width: 88%; aspect-ratio: 4 / 3; scroll-snap-align: start; }
.mw-slider[data-single] .mw-slide { width: 100%; }
.gd-m .mw-slider { width: auto; margin: 28px -20px 36px; }
.gd-m .mw-slider-track { padding: 0 20px; scroll-padding-inline: 20px; }
.gd-m .mw-slide { width: calc(100% - 44px); }
.gd-m .mw-slider[data-single] .mw-slide { width: 100%; }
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

    const multi = images.length > 1;

    return (
        <div className="magazine-slider-container mw-slider" data-single={multi ? undefined : ''}>
            <style>{SLIDER_CSS}</style>
            <div style={{ position: 'relative' }}>
                <div ref={scrollRef} className="mw-slider-track" onScroll={handleScroll}>
                    {images.map((src, index) => (
                        <div key={index} data-slide className="mw-slide">
                            <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: SEED.radius.medium, overflow: 'hidden', background: SEED.color.gray100 }}>
                                <img
                                    src={getOptimizedImageUrl(src, 'contentImage')}
                                    alt={(alts?.[index] && !/[가-힣]/.test(alts[index]) ? alts[index] : '') || `${altPrefix} 写真${index + 1}｜モンゴル旅行ガイド`}
                                    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block', margin: 0, borderRadius: 0 }}
                                    loading="lazy"
                                    decoding="async"
                                    // Where image resizing is off (branch previews), fall back to the original file once.
                                    onError={(e) => { const img = e.currentTarget; if (!img.dataset.raw) { img.dataset.raw = '1'; img.src = src; } }}
                                />
                                {/* Counter sits on each photo's own corner, so it never floats between two photos. */}
                                {multi && (
                                    <span aria-hidden="true" style={{ position: 'absolute', top: 10, right: 10, padding: '2px 8px', borderRadius: 9999, background: 'rgba(0,0,0,0.55)', color: SEED.color.gray00, fontSize: 11, lineHeight: '18px', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                                        {index + 1} / {images.length}
                                    </span>
                                )}
                            </div>
                        </div>
                    ))}
                </div>

                {/* Arrows (768px and up), centred on the photos */}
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

            {/* Dots */}
            {multi && (
                <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginTop: 14 }}>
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
        </div>
    );
};
