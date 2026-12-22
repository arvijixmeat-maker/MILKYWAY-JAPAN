import type { CSSProperties } from 'react';
import { SEED } from '../../design-system';
import { productPath } from '../../lib/tourPath';
import type { HomeProduct, ReviewStat } from '../home-desktop/homeDesktopData';
import { linkTo, useGo } from '../home-mobile/homeMobileData';
import { SeedHeart } from '../home-seed/SeedParts';
import { firstImage } from '../home-seed/seedHome';
import { MPhoto } from '../mobile/mobileUi';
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
    /** true 인 동안 사진 자리만 잡아 두고 받지 않는다(첫 화면 아래 카드) */
    hold?: boolean;
    off?: number;
    stat?: ReviewStat;
    style?: CSSProperties;
}

/** 상품 카드 하나. 사진 위에는 하트만 둔다 — 사진에 이미 글자가 들어 있어 배지를 얹으면 겹친다. */
export function TourCard({ p, fav, onFav, pc = false, row = false, ratio = '4 / 3', sizes, siteSizes, eager, hold, off, stat, style }: Props) {
    const go = useGo();
    const link = linkTo(go, productPath(p.id));
    return (
        <div style={{ display: 'flex', flexDirection: row ? 'row' : 'column', gap: pc ? 14 : row ? 14 : 10, minWidth: 0, ...style }}>
            <div style={{ position: 'relative', ...(row ? { flex: '0 0 124px', alignSelf: 'flex-start' } : {}), aspectRatio: row ? '1 / 1' : ratio, borderRadius: SEED.radius.medium, overflow: 'hidden', background: SEED.color.gray100 }}>
                <a {...link} tabIndex={-1} aria-hidden="true" style={{ position: 'absolute', inset: 0 }}>
                    <MPhoto src={hold ? undefined : firstImage(p)} alt={`${p.name}｜モンゴルツアー`} eager={eager} sizes={sizes} siteSizes={siteSizes} />
                </a>
                <SeedHeart on={fav} onToggle={onFav} pc={pc} />
            </div>
            <TourCardInfo p={p} size={pc ? 'l' : 'm'} link={link} off={off} stat={stat} />
        </div>
    );
}
