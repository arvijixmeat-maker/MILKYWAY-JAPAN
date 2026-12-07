import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { DesignTemplateProps } from '../types';
import { productImageUrl } from '../../../../utils/productImage';
import { winterFields, winterSectionDefs } from './winterFields';

/**
 * 「冬の中央モンゴル 4泊5日」 — Claude 아티팩트 시안(PC 860px · 휴대폰 430px)을
 * scripts/import-winter-design.mjs 가 Seed 에 맞춰 옮긴 보드 HTML 을 그린다.
 *
 * 보드 HTML 안의 표시:
 *   {{t:필드}} 글 · {{m:필드}} 식사 · {{a:필드}} 속성 글 · {{br:필드}} 줄바꿈 뒤 글(비면 없음) · {{lines:필드}} 줄마다 <div>
 *   {{video:필드}} 동영상(mp4 주소)
 *   <img data-wimg="필드"> 사진(비면 칸을 숨김) · data-wbox / data-wcap / data-wif = 비었을 때 숨기거나 어둡게 할 칸
 * 시안 문구 · 배치를 바꾸려면 아티팩트를 고친 뒤 스크립트를 다시 돌릴 것(JSON 을 손으로 고치지 말 것).
 */

interface Board { id: string; section?: string; covers?: string[]; css: string; html: string }
type Variant = 'pc' | 'mobile';

/** 일차별 일정이 시작하는 섹션 — 「日程」 탭이 이 위치로 간다 */
export const WINTER_ITINERARY_SECTION = '08 1일차';

const cache: Partial<Record<Variant, Board[]>> = {};
const load: Record<Variant, () => Promise<Board[]>> = {
    pc: () => import('./winterBoards.pc.json').then((m) => m.default as Board[]),
    mobile: () => import('./winterBoards.mobile.json').then((m) => m.default as Board[]),
};

const LABEL = new Map(winterFields.map((f) => [f.key, f.label]));
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const multi = (s: string) => esc(s).replace(/\r?\n/g, '<br>');
const HINT = '<span class="wt-hint">[입력]</span>';

/** 보드 HTML 의 표시를 입력값으로 채운다. editing = 관리자 미리보기(빈 칸에 안내 표시) */
function fill(html: string, v: (k: string) => string, editing: boolean): string {
    let out = html.replace(/\{\{(t|m|a|br|lines|video):([\w@-]+)\}\}/g, (_, kind: string, key: string) => {
        const val = v(key).trim();
        switch (kind) {
            case 'video':
                if (val) return `<video data-df="${key}" src="${esc(val)}" autoplay muted loop playsinline preload="metadata" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"></video>`;
                return editing ? `<div data-df="${key}" class="wt-ph">${esc(LABEL.get(key) ?? '동영상')}</div>` : '';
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
        if (src) return `<img data-df="${key}" src="${esc(productImageUrl(src, 1280))}"${rest} loading="lazy" decoding="async">`;
        if (!editing) return '';
        // 칸을 꽉 채우는 사진 자리는 칸 크기 안내, 글 옆의 작은 사진은 작은 표시
        return /position:\s*absolute/.test(rest)
            ? `<div data-df="${key}" class="wt-ph">${esc(LABEL.get(key) ?? '사진')}</div>`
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

const DOT_ON = 'var(--seed-semantic-color-primary)';
const DOT_OFF = 'var(--seed-scale-color-gray-300)';

function WinterBoards({ variant, v, editing, instances, planAnchorId }: DesignTemplateProps & { variant: Variant }) {
    const [boards, setBoards] = useState<Board[] | undefined>(cache[variant]);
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

    const shown = new Set((instances ?? winterSectionDefs.map((s) => ({ id: s.id, def: s.id }))).map((i) => i.def));
    const visible = (boards ?? []).filter((b) => (b.section ? shown.has(b.section) : (b.covers ?? []).some((c) => shown.has(c))));
    const html = visible.map((b) => {
        const starts = b.section === WINTER_ITINERARY_SECTION || (!b.section && b.covers?.[0] === WINTER_ITINERARY_SECTION);
        const anchor = planAnchorId && starts ? `<div id="${esc(planAnchorId)}"></div>` : '';
        return `${anchor}<style>${b.css}</style>${fill(b.html, v, !!editing)}`;
    }).join('');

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

        const slider = (id: string, attr: string, step: (el: HTMLElement) => number) => {
            root.querySelectorAll<HTMLElement>(`[id="${id}"]`).forEach((sl) => {
                const board = sl.closest('.wtb') ?? root;
                const dots = Array.from(board.querySelectorAll<HTMLElement>(`[${attr}]`));
                const sync = () => {
                    const i = Math.round(sl.scrollLeft / Math.max(step(sl), 1));
                    dots.forEach((d) => { d.style.background = Number(d.getAttribute(attr)) === i ? DOT_ON : DOT_OFF; });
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
        slider('special-slider', 'data-spdot', (el) => el.clientWidth);
        slider('ger-pager', 'data-gerdot', (el) => el.clientWidth);
        slider('veh-slider-d', 'data-vehdotd', (el) => ((el.firstElementChild as HTMLElement | null)?.offsetWidth ?? 380) + 20);

        return () => off.forEach((f) => f());
    }, [html]);

    if (!boards) return <div style={{ minHeight: variant === 'pc' ? 1200 : 900 }} />;
    return (
        <>
            <style>{BASE_CSS}</style>
            {/* data-df-scope="" — 관리자 미리보기의 선택 표시 · 스크롤이 이 안의 data-df 를 찾는다 */}
            <div ref={ref} className="wt" data-df-scope="" dangerouslySetInnerHTML={{ __html: html }} />
        </>
    );
}

export function WinterTemplate(props: DesignTemplateProps) {
    return <WinterBoards {...props} variant="pc" />;
}

export function WinterMobileTemplate(props: DesignTemplateProps) {
    return <WinterBoards {...props} variant="mobile" />;
}
