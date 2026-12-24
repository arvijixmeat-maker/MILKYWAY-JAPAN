import type { CSSProperties } from 'react';
import { SEED } from '../../design-system';
import { productPath } from '../../lib/tourPath';
import type { HomeProduct, ReviewStat } from '../home-desktop/homeDesktopData';
import { linkTo, useGo } from '../home-mobile/homeMobileData';
import { SeedHeart } from '../home-seed/SeedParts';
import { firstImage } from '../home-seed/seedHome';
import { MPhoto } from '../mobile/mobileUi';
import { PhotoEdge, TourBadge } from './TourBadge';
import { TourCardInfo } from './TourCardInfo';

interface Props {
    p: HomeProduct;
    fav: boolean;
    onFav: () => void;
    pc?: boolean;
    /** 사진 왼쪽 · 글 오른쪽(휴대폰 목록). 없으면 사진 아래에 글 */
    row?: boolean;
    /** 사진 비율 — row 는 늘 정사각형 */
    ratio?: string;
    sizes: string;
    /** 사이트에 함께 올린 사진(/img/…)도 보이는 크기로 받을 때의 폭 — 투어 목록만 넘긴다 */
    siteSizes?: string;
    eager?: boolean;
    off?: number;
    stat?: ReviewStat;
    style?: CSSProperties;
}

/** 상품 카드 하나. 사진 위에는 구분 배지 하나와 하트만 둔다. */
export function TourCard({ p, fav, onFav, pc = false, row = false, ratio = '4 / 3', sizes, siteSizes, eager, off, stat, style }: Props) {
    const go = useGo();
    const link = linkTo(go, productPath(p.id));
    return (
        <div style={{ display: 'flex', flexDirection: row ? 'row' : 'column', gap: pc ? 14 : row ? 12 : 10, minWidth: 0, ...style }}>
            <div style={{ position: 'relative', ...(row ? { flex: '0 0 124px', alignSelf: 'flex-start' } : {}), aspectRatio: row ? '1 / 1' : ratio, borderRadius: SEED.radius.medium, overflow: 'hidden', background: SEED.color.gray100 }}>
                <a {...link} tabIndex={-1} aria-hidden="true" style={{ position: 'absolute', inset: 0 }}>
                    <MPhoto src={firstImage(p)} alt={`${p.name}｜モンゴルツアー`} eager={eager} sizes={sizes} siteSizes={siteSizes} />
                </a>
                <PhotoEdge radius={SEED.radius.medium} />
                <TourBadge p={p} small={row} />
                <SeedHeart on={fav} onToggle={onFav} pc={pc} />
            </div>
            <TourCardInfo p={p} size={pc ? 'l' : 'm'} link={link} off={off} stat={stat} />
        </div>
    );
}
