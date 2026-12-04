import { Hono } from 'hono';
import { requireAuth } from '../lib/userAuth';
import { chatLinks, findChatLink, linkMap, type ChatLink } from '../lib/chatLinks';

type Bindings = {
    DB: D1Database;
};

const chats = new Hono<{ Bindings: Bindings; Variables: { user: any } }>();

// Chats are private: a room is visible to its two participants (and admins) only.
chats.use('*', requireAuth);

const isParticipant = (room: any, userId: string) => room.user1_id === userId || room.user2_id === userId;

/** Partner name and the post the two are linked by, as the viewer may see them. */
type RoomRow = Record<string, unknown> & { user1_id: string; user2_id: string };
const withPartner = (room: RoomRow, viewerId: string, links: Map<string, ChatLink>) => {
    if (!isParticipant(room, viewerId)) return room;
    const partnerId = room.user1_id === viewerId ? room.user2_id : room.user1_id;
    const link = links.get(partnerId);
    return {
        ...room,
        partner_id: partnerId,
        partner_name: link?.partner_name || '',
        mate_id: link?.mate_id || '',
        mate_title: link?.mate_title || '',
    };
};

// Create chats table if it doesn't exist
const ensureTable = async (db: D1Database) => {
    await db.exec(`
        CREATE TABLE IF NOT EXISTS chat_rooms (
            id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
            user1_id TEXT NOT NULL,
            user2_id TEXT NOT NULL,
            last_message TEXT DEFAULT '',
            last_message_at TEXT DEFAULT (datetime('now')),
            created_at TEXT DEFAULT (datetime('now')),
            updated_at TEXT DEFAULT (datetime('now'))
        )
    `);
    await db.exec(`
        CREATE TABLE IF NOT EXISTS chat_messages (
            id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
            room_id TEXT NOT NULL,
            sender_id TEXT NOT NULL,
            content TEXT NOT NULL,
            created_at TEXT DEFAULT (datetime('now')),
            FOREIGN KEY (room_id) REFERENCES chat_rooms(id)
        )
    `);
};

// List chat rooms for the current user
chats.get('/', async (c) => {
    const db = c.env.DB;
    await ensureTable(db);

    // The signed-in user's rooms; only an admin may list another user's.
    const user = c.get('user');
    const requested = c.req.query('user_id');
    const userId = user.role === 'admin' && requested ? requested : user.id;

    try {
        const { results } = await db.prepare(
            `SELECT * FROM chat_rooms 
             WHERE user1_id = ? OR user2_id = ? 
             ORDER BY last_message_at DESC`
        ).bind(userId, userId).all();

        const links = linkMap(await chatLinks(db, userId));
        return c.json(((results || []) as RoomRow[]).map((room) => withPartner(room, userId, links)));
    } catch (error) {
        console.error('Error fetching chat rooms:', error);
        return c.json([]);
    }
});

// People the signed-in user may start a chat with: hosts of posts they asked to join,
// and members who asked to join their posts. Registered before '/:id'.
chats.get('/partners', async (c) => {
    const db = c.env.DB;
    const user = c.get('user');
    try {
        return c.json(await chatLinks(db, user.id));
    } catch (error) {
        console.error('Error fetching chat partners:', error);
        return c.json([]);
    }
});

// Get a single chat room
chats.get('/:id', async (c) => {
    const db = c.env.DB;
    await ensureTable(db);
    const id = c.req.param('id');

    try {
        const room = await db.prepare('SELECT * FROM chat_rooms WHERE id = ?').bind(id).first<RoomRow>();
        if (!room) {
            return c.json({ error: 'Room not found' }, 404);
        }
        const user = c.get('user');
        if (user.role !== 'admin' && !isParticipant(room, user.id)) {
            return c.json({ error: 'Forbidden' }, 403);
        }
        const links = isParticipant(room, user.id) ? linkMap(await chatLinks(db, user.id)) : new Map<string, ChatLink>();
        return c.json(withPartner(room, user.id, links));
    } catch (error) {
        console.error('Error fetching chat room:', error);
        return c.json({ error: 'Failed to fetch room' }, 500);
    }
});

// Create or find existing chat room
chats.post('/', async (c) => {
    const db = c.env.DB;
    await ensureTable(db);

    try {
        const body = await c.req.json();
        const partner_id = typeof body?.partner_id === 'string' ? body.partner_id : '';
        const mate_id = typeof body?.mate_id === 'string' ? body.mate_id : undefined;
        // The room is always opened by the signed-in user, whatever the body says.
        const user = c.get('user');
        const user_id = user.id;

        if (!partner_id || partner_id === user_id) {
            return c.json({ error: 'partner_id is required' }, 400);
        }

        // Members may only message the host of a post they asked to join, or someone who asked to join theirs.
        if (user.role !== 'admin' && !(await findChatLink(db, user_id, partner_id, mate_id))) {
            return c.json({ error: '参加リクエストでつながった方とのみメッセージを始められます。' }, 403);
        }

        const links = linkMap(await chatLinks(db, user_id));

        // Check if room already exists between these two users
        const existingRoom = await db.prepare(
            `SELECT * FROM chat_rooms 
             WHERE (user1_id = ? AND user2_id = ?) OR (user1_id = ? AND user2_id = ?)`
        ).bind(user_id, partner_id, partner_id, user_id).first<RoomRow>();

        if (existingRoom) {
            return c.json(withPartner(existingRoom, user_id, links));
        }

        // Create new room
        const id = crypto.randomUUID().replace(/-/g, '');
        await db.prepare(
            `INSERT INTO chat_rooms (id, user1_id, user2_id) VALUES (?, ?, ?)`
        ).bind(id, user_id, partner_id).run();

        const newRoom = await db.prepare('SELECT * FROM chat_rooms WHERE id = ?').bind(id).first<RoomRow>();
        return c.json(newRoom ? withPartner(newRoom, user_id, links) : null);
    } catch (error) {
        console.error('Error creating chat room:', error);
        return c.json({ error: 'Failed to create chat room' }, 500);
    }
});

export default chats;
