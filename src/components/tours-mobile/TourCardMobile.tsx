import { DayOneBadge } from '../desktop-primitives/DayOneBadge';
import { DAY_ONE_NOTE, isDayOneTour } from '../../lib/dayOneTour';
import { useNavigate } from 'react-router-dom';
import { isUsableImage, yen } from '../desktop-primitives/mwTokens';
import { PRICE_ON_REQUEST, hasPrice } from '../home-seed/seedHome';
import { SEED } from '../../design-system';
import { discountPct, type HomeProduct, type ReviewStat } from '../home-desktop/homeDesktopData';
import { HeartButton, MPhoto, TypeBadge } from '../mobile/mobileUi';
import { productPath } from '../../lib/tourPath';

interface Props {
    p: HomeProduct;
    /** Load the photo right away (first rows of a grid). */
    eager?: boolean;
    fav: boolean;
    onFav: () => void;
    /** Review aggregate; adds the rating line when the tour has reviews. */
    stat?: ReviewStat;
}

/** Square tour card of the mobile two-column tour grids (tour list, 旅行企画展 detail). */
export function TourCardMobile({ p, eager = false, fav, onFav, stat }: Props) {
    const navigate = useNavigate();
    const off = discountPct(p);
    const img = p.mainImages[0];
    const duration = (p.duration || '').trim();

    return (
        <a
            href={productPath(p.id)}
            onClick={(e) => { e.preventDefault(); navigate(productPath(p.id)); }}
            style={{ display: 'flex', flexDirection: 'column', gap: 5, color: SEED.color.gray900, minWidth: 0, textDecoration: 'none' }}
        >
            <div style={{ position: 'relative', aspectRatio: '1/1', borderRadius: SEED.radius.medium, overflow: 'hidden', background: SEED.color.gray100, marginBottom: 6 }}>
                <MPhoto src={isUsableImage(img) ? img : undefined} alt={`${p.name}｜${p.category}`} eager={eager} />
                <HeartButton on={fav} onClick={onFav} style={{ position: 'absolute', right: 6, top: 6 }} />
                <span style={{ position: 'absolute', left: 8, bottom: 8, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 4, pointerEvents: 'none' }}>
                    <DayOneBadge tags={p.tags} style={{ height: 'auto', padding: '3px 7px', borderRadius: 999, fontSize: 10 }} />
                    <TypeBadge type={p.packageType} />
                </span>
            </div>
            <span style={{ fontSize: 11, color: SEED.color.gray600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {p.category}
                {p.category && duration && <span style={{ color: SEED.color.gray300 }}> ｜ </span>}
                {duration}
            </span>
            <span style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.45, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{p.name}</span>
            {isDayOneTour(p.tags) && <span style={{ fontSize: 11, lineHeight: 1.5, color: SEED.color.gray700 }}>{DAY_ONE_NOTE}</span>}
            <span style={{ display: 'flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
                {off > 0 && <span style={{ fontSize: 13, fontWeight: 700, color: SEED.color.danger }}>{off}%OFF</span>}
                {hasPrice(p.price)
                    ? <span style={{ fontSize: 15, fontWeight: 700 }}>{yen(p.price)}〜</span>
                    : <span style={{ fontSize: 12, fontWeight: 700, color: SEED.color.gray700 }}>{PRICE_ON_REQUEST}</span>}
            </span>
            {stat && stat.count > 0 && (
                <span style={{ fontSize: 11, color: SEED.color.gray600 }}>
                    <span style={{ color: SEED.color.mint700 }}>★</span> <strong style={{ color: SEED.color.gray900 }}>{stat.avg.toFixed(1)}</strong> ({stat.count})
                </span>
            )}
        </a>
    );
}
