import type { DetailSlide } from '../../../types/product';
import { ResponsiveProductImage } from '../../common/ResponsiveProductImage';
import { SEED } from '../../../design-system';

/** 사진이 안 열리면 자리만 남긴다 */
const hideBroken = (e: { currentTarget: HTMLImageElement }) => {
    e.currentTarget.style.visibility = 'hidden';
};

/** A titled photo group: swipeable on mobile, a grid on PC. `bleed` = the parent runs edge to edge (mobile). */
export function SlideGroup({ slide, productName, compact, bleed = false }: { slide: DetailSlide; productName: string; compact: boolean; bleed?: boolean }) {
    const images = (slide.images ?? []).filter(Boolean);
    if (images.length === 0) return null;
    const alt = (i: number) => `${slide.title || productName} ${i + 1}｜モンゴル旅行・モンゴルツアー`;
    const counter = (i: number) => (
        <span style={{ position: 'absolute', right: 10, bottom: 10, height: 24, padding: '0 10px', borderRadius: 999, background: 'rgba(10,31,46,0.7)', display: 'flex', alignItems: 'center', fontSize: 10, fontWeight: 700, color: '#FFFFFF' }}>
            {i + 1} / {images.length}
        </span>
    );
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: bleed ? '0 16px' : 0, minWidth: 0 }}>
            {slide.title && <h3 style={{ margin: 0, fontSize: compact ? 16 : 18, fontWeight: 700, lineHeight: 1.4 }}>{slide.title}</h3>}
            {compact ? (
                <div data-noscroll="" style={{ display: 'flex', gap: 10, overflowX: 'auto', scrollSnapType: 'x mandatory', scrollbarWidth: 'none', ...(bleed ? { margin: '0 -16px', padding: '0 16px', scrollPadding: '0 16px' } : null) }}>
                    {images.map((img, i) => (
                        <div key={i} style={{ position: 'relative', flex: images.length === 1 ? '0 0 100%' : '0 0 85%', scrollSnapAlign: 'start' }}>
                            <ResponsiveProductImage src={img} alt={alt(i)} loading="lazy" decoding="async" onError={hideBroken} style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 8 }} />
                            {images.length > 1 && counter(i)}
                        </div>
                    ))}
                </div>
            ) : (
                <div style={{ display: 'grid', gridTemplateColumns: images.length === 1 ? 'minmax(0,1fr)' : 'repeat(2,minmax(0,1fr))', gap: 12 }}>
                    {images.map((img, i) => (
                        <div key={i} style={{ position: 'relative', aspectRatio: images.length === 1 ? '16/9' : '3/4', borderRadius: 8, overflow: 'hidden', background: SEED.color.gray100 }}>
                            <ResponsiveProductImage src={img} alt={alt(i)} loading="lazy" decoding="async" onError={hideBroken} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                            {images.length > 2 && counter(i)}
                        </div>
                    ))}
                </div>
            )}
            {slide.description && <p style={{ margin: 0, fontSize: compact ? 13 : 14, lineHeight: 1.8, color: SEED.color.gray700, whiteSpace: 'pre-wrap' }}>{slide.description}</p>}
        </div>
    );
}
