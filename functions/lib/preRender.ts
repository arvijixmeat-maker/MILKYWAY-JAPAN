/**
 * Text for the visually hidden `.pre-render-seo` block of index.html, per page. React replaces
 * the whole #root on mount, so people never see it; crawlers reading the first HTML get the
 * page's own words instead of the home page's. Only facts already stored for the page — the
 * same text the screen shows — never extra copy.
 */
import { WINTER_DAYS, WINTER_DEFAULTS, WINTER_TEMPLATE_ID } from './winterDays';

/** products row (snake_case, as D1 returns it). Text columns hold JSON. */
export interface ProductRow {
    id: string;
    name: string;
    description?: string | null;
    category?: string | null;
    duration?: string | null;
    price?: number | null;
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

const yenFrom = (n: unknown) => (typeof n === 'number' && n > 0 ? `¥${n.toLocaleString('ja-JP')}〜` : '');

const NAV = `<nav><ul>
<li><a href="/products">モンゴルツアー商品一覧</a></li>
<li><a href="/custom-estimate">無料お見積もり</a></li>
<li><a href="/travel-guide">モンゴル旅行ガイド</a></li>
<li><a href="/faq">よくある質問</a></li>
</ul></nav>`;

interface DayInfo { dayLabel?: string; title?: string; description?: string; meals?: { breakfast?: string; lunch?: string; dinner?: string }; accommodation?: string }
interface Timeline { title?: string; description?: string }
interface Block { type?: string; content?: unknown }

function itinerary(raw: unknown): string {
    const out: string[] = [];
    for (const b of json<Block>(raw)) {
        if (!b || typeof b.content !== 'object' || !b.content) continue;
        if (b.type === 'dayInfo') {
            const d = b.content as DayInfo;
            const head = [d.dayLabel, d.title].filter((s) => typeof s === 'string' && s.trim()).join(' ');
            if (head) out.push(`<h3>${esc(head)}</h3>`);
            if (d.description?.trim()) out.push(`<p>${text(d.description)}</p>`);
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
 * The winter design template draws its own day pages (no itinerary-tab data): the same words
 * the screen shows — the admin's values, or the design's defaults when a field is empty.
 */
function designItinerary(raw: unknown): string {
    // detail_blocks is sometimes stored JSON-encoded twice
    let parsed: unknown = raw;
    for (let i = 0; i < 2 && typeof parsed === 'string'; i++) {
        try { parsed = JSON.parse(parsed); } catch { return ''; }
    }
    const blocks = Array.isArray(parsed) ? (parsed as Block[]) : [];
    const block = blocks.find((b) => b?.type === 'design' && (b.content as DesignContent)?.templateId === WINTER_TEMPLATE_ID);
    if (!block) return '';
    const c = block.content as DesignContent;
    const hidden = new Set((c.sections ?? []).filter((s) => s?.hidden).map((s) => s.def));
    const val = (key: string | null) => {
        if (!key) return '';
        const v = c.values?.[key];
        return (typeof v === 'string' && v.trim() ? v : WINTER_DEFAULTS[key] ?? '').trim();
    };
    const out: string[] = [];
    for (const d of WINTER_DAYS) {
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

const list = (title: string, items: string[]) =>
    items.length ? `<h2>${esc(title)}</h2><ul>${items.map((s) => `<li>${esc(s.trim())}</li>`).join('')}</ul>` : '';

export function productBody(p: ProductRow): string {
    const facts = [
        p.duration ? `<li>日程：${esc(p.duration)}</li>` : '',
        yenFrom(p.price) ? `<li>旅行代金：${yenFrom(p.price)}</li>` : '',
        p.category ? `<li>ツアーの種類：${esc(p.category)}</li>` : '',
    ].join('');
    const faqs = json<{ q?: string; a?: string }>(p.faqs).filter((f) => f && f.q?.trim() && f.a?.trim());
    return [
        `<h1>${esc(p.name)}</h1>`,
        p.description?.trim() ? `<p>${text(p.description)}</p>` : '',
        facts ? `<ul>${facts}</ul>` : '',
        designItinerary(p.detail_blocks) || itinerary(p.itinerary_blocks),
        list('料金に含まれるもの', strings(p.included)),
        list('料金に含まれないもの', strings(p.excluded)),
        faqs.length ? `<h2>よくある質問</h2><dl>${faqs.map((f) => `<dt>${text(f.q)}</dt><dd>${text(f.a)}</dd>`).join('')}</dl>` : '',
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

export function categoryBody(c: { name: string; title: string; lead: string; gridTitle: string; tours: ProductRow[] }): string {
    const tours = c.tours.map((p) => {
        const meta = [p.duration, yenFrom(p.price)].filter(Boolean).map(esc).join(' ');
        return `<li><a href="/products/${encodeURIComponent(p.id)}">${esc(p.name)}</a>${meta ? `（${meta}）` : ''}</li>`;
    });
    return [
        `<h1>${esc(c.title)}</h1>`,
        c.lead ? `<p>${text(c.lead)}</p>` : '',
        tours.length ? `<h2>${esc(c.gridTitle)}</h2><ul>${tours.join('')}</ul>` : '',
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
