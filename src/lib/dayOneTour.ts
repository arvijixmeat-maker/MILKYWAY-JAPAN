/**
 * 1일차 아침에 가이드가 고객 숙소나 공항(오전 8~10시 도착편)에서 만나 바로 투어를 시작하는 상품의 배지 — 숙소 등급(여행 타입)보다 먼저다(lib/tourKind.ts).
 * 문구는 여기 한 곳에서만 바꾼다. 상품에는 이 글을 태그로 넣어 두면 배지가 보인다(관리자 → 상품 → 태그).
 */
export const DAY_ONE_LABEL = '現地発着ツアー';
/** 배지 아래에 붙는 한 줄 */
export const DAY_ONE_NOTE = '1日目の朝、ご滞在先（9〜10時）または空港（8〜10時着の便）で合流';
/** 테마 페이지에서 이 상품들 위에 붙는 설명 */
export const DAY_ONE_INTRO = ['初日のホテル泊がなく、朝に合流してそのまま出発するツアーです。', 'ご滞在先へは朝9〜10時にお迎え、朝8〜10時着の便なら空港で合流します。'];

export const isDayOneTour = (tags: unknown): boolean => Array.isArray(tags) && tags.some((t) => String(t).replace(/^#+/, '').trim() === DAY_ONE_LABEL);
