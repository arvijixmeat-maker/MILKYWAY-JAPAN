import { useEffect } from 'react';
import { SEED } from '../../design-system';
import { farePeople, type TourFare } from '../../lib/tourFare';
import { PRICE_ON_REQUEST, hasPrice, yenPrice } from '../home-seed/seedHome';

/** 숫자는 Montserrat, 글은 Pretendard JP(테마 페이지와 같은 id 로 한 번만 붙임) */
const NUM = `'Montserrat', ${SEED.font}`;
const useMontserrat = () => useEffect(() => {
    if (document.getElementById('mw-font-montserrat')) return;
    const l = document.createElement('link');
    l.id = 'mw-font-montserrat'; l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Montserrat:wght@500;700&display=swap';
    document.head.appendChild(l);
}, []);

/**
 * 상품 금액 두 줄: 「¥109,000〜 / 1名様(6名参加時)」 와 그 아래 작은 「2名参加の場合 ¥219,000」.
 * 폭이 좁으면 인원 글이 다음 줄로 내려가고, 줄 맨 앞에 온 「/」 는 가려진다.
 */
export function TourPrice({ fare, size, small, off = 0, end = false }: { fare: TourFare; size: number; small: number; off?: number; end?: boolean }) {
    useMontserrat();
    if (!hasPrice(fare.price)) {
        return <span style={{ fontSize: small + 1, fontWeight: 700, lineHeight: `${Math.round(size * 1.4)}px`, color: SEED.color.gray700 }}>{PRICE_ON_REQUEST}</span>;
    }
    const note = { fontSize: small, fontWeight: 400, lineHeight: 1.45, color: SEED.color.gray600, whiteSpace: 'nowrap' } as const;
    return (
        <span style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0, overflow: 'hidden', textAlign: end ? 'right' : undefined }}>
            <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: end ? 'flex-end' : undefined, marginLeft: -13 }}>
                <span style={{ paddingLeft: 13, fontFamily: NUM, fontSize: size, fontWeight: 700, lineHeight: 1.4, color: SEED.color.gray900 }}>
                    {off > 0 && <span style={{ display: 'inline-block', marginRight: 6, fontSize: size - 4, color: SEED.color.danger }}>{off}%OFF</span>}
                    <span style={{ whiteSpace: 'nowrap' }}>{yenPrice(fare.price)}<span style={{ fontFamily: SEED.font, fontSize: small, fontWeight: 400, color: SEED.color.gray600 }}>〜</span></span>
                </span>
                <span style={{ ...note, position: 'relative', paddingLeft: 13 }}>
                    <span aria-hidden="true" style={{ position: 'absolute', left: 4 }}>/</span>
                    {farePeople(fare)}
                </span>
            </span>
            {fare.two > 0 && <span style={note}>2名参加の場合 <span style={{ fontFamily: NUM, fontWeight: 500 }}>{yenPrice(fare.two)}</span></span>}
        </span>
    );
}
