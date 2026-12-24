/**
 * 미리보기 전용 — 병합 전에 이 파일과 부르는 곳 3곳을 지운다.
 * 여행 타입이 비어 있는 상품 5개를 풀패키지로 보여 준다. 공개할 때는 DB(products.package_type)에 저장한다.
 */
const FULL = new Set(['prod-1774837755080', 'prod-1775007433482', 'prod-1780986540559', 'prod-1775701491017', 'prod-1779090515350']);
export const previewType = <T,>(id: string, type: T): T | 'full' => type || (FULL.has(id) ? 'full' : type);
