import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSpotImages } from '../../hooks/useSpotImages';
import { BoxButton, SEED, TextButton } from '../../design-system';
import { MW_STICKY_TOP, cleanTitle, isUsableImage } from '../desktop-primitives/mwTokens';
import { DETAIL_STATUS_PILL, PANEL_BG } from '../mates-mobile/matesMobileTheme';
import { JoinRequesterList } from './JoinRequesterList';
import { HostMessageButton } from './MateMessageButton';
import { useStartChat } from '../chat-seed/useStartChat';
import { joinNote, type JoinRequestState } from './joinRequest';
import { AGE_LABEL, GENDER_LABEL, STATUS_LABEL, hideBroken, matePhoto, seatText, timeAgo, toMatePost, useMatePosts, type ApiMatePost } from './matesData';
import { HostAvatar } from './TravelMatesDesktop';

/** Row shape of /api/travel-mates/:id/comments. */
export interface MateComment {
    id: string;
    user_id?: string;
    user_name?: string;
    user_image?: string;
    content?: string;
    created_at?: string;
}

interface Props {
    post: ApiMatePost;
    comments: MateComment[];
    /** Logged-in user id (null when logged out). */
    userId: string | null;
    userName: string;
    isOwner: boolean;
    /** Author or admin: may edit/delete the post and remove any comment on it. */
    canManage: boolean;
    /** 参加リクエスト: the visitor's own request and, for the host / an admin, who asked. */
    join: JoinRequestState;
    /** Resolves true when the comment was saved. */
    onPostComment: (content: string) => Promise<boolean>;
    onDeleteComment: (id: string) => void;
    onLogin: () => void;
    onEdit: () => void;
    onDelete: () => void;
}

const ICON = {
    cal: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4',
    ppl: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 4.5a3.5 3.5 0 010 6.5M18 14c2 .7 3 3 3 6',
    gen: 'M12 12a4 4 0 100-8 4 4 0 000 8zM5 21c0-3.9 3.1-7 7-7s7 3.1 7 7',
    age: 'M12 3v4M8 7h8v4H8zM5 11h14v9H5zM5 15h14',
};
const MAX_MEMBER_DOTS = 10;

export function TravelMateDetailDesktop({ post, comments, userId, userName, isOwner, canManage, join, onPostComment, onDeleteComment, onLogin, onEdit, onDelete }: Props) {
    const navigate = useNavigate();
    const { pick } = useSpotImages();
    const { data: all = [] } = useMatePosts();
    const chat = useStartChat();
    const p = useMemo(() => toMatePost(post), [post]);
    const [draft, setDraft] = useState('');
    const [posting, setPosting] = useState(false);
    const [copied, setCopied] = useState(false);
    const copyTimer = useRef<number | undefined>(undefined);

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }, [p.id]);
    useEffect(() => () => window.clearTimeout(copyTimer.current), []);

    const photo = matePhoto(p, pick);
    const title = cleanTitle(p.title) || p.title;
    const [sbg, sfg] = DETAIL_STATUS_PILL[p.status];
    const related = all.filter((x) => x.id !== p.id && (x.region === p.region || x.styles.some((s) => p.styles.includes(s)))).slice(0, 3);
    const hostPosts = p.userId ? all.filter((x) => x.userId === p.userId).length : 0;

    const facts = [
        { d: ICON.cal, label: '旅行期間', value: p.period, sub: p.nightsLabel },
        { d: ICON.ppl, label: '募集人数', value: p.cap > 0 ? `${p.cap}名` : '未定', sub: p.cap > 0 ? `現在 ${p.joined}名参加中` : '' },
        { d: ICON.gen, label: '性別', value: GENDER_LABEL[p.gender] || GENDER_LABEL.any, sub: '' },
        { d: ICON.age, label: '希望年齢', value: p.ages.length ? p.ages.map((a) => AGE_LABEL[a] || a).join('・') : '指定なし', sub: '' },
    ];

    // Host first, then joined members, then open seats.
    const members = Array.from({ length: Math.min(p.cap, MAX_MEMBER_DOTS) }, (_, k) =>
        k === 0
            ? { key: k, initial: p.initial, label: `${p.host}（ホスト）`, bg: SEED.color.mint200, bd: '0', fg: SEED.color.gray900 }
            : k < p.joined
                ? { key: k, initial: String(k + 1), label: '参加者', bg: SEED.color.mint100, bd: '0', fg: SEED.color.gray900 }
                : { key: k, initial: '＋', label: '空き', bg: 'transparent', bd: '1.5px dashed rgba(255,255,255,0.5)', fg: SEED.color.mint100 },
    );
    const moreSeats = p.cap - members.length;
    const closed = p.status === 'done';

    const submit = async () => {
        const text = draft.trim();
        if (!text || posting) return;
        setPosting(true);
        const ok = await onPostComment(text);
        setPosting(false);
        if (ok) setDraft('');
    };

    const url = () => window.location.href;
    const copy = () => {
        navigator.clipboard?.writeText(url()).then(() => {
            setCopied(true);
            window.clearTimeout(copyTimer.current);
            copyTimer.current = window.setTimeout(() => setCopied(false), 1600);
        }).catch(() => undefined);
    };
    const shareMore = () => {
        if (navigator.share) navigator.share({ title, url: url() }).catch(() => undefined);
        else copy();
    };
    const shareLine = () => window.open(`https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(url())}`, '_blank', 'noopener,noreferrer');


    return (
        <section style={{ maxWidth: 1200, margin: '0 auto', padding: '24px 24px 104px', display: 'flex', flexDirection: 'column', gap: 32, color: SEED.color.gray900 }}>
            <nav aria-label="パンくずリスト" style={{ display: 'flex', gap: 8, fontSize: 13, color: SEED.color.gray600, minWidth: 0 }}>
                <a href="/" onClick={(e) => { e.preventDefault(); navigate('/'); }} style={{ color: SEED.color.gray600, flexShrink: 0, textDecoration: 'none' }}>ホーム</a>
                <span>›</span>
                <a href="/travel-mates" onClick={(e) => { e.preventDefault(); navigate('/travel-mates'); }} style={{ color: SEED.color.gray600, flexShrink: 0, textDecoration: 'none' }}>同行者募集</a>
                <span>›</span>
                <span style={{ color: SEED.color.gray900, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</span>
            </nav>

            <div style={{ display: 'flex', gap: 28, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <div style={{ flex: '1 1 420px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 32 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 13, color: SEED.color.gray600 }}>
                            <span style={{ fontSize: 12, fontWeight: 700, padding: '4px 12px', borderRadius: 999, background: sbg, color: sfg }}>{STATUS_LABEL[p.status]}</span>
                            <span style={{ fontWeight: 700, color: SEED.color.mint700 }}>{p.region}</span>
                            {p.posted && <><span>・</span><span>{p.posted}</span></>}
                            <span>・</span><span>閲覧 {p.views}</span>
                            <span>・</span><span>コメント {comments.length}</span>
                            {canManage && (
                                <span style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
                                    <BoxButton size="xsmall" variant="tertiary" onClick={onEdit}>編集</BoxButton>
                                    <TextButton size="small" variant="danger" bold onClick={onDelete}>削除</TextButton>
                                </span>
                            )}
                        </div>
                        <h1 style={{ margin: 0, fontSize: 'clamp(28px,3.6vw,40px)', fontWeight: 700, lineHeight: 1.3, wordBreak: 'break-word' }}>{title}</h1>
                    </div>

                    <div style={{ position: 'relative', aspectRatio: '16/9', borderRadius: 8, overflow: 'hidden', background: PANEL_BG }}>
                        {isUsableImage(photo) && (
                            <img src={photo} onError={hideBroken} alt={p.image ? title : `${p.region}のイメージ`} decoding="async" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
                        )}
                        <span style={{ position: 'absolute', left: 16, bottom: 16, display: 'inline-flex', alignItems: 'center', height: 32, padding: '0 14px', borderRadius: 999, background: 'rgba(255,255,255,0.94)', fontSize: 12, fontWeight: 700, color: SEED.color.gray900, pointerEvents: 'none' }}>{p.period}</span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 12 }}>
                        {facts.map((f) => (
                            <div key={f.label} style={{ display: 'flex', gap: 14, alignItems: 'flex-start', padding: 18, borderRadius: 8, background: SEED.color.gray50, border: `1px solid ${SEED.color.gray100}` }}>
                                <span style={{ width: 40, height: 40, borderRadius: 8, background: SEED.color.gray00, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={SEED.color.mint700} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={f.d} /></svg>
                                </span>
                                <span style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
                                    <span style={{ fontSize: 12, color: SEED.color.gray600 }}>{f.label}</span>
                                    <span style={{ fontSize: 16, fontWeight: 700 }}>{f.value}</span>
                                    {f.sub && <span style={{ fontSize: 12, color: SEED.color.gray600 }}>{f.sub}</span>}
                                </span>
                            </div>
                        ))}
                    </div>

                    {p.styles.length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            <span style={{ fontSize: 14, fontWeight: 700 }}>旅行スタイル</span>
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                {p.styles.map((s) => (
                                    <span key={s} style={{ height: 36, padding: '0 16px', display: 'inline-flex', alignItems: 'center', borderRadius: 999, background: SEED.color.mint50, border: `1px solid ${SEED.color.mint100}`, fontSize: 13, fontWeight: 700, color: SEED.color.mint700 }}>#{s}</span>
                                ))}
                            </div>
                        </div>
                    )}

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, paddingTop: 32, borderTop: `1px solid ${SEED.color.gray100}` }}>
                        <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>詳細内容</h2>
                        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.9, color: p.description ? SEED.color.gray700 : SEED.color.gray500, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                            {p.description || '説明はまだ追加されていません。'}
                        </p>
                        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: '16px 18px', borderRadius: 8, background: SEED.color.mint50, border: `1px solid ${SEED.color.mint100}` }}>
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={SEED.color.mint700} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0, marginTop: 1 }}>
                                <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" />
                                <path d="M9 12l2 2 4-4" />
                            </svg>
                            <span style={{ fontSize: 13, lineHeight: 1.7, color: SEED.color.gray700 }}>
                                <strong style={{ color: SEED.color.gray900 }}>本サービスは個人同士のマッチングです。</strong>実際にお会いする前にコメントで十分にお話しいただき、ご自身で安全をご確認ください。
                            </span>
                        </div>
                    </div>

                    {/* Comments */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, paddingTop: 32, borderTop: `1px solid ${SEED.color.gray100}` }}>
                        <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>
                            コメント <span style={{ fontSize: 16, fontWeight: 700, color: SEED.color.mint700 }}>{comments.length}</span>
                        </h2>
                        {userId ? (
                            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                                <span style={{ ...avatar, background: SEED.color.primary, color: SEED.color.onPrimary }}>{(userName || 'U').charAt(0).toUpperCase()}</span>
                                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', border: `1.5px solid ${SEED.color.gray200}`, borderRadius: 8, background: SEED.color.gray00, overflow: 'hidden' }}>
                                    <textarea
                                        value={draft}
                                        onChange={(e) => setDraft(e.target.value)}
                                        rows={3}
                                        placeholder="質問や参加の希望を気軽にコメントしましょう"
                                        aria-label="コメント"
                                        style={{ border: 0, outline: 'none', resize: 'vertical', padding: '16px 18px 8px', fontFamily: 'inherit', fontSize: 14, lineHeight: 1.7, color: SEED.color.gray900, background: 'transparent' }}
                                    />
                                    <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '0 10px 10px' }}>
                                        <BoxButton size="small" onClick={submit} disabled={!draft.trim()} loading={posting}>投稿</BoxButton>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, padding: '18px 20px', borderRadius: 8, border: `1.5px solid ${SEED.color.gray200}` }}>
                                <span style={{ fontSize: 14, color: SEED.color.gray600 }}>コメントを書くにはログインが必要です。</span>
                                <BoxButton size="small" onClick={onLogin} style={{ flexShrink: 0 }}>ログイン</BoxButton>
                            </div>
                        )}
                        {comments.length > 0 ? (
                            <div style={{ display: 'flex', flexDirection: 'column' }}>
                                {comments.map((c) => {
                                    const name = (c.user_name || '').trim() || '匿名';
                                    const isHost = !!p.userId && c.user_id === p.userId;
                                    const mine = !!userId && c.user_id === userId;
                                    const img = (c.user_image || '').trim();
                                    return (
                                        <div key={c.id} style={{ display: 'flex', gap: 12, padding: '16px 0', borderTop: `1px solid ${SEED.color.gray100}` }}>
                                            <span style={{ ...avatar, position: 'relative', background: SEED.color.mint100, color: SEED.color.mint700, overflow: 'hidden' }}>
                                                {name.charAt(0).toUpperCase()}
                                                {isUsableImage(img) && <img src={img} onError={hideBroken} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />}
                                            </span>
                                            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                                                <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                                    <strong style={{ fontSize: 14 }}>{name}</strong>
                                                    {isHost && <span style={{ fontSize: 10, fontWeight: 700, color: SEED.color.onPrimary, background: SEED.color.primary, padding: '2px 8px', borderRadius: 999 }}>HOST</span>}
                                                    <span style={{ fontSize: 12, color: SEED.color.gray500 }}>{timeAgo(c.created_at)}</span>
                                                    {(mine || canManage) && (
                                                        <TextButton size="small" variant="secondary-low" onClick={() => onDeleteComment(c.id)} style={{ marginLeft: 'auto' }}>削除</TextButton>
                                                    )}
                                                </span>
                                                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.7, color: SEED.color.gray700, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{c.content}</p>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <div style={{ padding: '36px 20px', borderRadius: 8, background: SEED.color.gray50, textAlign: 'center', fontSize: 13, color: SEED.color.gray600 }}>最初のコメントを残してみましょう</div>
                        )}
                    </div>
                </div>

                <aside style={{ flex: '0 1 330px', minWidth: 280, display: 'flex', flexDirection: 'column', gap: 16, position: 'sticky', top: MW_STICKY_TOP + 24 }}>
                    <div style={{ position: 'relative', overflow: 'hidden', borderRadius: 8, padding: 26, background: PANEL_BG, color: SEED.color.gray00, display: 'flex', flexDirection: 'column', gap: 18 }}>
                        <span style={{ position: 'relative', fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', color: SEED.color.mint200 }}>THIS TRIP</span>
                        {p.cap > 0 && (
                            <>
                                <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
                                    <span style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                                        <span style={{ fontSize: 34, fontWeight: 700 }}>{p.joined}</span>
                                        <span style={{ fontSize: 14, color: SEED.color.mint100 }}>/ {p.cap}名 参加中</span>
                                    </span>
                                    <span style={{ fontSize: 13, fontWeight: 700, color: SEED.color.mint200 }}>{seatText(p)}</span>
                                </div>
                                <div style={{ position: 'relative', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                    {members.map((m) => (
                                        <span key={m.key} title={m.label} style={{ width: 40, height: 40, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box', fontSize: 13, fontWeight: 700, color: m.fg, background: m.bg, border: m.bd }}>
                                            {m.initial}
                                        </span>
                                    ))}
                                    {moreSeats > 0 && (
                                        <span style={{ height: 40, display: 'flex', alignItems: 'center', fontSize: 12, fontWeight: 700, color: SEED.color.mint100 }}>+{moreSeats}</span>
                                    )}
                                </div>
                            </>
                        )}
                        {isOwner ? null : closed ? (
                            <div style={{ position: 'relative', height: 56, borderRadius: 8, background: 'rgba(255,255,255,0.14)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, fontWeight: 700, color: SEED.color.mint100 }}>
                                この募集は締め切りました
                            </div>
                        ) : userId && join.mine ? (
                            <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 8 }}>
                                <div style={{ height: 56, borderRadius: 8, background: SEED.color.gray00, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontSize: 15, fontWeight: 700, color: SEED.color.mint700 }}>
                                    ✓ 参加リクエスト送信済み
                                </div>
                                <button
                                    type="button"
                                    onClick={join.withdraw}
                                    disabled={join.busy}
                                    style={{ alignSelf: 'center', padding: 4, border: 0, background: 'transparent', fontFamily: 'inherit', fontSize: 12, fontWeight: 700, color: SEED.color.mint100, cursor: 'pointer', textDecoration: 'underline' }}
                                >
                                    リクエストを取り消す
                                </button>
                            </div>
                        ) : (
                            <BoxButton size="large" fullWidth onClick={userId ? join.ask : onLogin} loading={join.busy}>
                                {userId ? '参加リクエストを送る' : 'ログインして参加を希望する'}
                            </BoxButton>
                        )}
                        {!isOwner && !!userId && join.mine && !!p.userId && <HostMessageButton busy={!!chat.busy} onClick={() => chat.start(p.userId, p.id)} />}
                        {join.requesters && <JoinRequesterList count={join.count} requesters={join.requesters} onMessage={isOwner ? (r) => chat.start(r.id, p.id) : undefined} busyId={chat.busy} />}
                        <button
                            type="button"
                            onClick={() => window.openChannelTalk?.()}
                            style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, border: '1px solid rgba(255,255,255,0.35)', borderRadius: 8, background: 'transparent', fontFamily: 'inherit', fontSize: 14, fontWeight: 700, color: SEED.color.gray00, cursor: 'pointer' }}
                        >
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /></svg>
                            旅の手配をmilkywayに相談
                        </button>
                        <span style={{ position: 'relative', fontSize: 12, lineHeight: 1.6, color: SEED.color.mint100 }}>
                            {joinNote({ host: isOwner, closed, mine: !!userId && join.mine })}
                        </span>
                    </div>

                    <div style={{ border: `1px solid ${SEED.color.gray200}`, borderRadius: 8, padding: 22, background: SEED.color.gray00, display: 'flex', flexDirection: 'column', gap: 16 }}>
                        <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', color: SEED.color.mint700 }}>HOST</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                            <HostAvatar p={p} size={52} />
                            <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                                <span style={{ fontSize: 16, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.host}</span>
                                {p.hostInfo && <span style={{ fontSize: 12, color: SEED.color.gray600 }}>{p.hostInfo}</span>}
                            </span>
                        </div>
                        {hostPosts > 0 && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '14px 0', borderTop: `1px solid ${SEED.color.gray100}`, borderBottom: `1px solid ${SEED.color.gray100}` }}>
                                <span style={{ fontSize: 12, color: SEED.color.gray600 }}>投稿した募集</span>
                                <span style={{ fontSize: 15, fontWeight: 700 }}>{hostPosts}</span>
                            </div>
                        )}
                        <BoxButton variant="tertiary" fullWidth onClick={() => navigate('/travel-mates')}>同行者募集の一覧を見る</BoxButton>
                    </div>

                    <div style={{ borderRadius: 8, padding: '20px 22px', background: SEED.color.gray50, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                        <span style={{ fontSize: 14, fontWeight: 700 }}>シェア</span>
                        <div style={{ display: 'flex', gap: 8 }}>
                            <BoxButton size="small" variant="tertiary" onClick={shareLine}>LINE</BoxButton>
                            <BoxButton size="small" variant="tertiary" onClick={copy}>{copied ? 'コピー済み' : 'URL'}</BoxButton>
                            <button type="button" onClick={shareMore} aria-label="その他の方法でシェア" className="sd-box-btn" data-size="small" data-variant="tertiary" style={{ width: 40, padding: 0 }}>
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <circle cx="18" cy="5" r="2.5" />
                                    <circle cx="6" cy="12" r="2.5" />
                                    <circle cx="18" cy="19" r="2.5" />
                                    <path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4" />
                                </svg>
                            </button>
                        </div>
                    </div>
                </aside>
            </div>

            {related.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingTop: 40, borderTop: `1px solid ${SEED.color.gray100}` }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16 }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.06em', color: SEED.color.mint700 }}>SIMILAR TRIPS</span>
                            <h2 style={{ margin: 0, fontSize: 24, fontWeight: 700 }}>似ている募集</h2>
                        </div>
                        <a href="/travel-mates" onClick={(e) => { e.preventDefault(); navigate('/travel-mates'); }} style={{ fontSize: 14, fontWeight: 700, color: SEED.color.gray900, whiteSpace: 'nowrap', textDecoration: 'none' }}>すべて見る →</a>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,260px),1fr))', gap: 22 }}>
                        {related.map((r) => {
                            const img = matePhoto(r, pick);
                            const rTitle = cleanTitle(r.title) || r.title;
                            return (
                                <a
                                    key={r.id}
                                    href={`/travel-mates/${r.id}`}
                                    onClick={(e) => { e.preventDefault(); navigate(`/travel-mates/${r.id}`); }}
                                    style={{ display: 'flex', flexDirection: 'column', gap: 10, color: SEED.color.gray900, textDecoration: 'none', minWidth: 0 }}
                                >
                                    <span style={{ position: 'relative', display: 'block', aspectRatio: '4/3', borderRadius: 8, overflow: 'hidden', background: PANEL_BG }}>
                                        {isUsableImage(img) && <img src={img} onError={hideBroken} alt={r.image ? rTitle : `${r.region}のイメージ`} loading="lazy" decoding="async" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />}
                                    </span>
                                    <span style={{ fontSize: 12, fontWeight: 700, color: SEED.color.mint700 }}>{r.region}・{r.period}</span>
                                    <span style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.5, wordBreak: 'break-word' }}>{rTitle}</span>
                                    {r.cap > 0 && <span style={{ fontSize: 12, color: SEED.color.gray600 }}>{r.joined}/{r.cap}名・{seatText(r)}</span>}
                                </a>
                            );
                        })}
                    </div>
                </div>
            )}
        </section>
    );
}

const avatar: CSSProperties = {
    width: 40,
    height: 40,
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 14,
    fontWeight: 700,
    flexShrink: 0,
};
