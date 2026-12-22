/**
 * 1일차(도착한 날)부터 관광을 시작하는 상품의 배지 — 숙소 등급(フルパッケージ / コスパ重視)과는 따로 붙는다.
 * 문구는 여기 한 곳에서만 바꾼다. 상품에는 이 글을 태그로 넣어 두면 배지가 보인다(관리자 → 상품 → 태그).
 */
export const DAY_ONE_LABEL = '初日から観光';

export const isDayOneTour = (tags: unknown): boolean => Array.isArray(tags) && tags.some((t) => String(t).replace(/^#+/, '').trim() === DAY_ONE_LABEL);
