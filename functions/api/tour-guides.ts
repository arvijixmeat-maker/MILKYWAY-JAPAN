import { Hono } from 'hono';
import { requireAdmin } from '../lib/adminAuth';

interface Env {
    DB: any;
    BUCKET?: { put(key: string, value: ArrayBuffer, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown> };
    RESEND_API_KEY: string;
    ADMIN_EMAIL: string;
}

const app = new Hono<{ Bindings: Env }>();

const escapeHtml = (value: unknown) =>
    String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

// GET /api/tour-guides (admin) — rows carry guides' and applicants' phone numbers
app.get('/', requireAdmin, async (c) => {
    const db = c.env.DB;
    try {
        const result = await db.prepare('SELECT * FROM guides ORDER BY created_at DESC').all();
        return c.json(result.results);
    } catch (e: any) {
        return c.json({ error: e.message }, 500);
    }
});

// POST /api/tour-guides/apply (public — no auth required)
// multipart/form-data: name · phone · bio · experience_years · languages / specialties (JSON arrays)
// and an optional `photo` file the form already shrank. Applicants are not signed in and
// /api/upload needs a session, so the photo comes with the application; the server stores it in R2
// only after the checks below pass, so the public form cannot be used as free file storage.
const MAX_APPLY_BYTES = 2 * 1024 * 1024;
const MAX_PHOTO_BYTES = 1.5 * 1024 * 1024;
const PHOTO_TYPES: Record<string, string> = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' };
/** Applications one phone number may send per hour / the whole site accepts per hour. */
const PHONE_HOURLY_LIMIT = 3;
const SITE_HOURLY_LIMIT = 20;

const clip = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const strList = (v: unknown) => {
    let arr: unknown = v;
    if (typeof v === 'string') {
        try { arr = JSON.parse(v); } catch { arr = []; }
    }
    return Array.isArray(arr) ? arr.map((x) => clip(x, 40)).filter(Boolean).slice(0, 20) : [];
};

app.post('/apply', async (c) => {
    const length = Number(c.req.header('content-length') || 0);
    if (length > MAX_APPLY_BYTES) {
        return c.json({ error: 'Request too large', code: 'TOO_LARGE' }, 413);
    }
    let data: Record<string, unknown>;
    try {
        data = await c.req.parseBody();
    } catch {
        return c.json({ error: 'Invalid form' }, 400);
    }
    const db = c.env.DB;
    const id = crypto.randomUUID();

    const name = clip(data.name, 80);
    const phone = clip(data.phone, 40);
    if (!name || !phone) {
        return c.json({ error: 'name and phone are required' }, 400);
    }

    const photo = data.photo instanceof File && data.photo.size > 0 ? data.photo : null;
    const photoExt = photo ? PHOTO_TYPES[(photo.type || '').toLowerCase()] : undefined;
    if (photo && (!photoExt || photo.size > MAX_PHOTO_BYTES)) {
        return c.json({ error: 'Invalid photo', code: 'BAD_PHOTO' }, 400);
    }

    try {
        const recent = await db.prepare(
            `SELECT COUNT(*) AS site, SUM(CASE WHEN phone = ? THEN 1 ELSE 0 END) AS same
               FROM guides WHERE status = 'pending' AND created_at > datetime('now', '-1 hour')`
        ).bind(phone).first();
        if (Number(recent?.same || 0) >= PHONE_HOURLY_LIMIT || Number(recent?.site || 0) >= SITE_HOURLY_LIMIT) {
            return c.json({ error: 'Too many applications', code: 'RATE_LIMITED' }, 429);
        }

        // Applicants never send a URL of their own: only a photo stored here is linked.
        let image = '';
        if (photo && photoExt) {
            if (!c.env.BUCKET) {
                console.error('R2 BUCKET is not bound; saving the application without its photo');
            } else {
                const key = `guides/apply_${id}.${photoExt}`;
                await c.env.BUCKET.put(key, await photo.arrayBuffer(), { httpMetadata: { contentType: photo.type } });
                image = `/api/images/${key}`;
            }
        }

        const languages = strList(data.languages);
        const specialties = strList(data.specialties);
        await db.prepare(
            `INSERT INTO guides (id, name, bio, phone, languages, specialties, image, experience_years, status, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', datetime('now'))`
        ).bind(
            id,
            name,
            clip(data.bio, 2000),
            phone,
            JSON.stringify(languages),
            JSON.stringify(specialties),
            image,
            Math.max(0, Math.min(80, Math.floor(Number(data.experience_years) || 0))),
        ).run();

        // Admin notification email
        if (c.env.RESEND_API_KEY) {
            const adminEmail = c.env.ADMIN_EMAIL || 'arvijixmeat@gmail.com';
            await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${c.env.RESEND_API_KEY}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    from: 'Milkyway Japan <noreply@mongolryokou.com>',
                    to: [adminEmail],
                    subject: `【ガイド申請】${name} 様`,
                    html: `<p>新しいガイド申請が届きました。</p>
                           <p><strong>名前:</strong> ${escapeHtml(name)}</p>
                           <p><strong>電話:</strong> ${escapeHtml(phone)}</p>
                           <p><strong>言語:</strong> ${escapeHtml(languages.join(', '))}</p>
                           <p><strong>専門分野:</strong> ${escapeHtml(specialties.join(', '))}</p>
                           <p><a href="https://mongolryokou.com/admin/guides">管理画面で確認する</a></p>`,
                }),
            }).catch(() => {});
        }

        return c.json({ success: true, id });
    } catch (e: any) {
        return c.json({ error: e.message }, 500);
    }
});

// POST /api/tour-guides (admin create)
app.post('/', requireAdmin, async (c) => {
    const data = await c.req.json();
    const db = c.env.DB;
    const id = data.id || crypto.randomUUID();
    try {
        await db.prepare(
            `INSERT INTO guides (id, name, bio, phone, languages, specialties, image, experience_years, status, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', datetime('now'))`
        ).bind(
            id,
            String(data.name || ''),
            String(data.bio || ''),
            String(data.phone || ''),
            JSON.stringify(data.languages || []),
            JSON.stringify(data.specialties || []),
            String(data.image || ''),
            Number(data.experience_years || 0),
        ).run();
        return c.json({ id, ...data });
    } catch (e: any) {
        return c.json({ error: e.message }, 500);
    }
});

// PUT /api/tour-guides/:id (admin)
app.put('/:id', requireAdmin, async (c) => {
    const id = c.req.param('id');
    const data = await c.req.json();
    const db = c.env.DB;
    try {
        await db.prepare(
            `UPDATE guides SET name=?, bio=?, phone=?, languages=?, specialties=?, image=?, experience_years=?, status=? WHERE id=?`
        ).bind(
            String(data.name || ''),
            String(data.bio || ''),
            String(data.phone || ''),
            JSON.stringify(data.languages || []),
            JSON.stringify(data.specialties || []),
            String(data.image || ''),
            Number(data.experience_years || 0),
            String(data.status || 'active'),
            id
        ).run();
        return c.json({ success: true });
    } catch (e: any) {
        return c.json({ error: e.message }, 500);
    }
});

// DELETE /api/tour-guides/:id (admin)
app.delete('/:id', requireAdmin, async (c) => {
    const id = c.req.param('id');
    const db = c.env.DB;
    try {
        await db.prepare('DELETE FROM guides WHERE id=?').bind(id).run();
        return c.json({ success: true });
    } catch (e: any) {
        return c.json({ error: e.message }, 500);
    }
});

export default app;