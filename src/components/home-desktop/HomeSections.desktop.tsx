import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Category } from '../../types/category';
import type { HomeData } from '../../hooks/useHomeData';
import { useWishlist } from '../../hooks/useWishlist';
import { SIcon } from '../common-shell/ShellIcons';
import { isUsableImage } from '../desktop-primitives/mwTokens';
import { SeedCollage, SeedPrice, SeedRoundButton, SeedStars, SeedTourCard } from '../home-seed/SeedParts';
import { HEAD_IMG, HI, MAG_TINTS, byPick, categoryChips, collage, firstImage, hashtags, pickProducts, themeBlocks, useBenefitBands } from '../home-seed/seedHome';
import { linkTo, useGo } from '../home-mobile/homeMobileData';
import { MPhoto } from '../mobile/mobileUi';
import type { HomeProduct, HomeReview } from './homeDesktopData';
import { SEED } from '../../design-system';
import { productPath } from '../../lib/tourPath';

/* Home body sections of Claude Design 「홈·공통」 Home (PC). Same width as the header row. */

const WRAP: CSSProperties = { maxWidth: 1120, margin: '0 auto', paddingLeft: 32, paddingRight: 32, boxSizing: 'border-box' };
const TRACK: CSSProperties = { display: 'flex', overflowX: 'auto', scrollSnapType: 'x mandatory', scrollBehavior: 'smooth' };
const CLAMP = (lines: number): CSSProperties => ({ display: '-webkit-box', WebkitLineClamp: lines, WebkitBoxOrient: 'vertical', overflow: 'hidden' });

/** Some magazine titles start with a zero-width space pasted from the editor. */
const cleanTitle = (t: string) => t.split(String.fromCharCode(0x200b)).join('').trim();

function Head({ icon, image, title, sub, more, size = 28 }: { icon?: string; image?: string; title: string; sub?: string; more?: string; size?: number }) {
    const go = useGo();
    return (
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 24 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
                <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8, fontSize: size, fontWeight: 700, lineHeight: 1.35, letterSpacing: '-0.02em', color: SEED.color.gray900 }}>
                    {image
                        ? <img src={image} alt="" width={44} height={44} style={{ width: 44, height: 44, margin: '-4px 0', objectFit: 'contain', flex: 'none' }} />
                        : icon && <SIcon d={icon} size={size} width={1.6} />}
                    {title}
                </h2>
                {sub && <p style={{ margin: 0, fontSize: 16, color: SEED.color.gray700 }}>{sub}</p>}
            </div>
            {more && (
                <a {...linkTo(go, more)} style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', gap: 2, height: 32, color: SEED.color.gray700, fontSize: 14, fontWeight: 700, textDecoration: 'none', whiteSpace: 'nowrap' }}>
                    すべて見る<SIcon d={HI.next} size={16} width={2} />
                </a>
            )}
        </div>
    );
}

/** A horizontal card track: which card is first in view, and arrows that move it a number of cards. */
function useTrack(count: number) {
    const ref = useRef<HTMLDivElement>(null);
    const [first, setFirst] = useState(0);
    const [end, setEnd] = useState(false);
    const read = () => {
        const el = ref.current;
        const card = el?.firstElementChild as HTMLElement | null;
        if (!el || !card) return;
        const pitch = card.offsetWidth + parseFloat(getComputedStyle(el).columnGap || '0');
        setFirst(Math.min(count - 1, Math.round(el.scrollLeft / pitch)));
        setEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
    };
    const move = (cards: number) => {
        const el = ref.current;
        const card = el?.firstElementChild as HTMLElement | null;
        if (!el || !card) return;
        const pitch = card.offsetWidth + parseFloat(getComputedStyle(el).columnGap || '0');
        el.scrollBy({ left: cards * pitch, behavior: 'smooth' });
    };
    useEffect(read);
    return { ref, first, end, start: first === 0, onScroll: read, move };
}

/** 「今が旬のモンゴルツアー」: underline tabs over a grid of tours. */
export function SeasonToursDesktop({ products, categories }: { products: HomeProduct[]; categories: Category[] }) {
    const wishlist = useWishlist();
    const [tab, setTab] = useState('rec');
    const chips = categoryChips(products, categories);
    const current = chips.find((c) => c.id === tab);
    const list = (current ? current.list : byPick(products)).slice(0, 8);
    const tabs = [{ id: 'rec', label: 'おすすめ', n: products.length }, ...chips.map((c) => ({ id: c.id, label: c.label, n: c.list.length }))];
    return (
        <section aria-label="今が旬のモンゴルツアー" style={{ ...WRAP, paddingTop: 80, display: 'flex', flexDirection: 'column', gap: 28 }}>
            <Head icon={HI.trophy} image={HEAD_IMG.trophy} title="今が旬のモンゴルツアー" sub="日本語ガイドが同行する、現地発のモンゴルツアー" more={current ? `/category/${current.id}` : '/products'} />
            <div role="tablist" className="sh-hscroll" style={{ display: 'flex', gap: 28, overflowX: 'auto', boxShadow: `inset 0 -1px 0 ${SEED.color.gray200}` }}>
                {tabs.map((t) => {
                    const on = t.id === (current?.id ?? 'rec');
                    return (
                        <button
                            key={t.id}
                            type="button"
                            role="tab"
                            aria-selected={on}
                            onClick={() => setTab(t.id)}
                            style={{
                                flex: 'none', height: 48, padding: 0, border: 'none', background: 'transparent', cursor: 'pointer', fontFamily: 'inherit',
                                fontSize: 16, fontWeight: on ? 700 : 400, color: on ? SEED.color.gray900 : SEED.color.gray600, boxShadow: on ? `inset 0 -2px 0 ${SEED.color.gray900}` : 'none', whiteSpace: 'nowrap',
                            }}
                        >
                            {t.label} <span style={{ color: on ? SEED.color.mint600 : SEED.color.gray500 }}>{t.n}</span>
                        </button>
                    );
                })}
            </div>
            {list.length > 0 ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '32px 20px' }}>
                    {list.map((p) => (
                        <SeedTourCard key={p.id} p={p} pc ratio="4 / 3" fav={wishlist.has(p.id)} onFav={() => wishlist.toggle(p)} sizes="260px" />
                    ))}
                </div>
            ) : (
                <p style={{ margin: 0, fontSize: 15, color: SEED.color.gray600 }}>現在、掲載中のツアーはありません。</p>
            )}
        </section>
    );
}

function ThemeBlockDesktop({ t }: { t: ReturnType<typeof themeBlocks>[number] }) {
    const go = useGo();
    const wishlist = useWishlist();
    const per = 3;
    const pages = Math.max(1, Math.ceil(t.products.length / per));
    const [page, setPage] = useState(0);
    const shown = t.products.slice(page * per, page * per + per);
    return (
        <div style={{ display: 'grid', gridTemplateColumns: '340px minmax(0,1fr)', gap: 40, alignItems: 'start' }}>
            <a {...linkTo(go, t.path)} style={{ position: 'relative', display: 'block', aspectRatio: '1 / 1', borderRadius: SEED.radius.medium, overflow: 'hidden', background: SEED.color.gray100 }}>
                <MPhoto src={t.img} alt={`${t.title}｜モンゴル旅行`} sizes="340px" />
            </a>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
                        <h3 style={{ margin: 0, fontSize: 22, fontWeight: 700, lineHeight: 1.4, color: SEED.color.gray900 }}>
                            <a {...linkTo(go, t.path)} style={{ color: 'inherit', textDecoration: 'none' }}>{t.title}</a>
                        </h3>
                        {t.sub && <p style={{ margin: 0, fontSize: 14, color: SEED.color.gray700 }}>{t.sub}</p>}
                    </div>
                    {pages > 1 && (
                        <div style={{ display: 'flex', gap: 8 }}>
                            <SeedRoundButton dir="prev" label="前のツアー" disabled={page === 0} onClick={() => setPage((v) => v - 1)} />
                            <SeedRoundButton dir="next" label="次のツアー" disabled={page === pages - 1} onClick={() => setPage((v) => v + 1)} />
                        </div>
                    )}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 20 }}>
                    {shown.map((p) => (
                        <SeedTourCard key={p.id} p={p} pc ratio="16 / 10" fav={wishlist.has(p.id)} onFav={() => wishlist.toggle(p)} sizes="240px" />
                    ))}
                </div>
            </div>
        </div>
    );
}

/** 「テーマで選ぶ旅」: square area photo beside three of its tours. */
export function ThemesDesktop({ products, categories }: { products: HomeProduct[]; categories: Category[] }) {
    const themes = themeBlocks(products, categories);
    if (themes.length === 0) return null;
    return (
        <section aria-label="テーマで選ぶ旅" style={{ ...WRAP, paddingTop: 96, display: 'flex', flexDirection: 'column', gap: 64 }}>
            {themes.map((t) => <ThemeBlockDesktop key={t.id} t={t} />)}
        </section>
    );
}

function Pager({ i, n, onStep, dark }: { i: number; n: number; onStep: (d: number) => void; dark?: boolean }) {
    const btn: CSSProperties = { width: 32, height: 32, border: 'none', background: 'transparent', color: dark ? SEED.color.gray00 : SEED.color.gray900, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, cursor: 'pointer' };
    return (
        <div style={{ display: 'flex', alignItems: 'center', height: 32, borderRadius: 9999, background: dark ? 'rgba(33,33,36,0.6)' : SEED.color.gray00, boxShadow: dark ? 'none' : `inset 0 0 0 1px ${SEED.color.gray200}` }}>
            <button type="button" aria-label="前へ" onClick={() => onStep(-1)} style={btn}><SIcon d={HI.prev} size={14} width={2} /></button>
            <span style={{ fontSize: 13, fontWeight: 700, color: dark ? SEED.color.gray00 : SEED.color.gray700 }}>{i + 1}<span style={{ color: dark ? 'rgba(255,255,255,0.6)' : SEED.color.gray400, margin: '0 4px' }}>|</span>{n}</span>
            <button type="button" aria-label="次へ" onClick={() => onStep(1)} style={btn}><SIcon d={HI.next} size={14} width={2} /></button>
        </div>
    );
}

/** 「特典のご案内」 band: copy on the left, two round photos and a pager on the right. */
export function BenefitBandDesktop() {
    const go = useGo();
    const { bands, isLoading } = useBenefitBands();
    const [i, setI] = useState(0);
    const n = bands.length;
    const b = bands[i % n];
    const circle = (size: number): CSSProperties => ({ position: 'relative', display: 'block', width: size, height: size, borderRadius: 9999, overflow: 'hidden', background: SEED.color.gray100, flex: 'none' });
    // Empty band of the same height until the admin's event banners arrive (no fallback flash).
    if (isLoading) return <section aria-hidden="true" style={{ marginTop: 96, background: SEED.color.mint50, minHeight: 190 }} />;
    return (
        <section aria-roledescription="carousel" aria-label="特典のご案内" style={{ marginTop: 96, background: SEED.color.mint50 }}>
            <div style={{ ...WRAP, minHeight: 180, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 40, paddingTop: 20, paddingBottom: 20 }}>
                <a {...linkTo(go, b.path)} style={{ display: 'flex', flexDirection: 'column', gap: 10, textDecoration: 'none', minWidth: 0 }}>
                    <span style={{ fontSize: 26, fontWeight: 700, lineHeight: 1.4, color: SEED.color.gray900, whiteSpace: 'pre-line' }}>{b.title}</span>
                    {b.tags && <span style={{ fontSize: 15, color: SEED.color.gray700 }}>{b.tags}</span>}
                </a>
                <div style={{ display: 'flex', alignItems: 'flex-end', gap: 24, flex: 'none' }}>
                    <a {...linkTo(go, b.path)} tabIndex={-1} aria-hidden="true" style={{ display: 'flex', alignItems: 'flex-start' }}>
                        <span style={circle(150)}><MPhoto src={b.img} sizes="150px" /></span>
                        <span style={{ ...circle(96), marginLeft: -28, marginTop: 54, border: `4px solid ${SEED.color.gray00}`, boxSizing: 'border-box' }}><MPhoto src={b.img2} sizes="96px" /></span>
                    </a>
                    {n > 1 && <Pager i={i % n} n={n} onStep={(d) => setI((v) => (v + d + n) % n)} />}
                </div>
            </div>
        </section>
    );
}

const categoryPhoto = (categories: Category[], id: string) => {
    const c = categories.find((x) => x.id === id);
    return c?.landing_hero_images?.find(isUsableImage) || (isUsableImage(c?.landing_hero_image) ? c?.landing_hero_image : '') || '';
};

/** 「今月のおすすめ PICK」: photo tabs on the left, a scrolling row of collage cards on the right. */
export function PickDesktop({ products, categories }: { products: HomeProduct[]; categories: Category[] }) {
    const go = useGo();
    const picks = pickProducts(products);
    const chips = categoryChips(picks, categories);
    const [tab, setTab] = useState('all');
    const current = chips.find((c) => c.id === tab);
    const list = current ? current.list : picks;
    const { ref: trackRef, onScroll: readTrack } = useTrack(list.length);
    const [pos, setPos] = useState(0);
    if (picks.length === 0) return null;

    const tabs = chips.length > 1
        ? [{ id: 'all', label: 'すべて', img: firstImage(picks[0]) }, ...chips.map((c) => ({ id: c.id, label: c.label, img: categoryPhoto(categories, c.id) || firstImage(c.list[0]) }))]
        : [];
    const onScroll = () => {
        readTrack();
        const el = trackRef.current;
        if (el) setPos(el.scrollWidth > el.clientWidth ? (el.scrollLeft / (el.scrollWidth - el.clientWidth)) * 100 : 0);
    };
    const select = (id: string) => {
        setTab(id);
        setPos(0);
        trackRef.current?.scrollTo({ left: 0 });
    };

    return (
        <section aria-label="今月のおすすめ PICK" style={{ background: SEED.color.gray50, padding: '72px 0 64px' }}>
            <div style={{ ...WRAP, display: 'flex', gap: 40 }}>
                <div style={{ flex: '0 0 220px', display: 'flex', flexDirection: 'column', gap: 28 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <h2 style={{ margin: 0, fontSize: 26, fontWeight: 700, lineHeight: 1.35, color: SEED.color.gray900 }}>今月のおすすめ<br />PICK</h2>
                        <p style={{ margin: 0, fontSize: 15, color: SEED.color.gray700 }}>今シーズンおすすめのモンゴル旅行</p>
                    </div>
                    {tabs.length > 0 && (
                        <div role="tablist" aria-orientation="vertical" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                            {tabs.map((t) => {
                                const on = t.id === (current?.id ?? 'all');
                                return (
                                    <button
                                        key={t.id}
                                        type="button"
                                        role="tab"
                                        aria-selected={on}
                                        onClick={() => select(t.id)}
                                        style={{
                                            position: 'relative', width: 190, height: 52, padding: 0, borderRadius: 9999, overflow: 'hidden', cursor: 'pointer', fontFamily: 'inherit',
                                            border: on ? `2px solid ${SEED.color.mint400}` : '2px solid transparent', background: SEED.color.gray700,
                                        }}
                                    >
                                        {t.img && <MPhoto src={t.img} sizes="190px" />}
                                        <span style={{ position: 'absolute', inset: 0, background: on ? 'rgba(7,118,97,0.45)' : 'rgba(23,23,26,0.55)' }} />
                                        <span style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, height: '100%', color: SEED.color.gray00, fontSize: 15, fontWeight: 700 }}>
                                            {on && <SIcon d={HI.check} size={16} width={2.4} />}
                                            {t.label}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>
                <div style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 28 }}>
                    <div ref={trackRef} onScroll={onScroll} className="sh-hscroll" style={{ ...TRACK, gap: 24 }}>
                        {list.map((p) => (
                            <a key={p.id} {...linkTo(go, productPath(p.id))} style={{ flex: '0 0 384px', scrollSnapAlign: 'start', display: 'flex', flexDirection: 'column', gap: 8, color: SEED.color.gray900, textDecoration: 'none' }}>
                                <span style={{ marginBottom: 10 }}>
                                    <SeedCollage imgs={collage(p)} height={230} gap={8} alt={`${p.name}｜モンゴルツアー`} sizes="200px" />
                                </span>
                                <span style={{ fontSize: 20, fontWeight: 700, lineHeight: 1.4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</span>
                                <span style={{ fontSize: 14, color: SEED.color.gray700 }}>{hashtags(p)}</span>
                                <SeedPrice n={p.price} size={22} tilde={15} style={{ alignSelf: 'flex-end' }} />
                            </a>
                        ))}
                    </div>
                    {list.length > 2 && (
                        <input
                            type="range"
                            min={0}
                            max={100}
                            value={Math.round(pos)}
                            aria-label="おすすめツアーの表示位置"
                            onChange={(e) => {
                                const el = trackRef.current;
                                const v = Number(e.target.value);
                                setPos(v);
                                if (el) el.scrollTo({ left: ((el.scrollWidth - el.clientWidth) * v) / 100, behavior: 'auto' });
                            }}
                            style={{ width: '100%', maxWidth: 760, accentColor: SEED.color.gray900, cursor: 'pointer' }}
                        />
                    )}
                </div>
            </div>
        </section>
    );
}

function SideArrows({ start, end, move, top }: { start: boolean; end: boolean; move: (cards: number) => void; top: number }) {
    return (
        <>
            {!start && <SeedRoundButton dir="prev" label="前へ" shadow onClick={() => move(-3)} style={{ position: 'absolute', left: -22, top, zIndex: 1 }} />}
            {!end && <SeedRoundButton dir="next" label="次へ" shadow onClick={() => move(3)} style={{ position: 'absolute', right: -22, top, zIndex: 1 }} />}
        </>
    );
}

/** 「信頼できる旅の口コミ、REAL VIEW」: review cards with photo and the tour they were for. */
export function ReviewsDesktop({ reviews, products }: { reviews: HomeReview[]; products: HomeProduct[] }) {
    const go = useGo();
    const list = reviews.filter((r) => r.content).slice(0, 12);
    const { ref, start, end, onScroll, move } = useTrack(list.length);
    if (list.length === 0) return null;
    const tour = (r: HomeReview) => products.find((p) => p.id === r.productId);
    const photo = (r: HomeReview) => r.images.find(isUsableImage) || firstImage(tour(r));
    return (
        <section aria-label="口コミ" style={{ ...WRAP, padding: '96px 32px', display: 'flex', flexDirection: 'column', gap: 32 }}>
            <Head icon={HI.review} image={HEAD_IMG.review} title="信頼できる旅の口コミ、REAL VIEW" sub="実際に旅したお客様の、リアルな口コミです" />
            <div style={{ position: 'relative' }}>
                <div ref={ref} onScroll={onScroll} className="sh-hscroll" style={{ ...TRACK, gap: 16 }}>
                    {list.map((r) => {
                        const t = tour(r);
                        return (
                            <a key={r.id} {...linkTo(go, '/reviews')} style={{ flex: '0 0 240px', scrollSnapAlign: 'start', display: 'flex', flexDirection: 'column', border: `1px solid ${SEED.color.gray200}`, borderRadius: SEED.radius.medium, overflow: 'hidden', background: SEED.color.gray00, textDecoration: 'none', color: SEED.color.gray900 }}>
                                <span style={{ position: 'relative', display: 'block', aspectRatio: '1 / 1', background: SEED.color.gray100 }}>
                                    <MPhoto src={photo(r)} alt="" sizes="240px" />
                                </span>
                                <span style={{ flex: '1 1 auto', display: 'flex', flexDirection: 'column', gap: 10, padding: 14 }}>
                                    <SeedStars rating={r.rating} size={14} />
                                    <span style={{ fontSize: 14, lineHeight: 1.55, minHeight: 65, ...CLAMP(3) }}>{r.content}</span>
                                    <span style={{ marginTop: 'auto', paddingTop: 12, borderTop: `1px solid ${SEED.color.gray200}`, display: 'flex', alignItems: 'center', gap: 10 }}>
                                        <span style={{ position: 'relative', flex: 'none', width: 36, height: 36, borderRadius: 6, overflow: 'hidden', background: SEED.color.gray100 }}>
                                            <MPhoto src={firstImage(t)} sizes="36px" />
                                        </span>
                                        <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                                            <span style={{ fontSize: 13, color: SEED.color.gray700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.productName || t?.name}</span>
                                            {r.author && <span style={{ fontSize: 12, color: SEED.color.gray600 }}>{r.author}さん</span>}
                                        </span>
                                    </span>
                                </span>
                            </a>
                        );
                    })}
                </div>
                <SideArrows start={start} end={end} move={move} top={120} />
            </div>
            <a {...linkTo(go, '/reviews')} style={{ alignSelf: 'center', width: 176, height: 52, borderRadius: 9999, border: `1px solid ${SEED.color.gray300}`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', color: SEED.color.gray900, fontSize: 15, fontWeight: 700, textDecoration: 'none' }}>
                口コミをもっと見る
            </a>
        </section>
    );
}

/** 「現地発、リアルなモンゴル旅行情報」: tall magazine cards with counter, progress bar and arrows. */
export function MagazineDesktop({ magazines, top = 0 }: { magazines: HomeData['magazines']; top?: number }) {
    const go = useGo();
    const list = magazines.filter((m) => m.isActive && m.title).slice(0, 8);
    const { ref, first, start, end, onScroll, move } = useTrack(list.length);
    if (list.length === 0) return null;
    const n = list.length;
    const pad = (v: number) => String(v).padStart(2, '0');
    const controls: ReactNode = n > 1 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            <span style={{ flex: 'none', fontSize: 14, fontWeight: 700, color: SEED.color.gray900 }}>
                {pad(first + 1)} <span style={{ color: SEED.color.gray400 }}>/ {pad(n)}</span>
            </span>
            <span aria-hidden="true" style={{ flex: '1 1 auto', display: 'flex', gap: 4 }}>
                {list.map((m, k) => (
                    <span key={m.id} style={{ flex: '1 1 0', height: 2, borderRadius: 2, background: k <= first ? SEED.color.gray900 : SEED.color.gray200, transition: 'background .3s' }} />
                ))}
            </span>
            <span style={{ display: 'flex', gap: 8 }}>
                <SeedRoundButton dir="prev" label="前の記事" disabled={start} onClick={() => move(-1)} />
                <SeedRoundButton dir="next" label="次の記事" disabled={end} onClick={() => move(1)} />
            </span>
        </div>
    );
    return (
        <section aria-label="旅行マガジン" style={{ ...WRAP, paddingTop: top, paddingBottom: 96, display: 'flex', flexDirection: 'column', gap: 32 }}>
            <Head icon={HI.book} image={HEAD_IMG.magazine} title="現地発、リアルなモンゴル旅行情報" sub="出発前に知っておきたい、モンゴル旅のお役立ち情報" more="/travel-guide" />
            <div ref={ref} onScroll={onScroll} className="sh-hscroll" style={{ ...TRACK, gap: 20 }}>
                {list.map((m, k) => {
                    const tint = MAG_TINTS[k % MAG_TINTS.length];
                    return (
                        <a key={m.id} {...linkTo(go, `/travel-guide/${m.id}`)} style={{ position: 'relative', flex: '0 0 340px', height: 452, scrollSnapAlign: 'start', borderRadius: SEED.radius.medium, overflow: 'hidden', display: 'block', textDecoration: 'none', background: SEED.color.gray900 }}>
                            <MPhoto src={m.image} alt="" sizes="340px" />
                            <span style={{ position: 'absolute', inset: 0, background: `linear-gradient(180deg, rgba(${tint},0) 42%, rgba(${tint},0.85) 64%, rgb(${tint}) 76%)` }} />
                            <span style={{ position: 'absolute', left: 32, right: 32, bottom: 36, display: 'flex', flexDirection: 'column', gap: 8, color: SEED.color.gray00 }}>
                                {m.category && <span style={{ fontSize: 14, color: 'rgba(255,255,255,0.88)' }}>{m.category}</span>}
                                <span style={{ fontSize: 21, fontWeight: 700, lineHeight: 1.45, ...CLAMP(3) }}>{cleanTitle(m.title)}</span>
                            </span>
                        </a>
                    );
                })}
            </div>
            {controls}
        </section>
    );
}
