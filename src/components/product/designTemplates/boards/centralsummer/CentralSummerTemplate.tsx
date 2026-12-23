import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import type { DesignTemplateProps } from '../../types';
import { productImageSet, productImageUrl } from '../../../../../utils/productImage';
import { PRODUCT_KEYS, splitProductTitle } from '../productTitle';
import { centralFacts, courseLead, courseMap, courseOpening, placeCards, placesTitle, type CentralFacts } from './facts';
import { startMotion } from './motion';
import fieldsFile from './fields.json';

/**
 * 중앙몽골 공통 상세페이지 — 아티팩트 「중앙몽골 공통 상세페이지」 일본어 페이지(PC 860px · 휴대폰 430px)를 그대로 옮긴 것.
 * pc.json · mobile.json 의 배치 · 색 · 글씨는 시안 그대로이고, 상품마다 달라지는 자리만 {{이름}} 으로 비워
 * 상품명 · 기간과 「일정」 탭의 일차에서 채운다(facts.ts).
 *   <!--gen-->…<!--/gen--> = 일반 게르에서 자는 날이 있는 상품에만 보이는 칸
 *   <img data-wimg="칸"> = 관리자에서 바꿀 수 있는 사진(fields.json)
 */
type Variant = 'pc' | 'mobile';
interface Parts { row: string; rowGap: number; big: string; small: string; pairOpen: string }
interface File { css: string; sections: { id: string; board: number; html: string }[]; parts: Parts }

const LOAD: Record<Variant, () => Promise<File>> = {
    pc: () => import('./pc.json').then((m) => m.default as unknown as File),
    mobile: () => import('./mobile.json').then((m) => m.default as unknown as File),
};
const cache: Partial<Record<Variant, File>> = {};
/** 사이트에 같이 올린 사진: 주소 → [폭, 높이, 만들어 둔 폭들] */
const PHOTOS = fieldsFile.photos as unknown as Record<string, [number, number, number[]]>;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const put = (html: string, values: Record<string, string>) => html.replace(/\{\{(\w+)\}\}/g, (m, k: string) => values[k] ?? m);
const cut = (html: string, name: string, keep: boolean) => {
    const re = new RegExp(`<!--${name}-->([\\s\\S]*?)<!--/${name}-->`, 'g');
    return html.replace(re, keep ? '$1' : '');
};

/** 표지 이름은 시안처럼 「満喫ツアー」 앞에서 꺾는다 */
function coverTitle(name: string, duration: string): string {
    const long = [...name].length > 16;
    const lines = esc(name).replace(/(.{3,})(満喫ツアー)$/, '$1<br>$2');
    return `<span${long ? ' style="font-size:.72em"' : ''}>${lines}</span>${duration ? `<br><span style="color:#3FF2CB">${esc(duration)}</span>` : ''}`;
}

function courseRows(f: CentralFacts, { row, rowGap }: Parts): string {
    return f.days.map((d, i) => put(cut(cut(row, 'line', i < f.days.length - 1), 'stay', !!d.stay), {
        n: String(d.n), title: esc(d.title), text: esc(d.text), stay: esc(d.stay), img: d.img, pos: d.pos,
        mo: String(i * 90), mt: String(i ? rowGap : 0),
        // 시안: 5일이 10초에 한 바퀴 — 하루 2초
        delay: String(i * 2), cycle: String(f.days.length * 2),
    })).join('');
}

/** 여행지 — 큰 사진 1칸 · 작은 사진 2칸을 번갈아(시안 배치) */
function placeGrid(f: CentralFacts, p: Parts): string {
    const cards = placeCards(f).map((c) => ({ ...c, title: esc(c.title), text: esc(c.text) }));
    let out = '';
    for (let i = 0; i < cards.length;) {
        const pair = i % 3 === 1 && cards.length - i >= 2;
        if (pair) {
            out += `${p.pairOpen}${put(p.small, { ...cards[i], mo: '0' })}${put(p.small, { ...cards[i + 1], mo: '150' })}</div>`;
            i += 2;
        } else {
            out += put(p.big, { ...cards[i] });
            i += 1;
        }
    }
    return out;
}

function photos(html: string, v: (k: string) => string): string {
    return html.replace(/<img data-wimg="([^"]+)"/g, (_, key: string) => {
        const src = v(key).trim();
        if (!src) return `<img data-df="${key}" hidden`;
        const own = PHOTOS[src];
        const set = own
            ? own[2].map((w) => `${src.replace(/-\d+\.webp$/, `-${w}.webp`)} ${w}w`).join(', ')
            : productImageSet(src);
        const size = own ? ` data-ratio="${(own[0] / own[1]).toFixed(3)}"` : '';
        return `<img data-df="${key}" loading="lazy" decoding="async"${size}${set ? ` srcset="${esc(set)}" sizes="(max-width: 860px) 100vw, 860px"` : ''} src="${esc(productImageUrl(src, 960))}"`;
    });
}

/*
 * 시안은 기본 스타일을 지우는 규칙(Tailwind) 없이 그려졌다 — 칸 크기 계산 · 줄 높이를 시안 쪽으로 되돌린다.
 */
const BASE_CSS = `
.csn{line-height:normal;text-align:left;-webkit-font-smoothing:antialiased;-webkit-text-size-adjust:100%}
.csn div,.csn section,.csn p,.csn h2,.csn h3,.csn span,.csn b,.csn img,.csn svg{box-sizing:content-box}
.csn svg{display:inline;vertical-align:baseline}
.csn img{display:inline;vertical-align:baseline;max-width:none}
.csn button{line-height:normal}
.csn b{font-weight:bold}
.csn img[hidden]{display:none!important}
.csn .csn-lead{text-wrap:balance}
`;

const MONTSERRAT = 'design-tpl-montserrat';
function useMontserrat() {
    useEffect(() => {
        if (document.getElementById(MONTSERRAT)) return;
        const l = document.createElement('link');
        l.id = MONTSERRAT;
        l.rel = 'stylesheet';
        l.href = 'https://fonts.googleapis.com/css2?family=Montserrat:wght@700..900&display=swap';
        document.head.appendChild(l);
    }, []);
}

function CentralSummer({ variant, v, instances, days }: DesignTemplateProps & { variant: Variant }) {
    useMontserrat();
    const [file, setFile] = useState<File | undefined>(cache[variant]);
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        let alive = true;
        if (cache[variant]) { setFile(cache[variant]); return; }
        LOAD[variant]().then((f) => {
            cache[variant] = f;
            if (alive) setFile(f);
        });
        return () => { alive = false; };
    }, [variant]);

    const facts = useMemo(() => centralFacts(days), [days]);
    const shown = instances ? instances.map((i) => i.def) : null;
    let html = '';
    if (file) {
        const own = v(PRODUCT_KEYS.has) === '1' ? splitProductTitle(v(PRODUCT_KEYS.name), v(PRODUCT_KEYS.duration)) : null;
        const name = own?.name || '銀河砂漠＆温泉満喫ツアー';
        const duration = own ? own.duration : '4泊5日';
        const values: Record<string, string> = {
            cover_title: coverTitle(name, duration),
            gen_days: facts.general,
            lux_days: facts.luxury,
            tab_cols: facts.general ? '1fr 1fr' : '1fr',
            course_title: [courseOpening(facts), name].filter(Boolean).map(esc).join('<br>'),
            course_lead: courseLead(facts).filter(Boolean).map((s) => `<span class="csn-lead" style="display:block">${esc(s)}</span>`).join(''),
            cover_alt: esc(name),
            map_label: esc(`${name}${duration}のルートマップ`),
            map: courseMap(facts, variant),
            days: courseRows(facts, file.parts),
            places_title: esc(placesTitle(facts)),
            places: placeGrid(facts, file.parts),
        };
        html = file.sections.filter((s) => !shown || shown.includes(s.id))
            .map((s) => `<div class="csn${s.board}">${put(cut(s.html, 'gen', !!facts.general), values)}</div>`).join('');
        html = photos(html, v);
    }
    const inner = useMemo(() => ({ __html: html }), [html]);

    /* 사진을 받기 전에(모두 lazy) 칸마다 실제로 보이는 폭으로 sizes 를 — 휴대폰이 큰 사진을 받지 않게(BoardTemplate 과 같은 방식) */
    useLayoutEffect(() => {
        const root = ref.current;
        if (!root) return;
        const density = Math.min(window.devicePixelRatio || 1, 2) / (window.devicePixelRatio || 1);
        const fit = root.closest<HTMLElement>('[data-design-fit]')?.clientWidth || window.innerWidth;
        const shrink = Math.min(1, fit / Math.max(root.offsetWidth, 1));
        root.querySelectorAll<HTMLImageElement>('img[srcset]').forEach((img) => {
            // object-fit: cover 라 세로가 긴 칸은 높이에 맞춘 폭이 필요하다
            const ratio = Number(img.dataset.ratio) || 0;
            const w = Math.max(img.offsetWidth, img.offsetHeight * ratio);
            if (w > 0) img.sizes = `${Math.ceil(w * shrink * density)}px`;
        });
    }, [html]);
    useEffect(() => (html && ref.current ? startMotion(ref.current) : undefined), [html]);

    // 보드를 받는 동안 자리 — 앞(일정 전) · 뒤(일정 후) 묶음의 대략 높이
    if (!file) {
        const head = !shown || shown.includes('표지');
        return <div style={{ minHeight: variant === 'pc' ? (head ? 17600 : 10700) : (head ? 9800 : 5800), background: '#EFEFED' }} />;
    }
    return (
        <>
            <style>{BASE_CSS + file.css}</style>
            {/* data-df-scope="" — 관리자 미리보기의 선택 표시가 이 안의 data-df 를 찾는다 */}
            <div
                ref={ref}
                className="csn"
                lang="ja"
                data-df-scope=""
                style={{ width: variant === 'pc' ? 860 : 430, margin: '0 auto', background: '#EFEFED', color: '#111315', overflow: 'hidden', wordBreak: 'auto-phrase' as never, lineBreak: 'strict', fontFamily: "'Pretendard JP Variable','Pretendard JP',-apple-system,sans-serif" }}
                dangerouslySetInnerHTML={inner}
            />
        </>
    );
}

export const CentralSummerPc: ComponentType<DesignTemplateProps> = (props) => <CentralSummer {...props} variant="pc" />;
export const CentralSummerMobile: ComponentType<DesignTemplateProps> = (props) => <CentralSummer {...props} variant="mobile" />;
