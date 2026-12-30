import { stayTypeJa } from '../../lib/stayTypeJa';
import React, { useEffect, useState, type CSSProperties } from 'react';
import { SI } from '../common-shell/seed';
import { SIcon } from '../common-shell/ShellIcons';
import { BoxButtonLink, SEED } from '../../design-system';

/* Guide / stay detail popups (My Page booking detail). Seed: SEED tokens, radius 8, no card
 * shadow (the floating panel keeps its overlay shadow), inline SVG icons, weights 400/700. */

const parseArr = (v: unknown): string[] => {
    if (!v) return [];
    if (Array.isArray(v)) return v.map(String);
    if (typeof v === 'string') {
        try { const p = JSON.parse(v); return Array.isArray(p) ? p.map(String) : []; } catch { return []; }
    }
    return [];
};

const parseImages = (v: unknown): string[] => {
    const arr = parseArr(v);
    if (arr.length > 0) return arr;
    if (typeof v === 'string' && v.startsWith('http')) return [v];
    return [];
};

// Phone: a sheet from the bottom. 640px and up: a centred panel.
const CSS = `
.dm-wrap { position: fixed; inset: 0; z-index: 200; display: flex; align-items: flex-end; justify-content: center; }
.dm-panel { position: relative; width: 100%; max-height: 92vh; display: flex; flex-direction: column; overflow: hidden;
  background: ${SEED.color.gray00}; color: ${SEED.color.gray900}; font-family: ${SEED.font};
  border-radius: ${SEED.radius.medium} ${SEED.radius.medium} 0 0; box-shadow: 0 -8px 32px rgba(0,0,0,0.18); }
@media (min-width: 640px) {
  .dm-wrap { align-items: center; padding: 16px; }
  .dm-panel { max-width: 448px; border-radius: ${SEED.radius.medium}; box-shadow: 0 16px 48px rgba(0,0,0,0.22); }
}
.dm-icon-btn { width: 40px; height: 40px; border: none; border-radius: 9999px; background: transparent; color: ${SEED.color.gray600};
  display: flex; align-items: center; justify-content: center; cursor: pointer; padding: 0; }
@media (hover: hover) { .dm-icon-btn:hover { background: ${SEED.color.gray100}; } .dm-map:hover { color: ${SEED.color.mint700}; } }
`;

const LABEL: CSSProperties = { margin: '0 0 8px', fontSize: 12, fontWeight: 700, color: SEED.color.gray500 };
const CHIP: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 10px', borderRadius: 9999, fontSize: 12, fontWeight: 700 };
const BODY_TEXT: CSSProperties = { margin: 0, fontSize: 14, lineHeight: 1.75, color: SEED.color.gray700, whiteSpace: 'pre-wrap' };

// Lock body scroll while a modal is open
const useLockBodyScroll = (open: boolean) => {
    useEffect(() => {
        if (!open) return;
        const original = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => { document.body.style.overflow = original; };
    }, [open]);
};

interface ModalShellProps {
    open: boolean;
    onClose: () => void;
    label: string;
    children: React.ReactNode;
}

const ModalShell: React.FC<ModalShellProps> = ({ open, onClose, label, children }) => {
    useLockBodyScroll(open);

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, onClose]);

    if (!open) return null;
    return (
        <div className="dm-wrap" data-mw-overlay="">
            <style>{CSS}</style>
            <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)' }} onClick={onClose} />
            <div className="dm-panel" role="dialog" aria-modal="true" aria-label={label}>
                <div style={{ padding: '12px 12px 12px 20px', borderBottom: `1px solid ${SEED.color.gray200}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flex: 'none' }}>
                    <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: SEED.color.gray700 }}>{label}</p>
                    <button type="button" onClick={onClose} className="dm-icon-btn" aria-label="閉じる">
                        <SIcon d={SI.close} size={20} width={1.8} />
                    </button>
                </div>
                {children}
            </div>
        </div>
    );
};

// ─── Guide ────────────────────────────────────────────────
interface Guide {
    id?: string;
    name?: string;
    image?: string;
    introduction?: string;
    bio?: string;
    phone?: string;
    kakaoId?: string;
    languages?: unknown;
    specialties?: unknown;
    experienceYears?: number;
}

interface GuideDetailModalProps {
    guide: Guide | null;
    open: boolean;
    onClose: () => void;
}

export const GuideDetailModal: React.FC<GuideDetailModalProps> = ({ guide, open, onClose }) => {
    if (!guide) return null;
    const languages = parseArr(guide.languages);
    const specialties = parseArr(guide.specialties);
    const intro = guide.introduction || guide.bio || '';

    return (
        <ModalShell open={open} onClose={onClose} label="担当ガイド">
            <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', marginBottom: 20 }}>
                    {guide.image ? (
                        <img src={guide.image} alt={guide.name} loading="lazy" decoding="async" style={{ width: 112, height: 112, borderRadius: 9999, objectFit: 'cover', marginBottom: 12, background: SEED.color.gray100 }} />
                    ) : (
                        <div style={{ width: 112, height: 112, borderRadius: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 30, fontWeight: 700, marginBottom: 12, background: SEED.color.primary, color: SEED.color.onPrimary }}>
                            {guide.name?.[0] || '?'}
                        </div>
                    )}
                    <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: SEED.color.gray900 }}>{guide.name}</h2>
                    {guide.experienceYears != null && guide.experienceYears > 0 && (
                        <p style={{ margin: '6px 0 0', display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13, color: SEED.color.gray600 }}>
                            <SIcon d={SI.award} size={15} width={1.8} style={{ color: SEED.color.mint700 }} />
                            ガイド経験 {guide.experienceYears}年
                        </p>
                    )}
                </div>

                {(languages.length > 0 || specialties.length > 0) && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginBottom: 20 }}>
                        {languages.map((l, i) => (
                            <span key={`l-${i}`} style={{ ...CHIP, background: SEED.color.mint50, color: SEED.color.mint700 }}>{l}</span>
                        ))}
                        {specialties.map((s, i) => (
                            <span key={`s-${i}`} style={{ ...CHIP, background: SEED.color.gray100, color: SEED.color.gray700 }}>{s}</span>
                        ))}
                    </div>
                )}

                {intro && (
                    <div style={{ background: SEED.color.gray50, borderRadius: SEED.radius.medium, padding: 16 }}>
                        <p style={LABEL}>ご紹介</p>
                        <p style={BODY_TEXT}>{intro}</p>
                    </div>
                )}
            </div>

            {(guide.phone || guide.kakaoId) && (
                <div style={{ padding: '14px 20px', borderTop: `1px solid ${SEED.color.gray200}`, display: 'flex', gap: 8, flex: 'none' }}>
                    {guide.phone && (
                        <BoxButtonLink href={`tel:${guide.phone}`} size="large" style={{ flex: 1 }} prefix={<SIcon d={SI.phone} size={18} width={1.8} />}>
                            電話する
                        </BoxButtonLink>
                    )}
                    {guide.kakaoId && (
                        <span style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, height: 52, borderRadius: SEED.radius.medium, background: SEED.color.gray100, color: SEED.color.gray900, fontSize: 14, fontWeight: 700 }}>
                            <SIcon d={SI.chat} size={18} width={1.8} />
                            {guide.kakaoId}
                        </span>
                    )}
                </div>
            )}
        </ModalShell>
    );
};

// ─── Accommodation ────────────────────────────────────────
interface Accommodation {
    id?: string;
    name?: string;
    type?: string;
    location?: string;
    images?: unknown;
    description?: string;
    facilities?: unknown;
    rating?: number;
}

interface AccommodationDetailModalProps {
    accommodation: Accommodation | null;
    day?: number;
    open: boolean;
    onClose: () => void;
}

const ROUND_BTN: CSSProperties = {
    position: 'absolute', top: '50%', transform: 'translateY(-50%)', width: 36, height: 36, border: 'none', borderRadius: 9999,
    background: 'rgba(255,255,255,0.9)', color: SEED.color.gray900, display: 'flex', alignItems: 'center', justifyContent: 'center',
    cursor: 'pointer', padding: 0, boxShadow: '0 2px 8px rgba(0,0,0,0.18)',
};

export const AccommodationDetailModal: React.FC<AccommodationDetailModalProps> = ({ accommodation, day, open, onClose }) => {
    const [imageIdx, setImageIdx] = useState(0);

    useEffect(() => {
        if (open) setImageIdx(0);
    }, [open, accommodation?.id]);

    if (!accommodation) return null;
    const images = parseImages(accommodation.images);
    const facilities = parseArr(accommodation.facilities);
    const mapsUrl = accommodation.location
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(accommodation.location)}`
        : null;

    const count = Math.max(images.length, 1);
    const next = () => setImageIdx(i => (i + 1) % count);
    const prev = () => setImageIdx(i => (i - 1 + count) % count);

    return (
        <ModalShell open={open} onClose={onClose} label={day ? `${day}日目の宿泊` : '宿泊先'}>
            <div style={{ flex: 1, overflowY: 'auto' }}>
                {images.length > 0 ? (
                    <div style={{ position: 'relative', aspectRatio: '16 / 9', background: SEED.color.gray100 }}>
                        <img src={images[imageIdx]} alt={accommodation.name} loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                        {images.length > 1 && (
                            <>
                                <button type="button" onClick={prev} aria-label="前の写真" style={{ ...ROUND_BTN, left: 12 }}>
                                    <SIcon d={SI.chevronLeft} size={18} width={2} />
                                </button>
                                <button type="button" onClick={next} aria-label="次の写真" style={{ ...ROUND_BTN, right: 12 }}>
                                    <SIcon d={SI.chevronRight} size={18} width={2} />
                                </button>
                                <span style={{ position: 'absolute', right: 12, bottom: 12, padding: '3px 9px', borderRadius: 9999, background: 'rgba(0,0,0,0.6)', color: SEED.color.gray00, fontSize: 12, fontWeight: 700 }}>
                                    {imageIdx + 1} / {images.length}
                                </span>
                            </>
                        )}
                    </div>
                ) : (
                    <div style={{ aspectRatio: '16 / 9', background: SEED.color.gray100, color: SEED.color.gray400, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <SIcon d={SI.bed} size={44} width={1.4} />
                    </div>
                )}

                <div style={{ padding: 20 }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
                        <div style={{ minWidth: 0 }}>
                            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: SEED.color.gray900 }}>{accommodation.name}</h2>
                            {stayTypeJa(accommodation.type) && (
                                <span style={{ ...CHIP, marginTop: 6, padding: '2px 8px', fontSize: 11, background: SEED.color.mint50, color: SEED.color.mint700 }}>{stayTypeJa(accommodation.type)}</span>
                            )}
                        </div>
                        {accommodation.rating != null && accommodation.rating > 0 && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, flex: 'none', fontSize: 14, fontWeight: 700, color: SEED.color.gray900 }}>
                                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" style={{ fill: SEED.color.warning }}><path d={SI.star} /></svg>
                                {accommodation.rating.toFixed(1)}
                            </span>
                        )}
                    </div>

                    {accommodation.location && mapsUrl && (
                        <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="dm-map" style={{ display: 'flex', alignItems: 'flex-start', gap: 6, marginBottom: 16, fontSize: 13, lineHeight: 1.6, color: SEED.color.gray600, textDecoration: 'none' }}>
                            <SIcon d={SI.mapPin} size={16} width={1.8} style={{ marginTop: 2, color: SEED.color.gray500 }} />
                            <span style={{ flex: 1 }}>{accommodation.location}</span>
                            <SIcon d={SI.external} size={14} width={1.8} style={{ marginTop: 3, color: SEED.color.gray500 }} />
                        </a>
                    )}

                    {facilities.length > 0 && (
                        <div style={{ marginBottom: 16 }}>
                            <p style={LABEL}>設備</p>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                {facilities.map((f, i) => (
                                    <span key={i} style={{ ...CHIP, background: SEED.color.gray100, color: SEED.color.gray700 }}>
                                        <SIcon d={SI.check} size={13} width={2.2} style={{ color: SEED.color.mint700 }} />
                                        {f}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}

                    {accommodation.description && (
                        <div>
                            <p style={LABEL}>ご案内</p>
                            <p style={BODY_TEXT}>{accommodation.description}</p>
                        </div>
                    )}
                </div>
            </div>
        </ModalShell>
    );
};
