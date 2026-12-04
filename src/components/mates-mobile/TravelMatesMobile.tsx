import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSpotImages } from '../../hooks/useSpotImages';
import { BoxButton, ChipButton, ChipToggleButton, SEED } from '../../design-system';
import { cleanTitle } from '../desktop-primitives/mwTokens';
import { STATUS_LABEL, matePhoto, regionPhoto, seatText, type MatePost } from '../mates-desktop/matesData';
import { MobileShell } from '../mobile/MobileShell';
import { useMobileShell } from '../mobile/mobileShellContext';
import { D } from '../mobile/mobileTheme';
import { Ico } from '../mobile/mobileUi';
import { MatesFilterSheet } from './MatesFilterSheet';
import { CARD_STATUS_PILL, MATE_ICON, MAX_SEAT_DOTS, PANEL_BG, SEAT_FG, STEPS, WRITE_PATH } from './matesMobileTheme';
import { MateAvatar, MatePhoto, PlusGlyph } from './matesMobileUi';
import { ALL_DESTS, MATE_SORTS, useMatesList } from './useMatesList';

/** Mobile 同行者募集 list (Claude Design: "M Mates" + "M Mates Filter"). */
export function TravelMatesMobile() {
    return (
        <MobileShell title="同行者募集">
            <MatesList />
        </MobileShell>
    );
}

function MatesList() {
    const navigate = useNavigate();
    const { stickyTop } = useMobileShell();
    const { pick } = useSpotImages();
    const list = useMatesList();
    const { posts, isLoading, items, query, q, setQuery, dest, setDest, tabs, sort, setSort, activeCount } = list;
    const [sheet, setSheet] = useState(false);
    const closeSheet = useCallback(() => setSheet(false), []);

    const write = () => navigate(WRITE_PATH);

    return (
        <section style={{ padding: '14px 0 0', color: SEED.color.gray900 }}>
            {/* Header: search, popular keywords, stats and the write button */}
            <div style={{ margin: '0 16px', borderRadius: 8, overflow: 'hidden', border: `1px solid ${SEED.color.mint100}` }}>
                <div style={{ padding: '22px 18px 20px', background: SEED.color.mint50, display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.06em', color: SEED.color.mint700 }}>TRAVEL MATES</span>
                    <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, lineHeight: 1.3 }}>同行者を見つけよう</h1>
                    <p style={{ margin: 0, fontSize: 13, lineHeight: 1.8, color: SEED.color.gray600 }}>
                        モンゴルを一緒に旅する仲間を募集・参加できます。同じ趣味・予算・日程で旅費を分担し、より深く現地を楽しめます。
                    </p>
                    <label style={{ marginTop: 4, display: 'flex', alignItems: 'center', gap: 10, height: 48, padding: '0 6px 0 16px', borderRadius: 999, background: SEED.color.gray00, border: `1px solid ${SEED.color.gray200}`, boxSizing: 'border-box' }}>
                        <Ico d={MATE_ICON.search} size={18} color={SEED.color.mint700} width={2.2} style={{ flexShrink: 0 }} />
                        <input
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            enterKeyHint="search"
                            placeholder="行き先・キーワードで検索"
                            aria-label="同行者募集を検索"
                            style={{ flex: 1, minWidth: 0, border: 0, outline: 'none', background: 'transparent', fontFamily: 'inherit', fontSize: 16, color: SEED.color.gray900, padding: 0, boxShadow: 'none' }}
                        />
                        {!!query && (
                            <button type="button" onClick={() => setQuery('')} aria-label="クリア" style={{ width: 34, height: 34, border: 0, borderRadius: '50%', background: SEED.color.gray100, color: SEED.color.gray600, fontSize: 14, cursor: 'pointer', flexShrink: 0, padding: 0 }}>×</button>
                        )}
                    </label>
                    {list.keywords.length > 0 && (
                        <div data-noscroll="" aria-label="人気のキーワード" style={{ display: 'flex', gap: 6, overflowX: 'auto', scrollbarWidth: 'none', margin: '0 -18px', padding: '0 18px' }}>
                            {list.keywords.map((k) => (
                                <ChipToggleButton key={k} size="small" selected={q === k} onSelectedChange={(on) => setQuery(on ? k : '')} style={{ flexShrink: 0, whiteSpace: 'nowrap' }}>
                                    #{k}
                                </ChipToggleButton>
                            ))}
                        </div>
                    )}
                </div>
                <div style={{ position: 'relative', overflow: 'hidden', padding: '20px 18px', background: PANEL_BG, color: SEED.color.gray00, display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 10 }}>
                        {list.stats.map((s) => (
                            <div key={s.l} style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                                <span style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.1 }}>{isLoading ? '–' : s.n}</span>
                                <span style={{ fontSize: 11, color: SEED.color.mint100, whiteSpace: 'nowrap' }}>{s.l}</span>
                            </div>
                        ))}
                    </div>
                    <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <BoxButton size="large" fullWidth onClick={write} prefix={<PlusGlyph />}>同行者を募集する</BoxButton>
                        <span style={{ fontSize: 11, color: SEED.color.mint100, textAlign: 'center' }}>無料で投稿できます</span>
                    </div>
                </div>
            </div>

            {/* Destination tabs */}
            {tabs.length > 1 && (
                <div role="tablist" aria-label="行き先" data-noscroll="" style={{ display: 'flex', gap: 8, overflowX: 'auto', scrollbarWidth: 'none', padding: '18px 16px 2px' }}>
                    {tabs.map((t) => {
                        const on = dest === t.key;
                        return (
                            <button
                                key={t.key}
                                type="button"
                                role="tab"
                                aria-selected={on}
                                onClick={() => setDest(t.key)}
                                style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 8, height: 44, padding: '0 14px 0 4px', borderRadius: 999, border: `1.5px solid ${on ? SEED.color.primary : SEED.color.gray200}`, background: on ? SEED.color.mint50 : SEED.color.gray00, fontFamily: 'inherit', fontSize: 13, fontWeight: 700, color: on ? SEED.color.mint800 : SEED.color.gray900, cursor: 'pointer', whiteSpace: 'nowrap' }}
                            >
                                <span aria-hidden="true" style={{ position: 'relative', width: 34, height: 34, borderRadius: '50%', overflow: 'hidden', flexShrink: 0, background: SEED.color.mint100, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, color: SEED.color.mint700, pointerEvents: 'none' }}>
                                    {t.label.charAt(0)}
                                    <MatePhoto src={t.key === ALL_DESTS ? pick(['モンゴルの大草原']) : regionPhoto(t.key, pick)} alt="" />
                                    {on && <span style={{ position: 'absolute', inset: 0, background: 'rgba(10,31,46,0.45)', color: SEED.color.gray00, fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✓</span>}
                                </span>
                                {t.label}
                                <span style={{ fontSize: 10, fontWeight: 700, color: on ? SEED.color.mint700 : SEED.color.gray500 }}>{t.n}</span>
                            </button>
                        );
                    })}
                </div>
            )}

            {/* Count, filter button and sort */}
            <div style={{ position: 'sticky', top: stickyTop, zIndex: 10, background: SEED.color.gray00, marginTop: 14, padding: '10px 16px', borderTop: `1px solid ${SEED.color.gray100}`, borderBottom: `1px solid ${SEED.color.gray100}`, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <h2 style={{ margin: 0, display: 'flex', alignItems: 'baseline', gap: 6, whiteSpace: 'nowrap', fontSize: 17, fontWeight: 700 }}>
                        募集中の旅
                        <span style={{ fontSize: 14, fontWeight: 700, color: SEED.color.mint700 }}>{isLoading ? '–' : items.length}</span>
                    </h2>
                    <ChipButton
                        size="small"
                        onClick={() => setSheet(true)}
                        aria-haspopup="dialog"
                        prefixIcon={<Ico d={D.filter} size={14} width={2} />}
                        count={activeCount > 0 ? activeCount : undefined}
                        style={{ whiteSpace: 'nowrap' }}
                    >
                        絞り込み
                    </ChipButton>
                </div>
                <div role="tablist" aria-label="並び替え" data-noscroll="" style={{ display: 'flex', gap: 6, overflowX: 'auto', scrollbarWidth: 'none' }}>
                    {MATE_SORTS.map(([k, label]) => (
                        <ChipToggleButton key={k} size="small" role="tab" aria-pressed={undefined} aria-selected={sort === k} selected={sort === k} onSelectedChange={() => setSort(k)} style={{ flexShrink: 0, whiteSpace: 'nowrap' }}>
                            {label}
                        </ChipToggleButton>
                    ))}
                </div>
            </div>

            {isLoading ? (
                <div aria-busy="true" style={{ display: 'flex', flexDirection: 'column', gap: 28, padding: '20px 16px 0' }}>
                    {[0, 1, 2].map((i) => (
                        <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                            <div style={{ aspectRatio: '16/10', borderRadius: 8, background: SEED.color.gray100 }} />
                            <div style={{ height: 18, width: '80%', borderRadius: 6, background: SEED.color.gray100 }} />
                            <div style={{ height: 14, width: '50%', borderRadius: 6, background: SEED.color.gray100 }} />
                        </div>
                    ))}
                </div>
            ) : items.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 28, padding: '20px 16px 0' }}>
                    {items.map((p) => (
                        <MateCard key={p.id} p={p} photo={matePhoto(p, pick)} onOpen={() => navigate(`/travel-mates/${p.id}`)} />
                    ))}
                </div>
            ) : (
                <div style={{ margin: '20px 16px 0', padding: '40px 20px', border: `1px dashed ${SEED.color.gray300}`, borderRadius: 8, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, textAlign: 'center' }}>
                    <span style={{ fontSize: 14, fontWeight: 700 }}>{posts.length ? '条件に合う募集が見つかりませんでした' : 'まだ募集はありません'}</span>
                    <span style={{ fontSize: 12, color: SEED.color.gray600 }}>{posts.length ? '条件を変更するか、ご自身で募集してみましょう。' : '最初の同行者募集を投稿してみませんか？'}</span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 6 }}>
                        {posts.length > 0 && (
                            <BoxButton variant="tertiary" onClick={list.resetAll}>条件をリセット</BoxButton>
                        )}
                        <BoxButton onClick={write} prefix={<PlusGlyph />}>同行者を募集する</BoxButton>
                    </div>
                </div>
            )}

            {/* How it works */}
            <div style={{ margin: '40px 16px 0', borderRadius: 8, padding: '24px 18px', background: SEED.color.gray50, border: `1px solid ${SEED.color.gray200}`, display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.06em', color: SEED.color.mint700 }}>HOW IT WORKS</span>
                    <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, lineHeight: 1.35 }}>安心して同行者と旅するために</h2>
                </div>
                {STEPS.map(([n, title, body]) => (
                    <div key={n} style={{ display: 'flex', gap: 14, padding: '18px 16px', borderRadius: 8, background: SEED.color.gray00, border: `1px solid ${SEED.color.gray200}` }}>
                        <span style={{ fontSize: 13, fontWeight: 700, color: SEED.color.mint700, flexShrink: 0, paddingTop: 1 }}>{n}</span>
                        <span style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
                            <span style={{ fontSize: 15, fontWeight: 700 }}>{title}</span>
                            <span style={{ fontSize: 12, lineHeight: 1.7, color: SEED.color.gray600, textWrap: 'pretty' }}>{body}</span>
                        </span>
                    </div>
                ))}
            </div>

            {sheet && (
                <MatesFilterSheet
                    groups={list.groups}
                    has={list.has}
                    toggle={list.toggle}
                    activeCount={activeCount}
                    resultCount={items.length}
                    onReset={list.resetFilters}
                    onClose={closeSheet}
                />
            )}
        </section>
    );
}

function MateCard({ p, photo, onOpen }: { p: MatePost; photo: string; onOpen: () => void }) {
    const [sbg, sfg] = CARD_STATUS_PILL[p.status];
    const dots = Math.min(p.cap, MAX_SEAT_DOTS);
    const title = cleanTitle(p.title) || p.title;
    return (
        <a
            href={`/travel-mates/${p.id}`}
            onClick={(e) => { e.preventDefault(); onOpen(); }}
            style={{ display: 'flex', flexDirection: 'column', gap: 10, color: SEED.color.gray900, opacity: p.status === 'done' ? 0.75 : 1, textDecoration: 'none', minWidth: 0 }}
        >
            <div style={{ position: 'relative', aspectRatio: '16/10', borderRadius: 8, overflow: 'hidden', background: PANEL_BG }}>
                <MatePhoto src={photo} alt={p.image ? title : `${p.region}のイメージ`} />
                <span style={{ position: 'absolute', inset: 'auto 0 0 0', height: '55%', background: 'linear-gradient(180deg,rgba(10,31,46,0),rgba(10,31,46,0.6))', pointerEvents: 'none' }} />
                <span style={{ position: 'absolute', left: 10, top: 10, height: 24, padding: '0 10px', display: 'flex', alignItems: 'center', borderRadius: 999, background: sbg, color: sfg, fontSize: 11, fontWeight: 700, pointerEvents: 'none' }}>{STATUS_LABEL[p.status]}</span>
                <span style={{ position: 'absolute', right: 10, top: 10, height: 24, padding: '0 10px', display: 'flex', alignItems: 'center', borderRadius: 999, background: 'rgba(255,255,255,0.92)', color: SEED.color.gray900, fontSize: 10, fontWeight: 700, pointerEvents: 'none' }}>{p.period}</span>
                <span style={{ position: 'absolute', left: 14, right: 14, bottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 8, color: SEED.color.gray00, pointerEvents: 'none' }}>
                    <span style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
                        <span style={{ fontSize: 11, fontWeight: 700, color: SEED.color.mint100 }}>{p.region}</span>
                        {p.nightsLabel && <span style={{ fontSize: 14, fontWeight: 700 }}>{p.nightsLabel}</span>}
                    </span>
                    {dots > 0 && (
                        <span aria-label={`${p.joined}/${p.cap}名`} style={{ display: 'flex', paddingLeft: 5, flexShrink: 0 }}>
                            {Array.from({ length: dots }, (_, k) => (
                                <span key={k} style={{ width: 20, height: 20, marginLeft: -5, borderRadius: '50%', border: `2px solid ${SEED.color.gray00}`, boxSizing: 'border-box', background: k < p.joined ? SEED.color.primary : 'rgba(255,255,255,0.35)' }} />
                            ))}
                        </span>
                    )}
                </span>
            </div>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, lineHeight: 1.45, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</h3>
            {p.styles.length > 0 && (
                <div data-noscroll="" style={{ display: 'flex', gap: 6, overflowX: 'auto', scrollbarWidth: 'none' }}>
                    {p.styles.map((s) => (
                        <span key={s} style={{ flexShrink: 0, fontSize: 11, fontWeight: 700, color: SEED.color.mint700, background: SEED.color.mint50, border: `1px solid ${SEED.color.mint100}`, padding: '3px 10px', borderRadius: 999, whiteSpace: 'nowrap' }}>#{s}</span>
                    ))}
                </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, paddingTop: 10, borderTop: `1px solid ${SEED.color.gray100}` }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <MateAvatar initial={p.initial} image={p.hostImage} size={30} fontSize={12} />
                    <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                        <span style={{ fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.host}</span>
                        <span style={{ fontSize: 11, color: SEED.color.gray600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{[p.hostInfo, p.posted].filter(Boolean).join('・')}</span>
                    </span>
                </span>
                {p.cap > 0 && (
                    <span style={{ flexShrink: 0, display: 'flex', alignItems: 'baseline', gap: 4, fontSize: 12, color: SEED.color.gray600, whiteSpace: 'nowrap' }}>
                        <strong style={{ fontSize: 14, fontWeight: 700, color: SEAT_FG[p.status] }}>{p.joined}/{p.cap}</strong>
                        {seatText(p)}
                    </span>
                )}
            </div>
        </a>
    );
}
