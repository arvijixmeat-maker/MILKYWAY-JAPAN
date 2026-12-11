import type { TourPricingOption } from '../../../types/product';
import { groupDeposit } from '../../../constants/company';

/**
 * 상품 「가격/옵션」 탭의 인원별 가격을 디자인 템플릿 가격표(price_rows) 문자열로 변환.
 * 형식은 템플릿 표와 같다: 한 줄에 한 행, `참가인수|予約金|残金|1인 합계` (| 구분).
 * 예약금은 인원과 상관없이 팀당(groupDeposit), 잔금은 팀 전체 금액 — 칸 안에 「1組」 「全員分」 을 붙인다.
 * 인원별 가격이 하나도 없으면 undefined — 템플릿에 직접 입력한 값/기본값이 그대로 쓰인다.
 */
export function priceRowsFromOptions(options: TourPricingOption[] | undefined): string | undefined {
    const yen = (n: number) => `${Math.max(0, Math.round(n)).toLocaleString('ja-JP')}¥`;
    const rows = (options ?? []).filter(
        o => o.people > 0 && o.pricePerPerson > 0,
    );
    if (rows.length === 0) return undefined;
    return [...rows]
        .sort((a, b) => a.people - b.people)
        .map(o => {
            const groupTotal = o.pricePerPerson * o.people;
            const dep = groupDeposit(groupTotal);
            return `${o.people}名様の場合|${yen(dep)}（1組）|${yen(groupTotal - dep)}（全員分）|${yen(o.pricePerPerson)}`;
        })
        .join('\n');
}
