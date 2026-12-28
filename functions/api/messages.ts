import { Hono } from 'hono';
import { requireAuth } from '../lib/userAuth';
import { createNotification } from './notifications/index';

/** Longest message accepted (characters). */
const MAX_LENGTH = 2000;

type Bindings = {
    DB: D1Database;
};

const messages = new Hono<{ Bindings: Bindings; Variables: { user: any } }>();

// Messages are private: only the two participants of a room (and admins) may read or post.
messages.use('*', requireAuth);

/** 'ok' when the user may use the room, otherwise the reason. Throws on database errors. */
const roomAccess = async (db: D1Database, roomId: string, user: any): Promise<'ok' | 'missing' | 'forbidden'> => (await loadRoom(db, roomId, user)).access;

const loadRoom = async (db: D1Database, roomId: string, user: { id: string; role?: string }) => {
    const room = await db.prepare('SELECT user1_id, user2_id FROM chat_rooms WHERE id = ?').bind(roomId).first<{ user1_id: string; user2_id: string }>();
    if (!room) return { access: 'missing' as const, room: null };
    if (user.role === 'admin' || room.user1_id === user.id || room.user2_id === user.id) return { access: 'ok' as const, room };
    return { access: 'forbidden' as const, room };
};

/** Bell notification for the other participant — one unread notice per room at a time. */
const notifyPartner = async (db: D1Database, room: { user1_id: string; user2_id: string }, senderId: string, roomId: string) => {
    if (room.user1_id !== senderId && room.user2_id !== senderId) return; // an admin reading along
    const partnerId = room.user1_id === senderId ? room.user2_id : room.user1_id;
    const link = `/chats/${roomId}`;
    try {
        const pending = await db.prepare('SELECT id FROM notifications WHERE user_id = ? AND link = ? AND is_read = 0 LIMIT 1').bind(partnerId, link).first();
        if (pending) return;
    } catch {
        return; // notifications table not created yet
    }
    await createNotification(db, { userId: partnerId, type: 'comment', title: 'メッセージが届きました', message: '旅仲間から新しいメッセージが届きました。', link });
};

// List messages for a chat room
messages.get('/', async (c) => {
    const db = c.env.DB;
    const roomId = c.req.query('room_id');

    if (!roomId) {
        return c.json([]);
    }

    try {
        const access = await roomAccess(db, roomId, c.get('user'));
        if (access === 'missing') return c.json([]);
        if (access === 'forbidden') return c.json({ error: 'Forbidden' }, 403);

        const { results } = await db.prepare(
            `SELECT * FROM chat_messages WHERE room_id = ? ORDER BY created_at ASC`
        ).bind(roomId).all();

        return c.json(results || []);
    } catch (error) {
        console.error('Error fetching messages:', error);
        return c.json([]);
    }
});

// Send a message
messages.post('/', async (c) => {
    const db = c.env.DB;

    try {
        const body = await c.req.json();
        const room_id = typeof body?.room_id === 'string' ? body.room_id : '';
        const content = typeof body?.content === 'string' ? body.content.trim() : '';
        // The sender is always the signed-in user, whatever the body says.
        const user = c.get('user');
        const sender_id = user.id;

        if (!room_id || !content) {
            return c.json({ error: 'room_id and content are required' }, 400);
        }
        if (content.length > MAX_LENGTH) {
            return c.json({ error: `メッセージは${MAX_LENGTH}文字以内で入力してください。` }, 400);
        }

        const { access, room } = await loadRoom(db, room_id, user);
        if (access === 'missing') return c.json({ error: 'Room not found' }, 404);
        if (access === 'forbidden') return c.json({ error: 'Forbidden' }, 403);

        const id = crypto.randomUUID().replace(/-/g, '');
        await db.prepare(
            `INSERT INTO chat_messages (id, room_id, sender_id, content) VALUES (?, ?, ?, ?)`
        ).bind(id, room_id, sender_id, content).run();

        // Update last message in chat room
        await db.prepare(
            `UPDATE chat_rooms SET last_message = ?, last_message_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`
        ).bind(content, room_id).run();

        if (room) await notifyPartner(db, room, sender_id, room_id);

        const newMessage = await db.prepare('SELECT * FROM chat_messages WHERE id = ?').bind(id).first();
        return c.json(newMessage);
    } catch (error) {
        console.error('Error sending message:', error);
        return c.json({ error: 'Failed to send message' }, 500);
    }
});

export default messages;
