import type { AnchorHTMLAttributes, CSSProperties } from 'react';
import { SEED } from '../../design-system';
import type { TourFacts } from '../../lib/tourFacts';
import type { TourFare } from '../../lib/tourFare';
import type { ReviewStat } from '../home-desktop/homeDesktopData';
import { TourLines } from './TourLines';
import { TourPrice } from './TourPrice';

/*
 * 모든 상품 카드의 글 부분: 일수 → 상품명 → 숙소 → 픽업 → 1인 금액(강토 시안 「상품 3종 구분」, 2026-12-24).
 * 여행 타입은 사진 위 배지(TourBadge)로만 보여 준다. 식사 · 체험 · 샤워 같은 나머지는 상세 화면에서.
 */

/** l: PC, m: 휴대폰, s: 상세 아래 작은 카드 */
export type CardSize = 'l' | 'm' | 's';
const SIZE = {
    l: { meta: 13, name: 16, line: 1.5, sub: 13, price: 20, above: 5, below: 8, foot: 14 },
    m: { meta: 12, name: 15, line: 1.35, sub: 12, price: 18, above: 3, below: 6, foot: 6 },
    s: { meta: 12, name: 14, line: 1.4, sub: 12, price: 16, above: 3, below: 6, foot: 6 },
} as const;

const CLAMP2: CSSProperties = { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' };

/** 카드 글에 필요한 상품 정보 */
export interface CardTour {
    name: string;
    duration?: string;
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
    return (
        <div style={{ flex: '1 1 auto', display: 'flex', flexDirection: 'column', minWidth: 0, color: SEED.color.gray900, ...style }}>
            {p.duration?.trim() && <span style={{ fontSize: S.meta, lineHeight: '16px', fontWeight: 700 }}>{p.duration.trim()}</span>}
            <h3 style={{ margin: `${S.above}px 0 ${S.below}px`, fontSize: S.name, fontWeight: 700, lineHeight: S.line, letterSpacing: '-0.04em', lineBreak: 'strict', wordBreak: 'auto-phrase', ...CLAMP2 }}>
                {link ? <a {...link} style={{ color: 'inherit', textDecoration: 'none' }}>{p.name.trim()}</a> : p.name.trim()}
            </h3>
            <TourLines facts={p.facts} fontSize={S.sub} />
            {/* 같은 줄 카드들의 금액 높이를 맞춘다 */}
            <span style={{ display: 'block', marginTop: 'auto', paddingTop: S.foot }}><TourPrice fare={p.fare} size={S.price} small={12} off={off} /></span>
            {stat && stat.count > 0 && (
                <span style={{ marginTop: 4, fontSize: S.sub, color: SEED.color.gray600 }}>
                    ★ <strong style={{ fontFamily: `'Montserrat', ${SEED.font}`, color: SEED.color.gray900 }}>{stat.avg.toFixed(1)}</strong> ({stat.count})
                </span>
            )}
        </div>
    );
}
