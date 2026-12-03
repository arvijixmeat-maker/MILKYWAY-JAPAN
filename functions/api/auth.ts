import { Hono } from 'hono';
import { generateState, generateCodeVerifier, Google } from 'arctic';
import { initializeLucia } from '../lib/auth';
import { verifyPassword } from '../lib/password';
import { setCookie, getCookie } from 'hono/cookie';
import { drizzle } from 'drizzle-orm/d1';
import { users } from '../../src/db/schema/auth';
import { eq } from 'drizzle-orm';

const app = new Hono<{ Bindings: Env }>();

const LOCAL_ADMIN_EMAIL = 'gantumaidar@gmail.com';
const LOCAL_ADMIN_PASSWORD_HASH = '28546834df2b249812883d324084fad9:22d36a2d7088cbd1af0f4efac65282444f079fcc14781af664a800ee7a3c8fa2';

async function ensureLocalAuthData(env: Env) {
    if (env.ENVIRONMENT === 'production') return;

    await env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            google_id TEXT UNIQUE,
            email TEXT UNIQUE,
            name TEXT,
            role TEXT DEFAULT 'user',
            avatar_url TEXT,
            password_hash TEXT
        )
    `).run();

    await env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS sessions (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL REFERENCES users(id),
            expires_at INTEGER NOT NULL
        )
    `).run();

    await env.DB.prepare(`
        INSERT OR IGNORE INTO users (id, email, name, role, password_hash)
        VALUES (?, ?, ?, ?, ?)
    `).bind(
        'local-admin',
        LOCAL_ADMIN_EMAIL,
        'Local Admin',
        'admin',
        LOCAL_ADMIN_PASSWORD_HASH
    ).run();
}

// POST /api/auth/login - Admin email/password login
app.post('/login', async (c) => {
    try {
        const { email, password } = await c.req.json();

        if (!email || !password) {
            return c.json({ error: 'Email and password are required' }, 400);
        }

        if (!c.env.DB) {
            return c.json({ error: 'Database binding (DB) is missing in environment' }, 500);
        }

        await ensureLocalAuthData(c.env);

        const db = drizzle(c.env.DB);

        let existingUser;
        try {
            existingUser = await db.select().from(users).where(eq(users.email, email)).get();
        } catch (dbError: any) {
            console.error('Database query failed:', dbError);
            return c.json({ error: `Database error: ${dbError.message || 'Unknown DB error'}` }, 500);
        }

        if (!existingUser || !existingUser.passwordHash) {
            return c.json({ error: 'Invalid email or password' }, 401);
        }

        if (existingUser.role !== 'admin') {
            return c.json({ error: 'Access denied' }, 403);
        }

        let isValid = false;
        try {
            isValid = await verifyPassword(password, existingUser.passwordHash);
        } catch (verifyError: any) {
            console.error('Password verification failed internally:', verifyError);
            return c.json({ error: `Crypto error: ${verifyError.message || 'Unknown crypto error'}` }, 500);
        }

        if (!isValid) {
            return c.json({ error: 'Invalid email or password' }, 401);
        }

        try {
            const lucia = initializeLucia(c.env.DB);
            const session = await lucia.createSession(existingUser.id, {});
            const sessionCookie = lucia.createSessionCookie(session.id);

            c.header("Set-Cookie", sessionCookie.serialize(), { append: true });

            return c.json({ success: true, user: { id: existingUser.id, email: existingUser.email, name: existingUser.name, role: existingUser.role } });
        } catch (sessionError: any) {
            console.error('Session creation failed:', sessionError);
            return c.json({ error: `Session error: ${sessionError.message || 'Unknown session error'}` }, 500);
        }
    } catch (globalError: any) {
        console.error('Global unhandled API error:', globalError);
        return c.json({ error: `Unhandled exception: ${globalError.message || 'Unknown error'}` }, 500);
    }
});

/**
 * True only when the API answers a request made on this computer (`wrangler pages dev`
 * behind the Vite dev server). A deployed site is never reached under these host names,
 * so production and Cloudflare previews always take the real Google login.
 */
function isLocalRequest(url: string) {
    const host = new URL(url).hostname;
    return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
}

const LOCAL_CUSTOMER = { id: 'local-customer', email: 'customer@localhost.test', name: 'ローカル テスト' };

// GET /api/auth/login/google
app.get('/login/google', async (c) => {
    const requested = c.req.query('redirect');
    const safeRedirect = requested && requested.startsWith('/') && !requested.startsWith('//') ? requested : null;

    // Local development: Google cannot send the visitor back to this computer, so the
    // button signs in a fixed test customer at once and opens the my page.
    if (isLocalRequest(c.req.url)) {
        await c.env.DB.prepare('INSERT OR IGNORE INTO users (id, email, name, role) VALUES (?, ?, ?, ?)')
            .bind(LOCAL_CUSTOMER.id, LOCAL_CUSTOMER.email, LOCAL_CUSTOMER.name, 'user')
            .run();
        const lucia = initializeLucia(c.env.DB);
        const session = await lucia.createSession(LOCAL_CUSTOMER.id, {});
        c.header('Set-Cookie', lucia.createSessionCookie(session.id).serialize(), { append: true });
        return c.redirect(safeRedirect ?? '/mypage');
    }

    const origin = new URL(c.req.url).origin;
    const callbackUrl = `${origin}/api/auth/login/google/callback`;
    const google = new Google(c.env.GOOGLE_CLIENT_ID, c.env.GOOGLE_CLIENT_SECRET, callbackUrl);

    const state = generateState();
    const codeVerifier = generateCodeVerifier();

    const url = await google.createAuthorizationURL(state, codeVerifier, ["profile", "email"]);

    setCookie(c, "google_oauth_state", state, {
        path: "/",
        secure: c.env.ENVIRONMENT === "production",
        httpOnly: true,
        maxAge: 60 * 10,
        sameSite: "Lax"
    });

    setCookie(c, "google_code_verifier", codeVerifier, {
        path: "/",
        secure: c.env.ENVIRONMENT === "production",
        httpOnly: true,
        maxAge: 60 * 10,
        sameSite: "Lax"
    });

    // Persist the post-login destination across the Google OAuth bounce so the
    // callback can land the user back on the page they were originally trying
    // to reach. Only same-origin absolute paths are accepted (no //external).
    const requestedRedirect = c.req.query('redirect');
    if (requestedRedirect && requestedRedirect.startsWith('/') && !requestedRedirect.startsWith('//')) {
        setCookie(c, "post_login_redirect", requestedRedirect, {
            path: "/",
            secure: c.env.ENVIRONMENT === "production",
            httpOnly: true,
            maxAge: 60 * 10,
            sameSite: "Lax"
        });
    }

    return c.redirect(url.toString());
});

// GET /api/auth/login/google/callback
app.get('/login/google/callback', async (c) => {
    const code = c.req.query("code");
    const state = c.req.query("state");
    const storedState = getCookie(c, "google_oauth_state");
    const storedCodeVerifier = getCookie(c, "google_code_verifier");

    if (!code || !state || !storedState || !storedCodeVerifier || state !== storedState) {
        return c.json({ error: "Invalid state" }, 400);
    }

    const origin = new URL(c.req.url).origin;
    const callbackUrl = `${origin}/api/auth/login/google/callback`;
    const google = new Google(c.env.GOOGLE_CLIENT_ID, c.env.GOOGLE_CLIENT_SECRET, callbackUrl);

    try {
        const tokens = await google.validateAuthorizationCode(code, storedCodeVerifier);
        const accessToken = tokens.accessToken();
        const response = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
            headers: {
                Authorization: `Bearer ${accessToken}`
            }
        });
        const googleUser: any = await response.json();

        const lucia = initializeLucia(c.env.DB);
        const db = drizzle(c.env.DB);

        // Check if user already exists for this Google account.
        let existingUser = await db.select().from(users).where(eq(users.googleId, googleUser.sub)).get();

        // Fallback: if no Google-linked record was found, match by email and
        // auto-link this Google identity to the existing record. This handles:
        //   - users created by an admin (no googleId set yet)
        //   - users that signed up before the current OAuth flow
        //   - schema migrations that changed/cleared googleId values
        // Without this, the INSERT below would fail the email UNIQUE constraint
        // and the user would be permanently locked out.
        if (!existingUser && googleUser.email) {
            const byEmail = await db.select().from(users).where(eq(users.email, googleUser.email)).get();
            if (byEmail) {
                if (byEmail.googleId && byEmail.googleId !== googleUser.sub) {
                    // The email is already bound to a different Google identity.
                    // Refuse to silently re-link to avoid account takeover.
                    return c.json({
                        error: 'Authentication failed',
                        detail: 'このメールアドレスは別のGoogleアカウントに既に登録されています。'
                    }, 409);
                }
                await db.update(users)
                    .set({
                        googleId: googleUser.sub,
                        name: byEmail.name || googleUser.name,
                        avatarUrl: byEmail.avatarUrl || googleUser.picture,
                    })
                    .where(eq(users.id, byEmail.id))
                    .run();
                existingUser = { ...byEmail, googleId: googleUser.sub };
            }
        }

        let userId = "";

        if (existingUser) {
            userId = existingUser.id;
        } else {
            userId = crypto.randomUUID();
            await db.insert(users).values({
                id: userId,
                googleId: googleUser.sub,
                email: googleUser.email,
                name: googleUser.name,
                avatarUrl: googleUser.picture, // Fixed mapping
                role: 'user' // Default role
            }).run();
        }

        const session = await lucia.createSession(userId, {});
        const sessionCookie = lucia.createSessionCookie(session.id);

        c.header("Set-Cookie", sessionCookie.serialize(), { append: true });

        // Land the user back where they came from when AuthGuard redirected them
        // here. Validate it's a same-origin path before honoring it (defense
        // against open-redirect via crafted cookie). Default to home.
        const stashed = getCookie(c, "post_login_redirect");
        const safeTarget = stashed && stashed.startsWith('/') && !stashed.startsWith('//') ? stashed : '/';
        // Clear the one-shot redirect cookie regardless of whether it was used.
        setCookie(c, "post_login_redirect", "", { path: "/", maxAge: 0 });

        return c.redirect(safeTarget);
    } catch (e: any) {
        console.error('Google OAuth callback error:', e);
        return c.json({ error: "Authentication failed", detail: e?.message || String(e) }, 500);
    }
});

// GET /api/auth/me
app.get('/me', async (c) => {
    // The auth state must never be cached by the browser or any proxy — a stale
    // { user: null } served right after login is exactly what produces an
    // infinite login loop.
    c.header('Cache-Control', 'no-store, no-cache, must-revalidate');

    try {
        const lucia = initializeLucia(c.env.DB);
        const sessionId = getCookie(c, lucia.sessionCookieName);

        if (!sessionId) {
            return c.json({ user: null });
        }

        const { session, user } = await lucia.validateSession(sessionId);

        if (session && session.fresh) {
            const sessionCookie = lucia.createSessionCookie(session.id);
            c.header("Set-Cookie", sessionCookie.serialize(), { append: true });
        }

        if (!session) {
            const sessionCookie = lucia.createBlankSessionCookie();
            c.header("Set-Cookie", sessionCookie.serialize(), { append: true });
        }

        return c.json({ user });
    } catch (e: any) {
        // Never surface a 500 here: the frontend treats a non-OK /me as
        // "logged out" and bounces back to /login, so a transient validation
        // error would loop the user forever. Fail soft to { user: null }.
        console.error('/api/auth/me failed:', e?.message || e);
        return c.json({ user: null });
    }
});

// POST /api/auth/logout
app.post('/logout', async (c) => {
    const lucia = initializeLucia(c.env.DB);
    const sessionId = getCookie(c, lucia.sessionCookieName);

    if (!sessionId) {
        return c.json({ error: "Unauthorized" }, 401);
    }

    await lucia.invalidateSession(sessionId);
    const sessionCookie = lucia.createBlankSessionCookie();
    c.header("Set-Cookie", sessionCookie.serialize(), { append: true });

    return c.json({ success: true });
});

export default app;
