import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import type { DesignTemplateProps } from '../../types';
import type { SceneDay } from '../../scenes/types';
import { productImageSet, productImageUrl } from '../../../../../utils/productImage';
import { PRODUCT_KEYS, splitProductTitle } from '../productTitle';
import { centralFacts, courseLead, courseMap, courseOpening, placeCards, placesTitle, type CourseDay, type PlaceCard } from './facts';
import { BASE_ACTIVITIES, PLAIN_CARD, PLAIN_GAP, PLAIN_ROW, regionMap, regionView, type RegionId, type RegionView } from './regions';
import { rideBig, ridingMap, ridingView } from '../riding/riding';
import { startMotion } from './motion';
import fieldsFile from './fields.json';
import regionPhotos from './regionPhotos.json';
import ridingFile from '../riding/fields.json';

/**
 * 중앙몽골 공통 상세페이지 — 아티팩트 「중앙몽골 공통 상세페이지」 일본어 페이지(PC 860px · 휴대폰 430px)를 그대로 옮긴 것.
 * pc.json · mobile.json 의 배치 · 색 · 글씨는 시안 그대로이고, 상품마다 달라지는 자리만 {{이름}} 으로 비워
 * 상품명 · 기간과 「일정」 탭의 일차에서 채운다(facts.ts).
 *   <!--gen-->…<!--/gen--> = 일반 게르에서 자는 날이 있는 상품에만 보이는 칸 (<!--lux--> 고급 게르 · <!--hotel--> 첫날 호텔도 같은 방식 — 중앙몽골은 늘 보임)
 * 고비사막 · 홉스굴도 같은 보드를 쓴다 — 글 · 사진 · 지도만 regions.ts 로 바꾼다.
 * 승마는 승마 시안의 보드(boards/riding)를 같은 방식으로 그린다.
 *   <img data-wimg="칸"> = 관리자에서 바꿀 수 있는 사진(fields.json)
 */
type Variant = 'pc' | 'mobile';
interface Parts { row: string; rowGap: number; big: string; small: string; pairOpen: string; ride?: string }
type BoardSet = 'central' | 'riding';
interface File { css: string; sections: { id: string; board: number; html: string }[]; parts: Parts }

const LOAD: Record<BoardSet, Record<Variant, () => Promise<File>>> = {
    central: {
        pc: () => import('./pc.json').then((m) => m.default as unknown as File),
        mobile: () => import('./mobile.json').then((m) => m.default as unknown as File),
    },
    riding: {
        pc: () => import('../riding/pc.json').then((m) => m.default as unknown as File),
        mobile: () => import('../riding/mobile.json').then((m) => m.default as unknown as File),
    },
};
const cache: Record<BoardSet, Partial<Record<Variant, File>>> = { central: {}, riding: {} };
/** 사이트에 같이 올린 사진: 주소 → [폭, 높이, 만들어 둔 폭들] */
const PHOTOS = { ...fieldsFile.photos, ...regionPhotos.photos, ...ridingFile.photos } as unknown as Record<string, [number, number, number[]]>;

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

/** 지역 상품 이름은 시안처럼 두 줄로(「フブスグル湖＆」 「温泉・火山湖ツアー」) — 가장 긴 줄이 표지 폭에 들게 줄인다 */
function regionTitle(name: string, duration: string): string {
    const lines = name.replace(/(湖[＆と])(.)/, '$1\n$2').replace(/^(ゴビ砂漠)\s*(.+)$/, '$1\n$2').replace(/^(モンゴル・)(.+)$/, '$1\n$2').replace(/^(モンゴル)(乗馬旅行)$/, '$1\n$2').split(/\n|\s+/).filter(Boolean);
    const size = Math.min(1, 8 / Math.max(...lines.map((l) => [...l].length)));
    return `<span${size < 1 ? ` style="font-size:${size.toFixed(2)}em"` : ''}>${lines.map(esc).join('<br>')}</span>${duration ? `<br><span style="color:#3FF2CB">${esc(duration)}</span>` : ''}`;
}

function courseRows(days: CourseDay[], { row, rowGap }: Parts): string {
    return days.map((d, i) => put(cut(cut(row, 'line', i < days.length - 1), 'stay', !!d.stay), {
        n: String(d.n), title: esc(d.title), text: esc(d.text), stay: esc(d.stay), img: d.img, pos: d.pos,
        mo: String(i * 90), mt: String(i ? rowGap : 0),
        // 시안: 5일이 10초에 한 바퀴 — 하루 2초
        delay: String(i * 2), cycle: String(days.length * 2),
    })).join('');
}

/** 여행지 — 큰 사진 1칸 · 작은 사진 2칸을 번갈아(시안 배치) */
function placeGrid(list: PlaceCard[], p: Parts): string {
    const cards = list.map((c) => ({ ...c, title: esc(c.title), text: esc(c.text) }));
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

/** 승마 — 승마 시안의 보드에 상품 일정에 맞춘 글 · 카드 · 지도를 채운다 */
function ridingHtml(file: File, days: SceneDay[] | null | undefined, name: string, duration: string, variant: Variant, shown: string[] | null): string {
    const view = ridingView(days);
    const own = duration || `${view.days.length - 1}泊${view.days.length}日`;
    const values: Record<string, string> = {
        ...view.values,
        cover_title: regionTitle(name, own),
        cover_alt: esc(name),
        // 강을 내려다보는 말 사진(지금 파는 4泊5日)은 시안처럼 아래쪽에 맞춘다
        // 初級 4泊5日 · 中級 표지는 말 탄 사람이 왼쪽에 있다
        cover_pos: name === SAMPLE_NAME.riding ? '50% 100%' : name.startsWith('初級 草原乗馬') ? '30% 85%' : name.startsWith('中級') ? '34% 85%' : '50% 85%',
        rides: view.rides.map((r) => put(file.parts.ride!, { ...r, n: String(r.n), big: rideBig(r.big) })).join(''),
        course_title: `${esc(name)}<br>${esc(own)}`,
        map_label: esc(`${name}${own}のルートマップ`),
        map: ridingMap(view, variant),
        days: courseRows(view.days, file.parts),
        places: placeGrid(view.places, file.parts),
    };
    return file.sections.filter((s) => !shown || shown.includes(s.id)).map((s) => `<div class="csn${s.board}">${put(s.html, values)}</div>`).join('');
}

const swapAll = (html: string, list: [string, string][]) => list.reduce((h, [a, b]) => h.split(a).join(b), html);

/** 중앙몽골 보드 한 섹션 → 지역 섹션(글 · 사진 칸 · 체험 · 지도 바탕) */
function regionSection(id: string, source: string, r: RegionView, variant: Variant): string {
    // 숙소 안내 줄은 일반 게르가 없어도 지역 안내로 쓴다
    let h = source.replace(/<!--gen-->(<p [^>]*>※[\s\S]*?<\/p>)<!--\/gen-->/, '$1');
    h = swapAll(h, r.swaps);
    // 첫날이 3성급 호텔이면 시안의 4성급 호텔 사진 칸을 빼고 이름만 바꾼다
    if (r.hotel3) h = h.replace(/(<!--hotel--><div [^>]*>)<div style="display:grid[\s\S]*?(?=<div style="padding:)/, '$1').replace('ウランバートルの4つ星ホテル', 'ウランバートルの3つ星ホテル');
    if (id === '브랜드') h = h.replace('data-wimg="ph_2ea288"', 'data-wimg="ph_2ea288_brand"');
    if (id === '대표 코스') {
        h = h.replace(/viewBox="[^"]*"/, `viewBox="${r.map.view}"`).replace(/stroke="#(8A8F8D|C4CBC9)"/g, 'vector-effect="non-scaling-stroke" $&');
        if (r.plainNumber) h = swapAll(h, [PLAIN_CARD[variant]]);
    }
    h = h.replace(/<img data-wimg="([^"]+)"[^>]*>/g, (tag, key: string) => {
        const slot = r.slots[key];
        if (!slot) return tag;
        let t = slot.key ? tag.replace(`"${key}"`, `"${slot.key}"`) : tag;
        if (slot.alt && !/ alt=""/.test(t)) t = t.replace(/ alt="[^"]*"/, ` alt="${esc(slot.alt)}"`);
        return slot.pos ? t.replace(/object-position:[^;"]+/, `object-position:${slot.pos}`) : t;
    });
    if (id === '체험') {
        const keys = BASE_ACTIVITIES.map((a) => a[0]);
        h = h.replace(/data-wimg="([^"]+)" alt="([^"]*)"/g, (_, key: string, alt: string) => {
            const a = r.activities[keys.indexOf(key)];
            return `data-wimg="${a.img}" alt="${alt ? esc(a.title) : ''}"`;
        });
        // 바꾼 글이 다음 칸의 앞 글과 같을 수 있어 자리 표시를 거쳐 바꾼다
        h = swapAll(h, BASE_ACTIVITIES.flatMap(([, title, text], i): [string, string][] => [[`>${title}<`, `>@t${i}@<`], [`>${text}<`, `>@d${i}@<`]]));
        h = h.replace(/@([td])(\d)@/g, (_, k: string, i: string) => esc(r.activities[Number(i)][k === 't' ? 'title' : 'text']));
    }
    return h;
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
.csn th{text-align:center}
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

const SAMPLE_NAME: Record<RegionId | 'riding', string> = { gobi: 'ゴビ砂漠 大自然ツアー', khuvsgul: 'フブスグル湖と大自然ツアー', riding: 'モンゴル乗馬旅行' };

function CentralSummer({ variant, v, instances, days, region }: DesignTemplateProps & { variant: Variant; region?: RegionId | 'riding' }) {
    useMontserrat();
    const set: BoardSet = region === 'riding' ? 'riding' : 'central';
    const [file, setFile] = useState<File | undefined>(cache[set][variant]);
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        let alive = true;
        if (cache[set][variant]) { setFile(cache[set][variant]); return; }
        LOAD[set][variant]().then((f) => {
            cache[set][variant] = f;
            if (alive) setFile(f);
        });
        return () => { alive = false; };
    }, [set, variant]);

    const facts = useMemo(() => centralFacts(days), [days]);
    const view = useMemo(() => (region && region !== 'riding' ? regionView(region, days) : null), [region, days]);
    const shown = instances ? instances.map((i) => i.def) : null;
    let html = '';
    if (file && region === 'riding') {
        const own = v(PRODUCT_KEYS.has) === '1' ? splitProductTitle(v(PRODUCT_KEYS.name), v(PRODUCT_KEYS.duration)) : null;
        html = photos(ridingHtml(file, days, own?.name.trim() || SAMPLE_NAME.riding, own?.duration ?? '', variant, shown), v);
    } else if (file && view) {
        const own = v(PRODUCT_KEYS.has) === '1' ? splitProductTitle(v(PRODUCT_KEYS.name), v(PRODUCT_KEYS.duration)) : null;
        // 「ゴビ砂漠 6泊7日（市内観光付き）」처럼 이름 가운데 든 기간은 아래 줄 기간과 겹쳐 뺀다
        const name = own?.name.replace(/\s*\d+泊\d+日\s*/, ' ').trim() || SAMPLE_NAME[region as RegionId];
        const duration = own ? own.duration : `${view.days.length - 1}泊${view.days.length}日`;
        const plain = view.plainNumber;
        const parts = plain ? { ...file.parts, row: swapAll(file.parts.row, PLAIN_ROW[variant]), rowGap: PLAIN_GAP[variant] } : file.parts;
        const values: Record<string, string> = {
            cover_title: regionTitle(name, duration),
            gen_days: view.general,
            lux_days: view.luxury,
            tab_cols: view.general && view.luxury ? '1fr 1fr' : '1fr',
            course_title: [view.opening, name].map(esc).join('<br>'),
            course_lead: view.lead.map((s) => `<span class="csn-lead" style="display:block">${esc(s)}</span>`).join(''),
            cover_alt: esc(name),
            map_label: esc(`${name}${duration}のルートマップ`),
            map: regionMap(view, variant),
            days: courseRows(view.days, parts),
            places_title: esc(view.placesTitle),
            places: placeGrid(view.places, file.parts),
        };
        html = file.sections.filter((s) => !shown || shown.includes(s.id)).map((s) => {
            const h = cut(cut(cut(regionSection(s.id, s.html, view, variant), 'gen', !!view.general), 'lux', !!view.luxury), 'hotel', view.hotel);
            return `<div class="csn${s.board}">${put(h, values)}</div>`;
        }).join('');
        html = photos(html, v);
    } else if (file) {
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
            days: courseRows(facts.days, file.parts),
            places_title: esc(placesTitle(facts)),
            places: placeGrid(placeCards(facts), file.parts),
        };
        html = file.sections.filter((s) => !shown || shown.includes(s.id))
            .map((s) => `<div class="csn${s.board}">${put(cut(cut(cut(s.html, 'gen', !!facts.general), 'lux', true), 'hotel', true), values)}</div>`).join('');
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

    // 보드를 받는 동안 자리(대략 높이) — 일정 앞 묶음 · 일정 뒤 사진 모음
    if (!file) {
        const head = !shown || shown.includes('표지');
        return <div style={{ minHeight: variant === 'pc' ? (head ? (set === 'riding' ? 36000 : 26400) : 1900) : (head ? (set === 'riding' ? 20500 : 14700) : 900), background: '#EFEFED' }} />;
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

/** 고비사막 · 홉스굴 — 같은 보드, 지역 글 · 사진 / 승마 — 승마 보드 */
export const regionTemplate = (region: RegionId | 'riding') => {
    const Pc: ComponentType<DesignTemplateProps> = (props) => <CentralSummer {...props} variant="pc" region={region} />;
    const Mobile: ComponentType<DesignTemplateProps> = (props) => <CentralSummer {...props} variant="mobile" region={region} />;
    return { pc: Pc, mobile: Mobile };
};
