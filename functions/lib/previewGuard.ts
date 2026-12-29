import type { Context, Next } from 'hono';

/**
 * 브랜치 미리보기(<브랜치>.milkyway-japan-axy.pages.dev)는 실제 운영 DB 를 그대로 쓴다.
 * 돈 · 서명 · 영수증이 걸린 정산 화면은 미리보기에서 눌러 봐도 실제 예약에 저장되지 않게 쓰기를 막는다(읽기는 그대로).
 */
const PREVIEW_HOST = /^[a-z0-9-]+\.milkyway-japan-axy\.pages\.dev$/i;
export const isPreviewHost = (c: Context) => PREVIEW_HOST.test(new URL(c.req.url).hostname);

export const blockPreviewWrites = (message: string) => async (c: Context, next: Next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(c.req.method) && isPreviewHost(c)) return c.json({ error: message, previewOnly: true }, 403);
    await next();
};
