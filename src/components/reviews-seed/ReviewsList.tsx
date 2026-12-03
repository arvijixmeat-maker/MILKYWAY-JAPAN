import { useMemo, useState, type CSSProperties } from 'react';
import { SEO } from '../seo/SEO';
import { MobileShell } from '../mobile/MobileShell';
import { MPhoto } from '../mobile/mobileUi';
import { Crumbs, MIcon, MyLoading } from '../mypage-seed/MyParts';
import { reviewsSeoProps, useDesktopReviews } from '../reviews-desktop/reviewsData';
import { ReviewCard } from './ReviewParts';
import {
    FALLBACK_PHOTOS, MOBILE_SORTS, PC_SORTS, RI, RV, SORT_LABEL, STAR_PATH,
    reviewPhotos, reviewStats, reviewTours, sortReviews, useHelpfulMarks, useOpen, type ReviewSort,
} from './reviewSeed';
import { SEED } from '../../design-system';

const PAGE = { pc: 9, mobile: 6 };
const HSCROLL_CSS = '.rv-hscroll{scrollbar-width:none}.rv-hscroll::-webkit-scrollbar{display:none}';

/** 口コミ (Claude Design: Reviews / ReviewsMobile). */
export function ReviewsList({ pc }: { pc: boolean }) {
    const { reviews, isLoading } = useDesktopReviews();
    const marks = useHelpfulMarks();
    const open = useOpen();
    const [sort, setSort] = useState<ReviewSort>('new');
    const [tour, setTour] = useState('');
    const [limit, setLimit] = useState(pc ? PAGE.pc : PAGE.mobile);

    const stats = reviewStats(reviews);
    const tours = useMemo(() => reviewTours(reviews), [reviews]);
    const photos = useMemo(() => reviewPhotos(reviews), [reviews]);
    const filtered = sortReviews(reviews.filter((r) => !tour || r.productName === tour), sort, marks.count);
    const shown = filtered.slice(0, limit);

    // The hero shows reviewers' photos first, then our own.
    const heroPhotos = [...new Set([...photos.map((p) => p.src), ...FALLBACK_PHOTOS])].slice(0, 4);

    const pick = (next: { sort?: ReviewSort; tour?: string }) => {
        if (next.sort) setSort(next.sort);
        if (next.tour !== undefined) setTour(next.tour);
        setLimit(pc ? PAGE.pc : PAGE.mobile);
    };
    const showPhotoReviews = () => {
        pick({ sort: 'photo', tour: '' });
        document.getElementById('r-all')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    const statsList = (
        <dl style={pc
            ? { margin: '0 0 32px', display: 'flex', maxWidth: 460, borderTop: `1px solid ${SEED.color.gray200}`, borderBottom: `1px solid ${SEED.color.gray200}` }
            : { margin: '16px 4px 0', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', borderRadius: SEED.radius.medium, background: SEED.color.gray50 }}
        >
            {[
                { label: '平均評価', value: stats.total ? stats.avgText : '—', star: stats.total > 0 },
                { label: '口コミ総数', value: String(stats.total), unit: '件' },
                { label: '投稿写真', value: String(stats.photos), unit: '枚' },
            ].map((s, i) => (
                <div key={s.label} style={pc
                    ? { flex: '1 1 0', padding: i ? '18px 0 18px 20px' : '18px 0', borderLeft: i ? `1px solid ${SEED.color.gray200}` : 'none', display: 'flex', flexDirection: 'column', gap: 4 }
                    : { padding: '14px 0', textAlign: 'center', borderLeft: i ? `1px solid ${SEED.color.gray200}` : 'none', display: 'flex', flexDirection: 'column', gap: 2 }}
                >
                    <dt style={{ order: 2, fontSize: pc ? 13 : 12, color: SEED.color.gray600 }}>{s.label}</dt>
                    <dd style={{ margin: 0, display: 'flex', alignItems: 'center', justifyContent: pc ? 'flex-start' : 'center', gap: pc ? 6 : 4, fontSize: pc ? 26 : 20, fontWeight: 700, color: SEED.color.gray900, fontVariantNumeric: 'tabular-nums' }}>
                        {s.star && (
                            <svg width={pc ? 22 : 17} height={pc ? 22 : 17} viewBox="0 0 24 24" aria-hidden="true"><path d={STAR_PATH} fill={SEED.color.mint500} /></svg>
                        )}
                        {s.value}
                        {s.unit && <span style={{ fontSize: pc ? 16 : 13 }}>{s.unit}</span>}
                    </dd>
                </div>
            ))}
        </dl>
    );

    const buttons = (
        <div style={pc ? { display: 'flex', flexWrap: 'wrap', gap: 10 } : { margin: '14px 4px 0', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <a href="/reviews/write" onClick={open('/reviews/write')} style={{ ...btn(pc), background: SEED.color.primary, color: SEED.color.onPrimary, border: 0 }}>
                <MIcon d={RI.pen} size={18} width={1.8} />
                口コミを書く
            </a>
            <a href="/custom-estimate" onClick={open('/custom-estimate')} style={{ ...btn(pc), background: SEED.color.gray00, color: SEED.color.gray900, border: `1px solid ${SEED.color.gray300}` }}>
                {pc ? 'お見積もりを取ってみる' : 'お見積もりを取る'}
            </a>
        </div>
    );

    const photoHead = (
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginBottom: pc ? 20 : 16 }}>
            <h2 id="r-photo" style={{ margin: 0, fontSize: pc ? 26 : 22, fontWeight: 700, letterSpacing: pc ? 0 : -0.3, color: SEED.color.gray900 }}>写真付き口コミ</h2>
            <button type="button" onClick={showPhotoReviews} style={linkBtn}>
                {pc ? `写真${photos.length}枚をすべて見る` : `${photos.length}枚を見る`}
                <MIcon d={RI.chevron} size={14} width={2} />
            </button>
        </div>
    );
    const photoTiles = photos.slice(0, pc ? 6 : 10).map((p, i) => (
        <a
            key={`${p.review.id}-${i}`}
            href={`/reviews/${p.review.id}`}
            onClick={open(`/reviews/${p.review.id}`)}
            aria-label={`${p.review.author}さんの口コミ写真`}
            style={{ position: 'relative', display: 'block', borderRadius: SEED.radius.medium, overflow: 'hidden', background: SEED.color.gray100, ...(pc ? { aspectRatio: '1 / 1' } : { flex: '0 0 112px', height: 112 }) }}
        >
            <MPhoto src={p.src} alt={`${p.review.author}さんの口コミ写真`} sizes={pc ? '200px' : '224px'} />
        </a>
    ));

    const sortControl = pc ? (
        <div role="radiogroup" aria-label="並び替え" style={{ display: 'flex', padding: 3, borderRadius: 9999, background: SEED.color.gray100 }}>
            {PC_SORTS.map((k) => {
                const on = sort === k;
                return (
                    <button key={k} type="button" role="radio" aria-checked={on} onClick={() => pick({ sort: k })} style={{ height: 38, padding: '0 16px', border: 0, borderRadius: 9999, background: on ? SEED.color.gray00 : 'transparent', color: on ? SEED.color.gray900 : SEED.color.gray600, fontFamily: 'inherit', fontSize: 14, fontWeight: 700, cursor: 'pointer', boxShadow: on ? '0 1px 4px rgba(0,0,0,0.1)' : 'none' }}>
                        {SORT_LABEL[k]}
                    </button>
                );
            })}
        </div>
    ) : (
        <label style={{ position: 'relative', display: 'flex', alignItems: 'center', height: 40 }}>
            <span style={srOnly}>並び替え</span>
            <select value={sort} onChange={(e) => pick({ sort: e.target.value as ReviewSort })} style={{ WebkitAppearance: 'none', appearance: 'none', height: 40, padding: '0 30px 0 14px', borderRadius: 9999, border: `1px solid ${SEED.color.gray300}`, background: SEED.color.gray00, fontFamily: 'inherit', fontSize: 13, fontWeight: 700, color: SEED.color.gray900, cursor: 'pointer' }}>
                {MOBILE_SORTS.map((k) => <option key={k} value={k}>{SORT_LABEL[k]}</option>)}
            </select>
            <MIcon d="M6 9l6 6 6-6" size={14} width={2} style={{ position: 'absolute', right: 12, pointerEvents: 'none' }} />
        </label>
    );

    const tourTabs = tours.length > 1 && (
        <div role="tablist" aria-label="ツアーの種類" className={pc ? undefined : 'rv-hscroll'} style={pc ? { display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 24 } : { display: 'flex', gap: 8, overflowX: 'auto', margin: '0 -20px', padding: '0 20px' }}>
            {['', ...tours].map((t) => {
                const on = tour === t;
                return (
                    <button key={t || 'all'} type="button" role="tab" aria-selected={on} onClick={() => pick({ tour: t })} style={{ flex: 'none', height: pc ? 40 : 36, padding: pc ? '0 18px' : '0 14px', borderRadius: 9999, border: `1px solid ${on ? SEED.color.gray900 : SEED.color.gray300}`, background: on ? SEED.color.gray900 : SEED.color.gray00, color: on ? SEED.color.gray00 : SEED.color.gray800, fontFamily: 'inherit', fontSize: 14, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}>
                        {t || 'すべてのツアー'}
                    </button>
                );
            })}
        </div>
    );

    const list = isLoading ? <MyLoading /> : shown.length ? (
        <div style={pc ? { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 20 } : { marginTop: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
            {shown.map((r) => (
                <ReviewCard key={r.id} r={r} pc={pc} marked={marks.isMarked(r.id)} count={marks.count(r)} busy={marks.busy === r.id} onHelpful={() => marks.toggle(r.id)} />
            ))}
        </div>
    ) : (
        <div style={{ marginTop: pc ? 0 : 16, padding: pc ? '56px 20px' : '44px 20px', borderRadius: SEED.radius.medium, background: SEED.color.gray50, textAlign: 'center' }}>
            <p style={{ margin: '0 0 14px', fontSize: 15, fontWeight: 700, color: SEED.color.gray900 }}>
                {reviews.length ? (tour ? 'このツアーの口コミは準備中です' : '写真付きの口コミはまだありません') : 'まだ口コミはありません'}
            </p>
            {reviews.length > 0 ? (
                <button type="button" onClick={() => pick({ sort: 'new', tour: '' })} style={{ height: 44, padding: '0 18px', borderRadius: 9999, border: `1px solid ${SEED.color.gray300}`, background: SEED.color.gray00, fontFamily: 'inherit', fontSize: 14, fontWeight: 700, color: SEED.color.gray900, cursor: 'pointer' }}>
                    すべての口コミを見る
                </button>
            ) : (
                <a href="/reviews/write" onClick={open('/reviews/write')} style={{ ...btn(false), display: 'inline-flex', padding: '0 20px', background: SEED.color.primary, color: SEED.color.onPrimary, border: 0 }}>最初の口コミを書く</a>
            )}
        </div>
    );

    const more = filtered.length > limit && (
        <div style={{ marginTop: pc ? 40 : 16, display: 'flex', justifyContent: 'center' }}>
            <button type="button" onClick={() => setLimit((n) => n + (pc ? PAGE.pc : PAGE.mobile))} style={{ height: pc ? 52 : 48, width: pc ? 'auto' : '100%', padding: pc ? '0 40px' : 0, borderRadius: SEED.radius.medium, border: `1px solid ${pc ? SEED.color.gray900 : SEED.color.gray300}`, background: SEED.color.gray00, fontFamily: 'inherit', fontSize: 15, fontWeight: 700, color: SEED.color.gray900, cursor: 'pointer' }}>
                口コミをもっと見る
            </button>
        </div>
    );

    const allHead = (
        <h2 id="r-all" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6, fontSize: pc ? 26 : 22, lineHeight: pc ? 1.3 : 1, fontWeight: 700, color: SEED.color.gray900, scrollMarginTop: 90 }}>
            すべての口コミ
            <span style={{ fontSize: pc ? 18 : 16, fontWeight: 400, color: SEED.color.gray500 }}>{filtered.length}</span>
        </h2>
    );
    const seo = <SEO {...reviewsSeoProps(stats.total, stats.avgText)} />;

    if (pc) {
        return (
            <main lang="ja" style={{ background: SEED.color.gray00, fontFamily: SEED.font, color: SEED.color.gray900 }}>
                {seo}
                <section aria-labelledby="r-title" style={{ ...wrap, paddingTop: 20 }}>
                    <Crumbs items={[{ label: 'ホーム', path: '/' }, { label: '口コミ' }]} />
                    <div style={{ marginTop: 24, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '40px 56px' }}>
                        <div style={{ flex: '1 1 560px', minWidth: 0 }}>
                            <p style={{ margin: '0 0 16px', fontSize: 14, fontWeight: 700, color: SEED.color.gray600 }}>口コミ</p>
                            <h1 id="r-title" style={{ margin: '0 0 20px', fontSize: 52, lineHeight: 1.22, fontWeight: 700, letterSpacing: -1, color: SEED.color.gray900 }}>
                                実際に旅した<br />お客様が綴る<br /><span style={{ color: RV.green }}>リアルな</span>モンゴル体験談
                            </h1>
                            <p style={{ margin: '0 0 28px', maxWidth: 440, fontSize: 16, lineHeight: 1.75, color: SEED.color.gray600 }}>日本語ガイドと巡るモンゴルツアー。お客様の生の声を集めました。</p>
                            {statsList}
                            {buttons}
                        </div>
                        <div aria-hidden="true" style={{ position: 'relative', flex: '1 1 400px', minWidth: 0, display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: '140px 140px auto', gap: 14 }}>
                            {heroPhotos.map((src, i) => (
                                <span key={src} style={{ position: 'relative', borderRadius: SEED.radius.medium, overflow: 'hidden', background: SEED.color.gray100, ...HERO_CELLS[i] }}>
                                    <MPhoto src={src} alt="" sizes="480px" priority={i < 2} />
                                </span>
                            ))}
                        </div>
                    </div>
                </section>
                {photos.length > 0 && (
                    <section aria-labelledby="r-photo" style={{ ...wrap, paddingTop: 104 }}>
                        {photoHead}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 10 }}>{photoTiles}</div>
                    </section>
                )}
                <section aria-labelledby="r-all" style={{ ...wrap, paddingTop: 88, paddingBottom: 104 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, marginBottom: 20 }}>
                        {allHead}
                        {sortControl}
                    </div>
                    {tourTabs}
                    {list}
                    {more}
                </section>
            </main>
        );
    }

    return (
        <MobileShell title="口コミ">
            {seo}
            <style>{HSCROLL_CSS}</style>
            <div lang="ja" style={{ background: SEED.color.gray00, fontFamily: SEED.font, color: SEED.color.gray900 }}>
                <section aria-labelledby="r-title" style={{ padding: '12px 16px 0' }}>
                    <div style={{ position: 'relative', height: 280, borderRadius: SEED.radius.medium, overflow: 'hidden', background: SEED.color.gray900 }}>
                        <MPhoto src={heroPhotos[0]} alt="" sizes="100vw" priority />
                        <span aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(10,12,15,0.1) 0%, rgba(10,12,15,0.25) 45%, rgba(10,12,15,0.82) 100%)' }} />
                        <div style={{ position: 'absolute', left: 20, right: 20, bottom: 22, color: SEED.color.gray00, display: 'flex', flexDirection: 'column', gap: 8 }}>
                            <span style={{ alignSelf: 'flex-start', height: 24, padding: '0 10px', borderRadius: 9999, background: 'rgba(255,255,255,0.2)', fontSize: 11, fontWeight: 700, display: 'inline-flex', alignItems: 'center' }}>口コミ</span>
                            <h1 id="r-title" style={{ margin: 0, fontSize: 25, lineHeight: 1.3, fontWeight: 700, letterSpacing: -0.5 }}>
                                実際に旅したお客様が綴る<br />リアルなモンゴル体験談
                            </h1>
                        </div>
                    </div>
                    {statsList}
                    {buttons}
                </section>
                {photos.length > 0 && (
                    <section aria-labelledby="r-photo" style={{ padding: '48px 20px 0' }}>
                        {photoHead}
                        <div className="rv-hscroll" style={{ margin: '0 -20px', padding: '0 20px', display: 'flex', gap: 8, overflowX: 'auto' }}>{photoTiles}</div>
                    </section>
                )}
                <section aria-labelledby="r-all" style={{ padding: '48px 20px 40px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, height: 40, marginBottom: 14 }}>
                        {allHead}
                        {sortControl}
                    </div>
                    {tourTabs}
                    {list}
                    {more}
                </section>
            </div>
        </MobileShell>
    );
}

const wrap: CSSProperties = { maxWidth: 1120, margin: '0 auto', padding: '0 32px', boxSizing: 'border-box' };

/** Collage cells of the PC hero (two staggered columns). */
const HERO_CELLS: CSSProperties[] = [
    { gridColumn: 1, gridRow: '1 / 3', marginTop: 36 },
    { gridColumn: 2, gridRow: '1 / 2' },
    { gridColumn: 2, gridRow: '2 / 4' },
    { gridColumn: 1, gridRow: '3 / 4', marginTop: 36, minHeight: 180 },
];

const btn = (pc: boolean): CSSProperties => ({
    height: pc ? 52 : 48, padding: pc ? '0 24px' : 0, borderRadius: pc ? 9999 : 12, boxSizing: 'border-box',
    fontSize: 15, fontWeight: 700, display: pc ? 'inline-flex' : 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, textDecoration: 'none',
});

const linkBtn: CSSProperties = {
    flex: 'none', padding: 0, border: 0, background: 'transparent', fontFamily: 'inherit', fontSize: 14, fontWeight: 700, color: SEED.color.gray900,
    display: 'inline-flex', alignItems: 'center', gap: 2, minHeight: 44, cursor: 'pointer',
};

const srOnly: CSSProperties = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' };
