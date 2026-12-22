import { DayOneBadge } from '../desktop-primitives/DayOneBadge';
import { useNavigate } from 'react-router-dom';
import { isUsableImage } from '../desktop-primitives/mwTokens';
import { TourCardInfo } from '../tour-card/TourCardInfo';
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
    const img = p.mainImages[0];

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
            <TourCardInfo p={p} size="m" off={discountPct(p)} stat={stat} />
        </a>
    );
}
