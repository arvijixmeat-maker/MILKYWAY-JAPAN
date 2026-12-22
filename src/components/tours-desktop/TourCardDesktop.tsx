import { DayOneBadge } from '../desktop-primitives/DayOneBadge';
import { DAY_ONE_NOTE, isDayOneTour } from '../../lib/dayOneTour';
import { useNavigate } from 'react-router-dom';
import { useWishlist } from '../../hooks/useWishlist';
import { isUsableImage, yen } from '../desktop-primitives/mwTokens';
import { PRICE_ON_REQUEST, hasPrice } from '../home-seed/seedHome';
import { SEED } from '../../design-system';
import { TypePill } from '../desktop-primitives/TypePill';
import { discountPct, type HomeProduct, type ReviewStat } from '../home-desktop/homeDesktopData';
import { productPath } from '../../lib/tourPath';

interface Props {
    p: HomeProduct;
    /** Review aggregate; adds the rating line when the tour has reviews. */
    stat?: ReviewStat;
}

/** Square tour card of the PC tour grids (tour list, 旅行企画展 detail). */
export function TourCardDesktop({ p, stat }: Props) {
    const navigate = useNavigate();
    const wishlist = useWishlist();
    const off = discountPct(p);
    const img = p.mainImages[0];

    return (
        <a
            href={productPath(p.id)}
            onClick={(e) => { e.preventDefault(); navigate(productPath(p.id)); }}
            style={{ display: 'flex', flexDirection: 'column', gap: 10, color: SEED.color.gray900, transition: 'transform .2s', textDecoration: 'none' }}
            onMouseEnter={(e) => (e.currentTarget.style.transform = 'translateY(-4px)')}
            onMouseLeave={(e) => (e.currentTarget.style.transform = '')}
        >
            <div style={{ position: 'relative', aspectRatio: '1/1', borderRadius: SEED.radius.medium, overflow: 'hidden', background: SEED.color.mint50 }}>
                {isUsableImage(img) && (
                    <img src={img} alt={`${p.name}｜${p.category}`} loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                )}
                <FavButton on={wishlist.has(p.id)} onToggle={() => wishlist.toggle(p)} />
                {(p.packageType || isDayOneTour(p.tags)) && (
                    <div style={{ position: 'absolute', left: 12, top: 12, right: 56, display: 'flex', gap: 4, pointerEvents: 'none' }}>
                        <TypePill type={p.packageType} lg />
                        <DayOneBadge tags={p.tags} style={{ padding: '0 10px', borderRadius: 999, fontSize: 11 }} />
                    </div>
                )}
            </div>
            <span style={{ fontSize: 12, color: SEED.color.gray600, marginTop: 4 }}>{[p.category, p.duration].filter(Boolean).join(' ｜ ')}</span>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, lineHeight: 1.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</h3>
            {isDayOneTour(p.tags) && <span style={{ fontSize: 12, lineHeight: 1.5, color: SEED.color.gray700 }}>{DAY_ONE_NOTE}</span>}
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                {off > 0 && <span style={{ fontSize: 15, fontWeight: 700, color: SEED.color.danger }}>{off}%OFF</span>}
                {hasPrice(p.price) ? (
                    <span style={{ fontSize: 20, fontWeight: 700 }}>
                        {yen(p.price)}<span style={{ fontSize: 13, fontWeight: 700 }}>〜</span>
                    </span>
                ) : <span style={{ fontSize: 14, fontWeight: 700, color: SEED.color.gray700 }}>{PRICE_ON_REQUEST}</span>}
            </div>
            {stat && stat.count > 0 && (
                <span style={{ fontSize: 13, color: SEED.color.gray600 }}>
                    <span style={{ color: SEED.color.mint700 }}>★</span> <strong style={{ color: SEED.color.gray900 }}>{stat.avg.toFixed(1)}</strong> ({stat.count})
                </span>
            )}
        </a>
    );
}

export function FavButton({ on, onToggle, variant = 'solid' }: { on: boolean; onToggle: () => void; variant?: 'solid' | 'ghost' }) {
    const ghost = variant === 'ghost';
    return (
        <button
            type="button"
            aria-label={on ? 'お気に入りから削除' : 'お気に入りに追加'}
            aria-pressed={on}
            onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onToggle();
            }}
            style={{
                position: 'absolute',
                right: 8,
                top: 8,
                width: 34,
                height: 34,
                borderRadius: '50%',
                border: 0,
                background: ghost ? 'transparent' : 'rgba(255,255,255,0.92)',
                cursor: 'pointer',
                fontSize: ghost ? 20 : 16,
                lineHeight: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: on ? SEED.color.danger : ghost ? '#fff' : SEED.color.gray700,
                textShadow: ghost ? '0 1px 4px rgba(0,0,0,0.4)' : undefined,
            }}
        >
            {on ? '♥' : '♡'}
        </button>
    );
}
