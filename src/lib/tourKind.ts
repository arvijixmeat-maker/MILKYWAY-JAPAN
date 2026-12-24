import { DAY_ONE_LABEL, isDayOneTour } from './dayOneTour';

/*
 * 상품 구분 3종(강토 시안 「상품 3종 구분」, 2026-12-24). 카드 하나에 배지는 하나:
 * 태그가 現地発着ツアー인 상품은 여행 타입(관리자 → 상품 → 여행 타입)과 상관없이 local 이다.
 * 고객 화면의 이름은 여기 한 곳에서만 바꾼다.
 */
export type TourKind = 'full' | 'value' | 'local';

export const KIND_LABEL: Record<TourKind, string> = { full: 'フルパッケージ', value: 'お得パッケージ', local: DAY_ONE_LABEL };

export function tourKind(p: { packageType?: string | null; tags?: unknown }): TourKind | null {
    if (isDayOneTour(p.tags)) return 'local';
    return p.packageType === 'full' || p.packageType === 'value' ? p.packageType : null;
}

/** 「フルパッケージ」 「お得パッケージ」 「現地発着ツアー」. 구분이 없는 상품은 빈 글 */
export const kindLabel = (p: { packageType?: string | null; tags?: unknown }) => {
    const kind = tourKind(p);
    return kind ? KIND_LABEL[kind] : '';
};
