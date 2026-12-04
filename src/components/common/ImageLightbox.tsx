import { useEffect, useState, type CSSProperties, type MouseEvent } from 'react';
import { SI } from '../common-shell/seed';
import { SIcon } from '../common-shell/ShellIcons';
import { SEED } from '../../design-system';

const ROUND: CSSProperties = {
    borderRadius: 9999, background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)', color: SEED.color.gray00,
    display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0,
};

// ─── Fullscreen image lightbox ────────────────────────────────────────
// Tap/click any gallery image → opens here. Supports prev/next buttons,
// ArrowLeft/ArrowRight/Escape keys, body scroll lock, thumbnail strip.
// Shared by mobile + desktop (originally MobileItineraryTimeline's private
// MobileLightbox, promoted so review pages can reuse it).
export function ImageLightbox({
    images,
    startIndex,
    onClose,
}: {
    images: string[];
    startIndex: number;
    onClose: () => void;
}) {
    const [i, setI] = useState(startIndex);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
            if (e.key === 'ArrowRight') setI((x) => (x + 1) % images.length);
            if (e.key === 'ArrowLeft') setI((x) => (x - 1 + images.length) % images.length);
        };
        window.addEventListener('keydown', onKey);
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            window.removeEventListener('keydown', onKey);
            document.body.style.overflow = prev;
        };
    }, [images.length, onClose]);

    const stop = (e: MouseEvent) => e.stopPropagation();

    return (
        <div
            data-mw-overlay=""
            role="dialog"
            aria-modal="true"
            aria-label="写真"
            onClick={onClose}
            style={{ position: 'fixed', inset: 0, zIndex: 300, background: 'rgba(0,0,0,0.95)', display: 'flex', flexDirection: 'column', fontFamily: SEED.font }}
        >
            <div onClick={stop} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 16, color: SEED.color.gray00, fontSize: 14, fontWeight: 700 }}>
                <span>{i + 1} / {images.length}</span>
                <button type="button" onClick={onClose} aria-label="閉じる" style={{ ...ROUND, width: 40, height: 40 }}>
                    <SIcon d={SI.close} size={20} width={1.8} />
                </button>
            </div>

            <div onClick={stop} style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', padding: '0 16px', minHeight: 0 }}>
                {images.length > 1 && (
                    <button
                        type="button"
                        aria-label="前へ"
                        onClick={() => setI((i - 1 + images.length) % images.length)}
                        style={{ ...ROUND, position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', width: 48, height: 48, zIndex: 1 }}
                    >
                        <SIcon d={SI.chevronLeft} size={24} width={1.8} />
                    </button>
                )}
                <img
                    src={images[i]}
                    alt={`画像 ${i + 1} / ${images.length}`}
                    style={{ maxWidth: '100%', maxHeight: '75vh', objectFit: 'contain', borderRadius: SEED.radius.medium }}
                />
                {images.length > 1 && (
                    <button
                        type="button"
                        aria-label="次へ"
                        onClick={() => setI((i + 1) % images.length)}
                        style={{ ...ROUND, position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', width: 48, height: 48, zIndex: 1 }}
                    >
                        <SIcon d={SI.chevronRight} size={24} width={1.8} />
                    </button>
                )}
            </div>

            <div onClick={stop} style={{ display: 'flex', justifyContent: 'center', gap: 8, padding: 16, overflowX: 'auto', scrollbarWidth: 'none' }}>
                {images.map((src, j) => (
                    <button
                        key={j}
                        type="button"
                        onClick={() => setI(j)}
                        aria-label={`サムネイル ${j + 1}`}
                        aria-current={j === i || undefined}
                        style={{
                            flex: 'none', width: 64, height: 48, padding: 0, cursor: 'pointer', borderRadius: SEED.radius.small, overflow: 'hidden',
                            border: `2px solid ${j === i ? SEED.color.gray00 : 'transparent'}`, opacity: j === i ? 1 : 0.55, transition: 'opacity .2s',
                            backgroundImage: `url(${src})`, backgroundSize: 'cover', backgroundPosition: 'center',
                        }}
                    />
                ))}
            </div>
        </div>
    );
}
