import type { CSSProperties } from 'react';
import { SIcon } from '../common-shell/ShellIcons';
import type { HomeProduct } from '../home-desktop/homeDesktopData';
import { firstImage } from '../home-seed/seedHome';
import { linkTo, useGo } from '../home-mobile/homeMobileData';
import { MPhoto } from '../mobile/mobileUi';
import { SORT_OPTS, type Plan, type Sort } from './toursSeed';
import { SEED } from '../../design-system';
import { factItems } from '../../lib/tourFacts';
import { kindLabel } from '../../lib/tourKind';
import { PhotoEdge, TourBadge } from '../tour-card/TourBadge';
import { FactLine } from '../tour-card/FactLine';
import { TourCardInfo } from '../tour-card/TourCardInfo';
import { TourPrice } from '../tour-card/TourPrice';
import { productPath } from '../../lib/tourPath';

/* Pieces of the Claude Design 「홈·공통」 tour list (Tours / ToursMobile); `pc` picks the PC sizes. */

const MAP = 'M9 4L3.5 6v14L9 18l6 2 5.5-2V4L15 6zM9 4v14M15 6v14';
const CLAMP2: CSSProperties = { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' };

/** Numbered 「人気ツアー BEST」 rows. */
export function BestList({ title, list, pc = false }: { title: string; list: HomeProduct[]; pc?: boolean }) {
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
                                <TourBadge p={p} small={!pc} bottom />
                                <PhotoEdge />
                            </span>
                            <TourCardInfo p={p} size={pc ? 'l' : 'm'} style={{ flex: '1 1 auto' }} />
                        </a>
                    </li>
                ))}
            </ol>
        </section>
    );
}

/** Pill radio buttons for the plan filter. */
export function PlanRadios({ opts, plan, onPlan, height, style }: { opts: [Plan, string][]; plan: Plan; onPlan: (p: Plan) => void; height: number; style?: CSSProperties }) {
    const big = height >= 40;
    return (
        <div role="radiogroup" aria-label="プラン" className="sh-hscroll" style={{ display: 'flex', gap: big ? 8 : 6, ...style }}>
            {opts.map(([v, label]) => {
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
                            {kindLabel(p) && <span style={{ fontSize: 12, color: SEED.color.gray600 }}>{kindLabel(p)}</span>}
                            <span style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.4, ...CLAMP2 }}>{p.name}</span>
                            <FactLine items={factItems(p.duration, p.facts)} fontSize={12} />
                            <TourPrice fare={p.fare} size={15} small={12} />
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
