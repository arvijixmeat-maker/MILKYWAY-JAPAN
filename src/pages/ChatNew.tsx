import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api, type ChatPartner } from '../lib/api';
import { useUser } from '../contexts/UserContext';
import { ChatEmpty, ChatFrame } from '../components/chat-seed/chatParts';
import { CHAT_ICON, partnerLabel } from '../components/chat-seed/chatUtils';
import { useStartChat } from '../components/chat-seed/useStartChat';
import { cleanTitle } from '../components/desktop-primitives/mwTokens';
import { SEED, Spinner } from '../design-system';

const CHEVRON = 'M9 5l7 7-7 7';

/** What links the two, under the name: 「タイトル」の主催者 / 「タイトル」に参加リクエスト. */
const linkText = (p: ChatPartner) => {
    const title = cleanTitle(p.mate_title || '') || '旅仲間募集';
    return p.partner_is_host ? `「${title}」の主催者` : `「${title}」に参加リクエスト`;
};

/**
 * 新しいメッセージ (/chats/new): pick someone to message. Only people linked by a 参加リクエスト
 * are listed — the hosts of posts you asked to join, and members who asked to join your posts.
 */
export const ChatNew: React.FC = () => {
    const navigate = useNavigate();
    const { user, loading: userLoading } = useUser();
    const { start, busy } = useStartChat();
    const { data: partners = [], isLoading } = useQuery<ChatPartner[]>({
        queryKey: ['chatPartners', user?.id],
        enabled: !!user,
        staleTime: 0,
        queryFn: () => api.chats.partners().then((r) => (Array.isArray(r) ? r : [])).catch(() => []),
    });

    let body: React.ReactNode;
    if (userLoading || (user && isLoading)) {
        body = <div style={{ display: 'flex', justifyContent: 'center', padding: '64px 0' }}><Spinner /></div>;
    } else if (!user) {
        body = (
            <ChatEmpty
                icon={CHAT_ICON}
                title="ログインが必要です"
                text="メッセージを送るにはログインしてください。"
                action={{ label: 'ログインする', onClick: () => navigate('/login', { state: { from: '/chats/new' } }) }}
            />
        );
    } else if (partners.length === 0) {
        body = (
            <ChatEmpty
                icon={CHAT_ICON}
                title="メッセージを送れる相手がいません"
                text="旅仲間募集で参加リクエストを送ると、その募集の主催者とメッセージができます。あなたの募集に届いたリクエストの相手にも送れます。"
                action={{ label: '旅仲間募集を見る', onClick: () => navigate('/travel-mates') }}
            />
        );
    } else {
        body = (
            <>
                <p style={{ margin: '0 0 8px', padding: '12px 16px 0', fontSize: 13, lineHeight: 1.7, color: SEED.color.gray600 }}>
                    参加リクエストでつながった方にメッセージを送れます。
                </p>
                <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                    {partners.map((p) => {
                        const name = partnerLabel(p.partner_name);
                        const opening = busy === p.partner_id;
                        return (
                            <li key={`${p.partner_id}-${p.mate_id}`} style={{ borderBottom: `1px solid ${SEED.color.gray100}` }}>
                                <button
                                    type="button"
                                    onClick={() => start(p.partner_id, p.mate_id)}
                                    disabled={!!busy}
                                    aria-label={`${name}さんにメッセージを送る`}
                                    style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: '14px 16px', border: 0, background: 'transparent', textAlign: 'left', fontFamily: 'inherit', color: SEED.color.gray900, cursor: busy ? 'default' : 'pointer' }}
                                >
                                    <span aria-hidden="true" style={{ width: 44, height: 44, flexShrink: 0, borderRadius: 999, background: SEED.color.mint50, color: SEED.color.mint700, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, fontWeight: 700 }}>
                                        {name.charAt(0).toUpperCase()}
                                    </span>
                                    <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                                        <span style={{ fontSize: 15, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</span>
                                        <span style={{ fontSize: 13, color: SEED.color.gray600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{linkText(p)}</span>
                                    </span>
                                    {opening ? (
                                        <Spinner size="small" />
                                    ) : (
                                        <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={SEED.color.gray400} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={CHEVRON} /></svg>
                                    )}
                                </button>
                            </li>
                        );
                    })}
                </ul>
            </>
        );
    }

    return (
        <ChatFrame title="新しいメッセージ" onBack={() => navigate('/chats')}>
            {body}
        </ChatFrame>
    );
};
