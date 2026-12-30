/**
 * 숙소 등급은 관리자에서 한국어로 저장된다 — 일본 고객에게 보이는 곳에서는 일본어로 바꾼다.
 * 아는 등급이 아니고 한글이 남으면 빈 문자열(고객 화면에 한국어를 내보내지 않는다).
 */
export const stayTypeJa = (type?: string | null): string => {
    const t = String(type || '').trim();
    const star = t.match(/^(\d)\s*성급(\s*호텔)?$/);
    if (star) return `${star[1]}つ星ホテル`;
    const known: Record<string, string> = {
        '고급 게르': '高級ゲル', '일반 게르': '一般ゲル', '현대식 게르': 'モダンゲル', '게르': 'ゲル', '목조하우스': '木造コテージ', '호텔': 'ホテル',
    };
    return known[t] || (/[가-힣]/.test(t) ? '' : t);
};
