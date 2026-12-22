import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { SI } from '../common-shell/seed';
import { SIcon } from '../common-shell/ShellIcons';
import { MW_STICKY_TOP, cleanTitle } from '../desktop-primitives/mwTokens';
import { linkTo, useGo } from '../home-mobile/homeMobileData';
import { SeedRoundButton } from '../home-seed/SeedParts';
import { PRICE_ON_REQUEST, hasPrice, seedPrice } from '../home-seed/seedHome';
import { MPhoto } from '../mobile/mobileUi';
import { PhotoOverlay } from '../product/detail/DetailParts';
import { TourItinerary } from '../product/detail/TourItinerary';
import { openConsult, tourImageAlt, useTourPricing, type TourDetailViewProps, type TourPricing } from '../product/detail/productDetailData';
import {
    DetailCollapse, FactList, FaqSection, HeartIcon, IncludedAccordion, IntroText, NoticeSection, PayLegend, PeopleStepper, PriceTable, ReviewSection,
    SectionTitle, TitleBadges, TocBar, TourRow,
} from '../tour-detail-seed/TourDetailParts';
import { DETAIL_CSS, PC_TOC_H, useTourDetailView, type PayPlan, type PriceRow } from '../tour-detail-seed/tourDetailSeed';
import { BoxButton, SEED } from '../../design-system';

/** Where a section heading lands under the sticky nav row + table of contents. */
const SECTION_OFFSET = MW_STICKY_TOP + PC_TOC_H + 16;
const ASIDE_TOP = MW_STICKY_TOP + PC_TOC_H + 24;
const INFO = 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5.5M12 7.5h.01';

/** PC tour detail (Claude Design 「홈·공통」 TourDetail). */
export function ProductDetailDesktop({ product, reviews, onBook, onShare }: TourDetailViewProps) {
    const go = useGo();
    const pricing = useTourPricing(product);
    const v = useTourDetailView(product, reviews, pricing, SECTION_OFFSET);
    const [photosOpen, setPhotosOpen] = useState(false);
    const [copied, setCopied] = useState(false);
    const title = cleanTitle(product.name) || product.name;

    // A tour opened from another tour's page starts at the top.
    useEffect(() => {
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }, []);

    const share = async () => {
        if ((await onShare()) === 'copied') setCopied(true);
    };
    const pill: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 6, height: 40, padding: '0 14px', border: `1px solid ${SEED.color.gray300}`, borderRadius: 9999, background: SEED.color.gray00, color: SEED.color.gray900, fontFamily: 'inherit', fontSize: 14, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' };

    return (
        <div lang="ja" style={{ background: SEED.color.gray00, color: SEED.color.gray900, fontFamily: SEED.font }}>
            <style>{DETAIL_CSS}</style>
            <div style={{ maxWidth: 1120, margin: '0 auto', padding: '24px 32px 96px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 24 }}>
                <nav aria-label="現在地" style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, fontSize: 13, color: SEED.color.gray600, whiteSpace: 'nowrap' }}>
                    <a {...linkTo(go, '/')} style={{ color: SEED.color.gray600, textDecoration: 'none' }}>ホーム</a>
                    <span aria-hidden="true">/</span>
                    <a {...linkTo(go, '/products')} style={{ color: SEED.color.gray600, textDecoration: 'none' }}>ツアー一覧</a>
                    <span aria-hidden="true">/</span>
                    <span aria-current="page" style={{ color: SEED.color.gray900, overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</span>
                </nav>

                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 }}>
                    <div style={{ flex: '1 1 520px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
                        <TitleBadges product={product} categories={v.categories} pc />
                        <h1 style={{ margin: 0, fontSize: 32, fontWeight: 700, lineHeight: 1.3, color: SEED.color.gray900 }}>{title}</h1>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                        <button type="button" onClick={v.toggleFav} aria-pressed={v.fav} style={pill}>
                            <HeartIcon on={v.fav} size={18} />
                            {v.fav ? 'お気に入り済み' : 'お気に入りに追加'}
                        </button>
                        <button type="button" onClick={share} style={pill}>
                            <SIcon d={SI.share} size={18} width={1.6} />
                            {copied ? 'リンクをコピーしました' : 'シェア'}
                        </button>
                    </div>
                </div>

                <Gallery images={v.gallery} name={product.name} onOpenAll={() => setPhotosOpen(true)} />
                <FactList facts={v.facts} pc />
                <TocBar tabs={v.tabs} active={v.active} onPick={v.goTab} top={MW_STICKY_TOP} pc />

                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: '40px 48px', paddingTop: 16 }}>
                    {/* 520px (not the design's 560) keeps the booking card beside the content down to a 1024px window. */}
                    <div style={{ flex: '999 1 520px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 56 }}>
                        <section>
                            <SectionTitle id="td-about" title="ツアー紹介" pc />
                            <IntroText product={product} pc />
                        </section>

                        {v.flags.hasDetail && (
                            <section>
                                <SectionTitle id="td-detail" title="詳細情報" pc />
                                <DetailCollapse product={product} pc open={v.detailOpen} onToggle={v.toggleDetail} />
                            </section>
                        )}

                        {v.flags.hasItinerary && !v.flags.itineraryInDesign && (
                            <section>
                                <SectionTitle id="td-plan" title="日程" pc />
                                <TourItinerary product={product} />
                            </section>
                        )}

                        {v.flags.hasIncluded && (
                            <section>
                                <IncludedAccordion product={product} pc />
                            </section>
                        )}

                        {v.rows.length > 0 && (
                            <section>
                                <SectionTitle
                                    id="td-price"
                                    title="ツアー料金"
                                    sub={`${pricing.groupSaves ? '人数が多いほど、お一人様の料金がお得になります。' : ''}人数を選ぶと、右側の料金にすぐ反映されます。予約金は人数にかかわらず1組¥20,000です。`}
                                    pc
                                />
                                <PriceTable rows={v.rows} people={pricing.people} onPick={pricing.setPeople} pc />
                                <PayLegend pc />
                            </section>
                        )}

                        <section>
                            <SectionTitle id="td-rev" title="口コミ" pc style={{ marginBottom: 20 }} />
                            <ReviewSection summary={v.summary} pc />
                        </section>

                        <section>
                            <NoticeSection notices={v.notices} pc />
                        </section>

                        <section>
                            <FaqSection items={v.faq} pc />
                        </section>
                    </div>

                    <BookingAside pricing={pricing} plan={v.plan} rows={v.rows} onBook={onBook} />
                </div>

                {(v.similar.items.length > 0 || v.recent.length > 0) && (
                    <div style={{ marginTop: 56, paddingTop: 40, borderTop: `1px solid ${SEED.color.gray200}`, display: 'flex', flexDirection: 'column', gap: 48 }}>
                        <TourRow title={v.similar.title} items={v.similar.items} pc isFav={v.isFav} onFav={v.onFav} />
                        <TourRow title="最近見たツアー" items={v.recent} pc isFav={v.isFav} onFav={v.onFav} />
                    </div>
                )}
            </div>

            {photosOpen && <PhotoOverlay title={title} images={v.gallery} onClose={() => setPhotosOpen(false)} />}
        </div>
    );
}

// ───────────────────────── gallery ─────────────────────────

type Tile = { kind: 'big' | 'tall'; i: number } | { kind: 'pair'; i: number; j?: number };

/** The design's strip: a large photo, two stacked, a tall one — repeated for the rest of the photos. */
function tiles(n: number): Tile[] {
    const out: Tile[] = [];
    const cycle = ['big', 'pair', 'tall'] as const;
    for (let i = 0, k = 0; i < n; k++) {
        const kind = cycle[k % 3];
        if (kind === 'pair' && i + 1 < n) {
            out.push({ kind, i, j: i + 1 });
            i += 2;
        } else {
            out.push({ kind: kind === 'pair' ? 'big' : kind, i });
            i += 1;
        }
    }
    return out;
}

function Gallery({ images, name, onOpenAll }: { images: string[]; name: string; onOpenAll: () => void }) {
    const ref = useRef<HTMLDivElement>(null);
    const [edge, setEdge] = useState({ start: true, end: true });

    const read = useCallback(() => {
        const el = ref.current;
        if (el) setEdge({ start: el.scrollLeft <= 2, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 });
    }, []);

    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        read();
        const ro = new ResizeObserver(read);
        ro.observe(el);
        return () => ro.disconnect();
    }, [read, images.length]);

    if (images.length === 0) {
        return <div style={{ height: 320, borderRadius: 8, background: SEED.color.gray100, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, color: SEED.color.gray600 }}>写真は準備中です</div>;
    }

    const photo = (i: number, w: number, h: number) => (
        <button
            key={i}
            type="button"
            onClick={onOpenAll}
            aria-label={`写真${i + 1}を見る`}
            style={{ position: 'relative', flex: 'none', width: w, height: h, padding: 0, border: 'none', borderRadius: 8, overflow: 'hidden', background: SEED.color.gray100, cursor: 'zoom-in' }}
        >
            <MPhoto src={images[i]} alt={tourImageAlt(name, i)} eager={i === 0} priority={i === 0} sizes={`${w}px`} />
        </button>
    );

    return (
        <div role="region" aria-label="ツアー写真" style={{ position: 'relative', marginRight: -32 }}>
            <div ref={ref} onScroll={read} className="sh-hscroll" style={{ display: 'flex', gap: 4, height: 460, overflowX: 'auto', borderRadius: '8px 0 0 8px' }}>
                {tiles(images.length).map((t) =>
                    t.kind === 'pair' ? (
                        <div key={`p${t.i}`} style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 4 }}>
                            {photo(t.i, 228, 228)}
                            {t.j !== undefined && photo(t.j, 228, 228)}
                        </div>
                    ) : (
                        photo(t.i, t.kind === 'big' ? 460 : 392, 460)
                    ),
                )}
            </div>
            {!edge.start && (
                <SeedRoundButton dir="prev" label="前の写真" shadow onClick={() => ref.current?.scrollBy({ left: -464, behavior: 'smooth' })} style={{ position: 'absolute', top: '50%', left: 16, transform: 'translateY(-50%)' }} />
            )}
            {!edge.end && (
                <SeedRoundButton dir="next" label="次の写真" shadow onClick={() => ref.current?.scrollBy({ left: 464, behavior: 'smooth' })} style={{ position: 'absolute', top: '50%', right: 48, transform: 'translateY(-50%)' }} />
            )}
            <button
                type="button"
                onClick={onOpenAll}
                style={{ position: 'absolute', right: 48, bottom: 16, display: 'inline-flex', alignItems: 'center', gap: 6, height: 40, padding: '0 14px', border: 'none', borderRadius: 8, background: SEED.color.gray00, color: SEED.color.gray900, fontFamily: 'inherit', fontSize: 14, fontWeight: 700, cursor: 'pointer', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' }}
            >
                <SIcon d="M4 5h16v14H4zM4 15l5-5 4 4 3-3 4 4" size={18} width={1.6} />
                写真をすべて見る（{images.length}）
            </button>
        </div>
    );
}

// ───────────────────────── booking card ─────────────────────────

/** 人数別のお一人様料金: one bar per headcount tier; a row picks that headcount. */
function RatePopover({ rows, people, onPick, onClose, plan, groupSaves }: { rows: PriceRow[]; people: number; onPick: (n: number) => void; onClose: () => void; plan: PayPlan; groupSaves: boolean }) {
    const top = Math.max(...rows.map((r) => r.per), 1);
    return (
        <div role="dialog" aria-label="人数別の料金" style={{ position: 'absolute', left: -12, right: -12, top: 30, zIndex: 30, background: SEED.color.gray00, border: `1px solid ${SEED.color.gray200}`, borderRadius: 8, boxShadow: '0 16px 40px rgba(0,0,0,0.12)', padding: '18px 18px 16px' }}>
            <span aria-hidden="true" style={{ position: 'absolute', left: 66, top: -6, width: 10, height: 10, background: SEED.color.gray00, borderLeft: `1px solid ${SEED.color.gray200}`, borderTop: `1px solid ${SEED.color.gray200}`, transform: 'rotate(45deg)' }} />
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ fontSize: 15, fontWeight: 700, color: SEED.color.gray900 }}>人数別のお一人様料金</span>
                    {groupSaves && <span style={{ fontSize: 12, color: SEED.color.gray600 }}>一緒に行く人数が多いほどお得です</span>}
                </span>
                <button type="button" aria-label="閉じる" onClick={onClose} style={{ flex: 'none', width: 28, height: 28, margin: '-4px -6px 0 0', border: 'none', background: 'transparent', color: SEED.color.gray600, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}>
                    <SIcon d={SI.close} size={18} width={1.8} />
                </button>
            </div>
            <div role="radiogroup" aria-label="人数を選択" style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 4 }}>
                {rows.map((r) => {
                    const on = r.people === people;
                    return (
                        <button
                            key={r.people}
                            type="button"
                            role="radio"
                            aria-checked={on}
                            onClick={() => onPick(r.people)}
                            style={{ display: 'grid', gridTemplateColumns: '34px 1fr auto', alignItems: 'center', gap: 12, height: 38, padding: '0 10px', border: 'none', borderRadius: 8, background: on ? SEED.color.mint50 : 'transparent', fontFamily: 'inherit', cursor: 'pointer', textAlign: 'left' }}
                        >
                            <span style={{ fontSize: 13, fontWeight: on ? 700 : 400, color: SEED.color.gray900 }}>{r.people}名</span>
                            <span aria-hidden="true" style={{ height: 6, borderRadius: 9999, background: SEED.color.gray100, overflow: 'hidden' }}>
                                <span style={{ display: 'block', height: '100%', width: `${Math.round((r.per / top) * 100)}%`, borderRadius: 9999, background: on ? SEED.color.mint400 : SEED.color.gray300 }} />
                            </span>
                            <span style={{ fontSize: 14, fontWeight: 700, color: on ? SEED.color.mint700 : SEED.color.gray900, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{seedPrice(r.per)}</span>
                        </button>
                    );
                })}
            </div>
            {plan.depTotal > 0 && (
                <div style={{ marginTop: 14, padding: '12px 14px', borderRadius: 8, background: SEED.color.gray50, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, lineHeight: '18px', color: SEED.color.gray700 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <span><strong style={{ color: SEED.color.mint700 }}>予約金</strong> 1組 {seedPrice(plan.depTotal)}（人数にかかわらず）</span>
                        <span style={{ color: SEED.color.gray600 }}>PayPal · ご予約後にご案内</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <span><strong style={{ color: SEED.color.gray900 }}>残金</strong> 残りの金額</span>
                        <span style={{ color: SEED.color.gray600 }}>現地で日本円の現金</span>
                    </div>
                </div>
            )}
        </div>
    );
}

/** Right column: per-person price for the chosen headcount, the total and how it is paid. */
function BookingAside({ pricing, plan, rows, onBook }: { pricing: TourPricing; plan: PayPlan; rows: PriceRow[]; onBook: () => void }) {
    const asideRef = useRef<HTMLElement>(null);
    const [tip, setTip] = useState(false);
    const [seen, setSeen] = useState(false);
    const openTip = () => {
        setTip(true);
        setSeen(true);
    };

    // On short windows the card is taller than the space under the bars: stick it by its bottom edge instead.
    useEffect(() => {
        const el = asideRef.current;
        if (!el) return;
        const place = () => {
            el.style.top = `${Math.min(ASIDE_TOP, window.innerHeight - el.offsetHeight - 16)}px`;
        };
        place();
        const ro = new ResizeObserver(place);
        ro.observe(el);
        window.addEventListener('resize', place);
        return () => {
            ro.disconnect();
            window.removeEventListener('resize', place);
        };
    }, []);

    // 금액을 아직 정하지 않은 상품: 0円 대신 문의 안내와 무료 견적 버튼만
    if (!hasPrice(plan.per)) {
        return (
            <aside ref={asideRef} aria-label="お見積もり" style={{ flex: '0 0 360px', position: 'sticky', top: ASIDE_TOP }}>
                <div style={{ border: `1px solid ${SEED.color.gray200}`, borderRadius: 8, background: SEED.color.gray00, padding: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>
                    <span style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <span style={{ fontSize: 20, fontWeight: 700, lineHeight: 1.4, color: SEED.color.gray900 }}>{PRICE_ON_REQUEST}</span>
                        <span style={{ fontSize: 14, lineHeight: '22px', color: SEED.color.gray600 }}>ご希望の日程と人数をうかがい、無料でお見積もりをお作りします。</span>
                    </span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <BoxButton size="large" fullWidth onClick={onBook}>無料で見積もりを依頼する</BoxButton>
                        <BoxButton size="large" variant="tertiary" fullWidth onClick={openConsult}>無料で相談する</BoxButton>
                    </div>
                </div>
            </aside>
        );
    }

    const step = (n: number, on: boolean): CSSProperties => ({
        width: 20, height: 20, borderRadius: 9999, boxSizing: 'border-box', fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: on ? SEED.color.primary : SEED.color.gray00, border: on ? 'none' : `1.5px solid ${SEED.color.gray300}`, color: on ? SEED.color.onPrimary : SEED.color.gray700, gridRow: n === 1 ? undefined : undefined,
    });

    return (
        <aside ref={asideRef} aria-label="予約" style={{ flex: '0 0 360px', position: 'sticky', top: ASIDE_TOP }}>
            <div style={{ border: `1px solid ${SEED.color.gray200}`, borderRadius: 8, background: SEED.color.gray00, padding: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>
                <div onMouseLeave={() => setTip(false)} style={{ position: 'relative', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
                    {tip && rows.length > 1 && <RatePopover rows={rows} people={pricing.people} onPick={pricing.setPeople} onClose={() => setTip(false)} plan={plan} groupSaves={pricing.groupSaves} />}
                    <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, color: SEED.color.gray600 }}>
                            お一人様料金
                            {rows.length > 1 && (
                                <button
                                    type="button"
                                    className={seen ? undefined : 'td-hint'}
                                    aria-expanded={tip}
                                    onClick={() => (tip ? setTip(false) : openTip())}
                                    onMouseEnter={openTip}
                                    style={{ height: 22, padding: '0 6px', marginLeft: 2, border: 'none', borderRadius: 6, background: SEED.color.gray100, color: SEED.color.gray700, fontFamily: 'inherit', fontSize: 11, fontWeight: 400, display: 'inline-flex', alignItems: 'center', gap: 3, cursor: 'pointer' }}
                                >
                                    <SIcon d="M5 19V9M10 19V5M15 19v-7M20 19v-4" size={12} width={2} />
                                    人数別の料金
                                </button>
                            )}
                        </span>
                        <span style={{ fontSize: 26, fontWeight: 700, color: SEED.color.gray900, letterSpacing: '-0.3px' }}>{seedPrice(plan.per)}</span>
                    </span>
                    {rows.length > 0 && <PeopleStepper people={pricing.people} canDec={pricing.canDec} canInc={pricing.canInc} dec={pricing.dec} inc={pricing.inc} />}
                </div>
                {rows.length > 0 && (
                    <p style={{ margin: '-12px 0 0', fontSize: 12, color: SEED.color.gray600 }}>
                        <strong style={{ color: SEED.color.gray900 }}>{pricing.people}名</strong>でご参加の場合のお一人様料金です。
                    </p>
                )}

                <div style={{ borderRadius: 8, background: SEED.color.gray50, padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', rowGap: 2, alignItems: 'center' }}>
                        <span style={{ fontSize: 14, fontWeight: 700, lineHeight: '22px', color: SEED.color.gray900 }}>旅行代金の合計</span>
                        <span style={{ fontSize: 16, fontWeight: 700, lineHeight: '22px', color: SEED.color.gray900, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{seedPrice(plan.total)}</span>
                        <span style={{ gridColumn: '1 / 3', fontSize: 12, lineHeight: '18px', color: SEED.color.gray600 }}>{seedPrice(plan.per)} × {pricing.people}名</span>
                    </div>
                    {plan.depTotal > 0 && (
                        <>
                            <div style={{ height: 1, background: SEED.color.gray200 }} />
                            <ol style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                                <li style={{ position: 'relative', display: 'grid', gridTemplateColumns: '20px 1fr auto', columnGap: 10, rowGap: 2, alignItems: 'center', paddingBottom: 16 }}>
                                    <span aria-hidden="true" style={{ position: 'absolute', left: 9, top: 24, bottom: 2, width: 2, background: SEED.color.gray200 }} />
                                    <span style={step(1, true)}>1</span>
                                    <span style={{ fontSize: 14, fontWeight: 700, lineHeight: '22px', color: SEED.color.gray900, whiteSpace: 'nowrap' }}>予約金</span>
                                    <span style={{ fontSize: 18, lineHeight: '22px', fontWeight: 700, color: SEED.color.mint600, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', textAlign: 'right' }}>{seedPrice(plan.depTotal)}</span>
                                    <span />
                                    <span style={{ gridColumn: '2 / 4', fontSize: 12, lineHeight: '18px', color: SEED.color.gray600 }}><strong style={{ color: SEED.color.mint700 }}>今お支払い</strong> · PayPal · 1組あたり</span>
                                </li>
                                <li style={{ display: 'grid', gridTemplateColumns: '20px 1fr auto', columnGap: 10, rowGap: 2, alignItems: 'center' }}>
                                    <span style={step(2, false)}>2</span>
                                    <span style={{ fontSize: 14, fontWeight: 700, lineHeight: '22px', color: SEED.color.gray900, whiteSpace: 'nowrap' }}>残金</span>
                                    <span style={{ fontSize: 16, lineHeight: '22px', fontWeight: 700, color: SEED.color.gray900, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', textAlign: 'right' }}>{seedPrice(plan.balTotal)}</span>
                                    <span />
                                    <span style={{ gridColumn: '2 / 4', fontSize: 12, lineHeight: '18px', color: SEED.color.gray600 }}><strong style={{ color: SEED.color.gray700 }}>現地でお支払い</strong> · 現金（日本円）</span>
                                </li>
                            </ol>
                        </>
                    )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <BoxButton size="large" fullWidth onClick={onBook}>予約する</BoxButton>
                    <BoxButton size="large" variant="tertiary" fullWidth onClick={openConsult}>無料で相談する</BoxButton>
                </div>
                <p style={{ margin: '-6px 0 0', display: 'flex', alignItems: 'flex-start', gap: 6, fontSize: 12, lineHeight: '20px', color: SEED.color.gray600 }}>
                    <span style={{ flex: 'none', height: 20, display: 'flex', alignItems: 'center' }}><SIcon d={INFO} size={14} width={1.8} /></span>
                    <span>予約金はホテル・宿泊施設への前払いに充てられるため、キャンセル時も返金されません。</span>
                </p>
            </div>
        </aside>
    );
}

// ───────────────────────── loading ─────────────────────────

/** Loading placeholder in the shape of the screen. */
export function ProductDetailDesktopSkeleton() {
    const bar = (w: string | number, h: number, r = 8): CSSProperties => ({ width: w, height: h, borderRadius: r, background: SEED.color.gray100, flexShrink: 0 });
    return (
        <section aria-busy="true" aria-label="読み込み中" style={{ maxWidth: 1120, margin: '0 auto', padding: '24px 32px 160px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 24 }}>
            <span style={bar(240, 14)} />
            <div style={{ display: 'flex', gap: 6 }}>
                <span style={bar(84, 26, 6)} />
                <span style={bar(96, 26, 6)} />
                <span style={bar(64, 26, 6)} />
            </div>
            <span style={bar('56%', 40)} />
            <div style={{ display: 'flex', gap: 4 }}>
                <span style={bar(460, 460, 10)} />
                <span style={bar(228, 460, 10)} />
                <span style={bar(392, 460, 10)} />
            </div>
        </section>
    );
}
