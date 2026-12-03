import { useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { MPhoto } from '../mobile/mobileUi';
import { MIcon } from '../mypage-seed/MyParts';
import { useDesktopReviews } from '../reviews-desktop/reviewsData';
import { FALLBACK_PHOTOS, STAR_PATH, reviewQuote, useOpen } from '../reviews-seed/reviewSeed';
import { CTAS } from './guideMedia';
import { jpDay, monthCells, moonIllum, moonPhase, moonShadow, nextMilkyWayNight, WEEKDAYS, type GuideItem } from './guideData';
import { G, GI, guidePath } from './guideTheme';
import { SEED } from '../../design-system';

/* Pieces shared by the travel guide screens (PC and mobile). */

export function GLink({ to, external, label, style, children }: { to: string; external?: boolean; label?: string; style?: CSSProperties; children: ReactNode }) {
    const open = useOpen();
    if (external) {
        return <a href={to} target="_blank" rel="noopener noreferrer" aria-label={label} style={{ color: 'inherit', textDecoration: 'none', ...style }}>{children}</a>;
    }
    return <a href={to} onClick={open(to)} aria-label={label} style={{ color: 'inherit', textDecoration: 'none', ...style }}>{children}</a>;
}

/** Photo filling its positioned box. */
export function Pic({ src, alt = '', sizes, eager, style }: { src?: string; alt?: string; sizes?: string; eager?: boolean; style?: CSSProperties }) {
    return <MPhoto src={src || undefined} alt={alt} sizes={sizes} eager={eager} style={{ background: SEED.color.gray100, ...style }} />;
}

export function SectionHead({ id, title, sub, action, pc }: { id: string; title: ReactNode; sub?: string; action?: ReactNode; pc: boolean }) {
    return (
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: pc ? 16 : 12, marginBottom: pc ? 24 : 16 }}>
            <div style={{ minWidth: 0 }}>
                <h2 id={id} style={{ margin: 0, fontSize: pc ? 30 : 22, fontWeight: 700, letterSpacing: pc ? -0.4 : -0.3, color: SEED.color.gray900 }}>{title}</h2>
                {sub && <p style={{ margin: pc ? '6px 0 0' : '4px 0 0', fontSize: pc ? 15 : 14, lineHeight: 1.5, color: SEED.color.gray600 }}>{sub}</p>}
            </div>
            {action}
        </div>
    );
}

/** 「すべて見る」 link: outlined pill on PC, text link on mobile. */
export function MoreLink({ to, label, pc, external, icon }: { to: string; label: string; pc: boolean; external?: boolean; icon?: ReactNode }) {
    const style: CSSProperties = pc
        ? { flex: 'none', height: 40, padding: '0 16px', borderRadius: 9999, border: `1px solid ${SEED.color.gray300}`, fontSize: 14, fontWeight: 700, color: SEED.color.gray900, display: 'inline-flex', alignItems: 'center', gap: 6, boxSizing: 'border-box' }
        : { flex: 'none', minHeight: 44, fontSize: 14, fontWeight: 700, color: SEED.color.gray900, display: 'inline-flex', alignItems: 'center', gap: 2 };
    return (
        <GLink to={to} external={external} style={style}>
            {icon}{label}<MIcon d={GI.chevron} size={pc ? 16 : 18} width={2} />
        </GLink>
    );
}

/** Rounded chips; the picked one is dark. */
export function PillChips<K extends string>({ items, value, onChange, pc, label, scroll }: {
    items: Array<{ key: K; label: string }>; value: K; onChange: (k: K) => void; pc: boolean; label: string; scroll?: boolean;
}) {
    return (
        <div role="tablist" aria-label={label} className={scroll ? 'gd-hscroll' : undefined}
            style={scroll ? { display: 'flex', gap: 8, overflowX: 'auto', margin: '0 -20px', padding: '0 20px' } : { display: 'flex', gap: 8, flexWrap: 'wrap' }}
        >
            {items.map((it) => {
                const on = it.key === value;
                return (
                    <button key={it.key} type="button" role="tab" aria-selected={on} onClick={() => onChange(it.key)}
                        style={{
                            flex: 'none', height: pc ? 40 : 36, padding: pc ? '0 18px' : '0 14px', borderRadius: 9999, cursor: 'pointer', whiteSpace: 'nowrap',
                            border: `1px solid ${on ? SEED.color.gray900 : SEED.color.gray300}`, background: on ? SEED.color.gray900 : SEED.color.gray00, color: on ? SEED.color.gray00 : SEED.color.gray800,
                            fontFamily: 'inherit', fontSize: pc ? 14 : 13, fontWeight: 700,
                        }}
                    >
                        {it.label}
                    </button>
                );
            })}
        </div>
    );
}

/** Underlined category tabs with counts. */
export function LineTabs({ items, value, onChange, pc, label }: { items: Array<{ key: string; label: string; count: number }>; value: string; onChange: (k: string) => void; pc: boolean; label: string }) {
    return (
        <div role="tablist" aria-label={label} className="gd-hscroll"
            style={{ display: 'flex', gap: pc ? 28 : 22, overflowX: 'auto', borderBottom: `1px solid ${SEED.color.gray200}`, ...(pc ? {} : { margin: '0 -20px', padding: '0 20px' }) }}
        >
            {items.map((t) => {
                const on = t.key === value;
                return (
                    <button key={t.key} type="button" role="tab" aria-selected={on} onClick={() => onChange(t.key)}
                        style={{
                            flex: 'none', height: pc ? 48 : 46, padding: 0, border: 'none', borderBottom: `2px solid ${on ? SEED.color.mint500 : 'transparent'}`, marginBottom: -1,
                            background: 'transparent', fontFamily: 'inherit', fontSize: pc ? 15 : 14, fontWeight: on ? 700 : 400, cursor: 'pointer', whiteSpace: 'nowrap',
                            color: on ? SEED.color.gray900 : t.count ? SEED.color.gray600 : SEED.color.gray400,
                        }}
                    >
                        {t.label}
                        <span style={{ marginLeft: pc ? 5 : 4, fontSize: pc ? 13 : 12, fontWeight: 400, color: on ? G.green : SEED.color.gray400 }}>{t.count}</span>
                    </button>
                );
            })}
        </div>
    );
}

/** Square magazine tile with the title over the photo. */
export function BlogTile({ item, pc, dense }: { item: GuideItem; pc: boolean; dense?: boolean }) {
    const small = !pc && dense;
    return (
        <GLink to={guidePath(item.id)} label={`${item.cat} ${item.title}`}
            style={{ position: 'relative', display: 'block', aspectRatio: '1 / 1', borderRadius: SEED.radius.medium, overflow: 'hidden', background: SEED.color.gray800, color: SEED.color.gray00 }}
        >
            <Pic src={item.img} sizes={small ? '33vw' : pc ? '240px' : '50vw'} />
            <span aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(15,17,20,0.35) 0%, rgba(15,17,20,0.35) 40%, rgba(15,17,20,0.75) 100%)' }} />
            <span style={{
                position: 'absolute', top: small ? 6 : 14, left: small ? 6 : 14, height: small ? 18 : 24, padding: small ? '0 6px' : '0 10px', borderRadius: 9999,
                background: 'rgba(255,255,255,0.2)', fontSize: small ? 9 : 11, fontWeight: 700, display: 'inline-flex', alignItems: 'center',
                whiteSpace: 'nowrap', maxWidth: small ? 'calc(100% - 12px)' : 'calc(100% - 28px)', overflow: 'hidden', textOverflow: 'ellipsis', boxSizing: 'border-box',
            }}>{item.cat}</span>
            <span style={{
                position: 'absolute', left: small ? 8 : 14, right: small ? 8 : 14, bottom: small ? 8 : 16, fontSize: small ? 12 : pc ? 17 : 15, lineHeight: small ? 1.35 : 1.4,
                fontWeight: 700, wordBreak: 'keep-all', overflowWrap: 'anywhere', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden',
            }}>{item.title}</span>
        </GLink>
    );
}

/** Large first article + three rows beside it (below on mobile). */
export function GuideFeature({ items, pc }: { items: GuideItem[]; pc: boolean }) {
    const [f, ...side] = items;
    if (!f) return null;
    return (
        <div style={pc ? { display: 'flex', flexWrap: 'wrap', gap: '32px 40px', alignItems: 'flex-start' } : { marginTop: 20, display: 'flex', flexDirection: 'column', gap: 20 }}>
            <GLink to={guidePath(f.id)} style={{ ...(pc ? { flex: '1 1 520px', gap: 14 } : { gap: 8 }), minWidth: 0, display: 'flex', flexDirection: 'column', color: SEED.color.gray900 }}>
                <span style={{ position: 'relative', display: 'block', aspectRatio: '16 / 10', borderRadius: SEED.radius.medium, overflow: 'hidden', background: SEED.color.gray100, marginBottom: pc ? 0 : 4 }}>
                    <Pic src={f.img} alt={f.alt} sizes={pc ? '620px' : '100vw'} />
                </span>
                <span style={{ marginTop: pc ? 6 : 0, fontSize: pc ? 13 : 12, fontWeight: 700, color: G.green }}>{f.cat}</span>
                <span style={{ fontSize: pc ? 26 : 20, lineHeight: pc ? 1.35 : 1.4, fontWeight: 700, letterSpacing: pc ? -0.3 : 0 }}>{f.title}</span>
                {f.sub && <span style={{ fontSize: pc ? 16 : 14, lineHeight: pc ? 1.6 : 1.5, color: SEED.color.gray600, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{f.sub}</span>}
            </GLink>
            {side.length > 0 && (
                <ul style={{ ...(pc ? { flex: '1 1 360px', gap: 20 } : { gap: 14 }), minWidth: 0, margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column' }}>
                    {side.slice(0, 3).map((r) => (
                        <li key={r.id}>
                            <GLink to={guidePath(r.id)} style={{ display: 'flex', gap: pc ? 18 : 14, alignItems: 'center', color: SEED.color.gray900 }}>
                                <span style={{ position: 'relative', flex: 'none', width: pc ? 148 : 104, height: pc ? 112 : 78, borderRadius: SEED.radius.medium, overflow: 'hidden', background: SEED.color.gray100 }}>
                                    <Pic src={r.img} alt={r.alt} sizes={pc ? '300px' : '210px'} />
                                </span>
                                <span style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', flexDirection: 'column', gap: pc ? 6 : 4 }}>
                                    <span style={{ fontSize: 12, fontWeight: 700, color: SEED.color.gray600 }}>{r.cat}</span>
                                    <span style={{ fontSize: pc ? 16 : 15, lineHeight: pc ? 1.45 : 1.4, fontWeight: 700, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{r.title}</span>
                                    {pc && r.sub && <span style={{ fontSize: 13, lineHeight: 1.5, color: SEED.color.gray600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.sub}</span>}
                                </span>
                            </GLink>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

/** Search field with the green submit button. */
export function GuideSearch({ pc, initial = '', onSearch, placeholder, floating }: { pc: boolean; initial?: string; onSearch: (q: string) => void; placeholder: string; floating?: boolean }) {
    const [q, setQ] = useState(initial);
    const submit = (e: FormEvent) => { e.preventDefault(); onSearch(q.trim()); };
    return (
        <form role="search" onSubmit={submit}
            style={{
                position: 'relative', boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 10, borderRadius: 9999, background: SEED.color.gray00, color: SEED.color.gray500,
                ...(pc ? { maxWidth: 440, height: 56, padding: '0 6px 0 20px', border: `1px solid ${SEED.color.gray300}` } : { height: 52, padding: '0 6px 0 16px', border: floating ? 'none' : `1px solid ${SEED.color.gray300}` }),
                ...(floating ? { margin: '-26px 12px 0', boxShadow: '0 6px 20px rgba(0,0,0,0.1)' } : {}),
            }}
        >
            <MIcon d={GI.search} size={20} width={1.8} />
            <input type="search" aria-label="旅行情報を検索" value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder}
                style={{ flex: '1 1 auto', minWidth: 0, border: 'none', outline: 'none', background: 'transparent', fontFamily: 'inherit', fontSize: pc ? 15 : 16, color: SEED.color.gray900 }} />
            <button type="submit" style={{ flex: 'none', height: pc ? 44 : 40, padding: pc ? '0 20px' : '0 16px', border: 'none', borderRadius: 9999, background: SEED.color.primary, color: SEED.color.onPrimary, fontFamily: 'inherit', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>検索</button>
        </form>
    );
}

function Moon({ phase, size, shade }: { phase: number; size: number; shade: string }) {
    return (
        <span aria-hidden="true" style={{ position: 'relative', width: size, height: size, borderRadius: 9999, overflow: 'hidden', background: G.moon, flex: 'none', display: 'inline-block' }}>
            <span style={{ position: 'absolute', inset: 0, borderRadius: 9999, background: shade, transform: `translateX(${moonShadow(phase, size)}px)` }} />
        </span>
    );
}

/** リアルタイム天の川カレンダー: moon brightness per night, computed in the browser. */
export function MilkyWayCalendar({ pc }: { pc: boolean }) {
    const [offset, setOffset] = useState(0);
    const now = new Date();
    const view = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    const y = view.getFullYear();
    const m = view.getMonth();
    const { cells, ranges } = monthCells(y, m, now);
    const tp = moonPhase(now.getFullYear(), now.getMonth(), now.getDate());
    const ti = moonIllum(tp);
    const verdict = ti < 0.2 ? '天の川が見やすい夜' : ti < 0.5 ? '星がよく見える夜' : '月が明るい夜';
    const next = nextMilkyWayNight(now);
    const season = m >= 4 && m <= 8 ? '天の川のシーズンです。天の川の中心部が夜空高くのぼります。' : '天の川の中心部は5〜9月によく見えます。この時期は降るような星空を楽しめます。';
    const round: CSSProperties = { width: 40, height: 40, padding: 0, borderRadius: 9999, border: `1px solid ${SEED.color.gray300}`, background: SEED.color.gray00, color: SEED.color.gray900, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' };
    const tourLink = `/products?q=${encodeURIComponent('天の川')}`;

    const calendar = (
        <div style={pc ? { flex: '1 1 600px', minWidth: 0, padding: 28, borderRadius: SEED.radius.medium, border: `1px solid ${SEED.color.gray200}`, background: SEED.color.gray00 } : { padding: 16, borderRadius: SEED.radius.medium, border: `1px solid ${SEED.color.gray200}` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: pc ? 10 : 8, marginBottom: pc ? 20 : 12 }}>
                <strong aria-live="polite" style={{ flex: '1 1 auto', fontSize: pc ? 22 : 18, fontWeight: 700, color: SEED.color.gray900, fontVariantNumeric: 'tabular-nums' }}>{y}年{m + 1}月</strong>
                <button type="button" onClick={() => setOffset(0)} style={{ height: 40, padding: pc ? '0 16px' : '0 12px', borderRadius: 9999, border: `1px solid ${SEED.color.gray300}`, background: SEED.color.gray00, fontFamily: 'inherit', fontSize: pc ? 14 : 13, fontWeight: 700, color: SEED.color.gray900, cursor: 'pointer' }}>今日</button>
                <button type="button" aria-label="前の月" onClick={() => setOffset(offset - 1)} style={round}><MIcon d={GI.back} size={18} width={2} /></button>
                <button type="button" aria-label="次の月" onClick={() => setOffset(offset + 1)} style={round}><MIcon d={GI.chevron} size={18} width={2} /></button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: pc ? 6 : 4, marginBottom: pc ? 6 : 4 }}>
                {WEEKDAYS.map((w) => <span key={w} style={{ textAlign: 'center', fontSize: pc ? 13 : 12, fontWeight: 700, color: SEED.color.gray600, padding: pc ? '6px 0' : '4px 0' }}>{w}</span>)}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: pc ? 6 : 4 }}>
                {cells.map((d, i) => d ? (
                    <div key={i} aria-label={`${m + 1}月${d.day}日${d.best ? ' 天の川ベスト' : ''}`}
                        style={{
                            boxSizing: 'border-box', borderRadius: SEED.radius.medium, background: d.best ? G.mint : 'transparent', border: `1.5px solid ${d.today ? SEED.color.gray900 : d.best ? G.mint : SEED.color.gray100}`,
                            ...(pc ? { minHeight: 72, padding: 8, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' } : { height: 50, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3 }),
                        }}
                    >
                        <span style={{ display: 'flex', alignItems: 'center', justifyContent: pc ? 'space-between' : 'center', gap: 4, flexDirection: pc ? 'row' : 'column' }}>
                            <span style={{ fontSize: pc ? 15 : 14, fontWeight: d.best || d.today ? 700 : 400, color: d.best ? G.deep : SEED.color.gray900, fontVariantNumeric: 'tabular-nums' }}>{d.day}</span>
                            <Moon phase={d.phase} size={14} shade={SEED.color.gray700} />
                        </span>
                        {pc && <span style={{ fontSize: 11, fontWeight: 700, color: G.green, whiteSpace: 'nowrap', minHeight: 14 }}>{d.best ? '天の川' : ''}</span>}
                    </div>
                ) : <span key={i} aria-hidden="true" />)}
            </div>
            <div style={{ marginTop: pc ? 18 : 12, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: pc ? '8px 20px' : '6px 14px', fontSize: pc ? 13 : 12, color: SEED.color.gray600 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span aria-hidden="true" style={{ width: 14, height: 14, borderRadius: 4, background: G.mint }} />天の川ベスト</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span aria-hidden="true" style={{ width: 14, height: 14, borderRadius: 4, border: `1.5px solid ${SEED.color.gray900}`, boxSizing: 'border-box' }} />今日</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><span aria-hidden="true" style={{ width: 12, height: 12, borderRadius: 9999, background: G.moon }} />{pc ? '月の形（明るいほど天の川は見えにくくなります）' : '月の形'}</span>
            </div>
        </div>
    );

    const panel = (
        <aside style={pc
            ? { flex: '1 1 300px', minWidth: 0, padding: 28, borderRadius: SEED.radius.medium, background: SEED.color.gray900, color: SEED.color.gray00, display: 'flex', flexDirection: 'column', gap: 22 }
            : { marginTop: 12, padding: 20, borderRadius: SEED.radius.medium, background: SEED.color.gray900, color: SEED.color.gray00, display: 'flex', flexDirection: 'column', gap: 16 }}
        >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <Moon phase={tp} size={40} shade="#3a3d44" />
                <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ fontSize: 13, fontWeight: pc ? 700 : 400, color: 'rgba(255,255,255,0.7)' }}>今夜 · {jpDay(now)}</span>
                    <strong style={{ fontSize: pc ? 20 : 18, fontWeight: 700 }}>{verdict}</strong>
                    {pc && <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.7)' }}>月の明るさ {Math.round(ti * 100)}%</span>}
                </span>
            </div>
            <div style={pc ? { display: 'flex', flexDirection: 'column', gap: 22 } : { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div style={{ padding: pc ? 18 : 14, borderRadius: SEED.radius.medium, background: 'rgba(255,255,255,0.08)' }}>
                    <p style={{ margin: '0 0 4px', fontSize: pc ? 13 : 12, color: 'rgba(255,255,255,0.7)' }}>次の天の川ベストデー</p>
                    <p style={{ margin: 0, display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: pc ? 18 : 15, fontWeight: 700 }}>{next ? jpDay(next.date) : '—'}</strong>
                        <span style={{ fontSize: pc ? 22 : 18, fontWeight: 700, color: G.star, fontVariantNumeric: 'tabular-nums' }}>{next ? (next.days === 0 ? '今日' : `D-${next.days}`) : ''}</span>
                    </p>
                </div>
                <div style={pc ? {} : { padding: 14, borderRadius: SEED.radius.medium, background: 'rgba(255,255,255,0.08)' }}>
                    <p style={{ margin: pc ? '0 0 10px' : '0 0 4px', fontSize: pc ? 13 : 12, fontWeight: pc ? 700 : 400, color: 'rgba(255,255,255,0.7)' }}>{m + 1}月のベスト期間</p>
                    <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: pc ? 8 : 2 }}>
                        {(ranges.length ? ranges : ['この月はベストな日がありません']).map((r) => <li key={r} style={{ fontSize: pc ? 16 : 15, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{r}</li>)}
                    </ul>
                    {pc && <p style={{ margin: '10px 0 0', fontSize: 13, lineHeight: 1.6, color: 'rgba(255,255,255,0.7)' }}>{season}</p>}
                </div>
            </div>
            <GLink to={tourLink} style={{ marginTop: pc ? 'auto' : 0, height: 48, borderRadius: pc ? 9999 : 12, background: SEED.color.primary, color: SEED.color.onPrimary, fontSize: 15, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>天の川ツアーを見る</GLink>
            <p style={{ margin: pc ? '-10px 0 0' : '-6px 0 0', fontSize: 12, lineHeight: 1.5, color: 'rgba(255,255,255,0.55)' }}>月の明るさだけで計算しています。実際は天気や雲の状況によって変わることがあります。</p>
        </aside>
    );

    return pc ? <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'stretch' }}>{calendar}{panel}</div> : <>{calendar}{panel}</>;
}

/** REAL VIEW: real reviews with a photo, carousel on PC / swipe row on mobile. */
export function ReviewStrip({ pc }: { pc: boolean }) {
    const { reviews } = useDesktopReviews();
    const [start, setStart] = useState(0);
    const list = reviews.filter((r) => r.content.trim()).slice(0, 12);
    if (!list.length) return null;
    const n = list.length;
    const shown = pc ? Array.from({ length: Math.min(4, n) }, (_, k) => list[(start + k) % n]) : list;
    const arrow = (side: 'left' | 'right'): CSSProperties => ({
        position: 'absolute', top: 118, [side]: -22, zIndex: 2, width: 44, height: 44, padding: 0, borderRadius: 9999, border: 'none', background: SEED.color.gray00,
        boxShadow: '0 4px 14px rgba(0,0,0,0.15)', color: SEED.color.gray900, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
    });
    const cards = shown.map((r, k) => (
        <article key={`${r.id}-${k}`} style={{ ...(pc ? {} : { flex: '0 0 240px' }), display: 'flex', flexDirection: 'column', borderRadius: SEED.radius.medium, border: `1px solid ${SEED.color.gray200}`, background: SEED.color.gray00, overflow: 'hidden' }}>
            <GLink to={`/reviews/${r.id}`} style={{ display: 'flex', flexDirection: 'column', flex: '1 1 auto', color: SEED.color.gray900 }}>
                <span style={{ position: 'relative', display: 'block', aspectRatio: pc ? '1 / 1' : '4 / 3', background: SEED.color.gray100 }}>
                    <Pic src={r.images[0] || FALLBACK_PHOTOS[k % FALLBACK_PHOTOS.length]} alt={`${r.productName}の口コミ写真`} sizes={pc ? '280px' : '240px'} />
                </span>
                <span style={{ padding: pc ? '18px 18px 16px' : 14, display: 'flex', flexDirection: 'column', gap: pc ? 12 : 10, flex: '1 1 auto' }}>
                    <span role="img" aria-label={`星${r.rating}つ`} style={{ display: 'flex', gap: 2 }}>
                        {[1, 2, 3, 4, 5].map((i) => <svg key={i} width={pc ? 16 : 14} height={pc ? 16 : 14} viewBox="0 0 24 24" aria-hidden="true"><path d={STAR_PATH} fill={i <= r.rating ? SEED.color.mint500 : SEED.color.gray200} /></svg>)}
                    </span>
                    <span style={{ flex: '1 1 auto', fontSize: pc ? 15 : 14, lineHeight: pc ? 1.75 : 1.7, color: SEED.color.gray800, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{reviewQuote(r)}</span>
                    <span style={{ paddingTop: pc ? 12 : 10, borderTop: `1px solid ${SEED.color.gray200}`, display: 'flex', flexDirection: 'column', gap: pc ? 4 : 2 }}>
                        <span style={{ fontSize: pc ? 14 : 13, fontWeight: 700, color: SEED.color.gray800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.productName}</span>
                        <span style={{ fontSize: pc ? 13 : 12, color: SEED.color.gray500 }}>{r.author}さん</span>
                    </span>
                </span>
            </GLink>
        </article>
    ));
    if (!pc) return <div className="gd-hscroll" style={{ margin: '0 -20px', padding: '0 20px', display: 'flex', gap: 12, overflowX: 'auto' }}>{cards}</div>;
    return (
        <div style={{ position: 'relative' }}>
            {n > 4 && <button type="button" aria-label="前の口コミ" onClick={() => setStart((start - 1 + n) % n)} style={arrow('left')}><MIcon d={GI.back} size={20} width={2} /></button>}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 16 }}>{cards}</div>
            {n > 4 && <button type="button" aria-label="次の口コミ" onClick={() => setStart((start + 1) % n)} style={arrow('right')}><MIcon d={GI.chevron} size={20} width={2} /></button>}
        </div>
    );
}

/** Mint banner rotating through 見積もり / 天の川ツアー / LINE. */
export function CtaBanner({ pc }: { pc: boolean }) {
    const [i, setI] = useState(0);
    const c = CTAS[i];
    const icon = c.k === 'quote' ? GI.doc : c.k === 'stars' ? GI.sparkle : GI.chat;
    const ring = pc ? 150 : 92;
    const badge = pc ? 92 : 52;
    const pager = (
        <div style={{ height: 32, padding: '0 4px', borderRadius: 9999, background: 'rgba(33,33,36,0.55)', color: SEED.color.gray00, display: 'flex', alignItems: 'center', gap: 2 }}>
            <button type="button" aria-label="前のバナー" onClick={() => setI((i + CTAS.length - 1) % CTAS.length)} style={{ width: pc ? 28 : 32, height: pc ? 28 : 32, padding: 0, border: 'none', background: 'transparent', color: SEED.color.gray00, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><MIcon d={GI.back} size={14} width={2.2} /></button>
            <span style={{ fontSize: 12, fontWeight: 700, fontVariantNumeric: 'tabular-nums', minWidth: 34, textAlign: 'center' }}>{i + 1} | {CTAS.length}</span>
            <button type="button" aria-label="次のバナー" onClick={() => setI((i + 1) % CTAS.length)} style={{ width: pc ? 28 : 32, height: pc ? 28 : 32, padding: 0, border: 'none', background: 'transparent', color: SEED.color.gray00, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><MIcon d={GI.chevron} size={14} width={2.2} /></button>
        </div>
    );
    return (
        <section aria-label="ご案内" aria-roledescription="カルーセル" style={{ marginTop: pc ? 104 : 64, background: G.pale }}>
            <GLink to={c.href} external={c.external}
                style={{ boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: SEED.color.gray900, ...(pc ? { maxWidth: 1120, margin: '0 auto', padding: '36px 32px', minHeight: 200, gap: 32 } : { padding: '24px 20px', minHeight: 150, gap: 12 }) }}
            >
                <span style={{ display: 'flex', flexDirection: 'column', gap: pc ? 14 : 10, minWidth: 0 }}>
                    <span aria-live="polite" style={{ fontSize: pc ? 26 : 17, lineHeight: 1.45, fontWeight: 700, letterSpacing: pc ? -0.3 : 0, whiteSpace: 'pre-line' }}>{c.t}</span>
                    <span style={{ fontSize: pc ? 14 : 12, color: SEED.color.gray600 }}>{c.tags}</span>
                </span>
                <span aria-hidden="true" style={{ position: 'relative', flex: 'none', width: pc ? 240 : 120, height: pc ? 150 : 96 }}>
                    <span style={{ position: 'absolute', left: 0, top: 0, width: ring, height: ring, borderRadius: 9999, overflow: 'hidden', border: `${pc ? 4 : 3}px solid ${SEED.color.gray00}`, boxShadow: '0 6px 20px rgba(18,178,140,0.15)', background: SEED.color.gray00 }}>
                        <img src={c.img} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                    </span>
                    <span style={{ position: 'absolute', left: pc ? 120 : 70, top: pc ? 52 : 40, width: badge, height: badge, borderRadius: 9999, background: SEED.color.primary, border: `${pc ? 4 : 3}px solid ${SEED.color.gray00}`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: SEED.color.onPrimary }}>
                        <MIcon d={icon} size={pc ? 40 : 24} width={1.8} />
                    </span>
                </span>
            </GLink>
            <div style={pc ? { maxWidth: 1120, margin: '-52px auto 0', padding: '0 32px 16px', display: 'flex', justifyContent: 'flex-end', position: 'relative', boxSizing: 'border-box' } : { display: 'flex', justifyContent: 'flex-end', padding: '0 20px 14px', marginTop: -10 }}>
                <div style={pc ? { marginRight: 40 } : undefined}>{pager}</div>
            </div>
        </section>
    );
}
