import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useSpotImages } from '../../hooks/useSpotImages';
import { BoxButton, SEED, TextButton } from '../../design-system';
import { cleanTitle } from '../desktop-primitives/mwTokens';
import { JoinRequesterList } from '../mates-desktop/JoinRequesterList';
import { HostMessageButton } from '../mates-desktop/MateMessageButton';
import { useStartChat } from '../chat-seed/useStartChat';
import { JOIN_CANCEL_CONFIRM, joinNote } from '../mates-desktop/joinRequest';
import { AGE_LABEL, GENDER_LABEL, STATUS_LABEL, matePhoto, seatText, timeAgo, toMatePost, type MatePost } from '../mates-desktop/matesData';
import { MobileShell } from '../mobile/MobileShell';
import { D } from '../mobile/mobileTheme';
import { Ico, MEmpty, MLoading } from '../mobile/mobileUi';
import { DETAIL_STATUS_PILL, LIST_PATH, MATE_ICON, MAX_SEAT_DOTS, PANEL_BG } from './matesMobileTheme';
import { MateAvatar, MatePhoto } from './matesMobileUi';
import { useMateDetail } from './useMateDetail';

/** Mobile post detail (Claude Design: "M Mate Detail" + "M Mate Action Bar"). */
export function TravelMateDetailMobile() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const detail = useMateDetail(id);
    const { post, loading, userId, join } = detail;
    const p = useMemo(() => (post ? toMatePost(post) : null), [post]);

    // One button: ask to join, or (after a confirm) take the request back.
    const toggleJoin = () => {
        if (!userId) {
            detail.goLogin();
            return;
        }
        if (!join.mine) join.ask();
        else if (window.confirm(JOIN_CANCEL_CONFIRM)) join.withdraw();
    };

    // Wait for the session too, so the login prompt never flashes for a signed-in user.
    const shown = loading ? null : p;
    return (
        <MobileShell
            title="募集詳細"
            bottomBar={shown ? <MateActionBar p={shown} isOwner={detail.isOwner} loggedIn={!!userId} requested={join.mine} busy={join.busy} onJoin={toggleJoin} onEdit={detail.editPost} /> : undefined}
        >
            {shown ? (
                <MateDetailBody key={shown.id} p={shown} detail={detail} />
            ) : loading ? (
                <MLoading pad={120} />
            ) : (
                <div style={{ padding: '20px 16px 0' }}>
                    <MEmpty text="投稿が見つかりません" action={{ label: '同行者募集の一覧を見る', onClick: () => navigate(LIST_PATH) }} />
                </div>
            )}
        </MobileShell>
    );
}

function MateDetailBody({ p, detail }: { p: MatePost; detail: ReturnType<typeof useMateDetail> }) {
    const navigate = useNavigate();
    const { pick } = useSpotImages();
    const { comments, userId, userName, isOwner, canManage, join } = detail;
    const chat = useStartChat();
    const [draft, setDraft] = useState('');
    const [focused, setFocused] = useState(false);
    const [posting, setPosting] = useState(false);
    const [copied, setCopied] = useState(false);
    const copyTimer = useRef<number | undefined>(undefined);

    useEffect(() => {
        window.scrollTo(0, 0);
    }, [p.id]);
    useEffect(() => () => window.clearTimeout(copyTimer.current), []);

    const title = cleanTitle(p.title) || p.title;
    const [sbg, sfg] = DETAIL_STATUS_PILL[p.status];
    const goList = () => navigate(LIST_PATH);

    const facts = [
        { d: D.calendar, label: '旅行期間', value: p.period, sub: p.nightsLabel },
        { d: D.people, label: '募集人数', value: p.cap > 0 ? `${p.cap}名` : '未定', sub: p.cap > 0 ? `現在 ${p.joined}名参加中` : '' },
        { d: MATE_ICON.gender, label: '性別', value: GENDER_LABEL[p.gender] || GENDER_LABEL.any, sub: '' },
        { d: MATE_ICON.age, label: '希望年齢', value: p.ages.length ? p.ages.map((a) => AGE_LABEL[a] || a).join('・') : '指定なし', sub: '' },
    ];

    // Host first, then joined members, then open seats.
    const members = Array.from({ length: Math.min(p.cap, MAX_SEAT_DOTS) }, (_, k) => ({
        key: k,
        initial: k === 0 ? p.initial : '',
        bg: k === 0 ? SEED.color.primary : k < p.joined ? SEED.color.mint200 : 'rgba(255,255,255,0.18)',
    }));
    const moreSeats = p.cap - members.length;

    const submit = async () => {
        const text = draft.trim();
        if (!text || posting) return;
        setPosting(true);
        const ok = await detail.postComment(text);
        setPosting(false);
        if (ok) setDraft('');
    };

    const url = () => window.location.href;
    const copy = () => {
        navigator.clipboard?.writeText(url()).then(() => {
            setCopied(true);
            window.clearTimeout(copyTimer.current);
            copyTimer.current = window.setTimeout(() => setCopied(false), 1800);
        }).catch(() => undefined);
    };
    const shareMore = () => {
        if (navigator.share) navigator.share({ title, url: url() }).catch(() => undefined);
        else copy();
    };
    const shareLine = () => window.open(`https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(url())}`, '_blank', 'noopener,noreferrer');

    return (
        <section style={{ padding: '14px 0 0', display: 'flex', flexDirection: 'column', gap: 22, color: SEED.color.gray900 }}>
            <div style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                <nav aria-label="パンくずリスト" style={{ display: 'flex', gap: 6, fontSize: 12, color: SEED.color.gray600, minWidth: 0, whiteSpace: 'nowrap' }}>
                    <a href="/" onClick={(e) => { e.preventDefault(); navigate('/'); }} style={{ color: SEED.color.gray600, flexShrink: 0, textDecoration: 'none' }}>ホーム</a>
                    <span>›</span>
                    <a href={LIST_PATH} onClick={(e) => { e.preventDefault(); goList(); }} style={{ color: SEED.color.gray600, flexShrink: 0, textDecoration: 'none' }}>同行者募集</a>
                    <span>›</span>
                    <span style={{ color: SEED.color.gray900, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</span>
                </nav>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: SEED.color.gray600, whiteSpace: 'nowrap', overflow: 'hidden' }}>
                    <span style={{ flexShrink: 0, height: 24, padding: '0 10px', display: 'flex', alignItems: 'center', borderRadius: 999, background: sbg, color: sfg, fontSize: 11, fontWeight: 700 }}>{STATUS_LABEL[p.status]}</span>
                    <span style={{ fontWeight: 700, color: SEED.color.mint700 }}>{p.region}</span>
                    {p.posted && <><span>・</span><span>{p.posted}</span></>}
                    <span>・</span><span>閲覧 {p.views}</span>
                </div>
                <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, lineHeight: 1.4, textWrap: 'pretty', wordBreak: 'break-word' }}>{title}</h1>
                {canManage && (
                    <div style={{ display: 'flex', gap: 8 }}>
                        <BoxButton size="xsmall" variant="tertiary" onClick={detail.editPost}>編集</BoxButton>
                        <TextButton size="small" variant="danger" bold onClick={detail.deletePost}>削除</TextButton>
                    </div>
                )}
            </div>

            <div style={{ position: 'relative', margin: '0 16px', aspectRatio: '4/3', borderRadius: 8, overflow: 'hidden', background: PANEL_BG }}>
                <MatePhoto src={matePhoto(p, pick)} alt={p.image ? title : `${p.region}のイメージ`} eager />
                <span style={{ position: 'absolute', left: 12, bottom: 12, height: 30, padding: '0 12px', display: 'flex', alignItems: 'center', borderRadius: 999, background: 'rgba(255,255,255,0.94)', fontSize: 12, fontWeight: 700, color: SEED.color.gray900, pointerEvents: 'none' }}>{p.period}</span>
                <button type="button" onClick={shareMore} aria-label="シェア" style={{ position: 'absolute', right: 10, top: 10, width: 40, height: 40, border: 0, borderRadius: '50%', background: 'rgba(255,255,255,0.94)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}>
                    <Ico d={MATE_ICON.share} size={18} />
                </button>
            </div>

            {/* This trip */}
            <div style={{ position: 'relative', overflow: 'hidden', margin: '0 16px', padding: 20, borderRadius: 8, background: PANEL_BG, color: SEED.color.gray00, display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', color: SEED.color.mint200 }}>THIS TRIP</span>
                    {p.cap > 0 && <span style={{ fontSize: 12, fontWeight: 700, color: SEED.color.mint200 }}>{seatText(p)}</span>}
                </div>
                {p.cap > 0 && (
                    <>
                        <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 }}>
                            <span style={{ display: 'flex', alignItems: 'baseline', gap: 6, whiteSpace: 'nowrap' }}>
                                <span style={{ fontSize: 34, fontWeight: 700, lineHeight: 1 }}>{p.joined}</span>
                                <span style={{ fontSize: 13, color: SEED.color.mint100 }}>/ {p.cap}名 参加中</span>
                            </span>
                            <span aria-hidden="true" style={{ display: 'flex', alignItems: 'center', paddingLeft: 8 }}>
                                {members.map((m) => (
                                    <span key={m.key} style={{ width: 30, height: 30, marginLeft: -8, borderRadius: '50%', border: `2px solid ${PANEL_BG}`, boxSizing: 'border-box', background: m.bg, color: SEED.color.onPrimary, fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{m.initial}</span>
                                ))}
                                {moreSeats > 0 && <span style={{ marginLeft: 6, fontSize: 11, fontWeight: 700, color: SEED.color.mint100 }}>+{moreSeats}</span>}
                            </span>
                        </div>
                        <div style={{ position: 'relative', height: 6, borderRadius: 999, background: 'rgba(255,255,255,0.16)', overflow: 'hidden' }}>
                            <span style={{ display: 'block', height: '100%', width: `${Math.min(100, Math.round((p.joined / p.cap) * 100))}%`, background: SEED.color.primary, borderRadius: 999 }} />
                        </div>
                    </>
                )}
                {!isOwner && !!userId && join.mine && !!p.userId && <HostMessageButton busy={!!chat.busy} onClick={() => chat.start(p.userId, p.id)} />}
                {join.requesters && <JoinRequesterList count={join.count} requesters={join.requesters} onMessage={isOwner ? (r) => chat.start(r.id, p.id) : undefined} busyId={chat.busy} />}
                <button type="button" onClick={() => window.openChannelTalk?.()} style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, border: '1px solid rgba(255,255,255,0.35)', borderRadius: 8, background: 'transparent', fontFamily: 'inherit', fontSize: 14, fontWeight: 700, color: SEED.color.gray00, cursor: 'pointer', whiteSpace: 'nowrap' }}>
                    <Ico d={MATE_ICON.chat} size={16} color="currentColor" />
                    旅の手配をmilkywayに相談
                </button>
                <span style={{ position: 'relative', fontSize: 11, lineHeight: 1.7, color: SEED.color.mint100 }}>
                    {joinNote({ host: isOwner, closed: p.status === 'done', mine: join.mine })}
                    {!isOwner && p.status !== 'done' && join.mine && '画面下のボタンをもう一度押すと取り消せます。'}
                </span>
            </div>

            <div style={{ padding: '0 16px', display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 8 }}>
                {facts.map((f) => (
                    <div key={f.label} style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 14, borderRadius: 8, background: SEED.color.gray50, border: `1px solid ${SEED.color.gray100}`, minWidth: 0 }}>
                        <span style={{ width: 36, height: 36, borderRadius: 8, background: SEED.color.gray00, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Ico d={f.d} size={18} color={SEED.color.mint700} />
                        </span>
                        <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                            <span style={{ fontSize: 11, color: SEED.color.gray600 }}>{f.label}</span>
                            <span style={{ fontSize: 15, fontWeight: 700, wordBreak: 'break-word' }}>{f.value}</span>
                            {f.sub && <span style={{ fontSize: 11, color: SEED.color.gray500, whiteSpace: 'nowrap' }}>{f.sub}</span>}
                        </span>
                    </div>
                ))}
            </div>

            {p.styles.length > 0 && (
                <div style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <span style={{ fontSize: 14, fontWeight: 700 }}>旅行スタイル</span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {p.styles.map((s) => (
                            <span key={s} style={{ height: 32, padding: '0 12px', display: 'flex', alignItems: 'center', borderRadius: 999, background: SEED.color.mint50, border: `1px solid ${SEED.color.mint100}`, fontSize: 12, fontWeight: 700, color: SEED.color.mint700 }}>#{s}</span>
                        ))}
                    </div>
                </div>
            )}

            <div style={{ margin: '0 16px', paddingTop: 22, borderTop: `1px solid ${SEED.color.gray100}`, display: 'flex', flexDirection: 'column', gap: 14 }}>
                <h2 style={h2}>詳細内容</h2>
                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.9, color: p.description ? SEED.color.gray700 : SEED.color.gray500, whiteSpace: 'pre-wrap', wordBreak: 'break-word', textWrap: 'pretty' }}>
                    {p.description || '説明はまだ追加されていません。'}
                </p>
                <div style={{ display: 'flex', gap: 10, padding: 14, borderRadius: 8, background: SEED.color.mint50, border: `1px solid ${SEED.color.mint100}` }}>
                    <Ico d={MATE_ICON.shield} size={18} color={SEED.color.mint700} style={{ flexShrink: 0, marginTop: 1 }} />
                    <span style={{ fontSize: 12, lineHeight: 1.75, color: SEED.color.gray700 }}>
                        <strong style={{ color: SEED.color.gray900 }}>本サービスは個人同士のマッチングです。</strong>実際にお会いする前にコメントで十分にお話しいただき、ご自身で安全をご確認ください。
                    </span>
                </div>
            </div>

            {/* Host */}
            <div style={{ margin: '0 16px', padding: 16, borderRadius: 8, border: `1px solid ${SEED.color.gray200}`, display: 'flex', alignItems: 'center', gap: 12 }}>
                <MateAvatar initial={p.initial} image={p.hostImage} size={48} fontSize={18} />
                <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.06em', color: SEED.color.mint700 }}>HOST</span>
                    <span style={{ fontSize: 15, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.host}</span>
                    {p.hostInfo && <span style={{ fontSize: 11, color: SEED.color.gray600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.hostInfo}</span>}
                </span>
                <BoxButton size="xsmall" variant="tertiary" onClick={goList} style={{ flexShrink: 0, whiteSpace: 'nowrap' }}>一覧を見る</BoxButton>
            </div>

            {/* Comments */}
            <div style={{ margin: '0 16px', paddingTop: 22, borderTop: `1px solid ${SEED.color.gray100}`, display: 'flex', flexDirection: 'column', gap: 14 }}>
                <h2 style={h2}>
                    コメント <span style={{ fontSize: 15, fontWeight: 700, color: SEED.color.mint700 }}>{comments.length}</span>
                </h2>
                {userId ? (
                    <div style={{ display: 'flex', flexDirection: 'column', border: `1.5px solid ${focused ? SEED.color.primary : SEED.color.gray200}`, borderRadius: 8, background: SEED.color.gray00, overflow: 'hidden' }}>
                        <textarea
                            value={draft}
                            onChange={(e) => setDraft(e.target.value)}
                            onFocus={() => setFocused(true)}
                            onBlur={() => setFocused(false)}
                            rows={3}
                            placeholder="質問や参加の希望を気軽にコメントしましょう"
                            aria-label="コメント"
                            style={{ border: 0, outline: 'none', boxShadow: 'none', resize: 'none', padding: '14px 16px 6px', fontFamily: 'inherit', fontSize: 16, lineHeight: 1.6, color: SEED.color.gray900, background: 'transparent' }}
                        />
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '0 8px 8px 16px' }}>
                            <span style={{ fontSize: 11, color: SEED.color.gray500, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{userName ? `${userName}として投稿` : ''}</span>
                            <BoxButton size="small" onClick={submit} disabled={!draft.trim()} loading={posting} style={{ flexShrink: 0 }}>投稿</BoxButton>
                        </div>
                    </div>
                ) : (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '14px 14px 14px 16px', border: `1.5px solid ${SEED.color.gray200}`, borderRadius: 8, background: SEED.color.gray00 }}>
                        <span style={{ fontSize: 13, lineHeight: 1.6, color: SEED.color.gray600 }}>コメントを書くにはログインが必要です。</span>
                        <BoxButton size="small" onClick={detail.goLogin} style={{ flexShrink: 0, whiteSpace: 'nowrap' }}>ログイン</BoxButton>
                    </div>
                )}
                {comments.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                        {comments.map((c) => {
                            const name = (c.user_name || '').trim() || '匿名';
                            const isHost = !!p.userId && c.user_id === p.userId;
                            const mine = !!userId && c.user_id === userId;
                            return (
                                <div key={c.id} style={{ display: 'flex', gap: 10, padding: '14px 0', borderTop: `1px solid ${SEED.color.gray100}` }}>
                                    <MateAvatar initial={name.charAt(0).toUpperCase()} image={(c.user_image || '').trim()} size={34} fontSize={12} background={isHost ? SEED.color.primary : SEED.color.mint100} />
                                    <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                                        <span style={{ display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap', minWidth: 0 }}>
                                            <strong style={{ fontSize: 13, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</strong>
                                            {isHost && <span style={{ flexShrink: 0, fontSize: 10, fontWeight: 700, color: SEED.color.onPrimary, background: SEED.color.primary, padding: '1px 7px', borderRadius: 999 }}>ホスト</span>}
                                            <span style={{ flexShrink: 0, fontSize: 11, color: SEED.color.gray500 }}>{timeAgo(c.created_at)}</span>
                                            {(mine || canManage) && (
                                                <TextButton size="small" variant="secondary-low" onClick={() => detail.deleteComment(c.id)} style={{ flexShrink: 0, marginLeft: 'auto', padding: '4px 0 4px 10px' }}>削除</TextButton>
                                            )}
                                        </span>
                                        <span style={{ fontSize: 13, lineHeight: 1.7, color: SEED.color.gray700, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{c.content}</span>
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div style={{ padding: '28px 16px', borderRadius: 8, background: SEED.color.gray50, textAlign: 'center', fontSize: 12, color: SEED.color.gray600 }}>最初のコメントを残してみましょう</div>
                )}
            </div>

            <div style={{ margin: '0 16px', padding: '14px 16px', borderRadius: 8, background: SEED.color.gray50, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 14, fontWeight: 700 }}>シェア</span>
                <div style={{ display: 'flex', gap: 6 }}>
                    <BoxButton size="small" variant="tertiary" onClick={shareLine}>LINE</BoxButton>
                    <BoxButton size="small" variant={copied ? 'secondary' : 'tertiary'} onClick={copy}>{copied ? '✓ コピー済み' : 'URL'}</BoxButton>
                </div>
            </div>
        </section>
    );
}

/** Sticky bar that replaces the tab bar: dates, seats and the main action. */
function MateActionBar({ p, isOwner, loggedIn, requested, busy, onJoin, onEdit }: {
    p: MatePost;
    isOwner: boolean;
    loggedIn: boolean;
    /** The visitor already asked to join; pressing again withdraws the request. */
    requested: boolean;
    busy: boolean;
    onJoin: () => void;
    onEdit: () => void;
}) {
    const closed = p.status === 'done';
    const sent = loggedIn && requested;
    const cta: CSSProperties = { flex: 1, minWidth: 0, padding: '0 10px', fontSize: 15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
    return (
        <div style={{ position: 'sticky', bottom: 0, zIndex: 30, background: 'rgba(255,255,255,0.97)', backdropFilter: 'blur(10px)', borderTop: `1px solid ${SEED.color.gray200}`, display: 'flex', alignItems: 'center', gap: 12, padding: '10px 16px calc(10px + env(safe-area-inset-bottom))', color: SEED.color.gray900 }}>
            <span style={{ display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
                <span style={{ fontSize: 11, color: SEED.color.gray600 }}>{p.period}</span>
                {p.cap > 0 && (
                    <span style={{ fontSize: 14, fontWeight: 700, whiteSpace: 'nowrap' }}>
                        <span style={{ color: closed ? SEED.color.gray500 : SEED.color.mint700 }}>{p.joined}/{p.cap}</span>名・{seatText(p)}
                    </span>
                )}
            </span>
            {isOwner ? (
                <BoxButton size="large" variant="tertiary" onClick={onEdit} style={cta}>募集を編集する</BoxButton>
            ) : closed ? (
                <BoxButton size="large" variant="tertiary" disabled style={cta}>この募集は締め切りました</BoxButton>
            ) : (
                <BoxButton size="large" variant={sent ? 'secondary' : 'primary'} onClick={onJoin} loading={busy} aria-pressed={loggedIn ? sent : undefined} style={cta}>
                    {!loggedIn ? 'ログインして参加を希望する' : sent ? '✓ 参加リクエスト送信済み' : '参加リクエストを送る'}
                </BoxButton>
            )}
        </div>
    );
}

const h2: CSSProperties = { margin: 0, fontSize: 20, fontWeight: 700, lineHeight: 1.35 };
