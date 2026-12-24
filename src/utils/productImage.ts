const ORIGIN = 'https://mongolryokou.com';
const COVERS = '/img/covers-pv/'; // 상품 대표 사진(2026-12-24, public/img) — 올린 사진처럼 보이는 크기로 줄여 받는다
const WIDTHS = [320, 480, 640, 960, 1280, 1720];

/** Only our public uploaded images use the zone's working transformation service. */
export function uploadedImagePath(src: string): string | null {
    try {
        const url = new URL(src, ORIGIN);
        if (url.origin !== ORIGIN && !url.hostname.endsWith('.milkyway-japan-axy.pages.dev')) return null;
        return url.pathname.startsWith('/api/images/') || url.pathname.startsWith(COVERS) ? url.pathname : null;
    } catch { return null; }
}

/** 상품 대표 사진에서 잘릴 때 남길 자리(object-position). 주인공이 가운데에 없는 사진만 적는다. */
const FOCUS: Record<string, string> = {
    'milkyway-ger.webp': '50% 95%', // 게르와 사람이 아래쪽
    'ger-valley.webp': '50% 85%', // 게르 줄이 아래쪽
    'yak-camp.webp': '0% 60%', // 정사각형에서 오른쪽 야크가 반만 걸리지 않게
    'camel-dunes.webp': '50% 60%',
};

export function coverFocus(src?: string): string | undefined {
    return src?.includes(COVERS) ? FOCUS[src.slice(src.lastIndexOf('/') + 1)] : undefined;
}

export function productImageUrl(src: string, width = 1280): string {
    const path = uploadedImagePath(src);
    if (!path) return src;
    const bounded = WIDTHS.find(w => w >= width) ?? WIDTHS[WIDTHS.length - 1];
    // scale-down preserves the entire image, including long artwork with text.
    return `${ORIGIN}/cdn-cgi/image/width=${bounded},quality=85,format=auto,fit=scale-down${path}`;
}

const SMALL = 160; // 동그라미 아이콘처럼 아주 작게 보이는 사진용

export function productImageSet(src: string, small = false): string | undefined {
    const path = uploadedImagePath(src);
    const tiny = path && small ? `${ORIGIN}/cdn-cgi/image/width=${SMALL},quality=85,format=auto,fit=scale-down${path} ${SMALL}w, ` : '';
    return path ? tiny + WIDTHS.map(w => `${productImageUrl(src, w)} ${w}w`).join(', ') : undefined;
}

/** 사이트에 함께 올린 사진(/img/…, 폭 1200)의 srcset. 원본보다 큰 폭은 넣지 않는다. */
export function siteImageSet(src: string, small = false): string | undefined {
    if (!/^\/img\/[\w./-]+\.(webp|jpe?g|png)$/i.test(src)) return undefined;
    return (small ? [SMALL, ...WIDTHS] : WIDTHS).filter(w => w <= 960).map(w => `${ORIGIN}/cdn-cgi/image/width=${w},quality=85,format=auto,fit=scale-down${src} ${w}w`).join(', ');
}
