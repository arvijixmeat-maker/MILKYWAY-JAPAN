import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSpotImages } from '../../hooks/useSpotImages';
import { BoxButton, ChipToggleButton, SEED, TextButton } from '../../design-system';
import { MW_STICKY_TOP, cleanTitle, isUsableImage } from '../desktop-primitives/mwTokens';
import { CARD_STATUS_PILL, PANEL_BG, SEAT_FG, STEPS, WRITE_PATH } from '../mates-mobile/matesMobileTheme';
import { PlusGlyph } from '../mates-mobile/matesMobileUi';
import {
    AGE_LABEL,
    GENDER_LABEL,
    STATUS_LABEL,
    STYLE_LABEL,
    hideBroken,
    matePhoto,
    regionPhoto,
    seatText,
    useMatePosts,
    type MatePost,
} from './matesData';

type Sort = 'new' | 'date' | 'pop';
type GroupKey = 'status' | 'gender' | 'age' | 'style' | 'size';
type Filters = Partial<Record<GroupKey, string[]>>;

const ALL = 'all';

const SORTS: [Sort, string][] = [
    ['new', '新着順'],
    ['date', '出発日が近い順'],
    ['pop', '人気順'],
];


function matchesQuery(p: MatePost, q: string) {
    if (!q) return true;
    const hay = `${p.title} ${p.description} ${p.region} ${p.styles.join(' ')}`.toLowerCase();
    return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
}

export function TravelMatesDesktop() {
    const navigate = useNavigate();
    const { pick } = useSpotImages();
    const { data: posts = [], isLoading } = useMatePosts();
    const [query, setQuery] = useState('');
    const [dest, setDest] = useState(ALL);
    const [sort, setSort] = useState<Sort>('new');
    const [filters, setFilters] = useState<Filters>({});

    const q = query.trim();
    const has = (k: GroupKey, v: string) => (filters[k] || []).includes(v);
    const toggle = (k: GroupKey, v: string) =>
        setFilters((f) => {
            const cur = f[k] || [];
            return { ...f, [k]: cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v] };
        });
    const reset = () => {
        setFilters({});
        setQuery('');
        setDest(ALL);
    };

    // Everything except the destination tab — the tab counts are computed from this.
    const base = useMemo(() => {
        const on = (k: GroupKey) => filters[k] || [];
        return posts.filter(
            (p) =>
                matchesQuery(p, q) &&
                (!on('status').length || on('status').includes(p.status)) &&
                (!on('gender').length || on('gender').includes(p.gender)) &&
                (!on('age').length || p.ages.some((a) => on('age').includes(a))) &&
                (!on('style').length || p.styles.some((s) => on('style').includes(s))) &&
                (!on('size').length || on('size').includes(p.size)),
        );
    }, [posts, q, filters]);

    const items = useMemo(() => {
        const list = base.filter((p) => dest === ALL || p.region === dest);
        const upcoming = (p: MatePost) => (p.daysLeft == null || p.daysLeft < 0 ? Number.MAX_SAFE_INTEGER : p.daysLeft);
        const sorters: Record<Sort, (a: MatePost, b: MatePost) => number> = {
            new: (a, b) => b.createdAt - a.createdAt,
            date: (a, b) => upcoming(a) - upcoming(b) || b.createdAt - a.createdAt,
            pop: (a, b) => b.views - a.views,
        };
        return [...list].sort(sorters[sort]);
    }, [base, dest, sort]);

    // Destinations present in the data, most-posted first.
    const regions = useMemo(() => {
        const counts = new Map<string, number>();
        posts.forEach((p) => counts.set(p.region, (counts.get(p.region) || 0) + 1));
        return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([r]) => r);
    }, [posts]);

    // Popular keywords = the most frequent styles / destinations in the posts.
    const keywords = useMemo(() => {
        const counts = new Map<string, number>();
        posts.forEach((p) => [...p.styles, p.region].forEach((w) => counts.set(w, (counts.get(w) || 0) + 1)));
        return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([w]) => w);
    }, [posts]);

    const styleOptions = useMemo(() => {
        const extra = posts.flatMap((p) => p.styles).filter((s) => !Object.values(STYLE_LABEL).includes(s));
        return [...Object.values(STYLE_LABEL), ...new Set(extra)];
    }, [posts]);

    const groups: { key: GroupKey; title: string; opts: [string, string][] }[] = [
        { key: 'status', title: '募集状況', opts: Object.entries(STATUS_LABEL) },
        { key: 'gender', title: '性別', opts: [['any', '問わず'], ['female', GENDER_LABEL.female], ['male', GENDER_LABEL.male]] },
        { key: 'age', title: '年齢層', opts: Object.entries(AGE_LABEL) },
        { key: 'style', title: '旅行スタイル', opts: styleOptions.map((s) => [s, s]) },
        { key: 'size', title: '募集人数', opts: [['s', '1〜2名'], ['m', '3〜4名'], ['l', '5名以上']] },
    ];

    const activeCount = Object.values(filters).reduce((n, a) => n + (a?.length || 0), 0);
    const open = posts.filter((p) => p.status !== 'done');
    const stats = [
        { n: open.length, l: '募集中の旅' },
        { n: open.reduce((n, p) => n + p.left, 0), l: '募集中の空き席' },
        { n: regions.length, l: '行き先' },
    ];
    const tabs = [ALL, ...regions].map((key) => ({
        key,
        label: key === ALL ? '全体' : key,
        n: key === ALL ? base.length : base.filter((p) => p.region === key).length,
        photo: key === ALL ? pick(['モンゴルの大草原']) : regionPhoto(key, pick),
    }));

    const write = () => navigate(WRITE_PATH);

    return (
        <section style={{ maxWidth: 1200, margin: '0 auto', padding: '24px 24px 104px', display: 'flex', flexDirection: 'column', gap: 40 }}>
            <nav aria-label="パンくずリスト" style={{ display: 'flex', gap: 8, fontSize: 13, color: SEED.color.gray600 }}>
                <a href="/" onClick={(e) => { e.preventDefault(); navigate('/'); }} style={{ color: SEED.color.gray600, textDecoration: 'none' }}>ホーム</a>
                <span>›</span>
                <span style={{ color: SEED.color.gray900, fontWeight: 700 }}>同行者募集</span>
            </nav>

            {/* Header */}
            <div style={{ marginTop: -16, borderRadius: 8, overflow: 'hidden', background: SEED.color.mint50, border: `1px solid ${SEED.color.mint100}`, display: 'flex', flexWrap: 'wrap', alignItems: 'stretch' }}>
                <div style={{ flex: '1 1 520px', minWidth: 0, padding: 'clamp(28px,5vw,56px)', display: 'flex', flexDirection: 'column', gap: 18, justifyContent: 'center' }}>
                    <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.06em', color: SEED.color.mint700 }}>TRAVEL MATES</span>
                    <h1 style={{ margin: 0, fontSize: 'clamp(34px,4.4vw,52px)', fontWeight: 700, lineHeight: 1.2, color: SEED.color.gray900 }}>同行者を見つけよう</h1>
                    <p style={{ margin: 0, fontSize: 15, lineHeight: 1.8, color: SEED.color.gray600, maxWidth: 520 }}>
                        モンゴルを一緒に旅する仲間を募集・参加できます。同じ趣味・予算・日程で旅費を分担し、より深く現地を楽しめます。
                    </p>
                    <label style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 12, height: 56, padding: '0 8px 0 22px', borderRadius: 999, background: SEED.color.gray00, border: `1px solid ${SEED.color.gray200}`, maxWidth: 520 }}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={SEED.color.mint700} strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" style={{ flexShrink: 0 }}>
                            <circle cx="11" cy="11" r="6.5" />
                            <path d="M16 16l4.5 4.5" />
                        </svg>
                        <input
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="行き先・キーワードで検索"
                            aria-label="同行者募集を検索"
                            style={{ flex: 1, minWidth: 0, border: 0, outline: 'none', fontSize: 15, fontFamily: 'inherit', color: SEED.color.gray900, background: 'transparent' }}
                        />
                        {query && (
                            <button type="button" onClick={() => setQuery('')} aria-label="クリア" style={{ width: 40, height: 40, border: 0, borderRadius: '50%', background: SEED.color.gray100, color: SEED.color.gray600, fontSize: 16, cursor: 'pointer', flexShrink: 0 }}>
                                ×
                            </button>
                        )}
                    </label>
                    {keywords.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                            <span style={{ fontSize: 12, fontWeight: 700, color: SEED.color.gray600, marginRight: 4 }}>人気のキーワード</span>
                            {keywords.map((k) => (
                                <ChipToggleButton key={k} size="small" selected={q === k} onSelectedChange={(on) => setQuery(on ? k : '')}>
                                    #{k}
                                </ChipToggleButton>
                            ))}
                        </div>
                    )}
                </div>
                <div style={{ flex: '1 1 380px', minWidth: 280, position: 'relative', overflow: 'hidden', background: PANEL_BG, color: SEED.color.gray00, padding: 'clamp(28px,4vw,44px)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 32 }}>
                    <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <span style={{ fontSize: 18, fontWeight: 700, letterSpacing: '-0.01em' }}>
                            milkyway<span style={{ color: SEED.color.mint200 }}>.</span>mates
                        </span>
                        <span style={{ fontSize: 13, color: SEED.color.mint100 }}>ひとり旅でも、仲間と分ければもっと身近に。</span>
                    </div>
                    <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 12 }}>
                        {stats.map((s) => (
                            <div key={s.l} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                <span style={{ fontSize: 26, fontWeight: 700 }}>{isLoading ? '–' : s.n}</span>
                                <span style={{ fontSize: 12, color: SEED.color.mint100 }}>{s.l}</span>
                            </div>
                        ))}
                    </div>
                    <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 10 }}>
                        <BoxButton size="large" fullWidth onClick={write} prefix={<PlusGlyph />}>
                            同行者を募集する
                        </BoxButton>
                        <span style={{ fontSize: 12, color: SEED.color.mint100, textAlign: 'center' }}>無料で投稿できます</span>
                    </div>
                </div>
            </div>

            {/* Destination tabs */}
            {regions.length > 0 && (
                <div role="tablist" aria-label="行き先" style={{ display: 'flex', gap: 10, overflowX: 'auto', scrollbarWidth: 'none', padding: '4px 2px', margin: '-8px -2px 0' }}>
                    {tabs.map((t) => {
                        const on = dest === t.key;
                        return (
                            <button
                                key={t.key}
                                type="button"
                                role="tab"
                                aria-selected={on}
                                onClick={() => setDest(t.key)}
                                style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 10, height: 52, padding: '0 18px 0 6px', borderRadius: 999, border: `1.5px solid ${on ? SEED.color.primary : SEED.color.gray200}`, background: on ? SEED.color.mint50 : SEED.color.gray00, color: on ? SEED.color.mint800 : SEED.color.gray900, fontSize: 15, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}
                            >
                                <span aria-hidden="true" style={{ position: 'relative', width: 40, height: 40, borderRadius: '50%', overflow: 'hidden', flexShrink: 0, background: SEED.color.mint100, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, fontWeight: 700, color: SEED.color.mint700 }}>
                                    {t.label.charAt(0)}
                                    {isUsableImage(t.photo) && (
                                        <img src={t.photo} onError={hideBroken} alt="" loading="lazy" decoding="async" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
                                    )}
                                    {on && (
                                        <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'rgba(10,31,46,0.45)', color: SEED.color.gray00, fontSize: 16, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✓</span>
                                    )}
                                </span>
                                {t.label}
                                <span style={{ fontSize: 11, fontWeight: 700, color: on ? SEED.color.mint700 : SEED.color.gray500 }}>{t.n}</span>
                            </button>
                        );
                    })}
                </div>
            )}

            <div style={{ display: 'flex', gap: 32, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                {/* Filters */}
                <aside aria-label="絞り込み" style={{ flex: '0 1 220px', minWidth: 200, display: 'flex', flexDirection: 'column', gap: 24, position: 'sticky', top: MW_STICKY_TOP + 24, maxHeight: `calc(100vh - ${MW_STICKY_TOP + 48}px)`, overflowY: 'auto', scrollbarWidth: 'thin' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 16, fontWeight: 700, color: SEED.color.gray900 }}>
                            絞り込み
                            {activeCount > 0 && (
                                <span style={{ minWidth: 22, height: 22, padding: '0 7px', boxSizing: 'border-box', borderRadius: 999, background: SEED.color.primary, color: SEED.color.onPrimary, fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{activeCount}</span>
                            )}
                        </span>
                        <TextButton size="small" bold onClick={reset}>リセット</TextButton>
                    </div>
                    {groups.map((g) => (
                        <div key={g.key} style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 20, borderTop: `1px solid ${SEED.color.gray200}` }}>
                            <span style={{ fontSize: 13, fontWeight: 700, color: SEED.color.gray900 }}>{g.title}</span>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                {g.opts.map(([v, label]) => (
                                    <ChipToggleButton key={v} size="small" selected={has(g.key, v)} onSelectedChange={() => toggle(g.key, v)}>
                                        {label}
                                    </ChipToggleButton>
                                ))}
                            </div>
                        </div>
                    ))}
                </aside>

                {/* Results */}
                <div style={{ flex: '1 1 440px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 24 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.06em', color: SEED.color.mint700 }}>OPEN TRIPS</span>
                            <h2 style={{ margin: 0, fontSize: 28, fontWeight: 700, lineHeight: 1.3, color: SEED.color.gray900 }}>
                                募集中の旅 <span style={{ fontSize: 18, fontWeight: 700, color: SEED.color.mint700 }}>{items.length}</span>
                            </h2>
                        </div>
                        <div role="tablist" aria-label="並び替え" style={{ display: 'flex', gap: 6 }}>
                            {SORTS.map(([k, label]) => (
                                <ChipToggleButton key={k} size="small" role="tab" aria-pressed={undefined} aria-selected={sort === k} selected={sort === k} onSelectedChange={() => setSort(k)}>
                                    {label}
                                </ChipToggleButton>
                            ))}
                        </div>
                    </div>

                    {isLoading ? (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,250px),1fr))', gap: '36px 22px' }}>
                            {[0, 1, 2].map((i) => (
                                <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                                    <div style={{ aspectRatio: '4/3', borderRadius: 8, background: SEED.color.gray100 }} />
                                    <div style={{ height: 18, width: '80%', borderRadius: 6, background: SEED.color.gray100 }} />
                                    <div style={{ height: 14, width: '50%', borderRadius: 6, background: SEED.color.gray100 }} />
                                </div>
                            ))}
                        </div>
                    ) : items.length > 0 ? (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,250px),1fr))', gap: '36px 22px' }}>
                            {items.map((p) => (
                                <MateCard key={p.id} p={p} photo={matePhoto(p, pick)} onOpen={() => navigate(`/travel-mates/${p.id}`)} />
                            ))}
                        </div>
                    ) : (
                        <div style={{ border: `1px dashed ${SEED.color.gray300}`, borderRadius: 8, padding: '56px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, textAlign: 'center' }}>
                            <p style={{ margin: 0, fontSize: 15, fontWeight: 700, color: SEED.color.gray900 }}>
                                {posts.length ? '条件に合う募集が見つかりませんでした' : 'まだ募集はありません'}
                            </p>
                            <p style={{ margin: 0, fontSize: 13, color: SEED.color.gray600 }}>
                                {posts.length ? '条件を変更するか、ご自身で同行者を募集してみましょう。' : '最初の同行者募集を投稿してみませんか？'}
                            </p>
                            <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                                {posts.length > 0 && (
                                    <BoxButton variant="tertiary" onClick={reset}>条件をリセット</BoxButton>
                                )}
                                <BoxButton onClick={write} prefix={<PlusGlyph />}>同行者を募集する</BoxButton>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* How it works */}
            <div style={{ borderRadius: 8, background: SEED.color.gray50, border: `1px solid ${SEED.color.gray200}`, padding: 'clamp(28px,4vw,48px)', display: 'flex', flexDirection: 'column', gap: 28 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.06em', color: SEED.color.mint700 }}>HOW IT WORKS</span>
                    <h2 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: SEED.color.gray900 }}>安心して同行者と旅するために</h2>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,220px),1fr))', gap: 16 }}>
                    {STEPS.map(([n, title, body]) => (
                        <div key={n} style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 22, borderRadius: 8, background: SEED.color.gray00, border: `1px solid ${SEED.color.gray200}` }}>
                            <span style={{ fontSize: 13, fontWeight: 700, color: SEED.color.mint700 }}>{n}</span>
                            <span style={{ fontSize: 16, fontWeight: 700, color: SEED.color.gray900 }}>{title}</span>
                            <span style={{ fontSize: 13, lineHeight: 1.7, color: SEED.color.gray600 }}>{body}</span>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}

function MateCard({ p, photo, onOpen }: { p: MatePost; photo: string; onOpen: () => void }) {
    const [sbg, sfg] = CARD_STATUS_PILL[p.status];
    const dots = Math.min(p.cap, 6);
    const title = cleanTitle(p.title) || p.title;
    return (
        <a
            href={`/travel-mates/${p.id}`}
            onClick={(e) => { e.preventDefault(); onOpen(); }}
            style={{ display: 'flex', flexDirection: 'column', gap: 12, color: SEED.color.gray900, opacity: p.status === 'done' ? 0.72 : 1, textDecoration: 'none', minWidth: 0 }}
        >
            <div style={{ position: 'relative', aspectRatio: '4/3', borderRadius: 8, overflow: 'hidden', background: PANEL_BG }}>
                {isUsableImage(photo) && (
                    <img src={photo} onError={hideBroken} alt={p.image ? title : `${p.region}のイメージ`} loading="lazy" decoding="async" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
                )}
                <span style={{ position: 'absolute', inset: 'auto 0 0 0', height: '55%', background: 'linear-gradient(180deg,rgba(10,31,46,0),rgba(10,31,46,0.6))', pointerEvents: 'none' }} />
                <span style={{ position: 'absolute', left: 10, top: 10, display: 'inline-flex', alignItems: 'center', height: 24, padding: '0 10px', borderRadius: 999, background: sbg, color: sfg, fontSize: 11, fontWeight: 700 }}>{STATUS_LABEL[p.status]}</span>
                <span style={{ position: 'absolute', right: 10, top: 10, display: 'inline-flex', alignItems: 'center', height: 24, padding: '0 10px', borderRadius: 999, background: 'rgba(255,255,255,0.92)', color: SEED.color.gray900, fontSize: 10, fontWeight: 700 }}>{p.period}</span>
                <span style={{ position: 'absolute', left: 14, right: 14, bottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 8, color: SEED.color.gray00, pointerEvents: 'none' }}>
                    <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                        <span style={{ fontSize: 11, fontWeight: 700, color: SEED.color.mint100 }}>{p.region}</span>
                        {p.nightsLabel && <span style={{ fontSize: 13, fontWeight: 700 }}>{p.nightsLabel}</span>}
                    </span>
                    {dots > 0 && (
                        <span style={{ display: 'flex', paddingLeft: 5 }} aria-label={`${p.joined}/${p.cap}名`}>
                            {Array.from({ length: dots }, (_, k) => (
                                <span key={k} style={{ width: 22, height: 22, marginLeft: -5, borderRadius: '50%', border: `2px solid ${SEED.color.gray00}`, boxSizing: 'border-box', background: k < p.joined ? SEED.color.primary : 'rgba(255,255,255,0.35)' }} />
                            ))}
                        </span>
                    )}
                </span>
            </div>
            <h3 style={{ margin: '4px 0 0', fontSize: 16, fontWeight: 700, lineHeight: 1.5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', wordBreak: 'break-word' }}>{title}</h3>
            {p.styles.length > 0 && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {p.styles.slice(0, 4).map((s) => (
                        <span key={s} style={{ fontSize: 11, fontWeight: 700, color: SEED.color.mint700, background: SEED.color.mint50, border: `1px solid ${SEED.color.mint100}`, padding: '3px 10px', borderRadius: 999 }}>#{s}</span>
                    ))}
                </div>
            )}
            <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, paddingTop: 12, borderTop: `1px solid ${SEED.color.gray100}` }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <HostAvatar p={p} size={30} />
                    <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                        <span style={{ fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.host}</span>
                        <span style={{ fontSize: 11, color: SEED.color.gray600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{[p.hostInfo, p.posted].filter(Boolean).join('・')}</span>
                    </span>
                </span>
                {p.cap > 0 && (
                    <span style={{ flexShrink: 0, display: 'flex', alignItems: 'baseline', gap: 4, fontSize: 12, color: SEED.color.gray600 }}>
                        <strong style={{ fontSize: 14, fontWeight: 700, color: SEAT_FG[p.status] }}>{p.joined}/{p.cap}</strong>
                        {seatText(p)}
                    </span>
                )}
            </div>
        </a>
    );
}

export function HostAvatar({ p, size }: { p: Pick<MatePost, 'hostImage' | 'initial'>; size: number }) {
    return (
        <span style={{ position: 'relative', width: size, height: size, borderRadius: '50%', overflow: 'hidden', background: SEED.color.primary, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: Math.round(size * 0.38), fontWeight: 700, color: SEED.color.onPrimary, flexShrink: 0 }}>
            {p.initial}
            {p.hostImage && <img src={p.hostImage} onError={hideBroken} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />}
        </span>
    );
}
