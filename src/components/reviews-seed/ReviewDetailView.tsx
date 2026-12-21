import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { SEO } from '../seo/SEO';
import { formatRelativeTime } from '../../utils/formatDate';
import { ImageLightbox } from '../common/ImageLightbox';
import { MobileShell } from '../mobile/MobileShell';
import { MPhoto } from '../mobile/mobileUi';
import { Avatar as UserAvatar, Crumbs, MIcon, MyLoading } from '../mypage-seed/MyParts';
import { useReviewTour, type DesktopReview } from '../reviews-desktop/reviewsData';
import { useReviewDetail } from './useReviewDetail';
import { Avatar, HelpfulButton, HighlightChips, OtherReviews, ReviewTourCard, SeedStars } from './ReviewParts';
import { RI, RV, reviewLabel, reviewParagraphs, reviewQuote, useOpen } from './reviewSeed';
import { SEED } from '../../design-system';
import { productPath } from '../../lib/tourPath';

/** 口コミ詳細 (Claude Design: ReviewDetail / ReviewDetailMobile). The page keys this by review id. */
export function ReviewDetailView({ id, pc }: { id: string; pc: boolean }) {
    const navigate = useNavigate();
    const location = useLocation();
    const d = useReviewDetail(id);
    const r = d.review;

    // Opened from a shared link there is no in-app history, so "back" means the list.
    const back = () => (location.key !== 'default' ? navigate(-1) : navigate('/reviews'));

    const body = d.loading ? <MyLoading /> : !r ? <NotFound pc={pc} /> : <Detail id={id} pc={pc} d={d} r={r} />;
    if (pc) return <main lang="ja" style={{ background: SEED.color.gray00, fontFamily: SEED.font, color: SEED.color.gray900 }}>{body}</main>;
    return (
        <MobileShell title="口コミ" onBack={back}>
            <div lang="ja" style={{ background: SEED.color.gray00, fontFamily: SEED.font, color: SEED.color.gray900 }}>{body}</div>
        </MobileShell>
    );
}

type DetailModel = ReturnType<typeof useReviewDetail>;

function NotFound({ pc }: { pc: boolean }) {
    const open = useOpen();
    return (
        <div style={{ padding: pc ? '120px 32px' : '80px 20px', textAlign: 'center' }}>
            <p style={{ margin: 0, fontSize: 17, fontWeight: 700, color: SEED.color.gray900 }}>口コミが見つかりませんでした</p>
            <p style={{ margin: '8px 0 20px', fontSize: 14, color: SEED.color.gray600 }}>削除されたか、アドレスが変わった可能性があります。</p>
            <a href="/reviews" onClick={open('/reviews')} style={{ height: 44, padding: '0 20px', borderRadius: 9999, border: `1px solid ${SEED.color.gray300}`, display: 'inline-flex', alignItems: 'center', fontSize: 14, fontWeight: 700, color: SEED.color.gray900, textDecoration: 'none' }}>口コミ一覧へ</a>
        </div>
    );
}

function Detail({ id, pc, d, r }: { id: string; pc: boolean; d: DetailModel; r: DesktopReview }) {
    const navigate = useNavigate();
    const open = useOpen();
    const queryClient = useQueryClient();
    const tour = useReviewTour(r.productId, r.productName);
    const [copied, setCopied] = useState(false);
    const [lightbox, setLightbox] = useState<number | null>(null);
    const [comment, setComment] = useState('');
    const [notice, setNotice] = useState('');
    const timer = useRef<number | undefined>(undefined);
    useEffect(() => () => window.clearTimeout(timer.current), []);

    const loginPath = { state: { from: `/reviews/${id}` } };
    const tourPath = tour ? productPath(tour.id) : `/products`;
    const paragraphs = reviewParagraphs(r.content);
    const sameTour = d.more.filter((o) => o.productName === r.productName);
    const sideTitle = sameTour.length ? '同じツアーのほかの口コミ' : 'ほかの口コミ';
    const sideItems = sameTour.length ? sameTour : d.more;

    const flash = (text: string) => {
        setNotice(text);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setNotice(''), 2400);
    };
    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(window.location.href);
            setCopied(true);
            window.clearTimeout(timer.current);
            timer.current = window.setTimeout(() => setCopied(false), 2000);
        } catch {
            flash('リンクをコピーできませんでした');
        }
    };
    const like = async () => {
        if (!d.me) {
            navigate('/login', loginPath);
            return;
        }
        const ok = await d.toggleHelpful();
        if (!ok) flash('処理できませんでした。時間をおいてお試しください。');
        void queryClient.invalidateQueries({ queryKey: ['reviewHelpfulMine'] });
        void queryClient.invalidateQueries({ queryKey: ['userReviews'] });
    };
    const send = async () => {
        if (!comment.trim()) return;
        const ok = await d.postComment(comment);
        if (ok) setComment('');
        else flash('コメントを投稿できませんでした。');
    };
    const remove = async () => {
        if (!window.confirm('この口コミを削除しますか？\nこの操作は取り消せません。')) return;
        try {
            await d.remove();
            navigate('/reviews', { replace: true });
        } catch {
            flash('削除できませんでした。');
        }
    };

    const chip = (
        <a href={tourPath} onClick={open(tourPath)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, maxWidth: '100%', height: 30, padding: '0 12px', borderRadius: 9999, background: RV.mint, color: RV.deep, fontSize: 13, fontWeight: 700, textDecoration: 'none', boxSizing: 'border-box' }}>
            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.productName}の口コミ</span>
            <MIcon d={RI.chevron} size={13} width={2} />
        </a>
    );

    const author = (
        <div style={{ display: 'flex', alignItems: 'center', gap: pc ? 14 : 12, paddingBottom: pc ? 28 : 22, borderBottom: `1px solid ${SEED.color.gray200}` }}>
            <Avatar kind={r.animal} size={pc ? 52 : 46} />
            <span style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <strong style={{ fontSize: pc ? 16 : 15, color: SEED.color.gray900 }}>{r.author}さん</strong>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <SeedStars rating={r.rating} size={pc ? 14 : 13} />
                    <span style={{ fontSize: 13, color: SEED.color.gray500, fontVariantNumeric: 'tabular-nums' }}>{[r.date, r.companion].filter(Boolean).join(' · ')}</span>
                </span>
            </span>
            {d.canDelete && (
                <button type="button" onClick={remove} aria-label="この口コミを削除" style={{ ...roundBtn, color: SEED.color.gray600 }}>
                    <MIcon d={RI.trash} size={18} />
                </button>
            )}
            <button type="button" onClick={copyLink} aria-label="リンクをコピー" style={roundBtn}>
                <MIcon d={RI.link} size={18} />
            </button>
        </div>
    );

    const [hero, ...restImages] = r.images;
    const imageAt = Math.min(2, paragraphs.length);
    const figure = hero && (
        <figure style={{ margin: pc ? '32px 0' : '24px 0' }}>
            <button type="button" onClick={() => setLightbox(0)} aria-label="写真を拡大" style={imgBtn({ aspectRatio: '16 / 10', borderRadius: SEED.radius.medium })}>
                <MPhoto src={hero} alt={`${r.author}さんが投稿した写真`} sizes={pc ? '720px' : '100vw'} />
            </button>
            {restImages.length > 0 && (
                <div style={{ marginTop: 8, display: 'grid', gridTemplateColumns: `repeat(${pc ? 4 : 3}, 1fr)`, gap: 8 }}>
                    {restImages.map((src, i) => (
                        <button key={src + i} type="button" onClick={() => setLightbox(i + 1)} aria-label={`写真${i + 2}を拡大`} style={imgBtn({ aspectRatio: '1 / 1', borderRadius: SEED.radius.medium })}>
                            <MPhoto src={src} alt={`${r.author}さんが投稿した写真${i + 2}`} sizes="200px" />
                        </button>
                    ))}
                </div>
            )}
            <figcaption style={{ marginTop: 10, fontSize: 13, color: SEED.color.gray500 }}>{r.author}さんが投稿した写真{r.images.length}枚</figcaption>
        </figure>
    );
    const para = (p: string, i: number) => <p key={i} style={{ margin: pc ? '0 0 20px' : '0 0 16px', fontSize: pc ? 17 : 16, lineHeight: pc ? 1.9 : 1.85, color: SEED.color.gray800 }}>{p}</p>;

    const article = (
        <article style={pc ? { flex: '1 1 560px', minWidth: 0, maxWidth: 720 } : { padding: '20px 20px 0' }}>
            {chip}
            <h1 style={{ margin: pc ? '18px 0 24px' : '14px 0 20px', fontSize: pc ? 36 : 24, lineHeight: 1.4, fontWeight: 700, letterSpacing: pc ? -0.6 : -0.3, color: SEED.color.gray900, wordBreak: 'keep-all', overflowWrap: 'anywhere' }}>
                「{reviewQuote(r)}」
            </h1>
            {author}
            {copied && <p role="status" style={{ margin: '8px 0 0', fontSize: 13, color: RV.green, textAlign: 'right' }}>リンクをコピーしました</p>}
            <div style={{ marginTop: pc ? 32 : 24 }}>
                {paragraphs.slice(0, imageAt).map(para)}
                {figure}
                {paragraphs.slice(imageAt).map((p, i) => para(p, i + imageAt))}
            </div>
            <HighlightChips keys={r.highlights} pc={pc} />

            <div style={{ marginTop: pc ? 40 : 32, padding: pc ? 28 : 22, borderRadius: SEED.radius.medium, background: SEED.color.gray50, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, textAlign: 'center' }}>
                <p style={{ margin: 0, fontSize: 15, fontWeight: 700, color: SEED.color.gray900 }}>この口コミは旅の準備の参考になりましたか？</p>
                <HelpfulButton big on={d.helpful} count={r.helpful} busy={d.helpfulBusy} onClick={like} />
            </div>
            {notice && <p role="status" style={{ margin: '10px 0 0', fontSize: 13, color: SEED.color.danger, textAlign: 'center' }}>{notice}</p>}

            <section aria-labelledby="c-title" style={{ marginTop: pc ? 56 : 44 }}>
                <h2 id="c-title" style={{ margin: '0 0 16px', fontSize: pc ? 20 : 18, fontWeight: 700, color: SEED.color.gray900 }}>
                    コメント <span style={{ color: SEED.color.gray500, fontWeight: 400 }}>{d.comments.length}</span>
                </h2>
                {d.me ? (
                    <label style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                        {pc && <UserAvatar src={d.me.image} name={d.me.name} size={40} />}
                        <span style={{ flex: '1 1 auto', position: 'relative', display: 'block' }}>
                            <span style={srOnly}>コメントを入力</span>
                            <textarea
                                rows={3}
                                value={comment}
                                maxLength={500}
                                onChange={(e) => setComment(e.target.value)}
                                placeholder="口コミへの感想や質問をどうぞ"
                                style={{ width: '100%', boxSizing: 'border-box', padding: '14px 16px 56px', borderRadius: SEED.radius.medium, border: `1px solid ${SEED.color.gray300}`, fontFamily: 'inherit', fontSize: 15, lineHeight: 1.6, color: SEED.color.gray900, resize: 'vertical', outline: 'none', display: 'block' }}
                            />
                            <button type="button" onClick={send} disabled={!comment.trim() || d.posting} style={{ position: 'absolute', right: 10, bottom: 12, height: 36, padding: '0 16px', border: 0, borderRadius: 9999, background: comment.trim() ? SEED.color.primary : SEED.color.gray200, color: comment.trim() ? SEED.color.onPrimary : SEED.color.gray500, fontFamily: 'inherit', fontSize: 14, fontWeight: 700, cursor: comment.trim() ? 'pointer' : 'default' }}>
                                {d.posting ? '投稿中…' : '投稿'}
                            </button>
                        </span>
                    </label>
                ) : (
                    <div style={{ padding: '18px 20px', borderRadius: SEED.radius.medium, border: `1px solid ${SEED.color.gray200}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 14, color: SEED.color.gray600 }}>コメントするにはログインしてください。</span>
                        <button type="button" onClick={() => navigate('/login', loginPath)} style={{ height: 40, padding: '0 16px', borderRadius: 9999, border: `1px solid ${SEED.color.gray300}`, background: SEED.color.gray00, fontFamily: 'inherit', fontSize: 14, fontWeight: 700, color: SEED.color.gray900, cursor: 'pointer' }}>ログイン</button>
                    </div>
                )}
                {d.comments.length === 0 ? (
                    <p style={{ margin: pc && d.me ? '16px 0 0 52px' : '16px 0 0', fontSize: 14, color: SEED.color.gray500 }}>まだコメントはありません。最初のコメントを書いてみましょう。</p>
                ) : (
                    <ul style={{ margin: '20px 0 0', padding: 0, listStyle: 'none' }}>
                        {d.comments.map((c) => (
                            <li key={c.id} style={{ padding: '16px 0', borderTop: `1px solid ${SEED.color.gray100}`, display: 'flex', gap: 12 }}>
                                <UserAvatar name={c.author} size={36} />
                                <span style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                                    <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                        <strong style={{ fontSize: 14, color: SEED.color.gray900 }}>{c.author}</strong>
                                        {c.date && <span style={{ fontSize: 12, color: SEED.color.gray500 }}>{formatRelativeTime(new Date(c.date))}</span>}
                                    </span>
                                    <span style={{ fontSize: 15, lineHeight: 1.7, color: SEED.color.gray800, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{c.content}</span>
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            {(d.prev || d.next) && (
                <nav aria-label="前後の口コミ" style={{ marginTop: pc ? 48 : 40, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: pc ? 12 : 8 }}>
                    {[{ r: d.prev, label: '前の口コミ', end: false }, { r: d.next, label: '次の口コミ', end: true }].map((n) => n.r ? (
                        <a key={n.label} href={`/reviews/${n.r.id}`} onClick={open(`/reviews/${n.r.id}`)} style={{ minWidth: 0, padding: pc ? '18px 20px' : '14px 14px', borderRadius: SEED.radius.medium, border: `1px solid ${SEED.color.gray200}`, display: 'flex', flexDirection: 'column', alignItems: n.end ? 'flex-end' : 'flex-start', textAlign: n.end ? 'right' : 'left', gap: 6, color: SEED.color.gray900, textDecoration: 'none' }}>
                            <span style={{ fontSize: 13, fontWeight: 700, color: SEED.color.gray600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                {!n.end && <MIcon d={RI.back} size={13} width={2} />}
                                {n.label}
                                {n.end && <MIcon d={RI.chevron} size={13} width={2} />}
                            </span>
                            <span style={{ maxWidth: '100%', fontSize: pc ? 15 : 14, fontWeight: 700, lineHeight: 1.45, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{reviewLabel(n.r)}</span>
                        </a>
                    ) : <span key={n.label} />)}
                </nav>
            )}
        </article>
    );

    const seo = (
        <SEO
            title={`${r.author}さんの口コミ｜${r.productName}`}
            description={r.content.replace(/\s+/g, ' ').slice(0, 110)}
            canonical={`/reviews/${id}`}
            image={r.images[0]}
            structuredData={{
                '@context': 'https://schema.org',
                '@type': 'Review',
                author: { '@type': 'Person', name: r.author },
                datePublished: r.date.replace(/\./g, '-'),
                reviewBody: r.content,
                reviewRating: { '@type': 'Rating', ratingValue: r.rating, bestRating: 5, worstRating: 1 },
                itemReviewed: { '@type': 'TouristTrip', name: r.productName, provider: { '@type': 'TravelAgency', name: 'Milkyway Japan', url: 'https://mongolryokou.com' } },
            }}
        />
    );
    const lightboxEl = lightbox !== null && <ImageLightbox images={r.images} startIndex={lightbox} onClose={() => setLightbox(null)} />;

    if (pc) {
        return (
            <div style={{ maxWidth: 1120, margin: '0 auto', padding: '20px 32px 104px', boxSizing: 'border-box' }}>
                {seo}
                <Crumbs items={[{ label: 'ホーム', path: '/' }, { label: '口コミ', path: '/reviews' }, { label: `${r.author}さんの口コミ` }]} />
                <div style={{ marginTop: 32, display: 'flex', flexWrap: 'wrap', gap: '48px 64px', alignItems: 'flex-start' }}>
                    {article}
                    <aside style={{ flex: '0 1 320px', minWidth: 280, position: 'sticky', top: 96, display: 'flex', flexDirection: 'column', gap: 16 }}>
                        <ReviewTourCard tour={tour} review={r} pc />
                        <OtherReviews title={sideTitle} items={sideItems} pc />
                    </aside>
                </div>
                {lightboxEl}
            </div>
        );
    }
    return (
        <>
            {seo}
            {article}
            <div style={{ padding: '40px 20px 48px', display: 'flex', flexDirection: 'column', gap: 16 }}>
                <ReviewTourCard tour={tour} review={r} pc={false} />
                <OtherReviews title={sideTitle} items={sideItems} pc={false} />
            </div>
            {lightboxEl}
        </>
    );
}

const roundBtn: CSSProperties = {
    flex: 'none', width: 44, height: 44, padding: 0, borderRadius: 9999, border: `1px solid ${SEED.color.gray200}`, background: SEED.color.gray00, color: SEED.color.gray800,
    display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
};

const imgBtn = (extra: CSSProperties): CSSProperties => ({
    position: 'relative', display: 'block', width: '100%', padding: 0, border: 0, overflow: 'hidden', background: SEED.color.gray100, cursor: 'zoom-in', ...extra,
});

const srOnly: CSSProperties = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' };
