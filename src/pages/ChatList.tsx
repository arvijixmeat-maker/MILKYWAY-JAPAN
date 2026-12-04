import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useUser } from '../contexts/UserContext';
import { ChatEmpty, ChatFrame } from '../components/chat-seed/chatParts';
import { CHAT_ICON, chatDate, chatStamp, partnerLabel, type ChatRoomRow } from '../components/chat-seed/chatUtils';
import { cleanTitle } from '../components/desktop-primitives/mwTokens';
import { PlusGlyph } from '../components/mates-mobile/matesMobileUi';
import { BoxButton, SEED, Spinner } from '../design-system';

export const ChatList: React.FC = () => {
    const navigate = useNavigate();
    const { user, loading: userLoading } = useUser();
    const [rooms, setRooms] = useState<ChatRoomRow[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (userLoading || !user) return;

        const fetchRooms = async () => {
            setLoading(true);
            try {
                const data = await api.chats.list();
                if (Array.isArray(data)) {
                    setRooms(data);
                }
            } catch (error) {
                console.error('Error fetching rooms:', error);
            }
            setLoading(false);
        };

        fetchRooms();
    }, [user, userLoading]);

    const sorted = [...rooms].sort((a, b) => (chatDate(b.last_message_at || b.updated_at)?.getTime() || 0) - (chatDate(a.last_message_at || a.updated_at)?.getTime() || 0));

    let body: React.ReactNode;
    if (userLoading || (user && loading)) {
        body = <div style={{ display: 'flex', justifyContent: 'center', padding: '64px 0' }}><Spinner /></div>;
    } else if (!user) {
        body = (
            <ChatEmpty
                icon={CHAT_ICON}
                title="ログインが必要です"
                text="メッセージを見るにはログインしてください。"
                action={{ label: 'ログインする', onClick: () => navigate('/login', { state: { from: '/chats' } }) }}
            />
        );
    } else if (sorted.length === 0) {
        body = (
            <ChatEmpty
                icon={CHAT_ICON}
                title="メッセージはまだありません"
                text="旅仲間募集の参加リクエストでつながった方とメッセージができます。"
                action={{ label: 'メッセージを始める', onClick: () => navigate('/chats/new') }}
            />
        );
    } else {
        body = (
            <>
            <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '12px 16px 4px' }}>
                <BoxButton size="small" variant="tertiary" prefix={<PlusGlyph />} onClick={() => navigate('/chats/new')}>
                    新しいメッセージ
                </BoxButton>
            </div>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {sorted.map((room) => (
                    <li key={room.id} style={{ borderBottom: `1px solid ${SEED.color.gray100}` }}>
                        <button
                            type="button"
                            onClick={() => navigate(`/chats/${room.id}`)}
                            style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: '14px 16px', border: 0, background: 'transparent', textAlign: 'left', fontFamily: 'inherit', color: SEED.color.gray900, cursor: 'pointer' }}
                        >
                            <span aria-hidden="true" style={{ width: 48, height: 48, flexShrink: 0, borderRadius: 999, background: SEED.color.mint50, color: SEED.color.mint700, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, fontWeight: 700 }}>
                                {partnerLabel(room.partner_name).charAt(0).toUpperCase()}
                            </span>
                            <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                                <span style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
                                    <span style={{ minWidth: 0, fontSize: 15, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{partnerLabel(room.partner_name)}</span>
                                    <span style={{ flexShrink: 0, fontSize: 12, color: SEED.color.gray500 }}>{chatStamp(room.last_message_at || room.updated_at)}</span>
                                </span>
                                {room.mate_title && (
                                    <span style={{ fontSize: 12, color: SEED.color.mint700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{cleanTitle(room.mate_title)}</span>
                                )}
                                <span style={{ fontSize: 14, color: SEED.color.gray600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {room.last_message || 'まだメッセージはありません'}
                                </span>
                            </span>
                        </button>
                    </li>
                ))}
            </ul>
            </>
        );
    }

    return (
        <ChatFrame title="メッセージ" onBack={() => navigate(-1)}>
            {body}
        </ChatFrame>
    );
};
