import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useUser } from '../contexts/UserContext';
import { ChatEmpty, ChatFrame } from '../components/chat-seed/chatParts';
import { CHAT_ICON, SEND_ICON, chatStamp, type ChatMessageRow } from '../components/chat-seed/chatUtils';
import { SIcon } from '../components/common-shell/ShellIcons';
import { SEED, Spinner } from '../design-system';
import { useIsDesktop } from '../hooks/useIsDesktop';

export const ChatRoom: React.FC = () => {
    const { id: roomId } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const isDesktop = useIsDesktop();
    const { user, loading: userLoading } = useUser();
    const [messages, setMessages] = useState<ChatMessageRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [newMessage, setNewMessage] = useState('');
    const [sending, setSending] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (userLoading || !roomId || !user) return;

        const fetchMessages = async () => {
            try {
                const data = await api.messages.list(roomId);
                if (Array.isArray(data)) {
                    setMessages(data);
                }
            } catch (e) {
                console.error('Error fetching messages:', e);
            }
            setLoading(false);
        };

        fetchMessages();
    }, [roomId, user, userLoading]);

    // Auto Scroll
    useEffect(() => {
        if (messages.length) messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, [messages]);

    const handleSendMessage = async (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!newMessage.trim() || !user || !roomId || sending) return;

        const content = newMessage.trim();
        setNewMessage(''); // Optimistic clear
        setSending(true);

        try {
            // The server sets the sender from the session.
            const result = await api.messages.create({ room_id: roomId, content });

            // No realtime: add the created message ourselves.
            if (result && result.id) {
                setMessages(prev => [...prev, result]);
            }
        } catch (error) {
            console.error('Send error:', error);
            setNewMessage(content);
            alert('メッセージを送信できませんでした。時間をおいて再度お試しください。');
        } finally {
            setSending(false);
        }
    };

    const canSend = !!newMessage.trim() && !sending;
    const inputBar = user ? (
        <form
            onSubmit={handleSendMessage}
            style={{ position: 'sticky', bottom: 0, zIndex: 30, display: 'flex', alignItems: 'center', gap: 8, background: SEED.color.gray00, borderTop: `1px solid ${SEED.color.gray200}`, padding: isDesktop ? '12px 0 0' : '10px 16px calc(10px + env(safe-area-inset-bottom))' }}
        >
            <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="メッセージを入力"
                aria-label="メッセージ"
                style={{ flex: 1, minWidth: 0, height: 44, padding: '0 16px', borderRadius: 999, border: `1px solid ${SEED.color.gray300}`, background: SEED.color.gray50, fontFamily: 'inherit', fontSize: 16, color: SEED.color.gray900, outline: 'none' }}
            />
            <button
                type="submit"
                disabled={!canSend}
                aria-label="送信"
                style={{ width: 44, height: 44, flexShrink: 0, borderRadius: 999, border: 0, background: canSend ? SEED.color.primary : SEED.color.gray200, color: canSend ? SEED.color.onPrimary : SEED.color.gray500, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, cursor: canSend ? 'pointer' : 'default' }}
            >
                <SIcon d={SEND_ICON} size={20} width={1.8} />
            </button>
        </form>
    ) : undefined;

    let body: React.ReactNode;
    if (userLoading || (user && loading)) {
        body = <div style={{ display: 'flex', justifyContent: 'center', padding: '64px 0' }}><Spinner /></div>;
    } else if (!user) {
        body = (
            <ChatEmpty
                icon={CHAT_ICON}
                title="ログインが必要です"
                text="メッセージを見るにはログインしてください。"
                action={{ label: 'ログインする', onClick: () => navigate('/login', { state: { from: `/chats/${roomId}` } }) }}
            />
        );
    } else if (messages.length === 0) {
        body = <ChatEmpty icon={CHAT_ICON} title="まだメッセージはありません" text="最初のメッセージを送ってみてください。" />;
    } else {
        body = (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: isDesktop ? '8px 0 16px' : '16px' }}>
                {messages.map((msg) => {
                    const isMe = msg.sender_id === user.id;
                    return (
                        <div key={msg.id} style={{ display: 'flex', alignItems: 'flex-end', gap: 6, flexDirection: isMe ? 'row-reverse' : 'row' }}>
                            <div
                                style={{
                                    maxWidth: '75%', padding: '10px 14px', fontSize: 15, lineHeight: 1.6, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere',
                                    borderRadius: isMe ? '16px 4px 16px 16px' : '4px 16px 16px 16px',
                                    background: isMe ? SEED.color.primary : SEED.color.gray100,
                                    color: isMe ? SEED.color.onPrimary : SEED.color.gray900,
                                }}
                            >
                                {msg.content}
                            </div>
                            <span style={{ flexShrink: 0, fontSize: 11, color: SEED.color.gray500 }}>{chatStamp(msg.created_at)}</span>
                        </div>
                    );
                })}
                <div ref={messagesEndRef} />
            </div>
        );
    }

    return (
        <ChatFrame title="メッセージ" onBack={() => navigate('/chats')} bottomBar={inputBar}>
            {body}
        </ChatFrame>
    );
};
