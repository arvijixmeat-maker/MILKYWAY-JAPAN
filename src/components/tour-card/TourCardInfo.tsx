import type { AnchorHTMLAttributes, CSSProperties } from 'react';
import { SEED } from '../../design-system';
import { DAY_ONE_LABEL } from '../../lib/dayOneTour';
import type { TourFacts } from '../../lib/tourFacts';
import type { TourFare } from '../../lib/tourFare';
import type { ReviewStat } from '../home-desktop/homeDesktopData';
import { packageLabel } from '../home-seed/seedHome';
import { TourPrice } from './TourPrice';

/*
 * 모든 상품 카드의 글 부분: 일수 · 여행 타입 → 상품명 → 숙소 → 1인 금액. 이 네 가지만 보여 준다(강토, 2026-12-22 「너무 많아서 지저분하다」).
 * 이름이 같은 상품은 맨 윗줄(일수 · 여행 타입 · 現地発着ツアー)로 구별된다. 식사 · 체험 · 샤워 같은 나머지는 상세 화면에서.
 * 강조색은 フルパッケージ 한 곳에만.
 */

/** l: PC, m: 휴대폰, s: 상세 아래 작은 카드 */
export type CardSize = 'l' | 'm' | 's';
const SIZE = {
    l: { meta: 13, name: 17, sub: 13, price: 20, gap: 6 },
    m: { meta: 13, name: 16, sub: 13, price: 18, gap: 4 },
    s: { meta: 12, name: 14, sub: 12, price: 16, gap: 4 },
} as const;

const CLAMP2: CSSProperties = { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' };

/** 카드 글에 필요한 상품 정보 */
export interface CardTour {
    name: string;
    duration?: string;
    packageType?: 'full' | 'value' | null;
    facts?: TourFacts;
    fare: TourFare;
}

interface Props {
    p: CardTour;
    size: CardSize;
    /** 카드 전체가 링크가 아닌 카드에서 상품명에 거는 링크 */
    link?: AnchorHTMLAttributes<HTMLAnchorElement>;
    /** 할인율(%) — 보여주던 카드에서만 넘긴다 */
    off?: number;
    stat?: ReviewStat;
    style?: CSSProperties;
}

export function TourCardInfo({ p, size, link, off = 0, stat, style }: Props) {
    const S = SIZE[size];
    const plan = packageLabel(p);
    const label: CSSProperties = { fontWeight: 700, whiteSpace: 'nowrap', color: SEED.color.gray600 };
    return (
        <div style={{ flex: '1 1 auto', display: 'flex', flexDirection: 'column', gap: S.gap, minWidth: 0, color: SEED.color.gray900, ...style }}>
            <span style={{ display: 'flex', flexWrap: 'wrap', columnGap: 8, fontSize: S.meta, lineHeight: 1.45 }}>
                {p.duration?.trim() && <span style={{ ...label, color: SEED.color.gray900 }}>{p.duration.trim()}</span>}
                {plan && <span style={p.packageType === 'full' ? { ...label, color: SEED.color.mint700 } : label}>{plan}</span>}
                {p.facts?.dayOne && <span style={label}>{DAY_ONE_LABEL}</span>}
            </span>
            <h3 style={{ margin: 0, fontSize: S.name, fontWeight: 700, lineHeight: 1.4, lineBreak: 'strict', ...CLAMP2 }}>
                {link ? <a {...link} style={{ color: 'inherit', textDecoration: 'none' }}>{p.name.trim()}</a> : p.name.trim()}
            </h3>
            {p.facts?.stay && <span style={{ fontSize: S.sub, lineHeight: 1.45, color: SEED.color.gray600 }}>{p.facts.stay}</span>}
            {/* 같은 줄 카드들의 금액 높이를 맞춘다 */}
            <span style={{ display: 'block', marginTop: 'auto', paddingTop: 2 }}><TourPrice fare={p.fare} size={S.price} small={12} off={off} /></span>
            {stat && stat.count > 0 && (
                <span style={{ fontSize: S.sub, color: SEED.color.gray600 }}>
                    ★ <strong style={{ fontFamily: `'Montserrat', ${SEED.font}`, color: SEED.color.gray900 }}>{stat.avg.toFixed(1)}</strong> ({stat.count})
                </span>
            )}
        </div>
    );
}
