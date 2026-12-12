import { Hono } from 'hono';
import { requireAdmin } from '../lib/adminAuth';
import { sendAdminEmail } from '../lib/adminMail';
import { isMissingTable } from '../lib/guideLinks';
import { inviteExpiresAt, inviteState, looksLikeInvite, newInviteToken } from '../lib/guideInvites';
import { MAX_VEHICLE_PHOTOS, guideProfileLineJa, isMissingColumn, readGuideProfile, type GuideProfileFields } from '../lib/guideProfile';

interface Env {
    DB: any;
    BUCKET?: { put(key: string, value: ArrayBuffer, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown> };
    RESEND_API_KEY: string;
    ADMIN_EMAIL: string;
}

const app = new Hono<{ Bindings: Env }>();

/** guides 의 일본어 등급 · 역할 · 차량 칸(migrate-db 2026-12-12) 순서대로 */
const profileBinds = (p: GuideProfileFields) => [p.jlptLevel, p.guideRole, p.hasVehicle, p.vehicleModel, p.vehicleSeats, JSON.stringify(p.vehiclePhotos)];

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

// POST /api/tour-guides/invites (admin) — 가이드 한 사람용 초대 링크 토큰(한 번 · 14일, functions/lib/guideInvites.ts)
app.post('/invites', requireAdmin, async (c) => {
    const token = newInviteToken();
    const createdAt = new Date().toISOString();
    const expiresAt = inviteExpiresAt();
    try {
        await c.env.DB.prepare('INSERT INTO guide_invites (token, created_at, expires_at) VALUES (?, ?, ?)')
            .bind(token, createdAt, expiresAt).run();
        return c.json({ token, expiresAt });
    } catch (e: any) {
        if (isMissingTable(e)) return c.json({ error: 'guide_invites table missing — run /api/migrate-db', code: 'NO_TABLE' }, 503);
        return c.json({ error: e.message }, 500);
    }
});

// GET /api/tour-guides/invite/:token (public) — 등록 화면이 「이 초대 링크가 아직 쓰이는지」만 확인(다른 정보는 주지 않음)
app.get('/invite/:token', async (c) => {
    const token = c.req.param('token');
    if (!looksLikeInvite(token)) return c.json({ state: 'unknown' });
    try {
        const row = await c.env.DB.prepare('SELECT expires_at, used_at FROM guide_invites WHERE token = ?').bind(token).first();
        return c.json({ state: inviteState(row as any) });
    } catch {
        return c.json({ state: 'unknown' });
    }
});

// POST /api/tour-guides/apply (public — no auth required)
// multipart/form-data: name · phone · bio · experience_years · languages / specialties (JSON arrays) ·
// jlpt_level (N1~N5 | none) · guide_role (guide | guide_driver) · vehicle_model · vehicle_seats ·
// vehicle_photo_0..2 (guide-driver's car) and the `photo` file the form already shrank. Auto-approval (owner's call,
// 2026-12-12): an application with every required field (photo · name · phone · bio · at least one language ·
// JLPT level · role, and for a guide-driver the car model and at least one car photo) is saved as 'active' right away; anything
// missing is refused with code MISSING_FIELDS. An optional `invite` token (/guide-register?invite=…) is only recorded
// (used_at) and exempts the hourly limit. Applicants are not signed in and
// /api/upload needs a session, so the photo comes with the application; the server stores it in R2
// only after the checks below pass, so the public form cannot be used as free file storage.
/** 프로필 사진 1장 + 가이드 겸 기사의 차량 사진 최대 3장(화면이 각각 800px WebP 로 줄여 보냄) */
const MAX_APPLY_BYTES = 5 * 1024 * 1024;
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
    const bio = clip(data.bio, 2000);
    const languages = strList(data.languages);
    const specialties = strList(data.specialties);
    const profile = readGuideProfile(data);
    profile.vehiclePhotos = []; // 신청자는 주소를 보내지 않는다 — 여기서 저장한 사진만 연결
    const roleGiven = data.guide_role === 'guide' || data.guide_role === 'guide_driver';
    const photo = data.photo instanceof File && data.photo.size > 0 ? data.photo : null;
    const photoExt = photo ? PHOTO_TYPES[(photo.type || '').toLowerCase()] : undefined;
    if (photo && (!photoExt || photo.size > MAX_PHOTO_BYTES)) {
        return c.json({ error: 'Invalid photo', code: 'BAD_PHOTO' }, 400);
    }
    // 차량 사진(가이드 겸 기사만) — vehicle_photo_0 … _2
    const carPhotos: { file: File; ext: string }[] = [];
    if (profile.guideRole === 'guide_driver') {
        for (let i = 0; i < MAX_VEHICLE_PHOTOS; i++) {
            const f = data[`vehicle_photo_${i}`];
            if (!(f instanceof File) || f.size === 0) continue;
            const ext = PHOTO_TYPES[(f.type || '').toLowerCase()];
            if (!ext || f.size > MAX_PHOTO_BYTES) return c.json({ error: 'Invalid vehicle photo', code: 'BAD_PHOTO' }, 400);
            carPhotos.push({ file: f, ext });
        }
    }

    // 2026-12-12 자동 승인 — 등록 화면의 필수 항목(사진 · 이름 · 전화 8~15자리 · 자기소개 · 언어 1개 이상)을
    // 서버에서도 똑같이 확인한다. 다 채운 등록만 받아서 바로 'active'(배정 목록에 나옴)로 저장.
    const phoneDigits = phone.replace(/\D/g, '').length;
    const missing = [
        !photo && 'photo',
        !name && 'name',
        (phoneDigits < 8 || phoneDigits > 15) && 'phone',
        !bio && 'bio',
        languages.length === 0 && 'languages',
        !profile.jlptLevel && 'jlpt',
        !roleGiven && 'role',
        profile.guideRole === 'guide_driver' && !profile.vehicleModel && 'vehicle_model',
        profile.guideRole === 'guide_driver' && carPhotos.length === 0 && 'vehicle_photos',
    ].filter(Boolean);
    if (missing.length) {
        return c.json({ error: 'Required fields are missing', code: 'MISSING_FIELDS', fields: missing }, 400);
    }

    // 초대 토큰을 먼저 「사용됨」으로 잡는다(동시에 두 번 써도 한 번만 성공). 표가 없거나 못 쓰는 토큰이면 보통 등록.
    // 자동 승인이라 상태는 토큰과 상관없이 'active' — 토큰은 「누구에게 보낸 링크가 쓰였는지」 기록과 시간당 한도 면제에만 쓰인다.
    const invite = clip(data.invite, 64);
    let invited = false;
    if (invite && looksLikeInvite(invite)) {
        try {
            const now = new Date().toISOString();
            const claim = await db.prepare(
                'UPDATE guide_invites SET used_at = ?, guide_id = ? WHERE token = ? AND used_at IS NULL AND expires_at > ?'
            ).bind(now, id, invite, now).run();
            invited = Number(claim?.meta?.changes || 0) === 1;
        } catch { invited = false; }
    }
    const status = 'active';
    const releaseInvite = async () => {
        if (!invited) return;
        try {
            await db.prepare('UPDATE guide_invites SET used_at = NULL, guide_id = NULL WHERE token = ? AND guide_id = ?').bind(invite, id).run();
        } catch { /* 토큰은 쓰인 채로 남음 — 관리자가 새 링크를 만들면 됨 */ }
    };

    try {
        if (!invited) {
            const recent = await db.prepare(
                `SELECT COUNT(*) AS site, SUM(CASE WHEN phone = ? THEN 1 ELSE 0 END) AS same
                   FROM guides WHERE created_at > datetime('now', '-1 hour')`
            ).bind(phone).first();
            if (Number(recent?.same || 0) >= PHONE_HOURLY_LIMIT || Number(recent?.site || 0) >= SITE_HOURLY_LIMIT) {
                return c.json({ error: 'Too many applications', code: 'RATE_LIMITED' }, 429);
            }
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
        if (carPhotos.length && c.env.BUCKET) {
            const urls: string[] = [];
            for (const [i, { file, ext }] of carPhotos.entries()) {
                const key = `guides/vehicle_${id}_${i + 1}.${ext}`;
                await c.env.BUCKET.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type } });
                urls.push(`/api/images/${key}`);
            }
            profile.vehiclePhotos = urls;
        }

        const base = [
            id, name, bio, phone, JSON.stringify(languages), JSON.stringify(specialties), image,
            Math.max(0, Math.min(80, Math.floor(Number(data.experience_years) || 0))), status,
        ];
        try {
            await db.prepare(
                `INSERT INTO guides (id, name, bio, phone, languages, specialties, image, experience_years, status,
                                     jlpt_level, guide_role, has_vehicle, vehicle_model, vehicle_seats, vehicle_photos, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
            ).bind(...base, ...profileBinds(profile)).run();
        } catch (e) {
            if (!isMissingColumn(e)) throw e;
            // migrate-db 전 — 등록은 받되 등급 · 역할은 소개글 끝에 한 줄로 남긴다(관리자가 나중에 옮길 수 있게)
            base[2] = [bio, `【${guideProfileLineJa(profile)}】`, ...profile.vehiclePhotos].join('\n\n');
            await db.prepare(
                `INSERT INTO guides (id, name, bio, phone, languages, specialties, image, experience_years, status, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
            ).bind(...base).run();
        }

        // Admin notification email (받는 주소 · 실패 기록은 adminMail.ts)
        await sendAdminEmail(c.env, '가이드 신청', `【ガイド登録・自動承認】${name} 様`, `<p>新しいガイドが登録され、自動で承認されました（すぐ配置できます${invited ? '・招待リンクから登録' : ''}）。</p>
                           <p><strong>名前:</strong> ${escapeHtml(name)}</p>
                           <p><strong>電話:</strong> ${escapeHtml(phone)}</p>
                           <p><strong>言語:</strong> ${escapeHtml(languages.join(', '))}</p>
                           <p><strong>日本語・役割:</strong> ${escapeHtml(guideProfileLineJa(profile))}</p>
                           <p><strong>専門分野:</strong> ${escapeHtml(specialties.join(', '))}</p>
                           <p><a href="https://mongolryokou.com/admin/guides">管理画面で確認する</a></p>`);

        return c.json({ success: true, id, status, invite: invite ? (invited ? 'used' : 'invalid') : 'none' });
    } catch (e: any) {
        await releaseInvite();
        return c.json({ error: e.message }, 500);
    }
});

// PATCH /api/tour-guides/:id/status (admin) — 승인 대기 1클릭 승인 · 비활성. 다른 칸은 건드리지 않는다.
const GUIDE_STATUSES = new Set(['active', 'pending', 'inactive']);
app.patch('/:id/status', requireAdmin, async (c) => {
    const id = c.req.param('id');
    const body = await c.req.json().catch(() => ({}));
    const status = String((body as any)?.status || '');
    if (!GUIDE_STATUSES.has(status)) return c.json({ error: 'status must be active, pending or inactive' }, 400);
    try {
        const r = await c.env.DB.prepare('UPDATE guides SET status = ? WHERE id = ?').bind(status, id).run();
        if (!Number(r?.meta?.changes || 0)) return c.json({ error: 'Guide not found' }, 404);
        return c.json({ success: true, id, status });
    } catch (e: any) {
        return c.json({ error: e.message }, 500);
    }
});

// POST /api/tour-guides (admin create)
app.post('/', requireAdmin, async (c) => {
    const data = await c.req.json();
    const db = c.env.DB;
    const id = data.id || crypto.randomUUID();
    const base = [
        id,
        String(data.name || ''),
        String(data.bio || ''),
        String(data.phone || ''),
        JSON.stringify(data.languages || []),
        JSON.stringify(data.specialties || []),
        String(data.image || ''),
        Number(data.experience_years || 0),
    ];
    try {
        try {
            await db.prepare(
                `INSERT INTO guides (id, name, bio, phone, languages, specialties, image, experience_years, status,
                                     jlpt_level, guide_role, has_vehicle, vehicle_model, vehicle_seats, vehicle_photos, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, ?, datetime('now'))`
            ).bind(...base, ...profileBinds(readGuideProfile(data))).run();
        } catch (e) {
            if (!isMissingColumn(e)) throw e;
            await db.prepare(
                `INSERT INTO guides (id, name, bio, phone, languages, specialties, image, experience_years, status, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', datetime('now'))`
            ).bind(...base).run();
        }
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
    const base = [
        String(data.name || ''),
        String(data.bio || ''),
        String(data.phone || ''),
        JSON.stringify(data.languages || []),
        JSON.stringify(data.specialties || []),
        String(data.image || ''),
        Number(data.experience_years || 0),
        // 상태를 보내지 않은 수정(가이드 정보만 고침)은 승인 대기를 그대로 둔다 — 승인은 PATCH /:id/status
        GUIDE_STATUSES.has(String(data.status || '')) ? String(data.status) : null,
    ];
    // 일본어 등급 · 역할을 보내지 않은 수정(예전 화면 등)은 그 칸을 그대로 둔다
    const sendsProfile = ['jlpt_level', 'jlptLevel', 'guide_role', 'guideRole'].some((k) => k in data);
    try {
        if (sendsProfile) {
            try {
                await db.prepare(
                    `UPDATE guides SET name=?, bio=?, phone=?, languages=?, specialties=?, image=?, experience_years=?, status=COALESCE(?, status),
                                       jlpt_level=?, guide_role=?, has_vehicle=?, vehicle_model=?, vehicle_seats=?, vehicle_photos=? WHERE id=?`
                ).bind(...base, ...profileBinds(readGuideProfile(data)), id).run();
                return c.json({ success: true });
            } catch (e) {
                if (!isMissingColumn(e)) throw e;
            }
        }
        await db.prepare(
            `UPDATE guides SET name=?, bio=?, phone=?, languages=?, specialties=?, image=?, experience_years=?, status=COALESCE(?, status) WHERE id=?`
        ).bind(...base, id).run();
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