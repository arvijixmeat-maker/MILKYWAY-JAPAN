import { useEffect, type AnchorHTMLAttributes, type CSSProperties } from 'react';
import { SEED } from '../../design-system';
import { factItems } from '../../lib/tourFacts';
import type { HomeProduct, ReviewStat } from '../home-desktop/homeDesktopData';
import { FactLine } from './FactLine';
import { PRICE_ON_REQUEST, hasPrice, yenPrice } from '../home-seed/seedHome';

/*
 * 모든 상품 카드의 사진 아래 부분: 테마 → 상품명 → 일정 · 호텔 · 게르 등급 → 가격 → 장점 태그.
 * 홈 · 목록 · 카테고리 · 테마 · 기획전 · 상세의 비슷한 투어가 모두 이 하나를 쓴다. 숙소 등급과 장점은 lib/tourFacts.ts 가 일정표에서 읽는다.
 * 강조색은 테마 한 줄과 숙소 장점 태그에만.
 */

/** 숫자는 Montserrat, 글은 Pretendard JP(테마 페이지와 같은 id 로 한 번만 붙임) */
const NUM = `'Montserrat', ${SEED.font}`;
const useMontserrat = () => useEffect(() => {
    if (document.getElementById('mw-font-montserrat')) return;
    const l = document.createElement('link');
    l.id = 'mw-font-montserrat'; l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Montserrat:wght@500;700&display=swap';
    document.head.appendChild(l);
}, []);

/** l: PC 그리드, m: 휴대폰 2열 · 가로 줄, s: 상세 아래 작은 카드 */
export type CardSize = 'l' | 'm' | 's';
const SIZE = {
    l: { theme: 13, name: 17, fact: 13, price: 20, tag: 12, tagPad: '4px 8px', gap: 6, perks: 3 },
    m: { theme: 12, name: 15, fact: 12, price: 17, tag: 11, tagPad: '3px 6px', gap: 5, perks: 3 },
    s: { theme: 12, name: 14, fact: 12, price: 16, tag: 11, tagPad: '3px 6px', gap: 4, perks: 0 },
} as const;

const CLAMP2: CSSProperties = { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' };

const tagStyle = (size: CardSize, on: boolean): CSSProperties => ({
    padding: SIZE[size].tagPad, borderRadius: SEED.radius.small, fontSize: SIZE[size].tag, fontWeight: on ? 700 : 500, lineHeight: 1.4,
    background: on ? SEED.color.mint50 : SEED.color.gray100, color: on ? SEED.color.mint700 : SEED.color.gray700,
});

interface Props {
    p: HomeProduct;
    size: CardSize;
    /** 카드 전체가 링크가 아닌 카드에서 상품명에 거는 링크 */
    link?: AnchorHTMLAttributes<HTMLAnchorElement>;
    /** 할인율(%) — 보여주던 카드에서만 넘긴다 */
    off?: number;
    stat?: ReviewStat;
    /** 폭이 좁은 가로 줄 카드: 출발지를 빼고 회색 태그를 둘로 줄인다 */
    narrow?: boolean;
    style?: CSSProperties;
}

export function TourCardInfo({ p, size, link, off = 0, stat, narrow = size === 's', style }: Props) {
    useMontserrat();
    const S = SIZE[size];
    const f = p.facts;
    const tags = f ? [...(f.stayPerk ? [{ t: f.stayPerk, on: true }] : []), ...f.perks.slice(0, narrow ? Math.min(2, S.perks) : S.perks).map((t) => ({ t, on: false }))] : [];
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: S.gap, minWidth: 0, color: SEED.color.gray900, ...style }}>
            {f?.theme && <span style={{ fontSize: S.theme, fontWeight: 700, lineHeight: 1.45, color: SEED.color.mint700 }}>{f.theme}</span>}
            <h3 style={{ margin: 0, fontSize: S.name, fontWeight: 700, lineHeight: 1.4, lineBreak: 'strict', ...CLAMP2 }}>
                {link ? <a {...link} style={{ color: 'inherit', textDecoration: 'none' }}>{p.name.trim()}</a> : p.name.trim()}
            </h3>
            <FactLine items={[narrow ? '' : f?.departure ?? '', ...factItems(p.duration, f)]} fontSize={S.fact} />
            <span style={{ display: 'flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
                {off > 0 && <span style={{ fontFamily: NUM, fontSize: S.price - 4, fontWeight: 700, color: SEED.color.danger }}>{off}%OFF</span>}
                {hasPrice(p.price) ? (
                    <span style={{ fontFamily: NUM, fontSize: S.price, fontWeight: 700, lineHeight: 1.4 }}>
                        {yenPrice(p.price)}<span style={{ fontFamily: SEED.font, fontSize: S.fact, fontWeight: 400, color: SEED.color.gray600 }}> 〜</span>
                    </span>
                ) : <span style={{ fontSize: S.fact + 1, fontWeight: 700, lineHeight: `${Math.round(S.price * 1.4)}px`, color: SEED.color.gray700 }}>{PRICE_ON_REQUEST}</span>}
            </span>
            {tags.length > 0 && (
                <span style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 2 }}>
                    {tags.map(({ t, on }) => <span key={t} style={tagStyle(size, on)}>{t}</span>)}
                </span>
            )}
            {stat && stat.count > 0 && (
                <span style={{ fontSize: S.fact, color: SEED.color.gray600 }}>
                    <span style={{ color: SEED.color.mint700 }}>★</span> <strong style={{ fontFamily: NUM, color: SEED.color.gray900 }}>{stat.avg.toFixed(1)}</strong> ({stat.count})
                </span>
            )}
        </div>
    );
}
