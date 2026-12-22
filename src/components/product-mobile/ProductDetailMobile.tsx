import { useEffect, useState, type CSSProperties } from 'react';
import { useWishlist } from '../../hooks/useWishlist';
import { LINE_URL, SI } from '../common-shell/seed';
import { SIcon } from '../common-shell/ShellIcons';
import { cleanTitle } from '../desktop-primitives/mwTokens';
import { PRICE_ON_REQUEST, hasPrice, seedPrice } from '../home-seed/seedHome';
import { MobileShell } from '../mobile/MobileShell';
import { useMobileShell } from '../mobile/mobileShellContext';
import { MPhoto } from '../mobile/mobileUi';
import { PhotoOverlay } from '../product/detail/DetailParts';
import { TourItinerary } from '../product/detail/TourItinerary';
import { tourImageAlt, useTourPricing, type TourDetailViewProps, type TourPricing } from '../product/detail/productDetailData';
import {
    DetailCollapse, FactList, FaqSection, HeartIcon, IncludedAccordion, IntroText, NoticeSection, PayLegend, PeopleStepper, PriceTable, ReviewSection,
    SectionTitle, TitleBadges, TocBar, TourRow,
} from '../tour-detail-seed/TourDetailParts';
import { DETAIL_CSS, payPlan, priceRow, useTourDetailView } from '../tour-detail-seed/tourDetailSeed';
import { BoxButton, SEED } from '../../design-system';

/** Table of contents row height (46px tabs + 8px gray top border + 1px line). */
const TOC_H = 55;
/** The bottom bar slides in once the visitor scrolls past the gallery and title. */
const BAR_AFTER = 380;

const barBtn: CSSProperties = { width: 44, height: 44, border: 0, borderRadius: '50%', background: 'transparent', color: SEED.color.gray900, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 };

/**
 * Mobile tour detail (Claude Design 「홈·공통」 TourDetailMobile).
 * Owns the shell because the bottom bar's sheet shares the headcount with the price table.
 */
export function ProductDetailMobile(props: TourDetailViewProps) {
    const { product, onBook, onShare } = props;
    const pricing = useTourPricing(product);
    const wishlist = useWishlist();
    const fav = wishlist.has(product.id);
    const toggleFav = () => wishlist.toggle(product);
    const [copied, setCopied] = useState(false);

    // A tour opened from another tour's page starts at the top.
    useEffect(() => {
        window.scrollTo(0, 0);
    }, []);

    const share = async () => {
        if ((await onShare()) === 'copied') setCopied(true);
    };

    return (
        <MobileShell
            title={copied ? 'リンクをコピーしました' : 'ツアー詳細'}
            connect
            barActions={(
                <>
                    <button type="button" onClick={share} aria-label="シェア" style={barBtn}>
                        <SIcon d={SI.share} size={22} width={1.6} />
                    </button>
                    <button type="button" onClick={toggleFav} aria-pressed={fav} aria-label={fav ? 'お気に入りから外す' : 'お気に入りに追加'} style={barBtn}>
                        <HeartIcon on={fav} />
                    </button>
                </>
            )}
            bottomBar={<BookBar pricing={pricing} fav={fav} onFav={toggleFav} onBook={onBook} />}
        >
            <TourDetailBody {...props} pricing={pricing} />
        </MobileShell>
    );
}

function TourDetailBody({ product, reviews, pricing }: TourDetailViewProps & { pricing: TourPricing }) {
    const { stickyTop } = useMobileShell();
    const v = useTourDetailView(product, reviews, pricing, stickyTop + TOC_H + 12);
    const [photosOpen, setPhotosOpen] = useState(false);
    const title = cleanTitle(product.name) || product.name;
    const pad: CSSProperties = { padding: '32px 20px 0' };

    return (
        <div lang="ja" style={{ paddingBottom: 40 }}>
            <style>{DETAIL_CSS}</style>
            <Gallery images={v.gallery} name={product.name} onOpenAll={() => setPhotosOpen(true)} />

            <div style={{ padding: '20px 20px 0', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <TitleBadges product={product} categories={v.categories} />
                <h1 style={{ margin: 0, fontSize: 21, fontWeight: 700, lineHeight: 1.4, color: SEED.color.gray900 }}>{title}</h1>
            </div>
            <FactList facts={v.facts} />

            {/* A spacer, not a wrapper: the bar must stay a child of the page column to stick. */}
            <div aria-hidden="true" style={{ height: 24 }} />
            <TocBar tabs={v.tabs} active={v.active} onPick={v.goTab} top={stickyTop} />

            <section style={{ padding: '28px 20px 0' }}>
                <SectionTitle id="td-about" title="ツアー紹介" />
                <IntroText product={product} />
            </section>

            {v.flags.hasDetail && (
                <section style={{ paddingTop: 32 }}>
                    <SectionTitle id="td-detail" title="詳細情報" style={{ margin: '0 20px 14px' }} />
                    <DetailCollapse product={product} open={v.detailOpen} onToggle={v.toggleDetail} />
                </section>
            )}

            {v.flags.hasItinerary && !v.flags.itineraryInDesign && (
                <section style={pad}>
                    <SectionTitle id="td-plan" title="日程" />
                    <TourItinerary product={product} compact />
                </section>
            )}

            {v.flags.hasIncluded && (
                <section style={pad}>
                    <IncludedAccordion product={product} />
                </section>
            )}

            {v.rows.length > 0 && (
                <section style={pad}>
                    <SectionTitle id="td-price" title="ツアー料金" sub={pricing.groupSaves ? '人数が多いほど、お一人様の料金がお得になります。' : undefined} />
                    <PriceTable rows={v.rows} people={pricing.people} onPick={pricing.setPeople} />
                    <PayLegend />
                </section>
            )}

            <section style={pad}>
                <SectionTitle id="td-rev" title="口コミ" />
                <ReviewSection summary={v.summary} />
            </section>

            <section style={pad}>
                <NoticeSection notices={v.notices} />
            </section>

            <section style={pad}>
                <FaqSection items={v.faq} />
            </section>

            <TourRow title={v.similar.title} items={v.similar.items} isFav={v.isFav} onFav={v.onFav} />
            <TourRow title="最近見たツアー" items={v.recent} isFav={v.isFav} onFav={v.onFav} />

            {photosOpen && <PhotoOverlay title={title} images={v.gallery} onClose={() => setPhotosOpen(false)} />}
        </div>
    );
}

/** Full-width swipe gallery with the 「1 / N」 counter; a tap opens every photo. */
function Gallery({ images, name, onOpenAll }: { images: string[]; name: string; onOpenAll: () => void }) {
    const [index, setIndex] = useState(0);

    if (images.length === 0) {
        return <div style={{ height: 240, background: SEED.color.gray100, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, color: SEED.color.gray600 }}>写真は準備中です</div>;
    }

    return (
        <div role="region" aria-roledescription="carousel" aria-label="ツアー写真" style={{ position: 'relative', background: SEED.color.gray100 }}>
            <div
                data-noscroll=""
                className="sh-hscroll"
                onScroll={(e) => {
                    const el = e.currentTarget;
                    const i = Math.round(el.scrollLeft / (el.clientWidth || 1));
                    if (i !== index) setIndex(i);
                }}
                style={{ display: 'flex', overflowX: 'auto', scrollSnapType: 'x mandatory' }}
            >
                {images.map((img, i) => (
                    <button
                        key={i}
                        type="button"
                        onClick={onOpenAll}
                        aria-label={`写真${i + 1}を見る`}
                        style={{ position: 'relative', flex: '0 0 100%', aspectRatio: '390 / 292', padding: 0, border: 0, background: SEED.color.gray100, scrollSnapAlign: 'start', cursor: 'zoom-in' }}
                    >
                        <MPhoto src={img} alt={tourImageAlt(name, i)} eager={i === 0} priority={i === 0} sizes="100vw" />
                    </button>
                ))}
            </div>
            <span aria-live="polite" style={{ position: 'absolute', right: 12, bottom: 12, height: 24, padding: '0 10px', borderRadius: 9999, background: 'rgba(0,0,0,0.55)', color: SEED.color.gray00, fontSize: 12, fontWeight: 400, display: 'flex', alignItems: 'center', fontVariantNumeric: 'tabular-nums', pointerEvents: 'none' }}>
                {Math.min(index, images.length - 1) + 1} / {images.length}
            </span>
        </div>
    );
}

/**
 * Bottom bar: LINE, お気に入り and 予約する; the tab above it opens the headcount / deposit sheet.
 * It appears once the visitor has scrolled past the top of the page.
 */
function BookBar({ pricing, fav, onFav, onBook }: { pricing: TourPricing; fav: boolean; onFav: () => void; onBook: () => void }) {
    const [shown, setShown] = useState(false);
    const [sheet, setSheet] = useState(false);
    const [tip, setTip] = useState(false);
    const [seen, setSeen] = useState(false);
    const plan = payPlan(pricing);
    const rows = pricing.options.map(priceRow);
    const maxPeople = rows.length ? Math.max(...rows.map((r) => r.people)) : 0;

    useEffect(() => {
        const read = () => setShown(window.scrollY > BAR_AFTER);
        read();
        window.addEventListener('scroll', read, { passive: true });
        return () => window.removeEventListener('scroll', read);
    }, []);

    /** 금액을 아직 정하지 않은 상품 — 인원 · 금액 시트를 빼고 무료 견적 버튼만 */
    const priced = hasPrice(plan.per);
    const visible = shown || sheet;
    const round48: CSSProperties = { flex: 'none', width: 48, height: 48, boxSizing: 'border-box', borderRadius: 9999, border: `1px solid ${SEED.color.gray200}`, background: SEED.color.gray00, color: SEED.color.gray900, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, cursor: 'pointer' };

    return (
        <div
            inert={!visible}
            aria-hidden={!visible}
            style={{ position: 'sticky', bottom: 0, zIndex: 30, transform: visible ? 'none' : 'translateY(100%)', opacity: visible ? 1 : 0, transition: 'transform 0.3s ease, opacity 0.3s ease', marginTop: -1 }}
        >
            {priced && <div style={{ display: 'flex', justifyContent: 'center', marginBottom: -1, position: 'relative', zIndex: 2 }}>
                <button
                    type="button"
                    onClick={() => setSheet(!sheet)}
                    aria-expanded={sheet}
                    aria-label={sheet ? '予約人数・金額を閉じる' : '予約人数・金額を見る'}
                    style={{ width: 56, height: 20, padding: 0, border: `1px solid ${SEED.color.gray200}`, borderBottom: 'none', borderRadius: '8px 8px 0 0', background: SEED.color.gray00, color: SEED.color.gray600, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                >
                    <SIcon d={sheet ? SI.chevronDown : SI.chevronUp} size={16} width={2} />
                </button>
            </div>}
            <div data-mw-overlay={sheet ? '' : undefined} style={{ background: SEED.color.gray00, borderTop: `1px solid ${SEED.color.gray200}` }}>
                {!priced && <p style={{ margin: 0, padding: '10px 16px 0', textAlign: 'center', fontSize: 12, color: SEED.color.gray600 }}>{PRICE_ON_REQUEST}</p>}
                {sheet && priced && (
                    <div style={{ padding: '18px 20px 4px' }}>
                        <p style={{ margin: '0 0 14px', fontSize: 15, fontWeight: 700, color: SEED.color.gray900 }}>予約人数</p>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                            <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                <span style={{ fontSize: 12, color: SEED.color.gray600 }}>大人 · {pricing.people}名でご参加時のお一人様</span>
                                <strong style={{ fontSize: 18, color: SEED.color.gray900, fontVariantNumeric: 'tabular-nums' }}>{seedPrice(plan.per)}</strong>
                            </span>
                            {rows.length > 0 && <PeopleStepper people={pricing.people} canDec={pricing.canDec} canInc={pricing.canInc} dec={pricing.dec} inc={pricing.inc} round />}
                        </div>

                        {rows.length > 1 && (
                            <div style={{ position: 'relative', marginTop: 10 }}>
                                <button
                                    type="button"
                                    className={seen ? undefined : 'td-hint'}
                                    onClick={() => {
                                        setTip(!tip);
                                        setSeen(true);
                                    }}
                                    aria-expanded={tip}
                                    style={{ height: 28, padding: '0 10px', borderRadius: 9999, border: `1px solid ${SEED.color.gray200}`, background: SEED.color.gray00, fontFamily: 'inherit', fontSize: 12, fontWeight: 700, color: SEED.color.gray700, display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}
                                >
                                    <SIcon d="M5 19V9M10 19V5M15 19v-7M20 19v-4" size={13} width={2} />
                                    人数別の料金
                                </button>
                                {tip && (
                                    <div role="dialog" aria-label="人数別のお一人様料金" style={{ position: 'absolute', left: 0, bottom: 36, zIndex: 5, width: 260, padding: '14px 14px 10px', boxSizing: 'border-box', borderRadius: 8, background: SEED.color.gray00, border: `1px solid ${SEED.color.gray200}`, boxShadow: '0 12px 28px rgba(0,0,0,0.14)' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                                            <strong style={{ fontSize: 13, color: SEED.color.gray900 }}>人数別のお一人様料金</strong>
                                            <button type="button" aria-label="閉じる" onClick={() => setTip(false)} style={{ width: 28, height: 28, marginRight: -6, border: 'none', background: 'transparent', color: SEED.color.gray500, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}>
                                                <SIcon d={SI.close} size={16} width={1.8} />
                                            </button>
                                        </div>
                                        {rows.map((r) => {
                                            const on = r.people === pricing.people;
                                            const text: CSSProperties = { fontSize: 13, fontWeight: on ? 700 : 400, color: on ? SEED.color.mint700 : SEED.color.gray700, fontVariantNumeric: 'tabular-nums' };
                                            return (
                                                <button
                                                    key={r.people}
                                                    type="button"
                                                    onClick={() => pricing.setPeople(r.people)}
                                                    aria-pressed={on}
                                                    style={{ width: '100%', height: 34, padding: '0 8px', margin: '0 -8px', boxSizing: 'content-box', border: 'none', borderRadius: 8, background: on ? SEED.color.mint50 : 'transparent', fontFamily: 'inherit', display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
                                                >
                                                    <span style={text}>{r.people}名</span>
                                                    <span style={text}>{seedPrice(r.per)}</span>
                                                </button>
                                            );
                                        })}
                                        {maxPeople > 0 && (
                                            <p style={{ margin: '6px 0 0', paddingTop: 8, borderTop: `1px solid ${SEED.color.gray100}`, fontSize: 11, color: SEED.color.gray500 }}>
                                                {maxPeople + 1}名様以上は、オーダーメイドのお見積もりでご相談ください。
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        <div style={{ marginTop: 16, paddingTop: 16, borderTop: `1px solid ${SEED.color.gray100}` }}>
                            {plan.depTotal > 0 ? (
                                <>
                                    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
                                        <span style={{ fontSize: 15, fontWeight: 700, color: SEED.color.gray900 }}>今お支払いいただく予約金（1組）</span>
                                        <strong style={{ fontSize: 22, color: SEED.color.mint600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{seedPrice(plan.depTotal)}</strong>
                                    </div>
                                    <div style={{ marginTop: 12, padding: '12px 14px', borderRadius: 8, background: SEED.color.gray50, display: 'flex', flexDirection: 'column', gap: 6 }}>
                                        <SheetLine label="旅行代金の合計" value={seedPrice(plan.total)} />
                                        <SheetLine label="残金 · 現地で日本円の現金払い" value={seedPrice(plan.balTotal)} />
                                    </div>
                                </>
                            ) : (
                                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
                                    <span style={{ fontSize: 15, fontWeight: 700, color: SEED.color.gray900 }}>旅行代金の合計</span>
                                    <strong style={{ fontSize: 22, color: SEED.color.gray900, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{seedPrice(plan.total)}</strong>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                <div style={{ padding: '10px 16px calc(14px + env(safe-area-inset-bottom))', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <a href={LINE_URL} target="_blank" rel="noopener noreferrer" aria-label="LINEで相談" style={{ ...round48, textDecoration: 'none' }}>
                        <span aria-hidden="true" style={{ width: 26, height: 26, borderRadius: 8, background: '#06C755', color: SEED.color.gray00, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <SIcon d={SI.line} size={16} width={1.8} style={{ fill: 'currentColor' }} />
                        </span>
                    </a>
                    <button type="button" onClick={onFav} aria-pressed={fav} aria-label={fav ? 'お気に入りから外す' : 'お気に入りに追加'} style={round48}>
                        <HeartIcon on={fav} />
                    </button>
                    <BoxButton size="large" onClick={onBook} style={{ flex: '1 1 auto', minWidth: 0 }}>
                        {priced ? '予約する' : '無料で見積もりを依頼'}
                    </BoxButton>
                </div>
            </div>
        </div>
    );
}

function SheetLine({ label, value }: { label: string; value: string }) {
    return (
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 13 }}>
            <span style={{ color: SEED.color.gray600 }}>{label}</span>
            <span style={{ color: SEED.color.gray800, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{value}</span>
        </div>
    );
}

/** Loading placeholder in the shape of the screen. */
export function ProductDetailMobileSkeleton() {
    const bar = (w: string | number, h: number, r = 6): CSSProperties => ({ width: w, height: h, borderRadius: r, background: SEED.color.gray100, flexShrink: 0 });
    return (
        <div aria-busy="true" aria-label="読み込み中" style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingBottom: 40 }}>
            <span style={{ aspectRatio: '390 / 292', background: SEED.color.gray100 }} />
            <div style={{ padding: '8px 20px 0', display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', gap: 6 }}>
                    <span style={bar(56, 24)} />
                    <span style={bar(84, 24)} />
                    <span style={bar(56, 24)} />
                </div>
                <span style={bar('88%', 24)} />
                <span style={bar('56%', 24)} />
                <span style={bar('100%', 80, 10)} />
                <span style={bar('100%', 15)} />
                <span style={bar('92%', 15)} />
                <span style={bar('70%', 15)} />
            </div>
        </div>
    );
}
