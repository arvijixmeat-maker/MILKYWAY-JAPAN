/**
 * 시안 표지의 투어 이름 · 기간 자리(보드 HTML 의 {{pn:…}} · {{pd:…}} — scripts/designs/<이름>.mjs 의 productText)에 넣을 상품 값.
 * 상품 화면(DetailParts)과 관리자 상품 편집 미리보기(DesignTemplateBlockEditor)가 DesignBlockView 의 valueOverrides 로 넘기고,
 * BoardTemplate 의 fillProduct 가 채운다.
 */
export const PRODUCT_KEYS = { has: '__product', name: '__pname', duration: '__pdur' } as const;

// 앞뒤 공백(전각 공백 포함 — \s 가 전각 공백도 잡음)
const DURATION_TAIL = /\s*([0-9０-９]+泊[0-9０-９]+日)\s*$/;

/** 상품명 끝에 「3泊4日」 을 같이 적었으면 이름 · 기간으로 나눈다(두 번 나오지 않게) */
export function splitProductTitle(name: string, duration: string): { name: string; duration: string } {
    const n = name.trim();
    const d = duration.trim();
    const m = n.match(DURATION_TAIL);
    if (!m || m.index === 0) return { name: n, duration: d };
    return { name: n.slice(0, m.index).trim(), duration: d || m[1] };
}

/** DesignBlockView 의 valueOverrides 에 더하는 값 */
export function productTitleValues(name?: string, duration?: string): Record<string, string> {
    return { [PRODUCT_KEYS.has]: '1', [PRODUCT_KEYS.name]: name ?? '', [PRODUCT_KEYS.duration]: duration ?? '' };
}
