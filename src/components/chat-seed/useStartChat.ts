import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';

/** Server messages meant for the member are Japanese; anything else gets a generic line. */
const HAS_JA = /[぀-ヿ一-鿿]/;

/**
 * Opens (or finds) the chat room with someone linked by a 参加リクエスト and moves to it.
 * `busy` is the partner id being opened, so a list can show a spinner on that row only.
 */
export function useStartChat() {
    const navigate = useNavigate();
    const [busy, setBusy] = useState<string | null>(null);

    const start = async (partnerId: string, mateId?: string) => {
        if (busy || !partnerId) return;
        setBusy(partnerId);
        try {
            const room = await api.chats.create({ partner_id: partnerId, mate_id: mateId });
            if (!room?.id) throw new Error('');
            navigate(`/chats/${room.id}`);
        } catch (e) {
            const message = e instanceof Error ? e.message : '';
            alert(HAS_JA.test(message) ? message : 'メッセージを開始できませんでした。時間をおいて再度お試しください。');
        } finally {
            setBusy(null);
        }
    };

    return { start, busy };
}
