import type { CSSProperties, ReactNode } from 'react';
import { MPhoto } from '../mobile/mobileUi';
import { MIcon } from '../mypage-seed/MyParts';
import { AnimalAvatar, type Animal } from '../reviews-desktop/AnimalAvatar';
import type { DesktopReview, ReviewTour } from '../reviews-desktop/reviewsData';
import { REVIEW_HIGHLIGHTS } from '../../constants/reviewTags';
import { FALLBACK_PHOTOS, HIGHLIGHT_ICON, RI, RV, STAR_PATH, useOpen } from './reviewSeed';
import { SEED } from '../../design-system';
import { productPath } from '../../lib/tourPath';

/* Shared pieces of the review list, detail and form. */

export function SeedStars({ rating, size = 13 }: { rating: number; size?: number }) {
    return (
        <span role="img" aria-label={`5つ星中${rating}つ星`} style={{ display: 'inline-flex', gap: 1, flexShrink: 0 }}>
            {[1, 2, 3, 4, 5].map((n) => (
                <svg key={n} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
                    <path d={STAR_PATH} fill={n <= rating ? SEED.color.mint500 : SEED.color.gray200} />
                </svg>
            ))}
        </span>
    );
}

export function Avatar({ kind, size }: { kind: Animal; size: number }) {
    return (
        <span aria-hidden="true" style={{ flex: 'none', width: size, height: size, borderRadius: 9999, overflow: 'hidden', boxShadow: `0 0 0 1px ${SEED.color.gray200}`, display: 'block' }}>
            <AnimalAvatar kind={kind} size={size} />
        </span>
    );
}

export function HelpfulButton({ on, count, onClick, big, busy }: { on: boolean; count: number; onClick: () => void; big?: boolean; busy?: boolean }) {
    return (
        <button
            type="button"
            aria-pressed={on}
            disabled={busy}
            onClick={onClick}
            style={{
                height: big ? 48 : 34, padding: big ? '0 22px' : '0 12px', borderRadius: 9999, boxSizing: 'border-box',
                border: `1px solid ${on ? SEED.color.mint500 : SEED.color.gray300}`, background: on ? RV.mint : SEED.color.gray00, color: on ? RV.deep : SEED.color.gray800,
                fontFamily: 'inherit', fontSize: big ? 15 : 13, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: big ? 8 : 6,
                cursor: busy ? 'default' : 'pointer', fontVariantNumeric: 'tabular-nums', transition: 'background .15s ease, border-color .15s ease',
            }}
        >
            <MIcon d={RI.thumb} size={big ? 18 : 15} width={1.8} />
            参考になった {count}
        </button>
    );
}

/** Gray pill with the tour name. */
export function TourPill({ name, small }: { name: string; small?: boolean }) {
    return (
        <span style={{ flex: 'none', maxWidth: small ? 120 : 150, height: small ? 24 : 26, padding: small ? '0 8px' : '0 10px', borderRadius: 9999, background: SEED.color.gray100, boxSizing: 'border-box', fontSize: small ? 11 : 12, fontWeight: 700, color: SEED.color.gray800, display: 'inline-block', lineHeight: small ? '24px' : '26px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {name}
        </span>
    );
}

const clamp = (lines: number): CSSProperties => ({ display: '-webkit-box', WebkitLineClamp: lines, WebkitBoxOrient: 'vertical', overflow: 'hidden' });

/** One card of 「すべての口コミ」. */
export function ReviewCard({ r, pc, marked, count, busy, onHelpful }: { r: DesktopReview; pc: boolean; marked: boolean; count: number; busy: boolean; onHelpful: () => void }) {
    const open = useOpen();
    const path = `/reviews/${r.id}`;
    const img = r.images[0];
    const head = (
        <header style={{ display: 'flex', alignItems: 'center', gap: pc ? 12 : 10 }}>
            <Avatar kind={r.animal} size={pc ? 44 : 40} />
            <span style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', flexDirection: 'column', gap: pc ? 3 : 2 }}>
                <strong style={{ fontSize: pc ? 15 : 14, color: SEED.color.gray900, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.author}さん</strong>
                <span style={{ display: 'flex', alignItems: 'center', gap: pc ? 8 : 6 }}>
                    <SeedStars rating={r.rating} size={pc ? 13 : 12} />
                    <span style={{ fontSize: pc ? 12 : 11, color: SEED.color.gray500, fontVariantNumeric: 'tabular-nums' }}>{r.date}</span>
                </span>
            </span>
            <TourPill name={r.productName} small={!pc} />
        </header>
    );
    const text = (
        <div style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', flexDirection: 'column', gap: pc ? 8 : 6 }}>
            {r.title && <strong style={{ fontSize: pc ? 16 : 15, lineHeight: 1.45, color: SEED.color.gray900, ...clamp(2) }}>{r.title}</strong>}
            <p style={{ margin: 0, fontSize: pc ? 15 : 14, lineHeight: pc ? 1.75 : 1.7, color: SEED.color.gray800, ...clamp(pc ? (img ? 4 : 6) : 4) }}>{r.content.replace(/\s*\n+\s*/g, ' ')}</p>
        </div>
    );
    return (
        <article style={{ padding: pc ? 22 : 16, borderRadius: SEED.radius.medium, border: `1px solid ${SEED.color.gray200}`, background: SEED.color.gray00, display: 'flex', flexDirection: 'column', gap: pc ? 14 : 12, minWidth: 0 }}>
            {head}
            {pc ? (
                <>
                    {text}
                    {img && (
                        <a href={path} onClick={open(path)} style={{ display: 'block', height: 160, borderRadius: SEED.radius.medium, overflow: 'hidden', background: SEED.color.gray100, position: 'relative' }}>
                            <MPhoto src={img} alt={`${r.author}さんの旅行写真`} sizes="360px" />
                        </a>
                    )}
                </>
            ) : (
                <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                    {text}
                    {img && (
                        <a href={path} onClick={open(path)} style={{ flex: 'none', width: 84, height: 84, borderRadius: SEED.radius.medium, overflow: 'hidden', background: SEED.color.gray100, position: 'relative' }}>
                            <MPhoto src={img} alt={`${r.author}さんの旅行写真`} sizes="168px" />
                        </a>
                    )}
                </div>
            )}
            <footer style={{ paddingTop: pc ? 14 : 12, borderTop: `1px solid ${SEED.color.gray100}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <HelpfulButton on={marked} count={count} busy={busy} onClick={onHelpful} />
                <a href={path} onClick={open(path)} style={{ fontSize: 13, fontWeight: 700, color: SEED.color.gray900, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 2, minHeight: 34 }}>
                    詳しく見る
                    <MIcon d={RI.chevron} size={14} width={2} />
                </a>
            </footer>
        </article>
    );
}

/** 「よかったところ」 chips under a review. */
export function HighlightChips({ keys, pc }: { keys: DesktopReview['highlights']; pc: boolean }) {
    if (!keys.length) return null;
    return (
        <div style={{ marginTop: pc ? 32 : 24 }}>
            <p style={{ margin: '0 0 10px', fontSize: 13, fontWeight: 700, color: SEED.color.gray600 }}>よかったところ</p>
            <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {REVIEW_HIGHLIGHTS.filter((h) => keys.includes(h.key)).map((h) => (
                    <li key={h.key} style={{ height: 34, padding: '0 12px', borderRadius: 9999, background: RV.pale, border: `1px solid ${RV.mint}`, color: RV.deep, fontSize: 13, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6, boxSizing: 'border-box' }}>
                        <MIcon d={HIGHLIGHT_ICON[h.key]} size={16} color={RV.green} />
                        {h.label}
                    </li>
                ))}
            </ul>
        </div>
    );
}

/** The tour a review is about, with the way to a quote and to the tour page. */
export function ReviewTourCard({ tour, review, pc }: { tour?: ReviewTour; review: DesktopReview; pc: boolean }) {
    const open = useOpen();
    const photo = tour?.image || review.images[0] || FALLBACK_PHOTOS[0];
    const tourPath = tour ? productPath(tour.id) : '/products';
    return (
        <div style={{ borderRadius: SEED.radius.medium, border: `1px solid ${SEED.color.gray200}`, background: SEED.color.gray00, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <div style={{ position: 'relative', aspectRatio: '16 / 10', background: SEED.color.gray800 }}>
                <MPhoto src={photo} alt={tour?.name || review.productName} sizes={pc ? '640px' : '100vw'} />
                <span style={{ position: 'absolute', top: 14, left: 14, height: 26, padding: '0 10px', borderRadius: 9999, background: 'rgba(15,17,20,0.72)', color: SEED.color.gray00, fontSize: 12, fontWeight: 700, display: 'inline-flex', alignItems: 'center' }}>この口コミのツアー</span>
            </div>
            <div style={{ padding: pc ? '20px 22px 22px' : '18px 18px 20px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                <strong style={{ fontSize: pc ? 20 : 18, lineHeight: 1.35, color: SEED.color.gray900 }}>{tour?.name || review.productName}</strong>
                <span style={{ fontSize: 13, lineHeight: 1.6, color: SEED.color.gray600 }}>{review.author}さんと同じツアーをもとに、お見積もりを取ってみませんか。</span>
                <a href="/custom-estimate" onClick={open('/custom-estimate')} style={{ marginTop: 14, height: 50, borderRadius: SEED.radius.medium, background: SEED.color.primary, color: SEED.color.onPrimary, fontSize: 15, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, textDecoration: 'none' }}>
                    <MIcon d={RI.quote} size={18} width={1.8} />
                    お見積もりを取ってみる
                </a>
                <a href={tourPath} onClick={open(tourPath)} style={{ height: 44, borderRadius: SEED.radius.medium, color: SEED.color.gray900, fontSize: 14, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, textDecoration: 'none' }}>
                    {tour ? 'ツアー詳細を見る' : 'ツアー一覧を見る'}
                    <MIcon d={RI.chevron} size={14} width={2} />
                </a>
            </div>
        </div>
    );
}

/** 「同じツアーのほかの口コミ」 list. */
export function OtherReviews({ title, items, pc }: { title: string; items: DesktopReview[]; pc: boolean }) {
    const open = useOpen();
    if (!items.length) return null;
    return (
        <div style={{ padding: pc ? '22px 22px 8px' : '20px 18px 6px', borderRadius: SEED.radius.medium, border: `1px solid ${SEED.color.gray200}` }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <strong style={{ fontSize: 16, color: SEED.color.gray900 }}>{title}</strong>
                <a href="/reviews" onClick={open('/reviews')} style={{ fontSize: 13, fontWeight: 700, color: SEED.color.gray900, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 2, minHeight: 32 }}>
                    すべて見る
                    <MIcon d={RI.chevron} size={13} width={2} />
                </a>
            </div>
            <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                {items.map((o) => (
                    <li key={o.id} style={{ borderTop: `1px solid ${SEED.color.gray100}` }}>
                        <a href={`/reviews/${o.id}`} onClick={open(`/reviews/${o.id}`)} style={{ display: 'flex', gap: 12, padding: '16px 0', color: SEED.color.gray900, textDecoration: 'none' }}>
                            <Avatar kind={o.animal} size={36} />
                            <span style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                    <strong style={{ fontSize: 13 }}>{o.author}さん</strong>
                                    <SeedStars rating={o.rating} size={11} />
                                </span>
                                <span style={{ fontSize: 14, lineHeight: 1.5, color: SEED.color.gray800, ...clamp(2) }}>{o.title || o.content}</span>
                            </span>
                        </a>
                    </li>
                ))}
            </ul>
        </div>
    );
}

/** Form section heading with an optional note and a right-side slot. */
export function FormSection({ title, note, side, first, pc, children }: { title: string; note?: string; side?: ReactNode; first?: boolean; pc: boolean; children: ReactNode }) {
    return (
        <section style={{ marginTop: first ? 0 : pc ? 40 : 36 }}>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
                <div>
                    <h2 style={{ margin: 0, fontSize: pc ? 19 : 18, fontWeight: 700, color: SEED.color.gray900 }}>{title}</h2>
                    {note && <p style={{ margin: '4px 0 0', fontSize: 13, color: SEED.color.gray600 }}>{note}</p>}
                </div>
                {side}
            </div>
            {children}
        </section>
    );
}
