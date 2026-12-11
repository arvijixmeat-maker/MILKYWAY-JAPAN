/**
 * 매거진(여행 가이드) 글의 검색 최적화 정보 — 고객 화면 · 관리자 편집기 · 서버(첫 HTML · sitemap · API)가 같이 쓴다.
 * DOM 을 쓰지 않으므로 Cloudflare 함수에서도 그대로 돌아간다.
 *
 * 저장 칸(2026-12-11, `/api/migrate-db` 한 번 필요):
 *  - `magazines.slug`     영문 키워드 주소(`/travel-guide/<slug>`). 비면 예전처럼 ID 주소.
 *  - `magazines.seo_meta` JSON `{ title?, description?, faq?: [{ q, a }], imageAlts?: { [사진 주소]: 설명 } }`
 */

export interface MagazineFaq { q: string; a: string }
export interface MagazineSeoMeta {
    /** 검색 결과 제목(비면 글 제목). 사이트 이름 「| Milkyway Japan」 은 자동으로 붙는다. */
    title?: string;
    /** 검색 결과 설명(비면 요약 설명 → 본문 앞부분). */
    description?: string;
    /** 글 끝 「よくある質問」 + FAQPage 구조화 데이터. */
    faq?: MagazineFaq[];
    /** 사진 주소 → 일본어 설명(alt). 본문 사진 · 슬라이드 사진 · 대표 사진. */
    imageAlts?: Record<string, string>;
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export function parseSeoMeta(raw: unknown): MagazineSeoMeta {
    let v: unknown = raw;
    if (typeof raw === 'string') {
        if (!raw.trim()) return {};
        try { v = JSON.parse(raw); } catch { return {}; }
    }
    if (!v || typeof v !== 'object') return {};
    const r = v as Record<string, unknown>;
    const faq = (Array.isArray(r.faq) ? r.faq : [])
        .map((f) => {
            const x = (f && typeof f === 'object' ? f : {}) as Record<string, unknown>;
            return { q: str(x.q), a: str(x.a) };
        })
        .filter((f) => f.q && f.a);
    const imageAlts: Record<string, string> = {};
    if (r.imageAlts && typeof r.imageAlts === 'object') {
        for (const [k, val] of Object.entries(r.imageAlts as Record<string, unknown>)) {
            const alt = str(val);
            if (k && alt) imageAlts[k] = alt;
        }
    }
    const out: MagazineSeoMeta = {};
    if (str(r.title)) out.title = str(r.title);
    if (str(r.description)) out.description = str(r.description);
    if (faq.length) out.faq = faq;
    if (Object.keys(imageAlts).length) out.imageAlts = imageAlts;
    return out;
}

/** 저장할 JSON — 빈 칸은 빼고, 아무것도 없으면 null. */
export function serializeSeoMeta(meta: MagazineSeoMeta | null | undefined): string | null {
    const clean = parseSeoMeta(meta ?? {});
    return Object.keys(clean).length ? JSON.stringify(clean) : null;
}

/* ---------- 주소(slug) ---------- */

/** `/travel-guide/` 아래에서 이미 화면이 있는 이름 — 글 주소로 쓰면 그 화면이 가려진다. */
export const RESERVED_SLUGS = new Set(['list', 'magazine', 'new', 'edit', 'admin']);
export const SLUG_MAX = 80;

/** 입력을 주소 모양으로: 소문자 영문 · 숫자 · 하이픈. 일본어 · 한국어는 지운다(주소는 영문 키워드로). */
export function normalizeSlug(input: string): string {
    return String(input || '')
        .normalize('NFKC')
        .toLowerCase()
        .replace(/['’]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .replace(/-{2,}/g, '-')
        .slice(0, SLUG_MAX)
        .replace(/-+$/, '');
}

/** 저장해도 되는 주소인지. 문제가 있으면 한국어 이유(관리자 화면용), 없으면 null. */
export function slugProblem(slug: string): string | null {
    if (!slug) return null;
    if (slug !== normalizeSlug(slug)) return '주소는 영문 소문자 · 숫자 · 하이픈(-)만 쓸 수 있어요.';
    if (slug.length < 3) return '주소는 3글자 이상으로 적어 주세요.';
    if (RESERVED_SLUGS.has(slug)) return `「${slug}」는 이미 사이트 화면 주소라 쓸 수 없어요.`;
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-/.test(slug)) return '글 번호(UUID) 모양은 주소로 쓸 수 없어요.';
    return null;
}

/** 글 주소 — slug 가 있으면 slug, 없으면 ID. */
export const magazinePath = (m: { id: string; slug?: string | null }) =>
    `/travel-guide/${encodeURIComponent(m.slug || m.id)}`;

/* ---------- 본문 ---------- */

const SITE_HOSTS = '(?:https?:)?\\/\\/(?:www\\.)?mongolryokou\\.com';

/**
 * 견적 주소 바로잡기 — 매거진 글 끝 링크가 없는 주소 `/quote` 로 적혀 있었다(2026-12-11).
 * 실제 견적 화면은 `/custom-estimate`. 사이트 주소 · 상대 주소 모두 같은 화면으로.
 */
export function fixQuoteLinks(html: string): string {
    if (!html || !html.includes('quote')) return html;
    const re = new RegExp(`(href\\s*=\\s*["'])(${SITE_HOSTS})?\\/quote\\/?(?=["'?#])`, 'gi');
    return html.replace(re, (_m, pre: string, host: string | undefined) => `${pre}${host || ''}/custom-estimate`);
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };
const decode = (s: string) =>
    s.replace(/&(#x?[0-9a-f]+|[a-z]+|#39);/gi, (m, e: string) => {
        const k = e.toLowerCase();
        if (ENTITIES[k]) return ENTITIES[k];
        if (k.startsWith('#x')) return String.fromCodePoint(parseInt(k.slice(2), 16) || 32);
        if (k.startsWith('#')) return String.fromCodePoint(parseInt(k.slice(1), 10) || 32);
        return m;
    });

/**
 * 본문 HTML → 문단 글(머리글 · 문단 · 목록 줄 단위). 슬라이드 · 장소 블록의 편집기 미리보기 글은
 * `<div>` · `<span>` 안에만 있어 여기에 잡히지 않는다.
 */
export function paragraphsFromHtml(html: string): Array<{ tag: 'h2' | 'h3' | 'p' | 'li'; text: string }> {
    if (!html) return [];
    const cleaned = html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '');
    const out: Array<{ tag: 'h2' | 'h3' | 'p' | 'li'; text: string }> = [];
    const re = /<(h[1-6]|p|li|blockquote)\b[^>]*>([\s\S]*?)<\/\1>/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(cleaned))) {
        const t = decode(m[2].replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
        if (!t) continue;
        const tag = m[1].toLowerCase();
        out.push({ tag: tag === 'h1' || tag === 'h2' ? 'h2' : /^h[3-6]$/.test(tag) ? 'h3' : tag === 'li' ? 'li' : 'p', text: t });
    }
    return out;
}

/** 설명이 비었을 때 쓰는 본문 앞부분(약 120자, 문장 끝에서 자름). */
export function excerptFromHtml(html: string, max = 120): string {
    const t = paragraphsFromHtml(html).filter((p) => p.tag === 'p').map((p) => p.text).join(' ').trim();
    if (t.length <= max) return t;
    const cut = t.slice(0, max);
    const end = Math.max(cut.lastIndexOf('。'), cut.lastIndexOf('！'), cut.lastIndexOf('？'));
    return end > max * 0.5 ? cut.slice(0, end + 1) : `${cut}…`;
}

/** 본문에 나오는 사진 주소(순서대로, 중복 없음) — 일반 사진과 슬라이드 사진. */
export function imagesInHtml(html: string): Array<{ src: string; slider: boolean }> {
    const out: Array<{ src: string; slider: boolean }> = [];
    const seen = new Set<string>();
    const push = (src: string, slider: boolean) => {
        const s = decode(src.trim());
        if (!s || s.startsWith('data:') || seen.has(s)) return;
        seen.add(s);
        out.push({ src: s, slider });
    };
    const re = /<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>|\bdata-images\s*=\s*["']([^"']*)["']/gi;
    let m: RegExpExecArray | null;
    // 슬라이드 블록 안의 편집기 미리보기 <img> 는 슬라이드 사진과 같은 주소라 한 번만 나온다.
    while ((m = re.exec(html || ''))) {
        if (m[1]) push(m[1], false);
        else (m[2] || '').split(',').forEach((s) => push(s, true));
    }
    return out;
}

/** 대표 사진 · 본문 사진의 기본 설명 — 관리자가 비워 둔 사진에 쓴다. */
export const defaultImageAlt = (title: string, n?: number) =>
    `${title || 'モンゴル旅行'}${n ? ` 写真${n}` : ''}`;

/* ---------- 구조화 데이터 ---------- */

export function faqPageLd(faq: MagazineFaq[] | undefined, url: string): Record<string, unknown> | null {
    if (!faq?.length) return null;
    return {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        url,
        inLanguage: 'ja',
        mainEntity: faq.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
    };
}

/** 검색 결과 제목 — 사이트 이름 없이. */
export const seoTitleOf = (row: { title?: unknown }, meta: MagazineSeoMeta) => meta.title || str(row.title);
/** 검색 결과 설명 — 직접 적은 설명 → 요약 설명 → 본문 앞부분. */
export const seoDescriptionOf = (row: { subtitle?: unknown; description?: unknown; content?: unknown }, meta: MagazineSeoMeta) =>
    meta.description || str(row.subtitle) || str(row.description) || excerptFromHtml(typeof row.content === 'string' ? row.content : '');
