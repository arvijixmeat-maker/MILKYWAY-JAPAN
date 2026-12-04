import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useUser } from '../contexts/UserContext';
import { ChatEmpty, ChatFrame } from '../components/chat-seed/chatParts';
import { CHAT_ICON, chatDate, chatStamp, type ChatRoomRow } from '../components/chat-seed/chatUtils';
import { SIcon } from '../components/common-shell/ShellIcons';
import { SI } from '../components/common-shell/seed';
import { SEED, Spinner } from '../design-system';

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
                text="旅仲間募集で、一緒に旅する仲間を探してみてください。"
                action={{ label: '旅仲間募集を見る', onClick: () => navigate('/travel-mates') }}
            />
        );
    } else {
        body = (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {sorted.map((room) => (
                    <li key={room.id} style={{ borderBottom: `1px solid ${SEED.color.gray100}` }}>
                        <button
                            type="button"
                            onClick={() => navigate(`/chats/${room.id}`)}
                            style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: '14px 16px', border: 0, background: 'transparent', textAlign: 'left', fontFamily: 'inherit', color: SEED.color.gray900, cursor: 'pointer' }}
                        >
                            <span style={{ width: 48, height: 48, flexShrink: 0, borderRadius: 999, background: SEED.color.mint50, color: SEED.color.mint700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <SIcon d={SI.mates} size={24} />
                            </span>
                            <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                                <span style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
                                    <span style={{ fontSize: 15, fontWeight: 700 }}>旅仲間とのメッセージ</span>
                                    <span style={{ flexShrink: 0, fontSize: 12, color: SEED.color.gray500 }}>{chatStamp(room.last_message_at || room.updated_at)}</span>
                                </span>
                                <span style={{ fontSize: 14, color: SEED.color.gray600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {room.last_message || 'まだメッセージはありません'}
                                </span>
                            </span>
                        </button>
                    </li>
                ))}
            </ul>
        );
    }

    return (
        <ChatFrame title="メッセージ" onBack={() => navigate(-1)}>
            {body}
        </ChatFrame>
    );
};
