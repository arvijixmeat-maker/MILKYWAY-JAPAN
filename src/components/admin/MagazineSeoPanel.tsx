import React, { useMemo } from 'react';
import { Plus, Trash2, Search, AlertTriangle } from 'lucide-react';
import APP_ROUTES from '../../../functions/lib/appRoutes.json';
import { Input, Textarea, Notice, Button } from './ui';
import {
    defaultImageAlt,
    excerptFromHtml,
    imagesInHtml,
    normalizeSlug,
    slugProblem,
    type MagazineFaq,
    type MagazineSeoMeta,
} from '../../lib/magazineSeo';

/*
 * 매거진 편집 화면 아래 「검색 노출 설정」 — 글마다 검색 결과 제목 · 설명, 영문 주소,
 * 자주 묻는 질문(FAQ), 사진 설명(alt). 비워 둔 칸은 제목 · 요약 · 본문 앞부분으로 채워진다.
 * 고객 화면은 일본어만 — 여기 적는 글은 모두 고객에게 보이므로 일본어로.
 */

const ROUTES = (APP_ROUTES as string[]).map((p) => p.split('/').filter(Boolean));
const isAppPath = (path: string) => {
    const segs = path.split('/').filter(Boolean);
    return ROUTES.some((pat) => pat.length === segs.length && pat.every((s, i) => s.startsWith(':') || s === segs[i]));
};
const HANGUL = /[가-힣]/;
const SITE = 'https://mongolryokou.com';

/** 본문 안 우리 사이트 링크 중 화면이 없는 주소(예: 예전 /quote). */
function brokenLinks(html: string): string[] {
    const out = new Set<string>();
    const re = /href\s*=\s*["']([^"']+)["']/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(html || ''))) {
        const href = m[1].trim();
        let path = '';
        if (href.startsWith('/') && !href.startsWith('//')) path = href;
        else {
            const host = href.match(/^(?:https?:)?\/\/(?:www\.)?mongolryokou\.com(\/[^?#]*)?/i);
            if (host) path = host[1] || '/';
        }
        if (!path) continue;
        path = path.split(/[?#]/)[0];
        try { path = decodeURIComponent(path); } catch { /* keep */ }
        if (path !== '/' && !isAppPath(path)) out.add(href);
    }
    return [...out];
}

interface Props {
    /** 저장된 글이면 ID (새 글은 저장 때 정해짐) */
    id?: string;
    title: string;
    subtitle: string;
    content: string;
    thumbnail: string;
    slug: string;
    seo: MagazineSeoMeta;
    onSlug: (slug: string) => void;
    onSeo: (seo: MagazineSeoMeta) => void;
}

const counter = (n: number, good: [number, number]) => (
    <span style={{ color: n > good[1] ? 'var(--mw-error-text)' : 'var(--text-secondary)' }}>{n}자 (권장 {good[0]}~{good[1]}자)</span>
);

export const MagazineSeoPanel: React.FC<Props> = ({ id, title, subtitle, content, thumbnail, slug, seo, onSlug, onSeo }) => {
    const images = useMemo(() => {
        const list = imagesInHtml(content);
        if (thumbnail && !list.some((i) => i.src === thumbnail)) list.unshift({ src: thumbnail, slider: false });
        return list;
    }, [content, thumbnail]);
    const links = useMemo(() => brokenLinks(content), [content]);
    const faq = seo.faq || [];
    const alts = seo.imageAlts || {};
    const set = (patch: Partial<MagazineSeoMeta>) => onSeo({ ...seo, ...patch });
    const setFaq = (next: MagazineFaq[]) => set({ faq: next });
    const setAlt = (src: string, v: string) => {
        const next = { ...alts };
        if (v) next[src] = v; else delete next[src];
        set({ imageAlts: next });
    };

    const titleOut = seo.title || title;
    const descOut = seo.description || subtitle || excerptFromHtml(content);
    const slugErr = slugProblem(slug);
    const url = `${SITE}/travel-guide/${slug && !slugErr ? slug : id || '(저장 후 ID)'}`;
    const korean = [seo.title, seo.description, ...faq.flatMap((f) => [f.q, f.a]), ...Object.values(alts)].some((t) => t && HANGUL.test(t));

    return (
        <div className="card" style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div>
                <h3 className="sec-head" style={{ marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}><Search size={16} strokeWidth={1.8} />검색 노출 설정</h3>
                <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>비워 둔 칸은 제목 · 요약 · 본문으로 자동으로 채워집니다. 고객에게 보이는 글이라 일본어로 적어 주세요.</p>
            </div>

            {links.length > 0 && (
                <Notice error icon={<AlertTriangle size={16} />}>
                    본문에 없는 페이지로 가는 링크가 있어요: {links.join(', ')} — 견적 링크는 /custom-estimate 로 바꿔 주세요. (예전 /quote 링크는 저장할 때 자동으로 고쳐집니다.)
                </Notice>
            )}
            {korean && <Notice error>검색 설정에 한글이 있어요. 고객 화면에 그대로 보이니 일본어로 바꿔 주세요.</Notice>}

            {/* 검색 결과 미리보기 */}
            <div style={{ padding: '14px 16px', borderRadius: 8, background: 'var(--mw-gray-50)' }}>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', wordBreak: 'break-all' }}>{url}</div>
                <div style={{ fontSize: 17, color: 'var(--mw-green-700)', margin: '4px 0', fontWeight: 600 }}>{titleOut || '(제목)'} | Milkyway Japan</div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{descOut || '(설명)'}</div>
            </div>

            <Input
                label="영문 주소 (slug)"
                value={slug}
                onChange={(e) => onSlug(e.target.value)}
                onBlur={(e) => onSlug(normalizeSlug(e.target.value))}
                placeholder="mongolia-gobi-desert-tour-guide"
                error={slugErr || undefined}
                hint="영문 소문자 · 숫자 · 하이픈. 비우면 ID 주소를 씁니다. ID 주소로 들어온 사람은 이 주소로 자동 이동합니다. 한 번 정한 영문 주소를 다시 바꾸면 이전 영문 주소는 연결되지 않아요."
            />

            <Input
                label="검색 결과 제목"
                value={seo.title || ''}
                onChange={(e) => set({ title: e.target.value })}
                placeholder={title || '글 제목이 쓰입니다'}
                hint={undefined}
            />
            <div style={{ marginTop: -12, fontSize: 12 }}>{counter(titleOut.length, [20, 35])}</div>

            <Textarea
                label="검색 결과 설명"
                rows={3}
                value={seo.description || ''}
                onChange={(e) => set({ description: e.target.value })}
                placeholder={subtitle || excerptFromHtml(content) || '요약 또는 본문 앞부분이 쓰입니다'}
            />
            <div style={{ marginTop: -12, fontSize: 12 }}>{counter(descOut.length, [70, 120])}</div>

            <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)' }}>자주 묻는 질문 (FAQ) — 글 아래 「よくある質問」으로 보이고 검색엔진에도 전달됩니다</span>
                    <Button size="sm" icon={<Plus size={14} />} onClick={() => setFaq([...faq, { q: '', a: '' }])}>질문 추가</Button>
                </div>
                {faq.length === 0 && <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>아직 없어요.</p>}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {faq.map((f, i) => (
                        <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                                <Input aria-label={`질문 ${i + 1}`} value={f.q} placeholder="質問（例：ゴビ砂漠のベストシーズンは？）"
                                    onChange={(e) => setFaq(faq.map((x, k) => (k === i ? { ...x, q: e.target.value } : x)))} />
                                <Textarea aria-label={`답변 ${i + 1}`} rows={2} value={f.a} placeholder="回答"
                                    onChange={(e) => setFaq(faq.map((x, k) => (k === i ? { ...x, a: e.target.value } : x)))} />
                            </div>
                            <Button size="sm" variant="link" iconOnly icon={<Trash2 size={14} />} aria-label={`질문 ${i + 1} 삭제`} onClick={() => setFaq(faq.filter((_, k) => k !== i))} />
                        </div>
                    ))}
                </div>
            </div>

            <div>
                <span style={{ display: 'block', fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 8 }}>사진 설명 (alt) — 비우면 「{defaultImageAlt(title, 1)}」처럼 자동</span>
                {images.length === 0 && <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>본문에 사진이 없어요.</p>}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {images.map((img, i) => (
                        <div key={img.src} style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                            <img src={img.src} alt="" style={{ width: 56, height: 40, objectFit: 'cover', borderRadius: 4, flex: 'none', background: 'var(--mw-gray-100)' }} />
                            <div style={{ flex: 1, minWidth: 0 }}>
                                <Input
                                    aria-label={`사진 ${i + 1} 설명`}
                                    value={alts[img.src] || ''}
                                    placeholder={`${img.src === thumbnail ? '대표 사진 · ' : img.slider ? '슬라이드 · ' : ''}${defaultImageAlt(title, i + 1)}`}
                                    onChange={(e) => setAlt(img.src, e.target.value)}
                                />
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};
