import { DayOneBadge } from '../desktop-primitives/DayOneBadge';
import { DAY_ONE_NOTE, isDayOneTour } from '../../lib/dayOneTour';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { Category } from '../../types/category';
import type { ProductFAQ, TourNoticeSection, TourNotices, TourProduct } from '../../types/product';
import { SI } from '../common-shell/seed';
import { SIcon } from '../common-shell/ShellIcons';
import type { HomeProduct } from '../home-desktop/homeDesktopData';
import { linkTo, useGo } from '../home-mobile/homeMobileData';
import { SeedHeart, SeedStars } from '../home-seed/SeedParts';
import { HI, seedPrice, yenPrice } from '../home-seed/seedHome';
import { MPhoto } from '../mobile/mobileUi';
import { DetailBlocks } from '../product/detail/DetailParts';
import type { DetailSectionId, DetailTab, ReviewSummary } from '../product/detail/productDetailData';
import { NOTICE_LINES_SHOWN, STAY_TYPES } from './tourDetailContent';
import { TourCardInfo } from '../tour-card/TourCardInfo';
import { REVIEW_SORTS, TABLE_ROLE, planLabel, regionName, useStayPhotos, type PriceRow, type ReviewSort, type RowTour, type SeedFact } from './tourDetailSeed';
import { SEED } from '../../design-system';
import { productPath } from '../../lib/tourPath';

/* Pieces of the Claude Design 「홈·공통」 tour detail (TourDetail / TourDetailMobile); `pc` picks the PC sizes. */

const STAR = 'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z';
const ALERT = 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.5v5.5M12 16.5h.01';
const THUMB = 'M7 10.5V20H4.5a1 1 0 0 1-1-1v-7.5a1 1 0 0 1 1-1zM7 10.5l3.6-6.6a1.8 1.8 0 0 1 3.3 1.3L13 9.5h5.6a2 2 0 0 1 2 2.4l-1.3 6.4a2 2 0 0 1-2 1.7H7';
const BED = 'M3 18V6M3 14h18v4M21 14v-3a3 3 0 0 0-3-3h-7v6M5.4 11a1.6 1.6 0 1 0 3.2 0 1.6 1.6 0 1 0-3.2 0';
const CLAMP = (n: number): CSSProperties => ({ display: '-webkit-box', WebkitLineClamp: n, WebkitBoxOrient: 'vertical', overflow: 'hidden' });

// ───────────────────────── title area ─────────────────────────

/** Plan · area · length chips above the title. */
export function TitleBadges({ product, categories, pc = false }: { product: TourProduct; categories: Category[]; pc?: boolean }) {
    const plan = planLabel(product);
    const chips = [plan, regionName(product, categories), product.duration].filter(Boolean);
    if (chips.length === 0 && !isDayOneTour(product.tags)) return null;
    const list = (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <DayOneBadge tags={product.tags} style={pc ? { height: 26, padding: '0 10px', fontSize: 13 } : undefined} />
            {chips.map((t, i) => {
                const lead = !pc && i === 0 && !!plan;
                return (
                    <span
                        key={t}
                        style={{
                            height: pc ? 26 : 24, padding: pc ? '0 10px' : '0 8px', boxSizing: 'border-box', borderRadius: 6, display: 'inline-flex', alignItems: 'center',
                            background: lead ? SEED.color.gray00 : SEED.color.gray100, border: lead ? `1px solid ${SEED.color.gray200}` : 'none', color: lead ? SEED.color.gray900 : SEED.color.gray700,
                            fontSize: pc ? 13 : 12, fontWeight: pc || lead ? 700 : 400, whiteSpace: 'nowrap',
                        }}
                    >
                        {t}
                    </span>
                );
            })}
        </div>
    );
    if (!isDayOneTour(product.tags)) return list;
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {list}
            <p style={{ margin: 0, fontSize: pc ? 15 : 13, lineHeight: 1.5, color: SEED.color.gray700 }}>{DAY_ONE_NOTE}</p>
        </div>
    );
}

/** 「3泊4日 · 日本語ガイド同行 · …」: an icon row on PC, a two-column list on phones. */
export function FactList({ facts, pc = false }: { facts: SeedFact[]; pc?: boolean }) {
    if (facts.length === 0) return null;
    if (pc) {
        return (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px 40px', padding: '4px 0 8px' }}>
                {facts.map((f) => (
                    <span key={f.text} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 15, color: SEED.color.gray900 }}>
                        <span style={{ display: 'flex', color: SEED.color.gray700 }}><SIcon d={f.d} size={20} width={1.6} /></span>
                        {f.text}
                    </span>
                ))}
            </div>
        );
    }
    return (
        <ul style={{ margin: '16px 20px 0', padding: '16px 0 0', borderTop: `1px solid ${SEED.color.gray100}`, listStyle: 'none', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 8px' }}>
            {facts.map((f) => (
                <li key={f.text} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, lineHeight: 1.4, color: SEED.color.gray700, minWidth: 0 }}>
                    <span style={{ width: 32, height: 32, borderRadius: 9999, background: SEED.color.gray50, color: SEED.color.gray700, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
                        <SIcon d={f.d} size={16} width={1.7} />
                    </span>
                    {f.text}
                </li>
            ))}
        </ul>
    );
}

// ───────────────────────── table of contents ─────────────────────────

export function TocBar({ tabs, active, onPick, top, pc = false }: { tabs: DetailTab[]; active: DetailSectionId; onPick: (id: DetailSectionId) => void; top: number; pc?: boolean }) {
    const ref = useRef<HTMLElement>(null);

    // Keep the active tab in view when the row scrolls sideways.
    useEffect(() => {
        const nav = ref.current;
        const tab = nav?.querySelector<HTMLElement>(`[data-tab="${active}"]`);
        if (!nav || !tab || nav.scrollWidth <= nav.clientWidth) return;
        nav.scrollTo({ left: tab.offsetLeft - (nav.clientWidth - tab.clientWidth) / 2, behavior: 'smooth' });
    }, [active]);

    return (
        <nav
            ref={ref}
            aria-label="ツアー情報の目次"
            className="sh-hscroll"
            style={
                pc
                    ? { position: 'sticky', top, zIndex: 20, background: SEED.color.gray00, display: 'flex', gap: 28, borderBottom: `1px solid ${SEED.color.gray200}`, overflowX: 'auto' }
                    : { position: 'sticky', top, zIndex: 15, marginTop: 24, background: SEED.color.gray00, borderTop: `8px solid ${SEED.color.gray50}`, borderBottom: `1px solid ${SEED.color.gray200}`, display: 'flex', overflowX: 'auto', padding: '0 12px' }
            }
        >
            {tabs.map((t) => {
                const on = t.id === active;
                return (
                    <a
                        key={t.id}
                        href={`#${t.id}`}
                        data-tab={t.id}
                        aria-current={on ? 'location' : undefined}
                        onClick={(e) => { e.preventDefault(); onPick(t.id); }}
                        style={{
                            flex: 'none', display: 'inline-flex', alignItems: 'center', boxSizing: 'border-box', textDecoration: 'none', whiteSpace: 'nowrap',
                            height: pc ? 52 : 46, padding: pc ? 0 : '0 10px', fontSize: pc ? 15 : 14, fontWeight: pc || on ? 700 : 400,
                            color: on ? SEED.color.gray900 : SEED.color.gray600, borderBottom: `2px solid ${on ? (pc ? SEED.color.mint500 : SEED.color.gray900) : 'transparent'}`,
                        }}
                    >
                        {t.label}
                    </a>
                );
            })}
        </nav>
    );
}

// ───────────────────────── sections ─────────────────────────

export function SectionTitle({ id, title, sub, pc = false, style }: { id?: DetailSectionId; title: string; sub?: string; pc?: boolean; style?: CSSProperties }) {
    return (
        <>
            <h2 id={id} style={{ margin: `0 0 ${sub ? (pc ? 6 : 4) : pc ? 16 : 14}px`, fontSize: pc ? 22 : 18, fontWeight: 700, color: SEED.color.gray900, ...style }}>{title}</h2>
            {sub && <p style={{ margin: `0 0 ${pc ? 20 : 16}px`, fontSize: pc ? 14 : 13, lineHeight: 1.6, color: SEED.color.gray600 }}>{sub}</p>}
        </>
    );
}

/** ツアー紹介: the admin-written description (HTML). */
export function IntroText({ product, pc = false }: { product: TourProduct; pc?: boolean }) {
    const text: CSSProperties = { margin: 0, fontSize: pc ? 16 : 15, lineHeight: pc ? 1.8 : 1.75, color: SEED.color.gray700, overflowWrap: 'anywhere' };
    if (product.description) return <div style={{ ...text, whiteSpace: 'pre-wrap' }} dangerouslySetInnerHTML={{ __html: product.description }} />;
    return (
        <p style={text}>
            モンゴルの大自然を楽しむ{product.duration ? `${product.duration}の` : ''}ツアーです。日本語ガイドが同行し、現地旅行社ならではの細やかなご案内で安心してお楽しみいただけます。
        </p>
    );
}

/** 詳細情報: the admin's detail content, cut at a fixed height until 「もっと見る」. */
export function DetailCollapse({ product, pc = false, open, onToggle }: { product: TourProduct; pc?: boolean; open: boolean; onToggle: () => void }) {
    const max = pc ? 360 : 320;
    const innerRef = useRef<HTMLDivElement>(null);
    const [tall, setTall] = useState(false);

    useEffect(() => {
        const el = innerRef.current;
        if (!el) return;
        const read = () => setTall(el.scrollHeight > max + 40);
        read();
        const ro = new ResizeObserver(read);
        ro.observe(el);
        return () => ro.disconnect();
    }, [max]);

    const closed = tall && !open;
    return (
        <>
            <div style={{ position: 'relative', maxHeight: closed ? max : 'none', overflow: closed ? 'hidden' : 'visible', borderRadius: pc ? 8 : 0 }}>
                {/* The phone layout's detail artwork runs edge to edge (DetailBlocks bleeds 16px each side). */}
                <div ref={innerRef} style={pc ? undefined : { padding: '0 16px' }}>
                    <DetailBlocks product={product} compact={!pc} />
                </div>
                {closed && <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: pc ? 160 : 120, background: 'linear-gradient(to bottom, rgba(255,255,255,0), #ffffff 90%)' }} />}
            </div>
            {tall && (
                <div style={pc ? { marginTop: 12 } : { padding: '8px 20px 0' }}>
                    <button
                        type="button"
                        onClick={onToggle}
                        aria-expanded={open}
                        style={{ width: '100%', height: pc ? 52 : 48, border: `1px solid ${SEED.color.gray200}`, borderRadius: 8, background: SEED.color.gray00, fontFamily: 'inherit', fontSize: pc ? 15 : 14, fontWeight: 700, color: SEED.color.gray900, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: 'pointer' }}
                    >
                        {open ? 'ツアー紹介を閉じる' : 'ツアー紹介をもっと見る'}
                        <SIcon d={open ? SI.chevronUp : SI.chevronDown} size={18} width={1.8} />
                    </button>
                </div>
            )}
        </>
    );
}

function Bullets({ items, pc }: { items: string[]; pc: boolean }) {
    return (
        <ul style={{ margin: 0, padding: 0, listStyle: 'none', fontSize: pc ? 15 : 14, lineHeight: pc ? 1.8 : 1.75, color: SEED.color.gray700 }}>
            {items.map((x, i) => (
                <li key={i} style={{ display: 'flex', gap: 8 }}>
                    <span aria-hidden="true" style={{ flex: 'none', color: SEED.color.gray500 }}>·</span>
                    <span>{x}</span>
                </li>
            ))}
        </ul>
    );
}

/** 含まれるもの / 含まれないもの accordion from the tour's own lists. */
export function IncludedAccordion({ product, pc = false }: { product: TourProduct; pc?: boolean }) {
    const groups = [
        { key: 'inc', title: '含まれるもの', sub: '以下はツアー料金に含まれます', list: (product.included ?? []).filter(Boolean), note: '' },
        { key: 'exc', title: '含まれないもの', sub: '以下はツアー料金に含まれません', list: (product.excluded ?? []).filter(Boolean), note: '国際線航空券・ビザのお手配もサポート可能です。お気軽にご相談ください。' },
    ].filter((g) => g.list.length > 0);
    const [open, setOpen] = useState<Record<string, boolean>>({ inc: true });

    return (
        <div id="td-incl">
            {groups.map((g) => {
                const on = !!open[g.key];
                return (
                    <div key={g.key} style={{ borderBottom: `1px solid ${SEED.color.gray200}` }}>
                        <button
                            type="button"
                            onClick={() => setOpen({ ...open, [g.key]: !on })}
                            aria-expanded={on}
                            style={{ width: '100%', padding: '20px 0', border: 'none', background: 'transparent', fontFamily: 'inherit', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, textAlign: 'left', cursor: 'pointer' }}
                        >
                            <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                <span style={{ fontSize: pc ? 17 : 16, fontWeight: 700, color: SEED.color.gray900 }}>{g.title}</span>
                                <span style={{ fontSize: 13, color: SEED.color.gray500 }}>{g.sub}</span>
                            </span>
                            <span style={{ color: SEED.color.gray500, display: 'flex' }}><SIcon d={on ? SI.chevronUp : SI.chevronDown} size={20} width={1.8} /></span>
                        </button>
                        {on && (
                            <div style={{ padding: '4px 0 24px' }}>
                                <Bullets items={g.list} pc={pc} />
                                {g.note && <p style={{ margin: '8px 0 0', fontSize: 13, lineHeight: 1.7, color: SEED.color.gray600 }}>※{g.note}</p>}
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
}

// ───────────────────────── price ─────────────────────────

const dash = (n: number) => (n > 0 ? seedPrice(n) : '—');

/** Per-headcount price table; a row picks that headcount for the booking card. 予約金 · 残金 are for the whole group. */
export function PriceTable({ rows, people, onPick, pc = false }: { rows: PriceRow[]; people: number; onPick: (n: number) => void; pc?: boolean }) {
    if (pc) {
        const cols = '1fr 1fr 1fr 1.2fr';
        const head: CSSProperties = { padding: '14px 20px', fontSize: 13, fontWeight: 700, color: SEED.color.gray600, textAlign: 'right' };
        const cell: CSSProperties = { padding: '18px 20px', fontSize: 15, color: SEED.color.gray700, fontVariantNumeric: 'tabular-nums' };
        return (
            <div role={TABLE_ROLE} aria-label="人数別のツアー料金" style={{ border: `1px solid ${SEED.color.gray200}`, borderRadius: 8, overflow: 'hidden' }}>
                <div role="row" style={{ display: 'grid', gridTemplateColumns: cols, background: SEED.color.gray50, borderBottom: `1px solid ${SEED.color.gray200}` }}>
                    <span role="columnheader" style={{ ...head, textAlign: 'left' }}>参加人数</span>
                    <span role="columnheader" style={head}>予約金（1組）</span>
                    <span role="columnheader" style={head}>残金（全員分）</span>
                    <span role="columnheader" style={head}>お一人様あたりの合計</span>
                </div>
                {rows.map((r, i) => {
                    const on = r.people === people;
                    return (
                        <button
                            key={r.people}
                            type="button"
                            role="row"
                            aria-pressed={on}
                            onClick={() => onPick(r.people)}
                            style={{ width: '100%', padding: 0, border: 'none', borderBottom: i === rows.length - 1 ? 'none' : `1px solid ${SEED.color.gray100}`, background: on ? SEED.color.gray50 : SEED.color.gray00, fontFamily: 'inherit', cursor: 'pointer', display: 'grid', gridTemplateColumns: cols, alignItems: 'center', textAlign: 'right' }}
                        >
                            <span role="cell" style={{ ...cell, textAlign: 'left', fontWeight: 700, color: SEED.color.gray900 }}>{r.people}名の場合</span>
                            <span role="cell" style={cell}>{dash(r.dep)}</span>
                            <span role="cell" style={cell}>{dash(r.bal)}</span>
                            <span role="cell" style={{ ...cell, fontSize: 17, fontWeight: 700, color: SEED.color.gray900 }}>{seedPrice(r.per)}</span>
                        </button>
                    );
                })}
            </div>
        );
    }
    return (
        <div style={{ border: `1px solid ${SEED.color.gray200}`, borderRadius: 8, overflow: 'hidden' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '72px 1fr', gap: 12, padding: '10px 16px', background: SEED.color.gray50, borderBottom: `1px solid ${SEED.color.gray200}`, fontSize: 12, fontWeight: 700, color: SEED.color.gray600 }}>
                <span>参加人数</span>
                <span style={{ textAlign: 'right' }}>お一人様あたりの合計</span>
            </div>
            {rows.map((r, i) => {
                const on = r.people === people;
                return (
                    <button
                        key={r.people}
                        type="button"
                        aria-pressed={on}
                        onClick={() => onPick(r.people)}
                        style={{ width: '100%', padding: '14px 16px', border: 'none', borderBottom: i === rows.length - 1 ? 'none' : `1px solid ${SEED.color.gray100}`, background: on ? SEED.color.gray50 : SEED.color.gray00, fontFamily: 'inherit', textAlign: 'left', cursor: 'pointer', display: 'grid', gridTemplateColumns: '72px 1fr', alignItems: 'center', gap: 12 }}
                    >
                        <span style={{ fontSize: 15, fontWeight: 700, color: SEED.color.gray900 }}>{r.people}名の場合</span>
                        <span style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', gap: 2 }}>
                            <strong style={{ fontSize: 17, color: SEED.color.gray900, fontVariantNumeric: 'tabular-nums' }}>{seedPrice(r.per)}</strong>
                            {r.dep > 0 && <span style={{ fontSize: 12, color: SEED.color.gray500, fontVariantNumeric: 'tabular-nums' }}>{r.people}名合計 {seedPrice(r.dep + r.bal)}（1組の予約金 {seedPrice(r.dep)} + 残金 {seedPrice(r.bal)}）</span>}
                        </span>
                    </button>
                );
            })}
        </div>
    );
}

/** 予約金 = PayPal, 残金 = cash on site (the only two ways money is taken). */
export function PayLegend({ pc = false }: { pc?: boolean }) {
    const pill: CSSProperties = { flex: 'none', height: pc ? 26 : 24, padding: pc ? '0 12px' : '0 10px', boxSizing: 'border-box', borderRadius: 9999, fontSize: 12, fontWeight: 700, display: 'inline-flex', alignItems: 'center' };
    const dd: CSSProperties = { margin: 0, fontSize: pc ? 14 : 13, lineHeight: '24px', color: SEED.color.gray700 };
    return (
        <dl style={{ margin: `${pc ? 18 : 16}px 0 0`, display: 'flex', flexDirection: pc ? 'row' : 'column', flexWrap: 'wrap', gap: pc ? '10px 28px' : 10 }}>
            <div style={{ display: 'flex', gap: pc ? 12 : 10, alignItems: 'flex-start' }}>
                <dt style={{ ...pill, background: SEED.color.gray900, color: SEED.color.gray00 }}>予約金</dt>
                <dd style={dd}>PayPal · ご予約申込後にお送りするリンクからお支払い</dd>
            </div>
            <div style={{ display: 'flex', gap: pc ? 12 : 10, alignItems: 'flex-start' }}>
                <dt style={{ ...pill, border: `1px solid ${SEED.color.gray300}`, color: SEED.color.gray900 }}>残金</dt>
                <dd style={dd}>現地で日本円の現金払い</dd>
            </div>
        </dl>
    );
}

// ───────────────────────── reviews ─────────────────────────

/** Rating summary, then (on demand) the reviews themselves with a sort. */
export function ReviewSection({ summary, pc = false }: { summary: ReviewSummary; pc?: boolean }) {
    const go = useGo();
    const [open, setOpen] = useState(false);
    const [sort, setSort] = useState<ReviewSort>('new');
    const [shown, setShown] = useState(5);
    const { list, count, avg, dist } = summary;

    const sorted = useMemo(() => {
        if (sort === 'photo') return list.filter((r) => r.images.length > 0);
        if (sort === 'rate') return [...list].sort((a, b) => b.rating - a.rating || b.createdAt - a.createdAt);
        return [...list].sort((a, b) => b.createdAt - a.createdAt);
    }, [list, sort]);

    if (count === 0) {
        return (
            <p style={{ margin: 0, padding: pc ? '32px 24px' : '24px 16px', borderRadius: 8, background: SEED.color.gray50, textAlign: 'center', fontSize: pc ? 15 : 14, lineHeight: 1.7, color: SEED.color.gray600 }}>
                このツアーの口コミはまだありません。ご参加後のご感想をお待ちしております。
            </p>
        );
    }

    const most = Math.max(1, ...dist.map((d) => d.count));
    const bars = (
        <ul style={{ margin: 0, padding: pc ? '20px 28px' : '12px 0 0', listStyle: 'none', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: pc ? 10 : 8 }}>
            {dist.map((d) => (
                <li key={d.star} style={{ display: 'grid', gridTemplateColumns: '28px 1fr 40px', alignItems: 'center', gap: 12 }}>
                    <span style={{ fontSize: pc ? 14 : 13, color: SEED.color.gray700 }}>★{d.star}</span>
                    <span aria-hidden="true" style={{ height: 6, borderRadius: 9999, background: SEED.color.gray100, overflow: 'hidden' }}>
                        <span style={{ display: 'block', height: '100%', width: `${(d.count / most) * 100}%`, borderRadius: 9999, background: SEED.color.mint400 }} />
                    </span>
                    <span style={{ fontSize: pc ? 13 : 12, color: SEED.color.gray500, textAlign: 'right' }}>{d.count}件</span>
                </li>
            ))}
        </ul>
    );
    const score = (
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <svg width={pc ? 28 : 22} height={pc ? 28 : 22} viewBox="0 0 24 24" fill={SEED.color.mint500} aria-hidden="true"><path d={STAR} /></svg>
            <strong style={{ fontSize: pc ? 34 : 24, color: SEED.color.gray900, fontVariantNumeric: 'tabular-nums' }}>{avg.toFixed(1)}</strong>
            <span style={{ fontSize: pc ? 18 : 16, color: SEED.color.gray400 }}>/ 5</span>
        </span>
    );

    return (
        <>
            {pc ? (
                <div style={{ display: 'grid', gridTemplateColumns: '240px 1fr', border: `1px solid ${SEED.color.gray200}`, borderRadius: 8, overflow: 'hidden' }}>
                    <div style={{ padding: '28px 20px', background: SEED.color.gray50, borderRight: `1px solid ${SEED.color.gray200}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, textAlign: 'center' }}>
                        {score}
                        <span style={{ fontSize: 13, color: SEED.color.gray600 }}>{count}件の口コミ</span>
                    </div>
                    {bars}
                </div>
            ) : (
                <>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                        {score}
                        <span style={{ marginLeft: 6, fontSize: 13, color: SEED.color.gray600 }}>{count}件の口コミ</span>
                    </div>
                    {bars}
                </>
            )}

            {open && (
                <div style={{ marginTop: pc ? 8 : 16, borderTop: pc ? 'none' : `1px solid ${SEED.color.gray200}` }}>
                    <div role="tablist" aria-label="口コミの並び替え" className="sh-hscroll" style={{ display: 'flex', gap: 6, overflowX: 'auto', padding: pc ? '16px 0 4px' : '14px 0 2px' }}>
                        {REVIEW_SORTS.map(([k, label]) => {
                            const on = sort === k;
                            return (
                                <button
                                    key={k}
                                    type="button"
                                    role="tab"
                                    aria-selected={on}
                                    onClick={() => { setSort(k); setShown(5); }}
                                    style={{ flex: 'none', height: pc ? 34 : 32, padding: pc ? '0 14px' : '0 12px', borderRadius: 9999, border: `1px solid ${on ? SEED.color.gray900 : SEED.color.gray200}`, background: on ? SEED.color.gray900 : SEED.color.gray00, color: on ? SEED.color.gray00 : SEED.color.gray700, fontFamily: 'inherit', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
                                >
                                    {label}
                                </button>
                            );
                        })}
                    </div>
                    {sorted.length === 0 && <p style={{ margin: 0, padding: '28px 0', textAlign: 'center', fontSize: 14, color: SEED.color.gray600 }}>写真付きの口コミはまだありません。</p>}
                    {sorted.slice(0, shown).map((r, i) => {
                        const href = r.id ? `/reviews/${r.id}` : '';
                        const long = r.content.length > (pc ? 140 : 80);
                        return (
                            <article key={r.id || i} style={{ padding: pc ? '28px 0' : '20px 0', borderBottom: i === Math.min(shown, sorted.length) - 1 ? 'none' : `1px solid ${SEED.color.gray200}`, display: 'flex', flexDirection: 'column', gap: pc ? 14 : 10 }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                                    <SeedStars rating={r.rating} size={pc ? 16 : 14} />
                                    <span style={{ fontSize: pc ? 13 : 12, color: SEED.color.gray500 }}>{r.author}様 · {r.date}</span>
                                </div>
                                {r.title && <p style={{ margin: 0, fontSize: pc ? 16 : 15, fontWeight: 700, color: SEED.color.gray900 }}>{r.title}</p>}
                                <p style={{ margin: 0, fontSize: pc ? 15 : 14, lineHeight: 1.7, color: SEED.color.gray900, whiteSpace: 'pre-wrap', ...CLAMP(3) }}>{r.content}</p>
                                {long && href && (
                                    <a {...linkTo(go, href)} style={{ alignSelf: 'flex-end', marginTop: -4, fontSize: pc ? 13 : 12, color: SEED.color.gray700, textDecoration: 'underline', textUnderlineOffset: 3 }}>もっと見る</a>
                                )}
                                {r.images.length > 0 && (
                                    <div className="sh-hscroll" style={{ display: 'flex', gap: pc ? 8 : 6, overflowX: 'auto' }}>
                                        {r.images.slice(0, 6).map((img, k) => (
                                            <span key={k} style={{ position: 'relative', flex: 'none', width: pc ? 148 : 104, height: pc ? 148 : 104, borderRadius: 8, overflow: 'hidden', background: SEED.color.gray100 }}>
                                                <MPhoto src={img} alt={`${r.author}様の口コミ写真 ${k + 1}`} sizes={pc ? '148px' : '104px'} />
                                            </span>
                                        ))}
                                    </div>
                                )}
                                {r.helpful > 0 && (
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: pc ? 13 : 12, color: SEED.color.gray600 }}>
                                        <SIcon d={THUMB} size={pc ? 16 : 14} width={1.6} />参考になった {r.helpful}
                                    </span>
                                )}
                            </article>
                        );
                    })}
                    {sorted.length > shown && (
                        <button type="button" onClick={() => setShown(shown + 5)} style={{ width: '100%', height: pc ? 48 : 44, border: 'none', borderTop: `1px solid ${SEED.color.gray100}`, background: 'transparent', fontFamily: 'inherit', fontSize: 14, fontWeight: 700, color: SEED.color.gray700, cursor: 'pointer' }}>
                            口コミをもっと見る
                        </button>
                    )}
                </div>
            )}

            <button
                type="button"
                onClick={() => setOpen(!open)}
                aria-expanded={open}
                style={{ marginTop: 16, width: '100%', height: 52, borderRadius: pc ? 12 : 9999, border: `1px solid ${SEED.color.gray300}`, background: SEED.color.gray00, fontFamily: 'inherit', fontSize: 15, fontWeight: 700, color: SEED.color.gray900, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: 'pointer' }}
            >
                {open ? '口コミを閉じる' : `口コミ${count}件を見る`}
                <SIcon d={open ? SI.chevronUp : SI.chevronDown} size={18} width={1.8} />
            </button>
        </>
    );
}

// ───────────────────────── notices ─────────────────────────

function MoreToggle({ open, onClick, label }: { open: boolean; onClick: () => void; label: string }) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-expanded={open}
            style={{ marginTop: 12, height: 36, padding: '0 14px', borderRadius: 9999, border: `1px solid ${SEED.color.gray300}`, background: SEED.color.gray00, fontFamily: 'inherit', fontSize: 13, fontWeight: 700, color: SEED.color.gray800, display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}
        >
            {open ? '閉じる' : label}
            <SIcon d={open ? SI.chevronUp : SI.chevronDown} size={16} width={1.8} />
        </button>
    );
}

function StayPhoto({ src, alt, w, h }: { src?: string; alt: string; w: number; h: number }) {
    return (
        <span style={{ position: 'relative', flex: 'none', width: w, height: h, borderRadius: 8, overflow: 'hidden', background: SEED.color.gray100, display: 'flex', alignItems: 'center', justifyContent: 'center', color: SEED.color.gray400 }}>
            {src ? <MPhoto src={src} alt={alt} sizes={`${w}px`} /> : <SIcon d={BED} size={24} width={1.5} />}
        </span>
    );
}

/** 宿泊タイプ別の設備: facilities of each stay type, with a reference photo from the hotel master. */
function StayTable({ pc }: { pc: boolean }) {
    const photos = useStayPhotos(true);
    const facts = (list: [string, string][]) => (
        <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: pc ? '56px 1fr' : 'auto 1fr', gap: pc ? '4px 8px' : '2px 8px', fontSize: pc ? 14 : 12, lineHeight: 1.5 }}>
            {list.map(([k, v]) => (
                <div key={k} style={{ display: 'contents' }}>
                    <dt style={{ color: SEED.color.gray500 }}>{k}</dt>
                    <dd style={{ margin: 0, color: SEED.color.gray800 }}>{v}</dd>
                </div>
            ))}
        </dl>
    );

    if (!pc) {
        return (
            <div style={{ marginTop: 14, padding: '0 14px', border: `1px solid ${SEED.color.gray200}`, borderRadius: 8 }}>
                {STAY_TYPES.map((t, i) => (
                    <div key={t.key} style={{ display: 'flex', gap: 12, padding: '14px 0', borderTop: i ? `1px solid ${SEED.color.gray200}` : 'none' }}>
                        <StayPhoto src={photos[t.key]} alt={`${t.name}の参考写真`} w={112} h={80} />
                        <div style={{ minWidth: 0 }}>
                            <p style={{ margin: '0 0 6px', fontSize: 14, fontWeight: 700, color: SEED.color.gray900 }}>
                                {t.name} <span style={{ fontWeight: 400, color: SEED.color.gray500 }}>（{t.plan}）</span>
                            </p>
                            {facts(t.facts)}
                        </div>
                    </div>
                ))}
            </div>
        );
    }

    const cols = '140px 200px 1fr';
    const head: CSSProperties = { padding: '12px 16px', fontSize: 13, fontWeight: 700, color: SEED.color.gray600 };
    return (
        <div role={TABLE_ROLE} aria-label="宿泊タイプ別の設備" style={{ marginTop: 16, border: `1px solid ${SEED.color.gray200}`, borderRadius: 8, overflow: 'hidden' }}>
            <div role="row" style={{ display: 'grid', gridTemplateColumns: cols, background: SEED.color.gray50, borderBottom: `1px solid ${SEED.color.gray200}` }}>
                <span role="columnheader" style={{ ...head, textAlign: 'center' }}>宿泊タイプ</span>
                <span role="columnheader" style={head}>参考写真</span>
                <span role="columnheader" style={head}>設備</span>
            </div>
            {STAY_TYPES.map((t, i) => (
                <div key={t.key} role="row" style={{ display: 'grid', gridTemplateColumns: cols, alignItems: 'center', borderTop: i ? `1px solid ${SEED.color.gray100}` : 'none' }}>
                    <span role="cell" style={{ padding: 16, fontSize: 15, fontWeight: 700, color: SEED.color.gray900, textAlign: 'center' }}>
                        {t.name}
                        <br />
                        <span style={{ fontSize: 13, fontWeight: 400, color: SEED.color.gray500 }}>（{t.plan}）</span>
                    </span>
                    <span role="cell" style={{ padding: '12px 16px' }}>
                        <StayPhoto src={photos[t.key]} alt={`${t.name}の参考写真`} w={168} h={96} />
                    </span>
                    <span role="cell" style={{ padding: '12px 16px' }}>{facts(t.facts)}</span>
                </div>
            ))}
        </div>
    );
}

/** `**bold**` in the admin's text → <strong>. */
function Rich({ text }: { text: string }) {
    const parts = text.split(/\*\*(.+?)\*\*/g);
    return <>{parts.map((t, i) => (i % 2 ? <strong key={i} style={{ color: SEED.color.gray900 }}>{t}</strong> : t))}</>;
}

/** One block of 注意事項: a single line is a paragraph, several lines a bullet list (long lists fold). */
function NoticeBlock({ section, first, pc }: { section: TourNoticeSection; first: boolean; pc: boolean }) {
    const [more, setMore] = useState(false);
    const [stay, setStay] = useState(false);
    const lines = section.body.split('\n').map((l) => l.trim()).filter(Boolean);
    const fold = lines.length > NOTICE_LINES_SHOWN + 1;
    const shown = fold && !more ? lines.slice(0, NOTICE_LINES_SHOWN) : lines;
    const text: CSSProperties = { fontSize: pc ? 15 : 14, lineHeight: 1.7, color: SEED.color.gray700 };

    return (
        <>
            {section.title && <h3 style={{ margin: `${first ? 0 : pc ? 36 : 28}px 0 12px`, fontSize: pc ? 18 : 16, fontWeight: 700, color: SEED.color.gray900 }}>{section.title}</h3>}
            {lines.length === 1 ? (
                <p style={{ margin: 0, ...text }}><Rich text={lines[0]} /></p>
            ) : (
                lines.length > 1 && (
                    <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {shown.map((x, i) => (
                            <li key={i} style={{ position: 'relative', paddingLeft: 12, ...text }}>
                                <span aria-hidden="true" style={{ position: 'absolute', left: 0, top: '0.8em', width: 4, height: 4, borderRadius: 9999, background: SEED.color.gray500 }} />
                                <Rich text={x} />
                            </li>
                        ))}
                    </ul>
                )
            )}
            {fold && <MoreToggle open={more} onClick={() => setMore(!more)} label={`${section.title || '注意事項'}をすべて見る（${lines.length}）`} />}
            {section.highlight && (
                <p style={{ margin: '12px 0 0', padding: '14px 16px', borderRadius: 8, background: SEED.color.gray900, color: SEED.color.gray00, fontSize: pc ? 15 : 14, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <SIcon d={ALERT} size={18} width={1.8} />
                    {section.highlight}
                </p>
            )}
            {section.stayTable && (
                <>
                    {stay && <StayTable pc={pc} />}
                    <MoreToggle open={stay} onClick={() => setStay(!stay)} label={`宿泊タイプ別の設備を見る（${STAY_TYPES.length}）`} />
                </>
            )}
        </>
    );
}

/** 注意事項: the tour's own blocks (edited in the admin product form) or the defaults. */
export function NoticeSection({ notices, pc = false }: { notices: TourNotices; pc?: boolean }) {
    return (
        <>
            <SectionTitle id="td-notice" title="注意事項" sub="ご予約前に必ずご確認ください。" pc={pc} />
            {notices.sections.map((sec, i) => (
                <NoticeBlock key={i} section={sec} first={i === 0} pc={pc} />
            ))}
            {notices.closing && (
                <p style={{ margin: `${pc ? 32 : 24}px 0 0`, padding: 16, borderRadius: 8, background: SEED.color.gray50, textAlign: 'center', fontSize: pc ? 15 : 14, fontWeight: 700, lineHeight: 1.6, color: SEED.color.gray800 }}>{notices.closing}</p>
            )}
        </>
    );
}

// ───────────────────────── FAQ ─────────────────────────

export function FaqSection({ items, pc = false }: { items: ProductFAQ[]; pc?: boolean }) {
    const [open, setOpen] = useState<number | null>(0);
    return (
        <>
            <SectionTitle id="td-faq" title="よくある質問" pc={pc} style={{ marginBottom: pc ? 8 : 4 }} />
            <div>
                {items.map((f, i) => {
                    const on = open === i;
                    return (
                        <div key={i} style={{ borderBottom: `1px solid ${SEED.color.gray200}` }}>
                            <button
                                type="button"
                                onClick={() => setOpen(on ? null : i)}
                                aria-expanded={on}
                                style={{ width: '100%', minHeight: pc ? 64 : 56, padding: pc ? '18px 0' : '16px 0', border: 'none', background: 'transparent', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 14, textAlign: 'left', cursor: 'pointer' }}
                            >
                                <span style={{ flex: 'none', fontSize: 15, fontWeight: 700, color: SEED.color.mint500 }}>Q</span>
                                <span style={{ flex: '1 1 auto', fontSize: pc ? 16 : 15, fontWeight: 700, lineHeight: 1.45, color: SEED.color.gray900 }}>{f.q}</span>
                                <span style={{ flex: 'none', color: SEED.color.gray500, display: 'flex' }}><SIcon d={on ? SI.chevronUp : SI.chevronDown} size={20} width={1.8} /></span>
                            </button>
                            {on && (
                                <div style={{ margin: '0 0 20px', padding: pc ? '20px 24px' : '16px 18px', borderRadius: 8, background: SEED.color.gray50, fontSize: pc ? 15 : 14, lineHeight: 1.75, color: SEED.color.gray700, whiteSpace: 'pre-wrap' }}>{f.a}</div>
                            )}
                        </div>
                    );
                })}
            </div>
        </>
    );
}

// ───────────────────────── related rows ─────────────────────────

/** A horizontal row of small tour cards (similar tours, recently viewed). */
export function TourRow({ title, items, pc = false, isFav, onFav }: { title: string; items: RowTour[]; pc?: boolean; isFav: (id: string) => boolean; onFav: (p: HomeProduct) => void }) {
    const go = useGo();
    if (items.length === 0) return null;
    const w = pc ? 200 : 148;
    return (
        <section aria-label={title} style={{ display: 'flex', flexDirection: 'column', gap: pc ? 16 : 14, padding: pc ? 0 : '40px 0 0' }}>
            <h2 style={{ margin: 0, padding: pc ? 0 : '0 20px', fontSize: pc ? 20 : 18, fontWeight: 700, color: SEED.color.gray900 }}>{title}</h2>
            <ul className="sh-hscroll" style={{ margin: 0, padding: pc ? '0 0 4px' : '0 20px', listStyle: 'none', display: 'flex', gap: pc ? 14 : 10, overflowX: 'auto' }}>
                {items.map((t) => {
                    const link = linkTo(go, productPath(t.id));
                    const full = t.packageType === 'full';
                    const label = planLabel({ packageType: t.packageType ?? null });
                    return (
                        <li key={t.id} style={{ flex: `0 0 ${w}px`, width: w, display: 'flex', flexDirection: 'column', gap: pc ? 6 : 4 }}>
                            <div style={{ position: 'relative', width: w, height: pc ? 180 : 148, borderRadius: 8, overflow: 'hidden', background: SEED.color.gray100 }}>
                                <a {...link} tabIndex={-1} aria-hidden="true" style={{ position: 'absolute', inset: 0 }}>
                                    <MPhoto src={t.img} alt={`${t.name}｜モンゴルツアー`} sizes={`${w}px`} />
                                </a>
                                <span style={{ position: 'absolute', left: pc ? 8 : 6, top: pc ? 8 : 6, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 4, pointerEvents: 'none' }}>
                                {label && (
                                    <span style={{ height: pc ? 22 : 20, padding: pc ? '0 7px' : '0 6px', display: 'inline-flex', alignItems: 'center', gap: 3, borderRadius: pc ? 6 : 5, background: full ? SEED.color.primary : SEED.color.gray00, color: full ? SEED.color.onPrimary : SEED.color.gray900, fontSize: pc ? 11 : 10, fontWeight: 700, boxShadow: '0 1px 3px rgba(0,0,0,0.12)', pointerEvents: 'none' }}>
                                        {full && <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={STAR} /></svg>}
                                        {label}
                                    </span>
                                )}
                                <DayOneBadge tags={t.product?.tags} style={{ height: pc ? 22 : 20, padding: pc ? '0 7px' : '0 6px', borderRadius: pc ? 6 : 5, fontSize: pc ? 11 : 10 }} />
                                </span>
                                {t.product && <SeedHeart on={isFav(t.id)} onToggle={() => onFav(t.product!)} />}
                            </div>
                            {t.product ? <TourCardInfo p={t.product} size="s" link={link} style={{ marginTop: 4 }} /> : (
                                <>
                                    <a {...link} style={{ marginTop: 4, fontSize: pc ? 14 : 13, lineHeight: 1.45, color: SEED.color.gray900, textDecoration: 'none', minHeight: pc ? 41 : 38, ...CLAMP(2) }}>{t.name}</a>
                                    {!!t.price && <span style={{ fontSize: pc ? 15 : 14, fontWeight: 700, color: SEED.color.gray900 }}>{yenPrice(t.price)}</span>}
                                    {t.sub && <span style={{ fontSize: pc ? 12 : 11, color: SEED.color.gray500 }}>{t.sub}</span>}
                                </>
                            )}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}

/** Round 「−  N名  +」 headcount control. */
export function PeopleStepper({ people, canDec, canInc, dec, inc, round = false }: { people: number; canDec: boolean; canInc: boolean; dec: () => void; inc: () => void; round?: boolean }) {
    const btn = (on: boolean): CSSProperties => ({
        width: round ? 36 : 38, height: round ? 36 : 38, borderRadius: 9999, border: round ? `1px solid ${SEED.color.gray300}` : 'none', background: round ? SEED.color.gray00 : 'transparent',
        color: on ? SEED.color.gray900 : SEED.color.gray300, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, cursor: on ? 'pointer' : 'default',
    });
    const minus = <SIcon d="M6 12h12" size={18} width={1.8} />;
    const plus = <SIcon d="M12 6v12M6 12h12" size={18} width={1.8} />;
    if (round) {
        return (
            <span style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <button type="button" aria-label="人数を減らす" onClick={dec} disabled={!canDec} style={btn(canDec)}>{minus}</button>
                <strong style={{ minWidth: 20, textAlign: 'center', fontSize: 18, color: SEED.color.gray900, fontVariantNumeric: 'tabular-nums' }}>{people}</strong>
                <button type="button" aria-label="人数を増やす" onClick={inc} disabled={!canInc} style={btn(canInc)}>{plus}</button>
            </span>
        );
    }
    return (
        <div style={{ flex: 'none', display: 'flex', alignItems: 'center', height: 40, border: `1px solid ${SEED.color.gray200}`, borderRadius: 9999, boxSizing: 'border-box' }}>
            <button type="button" aria-label="人数を減らす" onClick={dec} disabled={!canDec} style={btn(canDec)}>{minus}</button>
            <span style={{ minWidth: 36, textAlign: 'center', fontSize: 15, fontWeight: 700, color: SEED.color.gray900 }}>{people}名</span>
            <button type="button" aria-label="人数を増やす" onClick={inc} disabled={!canInc} style={btn(canInc)}>{plus}</button>
        </div>
    );
}

/** Outline heart, filled green once the tour is in お気に入り. */
export function HeartIcon({ on, size = 22 }: { on: boolean; size?: number }) {
    return <SIcon d={HI.heart} size={size} width={1.6} style={on ? { fill: 'currentColor', color: SEED.color.mint600 } : undefined} />;
}
