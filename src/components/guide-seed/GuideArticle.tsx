import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { SEO } from '../seo/SEO';
import { LINE_URL } from '../common-shell/seed';
import { MobileShell } from '../mobile/MobileShell';
import { Crumbs, MIcon, MyEmpty, MyLoading } from '../mypage-seed/MyParts';
import { factItems } from '../../lib/tourFacts';
import { FactLine } from '../tour-card/FactLine';
import { useRelatedTourMatches } from '../magazine/relatedTourMatches';
import { buildArticleBody } from './ArticleBody';
import { blogCatLabel, mapGuide, matchesQuery, useGuideData, type GuideItem } from './guideData';
import { GLink, Pic } from './GuideParts';
import { G, GI, GUIDE_CSS, GUIDE_ROUTES, guidePath } from './guideTheme';
import { SEED } from '../../design-system';
import { faqPageLd, seoDescriptionOf, seoTitleOf } from '../../lib/magazineSeo';
import { productPath } from '../../lib/tourPath';
import { dbTimeIso } from '../../lib/magazineSchedule';

const SITE = 'https://mongolryokou.com';
const abs = (u: string) => (u.startsWith('http') ? u : `${SITE}${u.startsWith('/') ? '' : '/'}${u}`);

/** Newer/older neighbours: series order for numbered posts, otherwise date order within the same kind. */
function neighbours(a: GuideItem, all: GuideItem[]) {
    const same = all.filter((g) => !!g.blog === !!a.blog);
    if (a.blog?.series && a.blog.no) {
        const ser = same.filter((g) => g.blog?.series === a.blog?.series && g.blog?.no).sort((x, y) => (x.blog!.no! - y.blog!.no!));
        const i = ser.findIndex((g) => g.id === a.id);
        if (i >= 0) return { prev: ser[i - 1], next: ser[i + 1] };
    }
    const byTime = [...same].sort((x, y) => x.time - y.time);
    const i = byTime.findIndex((g) => g.id === a.id);
    return i < 0 ? {} : { prev: byTime[i - 1], next: byTime[i + 1] };
}

/** Long SEO titles read as「main｜detail」. On mobile the detail goes on its own quieter line. */
function splitTitle(title: string): { main: string; rest: string } {
    const m = title.match(/^(.{6,}?)\s*[｜|]\s*(.+)$/);
    return m ? { main: m[1], rest: m[2] } : { main: title, rest: '' };
}

/** Guide / magazine article (Claude Design: GuideDetail / GuideDetailMobile). */
export function GuideArticle({ id, pc }: { id: string; pc: boolean }) {
    const navigate = useNavigate();
    const { all } = useGuideData();
    const q = useQuery({
        queryKey: ['magazine', id],
        staleTime: 1000 * 60 * 5,
        queryFn: async () => {
            try { return await api.magazines.get(id); } catch { return null; }
        },
    });
    const raw = q.data && !q.data.error ? q.data : null;
    const item = raw ? mapGuide(raw) : null;
    const content: string = raw?.content || '';
    const imageAlts = item?.seo.imageAlts;
    const { body, toc } = useMemo(() => buildArticleBody(content, item?.title || '', imageAlts), [content, item?.title, imageAlts]);
    // 영문 주소가 있는 글을 예전 ID 주소로 열었으면 주소창만 새 주소로 바꾼다(서버는 첫 방문 때 301).
    const slugPath = item?.slug && item.slug !== id ? guidePath(item) : '';
    useEffect(() => {
        if (slugPath) navigate(slugPath + window.location.search + window.location.hash, { replace: true });
    }, [slugPath, navigate]);
    const tours = useRelatedTourMatches({ category: item?.cat, title: item?.title, description: item?.sub, limit: 3 });
    const [copied, setCopied] = useState(false);
    const [activeToc, setActiveToc] = useState('');
    const [moreAt, setMoreAt] = useState(0);
    const back = () => navigate(item?.blog ? GUIDE_ROUTES.magazine : GUIDE_ROUTES.home);

    if (q.isLoading || !item) {
        const inner = q.isLoading ? <MyLoading /> : (
            <div style={{ padding: pc ? '80px 0' : '32px 16px' }}>
                <MyEmpty d={GI.doc} title="記事が見つかりませんでした" text="削除されたか、アドレスが変わった可能性があります。" action={{ label: '旅行ガイドへ', onClick: () => navigate(GUIDE_ROUTES.home) }} pc={pc} />
            </div>
        );
        return pc ? <div style={{ maxWidth: 1120, margin: '0 auto', padding: '0 32px', minHeight: '60vh' }}>{inner}</div> : <MobileShell title="旅行ガイド" onBack={back}>{inner}</MobileShell>;
    }

    const blog = item.blog;
    const { prev, next } = neighbours(item, all);
    const others = all.filter((g) => g.id !== item.id);
    const related = [
        ...others.filter((g) => blog ? g.blog?.cat === blog.cat : !g.blog && g.cat === item.cat),
        ...others.filter((g) => item.tags.some((t) => matchesQuery(g, t))),
        ...others,
    ].filter((g, i, arr) => arr.findIndex((x) => x.id === g.id) === i).slice(0, 6);
    const more = related.length ? Array.from({ length: Math.min(3, related.length) }, (_, k) => related[(moreAt + k) % related.length]) : [];
    const kindLabel = blog ? '旅行マガジン' : '旅行ガイド';
    const kindPath = blog ? GUIDE_ROUTES.magazine : GUIDE_ROUTES.home;
    const author = item.author || 'モンゴリア銀河系 編集部';
    const role = blog ? '現地スタッフ · 執筆' : '執筆・監修';
    const url = `${SITE}${guidePath(item)}`;
    const share = {
        line: `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(url)}`,
        x: `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(item.title)}`,
    };
    const copy = async () => {
        try { await navigator.clipboard.writeText(url); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ }
    };
    const jump = (tid: string) => {
        setActiveToc(tid);
        document.getElementById(tid)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    const ld: Record<string, unknown>[] = [
        {
            '@context': 'https://schema.org',
            '@type': 'BlogPosting',
            headline: item.title,
            description: item.sub,
            image: item.img ? [abs(item.img)] : undefined,
            datePublished: dbTimeIso(raw.created_at),
            dateModified: dbTimeIso(raw.updated_at || raw.created_at),
            author: item.author ? { '@type': 'Person', name: item.author, url: `${SITE}/about` } : { '@type': 'Organization', name: 'Milkyway Japan', url: SITE },
            publisher: { '@type': 'Organization', name: 'Milkyway Japan', logo: { '@type': 'ImageObject', url: `${SITE}/favicon.png` } },
            mainEntityOfPage: { '@type': 'WebPage', '@id': url },
            articleSection: blog ? blogCatLabel(blog.cat) : item.cat || undefined,
            keywords: item.tags.map((t) => t.replace(/^#/, '')).join(', ') || undefined,
            inLanguage: 'ja',
            ...(blog?.source ? { isBasedOn: blog.source } : {}),
        },
        {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'ホーム', item: `${SITE}/` },
                { '@type': 'ListItem', position: 2, name: '旅行ガイド', item: `${SITE}/travel-guide` },
                ...(blog ? [{ '@type': 'ListItem', position: 3, name: '旅行マガジン', item: `${SITE}${GUIDE_ROUTES.magazine}` }] : []),
                { '@type': 'ListItem', position: blog ? 4 : 3, name: item.title, item: url },
            ],
        },
    ];
    const faq = (item.seo.faq || []).filter((f) => f.q.trim() && f.a.trim());
    const faqLd = faqPageLd(faq, url);
    if (faqLd) ld.push(faqLd);
    const seo = <SEO type="article" title={seoTitleOf(raw, item.seo)} description={seoDescriptionOf(raw, item.seo) || item.sub} image={item.img} keywords={[item.cat, ...item.tags.map((t) => t.replace(/^#/, ''))].filter(Boolean).join(', ')} canonical={guidePath(item)} structuredData={ld} />;
    // 「よくある質問」 — 관리자에서 넣은 질문·답. 검색엔진용 FAQ 표시(JSON-LD)와 같은 글이 화면에도 보여야 한다.
    const faqBox = faq.length > 0 && (
        <section aria-labelledby="gd-faq" style={{ marginTop: 48 }}>
            <h2 id="gd-faq" style={{ margin: '0 0 16px', fontSize: pc ? 24 : 20, fontWeight: 700, color: SEED.color.gray900 }}>よくある質問</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {faq.map((f, i) => (
                    <details key={i} style={{ borderRadius: SEED.radius.medium, border: `1px solid ${SEED.color.gray200}`, padding: '14px 18px' }}>
                        <summary style={{ cursor: 'pointer', fontSize: 16, lineHeight: 1.5, fontWeight: 700, color: SEED.color.gray900 }}>{f.q}</summary>
                        <p style={{ margin: '10px 0 0', fontSize: 15, lineHeight: 1.75, color: SEED.color.gray700, whiteSpace: 'pre-line' }}>{f.a}</p>
                    </details>
                ))}
            </div>
        </section>
    );

    const roundBtn: CSSProperties = { width: 40, height: 40, padding: 0, borderRadius: 9999, border: `1px solid ${SEED.color.gray200}`, background: SEED.color.gray00, color: SEED.color.gray800, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', boxSizing: 'border-box' };

    const hero = (
        <div style={{ position: 'relative', marginTop: pc ? 20 : 0, borderRadius: pc ? SEED.radius.medium : 0, overflow: 'hidden', minHeight: pc ? 560 : 520, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: SEED.color.gray900 }}>
            <Pic src={item.img} alt={item.alt} sizes={pc ? '1056px' : '100vw'} eager style={{ background: SEED.color.gray900 }} />
            <span aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(10,12,15,0.35) 0%, rgba(10,12,15,0) 30%, rgba(10,12,15,0.15) 50%, rgba(10,12,15,0.82) 100%)' }} />
            <div style={{ position: 'relative', padding: pc ? '32px 44px 0' : '20px 20px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: SEED.color.gray00 }}>
                <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ fontSize: pc ? 15 : 12, fontWeight: 700, letterSpacing: 1 }}>MILKYWAY JAPAN</span>
                    <span style={{ fontSize: pc ? 12 : 10, fontWeight: 700, letterSpacing: 1, color: 'rgba(255,255,255,0.75)' }}>{blog ? 'TRAVEL MAGAZINE' : 'TRAVEL GUIDE'}</span>
                </span>
                {item.date && <span style={{ fontSize: pc ? 13 : 12, fontWeight: 700, color: 'rgba(255,255,255,0.85)' }}>{item.date}</span>}
            </div>
            <div style={{ position: 'relative', padding: pc ? '0 44px 40px' : '0 20px 28px', display: 'flex', flexDirection: 'column', gap: pc ? 16 : 12, color: SEED.color.gray00, maxWidth: 820 }}>
                {item.cat && <span style={{ alignSelf: 'flex-start', height: pc ? 28 : 26, padding: pc ? '0 12px' : '0 10px', borderRadius: 9999, background: SEED.color.primary, color: SEED.color.onPrimary, fontSize: pc ? 13 : 12, fontWeight: 700, display: 'inline-flex', alignItems: 'center' }}>{item.cat}</span>}
                <h1 style={{ margin: 0, fontSize: pc ? 44 : 27, lineHeight: pc ? 1.28 : 1.32, fontWeight: 700, letterSpacing: pc ? -1 : -0.6, wordBreak: 'keep-all', overflowWrap: 'anywhere' }}>{item.title}</h1>
                {item.sub && <p style={{ margin: 0, fontSize: pc ? 18 : 15, lineHeight: 1.6, color: 'rgba(255,255,255,0.85)' }}>{item.sub}</p>}
                <div style={{ marginTop: pc ? 8 : 4, paddingTop: pc ? 20 : 14, borderTop: '1px solid rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', gap: pc ? 10 : 8, fontSize: pc ? 14 : 13 }}>
                    {pc && <span aria-hidden="true" style={{ flex: 'none', width: 36, height: 36, borderRadius: 9999, background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><MIcon d={GI.user} size={18} width={1.8} /></span>}
                    <strong>{author}</strong>
                    <span style={{ color: 'rgba(255,255,255,0.8)' }}>· {role}</span>
                </div>
            </div>
        </div>
    );

    /* Mobile: photo on its own, then the text on white — nothing is laid over the photo. */
    const titleParts = splitTitle(item.title);
    const mobileHero = (
        <header>
            <div style={{ position: 'relative', aspectRatio: '3 / 2', background: SEED.color.gray100, overflow: 'hidden' }}>
                <Pic src={item.img} alt={item.alt} sizes="100vw" eager />
            </div>
            <div style={{ padding: '24px 20px 0' }}>
                {(item.cat || item.date) && (
                    <p style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, lineHeight: 1.4, fontWeight: 700 }}>
                        {item.cat && <span style={{ color: G.green }}>{item.cat}</span>}
                        {item.cat && item.date && <span aria-hidden="true" style={{ color: SEED.color.gray300 }}>·</span>}
                        {item.date && <time dateTime={raw.created_at ? String(raw.created_at).slice(0, 10) : undefined} style={{ color: SEED.color.gray500, fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}>{item.date}</time>}
                    </p>
                )}
                <h1 style={{ position: 'relative', margin: '10px 0 0', color: SEED.color.gray900, overflowWrap: 'anywhere' }}>
                    <span style={{ display: 'block', fontSize: 22, lineHeight: 1.42, fontWeight: 700, letterSpacing: -0.4 }}>{titleParts.main}</span>
                    {titleParts.rest && (
                        <>
                            <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }}>｜</span>
                            <span style={{ display: 'block', marginTop: 8, fontSize: 15, lineHeight: 1.55, fontWeight: 500, color: SEED.color.gray600 }}>{titleParts.rest}</span>
                        </>
                    )}
                </h1>
                {item.sub && <p style={{ margin: '16px 0 0', fontSize: 15, lineHeight: 1.75, color: SEED.color.gray700 }}>{item.sub}</p>}
                <div style={{ marginTop: 20, paddingBottom: 20, borderBottom: `1px solid ${SEED.color.gray200}`, display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span aria-hidden="true" style={{ flex: 'none', width: 32, height: 32, borderRadius: 9999, background: SEED.color.gray100, color: SEED.color.gray500, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><MIcon d={GI.user} size={16} width={1.8} /></span>
                    <span style={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: 13, lineHeight: 1.4 }}>
                        <strong style={{ color: SEED.color.gray900 }}>{author}</strong>
                        <span style={{ color: SEED.color.gray500 }}>{role}</span>
                    </span>
                </div>
            </div>
        </header>
    );

    const tags = item.tags.length > 0 && (
        <div style={{ marginTop: 40, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {item.tags.map((t) => (
                <GLink key={t} to={`${GUIDE_ROUTES.list}?q=${encodeURIComponent(t.replace(/^#/, ''))}`} style={{ height: 32, padding: '0 12px', borderRadius: 9999, background: SEED.color.gray100, fontSize: 13, color: SEED.color.gray700, display: 'inline-flex', alignItems: 'center' }}>{t.startsWith('#') ? t : `#${t}`}</GLink>
            ))}
        </div>
    );

    const authorBox = (
        <section aria-label="著者" style={{ marginTop: pc ? 56 : 32, padding: pc ? 24 : 20, borderRadius: SEED.radius.medium, background: SEED.color.gray50, display: 'flex', gap: 16, alignItems: 'center' }}>
            <span aria-hidden="true" style={{ flex: 'none', width: pc ? 64 : 52, height: pc ? 64 : 52, borderRadius: 9999, background: SEED.color.gray100, color: SEED.color.gray500, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><MIcon d={GI.user} size={pc ? 28 : 24} width={1.6} /></span>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: G.green }}>この記事の執筆</span>
                <strong style={{ fontSize: pc ? 17 : 16, color: SEED.color.gray900 }}>{author}</strong>
                <span style={{ fontSize: pc ? 14 : 13, lineHeight: 1.6, color: SEED.color.gray600 }}>モンゴル現地の旅行情報とツアー運営の経験をもとに、出発前に役立つ情報をお届けします。</span>
            </span>
        </section>
    );

    const pager = (prev || next) && (
        <nav aria-label="前後の記事" style={{ marginTop: 16, display: pc ? 'grid' : 'flex', gridTemplateColumns: '1fr 1fr', flexDirection: 'column', gap: pc ? 12 : 10 }}>
            {[{ a: prev, label: '前の記事', right: false }, { a: next, label: '次の記事', right: true }].map(({ a, label, right }) => a ? (
                <GLink key={label} to={guidePath(a)} style={{ padding: pc ? 20 : 16, borderRadius: SEED.radius.medium, border: `1px solid ${SEED.color.gray200}`, display: 'flex', flexDirection: 'column', alignItems: pc && right ? 'flex-end' : 'flex-start', textAlign: pc && right ? 'right' : 'left', gap: pc ? 6 : 4, color: SEED.color.gray900 }}>
                    <span style={{ fontSize: pc ? 13 : 12, fontWeight: 700, color: SEED.color.gray600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        {!right && <MIcon d={GI.back} size={14} width={2} />}{label}{right && <MIcon d={GI.chevron} size={14} width={2} />}
                    </span>
                    <span style={{ fontSize: 15, lineHeight: 1.45, fontWeight: 700 }}>{a.title}</span>
                </GLink>
            ) : pc ? <span key={label} /> : null)}
        </nav>
    );

    const shareBox = (
        <div style={{ padding: pc ? '20px 24px' : '16px 18px', borderRadius: SEED.radius.medium, border: `1px solid ${SEED.color.gray200}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <span style={{ fontSize: 14, fontWeight: 700, color: SEED.color.gray900 }}>シェア</span>
            <span style={{ display: 'flex', gap: 8 }}>
                <GLink to={share.line} external label="LINEでシェア" style={roundBtn}><span style={{ fontSize: 11, fontWeight: 700 }}>LINE</span></GLink>
                <GLink to={share.x} external label="Xでシェア" style={roundBtn}><MIcon d={GI.x} size={15} width={2} /></GLink>
                <button type="button" aria-label="リンクをコピー" onClick={copy} style={roundBtn}><MIcon d={copied ? GI.check : GI.link} size={17} width={1.8} /></button>
            </span>
        </div>
    );
    const copiedNote = copied && <p role="status" style={{ margin: pc ? '-8px 0 0' : '8px 0 0', fontSize: 13, color: G.green, textAlign: 'right' }}>リンクをコピーしました</p>;

    const quoteCard = (
        <div style={{ padding: 24, borderRadius: SEED.radius.medium, background: G.soft, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: G.green }}>オーダーメイド見積もり</p>
            <p style={{ margin: 0, fontSize: 18, lineHeight: 1.45, fontWeight: 700, color: SEED.color.gray900 }}>自分だけのモンゴル旅程、<br />1分でご依頼いただけます</p>
            <p style={{ margin: '0 0 6px', fontSize: 14, lineHeight: 1.6, color: SEED.color.gray600 }}>日本語担当スタッフがお答えします。お見積もりは無料です。</p>
            <GLink to="/custom-estimate" style={{ height: 48, borderRadius: SEED.radius.medium, background: SEED.color.primary, color: SEED.color.onPrimary, fontSize: 15, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>お見積もりを依頼する<MIcon d={GI.chevron} size={16} width={2} /></GLink>
        </div>
    );

    const tourList = tours.length > 0 && (
        <div style={{ padding: pc ? 24 : 0, borderRadius: SEED.radius.medium, border: pc ? `1px solid ${SEED.color.gray200}` : 'none', marginTop: pc ? 0 : 40 }}>
            <p style={{ margin: '0 0 14px', fontSize: pc ? 13 : 18, fontWeight: 700, color: pc ? SEED.color.gray600 : SEED.color.gray900 }}>この記事に関連するツアー</p>
            <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 12 }}>
                {tours.map((t) => (
                    <li key={t.id}>
                        <GLink to={productPath(t.id)} style={{ display: 'flex', alignItems: 'center', gap: 12, color: SEED.color.gray900 }}>
                            <span style={{ position: 'relative', flex: 'none', width: 64, height: 64, borderRadius: SEED.radius.medium, overflow: 'hidden', background: SEED.color.gray100 }}><Pic src={t.mainImages[0]} alt={t.name} sizes="128px" /></span>
                            <span style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                                <span style={{ fontSize: 14, lineHeight: 1.4, fontWeight: 700, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{t.name}</span>
                                <FactLine items={factItems(t.duration, t.facts)} fontSize={12} />
                                {t.price > 0 && <span style={{ fontSize: 13, fontWeight: 700, color: SEED.color.gray900 }}>¥{t.price.toLocaleString('ja-JP')}〜</span>}
                            </span>
                        </GLink>
                    </li>
                ))}
            </ul>
        </div>
    );

    const tocBox = toc.length > 1 && (
        <nav aria-label="目次" style={{ padding: 24, borderRadius: SEED.radius.medium, border: `1px solid ${SEED.color.gray200}` }}>
            <p style={{ margin: '0 0 14px', fontSize: 13, fontWeight: 700, color: SEED.color.gray600 }}>目次</p>
            <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 2, borderLeft: `2px solid ${SEED.color.gray100}`, maxHeight: 360, overflowY: 'auto' }}>
                {toc.map((t) => {
                    const on = activeToc === t.id;
                    return (
                        <li key={t.id}>
                            <a href={`#${t.id}`} onClick={(e) => { e.preventDefault(); jump(t.id); }}
                                style={{ display: 'flex', gap: 10, marginLeft: -2, padding: '9px 0 9px 14px', borderLeft: `2px solid ${on ? SEED.color.mint500 : 'transparent'}`, fontSize: 14, lineHeight: 1.45, fontWeight: on ? 700 : 400, color: on ? SEED.color.gray900 : SEED.color.gray600, textDecoration: 'none' }}
                            >
                                <span style={{ fontVariantNumeric: 'tabular-nums', color: on ? G.green : SEED.color.gray400 }}>{t.n}</span>{t.text}
                            </a>
                        </li>
                    );
                })}
            </ol>
        </nav>
    );

    const moreSection = more.length > 0 && (
        <section aria-labelledby="d-more" style={pc ? { maxWidth: 1120, margin: '0 auto', padding: '120px 32px', boxSizing: 'border-box', display: 'flex', flexWrap: 'wrap', gap: '40px 56px', alignItems: 'center' } : { padding: '56px 20px 24px' }}>
            <div style={pc ? { flex: '0 1 300px', minWidth: 260, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 18 } : undefined}>
                <span style={{ height: pc ? 28 : 26, padding: pc ? '0 12px' : '0 10px', borderRadius: 9999, border: `1px solid ${SEED.color.gray300}`, fontSize: pc ? 12 : 11, fontWeight: 700, color: SEED.color.gray800, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: 9999, background: SEED.color.mint500 }} />NEXT READ
                </span>
                <h2 id="d-more" style={{ margin: pc ? 0 : '12px 0 16px', fontSize: pc ? 36 : 24, lineHeight: 1.3, fontWeight: 700, letterSpacing: pc ? -0.6 : 0, color: SEED.color.gray900 }}>あわせて読みたい{pc ? <br /> : ''}{blog ? '記事' : 'ガイド'}</h2>
                {pc && <p style={{ margin: 0, fontSize: 15, lineHeight: 1.7, color: SEED.color.gray600 }}>モンゴル旅行の計画に、こちらの記事もおすすめです。</p>}
                {pc && <GLink to={kindPath} style={{ marginTop: 6, height: 48, padding: '0 22px', borderRadius: 9999, background: SEED.color.gray900, color: SEED.color.gray00, fontSize: 15, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 8 }}>{blog ? 'マガジンをすべて見る' : 'ガイドをすべて見る'}<MIcon d={GI.arrow} size={16} width={2} /></GLink>}
            </div>
            {pc ? (
                <div style={{ flex: '1 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 20 }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 22, minHeight: 420 }}>
                        {more.map((a, k) => (
                            <GLink key={`${a.id}-${k}`} to={guidePath(a)} style={{ flex: k === 0 ? '0 0 46%' : '0 0 24%', minWidth: 0, marginTop: k === 0 ? 0 : 60 * k, display: 'flex', flexDirection: 'column', gap: 14, color: SEED.color.gray900 }}>
                                <span style={{ position: 'relative', display: 'block', height: k === 0 ? 320 : 220, borderRadius: SEED.radius.medium, overflow: 'hidden', background: SEED.color.gray100, boxShadow: 'none' }}>
                                    <Pic src={a.img} alt={a.alt} sizes={k === 0 ? '480px' : '260px'} />
                                    <span style={{ position: 'absolute', right: 14, bottom: 14, left: 14, textAlign: 'right', fontSize: 12, fontWeight: 700, color: SEED.color.gray00, textShadow: '0 1px 4px rgba(0,0,0,0.45)' }}>{a.cat}</span>
                                </span>
                                <span style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '0 2px' }}>
                                    <span style={{ fontSize: k === 0 ? 18 : 15, lineHeight: 1.4, fontWeight: 700, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{a.title}</span>
                                    {k === 0 && a.sub && <span style={{ fontSize: 14, lineHeight: 1.5, color: SEED.color.gray600, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{a.sub}</span>}
                                </span>
                            </GLink>
                        ))}
                    </div>
                    {related.length > 3 && (
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                            {[{ l: '前へ', d: GI.back, step: -1 }, { l: '次へ', d: GI.chevron, step: 1 }].map((b) => (
                                <button key={b.l} type="button" onClick={() => setMoreAt((moreAt + b.step + related.length) % related.length)} style={{ height: 36, padding: '0 14px', borderRadius: 9999, border: `1px solid ${SEED.color.gray300}`, background: SEED.color.gray00, color: SEED.color.gray900, fontFamily: 'inherit', fontSize: 13, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', flexDirection: b.step < 0 ? 'row' : 'row-reverse' }}>
                                    <MIcon d={b.d} size={14} width={2} />{b.l}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            ) : (
                <div className="gd-hscroll" style={{ margin: '0 -20px', padding: '0 20px 12px', display: 'flex', alignItems: 'flex-start', gap: 14, overflowX: 'auto' }}>
                    {related.map((a) => (
                        <GLink key={a.id} to={guidePath(a)} style={{ flex: '0 0 230px', display: 'flex', flexDirection: 'column', gap: 10, color: SEED.color.gray900 }}>
                            <span style={{ position: 'relative', display: 'block', height: 280, borderRadius: SEED.radius.medium, overflow: 'hidden', background: SEED.color.gray100 }}>
                                <Pic src={a.img} alt={a.alt} sizes="460px" />
                                <span style={{ position: 'absolute', right: 14, bottom: 14, left: 14, textAlign: 'right', fontSize: 12, fontWeight: 700, color: SEED.color.gray00, textShadow: '0 1px 4px rgba(0,0,0,0.45)' }}>{a.cat}</span>
                            </span>
                            <span style={{ fontSize: 16, lineHeight: 1.4, fontWeight: 700, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{a.title}</span>
                            {a.sub && <span style={{ fontSize: 13, lineHeight: 1.5, color: SEED.color.gray600, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{a.sub}</span>}
                        </GLink>
                    ))}
                </div>
            )}
        </section>
    );

    const emptyBody = !content.trim() && (
        <div style={{ padding: '48px 20px', borderRadius: SEED.radius.medium, background: SEED.color.gray50, textAlign: 'center' }}>
            <p style={{ margin: '0 0 4px', fontWeight: 700, color: SEED.color.gray900 }}>記事を準備中です</p>
            <p style={{ margin: 0, fontSize: 14, color: SEED.color.gray600 }}>公開までしばらくお待ちください。</p>
        </div>
    );

    if (pc) {
        return (
            <main style={{ background: SEED.color.gray00 }}>
                {seo}
                <style>{GUIDE_CSS}</style>
                <article>
                    <header style={{ maxWidth: 1120, margin: '0 auto', padding: '20px 32px 0', boxSizing: 'border-box' }}>
                        <Crumbs items={[{ label: 'ホーム', path: '/' }, { label: '旅行ガイド', path: GUIDE_ROUTES.home }, ...(blog ? [{ label: kindLabel, path: kindPath }] : []), { label: item.cat || item.title }]} />
                        {hero}
                    </header>
                    <div style={{ maxWidth: 1120, margin: '0 auto', padding: '64px 32px 0', boxSizing: 'border-box', display: 'flex', flexWrap: 'wrap', gap: '48px 64px', alignItems: 'flex-start' }}>
                        <div style={{ flex: '1 1 560px', minWidth: 0, maxWidth: 700 }}>
                            <div className="gd-body">{emptyBody || body}</div>
                            {faqBox}
                            {tags}
                            {authorBox}
                            {pager}
                        </div>
                        <aside style={{ flex: '0 1 300px', minWidth: 260, position: 'sticky', top: 96, display: 'flex', flexDirection: 'column', gap: 16 }}>
                            {tocBox}
                            {shareBox}
                            {copiedNote}
                            {quoteCard}
                            {tourList}
                        </aside>
                    </div>
                </article>
                {moreSection || <div style={{ height: 104 }} />}
            </main>
        );
    }

    return (
        <MobileShell title={kindLabel} onBack={back}>
            {seo}
            <style>{GUIDE_CSS}</style>
            <main className="gd-m" data-gd-article="" style={{ background: SEED.color.gray00 }}>
                <article>
                    {mobileHero}
                    <div style={{ padding: '28px 20px 0' }}>
                        <div className="gd-body">{emptyBody || body}</div>
                        {faqBox}
                        {tags}
                        <div style={{ marginTop: 32 }}>{shareBox}{copiedNote}</div>
                        {tourList}
                        {authorBox}
                        {pager}
                    </div>
                </article>
                {moreSection}
                <div style={{ padding: '8px 20px 32px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <GLink to="/custom-estimate" style={{ height: 52, borderRadius: SEED.radius.medium, background: SEED.color.primary, color: SEED.color.onPrimary, fontSize: 15, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>自分だけのモンゴル旅程をお見積もり<MIcon d={GI.chevron} size={16} width={2} /></GLink>
                    <GLink to={LINE_URL} external style={{ height: 48, borderRadius: SEED.radius.medium, border: `1px solid ${SEED.color.gray300}`, color: SEED.color.gray900, fontSize: 14, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>LINEで相談する</GLink>
                </div>
            </main>
        </MobileShell>
    );
}
