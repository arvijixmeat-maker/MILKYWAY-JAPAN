import { SEED } from '../../design-system';
import { isUsableImage } from '../desktop-primitives/mwTokens';
import { hideBroken } from '../mates-desktop/matesData';

/** Round initial avatar; the profile photo covers it when one exists. */
export function MateAvatar({ initial, image, size, fontSize, background = SEED.color.primary }: { initial: string; image?: string; size: number; fontSize: number; background?: string }) {
    return (
        <span style={{ position: 'relative', width: size, height: size, borderRadius: '50%', overflow: 'hidden', background, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize, fontWeight: 700, color: SEED.color.onPrimary, flexShrink: 0 }}>
            {initial}
            {isUsableImage(image) && <img src={image} onError={hideBroken} alt="" loading="lazy" decoding="async" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />}
        </span>
    );
}

/** Photo filling its (relatively positioned) parent; the parent's background shows when there is none. */
export function MatePhoto({ src, alt, eager }: { src: string; alt: string; eager?: boolean }) {
    if (!isUsableImage(src)) return null;
    return (
        <img src={src} onError={hideBroken} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
    );
}

/** ＋ mark for the 「同行者を募集する」 buttons (BoxButton prefix). */
export function PlusGlyph() {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" style={{ width: 18, height: 18 }}>
            <path d="M12 5v14M5 12h14" />
        </svg>
    );
}
