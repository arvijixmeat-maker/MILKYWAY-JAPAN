import { useEffect, useRef, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProductCategories } from '../../hooks/useProductCategories';
import { getOptimizedImageUrl } from '../../utils/cloudflareImage';
import { LINE_CHAT_URL } from '../mobile/mobileTheme';
import { BoxButton, BoxButtonLink, SEED } from '../../design-system';
import {
    accentOf, heroSlides, pad2, resolveCardLink, scrollToLineup, visibleHighlights,
    type CategoryLandingContent, type HighlightCard,
} from './categoryContent';
import { useHeroSlider } from './useHeroSlider';
import { categoryPath } from '../../lib/categoryThemes';

/**
 * Blocks of the category landing page (Claude Design: Category Header / Hero /
 * Experiences / Lineup / CTA). PC and mobile share the markup; `compact` switches
 * to the mobile gutters and hero shape. The tour grid lives in each screen.
 * Seed (mint) look since 2026-12-04: solid colours, radius 8, weights 400/700, no JS hover.
 */

const P_ARROW = 'M5 12h14M13 6l6 6-6 6';
const P_PREV = 'M15 5l-7 7 7 7';
const P_NEXT = 'M9 5l7 7-7 7';
const P_CHAT = 'M4 5h16v11H9l-5 4z';

const EYEBROW: CSSProperties = { fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', color: SEED.color.mint700 };
const COVER: CSSProperties = { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' };

function Svg({ d, size = 17, width = 2, color = 'currentColor' }: { d: string; size?: number; width?: number; color?: string }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0, width: size, height: size }}>
            <path d={d} />
        </svg>
    );
}

/** In-app navigation for an <a>: keeps the real href for crawlers, navigates client-side on a plain click. */
function useLinkClick() {
    const navigate = useNavigate();
    return (to: string) => (e: MouseEvent<HTMLAnchorElement>) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        navigate(to);
        window.scrollTo(0, 0);
    };
}

interface GoProps {
    to: string;
    children: ReactNode;
    style?: CSSProperties;
    current?: boolean;
}

/** In-app link: real href for crawlers, client-side navigation on click. */
function Go({ to, children, style, current }: GoProps) {
    const onClick = useLinkClick();
    return (
        <a href={to} aria-current={current ? 'page' : undefined} onClick={onClick(to)} style={{ textDecoration: 'none', ...style }}>
            {children}
        </a>
    );
}

// ─── Header ─────────────────────────────────────────────────

/** Pill switch between the active tour categories. */
function CategoryTabs({ slug }: { slug: string }) {
    const categories = useProductCategories();
    const rail = useRef<HTMLElement>(null);

    // Keep the current category visible when the pills overflow (mobile).
    useEffect(() => {
        const el = rail.current;
        const on = el?.querySelector<HTMLElement>('[aria-current]');
        if (!el || !on) return;
        el.scrollLeft = on.offsetLeft - (el.clientWidth - on.clientWidth) / 2;
    }, [categories, slug]);

    if (categories.length < 2) return null;

    return (
        <nav ref={rail} aria-label="ツアーカテゴリー" data-noscroll="" style={{ position: 'relative', display: 'flex', gap: 8, overflowX: 'auto', scrollbarWidth: 'none', maxWidth: '100%' }}>
            {categories.map((c) => {
                const on = c.id === slug;
                return (
                    <Go
                        key={c.id}
                        to={categoryPath(c.id)}
                        current={on}
                        style={{
                            flexShrink: 0, display: 'flex', alignItems: 'center', height: 36, padding: '0 14px', borderRadius: 999,
                            border: `1px solid ${on ? SEED.color.gray900 : SEED.color.gray300}`, background: on ? SEED.color.gray900 : SEED.color.gray00,
                            fontSize: 14, fontWeight: 700, color: on ? SEED.color.gray00 : SEED.color.gray900, whiteSpace: 'nowrap',
                        }}
                    >
                        {c.name}
                    </Go>
                );
            })}
        </nav>
    );
}

interface BlockProps {
    content: CategoryLandingContent;
    /** Mobile gutters and shapes. */
    compact?: boolean;
}

export function CategoryHeader({ slug, content, compact = false }: BlockProps & { slug: string }) {
    const crumb: CSSProperties = { color: SEED.color.gray600 };
    return (
        <section style={{ background: SEED.color.gray50, borderBottom: `1px solid ${SEED.color.gray100}`, color: SEED.color.gray900 }}>
            <div style={{ maxWidth: 1200, margin: '0 auto', padding: `20px ${compact ? 16 : 24}px 32px`, display: 'flex', flexDirection: 'column', gap: 18 }}>
                <nav aria-label="パンくずリスト" style={{ display: 'flex', gap: 8, fontSize: 12, color: SEED.color.gray600, whiteSpace: 'nowrap', minWidth: 0 }}>
                    <Go to="/" style={crumb}>ホーム</Go>
                    <span aria-hidden="true">›</span>
                    <Go to="/products" style={crumb}>ツアー商品</Go>
                    <span aria-hidden="true">›</span>
                    <span style={{ color: SEED.color.gray900, fontWeight: 700, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{content.name}</span>
                </nav>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 24, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '4px 10px', flexWrap: 'wrap' }}>
                            <span style={EYEBROW}>TOUR CATEGORY</span>
                            {content.heroTagline && (
                                <>
                                    <span aria-hidden="true" style={{ width: 24, height: 1.5, background: SEED.color.mint500 }} />
                                    <span style={{ fontSize: 13, fontWeight: 700, color: SEED.color.mint700 }}>{content.heroTagline}</span>
                                </>
                            )}
                        </span>
                        <h1 style={{ margin: 0, fontSize: compact ? 'clamp(26px,8vw,32px)' : 'clamp(32px,4vw,44px)', fontWeight: 700, lineHeight: 1.25, overflowWrap: 'anywhere' }}>{content.heroTitle}</h1>
                        {content.heroSubtitle && (
                            <p style={{ margin: 0, maxWidth: 640, fontSize: compact ? 14 : 15, lineHeight: 1.7, color: SEED.color.gray600, whiteSpace: 'pre-line' }}>{content.heroSubtitle}</p>
                        )}
                    </div>
                    <CategoryTabs slug={slug} />
                </div>
            </div>
        </section>
    );
}

// ─── Hero ───────────────────────────────────────────────────

const NAV_BTN: CSSProperties = {
    position: 'absolute', top: '50%', transform: 'translateY(-50%)', width: 44, height: 44, padding: 0, border: 0, borderRadius: '50%',
    background: 'rgba(255,255,255,0.92)', color: SEED.color.gray900, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
};

export function CategoryHero({ content, compact = false }: BlockProps) {
    const slides = heroSlides(content);
    const count = slides.length;
    const { idx, shown, goTo, prev, next, setPaused } = useHeroSlider(count);
    const touchX = useRef<number | null>(null);
    const edge = compact ? 12 : 20;
    const ctaStyle: CSSProperties | undefined = compact ? { flex: '1 1 0', minWidth: 0 } : undefined;

    return (
        <section style={{ maxWidth: 1200, margin: '0 auto', padding: `28px ${compact ? 16 : 24}px 0`, display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div
                onMouseEnter={() => setPaused(true)}
                onMouseLeave={() => setPaused(false)}
                onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
                onTouchEnd={(e) => {
                    if (touchX.current === null) return;
                    const dx = e.changedTouches[0].clientX - touchX.current;
                    touchX.current = null;
                    if (dx > 40) prev();
                    else if (dx < -40) next();
                }}
                style={{
                    position: 'relative', overflow: 'hidden', background: SEED.color.gray800, borderRadius: 8,
                    ...(compact ? { aspectRatio: '4/5', maxHeight: 560 } : { aspectRatio: '16/7', minHeight: 320 }),
                }}
            >
                {slides.map((src, i) => shown.includes(i) && (
                    <img
                        key={src + i}
                        src={getOptimizedImageUrl(src, 'heroBanner')}
                        alt={`${content.heroTitle}｜モンゴルツアー写真 ${i + 1}`}
                        loading={i === 0 ? 'eager' : 'lazy'}
                        fetchPriority={i === 0 ? 'high' : 'low'}
                        decoding="async"
                        aria-hidden={i !== idx}
                        style={{ ...COVER, opacity: i === idx ? 1 : 0, transition: 'opacity .7s ease' }}
                    />
                ))}
                <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'linear-gradient(180deg,rgba(0,0,0,0) 55%,rgba(0,0,0,0.5) 100%)' }} />

                {count > 1 && (
                    <>
                        <span style={{ position: 'absolute', left: compact ? 20 : 28, bottom: 26, fontSize: 13, fontWeight: 700, color: SEED.color.gray00, pointerEvents: 'none' }}>
                            {pad2(idx + 1)} / {pad2(count)}
                        </span>
                        <button type="button" onClick={prev} aria-label="前へ" style={{ ...NAV_BTN, left: edge }}>
                            <Svg d={P_PREV} size={20} width={2.2} />
                        </button>
                        <button type="button" onClick={next} aria-label="次へ" style={{ ...NAV_BTN, right: edge }}>
                            <Svg d={P_NEXT} size={20} width={2.2} />
                        </button>
                        <div style={{ position: 'absolute', left: '50%', bottom: 28, transform: 'translateX(-50%)', display: 'flex', gap: 6 }}>
                            {slides.map((src, i) => (
                                <button
                                    key={src + i}
                                    type="button"
                                    onClick={() => goTo(i)}
                                    aria-label={`スライド ${i + 1}`}
                                    aria-current={i === idx}
                                    style={{ width: i === idx ? 24 : 6, height: 6, padding: 0, border: 0, borderRadius: 3, background: i === idx ? SEED.color.gray00 : 'rgba(255,255,255,0.55)', cursor: 'pointer', transition: 'width .3s' }}
                                />
                            ))}
                        </div>
                    </>
                )}
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: compact ? 'nowrap' : 'wrap' }}>
                <BoxButton size="large" onClick={scrollToLineup} suffix={<Svg d={P_ARROW} size={18} />} style={ctaStyle}>
                    ツアー商品を見る
                </BoxButton>
                <BoxButtonLink
                    href={LINE_CHAT_URL}
                    target="_blank"
                    aria-label="LINEでお問い合わせ"
                    size="large"
                    variant="outlined"
                    prefix={<Svg d={P_CHAT} size={18} width={1.8} />}
                    style={ctaStyle}
                >
                    お問い合わせ
                </BoxButtonLink>
            </div>
        </section>
    );
}

// ─── Experiences (admin highlight sections) ─────────────────

const CLAMP = (lines: number): CSSProperties => ({ display: '-webkit-box', WebkitLineClamp: lines, WebkitBoxOrient: 'vertical', overflow: 'hidden' });

function ExperienceCard({ card, n, fallbackAlt }: { card: HighlightCard; n: number; fallbackAlt: string }) {
    const onClick = useLinkClick();
    const link = resolveCardLink(card.link);
    const tags = (card.tags || []).filter(Boolean);
    const frame: CSSProperties = {
        position: 'relative', display: 'block', aspectRatio: '3/4', borderRadius: 8, overflow: 'hidden', background: SEED.color.gray800, color: SEED.color.gray00,
        textDecoration: 'none',
    };

    const body = (
        <>
            {card.image && (
                <img
                    src={getOptimizedImageUrl(card.image, 'contentImage')}
                    alt={`${card.title || fallbackAlt}｜モンゴル旅行ハイライト`}
                    loading="lazy"
                    decoding="async"
                    style={COVER}
                />
            )}
            <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'linear-gradient(180deg,rgba(0,0,0,0) 40%,rgba(0,0,0,0.78) 100%)' }} />
            <span style={{ position: 'absolute', left: 20, top: 20, fontSize: 12, fontWeight: 700, color: SEED.color.gray900, background: SEED.color.gray00, padding: '4px 10px', borderRadius: 999 }}>{pad2(n)}</span>
            {link && (
                <span aria-hidden="true" style={{ position: 'absolute', right: 18, top: 18, width: 34, height: 34, borderRadius: '50%', background: 'rgba(255,255,255,0.92)', color: SEED.color.gray900, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Svg d={P_ARROW} size={15} />
                </span>
            )}
            <div style={{ position: 'absolute', left: 22, right: 22, bottom: 22, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {tags.length > 0 && (
                    <span style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        {tags.map((tag, i) => (
                            <span key={tag + i} style={{ padding: '3px 9px', borderRadius: 999, background: 'rgba(255,255,255,0.18)', border: '1px solid rgba(255,255,255,0.35)', fontSize: 11, fontWeight: 700 }}>{tag}</span>
                        ))}
                    </span>
                )}
                {card.title && <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, lineHeight: 1.4, ...CLAMP(3) }}>{card.title}</h3>}
                {card.description && <p style={{ margin: 0, fontSize: 13, lineHeight: 1.7, color: 'rgba(255,255,255,0.85)', whiteSpace: 'pre-line', ...CLAMP(5) }}>{card.description}</p>}
            </div>
        </>
    );

    if (!link) return <div style={frame}>{body}</div>;

    return link.external ? (
        <a href={link.href} target="_blank" rel="noopener noreferrer" style={frame}>{body}</a>
    ) : (
        <a href={link.href} onClick={onClick(link.href)} style={frame}>{body}</a>
    );
}

export function CategoryExperiences({ content, compact = false }: BlockProps) {
    const sections = visibleHighlights(content);
    if (sections.length === 0) return null;
    // Saved per category in the admin (customer data) — kept as chosen.
    const accent = accentOf(content);

    return (
        <>
            {sections.map((s, i) => {
                const n = s.cards.length;
                // PC: up to four across, fewer cards stay card-sized and centred. Mobile: one column on phones.
                const columns = compact
                    ? 'repeat(auto-fill,minmax(min(100%,240px),1fr))'
                    : `repeat(${Math.min(n, 4)},minmax(0,${n < 4 ? '373px' : '1fr'}))`;
                return (
                    <section key={i} style={{ maxWidth: 1200, margin: '0 auto', padding: `${i === 0 ? 96 : 72}px ${compact ? 16 : 24}px 0`, display: 'flex', flexDirection: 'column', gap: 36, color: SEED.color.gray900 }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, textAlign: 'center' }}>
                            {s.label && <span style={{ ...EYEBROW, color: accent }}>{s.label}</span>}
                            {s.title && <h2 style={{ margin: 0, fontSize: 'clamp(24px,2.8vw,32px)', fontWeight: 700, lineHeight: 1.35, textWrap: 'pretty' }}>{s.title}</h2>}
                            {s.subtitle && <p style={{ margin: 0, maxWidth: 640, fontSize: 14, lineHeight: 1.8, color: SEED.color.gray600, whiteSpace: 'pre-line' }}>{s.subtitle}</p>}
                        </div>
                        {n > 0 && (
                            <div style={{ display: 'grid', gridTemplateColumns: columns, justifyContent: 'center', gap: 16 }}>
                                {s.cards.map((card, j) => (
                                    <ExperienceCard key={j} card={card} n={j + 1} fallbackAlt={s.title || content.heroTitle} />
                                ))}
                            </div>
                        )}
                    </section>
                );
            })}
        </>
    );
}

// ─── Lineup ─────────────────────────────────────────────────

/** Heading of the tour lineup; `count` is omitted while the tours are loading. */
export function CategoryLineupHead({ title, count, compact = false }: { title: string; count?: number; compact?: boolean }) {
    const onClick = useLinkClick();
    return (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap', color: SEED.color.gray900 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
                <span style={EYEBROW}>TOUR LINEUP</span>
                <h2 style={{ margin: 0, fontSize: compact ? 24 : 28, fontWeight: 700, lineHeight: 1.35 }}>{title}</h2>
                {count !== undefined && (
                    <span style={{ fontSize: 14, color: SEED.color.gray600 }}>
                        <strong style={{ color: SEED.color.gray900 }}>{count}件</strong>のツアー
                    </span>
                )}
            </div>
            <BoxButtonLink href="/products" onClick={onClick('/products')} size="medium" variant="outlined" suffix={<Svg d={P_ARROW} size={16} />}>
                全てのツアー
            </BoxButtonLink>
        </div>
    );
}

/** Shown when the category has no published tour yet. */
export function CategoryLineupEmpty() {
    const onClick = useLinkClick();
    return (
        <div style={{ padding: '56px 24px', borderRadius: 8, background: SEED.color.gray50, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20, textAlign: 'center' }}>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.8, color: SEED.color.gray600 }}>
                現在、このカテゴリーのツアーを準備中です。
                <br />
                ほかのツアーをご覧いただくか、お見積もりからご相談ください。
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                <BoxButtonLink href="/products" onClick={onClick('/products')} size="medium" variant="outlined">全てのツアーを見る</BoxButtonLink>
                <BoxButtonLink href="/custom-estimate" onClick={onClick('/custom-estimate')} size="medium">お見積もりを依頼する</BoxButtonLink>
            </div>
        </div>
    );
}

// ─── CTA ────────────────────────────────────────────────────

export function CategoryQuoteCta({ content, compact = false }: BlockProps) {
    return (
        <section style={{ maxWidth: 1200, margin: '0 auto', padding: compact ? '80px 16px 0' : '80px 24px 104px' }}>
            <div style={{ borderRadius: 8, background: SEED.color.mint800, padding: compact ? '28px 22px' : '40px 48px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 24, flexWrap: 'wrap', color: SEED.color.gray00 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
                    <span style={{ ...EYEBROW, color: SEED.color.mint200 }}>CUSTOM TOUR</span>
                    <h2 style={{ margin: 0, fontSize: 'clamp(22px,2.4vw,28px)', fontWeight: 700, lineHeight: 1.4 }}>{content.heroTitle}を、あなただけのプランで</h2>
                    <p style={{ margin: 0, fontSize: 14, lineHeight: 1.7, color: SEED.color.mint100 }}>人数・期間・予算をお伝えください。日本語スタッフが24時間以内にお見積もりします。</p>
                </div>
                <Go
                    to="/custom-estimate"
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, height: 56, padding: '0 28px', borderRadius: 8, background: SEED.color.gray00, fontSize: 16, fontWeight: 700, color: SEED.color.gray900, flexShrink: 0, whiteSpace: 'nowrap', ...(compact ? { width: '100%' } : null) }}
                >
                    1分でリクエスト
                    <Svg d={P_ARROW} />
                </Go>
            </div>
        </section>
    );
}
