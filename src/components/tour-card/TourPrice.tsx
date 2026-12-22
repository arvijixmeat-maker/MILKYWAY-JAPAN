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

/** 상품 금액 「¥89,000〜 1名様(6名参加時)」. 폭이 좁으면 인원 글이 다음 줄로 내려간다. 2명 등 다른 인원의 금액은 상세 화면의 가격표에 있다. */
export function TourPrice({ fare, size, small, off = 0, end = false }: { fare: TourFare; size: number; small: number; off?: number; end?: boolean }) {
    useMontserrat();
    if (!hasPrice(fare.price)) {
        return <span style={{ fontSize: small + 1, fontWeight: 700, lineHeight: `${Math.round(size * 1.4)}px`, color: SEED.color.gray700 }}>{PRICE_ON_REQUEST}</span>;
    }
    return (
        <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: end ? 'flex-end' : undefined, columnGap: 6, minWidth: 0 }}>
            <span style={{ fontFamily: NUM, fontSize: size, fontWeight: 700, lineHeight: 1.4, color: SEED.color.gray900 }}>
                {off > 0 && <span style={{ display: 'inline-block', marginRight: 6, fontSize: size - 4, color: SEED.color.danger }}>{off}%OFF</span>}
                <span style={{ whiteSpace: 'nowrap' }}>{yenPrice(fare.price)}<span style={{ fontFamily: SEED.font, fontSize: small, fontWeight: 400, color: SEED.color.gray600 }}>〜</span></span>
            </span>
            <span style={{ fontSize: small, lineHeight: 1.45, color: SEED.color.gray600, whiteSpace: 'nowrap' }}>{farePeople(fare)}</span>
        </span>
    );
}
