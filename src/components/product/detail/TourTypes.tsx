import { useEffect, useMemo, useRef, useState, type CSSProperties, type TouchEvent } from 'react';
import { Link } from 'react-router-dom';
import type { DesignBlockContent, TourProduct } from '../../../types/product';
import { KIND_LABEL, tourKind, type TourKind } from '../../../lib/tourKind';
import { productPath } from '../../../lib/tourPath';
import { ScaledDesign } from '../designTemplates/DesignBlockView';
import { BASE_CSS } from '../designTemplates/boards/centralsummer/baseCss';
import { startMotion } from '../designTemplates/boards/centralsummer/motion';
import typeChoice from '../designTemplates/boards/riding/typeChoice.json';
import { getDesignTemplate } from '../designTemplates/registry';
import { useRelatedTours } from './productDetailData';
import { TOUR_TYPES, TYPES_HEAD, TYPES_NOTES, TYPES_NOW, TYPES_SAME, TYPES_TABLE, typesGo } from './tourTypes';

/*
 * 공통 상세 디자인 맨 앞의 투어 타입 비교(풀패키지 · 실속형 · 실투어) — 강토 시안 「일본어 상품 3종 안내」 탭형(PC 860px · 휴대폰 430px).
 * 배치 · 색 · 움직임은 시안 그대로, 글은 tourTypes.ts. 보고 있는 상품의 타입이 먼저 열린다.
 */

/** 탭 알약의 색(시안) — 타입 배지와 같은 색 */
const THUMB = [
    'radial-gradient(80% 170% at 100% 110%, #4FE5A8 0%, rgba(79,229,168,0) 100%), #F1F6F5',
    'radial-gradient(75% 170% at 100% 110%, #7A7F86 0%, rgba(122,127,134,0) 100%), #0B0C0E',
    'radial-gradient(80% 170% at 100% 110%, #FEE500 0%, rgba(254,229,0,0) 100%), #F7F7F2',
];
const INK = ['#00332E', '#fff', '#00332E'];

const PC = {
    canvas: 860, pad: '120px 50px 110px', h2: 64, sub: 28, subGap: '20px 0 48px', tabPad: 8, thumbShadow: '0 4px 14px rgba(4,20,18,.14)', tabH: 72, tabFont: 26, icon: 26,
    top: 24, round: 28, gap: 4, photoH: 320, tagAt: 14, tagPad: '8px 16px', tagFont: 22, body: '38px 36px 36px', h3: 52, text: 26, textGap: 18, rowsTop: 28,
    cols: '170px minmax(0,1fr)', rowPad: 18, label: 24, value: 30, btnH: 80, btnTop: 16, btnRound: 18, btnFont: 27, btnGap: 10, arrow: 24, noteTop: 28, note: 20,
    colW: 130, headPad: '0 5px 14px', headH: 56, headRound: 14, headFont: 25, cellY: 20, cellX: 4, rowFont: 23, cellFont: 26, sameGap: 12, samePad: '20px 24px', sameRound: 18, sameFont: 26, check: 28, tableGap: 56,
};
const MOBILE: typeof PC = {
    canvas: 430, pad: '60px 16px 54px', h2: 31, sub: 15, subGap: '10px 0 26px', tabPad: 5, thumbShadow: '0 2px 8px rgba(4,20,18,.14)', tabH: 46, tabFont: 15, icon: 0,
    top: 14, round: 18, gap: 2, photoH: 168, tagAt: 8, tagPad: '5px 9px', tagFont: 13, body: '22px 18px 18px', h3: 28, text: 15, textGap: 10, rowsTop: 16,
    cols: '82px minmax(0,1fr)', rowPad: 11, label: 14, value: 16, btnH: 52, btnTop: 8, btnRound: 12, btnFont: 16, btnGap: 6, arrow: 16, noteTop: 16, note: 13,
    colW: 66, headPad: '0 2px 8px', headH: 34, headRound: 9, headFont: 13, cellY: 12, cellX: 1, rowFont: 13, cellFont: 14, sameGap: 7, samePad: '12px 10px', sameRound: 12, sameFont: 14, check: 18, tableGap: 30,
};

const CSS = `.ttypes button:focus-visible,.ttypes a:focus-visible{outline:3px solid #02705E;outline-offset:2px}
@media (prefers-reduced-motion:reduce){.ttypes .mv{transition:none!important}}`;

const RIDING = 'riding-signature';
const usesTemplate = (p: TourProduct, id: string) => (p.detailBlocks ?? []).some((b) => b.type === 'design' && (b.content as DesignBlockContent)?.templateId === id);
/** 지역 공통 상세 디자인(일차까지 디자인이 그리는 템플릿)을 쓰는 상품에만 보인다 */
const usesCommonDesign = (p: TourProduct) => (p.detailBlocks ?? []).some((b) => b.type === 'design' && !!getDesignTemplate((b.content as DesignBlockContent)?.templateId ?? '')?.dayByDay);

/**
 * 같은 코스의 다른 타입 상품: 카테고리 · 상품명 · 기간이 모두 같고 타입만 다른 상품.
 * 그런 상품이 없으면(또는 둘 이상이라 고를 수 없으면) 비워 두고, 화면에서는 단추를 그리지 않는다.
 */
function useCoursePairs(product: TourProduct): Partial<Record<TourKind, string>> {
    const related = useRelatedTours(product.id, product.category, 200);
    return useMemo(() => {
        const key = (p: { name?: string; duration?: string }) => `${p.name ?? ''}|${p.duration ?? ''}`.replace(/\s+/g, '');
        const same = related.filter((p) => p.category === product.category && key(p) === key(product));
        const out: Partial<Record<TourKind, string>> = {};
        for (const { kind } of TOUR_TYPES) {
            const hits = same.filter((p) => tourKind(p) === kind);
            if (hits.length === 1) out[kind] = productPath(hits[0].id);
        }
        return out;
    }, [related, product]);
}

export function TourTypes({ product, compact = false }: { product: TourProduct; compact?: boolean }) {
    if (usesTemplate(product, RIDING)) return <TypeChoice compact={compact} />;
    return usesCommonDesign(product) ? <TypeTabs product={product} s={compact ? MOBILE : PC} /> : null;
}

/** 승마 상품 — 승마 공통 시안(2026-12-30)의 「어디서 시작 · 어디서 묵는지」 안내. 시안 그대로이고 상품마다 달라지는 글은 없다 */
function TypeChoice({ compact }: { compact: boolean }) {
    const ref = useRef<HTMLDivElement>(null);
    const inner = useMemo(() => ({ __html: compact ? typeChoice.mobile : typeChoice.pc }), [compact]);
    useEffect(() => (ref.current ? startMotion(ref.current) : undefined), [inner]);
    const width = compact ? MOBILE.canvas : PC.canvas;
    return (
        <ScaledDesign canvasWidth={width}>
            <style>{BASE_CSS}</style>
            <div
                ref={ref}
                className="csn"
                lang="ja"
                style={{ width, background: '#fff', color: '#111315', overflow: 'hidden', wordBreak: 'auto-phrase' as never, lineBreak: 'strict', fontFamily: "'Pretendard JP Variable','Pretendard JP',-apple-system,sans-serif" }}
                dangerouslySetInnerHTML={inner}
            />
        </ScaledDesign>
    );
}

function TypeTabs({ product, s }: { product: TourProduct; s: typeof PC }) {
    const kind = tourKind(product);
    const cur = TOUR_TYPES.findIndex((t) => t.kind === kind);
    const [i, setI] = useState(Math.max(0, cur));
    const pairs = useCoursePairs(product);
    const ref = useRef<HTMLDivElement>(null);
    const from = useRef<[number, number] | null>(null);
    // 다른 탭의 사진은 이 칸이 화면에 들어온 뒤에 받는다
    const [seen, setSeen] = useState(false);

    useEffect(() => (ref.current ? startMotion(ref.current) : undefined), []);
    useEffect(() => {
        const el = ref.current;
        if (!el || seen) return;
        const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setSeen(true));
        io.observe(el);
        return () => io.disconnect();
    }, [seen]);

    const onTouchStart = (e: TouchEvent) => { from.current = [e.touches[0].clientX, e.touches[0].clientY]; };
    const onTouchEnd = (e: TouchEvent) => {
        if (!from.current) return;
        const dx = e.changedTouches[0].clientX - from.current[0];
        const dy = e.changedTouches[0].clientY - from.current[1];
        from.current = null;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) setI(Math.min(2, Math.max(0, i + (dx < 0 ? 1 : -1))));
    };

    const foot: CSSProperties = {
        display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box', width: '100%', height: s.btnH, margin: `${s.btnTop}px 0 0`,
        borderRadius: s.btnRound, fontSize: s.btnFont, lineHeight: 1, letterSpacing: '-0.02em', fontWeight: 700,
    };

    return (
        <ScaledDesign canvasWidth={s.canvas}>
            <style>{CSS}</style>
            <section
                ref={ref}
                className="ttypes"
                lang="ja"
                aria-label="ツアータイプの比較"
                style={{ width: s.canvas, boxSizing: 'border-box', padding: s.pad, background: '#fff', color: '#111315', overflow: 'hidden', wordBreak: 'auto-phrase' as never, lineBreak: 'strict', fontFamily: "'Pretendard JP Variable','Pretendard JP',-apple-system,sans-serif" }}
            >
                <div data-mo="rise" style={{ textAlign: 'center' }}>
                    <h2 style={{ margin: 0, fontSize: s.h2, lineHeight: 1.36, letterSpacing: '-0.02em', fontWeight: 800, color: '#111315' }}>
                        <span style={{ fontWeight: 400 }}>{TYPES_HEAD.light}</span><br />{TYPES_HEAD.bold}
                    </h2>
                    <p style={{ margin: s.subGap, fontSize: s.sub, lineHeight: 1.6, color: '#50565B' }}>{TYPES_HEAD.sub}</p>
                </div>

                <div data-mo="rise" style={{ marginBottom: s.tableGap }}>
                    <table aria-label="3タイプの比較" style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
                        <colgroup><col style={{ width: s.colW }} /><col /><col /><col /></colgroup>
                        <thead>
                            <tr>
                                <td />
                                {TOUR_TYPES.map((t, k) => (
                                    <th key={t.kind} scope="col" style={{ padding: s.headPad, fontWeight: 800 }}>
                                        <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: s.headH, borderRadius: s.headRound, background: THUMB[k], color: INK[k], fontSize: s.headFont, lineHeight: 1, letterSpacing: '-0.03em', whiteSpace: 'nowrap', boxShadow: k === 1 ? undefined : 'inset 0 0 0 1px #DCE5E2' }}>{KIND_LABEL[t.kind]}</span>
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {TYPES_TABLE.map((r) => (
                                <tr key={r.label}>
                                    <th scope="row" style={{ padding: `${s.cellY}px 0`, borderTop: '1px solid #DCE1E3', textAlign: 'left', fontSize: s.rowFont, lineHeight: 1.35, fontWeight: 400, letterSpacing: '-0.02em', color: '#50565B', whiteSpace: 'nowrap' }}>{r.label}</th>
                                    {r.cells.map((c, k) => (
                                        <td key={k} style={{ padding: `${s.cellY}px ${s.cellX}px`, borderTop: '1px solid #DCE1E3', textAlign: 'center', fontSize: s.cellFont, lineHeight: 1.35, fontWeight: 700, letterSpacing: '-0.03em', color: k === r.mark ? '#02705E' : '#111315' }}>{c}</td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: s.sameGap, padding: s.samePad, borderRadius: s.sameRound, background: '#EDFAF6', color: '#02705E', fontSize: s.sameFont, lineHeight: 1.4, letterSpacing: '-0.03em' }}>
                        <svg width={s.check} height={s.check} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none' }}><path d="M4 12.500l5.500 5.500L20 7" /></svg>
                        <span>{TYPES_SAME.text}<b style={{ fontWeight: 800 }}>{TYPES_SAME.bold}</b></span>
                    </div>
                </div>

                <div role="tablist" aria-label="ツアータイプを選ぶ" style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', padding: s.tabPad, borderRadius: 99, background: '#E9EDED' }}>
                    <span
                        aria-hidden="true"
                        className="mv"
                        style={{ position: 'absolute', left: s.tabPad, top: s.tabPad, bottom: s.tabPad, width: `calc((100% - ${s.tabPad * 2}px) / 3)`, borderRadius: 99, boxShadow: s.thumbShadow, transform: `translateX(${i * 100}%)`, transition: 'transform .45s cubic-bezier(.3,.9,.3,1)' }}
                    >
                        {THUMB.map((bg, k) => <span key={k} style={{ position: 'absolute', inset: 0, borderRadius: 99, background: bg, opacity: k === i ? 1 : 0, transition: 'opacity .35s ease' }} />)}
                    </span>
                    {TOUR_TYPES.map((t, k) => (
                        <button
                            key={t.kind}
                            type="button"
                            role="tab"
                            id={`ttypes-tab-${t.kind}`}
                            aria-controls={`ttypes-panel-${t.kind}`}
                            aria-selected={k === i}
                            onClick={() => setI(k)}
                            style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9, minWidth: 0, height: s.tabH, margin: 0, padding: 0, border: 0, borderRadius: 99, background: 'transparent', color: k === i ? INK[k] : '#50565B', fontFamily: 'inherit', fontSize: s.tabFont, lineHeight: 1, fontWeight: k === i ? 800 : 600, letterSpacing: '-0.03em', whiteSpace: 'nowrap', cursor: 'pointer', transition: 'color .3s ease' }}
                        >
                            {s.icon > 0 && <svg width={s.icon} height={s.icon} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ flex: 'none' }}><path fillRule="evenodd" d={t.icon} /></svg>}
                            {KIND_LABEL[t.kind]}
                        </button>
                    ))}
                </div>

                <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', marginTop: s.top, overflow: 'hidden', borderRadius: s.round }}>
                    {TOUR_TYPES.map((t, k) => {
                        const on = k === i;
                        const go = pairs[t.kind];
                        return (
                            <div
                                key={t.kind}
                                className="mv"
                                role="tabpanel"
                                id={`ttypes-panel-${t.kind}`}
                                aria-labelledby={`ttypes-tab-${t.kind}`}
                                style={{ gridArea: '1 / 1', display: 'flex', flexDirection: 'column', minWidth: 0, borderRadius: s.round, overflow: 'hidden', background: '#F4F6F6', opacity: on ? 1 : 0, visibility: on ? 'visible' : 'hidden', transform: `translateX(${on ? 0 : k < i ? -36 : 36}px)`, transition: `opacity .35s ease, transform .45s cubic-bezier(.2,.8,.2,1), visibility 0s linear ${on ? '0s' : '.35s'}` }}
                            >
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: s.gap }}>
                                    {t.photos.map((p) => (
                                        <div key={p.src} style={{ position: 'relative', minWidth: 0, height: s.photoH, overflow: 'hidden' }}>
                                            {(on || seen) && (
                                                <img
                                                    className="mv"
                                                    loading="lazy"
                                                    decoding="async"
                                                    fetchPriority="low"
                                                    sizes={s.canvas === 860 ? '378px' : '50vw'}
                                                    srcSet={[400, 600, 800].map((w) => `/img/types/${p.src}-${w}.webp ${w}w`).join(', ')}
                                                    src={`/img/types/${p.src}-800.webp`}
                                                    alt={p.alt}
                                                    style={{ display: 'block', width: '100%', height: '100%', maxWidth: 'none', objectFit: 'cover', transform: `scale(${on ? 1 : 1.08})`, transition: 'transform .8s cubic-bezier(.2,.8,.2,1)' }}
                                                />
                                            )}
                                            {p.tag && <span style={{ position: 'absolute', left: s.tagAt, bottom: s.tagAt, padding: s.tagPad, borderRadius: 99, background: 'rgba(4,20,18,.78)', color: '#fff', fontSize: s.tagFont, lineHeight: 1.2, fontWeight: 700, whiteSpace: 'nowrap' }}>{p.tag}</span>}
                                        </div>
                                    ))}
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', flex: 1, padding: s.body }}>
                                    <h3 style={{ margin: 0, fontSize: s.h3, lineHeight: 1.3, letterSpacing: '-0.025em', fontWeight: 800, color: '#111315' }}>
                                        <span style={{ fontWeight: 400 }}>{t.title[0]}</span><br />{t.title[1]}
                                    </h3>
                                    <p style={{ margin: `${s.textGap}px 0 0`, fontSize: s.text, lineHeight: 1.65, letterSpacing: '-0.01em', color: '#3C4246', textWrap: 'pretty' }}>{t.text}</p>
                                    {/* 단추가 없는 타입은 글과 표 사이가 벌어지지 않게 바로 붙인다 */}
                                    <div style={{ marginTop: k === cur || go ? 'auto' : 0, paddingTop: s.rowsTop }}>
                                        {t.rows.map((r) => (
                                            <div key={r.label} style={{ display: 'grid', gridTemplateColumns: s.cols, alignItems: 'baseline', padding: `${s.rowPad}px 0`, borderTop: '1px solid #DCE1E3' }}>
                                                <div style={{ fontSize: s.label, lineHeight: 1.4, color: '#50565B' }}>{r.label}</div>
                                                <div style={{ fontSize: s.value, lineHeight: 1.4, fontWeight: 700, letterSpacing: '-0.02em', color: r.mark ? '#02705E' : '#111315' }}>{r.value}</div>
                                            </div>
                                        ))}
                                        {k === cur ? (
                                            <div style={{ ...foot, background: '#E6EAEB', color: '#50565B' }}>{TYPES_NOW}</div>
                                        ) : go ? (
                                            <Link to={go} style={{ ...foot, gap: s.btnGap, background: '#02705E', color: '#fff', textDecoration: 'none' }}>
                                                {typesGo(KIND_LABEL[t.kind])}
                                                <svg width={s.arrow} height={s.arrow} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
                                            </Link>
                                        ) : null}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
                <p style={{ margin: `${s.noteTop}px 0 0`, fontSize: s.note, lineHeight: 1.65, color: '#50565B' }}>{TYPES_NOTES.map((n) => <span key={n} style={{ display: 'block' }}>{n}</span>)}</p>
            </section>
        </ScaledDesign>
    );
}
