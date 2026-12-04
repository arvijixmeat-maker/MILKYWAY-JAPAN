/** Chat rooms as `/api/chats` returns them. */
export interface ChatRoomRow {
    id: string;
    user1_id: string;
    user2_id: string;
    last_message?: string;
    last_message_at?: string;
    updated_at?: string;
    /** Added by the server for the viewer: the other person and the post that links the two. */
    partner_id?: string;
    partner_name?: string;
    mate_id?: string;
    mate_title?: string;
}

/** The other person's name, or a neutral label when the post no longer tells it. */
export const partnerLabel = (name?: string) => (name || '').trim() || '旅仲間';

/** Messages as `/api/messages` returns them. */
export interface ChatMessageRow {
    id: string;
    room_id: string;
    sender_id: string;
    content: string;
    created_at: string;
}

export const SEND_ICON = 'M4 12l16-8-6 16-2.5-6.5zM11.5 13.5L20 4';
export const CHAT_ICON = 'M5 4.5h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z';

/** D1 stores UTC as "YYYY-MM-DD HH:MM:SS" (no zone); Safari cannot parse the space form. */
export function chatDate(value?: string): Date | null {
    if (!value) return null;
    const iso = /^\d{4}-\d{2}-\d{2} \d/.test(value) ? `${value.replace(' ', 'T')}Z` : value;
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? null : d;
}

/** Today → 14:05, otherwise 12/3. */
export function chatStamp(value?: string): string {
    const d = chatDate(value);
    if (!d) return '';
    const now = new Date();
    if (d.toDateString() === now.toDateString()) return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
    return `${d.getMonth() + 1}/${d.getDate()}`;
}
