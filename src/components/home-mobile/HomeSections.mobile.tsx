import { useState, type ReactNode } from 'react';
import type { Category } from '../../types/category';
import { useWishlist } from '../../hooks/useWishlist';
import { SIcon } from '../common-shell/ShellIcons';
import { isUsableImage } from '../desktop-primitives/mwTokens';
import type { HomeData } from '../../hooks/useHomeData';
import type { HomeProduct, HomeReview } from '../home-desktop/homeDesktopData';
import { SeedChip, SeedCollage, SeedStars } from '../home-seed/SeedParts';
import { HEAD_IMG, HI, MAG_TINTS, byPick, categoryChips, collage, firstImage, pickProducts, themeBlocks, useBenefitBands } from '../home-seed/seedHome';
import { QUICK_MENU } from '../mobile/mobileTheme';
import { MPhoto } from '../mobile/mobileUi';
import { linkTo, useGo } from './homeMobileData';
import { SEED } from '../../design-system';
import { TourCard } from '../tour-card/TourCard';
import { TourBadge } from '../tour-card/TourBadge';
import { TourCardInfo } from '../tour-card/TourCardInfo';
import { productPath } from '../../lib/tourPath';
import { categoryPath } from '../../lib/categoryThemes';

/* Home body sections of Claude Design 「홈·공통」 HomeMobile (390px artboard). */

/** Some magazine titles start with a zero-width space pasted from the editor. */
const cleanTitle = (t: string) => t.split(String.fromCharCode(0x200b)).join('').trim();

const ROW = { display: 'flex', overflowX: 'auto', padding: '0 20px', scrollPadding: 20 } as const;

function Head({ icon, image, title, sub, more, circle }: { icon: string; image?: string; title: string; sub?: string; more?: string; circle?: boolean }) {
    const go = useGo();
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '0 20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 32 }}>
                <h2 style={{ margin: 0, minWidth: 0, display: 'flex', alignItems: 'center', gap: 6, fontSize: 'clamp(15px, 4.4vw, 18px)', fontWeight: 700, lineHeight: 1.35, letterSpacing: '-0.03em', whiteSpace: 'nowrap', color: SEED.color.gray900 }}>
                    {image
                        ? <img src={image} alt="" width={34} height={34} style={{ width: 34, height: 34, margin: '-4px 0', objectFit: 'contain', flex: 'none' }} />
                        : <SIcon d={icon} size={22} width={1.7} />}
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</span>
                </h2>
                {more && (circle ? (
                    <a {...linkTo(go, more)} aria-label={`${title}をすべて見る`} style={{ flex: 'none', width: 32, height: 32, borderRadius: 9999, border: `1px solid ${SEED.color.gray300}`, color: SEED.color.gray900, display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}>
                        <SIcon d={HI.next} size={16} width={2} />
                    </a>
                ) : (
                    <a {...linkTo(go, more)} style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', gap: 2, height: 32, color: SEED.color.gray600, fontSize: 13, textDecoration: 'none', whiteSpace: 'nowrap' }}>
                        すべて<SIcon d={HI.next} size={14} width={2} />
                    </a>
                ))}
            </div>
            {sub && <p style={{ margin: 0, fontSize: 13, color: SEED.color.gray700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sub}</p>}
        </div>
    );
}

function Chips({ children }: { children: ReactNode }) {
    return <div role="tablist" className="sh-hscroll" style={{ ...ROW, gap: 8 }}>{children}</div>;
}

function TourRow({ list, width }: { list: HomeProduct[]; width: number }) {
    const wishlist = useWishlist();
    return (
        <div className="sh-hscroll" style={{ ...ROW, gap: 12, alignItems: 'flex-start' }}>
            {list.map((p) => (
                <TourCard key={p.id} p={p} fav={wishlist.has(p.id)} onFav={() => wishlist.toggle(p)} sizes={`${width}px`} style={{ flex: `0 0 ${width}px` }} />
            ))}
        </div>
    );
}

/** Six shortcut tiles under the hero. */
export function ShortcutMenuMobile() {
    const go = useGo();
    return (
        <nav aria-label="ショートカットメニュー" style={{ padding: '24px 20px 4px', display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', rowGap: 20 }}>
            {QUICK_MENU.map((item) => (
                <a key={item.key} {...linkTo(go, item.path)} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, color: SEED.color.gray900, textDecoration: 'none', minWidth: 0 }}>
                    <span style={{ position: 'relative', width: 60, height: 60, borderRadius: SEED.radius.medium, background: SEED.color.gray50, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <img src={item.icon} alt="" width={42} height={42} style={{ width: 42, height: 42, display: 'block' }} />
                        {item.isNew && (
                            <span aria-label="新着" style={{ position: 'absolute', right: -6, top: -6, width: 22, height: 22, borderRadius: 9999, background: SEED.color.primary, color: SEED.color.onPrimary, fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', border: `2px solid ${SEED.color.gray00}`, boxSizing: 'border-box' }}>N</span>
                        )}
                    </span>
                    <span style={{ maxWidth: '100%', fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.label}</span>
                </a>
            ))}
        </nav>
    );
}

/** 「今が旬のモンゴルツアー」: area chips over a swipeable row of tours. */
export function SeasonToursMobile({ products, categories }: { products: HomeProduct[]; categories: Category[] }) {
    const [tab, setTab] = useState('rec');
    const chips = categoryChips(products, categories);
    const current = chips.find((c) => c.id === tab);
    const list = current ? current.list : byPick(products);
    return (
        <section aria-label="今が旬のモンゴルツアー" style={{ paddingTop: 40, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Head icon={HI.trophy} image={HEAD_IMG.trophy} title="今が旬のモンゴルツアー" more={current ? categoryPath(current.id) : '/products'} />
            <Chips>
                <SeedChip on={!current} onClick={() => setTab('rec')}>おすすめ {products.length}</SeedChip>
                {chips.map((c) => (
                    <SeedChip key={c.id} on={c.id === current?.id} onClick={() => setTab(c.id)}>{c.label} {c.list.length}</SeedChip>
                ))}
            </Chips>
            {list.length > 0 ? <TourRow list={list.slice(0, 10)} width={232} /> : <p style={{ margin: 0, padding: '0 20px', fontSize: 14, color: SEED.color.gray600 }}>現在、掲載中のツアーはありません。</p>}
        </section>
    );
}

/** 「テーマで選ぶ旅」: a photo banner per area followed by its tours. */
export function ThemesMobile({ products, categories }: { products: HomeProduct[]; categories: Category[] }) {
    const go = useGo();
    const themes = themeBlocks(products, categories);
    if (themes.length === 0) return null;
    return (
        <section aria-label="テーマで選ぶ旅" style={{ paddingTop: 44, display: 'flex', flexDirection: 'column', gap: 32 }}>
            {themes.map((t) => (
                <div key={t.id} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <a {...linkTo(go, t.path)} style={{ position: 'relative', display: 'block', margin: '0 20px', height: 150, borderRadius: SEED.radius.medium, overflow: 'hidden', textDecoration: 'none', background: SEED.color.gray100 }}>
                        <MPhoto src={t.img} alt={`${t.title}｜モンゴル旅行`} sizes="(max-width: 480px) 90vw, 440px" />
                        <span style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0) 75%)' }} />
                        <span style={{ position: 'absolute', left: 18, right: 18, top: 0, bottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 4, color: SEED.color.gray00 }}>
                            <span style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.35 }}>{t.title}</span>
                            {t.sub && <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.9)' }}>{t.sub}</span>}
                        </span>
                    </a>
                    <TourRow list={t.products.slice(0, 10)} width={208} />
                </div>
            ))}
        </section>
    );
}

/** 「特典のご案内」 band with a round photo and a small pager. */
export function BenefitBandMobile() {
    const go = useGo();
    const { bands, isLoading } = useBenefitBands();
    const [i, setI] = useState(0);
    const n = bands.length;
    const b = bands[i % n];
    const step = (d: number) => setI((v) => (v + d + n) % n);
    // Empty band of the same height until the admin's event banners arrive (no fallback flash).
    if (isLoading) return <section aria-hidden="true" style={{ marginTop: 44, background: SEED.color.mint50, minHeight: 128 }} />;
    return (
        <section aria-roledescription="carousel" aria-label="特典のご案内" style={{ marginTop: 44, background: SEED.color.mint50, padding: '22px 20px', display: 'flex', alignItems: 'center', gap: 14 }}>
            <a {...linkTo(go, b.path)} style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6, textDecoration: 'none' }}>
                <span style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.4, color: SEED.color.gray900, whiteSpace: 'pre-line' }}>{b.title}</span>
                {b.tags && <span style={{ fontSize: 12, color: SEED.color.gray700 }}>{b.tags}</span>}
            </a>
            <div style={{ position: 'relative', flex: 'none' }}>
                <span style={{ position: 'relative', display: 'block', width: 84, height: 84, borderRadius: 9999, overflow: 'hidden', border: `3px solid ${SEED.color.gray00}`, boxSizing: 'border-box', background: SEED.color.gray100 }}>
                    <MPhoto src={b.img} sizes="84px" />
                </span>
                {n > 1 && (
                    <div style={{ position: 'absolute', right: -6, bottom: -8, display: 'flex', alignItems: 'center', height: 24, borderRadius: 9999, background: 'rgba(33,33,36,0.6)' }}>
                        <button type="button" aria-label="前の特典" onClick={() => step(-1)} style={{ width: 24, height: 24, border: 'none', background: 'transparent', color: SEED.color.gray00, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, cursor: 'pointer' }}>
                            <SIcon d={HI.prev} size={12} width={2.2} />
                        </button>
                        <span style={{ fontSize: 11, fontWeight: 700, color: SEED.color.gray00 }}>{(i % n) + 1}|{n}</span>
                        <button type="button" aria-label="次の特典" onClick={() => step(1)} style={{ width: 24, height: 24, border: 'none', background: 'transparent', color: SEED.color.gray00, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, cursor: 'pointer' }}>
                            <SIcon d={HI.next} size={12} width={2.2} />
                        </button>
                    </div>
                )}
            </div>
        </section>
    );
}

/** 「今月のおすすめ PICK」: theme chips over collage cards. */
export function PickMobile({ products, categories }: { products: HomeProduct[]; categories: Category[] }) {
    const go = useGo();
    const picks = pickProducts(products);
    const chips = categoryChips(picks, categories);
    const [tab, setTab] = useState('all');
    const current = chips.find((c) => c.id === tab);
    const list = current ? current.list : picks;
    if (picks.length === 0) return null;
    return (
        <section aria-label="今月のおすすめ PICK" style={{ background: SEED.color.gray50, padding: '40px 0 36px', display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Head icon={HI.pin} image={HEAD_IMG.pick} title="今月のおすすめ PICK" sub="今シーズンおすすめのモンゴル旅行" />
            {chips.length > 1 && (
                <Chips>
                    <SeedChip on={!current} onClick={() => setTab('all')}>すべて</SeedChip>
                    {chips.map((c) => <SeedChip key={c.id} on={c.id === current?.id} onClick={() => setTab(c.id)}>{c.label}</SeedChip>)}
                </Chips>
            )}
            <div className="sh-hscroll" style={{ ...ROW, gap: 16, alignItems: 'flex-start' }}>
                {list.map((p) => (
                    <a key={p.id} {...linkTo(go, productPath(p.id))} style={{ flex: '0 0 280px', display: 'flex', flexDirection: 'column', gap: 6, color: SEED.color.gray900, textDecoration: 'none' }}>
                        <span style={{ position: 'relative', display: 'block', marginBottom: 8, borderRadius: SEED.radius.medium, overflow: 'hidden' }}>
                            <SeedCollage imgs={collage(p)} height={170} gap={6} alt={`${p.name}｜モンゴルツアー`} sizes="140px" />
                            <TourBadge p={p} />
                        </span>
                        <TourCardInfo p={p} size="m" />
                    </a>
                ))}
            </div>
        </section>
    );
}

/** 「信頼できる旅の口コミ、REAL VIEW」: review cards with the traveller's photo. */
export function ReviewsMobile({ reviews, products }: { reviews: HomeReview[]; products: HomeProduct[] }) {
    const go = useGo();
    const list = reviews.filter((r) => r.content).slice(0, 8);
    if (list.length === 0) return null;
    const photo = (r: HomeReview) => r.images.find(isUsableImage) || firstImage(products.find((p) => p.id === r.productId));
    return (
        <section aria-label="口コミ" style={{ paddingTop: 44, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Head icon={HI.review} image={HEAD_IMG.review} title="信頼できる旅の口コミ、REAL VIEW" sub="実際に旅したお客様の、リアルな口コミです" more="/reviews" circle />
            <div className="sh-hscroll" style={{ ...ROW, gap: 12 }}>
                {list.map((r) => (
                    <a key={r.id} {...linkTo(go, '/reviews')} style={{ flex: '0 0 240px', display: 'flex', flexDirection: 'column', border: `1px solid ${SEED.color.gray200}`, borderRadius: SEED.radius.medium, overflow: 'hidden', background: SEED.color.gray00, textDecoration: 'none', color: SEED.color.gray900 }}>
                        <span style={{ position: 'relative', display: 'block', aspectRatio: '4 / 3', background: SEED.color.gray100 }}>
                            <MPhoto src={photo(r)} alt="" sizes="240px" />
                        </span>
                        <span style={{ flex: '1 1 auto', display: 'flex', flexDirection: 'column', gap: 8, padding: 12 }}>
                            <SeedStars rating={r.rating} />
                            <span style={{ fontSize: 13, lineHeight: 1.5, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden', minHeight: 58 }}>{r.content}</span>
                            <span style={{ marginTop: 'auto', paddingTop: 10, borderTop: `1px solid ${SEED.color.gray200}`, display: 'flex', flexDirection: 'column', gap: 2 }}>
                                <span style={{ fontSize: 12, color: SEED.color.gray700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.productName}</span>
                                {r.author && <span style={{ fontSize: 11, color: SEED.color.gray600 }}>{r.author}さん</span>}
                            </span>
                        </span>
                    </a>
                ))}
            </div>
        </section>
    );
}

/** 「モンゴル旅行マガジン」: tall story cards with a tinted foot. */
export function MagazineMobile({ magazines }: { magazines: HomeData['magazines'] }) {
    const go = useGo();
    const list = magazines.filter((m) => m.isActive && m.title).slice(0, 8);
    if (list.length === 0) return null;
    return (
        <section aria-label="旅行マガジン" style={{ padding: '44px 0 8px', display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Head icon={HI.book} image={HEAD_IMG.magazine} title="モンゴル旅行マガジン" sub="出発前に知っておきたい、モンゴル旅のお役立ち情報" more="/travel-guide" />
            <div className="sh-hscroll" style={{ ...ROW, gap: 12 }}>
                {list.map((m, k) => {
                    const tint = MAG_TINTS[k % MAG_TINTS.length];
                    return (
                        <a key={m.id} {...linkTo(go, `/travel-guide/${m.id}`)} style={{ position: 'relative', flex: '0 0 240px', height: 320, borderRadius: SEED.radius.medium, overflow: 'hidden', display: 'block', textDecoration: 'none', background: SEED.color.gray900 }}>
                            <MPhoto src={m.image} alt="" sizes="240px" />
                            <span style={{ position: 'absolute', inset: 0, background: `linear-gradient(180deg, rgba(${tint},0) 40%, rgba(${tint},0.85) 62%, rgb(${tint}) 76%)` }} />
                            <span style={{ position: 'absolute', left: 20, right: 20, bottom: 24, display: 'flex', flexDirection: 'column', gap: 6, color: SEED.color.gray00 }}>
                                {m.category && <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.88)' }}>{m.category}</span>}
                                <span style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{cleanTitle(m.title)}</span>
                            </span>
                        </a>
                    );
                })}
            </div>
        </section>
    );
}
