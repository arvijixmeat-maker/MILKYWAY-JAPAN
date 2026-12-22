import { DayOneBadge } from '../desktop-primitives/DayOneBadge';
import { isDayOneTour } from '../../lib/dayOneTour';
import type { CSSProperties } from 'react';
import type { Category } from '../../types/category';
import { SIcon } from '../common-shell/ShellIcons';
import type { HomeProduct } from '../home-desktop/homeDesktopData';
import { SeedHeart, SeedPrice } from '../home-seed/SeedParts';
import { firstImage, hashtags, packageLabel } from '../home-seed/seedHome';
import { linkTo, useGo } from '../home-mobile/homeMobileData';
import { MPhoto } from '../mobile/mobileUi';
import { PLAN_OPTS, SORT_OPTS, metaLine, stayOf, type Plan, type Sort } from './toursSeed';
import { SEED } from '../../design-system';
import { productPath } from '../../lib/tourPath';

/* Pieces of the Claude Design 「홈·공통」 tour list (Tours / ToursMobile); `pc` picks the PC sizes. */

const STAR = 'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z';
const BED = 'M3 18V6M3 14h18v4M21 14v-3a3 3 0 0 0-3-3h-7v6M5.4 11a1.6 1.6 0 1 0 3.2 0 1.6 1.6 0 1 0-3.2 0';
const MAP = 'M9 4L3.5 6v14L9 18l6 2 5.5-2V4L15 6zM9 4v14M15 6v14';
const CLAMP2: CSSProperties = { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' };

/** フルパッケージ (green, with a star) or コスパ重視 (white) label on tour photos, plus the day-one badge (lib/dayOneTour.ts). */
export function PlanBadge({ p, big, style }: { p: HomeProduct; big?: boolean; style?: CSSProperties }) {
    const label = packageLabel(p);
    const full = p.packageType === 'full';
    const { left, top, bottom, ...size } = style ?? {};
    const shape: CSSProperties = { height: big ? 30 : 24, padding: big ? '0 12px' : '0 8px', borderRadius: big ? 8 : 6, fontSize: big ? 14 : 12, boxShadow: '0 1px 3px rgba(0,0,0,0.12)', ...size };
    return (
        <span style={{ position: 'absolute', left, top, bottom, display: 'flex', flexDirection: big ? 'row' : 'column', alignItems: 'flex-start', gap: 4, pointerEvents: 'none' }}>
            {label && (
                <span
                    style={{
                        display: 'inline-flex', alignItems: 'center', gap: 4, background: full ? SEED.color.primary : SEED.color.gray00, color: full ? SEED.color.onPrimary : SEED.color.gray900,
                        fontWeight: 700, whiteSpace: 'nowrap', ...shape,
                    }}
                >
                    {full && <svg width={big ? 14 : 12} height={big ? 14 : 12} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ flex: 'none' }}><path d={STAR} /></svg>}
                    {label}
                </span>
            )}
            <DayOneBadge tags={p.tags} style={shape} />
        </span>
    );
}

interface CardProps {
    p: HomeProduct;
    categories: Category[];
    fav: boolean;
    onFav: () => void;
    pc?: boolean;
    eager?: boolean;
}

/** Grid card: photo with plan badge and heart, then area · length, name, (PC) stay and price. */
export function TourListCard({ p, categories, fav, onFav, pc = false, eager }: CardProps) {
    const go = useGo();
    const link = linkTo(go, productPath(p.id));
    const stay = stayOf(p);
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: pc ? 10 : 6, minWidth: 0 }}>
            <div style={{ position: 'relative', aspectRatio: pc ? '4 / 3' : '1 / 1', borderRadius: SEED.radius.medium, overflow: 'hidden', background: SEED.color.gray100 }}>
                <a {...link} tabIndex={-1} aria-hidden="true" style={{ position: 'absolute', inset: 0 }}>
                    <MPhoto src={firstImage(p)} alt={`${p.name}｜モンゴルツアー`} eager={eager} sizes={pc ? '(max-width: 1120px) 33vw, 340px' : '(max-width: 480px) 50vw, 240px'} />
                </a>
                <PlanBadge p={p} big={pc} style={{ left: pc ? 12 : 8, top: pc ? 12 : 8 }} />
                <SeedHeart on={fav} onToggle={onFav} pc={pc} />
            </div>
            <p style={{ margin: pc ? '4px 0 0' : '2px 0 0', fontSize: pc ? 13 : 12, color: SEED.color.gray600 }}>{metaLine(p, categories)}</p>
            <p style={{ margin: 0, fontSize: pc ? 17 : 14, fontWeight: 700, lineHeight: 1.4, minHeight: pc ? 48 : 39, ...CLAMP2 }}>
                <a {...link} style={{ color: SEED.color.gray900, textDecoration: 'none' }}>{p.name}</a>
            </p>
            {(pc || isDayOneTour(p.tags)) && stay && <p style={{ margin: 0, fontSize: pc ? 13 : 12, lineHeight: 1.5, color: SEED.color.gray700 }}>{stay}</p>}
            <SeedPrice n={p.price} size={pc ? 20 : 16} tilde={pc ? 14 : 12} style={pc ? { marginTop: 6 } : undefined} />
        </div>
    );
}

/** Numbered 「人気ツアー BEST」 rows. */
export function BestList({ title, list, categories, pc = false }: { title: string; list: HomeProduct[]; categories: Category[]; pc?: boolean }) {
    const go = useGo();
    if (list.length === 0) return null;
    const box = pc ? { w: 240, h: 170, r: 8, rank: 34 } : { w: 128, h: 128, r: 8, rank: 26 };
    return (
        <section aria-label={title} style={pc ? { display: 'flex', flexDirection: 'column', gap: 20, padding: '8px 0 16px' } : { paddingTop: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h2 style={{ margin: 0, padding: pc ? 0 : '0 20px', fontSize: pc ? 24 : 18, fontWeight: 700, color: SEED.color.gray900 }}>{title}</h2>
            <ol
                style={pc
                    ? { margin: 0, padding: 0, listStyle: 'none', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(500px, 1fr))', gap: '28px 40px' }
                    : { margin: 0, padding: '0 20px', listStyle: 'none', display: 'flex', flexDirection: 'column' }}
            >
                {list.map((p, k) => (
                    <li key={p.id} style={pc ? undefined : { borderBottom: `1px solid ${SEED.color.gray100}` }}>
                        <a {...linkTo(go, productPath(p.id))} style={{ display: 'flex', alignItems: 'flex-start', gap: pc ? 20 : 14, padding: pc ? 0 : '16px 0', textDecoration: 'none', color: SEED.color.gray900, minWidth: 0 }}>
                            <span style={{ position: 'relative', flex: 'none', width: box.w, height: box.h, borderRadius: box.r, overflow: 'hidden', background: SEED.color.gray100 }}>
                                <MPhoto src={firstImage(p)} alt={`${p.name}｜モンゴルツアー`} sizes={`${box.w}px`} />
                                <span style={{ position: 'absolute', left: 0, top: 0, width: box.rank, height: box.rank, borderRadius: `${box.r}px 0 ${box.r}px 0`, background: SEED.color.gray900, color: SEED.color.gray00, fontSize: pc ? 16 : 13, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{k + 1}</span>
                                <PlanBadge p={p} big={pc} style={pc ? { left: 10, bottom: 10, height: 30 } : { left: 6, bottom: 6, height: 22, padding: '0 6px', fontSize: 11 }} />
                            </span>
                            <span style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', flexDirection: 'column', gap: pc ? 10 : 6, paddingTop: pc ? 4 : 0 }}>
                                {!pc && <span style={{ fontSize: 12, color: SEED.color.gray600 }}>{[packageLabel(p), p.duration].filter(Boolean).join(' · ')}</span>}
                                <span style={{ fontSize: pc ? 16 : 15, fontWeight: 700, lineHeight: 1.45, ...CLAMP2 }}>{p.name}</span>
                                {pc ? (
                                    <span style={{ fontSize: 13, lineHeight: 1.5, color: SEED.color.gray600, ...CLAMP2 }}>{[metaLine(p, categories), hashtags(p, 2)].filter(Boolean).join('  ')}</span>
                                ) : (
                                    stayOf(p) && (
                                        <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: SEED.color.gray700 }}>
                                            <SIcon d={BED} size={14} width={1.8} />{stayOf(p)}
                                        </span>
                                    )
                                )}
                                <SeedPrice n={p.price} size={pc ? 20 : 17} tilde={pc ? 14 : 12} style={{ marginTop: 2 }} />
                            </span>
                        </a>
                    </li>
                ))}
            </ol>
        </section>
    );
}

/** Pill radio buttons for the plan filter. */
export function PlanRadios({ plan, onPlan, height, style }: { plan: Plan; onPlan: (p: Plan) => void; height: number; style?: CSSProperties }) {
    const big = height >= 40;
    return (
        <div role="radiogroup" aria-label="プラン" className="sh-hscroll" style={{ display: 'flex', gap: big ? 8 : 6, ...style }}>
            {PLAN_OPTS.map(([v, label]) => {
                const on = plan === v;
                return (
                    <button
                        key={v}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => onPlan(v)}
                        style={{
                            height, padding: big ? '0 18px' : height >= 36 ? '0 14px' : '0 12px', borderRadius: 9999, border: `1px solid ${on ? SEED.color.gray900 : SEED.color.gray200}`,
                            background: on ? SEED.color.gray900 : SEED.color.gray00, color: on ? SEED.color.gray00 : SEED.color.gray700, fontFamily: 'inherit', fontSize: big ? 14 : 13,
                            fontWeight: on ? 700 : 400, whiteSpace: 'nowrap', cursor: 'pointer', flex: 'none',
                        }}
                    >
                        {label}
                    </button>
                );
            })}
        </div>
    );
}

export function SortSelect({ sort, onSort, height, short }: { sort: Sort; onSort: (s: Sort) => void; height: number; short?: boolean }) {
    const big = height >= 40;
    return (
        <select
            aria-label="並び替え"
            value={sort}
            onChange={(e) => onSort(e.target.value as Sort)}
            style={{ flex: 'none', height, padding: big ? '0 36px 0 14px' : '0 26px 0 10px', border: `1px solid ${SEED.color.gray200}`, borderRadius: 9999, background: SEED.color.gray00, fontFamily: 'inherit', fontSize: big ? 14 : 13, color: SEED.color.gray900, cursor: 'pointer' }}
        >
            {SORT_OPTS.map(([v, label, shortLabel]) => <option key={v} value={v}>{short ? shortLabel : label}</option>)}
        </select>
    );
}

/** 「N件」 count pill next to the list heading. */
export function CountPill({ n, pc }: { n: number; pc?: boolean }) {
    return (
        <span style={{ height: pc ? 26 : 22, padding: pc ? '0 10px' : '0 8px', display: 'inline-flex', alignItems: 'center', borderRadius: 9999, background: SEED.color.gray100, color: SEED.color.gray600, fontSize: pc ? 13 : 12, fontWeight: 700 }}>{n}件</span>
    );
}

/** Nothing in this area yet: back to all tours, or ask for a custom plan. */
export function ToursEmpty({ title, onShowAll, pc = false }: { title: string; onShowAll: () => void; pc?: boolean }) {
    const go = useGo();
    const btn: CSSProperties = { height: pc ? 40 : 36, padding: pc ? '0 18px' : '0 14px', borderRadius: 8, fontFamily: 'inherit', fontSize: pc ? 14 : 13, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', textDecoration: 'none', whiteSpace: 'nowrap', boxSizing: 'border-box' };
    const actions = (
        <div style={{ display: 'flex', gap: 8, marginTop: pc ? 0 : 4 }}>
            <button type="button" onClick={onShowAll} style={{ ...btn, border: `1px solid ${SEED.color.gray300}`, background: SEED.color.gray00, color: SEED.color.gray900 }}>すべてのツアーを見る</button>
            <a {...linkTo(go, '/custom-estimate')} style={{ ...btn, border: 'none', background: SEED.color.primary, color: SEED.color.onPrimary }}>お見積もり依頼</a>
        </div>
    );
    const icon = (
        <span style={{ flex: 'none', width: pc ? 64 : 52, height: pc ? 64 : 52, borderRadius: 9999, background: SEED.color.gray00, color: SEED.color.gray700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <SIcon d={MAP} size={pc ? 28 : 24} />
        </span>
    );
    if (!pc) {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '28px 20px', borderRadius: SEED.radius.medium, background: SEED.color.gray50, textAlign: 'center' }}>
                {icon}
                <p style={{ margin: 0, fontSize: 16, fontWeight: 700, color: SEED.color.gray900 }}>{title}</p>
                <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: SEED.color.gray600 }}>ご希望の日程と人数をお知らせいただければ<br />オーダーメイドの旅程をお作りします。お見積もりは無料です。</p>
                {actions}
            </div>
        );
    }
    return (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 24, padding: 32, borderRadius: SEED.radius.medium, background: SEED.color.gray50 }}>
            {icon}
            <div style={{ flex: '1 1 300px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                <p style={{ margin: 0, fontSize: 18, fontWeight: 700, color: SEED.color.gray900 }}>{title}</p>
                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: SEED.color.gray600 }}>ご希望の日程と人数をお知らせいただければ、オーダーメイドの旅程をお作りします。お見積もりは無料です。</p>
            </div>
            {actions}
        </div>
    );
}

/** Small tour links under the PC empty state. */
export function SuggestList({ list }: { list: HomeProduct[] }) {
    const go = useGo();
    if (list.length === 0) return null;
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <p style={{ margin: 0, fontSize: 17, fontWeight: 700, color: SEED.color.gray900 }}>こんなツアーはいかがですか？</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 24 }}>
                {list.map((p) => (
                    <a key={p.id} {...linkTo(go, productPath(p.id))} style={{ display: 'flex', gap: 14, alignItems: 'center', padding: 12, border: `1px solid ${SEED.color.gray200}`, borderRadius: SEED.radius.medium, textDecoration: 'none', color: SEED.color.gray900, minWidth: 0 }}>
                        <span style={{ position: 'relative', flex: 'none', width: 72, height: 72, borderRadius: 8, overflow: 'hidden', background: SEED.color.gray100 }}>
                            <MPhoto src={firstImage(p)} alt="" sizes="72px" />
                        </span>
                        <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                            {packageLabel(p) && <span style={{ fontSize: 12, color: SEED.color.gray600 }}>{packageLabel(p)}</span>}
                            <span style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.4, ...CLAMP2 }}>{p.name}</span>
                            <SeedPrice n={p.price} size={15} tilde={12} />
                        </span>
                    </a>
                ))}
            </div>
        </div>
    );
}

/** 「ホーム / ツアー一覧」 */
export function Crumbs({ pc }: { pc?: boolean }) {
    const go = useGo();
    return (
        <nav aria-label="現在地" style={{ display: 'flex', alignItems: 'center', gap: pc ? 6 : 4, fontSize: pc ? 13 : 12, color: SEED.color.gray600 }}>
            <a {...linkTo(go, '/')} style={{ color: SEED.color.gray600, textDecoration: 'none' }}>ホーム</a>
            <span aria-hidden="true">/</span>
            <span style={{ color: SEED.color.gray900 }}>ツアー一覧</span>
        </nav>
    );
}

/** Header search word, with a button that clears it. */
export function QueryChip({ query, onClear }: { query: string; onClear: () => void }) {
    if (!query) return null;
    return (
        <button
            type="button"
            onClick={onClear}
            aria-label={`検索「${query}」を解除`}
            style={{ alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: 8, maxWidth: '100%', height: 32, padding: '0 12px', border: 'none', borderRadius: 9999, background: SEED.color.gray900, color: SEED.color.gray00, fontFamily: 'inherit', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
        >
            <span style={{ minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>検索：{query}</span>
            <span aria-hidden="true" style={{ color: SEED.color.mint400 }}>×</span>
        </button>
    );
}
