/**
 * Text for the visually hidden `.pre-render-seo` block of index.html, per page. React replaces
 * the whole #root on mount, so people never see it; crawlers reading the first HTML get the
 * page's own words instead of the home page's. Only facts already stored for the page — the
 * same text the screen shows — never extra copy.
 */
import { DESIGN_DAYS } from './designDays';
import { SCENE_SETS, SCENES } from './designScenes';
import ROUTE_TEXT from '../../src/components/product/designTemplates/routes/routeText.json';
import { paragraphsFromHtml, type MagazineFaq } from '../../src/lib/magazineSeo';
import { productPath } from '../../src/lib/tourPath';
import type { TourTheme } from '../../src/lib/tourThemes';
import { CENTRAL_THEME } from '../../src/lib/centralTheme';
import { GOBI_THEME } from '../../src/lib/gobiTheme';
import { HORSE_THEME } from '../../src/lib/horseTheme';
import { KH_THEME } from '../../src/lib/khuvsgulTheme';
import type { WhiteTheme } from '../../src/lib/whiteTheme';
import { farePeople, tourFare, type TourFare } from '../../src/lib/tourFare';
import type { CategorySeo } from '../../src/lib/categorySeo';

/** products row (snake_case, as D1 returns it). Text columns hold JSON. */
export interface ProductRow {
    id: string;
    name: string;
    description?: string | null;
    category?: string | null;
    duration?: string | null;
    price?: number | null;
    pricing_options?: string | null;
    status?: string | null;
    tags?: string | null;
    main_images?: string | null;
    included?: string | null;
    excluded?: string | null;
    itinerary_blocks?: string | null;
    detail_blocks?: string | null;
    faqs?: string | null;
}

const esc = (s: unknown) =>
    String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

/** Multi-line text → escaped paragraphs' worth of text with line breaks kept. */
const text = (s: unknown) => esc(String(s ?? '').trim()).replace(/\r?\n/g, '<br>');

function json<T>(raw: unknown): T[] {
    if (Array.isArray(raw)) return raw as T[];
    if (typeof raw !== 'string' || !raw) return [];
    try {
        const v = JSON.parse(raw);
        return Array.isArray(v) ? (v as T[]) : [];
    } catch {
        return [];
    }
}

const strings = (raw: unknown) => json<unknown>(raw).filter((s): s is string => typeof s === 'string' && !!s.trim());

const yenFrom = (f: TourFare) => (f.price > 0 ? `¥${f.price.toLocaleString('ja-JP')}〜 / ${farePeople(f)}` : '');

const NAV = `<nav><ul>
<li><a href="/products">モンゴルツアー商品一覧</a></li>
<li><a href="/custom-estimate">無料お見積もり</a></li>
<li><a href="/travel-guide">モンゴル旅行ガイド</a></li>
<li><a href="/faq">よくある質問</a></li>
</ul></nav>`;

interface DayInfo { dayLabel?: string; title?: string; description?: string; meals?: { breakfast?: string; lunch?: string; dinner?: string }; accommodation?: string; sceneId?: string }
interface Timeline { title?: string; description?: string }
interface Block { type?: string; content?: unknown }

/**
 * 「일차 장면 관리」에서 만든 장면의 일본어 글(settings day_scenes) — 고객 화면에 나오는 제목 · 소개 · 사진 설명.
 * 그 장면을 고른 일차의 첫 HTML 에도 같은 글을 넣는다.
 */
export type CustomSceneText = { region: string; subtitle: string; intro: string; cards: { title: string; body: string }[]; tip: string };
export function parseCustomSceneTexts(raw: unknown): Map<string, CustomSceneText> {
    const out = new Map<string, CustomSceneText>();
    let list: unknown = raw;
    if (typeof raw === 'string') { try { list = JSON.parse(raw); } catch { list = []; } }
    if (!Array.isArray(list)) return out;
    const s = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
    for (const x of list) {
        if (!x || typeof x !== 'object') continue;
        const r = x as Record<string, unknown>;
        const id = s(r.id);
        if (!id.startsWith('cs-')) continue;
        const cards = (Array.isArray(r.cards) ? r.cards : []).map((c) => {
            const cc = (c && typeof c === 'object' ? c : {}) as Record<string, unknown>;
            return { title: s(cc.title) || s(cc.caption), body: s(cc.body) };
        }).filter((c) => c.title || c.body);
        out.set(id, { region: s(r.region), subtitle: s(r.subtitle) || s(r.heroTitle), intro: s(r.intro), cards, tip: s(r.tip) });
    }
    return out;
}
const customSceneHtml = (c: CustomSceneText | undefined) => (c ? [
    c.subtitle ? `<p>${esc(c.subtitle)}</p>` : '',
    c.intro ? `<p>${text(c.intro)}</p>` : '',
    c.cards.length ? `<ul>${c.cards.map((x) => `<li>${[x.title, x.body].filter(Boolean).map(esc).join(' — ')}</li>`).join('')}</ul>` : '',
    c.tip ? `<p>TIP: ${esc(c.tip)}</p>` : '',
].join('') : '');

function itinerary(raw: unknown, scenes: Map<string, CustomSceneText>): string {
    const out: string[] = [];
    for (const b of json<Block>(raw)) {
        if (!b || typeof b.content !== 'object' || !b.content) continue;
        if (b.type === 'dayInfo') {
            const d = b.content as DayInfo;
            const custom = scenes.get(typeof d.sceneId === 'string' ? d.sceneId : '');
            const head = [d.dayLabel, d.title?.trim() || custom?.region].filter((s) => typeof s === 'string' && s.trim()).join(' ');
            if (head) out.push(`<h3>${esc(head)}</h3>`);
            if (d.description?.trim()) out.push(`<p>${text(d.description)}</p>`);
            const sceneText = customSceneHtml(custom);
            if (sceneText) out.push(sceneText);
            const meals = [['朝食', d.meals?.breakfast], ['昼食', d.meals?.lunch], ['夕食', d.meals?.dinner]]
                .filter(([, v]) => typeof v === 'string' && v.trim())
                .map(([k, v]) => `${k}：${esc(String(v).trim())}`);
            if (meals.length) out.push(`<p>${meals.join(' / ')}</p>`);
            if (d.accommodation?.trim()) out.push(`<p>宿泊：${esc(d.accommodation.trim())}</p>`);
        } else if (b.type === 'timeline') {
            const t = b.content as Timeline;
            if (t.title?.trim()) out.push(`<h4>${esc(t.title.trim())}</h4>`);
            if (t.description?.trim()) out.push(`<p>${text(t.description)}</p>`);
        }
    }
    return out.length ? `<h2>旅程</h2>${out.join('')}` : '';
}

interface DesignContent { templateId?: string; values?: Record<string, string>; sections?: { def?: string; hidden?: boolean }[] }

/**
 * Design templates imported from artifacts (winter, milky3 …) draw their own day pages (no itinerary-tab
 * data): the same words
 * the screen shows — the admin's values, or the design's defaults when a field is empty.
 */
function designItinerary(raw: unknown): string {
    // detail_blocks is sometimes stored JSON-encoded twice
    let parsed: unknown = raw;
    for (let i = 0; i < 2 && typeof parsed === 'string'; i++) {
        try { parsed = JSON.parse(parsed); } catch { return ''; }
    }
    const blocks = Array.isArray(parsed) ? (parsed as Block[]) : [];
    const block = blocks.find((b) => b?.type === 'design' && DESIGN_DAYS.has((b.content as DesignContent)?.templateId ?? ''));
    if (!block) return '';
    const design = DESIGN_DAYS.get((block.content as DesignContent).templateId ?? '');
    if (!design) return '';
    const c = block.content as DesignContent;
    const hidden = new Set((c.sections ?? []).filter((s) => s?.hidden).map((s) => s.def));
    const val = (key: string | null) => {
        if (!key) return '';
        const v = c.values?.[key];
        return (typeof v === 'string' && v.trim() ? v : design.defaults[key] ?? '').trim();
    };
    const out: string[] = [];
    for (const d of design.days) {
        if (hidden.has(d.section)) continue;
        out.push(`<h3>${esc(d.heading)}</h3>`);
        if (d.subtitle) out.push(`<p>${esc(d.subtitle)}</p>`);
        if (d.desc) out.push(`<p>${text(d.desc)}</p>`);
        const lines = val(d.keys.lines).split('\n').map((s) => s.trim()).filter(Boolean);
        if (lines.length) out.push(`<ul>${lines.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>`);
        const meals = ([['朝食', d.keys.breakfast], ['昼食', d.keys.lunch], ['夕食', d.keys.dinner]] as const)
            .map(([k, key]) => [k, val(key)] as const)
            .filter(([, v]) => v && v !== '-')
            .map(([k, v]) => `${k}：${esc(v)}`);
        if (meals.length) out.push(`<p>${meals.join(' / ')}</p>`);
        const stay = val(d.keys.stay);
        if (stay) out.push(`<p>宿泊：${esc(stay)}</p>`);
    }
    return out.length ? `<h2>旅程</h2>${out.join('')}` : '';
}

/** detail_blocks 를 블록 목록으로 (가끔 JSON 이 두 번 감싸여 저장돼 있음) */
function blocksOf(raw: unknown): Block[] {
    let parsed: unknown = raw;
    for (let i = 0; i < 2 && typeof parsed === 'string'; i++) {
        try { parsed = JSON.parse(parsed); } catch { return []; }
    }
    return Array.isArray(parsed) ? (parsed as Block[]) : [];
}

/** 장면 소개글의 출발지를 앞 일차에 맞게 — 화면의 designTemplates/scenes/index.ts DEPARTS 와 같게 둘 것 */
const DEPARTS: Record<string, [string, string]> = {
    'central-kharkhorin>central-tsenkher': ['ウランバートルを出発', 'ハラホリンを出発'],
    'cs-khuvsgul-elsen-arrive>central-tsenkher': ['ウランバートルを出発', 'エルセンタサルハイを出発'],
    // 전날 밤이 게르가 아니라 시내 호텔인 상품
    '>central-airport': ['ゲルキャンプで朝食後', 'ホテルで朝食後'],
    'cs-gobi-ub-return>central-airport': ['ゲルキャンプで朝食後', 'ホテルで朝食後'],
};

/** ヨーリン・アム 의 저녁이 허르헉이 아닌 상품 — 화면의 designTemplates/scenes/index.ts KHORKHOG_PARTS 와 같게 둘 것 */
const dinnerDesc = (sceneId: string, dinner: string, desc: string) => (sceneId === 'gobi-yolyn-am' && dinner && !dinner.includes('ホルホグ')
    ? desc.replace(/\s*夕食には、モンゴルの伝統料理ホルホグを味わいます。/, '') : desc);

/**
 * 일차를 「장면」으로 그리는 디자인 템플릿(milky3 …): 화면과 같은 글 — 일정 탭에서 장면을 고른 일차는
 * 장면의 지역 · 소개 + 그 일차의 일정 탭 값(식사 · 숙소 · 일정 줄), 하나도 고르지 않았으면 시안의 기본 일차.
 */
function sceneItinerary(detailRaw: unknown, itineraryRaw: unknown, customScenes: Map<string, CustomSceneText>): string {
    const block = blocksOf(detailRaw).find((b) => b?.type === 'design' && SCENE_SETS.has((b.content as DesignContent)?.templateId ?? ''));
    if (!block) return '';
    const set = SCENE_SETS.get((block.content as DesignContent).templateId ?? '');
    if (!set) return '';
    type Day = { region: string; subtitle: string; desc: string; lines: string[]; meals: [string, string][]; stay: string; custom?: CustomSceneText };
    const days: Day[] = [];
    const itin = json<Block>(itineraryRaw);
    const s = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
    if (itin.some((b) => b?.type === 'dayInfo' && s((b.content as DayInfo)?.sceneId))) {
        let prevScene = '';
        for (const b of itin) {
            if (!b || typeof b.content !== 'object' || !b.content) continue;
            if (b.type === 'dayInfo') {
                const d = b.content as DayInfo;
                const scene = SCENES.get(s(d.sceneId));
                const depart = DEPARTS[`${prevScene}>${s(d.sceneId)}`];
                prevScene = s(d.sceneId);
                const custom = customScenes.get(s(d.sceneId));
                days.push({
                    custom,
                    region: s(d.title) || scene?.region || custom?.region || '',
                    subtitle: scene?.subtitle ?? '',
                    desc: scene ? dinnerDesc(s(d.sceneId), s(d.meals?.dinner), depart ? scene.desc.replace(depart[0], depart[1]) : scene.desc) : s(d.description),
                    lines: [],
                    meals: [['朝食', s(d.meals?.breakfast)], ['昼食', s(d.meals?.lunch)], ['夕食', s(d.meals?.dinner)]],
                    stay: s(d.accommodation),
                });
            } else if (b.type === 'timeline' && days.length) {
                const t = s((b.content as Timeline).title);
                if (t) days[days.length - 1].lines.push(t);
            }
        }
    } else {
        for (const id of set.defaultScenes) {
            const sc = SCENES.get(id);
            if (!sc) continue;
            const v = sc.defaults;
            days.push({
                region: sc.region, subtitle: sc.subtitle, desc: sc.desc,
                lines: (v.lines ?? '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean),
                meals: [['朝食', v.breakfast ?? ''], ['昼食', v.lunch ?? ''], ['夕食', v.dinner ?? '']],
                stay: v.stay ?? '',
            });
        }
    }
    const out: string[] = [];
    days.forEach((d, i) => {
        out.push(`<h3>${esc(`${i + 1}日目 ${d.region}`.trim())}</h3>`);
        if (d.subtitle) out.push(`<p>${esc(d.subtitle)}</p>`);
        if (d.desc) out.push(`<p>${text(d.desc)}</p>`);
        const sceneText = customSceneHtml(d.custom);
        if (sceneText) out.push(sceneText);
        if (d.lines.length) out.push(`<ul>${d.lines.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`);
        const meals = d.meals.filter(([, v]) => v && v !== '-').map(([k, v]) => `${k}：${esc(v)}`);
        if (meals.length) out.push(`<p>${meals.join(' / ')}</p>`);
        if (d.stay) out.push(`<p>宿泊：${esc(d.stay)}</p>`);
    });
    return out.length ? `<h2>旅程</h2>${out.join('')}` : '';
}

/**
 * 지역 루트 블록(상세 블록 type 'route' — 상품 「상세 정보」 탭에서 고른 것, 순서대로). 화면과 같은 글: 제목 · 지역 소개 · 경유지.
 * 내장 루트(route-…)는 코드의 글, 관리자가 만든 루트(rt-…)는 settings 의 route_blocks.
 */
export type RouteText = { title: string; intro: string; stops: { day: string; name: string; desc: string; move: string }[] };
const BUILTIN_ROUTES = new Map<string, RouteText>([['route-milky3-central', ROUTE_TEXT.milky3], ['route-gobi-signature', ROUTE_TEXT.gobi]]);
export function parseRouteTexts(raw: unknown): Map<string, RouteText> {
    const out = new Map<string, RouteText>();
    let list: unknown = raw;
    if (typeof raw === 'string') { try { list = JSON.parse(raw); } catch { list = []; } }
    if (!Array.isArray(list)) return out;
    const s = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
    for (const x of list) {
        if (!x || typeof x !== 'object') continue;
        const r = x as Record<string, unknown>;
        const id = s(r.id);
        if (!id.startsWith('rt-')) continue;
        const stops = (Array.isArray(r.stops) ? r.stops : []).map((st) => {
            const o = (st && typeof st === 'object' ? st : {}) as Record<string, unknown>;
            return { day: s(o.day), name: s(o.name), desc: s(o.desc), move: s(o.move) };
        }).filter((st) => st.name || st.desc);
        out.set(id, { title: s(r.title), intro: s(r.intro), stops });
    }
    return out;
}
/** 상품이 고른 루트 id (순서대로) */
export function routeIdsOfRaw(detailRaw: unknown): string[] {
    const ids = (blocksOf(detailRaw).find((b) => b?.type === 'route')?.content as { ids?: unknown } | undefined)?.ids;
    return Array.isArray(ids) ? ids.filter((x): x is string => typeof x === 'string' && !!x) : [];
}
function routesHtml(detailRaw: unknown, routes: Map<string, RouteText>): string {
    const out: string[] = [];
    for (const id of routeIdsOfRaw(detailRaw)) {
        const r = BUILTIN_ROUTES.get(id) ?? routes.get(id);
        if (!r) continue;
        if (r.title) out.push(`<h3>${text(r.title)}</h3>`);
        if (r.intro) out.push(`<p>${text(r.intro)}</p>`);
        if (r.stops.length) {
            out.push(`<ol>${r.stops.map((st) => `<li>${esc([st.day, st.name].filter(Boolean).join(' '))}${st.move ? `（${esc(st.move)}）` : ''}${st.desc ? ` — ${esc(st.desc)}` : ''}</li>`).join('')}</ol>`);
        }
    }
    return out.length ? `<h2>ツアールート</h2>${out.join('')}` : '';
}

const list = (title: string, items: string[]) =>
    items.length ? `<h2>${esc(title)}</h2><ul>${items.map((s) => `<li>${esc(s.trim())}</li>`).join('')}</ul>` : '';

/** 승인된 고객 리뷰 한 건(서버 첫 HTML 용). 글과 별점은 고객이 쓴 그대로. */
export interface ReviewRow { user_name?: string | null; rating?: number | null; content?: string | null; title?: string | null; created_at?: string | null; product_name?: string | null }

const reviewDate = (v: unknown) => String(v ?? '').slice(0, 10).replace(/-/g, '.');
const stars = (n: number) => '★'.repeat(Math.max(0, Math.min(5, Math.round(n)))) + '☆'.repeat(5 - Math.max(0, Math.min(5, Math.round(n))));
const reviewItems = (rows: ReviewRow[], withTour = false) => rows.map((r) => {
    const rating = Number(r.rating) || 0;
    const head = [esc(r.user_name || '匿名'), `${stars(rating)}（${rating}）`, reviewDate(r.created_at), withTour && r.product_name ? esc(String(r.product_name).trim()) : ''].filter(Boolean).join(' · ');
    return `<li><p>${head}</p><p>${text(r.content || r.title || '')}</p></li>`;
}).join('');

/** 상품 페이지의 「お客様の口コミ」: 평균 별점 · 건수 · 리뷰 글. 리뷰가 없으면 아무것도 넣지 않는다. */
export function productReviewsHtml(rows: ReviewRow[]): string {
    if (!rows.length) return '';
    const avg = rows.reduce((s, r) => s + (Number(r.rating) || 0), 0) / rows.length;
    return `<h2>お客様の口コミ（平均${avg.toFixed(1)} · ${rows.length}件）</h2><ul>${reviewItems(rows)}</ul>`;
}

/** 口コミ一覧(/reviews): 승인된 리뷰 글. 여러 상품이 섞인 목록이라 별점 구조화 데이터는 넣지 않는다(구글 규칙). */
export function reviewsPageBody(rows: ReviewRow[]): string {
    const avg = rows.length ? rows.reduce((s, r) => s + (Number(r.rating) || 0), 0) / rows.length : 0;
    return [
        '<h1>お客様のモンゴル旅行レビュー</h1>',
        rows.length ? `<p>Milkyway Japanのツアーに参加されたお客様の口コミ ${rows.length}件（平均${avg.toFixed(1)}）</p>` : '',
        rows.length ? `<ul>${reviewItems(rows, true)}</ul>` : '',
        NAV,
    ].join('\n');
}

export function productBody(p: ProductRow, customScenes: Map<string, CustomSceneText> = new Map(), routes: Map<string, RouteText> = new Map(), reviews: ReviewRow[] = []): string {
    const facts = [
        p.duration ? `<li>日程：${esc(p.duration)}</li>` : '',
        yenFrom(tourFare(p)) ? `<li>旅行代金：${yenFrom(tourFare(p))}</li>` : '',
        p.category ? `<li>ツアーの種類：${esc(p.category)}</li>` : '',
    ].join('');
    const faqs = json<{ q?: string; a?: string }>(p.faqs).filter((f) => f && f.q?.trim() && f.a?.trim());
    return [
        `<h1>${esc(p.name)}</h1>`,
        p.description?.trim() ? `<p>${text(p.description)}</p>` : '',
        facts ? `<ul>${facts}</ul>` : '',
        routesHtml(p.detail_blocks, routes),
        sceneItinerary(p.detail_blocks, p.itinerary_blocks, customScenes) || designItinerary(p.detail_blocks) || itinerary(p.itinerary_blocks, customScenes),
        list('料金に含まれるもの', strings(p.included)),
        list('料金に含まれないもの', strings(p.excluded)),
        faqs.length ? `<h2>よくある質問</h2><dl>${faqs.map((f) => `<dt>${text(f.q)}</dt><dd>${text(f.a)}</dd>`).join('')}</dl>` : '',
        productReviewsHtml(reviews),
        NAV,
    ].join('\n');
}

/** Same rule as src/pages/CategoryPage.tsx: the product's category or a tag contains the slug or the category name. */
export function matchesCategory(p: ProductRow, slug: string, categoryName: string): boolean {
    const norm = (t: unknown) => (typeof t === 'string' && t ? t.toLowerCase().replace(/\s+/g, '') : '');
    const targets = [norm(slug), norm(categoryName)].filter(Boolean);
    const cat = norm(p.category);
    const tags = strings(p.tags).map(norm);
    return targets.some((t) => cat === t || cat.includes(t) || tags.some((tag) => tag === t || tag.includes(t)));
}

export function categoryBody(c: { name: string; title: string; lead: string; gridTitle: string; tours: ProductRow[]; guide?: CategorySeo; articles?: Array<{ path: string; title: string }> }): string {
    const tours = c.tours.map((p) => {
        const meta = [p.duration, yenFrom(tourFare(p))].filter(Boolean).map(esc).join(' ');
        return `<li><a href="${productPath(p.id)}">${esc(p.name)}</a>${meta ? `（${meta}）` : ''}</li>`;
    });
    return [
        `<h1>${esc(c.title)}</h1>`,
        c.lead ? `<p>${text(c.lead)}</p>` : '',
        tours.length ? `<h2>${esc(c.gridTitle)}</h2><ul>${tours.join('')}</ul>` : '',
        c.guide ? `<h2>${esc(c.guide.heading)}</h2><p>${esc(c.guide.lead)}</p>${c.guide.points.map((pt) => `<h3>${esc(pt.h)}</h3><p>${esc(pt.t)}</p>`).join('')}` : '',
        c.guide && c.articles?.length ? `<h2>${esc(c.guide.articlesHeading)}</h2><ul>${c.articles.map((a) => `<li><a href="${esc(a.path)}">${esc(a.title)}</a></li>`).join('')}</ul>` : '',
        NAV,
    ].join('\n');
}

/** 専用の画面があるテーマページ(src/components/theme-white)と同じ文 */
const SCREEN_THEMES: Record<string, WhiteTheme> = {
    khuvsgul: KH_THEME,
    gobi: GOBI_THEME,
    'central-mongolia': CENTRAL_THEME,
    'horse-riding': HORSE_THEME,
};

function screenThemeBody(t: WhiteTheme, tourItems: string[], articles: Array<{ path: string; title: string }>): string {
    const line = (v: string) => esc(v.replace(/\n/g, ''));
    return [
        `<h1>${line(t.hero.title)}</h1><p>${line(t.hero.sub)}</p>`,
        `<h2>${line(t.points.brand + t.points.title)}</h2><p>${line(t.points.sub)}</p>`,
        t.points.items.map((p) => `<h3>${line(p.h)}</h3><p>${line(p.t.join(''))}</p>`).join(''),
        `<h2>${line(t.spots.title)}</h2>`,
        t.spots.items.map((s) => `<h3>${line(s.name)}</h3><p>${line(s.lead)}</p><p>${line(s.more)}</p>`).join(''),
        `<h2>${line(t.plays.title)}</h2>`,
        t.plays.items.map((s) => `<h3>${line(s.h)}</h3><p>${line(s.t)}</p>`).join(''),
        `<h2>${line(t.tours.title)}</h2>`,
        tourItems.length ? `<ul>${tourItems.join('')}</ul>` : '',
        `<p>${line(t.tours.note)} <a href="/custom-estimate">${line(t.tours.cta)}</a></p>`,
        t.gallery.map((g) => `<h2>${line(g.title)}</h2><p>${line(g.text)}</p>`).join(''),
        t.guide ? `<h2>${esc(t.guide.heading)}</h2><p>${esc(t.guide.lead)}</p>${t.guide.points.map((p) => `<h3>${esc(p.h)}</h3><p>${esc(p.t)}</p>`).join('')}` : '',
        t.guide && articles.length ? `<h2>${esc(t.guide.articlesHeading)}</h2><ul>${articles.map((a) => `<li><a href="${esc(a.path)}">${esc(a.title)}</a></li>`).join('')}</ul>` : '',
        NAV,
    ].join('\n');
}

/** テーマ別ページ(/theme/:slug): 見出し · 導入 · ポイント · ツアー · 関連記事(画面と同じ文) */
export function themeBody(t: TourTheme, tours: ProductRow[], articles: Array<{ path: string; title: string }>): string {
    const tourItems = tours.map((p) => {
        const meta = [p.duration, yenFrom(tourFare(p))].filter(Boolean).map(esc).join(' ');
        return `<li><a href="${productPath(p.id)}">${esc(p.name)}</a>${meta ? `（${meta}）` : ''}</li>`;
    });
    const screen = SCREEN_THEMES[t.slug];
    if (screen) return screenThemeBody(screen, tourItems, articles);
    return [
        `<h1>${esc(t.h1)}</h1>`,
        `<p>${esc(t.lead)}</p>`,
        t.points.map((pt) => `<h2>${esc(pt.h)}</h2><p>${esc(pt.t)}</p>`).join(''),
        tourItems.length ? `<h2>${esc(t.label)}のツアー</h2><ul>${tourItems.join('')}</ul>` : (t.noTourNote ? `<p>${esc(t.noTourNote)} <a href="/custom-estimate">無料でお見積もり</a></p>` : ''),
        articles.length ? `<h2>${esc(t.label)}の旅行ガイド</h2><ul>${articles.map((a) => `<li><a href="${esc(a.path)}">${esc(a.title)}</a></li>`).join('')}</ul>` : '',
        NAV,
    ].join('\n');
}

/** 매거진(旅行ガイド) 글: 제목 · 부제 · 본문 문단 · 자주 묻는 질문. 사진은 넣지 않는다. */
export function guideBody(g: { title: string; subtitle?: string; content: string; faq?: MagazineFaq[] }): string {
    const body = paragraphsFromHtml(g.content);
    const parts: string[] = [];
    let list: string[] = [];
    const flush = () => { if (list.length) { parts.push(`<ul>${list.join('')}</ul>`); list = []; } };
    for (const b of body) {
        if (b.tag === 'li') { list.push(`<li>${esc(b.text)}</li>`); continue; }
        flush();
        parts.push(`<${b.tag}>${esc(b.text)}</${b.tag}>`);
    }
    flush();
    const faq = (g.faq || []).filter((f) => f.q && f.a);
    return [
        `<article><h1>${esc(g.title)}</h1>`,
        g.subtitle ? `<p>${text(g.subtitle)}</p>` : '',
        ...parts,
        faq.length ? `<h2>よくある質問</h2><dl>${faq.map((f) => `<dt>${esc(f.q)}</dt><dd>${text(f.a)}</dd>`).join('')}</dl>` : '',
        '<p><a href="/custom-estimate">お見積もり・ご相談はこちら</a></p></article>',
        NAV,
    ].join('\n');
}

export function notFoundBody(): string {
    return [
        '<h1>ページが見つかりません</h1>',
        '<p>お探しのページは移動または削除された可能性があります。</p>',
        `<nav><ul><li><a href="/">トップページ</a></li><li><a href="/products">モンゴルツアー商品一覧</a></li><li><a href="/travel-guide">モンゴル旅行ガイド</a></li></ul></nav>`,
    ].join('\n');
}
