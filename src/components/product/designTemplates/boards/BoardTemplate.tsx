import { Fragment, memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import type { DesignSectionDef, DesignTemplateField, DesignTemplateProps } from '../types';
import { productImageSet, productImageUrl } from '../../../../utils/productImage';
import { cachedSceneBoards, getScene, isCustomSceneId, loadSceneBoards, sceneDayFromDefaults, useCustomScenes, type SceneDay } from '../scenes';
import { CUSTOM_SCENE_DESIGN } from '../scenes/custom';
import { routeHtml, type RouteOptions } from './routeSection';
import { PRODUCT_KEYS, splitProductTitle } from './productTitle';

/**
 * Claude 아티팩트 시안(PC 860px · 휴대폰 430px)을 scripts/import-design.mjs 가 Seed 에 맞춰 옮긴
 * 보드 HTML 을 그리는 공용 템플릿. 시안마다 boards/<이름>/ 에 pc.json · mobile.json · fields.json 이 있고,
 * registry.ts 가 makeBoardTemplate 로 묶는다.
 *
 * 보드 HTML 안의 표시:
 *   {{t:필드}} 글 · {{m:필드}} 식사 · {{a:필드}} 속성 글 · {{br:필드}} 줄바꿈 뒤 글(비면 없음) · {{lines:필드}} 줄마다 <div>
 *   {{video:필드}} 동영상(mp4 주소)
 *   <img data-wimg="필드"> 사진(비면 칸을 숨김) · data-wbox / data-wcap / data-wif = 비었을 때 숨기거나 어둡게 할 칸
 * 시안 문구 · 배치를 바꾸려면 아티팩트를 고친 뒤 스크립트를 다시 돌릴 것(JSON 을 손으로 고치지 말 것).
 */

export interface Board { id: string; section?: string; covers?: string[]; css: string; html: string }
type Variant = 'pc' | 'mobile';

export interface BoardFieldsFile {
    sectionDefs: DesignSectionDef[];
    fields: DesignTemplateField[];
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const multi = (s: string) => esc(s).replace(/\r?\n/g, '<br>');
const HINT = '<span class="wt-hint">[입력]</span>';
/** 캔버스(PC 860 · 휴대폰 430)가 화면 폭에 맞춰 줄어드므로, 사진은 화면 폭을 넘지 않게 고른다 */
const SIZES = '(max-width: 860px) 100vw, 860px';

/**
 * 표지의 투어 이름 {{pn:시안 글}} · 기간 {{pd:앞§시안 기간§뒤}} (productTitle.ts).
 * 상품 화면이면 상품명 · 기간(기간이 비면 앞뒤 꾸밈까지 숨김), 관리자 템플릿 미리보기 등 상품 값이 없으면 시안 글 그대로.
 */
function fillProduct(html: string, v: (k: string) => string): string {
    if (!html.includes('{{p')) return html;
    const t = v(PRODUCT_KEYS.has) === '1' ? splitProductTitle(v(PRODUCT_KEYS.name), v(PRODUCT_KEYS.duration)) : null;
    return html
        .replace(/\{\{pn:([\s\S]*?)\}\}/g, (_, def: string) => {
            if (!t?.name) return def;
            // 시안은 줄바꿈을 손으로 넣은 짧은 이름 + keep-all(띄어쓰기 없는 일본어는 안 꺾임) — 상품명은 구절 단위로 꺾고,
            // 시안 이름보다 훨씬 길면 조금 줄여 표지 높이 안에 들게(최대 0.6배)
            const len = (s: string) => [...s.replace(/<[^>]*>/g, '').replace(/\s/g, '')].length;
            const room = len(def) * 1.3;
            const k = len(t.name) <= room ? 1 : Math.max(0.6, Math.sqrt(room / len(t.name)));
            return `<span style="word-break:normal;word-break:auto-phrase;overflow-wrap:anywhere${k < 1 ? `;font-size:${k.toFixed(2)}em` : ''}">${multi(t.name)}</span>`;
        })
        .replace(/\{\{pd:([\s\S]*?)§([\s\S]*?)§([\s\S]*?)\}\}/g, (_, pre: string, def: string, post: string) => {
            const d = t ? esc(t.duration) : def;
            return d ? `${pre}${d}${post}` : '';
        });
}

/** 보드 HTML 의 표시를 입력값으로 채운다. editing = 관리자 미리보기(빈 칸에 안내 표시) */
function fill(html: string, v: (k: string) => string, editing: boolean, label: Map<string, string>): string {
    let out = fillProduct(html, v).replace(/\{\{(t|m|a|br|lines|video):([\w@-]+)\}\}/g, (_, kind: string, key: string) => {
        const val = v(key).trim();
        switch (kind) {
            case 'video':
                if (val) return `<video data-df="${key}" src="${esc(val)}" autoplay muted loop playsinline preload="metadata" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"></video>`;
                return editing ? `<div data-df="${key}" class="wt-ph">${esc(label.get(key) ?? '동영상')}</div>` : '';
            case 't': return val ? multi(val) : editing ? HINT : '';
            case 'm': return val ? esc(val) : editing ? HINT : '';
            case 'a': return esc(val);
            case 'br': return val ? `<br>${multi(val)}` : editing ? `<br>${HINT}` : '';
            default: {
                const items = val.split('\n').map((s) => s.trim()).filter(Boolean);
                return items.length ? items.map((s) => `<div>${esc(s)}</div>`).join('') : editing ? `<div>${HINT}</div>` : '';
            }
        }
    });
    out = out.replace(/<img data-wimg="([^"]+)"([^>]*)>/g, (_, key: string, rest: string) => {
        const src = v(key).trim();
        if (src) {
            // R2 사진(/api/images/…)은 Cloudflare 가 화면 크기 · 형식(AVIF/WebP)에 맞춰 줄여 보낸다
            const set = productImageSet(src);
            const extra = set ? ` srcset="${esc(set)}" sizes="${SIZES}"` : '';
            return `<img data-df="${key}" src="${esc(productImageUrl(src, 1280))}"${extra}${rest} loading="lazy" decoding="async">`;
        }
        if (!editing) return '';
        // 칸을 꽉 채우는 사진 자리는 칸 크기 안내, 글 옆의 작은 사진은 작은 표시
        return /position:\s*absolute/.test(rest)
            ? `<div data-df="${key}" class="wt-ph">${esc(label.get(key) ?? '사진')}</div>`
            : `<span data-df="${key}" class="wt-ph-s">사진</span>`;
    });
    // 빈 사진 칸: 글이 없는 칸은 숨기고, 글(사진 설명)이 얹힌 칸은 어두운 바탕으로 남긴다
    out = out.replace(/data-w(box|cap|if)="([^"]+)"/g, (m, kind: string, key: string) => {
        if (v(key).trim()) return m;
        if (kind === 'cap') return `${m} data-wdark=""`;
        return editing ? m : `${m} data-wempty=""`;
    });
    return out;
}

const BASE_CSS = `
.wt{font-family:var(--seed-font-family);-webkit-font-smoothing:antialiased;color:var(--seed-scale-color-gray-900)}
.wt [data-wempty]{display:none !important}
.wt [data-wdark]{background:var(--seed-scale-color-gray-800) !important}
.wt summary{list-style:none}
.wt summary::-webkit-details-marker{display:none}
.wt .wt-ph{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box;border:2px dashed var(--seed-scale-color-carrot-600);border-radius:inherit;background:var(--seed-scale-color-carrot-50);color:var(--seed-scale-color-carrot-700);font-size:17px;font-weight:700;line-height:1.4;text-align:center}
.wt .wt-ph-s{display:inline-flex;align-items:center;justify-content:center;flex:none;min-width:48px;height:36px;padding:0 6px;box-sizing:border-box;border:2px dashed var(--seed-scale-color-carrot-600);border-radius:6px;background:var(--seed-scale-color-carrot-50);color:var(--seed-scale-color-carrot-700);font-size:13px;font-weight:700}
.wt .wt-hint{padding:0 4px;border-radius:4px;background:var(--seed-scale-color-carrot-50);color:var(--seed-scale-color-carrot-700)}
`;

/** 그리는 조각 — 보드 HTML, 또는 React 로 그리는 일차 */
type Part = { html: string } | { day: SceneDay } | { route: true };
/** HTML 조각인가 (in 연산자에 따옴표 키를 쓰면 아이콘 검사가 아이콘 이름으로 오인해서 함수로) */
const isHtml = (p: Part): p is { html: string } => typeof (p as { html?: unknown }).html === 'string';
/** 지역 루트 블록 자리인가 */
const isRoutePart = (p: Part): p is { route: true } => (p as { route?: unknown }).route === true;

/**
 * 보드 HTML 조각. display: contents 라 예전(한 덩어리 innerHTML)과 같은 배치.
 * React 19 는 dangerouslySetInnerHTML 객체가 새것이면(글이 같아도) innerHTML 을 다시 넣어 사진을 모두 새로 그린다
 * — 글이 바뀔 때만 새 객체를 만든다(다시 그리면 사진이 깜빡이고 고른 sizes 가 지워짐).
 */
const HtmlPart = memo(function HtmlPart({ html }: { html: string }) {
    const inner = useMemo(() => ({ __html: html }), [html]);
    return <div style={{ display: 'contents' }} dangerouslySetInnerHTML={inner} />;
});

const DOT_ON = 'var(--seed-semantic-color-primary)';
const DOT_OFF = 'var(--seed-scale-color-gray-300)';

interface BoardsOptions {
    load: Record<Variant, () => Promise<Board[]>>;
    sectionDefs: DesignSectionDef[];
    fields: DesignTemplateField[];
    /** 일차별 일정이 시작하는 섹션 — 「日程」 탭이 이 위치로 간다 */
    itinerarySection?: string;
    /**
     * 일차를 장면으로 그리는 시안: 일정 탭에서 장면을 고르지 않은 상품에 그릴 장면 순서(시안 그대로).
     * 있으면 itinerarySection 보드 바로 뒤에 일차 장면들을 이어 그린다.
     */
    defaultScenes?: string[];
    /** 이 섹션 보드를 루트 디자인(routeSection.ts — 지도 · 관광 스팟을 일차 장면에서 자동으로)으로 바꿔 그린다 */
    route?: RouteOptions;
    /** 시안 보드 없이 일차 장면만 그린다 — 상세페이지 시안이 없는 상품의 「日程」(SceneItinerary.tsx) */
    scenesOnly?: boolean;
    /** 상품이 지역 루트 블록을 골랐을 때(renderRoute) 이 섹션 보드 대신 그 블록을 그린다 */
    routePanel?: string;
}

/**
 * 장면을 고르지 않은 일차(또는 받을 수 없는 장면)의 기본 모양 — 제목 · 요약 · DAY 상자(이동 · 식사 · 숙소) · 일정 줄.
 * 장면과 같은 입력칸(__이름)을 쓰고, 색 · 글꼴은 Seed 변수만.
 */
const G = {
    gray: (n: number) => `var(--seed-scale-color-gray-${n})`,
    primary: 'var(--seed-semantic-color-primary)',
    white: 'var(--seed-static-color-static-white)',
};
function genericDay(variant: Variant): string {
    const pc = variant === 'pc';
    const s = pc
        ? { w: 860, pad: '110px 50px 0', h2: 50, desc: 18, gap: 40, cols: '0.8fr 1.2fr', day: 34, move: 15, row: 17, title: 30, line: 18, end: 110 }
        : { w: 430, pad: '64px 20px 0', h2: 30, desc: 14, gap: 24, cols: '1fr', day: 26, move: 12, row: 14, title: 22, line: 14, end: 64 };
    const meal = (label: string, key: string) =>
        `<div style="display:flex;gap:14px;padding:5px 0;font-size:${s.row}px;line-height:1.6"><span style="flex:0 0 ${s.row * 2.6}px;font-weight:700">${label}</span><span>{{m:${key}}}</span></div>`;
    return `<div class="wtb wt-gday" style="width:${s.w}px;margin:0 auto;background:${G.white};overflow:hidden;word-break:auto-phrase;line-break:strict">
<section style="padding:${s.pad}">
<h2 style="margin:0;text-align:center;font-size:${s.h2}px;font-weight:700;letter-spacing:-0.045em">{{t:__day}}日目<span style="margin-left:${pc ? 14 : 8}px;color:${G.primary}">{{t:__title}}</span></h2>
<div data-wif="__desc" style="margin-top:${pc ? 20 : 12}px;text-align:center;font-size:${s.desc}px;line-height:1.75;color:${G.gray(600)}">{{t:__desc}}</div>
<div style="margin-top:${pc ? 48 : 28}px;display:grid;grid-template-columns:${s.cols};gap:${s.gap}px;align-items:start">
<div>
<div style="display:flex;align-items:baseline;gap:10px;padding-bottom:14px;border-bottom:1px solid ${G.gray(200)}"><span style="font-size:${s.day}px;font-weight:700;color:${G.primary}">DAY {{t:__day}}</span><span data-wif="__move" style="font-size:${s.move}px;font-weight:700;color:${G.gray(500)}">{{t:__move}}</span></div>
<div style="padding:12px 0;border-bottom:1px solid ${G.gray(200)}">${meal('朝食', '__breakfast')}${meal('昼食', '__lunch')}${meal('夕食', '__dinner')}</div>
<div data-wif="__stay" style="padding-top:14px;font-size:${s.row}px"><span style="margin-right:10px;font-size:${s.row - 3}px;font-weight:700;color:${G.gray(500)}">宿泊</span><span style="font-weight:700">{{t:__stay}}</span></div>
</div>
<div style="border-left:2px solid ${G.gray(200)};padding-left:${pc ? 28 : 18}px">
<div style="font-size:${s.title}px;font-weight:700;letter-spacing:-0.03em">{{t:__title}}</div>
<div style="margin-top:14px;display:flex;flex-direction:column;gap:4px;font-size:${s.line}px;line-height:1.7;color:${G.gray(800)}">{{lines:__lines}}</div>
</div>
</div>
</section>
<div style="height:${s.end}px"></div>
</div>`;
}

function makeBoards({ load, sectionDefs, fields, itinerarySection, defaultScenes, route, scenesOnly, routePanel }: BoardsOptions) {
    const cache: Partial<Record<Variant, Board[]>> = scenesOnly ? { pc: [], mobile: [] } : {};
    const label = new Map(fields.map((f) => [f.key, f.label]));

    return function Boards({ variant, v, editing, instances, planAnchorId, days, renderDay, renderRoute }: DesignTemplateProps & { variant: Variant }) {
        const [boards, setBoards] = useState<Board[] | undefined>(cache[variant]);
        const [, setScenesLoaded] = useState(0);
        // 직접 만든 장면(cs-…)을 쓰는 일차가 있으면 그 목록을 받은 뒤 다시 그린다
        useCustomScenes(!!days?.some((d) => isCustomSceneId(d.sceneId)));

        /* 일차 장면: 일정 탭에서 고른 일차들, 없으면 시안 기본 순서 */
        const sceneDays: SceneDay[] | null = !defaultScenes ? null : days && days.length ? days
            : defaultScenes.flatMap((id, i) => { const m = getScene(id); return m ? [sceneDayFromDefaults(m, i + 1)] : []; });
        const designs = [...new Set((sceneDays ?? []).flatMap((d) => { const m = getScene(d.sceneId); return m && m.design !== CUSTOM_SCENE_DESIGN ? [m.design] : []; }))];
        const designKey = designs.join(',');
        useEffect(() => {
            let alive = true;
            const missing = designKey ? designKey.split(',').filter((d) => !cachedSceneBoards(d, variant)) : [];
            if (missing.length) Promise.all(missing.map((d) => loadSceneBoards(d, variant))).then(() => { if (alive) setScenesLoaded((n) => n + 1); });
            return () => { alive = false; };
        }, [designKey, variant]);
        const ref = useRef<HTMLDivElement>(null);
        const openDetails = useRef<Set<number>>(new Set());

        useEffect(() => {
            if (boards) return;
            let alive = true;
            load[variant]().then((b) => {
                cache[variant] = b;
                if (alive) setBoards(b);
            });
            return () => { alive = false; };
        }, [variant, boards]);

        const shown = new Set((instances ?? sectionDefs.map((s) => ({ id: s.id, def: s.id }))).map((i) => i.def));
        const visible = (boards ?? []).filter((b) => (b.section ? shown.has(b.section) : (b.covers ?? []).some((c) => shown.has(c))));
        /**
         * 일차들 — 시안 장면은 보드 HTML, 직접 만든 장면 · 장면 없는 일차는 React(renderDay — 상세 화면이 넘겨 줌).
         * renderDay 가 없으면(관리자 템플릿 미리보기 등) 예전처럼 기본 일차 HTML.
         */
        const dayParts = (): Part[] => {
            const css = new Set<string>();
            const parts: Part[] = (sceneDays ?? []).map((d): Part => {
                const meta = getScene(d.sceneId);
                if (renderDay && (!meta || meta.design === CUSTOM_SCENE_DESIGN)) {
                    // 직접 만든 장면 목록을 아직 받는 중이면 자리만
                    if (isCustomSceneId(d.sceneId) && !meta) return { html: `<div style="min-height:${variant === 'pc' ? 900 : 700}px"></div>` };
                    return { day: d };
                }
                const sb = meta ? cachedSceneBoards(meta.design, variant)?.get(meta.id) : undefined;
                // 장면 사진: 이 템플릿의 입력칸 값, 없으면(다른 시안의 장면) 장면의 시안 사진
                const dv = (k: string) => (k.startsWith('__') ? (d.values[k.slice(2)] ?? '') : v(k) || sb?.photos?.[k] || '');
                if (meta && meta.design !== CUSTOM_SCENE_DESIGN && !sb && !cachedSceneBoards(meta.design, variant)) return { html: `<div style="min-height:${variant === 'pc' ? 900 : 700}px"></div>` };
                if (sb) {
                    css.add(sb.css);
                    let h = d.depart ? sb.html.replace(d.depart[0], d.depart[1]) : sb.html;
                    // 시안 글의 첫날 호텔 등급 — 실속형처럼 3성급이면 일정 탭의 숙소 이름으로
                    if (/^[1-5]つ星ホテル$/.test(d.values.stay)) h = h.replace('4つ星ホテルで初日の夜', `${d.values.stay}で初日の夜`);
                    return { html: fill(h, dv, !!editing, label) };
                }
                return { html: fill(genericDay(variant), dv, !!editing, label) };
            });
            return [{ html: [...css].map((c) => `<style>${c}</style>`).join('') }, ...parts];
        };
        const raw: Part[] = scenesOnly ? dayParts() : visible.flatMap((b): Part[] => {
            const starts = !!itinerarySection && (b.section === itinerarySection || (!b.section && b.covers?.[0] === itinerarySection));
            const anchor = planAnchorId && starts ? `<div id="${esc(planAnchorId)}"></div>` : '';
            // 상품이 고른 지역 루트 블록(React) — 시안의 루트 보드 대신
            if (renderRoute && routePanel && (b.section ?? b.covers?.[0]) === routePanel) {
                return [{ html: anchor }, { route: true }, ...(starts && sceneDays ? dayParts() : [])];
            }
            if (route && sceneDays && (b.section ?? b.covers?.[0]) === route.section) {
                return [{ html: `${anchor}${fill(routeHtml(variant, sceneDays, route.photoKey), v, !!editing, label)}` }];
            }
            return [{ html: `${anchor}<style>${b.css}</style>${fill(b.html, v, !!editing, label)}` }, ...(starts && sceneDays ? dayParts() : [])];
        });
        // 이어진 HTML 조각은 하나로 — React 일차 사이사이만 나뉜다
        const parts: Part[] = [];
        for (const p of raw) {
            const last = parts[parts.length - 1];
            if (isHtml(p) && last && isHtml(last)) last.html += p.html;
            else parts.push(isHtml(p) ? { html: p.html } : p);
        }
        /** 그린 내용이 바뀌었는지 — 사진 크기 · 숙소 팝업 · 슬라이더 효과가 이것으로 다시 돈다 */
        const html = parts.map((p) => (isHtml(p) ? p.html : isRoutePart(p) ? '<!--route-->' : `<!--day ${p.day.day} ${p.day.sceneId ?? ''} ${JSON.stringify(p.day.values)}-->`)).join('');

        // 관리자 미리보기: 입력할 때마다 HTML 이 새로 그려지므로, 열어 둔 숙소 팝업을 다시 연다
        useEffect(() => {
            const root = ref.current;
            if (!root) return;
            const onToggle = () => {
                const all = Array.from(root.querySelectorAll('details'));
                openDetails.current = new Set(all.flatMap((d, i) => (d.open ? [i] : [])));
            };
            root.addEventListener('toggle', onToggle, true);
            return () => root.removeEventListener('toggle', onToggle, true);
        }, [boards]);
        /**
         * 사진 크기 고르기: 보드는 화면 폭에 맞춰 줄어들고 사진 칸 크기도 제각각이라, sizes 를 「화면 전체 폭」으로 두면
         * 휴대폰의 작은 칸(약 140px)도 960〜1280px 사진(200〜400KB)을 받는다. 그리기 직후(사진을 받기 전 — 모두 lazy)
         * 칸마다 실제로 보이는 폭으로 sizes 를 바꾼다. 화면 밀도는 2배까지만 쳐서 3배 휴대폰이 큰 사진을 받지 않게.
         */
        useLayoutEffect(() => {
            const root = ref.current;
            if (!root) return;
            const density = Math.min(window.devicePixelRatio || 1, 2) / (window.devicePixelRatio || 1);
            // 이 시점에는 캔버스가 아직 줄기 전이라, 줄어들 비율(캔버스를 담는 칸의 폭 / 캔버스 폭)을 곱한다
            const fit = root.closest<HTMLElement>('[data-design-fit]')?.clientWidth || window.innerWidth;
            const shrink = Math.min(1, fit / Math.max(root.offsetWidth, 1));
            root.querySelectorAll<HTMLImageElement>('img[srcset]').forEach((img) => {
                const w = img.offsetWidth;
                if (w > 0) img.sizes = `${Math.ceil(w * shrink * density)}px`;
            });
        }, [html]);
        useLayoutEffect(() => {
            const root = ref.current;
            if (!root || openDetails.current.size === 0) return;
            root.querySelectorAll('details').forEach((d, i) => { if (openDetails.current.has(i)) d.open = true; });
        }, [html]);

        // 시안의 움직임: 루트 · 걱정 목록 등장, 특전 카드 등장, 가로 슬라이더 점
        useEffect(() => {
            const root = ref.current;
            if (!root || !html) return;
            const off: (() => void)[] = [];
            const hasIO = 'IntersectionObserver' in window;

            root.querySelectorAll<HTMLElement>('[id="route-list"],[id="route-map"],[id="worry-list"]').forEach((el) => {
                if (!hasIO) { el.classList.add('play'); return; }
                const io = new IntersectionObserver((es) => es.forEach((x) => el.classList.toggle('play', x.isIntersecting)), { threshold: 0.15 });
                io.observe(el);
                off.push(() => io.disconnect());
            });

            root.querySelectorAll<HTMLElement>('[id="perk-grid"]').forEach((pg) => {
                // 처음부터 화면 안이면 움직임 없이 그대로 둔다
                if (!hasIO || pg.getBoundingClientRect().top <= window.innerHeight * 0.9) return;
                pg.classList.add('pg-arm');
                const io = new IntersectionObserver((es) => {
                    if (es.some((x) => x.isIntersecting)) { pg.classList.add('pg-in'); io.disconnect(); }
                }, { threshold: 0.2 });
                io.observe(pg);
                off.push(() => io.disconnect());
            });

            /** 가로 슬라이더와 그 아래 점. wide = 켜진 점을 길게(식사 슬라이더) */
            const slider = (id: string, attr: string, step: (el: HTMLElement) => number, wide = false) => {
                root.querySelectorAll<HTMLElement>(`[id="${id}"]`).forEach((sl) => {
                    const board = sl.closest('.wtb') ?? root;
                    const dots = Array.from(board.querySelectorAll<HTMLElement>(`[${attr}]`));
                    const sync = () => {
                        const i = Math.round(sl.scrollLeft / Math.max(step(sl), 1));
                        dots.forEach((d) => {
                            const on = Number(d.getAttribute(attr)) === i;
                            d.style.background = on ? DOT_ON : DOT_OFF;
                            if (wide) d.style.width = on ? '18px' : '7px';
                        });
                    };
                    const clicks = dots.map((d) => {
                        const go = () => sl.scrollTo({ left: Number(d.getAttribute(attr)) * step(sl), behavior: 'smooth' });
                        d.addEventListener('click', go);
                        return () => d.removeEventListener('click', go);
                    });
                    sl.addEventListener('scroll', sync, { passive: true });
                    sync();
                    off.push(() => { sl.removeEventListener('scroll', sync); clicks.forEach((f) => f()); });
                });
            };
            // 화면은 transform 으로 축소되므로 크기는 축소 전 값(clientWidth · offsetWidth)으로 잰다
            const firstCard = (gap: number, fallback: number) => (el: HTMLElement) => ((el.firstElementChild as HTMLElement | null)?.offsetWidth ?? fallback) + gap;
            slider('special-slider', 'data-spdot', (el) => el.clientWidth);
            slider('ger-pager', 'data-gerdot', (el) => el.clientWidth);
            slider('veh-slider-d', 'data-vehdotd', firstCard(20, 380));
            slider('meal-slider', 'data-mdot', firstCard(12, 300), true);

            return () => off.forEach((f) => f());
        }, [html]);

        if (!boards) return <div style={{ minHeight: variant === 'pc' ? 1200 : 900 }} />;
        return (
            <>
                <style>{BASE_CSS}</style>
                {/* data-df-scope="" — 관리자 미리보기의 선택 표시 · 스크롤이 이 안의 data-df 를 찾는다 */}
                <div ref={ref} className="wt" data-df-scope="">
                    {parts.map((p, i) => (isHtml(p)
                        ? <HtmlPart key={`h${i}`} html={p.html} />
                        // React 일차(DayScreen)는 시안 캔버스 폭(PC 860 · 휴대폰 430)에 맞춰 스스로 그린다 — 캔버스와 같이 줄어든다
                        : isRoutePart(p) ? <Fragment key="route">{renderRoute?.(variant, v)}</Fragment>
                        : <Fragment key={`d${p.day.day}`}>{renderDay?.(p.day, variant)}</Fragment>))}
                </div>
            </>
        );
    };
}

/** 시안 하나 → PC · 휴대폰 템플릿 컴포넌트 */
export function makeBoardTemplate(opts: BoardsOptions): { pc: ComponentType<DesignTemplateProps>; mobile: ComponentType<DesignTemplateProps> } {
    const Boards = makeBoards(opts);
    const Pc = (props: DesignTemplateProps) => <Boards {...props} variant="pc" />;
    const Mobile = (props: DesignTemplateProps) => <Boards {...props} variant="mobile" />;
    return { pc: Pc, mobile: Mobile };
}
