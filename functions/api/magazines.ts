import { Hono } from 'hono';
import { isAdminRequest, requireAdmin } from '../lib/adminAuth';
import { BLOG_ID_PREFIX, seedBlogPostsOnce } from '../lib/blogSeed';
import { SITE_ARTICLE_IDS, seedSiteArticlesOnce } from '../lib/articleSeed';
import { findMagazine } from '../lib/magazineLookup';
import { seedMagazineSeoOnce } from '../lib/magazineSeoSeed';
import { fixQuoteLinks, normalizeSlug, serializeSeoMeta, slugProblem } from '../../src/lib/magazineSeo';
import { isLiveMagazine, magazineDateMs, normalizePublishAt, publicMagazineRow } from '../../src/lib/magazineSchedule';

const app = new Hono<{ Bindings: Env }>();

/** 게시 여부 — 저장 칸은 is_published. 예전 화면이 보내던 is_active 도 받는다(값이 없으면 게시). */
const publishedFlag = (data: Record<string, unknown>): number => {
    const v = data.is_published ?? data.is_active ?? data.isActive;
    if (v === undefined || v === null) return 1;
    return v === true || Number(v) === 1 ? 1 : 0;
};

/**
 * Extract `src` from a pasted Google Maps iframe HTML, or pass through
 * a raw URL. Anything else returns null so the frontend can hide the map.
 */
const sanitizeEmbedUrl = (raw: string | null | undefined): string | null => {
    if (!raw) return null;
    const v = String(raw).trim();
    if (!v) return null;
    const srcMatch = v.match(/src=["']([^"']+)["']/i);
    const url = srcMatch ? srcMatch[1] : v;
    if (!/^https?:\/\//i.test(url)) return null;
    if (!/google\.com\/maps/i.test(url)) return null;
    return url;
};

type SeoInput = { slug: string | null; seoMeta: string | null } | null;

/**
 * 요청의 slug · seo_meta 를 저장할 값으로. 보내지 않았으면 null(그 칸은 건드리지 않음).
 * 주소가 잘못됐거나 다른 글이 쓰고 있으면 { error }.
 */
async function readSeoInput(db: any, data: Record<string, any>, selfId: string): Promise<SeoInput | { error: string; status: 400 | 409 }> {
    if (!('slug' in data) && !('seo_meta' in data) && !('seoMeta' in data)) return null;
    const slug = normalizeSlug(String(data.slug ?? ''));
    const problem = slugProblem(slug);
    if (problem) return { error: problem, status: 400 };
    if (slug) {
        try {
            const taken = await db.prepare('SELECT id FROM magazines WHERE (slug = ? OR id = ?) AND id != ? LIMIT 1')
                .bind(slug, slug, selfId).first();
            if (taken) return { error: `주소 「${slug}」는 다른 글이 쓰고 있어요.`, status: 409 };
        } catch { /* slug 칸이 아직 없음 — 저장 단계에서 안내 */ }
    }
    return { slug: slug || null, seoMeta: serializeSeoMeta(data.seo_meta ?? data.seoMeta) };
}

/** slug · seo_meta 저장. 칸이 없으면(마이그레이션 전) false — 나머지 글 내용은 이미 저장됨. */
async function writeSeo(db: any, id: string, seo: SeoInput): Promise<boolean | undefined> {
    if (!seo) return undefined;
    try {
        await db.prepare('UPDATE magazines SET slug = ?, seo_meta = ? WHERE id = ?').bind(seo.slug, seo.seoMeta, id).run();
        return true;
    } catch (e) {
        console.error('[magazines seo] not saved (run /api/migrate-db?)', e);
        return false;
    }
}
/**
 * 예약 발행 시각(publish_at) 저장 — 보내지 않았으면 건드리지 않음(undefined).
 * 칸이 없으면(마이그레이션 전) false. src/lib/magazineSchedule.ts
 */
async function writeSchedule(db: any, id: string, data: Record<string, any>): Promise<boolean | undefined> {
    if (!('publish_at' in data) && !('publishAt' in data)) return undefined;
    const value = normalizePublishAt(data.publish_at ?? data.publishAt);
    if (value === undefined) return undefined;
    try {
        await db.prepare('UPDATE magazines SET publish_at = ? WHERE id = ?').bind(value, id).run();
        return true;
    } catch (e) {
        console.error('[magazines schedule] not saved (run /api/migrate-db?)', e);
        return false;
    }
}
const SCHEDULE_NOT_SAVED = '예약 발행 시각은 저장되지 않았어요(지금 발행 상태 그대로). 관리자 로그인 상태에서 /api/migrate-db 를 한 번 열어 주세요.';
/** 저장 응답의 안내 — 검색 설정 · 예약 시각이 저장되지 않았을 때 */
const saveWarnings = (seoSaved: boolean | undefined, scheduleSaved: boolean | undefined) => {
    const warnings = [seoSaved === false ? SEO_NOT_SAVED : '', scheduleSaved === false ? SCHEDULE_NOT_SAVED : ''].filter(Boolean);
    return {
        ...(seoSaved === false ? { seoSaved } : {}),
        ...(scheduleSaved === false ? { scheduleSaved } : {}),
        ...(warnings.length ? { warning: warnings.join(' ') } : {}),
    };
};

const SEO_NOT_SAVED = '검색 설정(주소 · 검색 제목 · FAQ · 사진 설명)은 저장되지 않았어요. 관리자 로그인 상태에서 /api/migrate-db 를 한 번 열어 주세요.';

// GET /api/magazines  (?summary=1 leaves out the article bodies)
app.get('/', async (c) => {
    const db = c.env.DB;
    try { await seedBlogPostsOnce(db); } catch (e) { console.error('[magazines blog seed] failed', e); }
    try { await seedSiteArticlesOnce(db); } catch (e) { console.error('[magazines article seed] failed', e); }
    try { await seedMagazineSeoOnce(db); } catch (e) { console.error('[magazines seo seed] failed', e); }
    try {
        const result = await db.prepare('SELECT * FROM magazines ORDER BY created_at DESC').all();
        // 임시저장 · 예약 발행 전 글은 관리자에게만. 고객에게는 글 날짜 = 공개 시각, 새 글 순.
        const admin = await isAdminRequest(c);
        const now = Date.now();
        const all = (result.results || []) as Record<string, unknown>[];
        const rows = admin
            ? all
            : all.filter((row) => isLiveMagazine(row, now))
                .sort((a, b) => magazineDateMs(b) - magazineDateMs(a))
                .map(publicMagazineRow);
        if (c.req.query('summary')) {
            return c.json(rows.map((row: Record<string, unknown>) => {
                const rest = { ...row };
                delete rest.content;
                return rest;
            }));
        }
        return c.json(rows);
    } catch (e: any) {
        return c.json({ error: e.message }, 500);
    }
});

// GET /api/magazines/:id
app.get('/:id', async (c) => {
    const id = c.req.param('id');
    const db = c.env.DB;
    if (id.startsWith(BLOG_ID_PREFIX)) {
        try { await seedBlogPostsOnce(db); } catch (e) { console.error('[magazines blog seed] failed', e); }
    }
    if (SITE_ARTICLE_IDS.has(id)) {
        try { await seedSiteArticlesOnce(db); } catch (e) { console.error('[magazines article seed] failed', e); }
    }
    try { await seedMagazineSeoOnce(db); } catch (e) { console.error('[magazines seo seed] failed', e); }
    try {
        const result = await findMagazine(db, id);
        if (!result) return c.json({ error: 'Not found' }, 404);
        // 임시저장 · 예약 발행 전 글은 관리자만 볼 수 있다.
        if (isLiveMagazine(result)) return c.json(publicMagazineRow(result));
        if (!(await isAdminRequest(c))) return c.json({ error: 'Not found' }, 404);
        return c.json(result);
    } catch (e: any) {
        return c.json({ error: e.message }, 500);
    }
});

// POST /api/magazines
app.post('/', requireAdmin, async (c) => {
    const data = await c.req.json();
    const db = c.env.DB;
    const id = data.id || crypto.randomUUID();
    const seo = await readSeoInput(db, data, id);
    if (seo && 'error' in seo) return c.json({ error: seo.error }, seo.status);
    const mapEmbedUrl = sanitizeEmbedUrl(data.map_embed_url ?? data.mapEmbedUrl);
    const locationHours = typeof data.location_hours === 'string'
        ? data.location_hours
        : (data.location_hours ? JSON.stringify(data.location_hours) : null);
    try {
        await db.prepare(
            `INSERT INTO magazines
                (id, title, subtitle, content, thumbnail, category, author, author_image, is_published,
                 location_name, location_address, location_phone, location_website,
                 location_hours, map_embed_url, map_query)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(
            id,
            data.title,
            data.subtitle || '',
            fixQuoteLinks(data.content || ''),
            data.thumbnail || '',
            data.category || '',
            data.author || '',
            data.author_image ?? data.authorImage ?? null,
            publishedFlag(data),
            data.location_name ?? data.locationName ?? null,
            data.location_address ?? data.locationAddress ?? null,
            data.location_phone ?? data.locationPhone ?? null,
            data.location_website ?? data.locationWebsite ?? null,
            locationHours,
            mapEmbedUrl,
            data.map_query ?? data.mapQuery ?? null,
        ).run();
        const seoSaved = await writeSeo(db, id, seo);
        const scheduleSaved = await writeSchedule(db, id, data);
        return c.json({ id, ...data, ...saveWarnings(seoSaved, scheduleSaved) });
    } catch (e: any) {
        return c.json({ error: e.message }, 500);
    }
});

// PUT /api/magazines/:id
app.put('/:id', requireAdmin, async (c) => {
    const id = c.req.param('id');
    const data = await c.req.json();
    const db = c.env.DB;
    const seo = await readSeoInput(db, data, id);
    if (seo && 'error' in seo) return c.json({ error: seo.error }, seo.status);
    const mapEmbedUrl = sanitizeEmbedUrl(data.map_embed_url ?? data.mapEmbedUrl);
    const locationHours = typeof data.location_hours === 'string'
        ? data.location_hours
        : (data.location_hours ? JSON.stringify(data.location_hours) : null);
    try {
        await db.prepare(
            `UPDATE magazines SET
                title=?, subtitle=?, content=?, thumbnail=?, category=?, author=?, author_image=?, is_published=?,
                location_name=?, location_address=?, location_phone=?, location_website=?,
                location_hours=?, map_embed_url=?, map_query=?,
                updated_at=datetime('now')
             WHERE id=?`
        ).bind(
            data.title,
            data.subtitle || '',
            fixQuoteLinks(data.content || ''),
            data.thumbnail || '',
            data.category || '',
            data.author || '',
            data.author_image ?? data.authorImage ?? null,
            publishedFlag(data),
            data.location_name ?? data.locationName ?? null,
            data.location_address ?? data.locationAddress ?? null,
            data.location_phone ?? data.locationPhone ?? null,
            data.location_website ?? data.locationWebsite ?? null,
            locationHours,
            mapEmbedUrl,
            data.map_query ?? data.mapQuery ?? null,
            id,
        ).run();
        const seoSaved = await writeSeo(db, id, seo);
        const scheduleSaved = await writeSchedule(db, id, data);
        return c.json({ success: true, ...saveWarnings(seoSaved, scheduleSaved) });
    } catch (e: any) {
        return c.json({ error: e.message }, 500);
    }
});

// DELETE /api/magazines/:id
app.delete('/:id', requireAdmin, async (c) => {
    const id = c.req.param('id');
    const db = c.env.DB;
    try {
        await db.prepare('DELETE FROM magazines WHERE id=?').bind(id).run();
        return c.json({ success: true });
    } catch (e: any) {
        return c.json({ error: e.message }, 500);
    }
});

export default app;
