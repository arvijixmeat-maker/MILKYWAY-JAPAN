const ORIGIN = 'https://mongolryokou.com';
const WIDTHS = [320, 480, 640, 960, 1280, 1720];

/** Only our public uploaded images use the zone's working transformation service. */
export function uploadedImagePath(src: string): string | null {
    try {
        const url = new URL(src, ORIGIN);
        if (url.origin !== ORIGIN && !url.hostname.endsWith('.milkyway-japan-axy.pages.dev')) return null;
        return url.pathname.startsWith('/api/images/') ? url.pathname : null;
    } catch { return null; }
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
