import type { CSSProperties } from 'react';

/**
 * 디자인 시안(인라인 스타일)을 값 그대로 옮기기 위한 도우미.
 * s('padding:24px;color:(gray-700)') → { padding: '24px', color: 'var(--seed-scale-color-gray-700)' }
 */
const cache = new Map<string, CSSProperties>();

export const s = (css: string): CSSProperties => {
    const hit = cache.get(css);
    if (hit) return hit;
    const out: Record<string, string> = {};
    for (const rule of css.split(';')) {
        const at = rule.indexOf(':');
        if (at < 0) continue;
        const key = rule.slice(0, at).trim().replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
        out[key] = rule.slice(at + 1).trim()
            .replace(/(^|[\s,])\(((?:gray|carrot|blue|red|yellow)-\d+)\)/g, '$1var(--seed-scale-color-$2)');
    }
    cache.set(css, out as CSSProperties);
    return out as CSSProperties;
};
