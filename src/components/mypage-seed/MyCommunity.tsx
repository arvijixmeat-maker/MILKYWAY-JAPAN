import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useToast } from '../ui/Toast';
import { S } from '../common-shell/seed';
import type { MyMatePost, MyReview } from '../mypage-desktop/useMyPageData';
import { Chip, MIcon, MyButton, MyCard, MyCardHead, MyEmpty, MyLoading, MyMobileFrame, MyPcFrame, PillTabs, Thumb } from './MyParts';
import { MI, shortDay, tripDates, useMyGo, useMyModel, type MyModel } from './mySeed';

type MateTab = 'all' | 'open' | 'closed';

/** 旅仲間募集の投稿 (Claude Design: MyMates / MyMatesMobile). */
export function MyMates({ pc }: { pc: boolean }) {
    const m = useMyModel();
    const go = useMyGo();
    const queryClient = useQueryClient();
    const { showToast } = useToast();
    const [tab, setTab] = useState<MateTab>('all');
    const posts = m.mates.data ?? [];
    const loading = m.mates.isPending;
    const isClosed = (p: MyMatePost) => p.status === 'closed';
    const shown = posts.filter((p) => tab === 'all' || (tab === 'closed') === isClosed(p));
    const tabs = ([['all', 'すべて'], ['open', '募集中'], ['closed', '募集終了']] as Array<[MateTab, string]>).map(([key, label]) => ({
        key, label, count: key === 'all' ? posts.length : posts.filter((p) => (key === 'closed') === isClosed(p)).length,
    }));
    const key = ['myPage', 'mates', m.me?.id];

    const toggleStatus = async (p: MyMatePost) => {
        const status = isClosed(p) ? 'recruiting' : 'closed';
        try {
            await api.travelMates.update(p.id, { status });
            queryClient.setQueryData<MyMatePost[]>(key, (cur = []) => cur.map((x) => (x.id === p.id ? { ...x, status } : x)));
        } catch (e) {
            console.error('Travel mate status update failed:', e);
            showToast('error', '募集状況の変更に失敗しました。');
        }
    };
    const remove = async (p: MyMatePost) => {
        if (!window.confirm('この投稿を削除しますか？')) return;
        try {
            await api.travelMates.delete(p.id);
            queryClient.setQueryData<MyMatePost[]>(key, (cur = []) => cur.filter((x) => x.id !== p.id));
        } catch (e) {
            console.error('Travel mate delete failed:', e);
            showToast('error', '投稿の削除に失敗しました。');
        }
    };

    const write = () => go('/travel-mates/write');
    const body = loading ? <MyLoading /> : shown.length === 0 ? (
        <MyEmpty
            pc={pc}
            d={MI.mates}
            title={tab === 'all' ? 'まだ投稿はありません' : tab === 'open' ? '募集中の投稿はありません' : '募集を終えた投稿はありません'}
            text={pc ? '日程とエリアを投稿すると、同じ旅を計画している人とつながれます。' : <>日程とエリアを投稿すると、同じ旅を<br />計画している人とつながれます。</>}
            action={{ label: '新規投稿', onClick: write, d: MI.plus }}
        />
    ) : (
        <div style={pc ? { marginTop: 8 } : { padding: '0 20px' }}>
            {shown.map((p) => <MateRow key={p.id} p={p} pc={pc} onToggle={() => toggleStatus(p)} onRemove={() => remove(p)} />)}
        </div>
    );

    if (pc) {
        return (
            <MyPcFrame m={m} current="mates">
                <MyCard>
                    <MyCardHead
                        title="旅仲間募集の投稿"
                        count={loading ? undefined : posts.length}
                        sub="一緒に旅する仲間を募集して、車両やガイドの費用をシェアしましょう。"
                        action={
                            <MyButton variant="tertiary" size="small" onClick={write} style={{ height: 40, padding: '0 16px', fontSize: 14 }}>
                                <MIcon d={MI.plus} size={16} width={2} />
                                新規投稿
                            </MyButton>
                        }
                    />
                    <PillTabs pc label="募集状況" items={tabs} value={tab} onChange={setTab} />
                    {body}
                </MyCard>
            </MyPcFrame>
        );
    }
    return (
        <MyMobileFrame m={m} title="旅仲間募集の投稿">
            <PillTabs pc={false} label="募集状況" items={tabs} value={tab} onChange={setTab} />
            {body}
        </MyMobileFrame>
    );
}

function MateRow({ p, pc, onToggle, onRemove }: { p: MyMatePost; pc: boolean; onToggle: () => void; onRemove: () => void }) {
    const go = useMyGo();
    const closed = p.status === 'closed';
    const path = `/travel-mates/${p.id}`;
    const dates = p.start ? tripDates(p.start, p.end) : p.duration;
    const meta = [
        dates,
        p.capacity > 0 ? `参加 ${p.joined}/${p.capacity}名` : '',
        `コメント ${p.comments}件`,
    ].filter(Boolean).join(' · ');
    const small = { height: 32, padding: '0 12px', fontSize: 12 };
    return (
        <article style={{ padding: pc ? '20px 0' : '18px 0', borderTop: pc ? `1px solid ${S.g100}` : 'none', borderBottom: pc ? 'none' : `1px solid ${S.g100}`, display: 'flex', flexDirection: pc ? 'row' : 'column', alignItems: pc ? 'center' : 'stretch', gap: pc ? 18 : 12 }}>
            <a href={path} onClick={(e) => { e.preventDefault(); go(path); }} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6, textDecoration: 'none' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Chip label={closed ? '募集終了' : '募集中'} tone={closed ? 'done' : 'conf'} small={!pc} />
                    {p.region && <span style={{ fontSize: 12, color: S.g500 }}>{p.region}</span>}
                </span>
                <span style={{ fontSize: pc ? 16 : 15, fontWeight: 700, lineHeight: 1.4, color: closed ? S.g600 : S.g900 }}>{p.title}</span>
                <span style={{ fontSize: pc ? 13 : 12, color: S.g600 }}>{meta}</span>
            </a>
            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                <MyButton variant="tertiary" size="small" onClick={onToggle} style={small}>{closed ? '募集を再開' : '募集を締め切る'}</MyButton>
                <MyButton variant="tertiary" size="small" onClick={onRemove} style={{ ...small, color: S.g600 }}>削除</MyButton>
            </div>
        </article>
    );
}

/** わたしの口コミ (Claude Design: MyReviews / MyReviewsMobile). */
export function MyReviews({ pc }: { pc: boolean }) {
    const m = useMyModel();
    const go = useMyGo();
    const queryClient = useQueryClient();
    const { showToast } = useToast();
    const reviews = m.reviews.data ?? [];
    const loading = m.reviews.isPending || m.reservations.isPending;

    const remove = async (r: MyReview) => {
        if (!window.confirm('この口コミを削除しますか？')) return;
        try {
            await api.reviews.delete(r.id);
            queryClient.setQueryData<MyReview[]>(['myPage', 'reviews', m.me?.id], (cur = []) => cur.filter((x) => x.id !== r.id));
        } catch (e) {
            console.error('Review delete failed:', e);
            showToast('error', '口コミの削除に失敗しました。');
        }
    };

    const can = m.reviewable.length > 0 && (
        <div style={pc ? { marginTop: 24 } : { padding: 20, borderBottom: `8px solid ${S.g50}` }}>
            <p style={{ margin: '0 0 12px', fontSize: pc ? 14 : 15, fontWeight: 700 }}>
                書ける口コミ <span style={{ color: S.g500 }}>{m.reviewable.length}</span>
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {m.reviewable.map((r) => {
                    const write = () => go(`/reviews/write?reservationId=${encodeURIComponent(r.id)}`);
                    const photo = m.photoOf(r.productId);
                    return pc ? (
                        <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: 16, borderRadius: 14, border: `1px solid ${S.g200}` }}>
                            <Thumb src={photo} alt={r.productName} w={72} h={72} r={10} />
                            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                                <span><Chip label="旅行完了" tone="done" /></span>
                                <span style={{ fontSize: 16, fontWeight: 700, color: S.g900 }}>{r.productName}</span>
                                <span style={{ fontSize: 13, color: S.g600 }}>{tripDates(r.start, r.end)}</span>
                            </div>
                            <MyButton onClick={write} style={{ height: 40 }}>口コミを書く</MyButton>
                        </div>
                    ) : (
                        <div key={r.id} style={{ padding: 14, borderRadius: 14, border: `1px solid ${S.g200}` }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                <Thumb src={photo} alt={r.productName} w={60} h={60} r={10} />
                                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                                    <span style={{ fontSize: 11, color: S.g500 }}>旅行完了</span>
                                    <span style={{ fontSize: 15, fontWeight: 700, color: S.g900, lineHeight: 1.4 }}>{r.productName}</span>
                                    <span style={{ fontSize: 12, color: S.g600 }}>{tripDates(r.start, r.end)}</span>
                                </div>
                            </div>
                            <MyButton full onClick={write} style={{ marginTop: 12 }}>口コミを書く</MyButton>
                        </div>
                    );
                })}
            </div>
        </div>
    );

    const posted = (
        <div style={pc ? { marginTop: 28 } : { padding: '20px 20px 0' }}>
            <p style={{ margin: 0, fontSize: pc ? 14 : 15, fontWeight: 700 }}>
                投稿した口コミ <span style={{ color: S.g500 }}>{reviews.length}</span>
            </p>
            {reviews.length === 0 ? (
                <MyEmpty
                    pc={pc}
                    d={MI.star}
                    title="まだ口コミを書いていません"
                    text={pc ? '旅の思い出をシェアしていただくと、ほかの旅行者の大きな参考になります。' : <>旅の思い出をシェアしていただくと<br />ほかの旅行者の大きな参考になります。</>}
                    action={{ label: '口コミを書く', onClick: () => go('/reviews/write') }}
                />
            ) : (
                <div>{reviews.map((r) => <ReviewRow key={r.id} r={r} m={m} pc={pc} onRemove={() => remove(r)} />)}</div>
            )}
        </div>
    );

    if (pc) {
        return (
            <MyPcFrame m={m} current="reviews">
                <MyCard>
                    <MyCardHead title="わたしの口コミ" sub="参加したツアーの感想をお聞かせください。" />
                    {loading ? <MyLoading /> : (
                        <>
                            {can}
                            {posted}
                        </>
                    )}
                </MyCard>
            </MyPcFrame>
        );
    }
    return (
        <MyMobileFrame m={m} title="わたしの口コミ">
            {loading ? <MyLoading /> : (
                <>
                    {can}
                    {posted}
                </>
            )}
        </MyMobileFrame>
    );
}

function Stars({ n }: { n: number }) {
    return (
        <span aria-label={`5点中${n}点`} style={{ display: 'inline-flex', gap: 1 }}>
            {[1, 2, 3, 4, 5].map((i) => (
                <svg key={i} width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                    <path d={MI.star} fill={i <= n ? S.g900 : S.g200} />
                </svg>
            ))}
        </span>
    );
}

function ReviewRow({ r, m, pc, onRemove }: { r: MyReview; m: MyModel; pc: boolean; onRemove: () => void }) {
    const go = useMyGo();
    const path = `/reviews/${r.id}`;
    const photo = r.images[0] || m.photoOf(r.productId);
    return (
        <article style={{ display: 'flex', gap: pc ? 16 : 12, padding: pc ? '18px 0' : '16px 0', borderBottom: `1px solid ${S.g100}` }}>
            <a href={path} onClick={(e) => { e.preventDefault(); go(path); }} aria-hidden="true" tabIndex={-1}>
                <Thumb src={photo} alt={r.productName} w={pc ? 72 : 60} h={pc ? 72 : 60} r={10} />
            </a>
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Stars n={r.rating} />
                    {r.createdAt && <span style={{ fontSize: 12, color: S.g500 }}>{shortDay(r.createdAt)}投稿</span>}
                </span>
                <a href={path} onClick={(e) => { e.preventDefault(); go(path); }} style={{ fontSize: pc ? 15 : 14, fontWeight: 700, color: S.g900, textDecoration: 'none', lineHeight: 1.4 }}>{r.productName}</a>
                {r.content && (
                    <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: S.g700, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{r.content}</p>
                )}
                <span style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 2, fontSize: 12, color: S.g600 }}>
                    {r.helpful > 0 && <span>参考になった {r.helpful}</span>}
                    <button type="button" onClick={onRemove} style={{ padding: 0, border: 0, background: 'none', fontFamily: 'inherit', fontSize: 12, color: S.g500, cursor: 'pointer' }}>削除</button>
                </span>
            </div>
        </article>
    );
}
