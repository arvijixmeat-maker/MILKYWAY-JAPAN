/**
 * Who may open a chat with whom (旅仲間メッセージ).
 *
 * A chat can only be started between the host of a travel-mate post and a member who sent a
 * 参加リクエスト to it — the same two people who already see each other on that post. This keeps
 * members from messaging strangers by user id. Admins are not limited.
 *
 * Names come from the post (host: author_name / user_name) and the request (requester: user_name),
 * i.e. only what the other person can already see on the post.
 */

export interface ChatLink {
    /** The other person. */
    partner_id: string;
    partner_name: string;
    /** true = the partner hosts the post; false = the partner asked to join my post. */
    partner_is_host: boolean;
    mate_id: string;
    mate_title: string;
    created_at: string;
}

const isMissingTable = (e: unknown) => /no such table/i.test(e instanceof Error ? e.message : String(e));

/** Every post-based link of `userId`, newest request first. Empty until travel_mate_requests exists. */
export async function chatLinks(db: D1Database, userId: string): Promise<ChatLink[]> {
    try {
        const hosts = await db.prepare(
            `SELECT m.user_id AS partner_id,
                    COALESCE(NULLIF(TRIM(m.author_name), ''), NULLIF(TRIM(m.user_name), ''), '') AS partner_name,
                    m.id AS mate_id, COALESCE(m.title, '') AS mate_title, r.created_at AS created_at
             FROM travel_mate_requests r JOIN travel_mates m ON m.id = r.post_id
             WHERE r.user_id = ? AND m.user_id IS NOT NULL AND m.user_id != '' AND m.user_id != ?`
        ).bind(userId, userId).all();
        const requesters = await db.prepare(
            `SELECT r.user_id AS partner_id, COALESCE(NULLIF(TRIM(r.user_name), ''), '') AS partner_name,
                    m.id AS mate_id, COALESCE(m.title, '') AS mate_title, r.created_at AS created_at
             FROM travel_mate_requests r JOIN travel_mates m ON m.id = r.post_id
             WHERE m.user_id = ? AND r.user_id != ?`
        ).bind(userId, userId).all();
        type Row = Omit<ChatLink, 'partner_is_host'>;
        const rows: ChatLink[] = [
            ...((hosts.results || []) as unknown as Row[]).map((r) => ({ ...r, partner_is_host: true })),
            ...((requesters.results || []) as unknown as Row[]).map((r) => ({ ...r, partner_is_host: false })),
        ];
        return rows.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
    } catch (e) {
        if (isMissingTable(e)) return [];
        throw e;
    }
}

/** The link that allows `userId` to chat with `partnerId` about `mateId`, or null. */
export async function findChatLink(db: D1Database, userId: string, partnerId: string, mateId?: string): Promise<ChatLink | null> {
    const links = await chatLinks(db, userId);
    return links.find((l) => l.partner_id === partnerId && (!mateId || l.mate_id === mateId)) ?? null;
}

/** partner id → display name and the post the two are linked by (newest link wins). */
export function linkMap(links: ChatLink[]): Map<string, ChatLink> {
    const map = new Map<string, ChatLink>();
    for (const l of links) if (!map.has(l.partner_id)) map.set(l.partner_id, l);
    return map;
}
