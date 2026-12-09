import type { CSSProperties, ReactNode } from 'react';
import { SEED } from '../../../../design-system';
import { productImageSet, productImageUrl } from '../../../../utils/productImage';
import type { CustomScene, CustomSceneCard } from './custom';
import { sceneIcon } from './sceneIcons';
import type { SceneDay } from './types';

/**
 * 「일차 장면 관리」에서 만든 장면의 고객 화면 — 시안 「중앙몽골 여행지」 장면(boards/central)과 같은 배치 · 크기를 React 로 그린다.
 * 시안 캔버스와 같은 폭(휴대폰 430 · PC 860)에 px 그대로 그리고, 바깥(ScaledDesign · 시안 보드)이 화면 폭에 맞춰 줄인다.
 *   제목(N日目 + 지역) → 굵은 한 줄 · 소개 → 사진(1장 또는 1+2) → 영문 라벨 · 이동 시간 · 식사 · 숙소(누르면 숙소 사진 · 설명) · 편의 표시
 *   | 일정(제목 · 부제 · 줄) → 활동 아이콘 → 큰 사진(제목 · 설명) · 사진 카드(설명 한 줄) → TIP
 * 값(제목 · 이동 · 식사 · 숙소 · 일정 줄)은 그 상품의 일정 탭(day.values), 사진 · 글은 장면.
 */
export type CanvasVariant = 'pc' | 'mobile';

const WHITE = 'var(--seed-static-color-static-white)';
/** 시안 장면의 크기표 — boards/central/scenes.{mobile,pc}.json 에서 옮김 */
const S = {
    mobile: {
        w: 430, top: 55, end: 55, h2: 28, h2gap: 8, subM: '12px 20px 0', sub: 13, descM: '5px 20px 0', desc: 13,
        colTop: 24, big: 180, small: 150, colGap: 3,
        infoPad: '24px 14px 26px', infoCols: '0.85fr 1.15fr', infoGap: 14,
        labGap: 8, labPb: 12, lab: 17, move: 12, mealPad: '10px 0', mealGap: 10, meal: 13, mealLh: 1.9,
        stayPad: '10px 0', stayGap: 6, stayIco: 17, stayLab: 12, stay: 15, chev: 14,
        popLeft: -4, popW: 260, popImg: 130, popPad: '14px 16px 16px', popTitle: 15, popDesc: 13, popNote: 12,
        chipPad: '5px 9px', chip: 12, chipGap: 4, chipIco: 12, chipsGap: 5,
        tlPad: 22, tlLine: 5, tlLineTop: 16, tlDotTop: 8, tlDot: 12, tlDotB: 3, tlTitle: 20, tlSubM: 2, tlSub: 12, tlLinesM: 10, tlLines: 13, tlLh: 1.85,
        actTop: 22, actGap: '10px 2px', actW: 54, actInGap: 6, actBox: 42, actB: 2, actIco: 20, actLab: 10,
        featTop: 24, wide: [308, 275], wideX: 20, wideB: 20, wideT: 19, wideBodyM: 6, wideBody: 13,
        rowPad: 14, rowFirst: 16, rowGap: 8, card: { 1: 210, 2: 190, 3: 140 } as Record<number, number>, capB: 12, cap: 13, spacer: 16,
        tipM: '16px 14px 0', tipPad: '16px 18px', tip: 13,
    },
    pc: {
        w: 860, top: 110, end: 110, h2: 50, h2gap: 14, subM: '24px 40px 0', sub: 21, descM: '10px 40px 0', desc: 18,
        colTop: 48, big: 360, small: 300, colGap: 6,
        infoPad: '60px 50px 64px', infoCols: '0.8fr 1.2fr', infoGap: 40,
        labGap: 16, labPb: 20, lab: 30, move: 18, mealPad: '18px 0', mealGap: 22, meal: 21, mealLh: 1.85,
        stayPad: '20px 0', stayGap: 10, stayIco: 24, stayLab: 16, stay: 21, chev: 14,
        popLeft: -74, popW: 340, popImg: 170, popPad: '18px 20px 20px', popTitle: 19, popDesc: 16, popNote: 15,
        chipPad: '8px 14px', chip: 16, chipGap: 6, chipIco: 14, chipsGap: 8,
        tlPad: 40, tlLine: 9, tlLineTop: 26, tlDotTop: 14, tlDot: 20, tlDotB: 5, tlTitle: 40, tlSubM: 6, tlSub: 19, tlLinesM: 18, tlLines: 21, tlLh: 1.8,
        actTop: 48, actGap: '22px 18px', actW: 92, actInGap: 10, actBox: 72, actB: 3, actIco: 34, actLab: 16,
        featTop: 50, wide: [560, 500], wideX: 50, wideB: 44, wideT: 34, wideBodyM: 12, wideBody: 20,
        rowPad: 50, rowFirst: 36, rowGap: 14, card: { 1: 420, 2: 380, 3: 270 } as Record<number, number>, capB: 22, cap: 22, spacer: 36,
        tipM: '30px 50px 0', tipPad: '30px 36px', tip: 19,
    },
};
type Size = (typeof S)['mobile'];

/** 장면 CSS(숙소 팝업 화살표 · 기본 표시 끄기) — 한 번만 넣는다 */
const CSS = '.cs-canvas summary::-webkit-details-marker{display:none}.cs-canvas .cs-pop[open] .cs-chev{transform:rotate(180deg)}.cs-canvas div,.cs-canvas span{text-wrap:pretty}';

const ALT = 'モンゴル旅行・モンゴルツアー';
const lineList = (s: string | undefined) => (s ?? '').split('\n').map((x) => x.trim()).filter(Boolean);

function Photo({ src, alt, sizes, pos }: { src: string; alt: string; sizes: string; pos?: string }) {
    const set = productImageSet(src);
    return (
        <img
            src={productImageUrl(src, 1280)}
            srcSet={set || undefined}
            sizes={set ? sizes : undefined}
            alt={alt}
            loading="lazy"
            decoding="async"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: pos || 'center' }}
        />
    );
}

/** 사진을 누르면 확대 — 장면의 사진 전체를 넘겨 다음 · 이전으로 볼 수 있게 */
function Zoom({ onOpen, children, style, label }: { onOpen?: () => void; children: ReactNode; style: CSSProperties; label: string }) {
    if (!onOpen) return <div style={style}>{children}</div>;
    return (
        <button type="button" onClick={onOpen} aria-label={`${label}の写真を拡大`} style={{ ...style, display: 'block', width: '100%', padding: 0, border: 0, cursor: 'zoom-in', textAlign: 'inherit', font: 'inherit' }}>
            {children}
        </button>
    );
}

const svgProps = (size: number, w: number) => ({
    width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: w,
    strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true,
});

/**
 * 사진 카드 배치 — 설명 글(body)이 있는 사진은 화면 폭 큰 사진, 없는 사진은 이어진 것끼리 2장씩 한 줄
 * (홀수면 마지막 한 장은 한 줄 전체). 시안 「사진 2장 + 1장」 배치와 같다.
 */
type Block = { kind: 'wide'; card: CustomSceneCard } | { kind: 'row'; cards: CustomSceneCard[] };
export function layoutCards(cards: CustomSceneCard[]): Block[] {
    const out: Block[] = [];
    let run: CustomSceneCard[] = [];
    const flush = () => {
        for (let i = 0; i < run.length; i += 2) out.push({ kind: 'row', cards: run.slice(i, i + 2) });
        run = [];
    };
    for (const c of cards) {
        if (!c.image) continue;
        if (c.body?.trim()) { flush(); out.push({ kind: 'wide', card: c }); } else run.push(c);
    }
    flush();
    return out;
}

export function CustomSceneCanvas({ scene, day, variant, onOpen }: { scene: CustomScene; day: SceneDay; variant: CanvasVariant; onOpen?: (images: string[], index: number) => void }) {
    const s: Size = S[variant];
    const v = day.values;
    const title = (v.title || scene.region || '').trim();
    const lines = lineList(v.lines);
    const meals = ([['朝食', v.breakfast], ['昼食', v.lunch], ['夕食', v.dinner]] as [string, string | undefined][])
        .map(([k, x]) => [k, (x ?? '').trim()] as [string, string])
        .filter(([, x]) => x && x !== '-');
    const stay = (v.stay || '').trim();
    const top = scene.photos.filter(Boolean).slice(0, 3);
    const blocks = layoutCards(scene.cards);
    const acts = scene.activities.filter((a) => a.label.trim());
    const all = [...top, ...blocks.flatMap((b) => (b.kind === 'wide' ? [b.card.image] : b.cards.map((c) => c.image)))];
    const zoom = (src: string) => (onOpen ? () => onOpen(all, Math.max(0, all.indexOf(src))) : undefined);
    const px = (w: number) => `${Math.round(w)}px`;
    const inner = s.w - s.rowPad * 2;
    let wideNo = 0;

    return (
        <div className="cs-canvas" style={{ width: s.w, margin: '0 auto', background: SEED.color.paperDefault, color: SEED.color.gray900, overflow: 'hidden', wordBreak: 'auto-phrase', lineBreak: 'strict' } as CSSProperties}>
            <style>{CSS}</style>
            <section style={{ padding: `${s.top}px 0 0` }}>
                <h2 style={{ margin: 0, textAlign: 'center', fontSize: s.h2, fontWeight: 700, letterSpacing: '-0.045em', color: SEED.color.gray900 }}>
                    {v.day || day.day}日目{title && <span style={{ marginLeft: s.h2gap, color: SEED.color.primary }}>{title}</span>}
                </h2>
                {scene.subtitle && <div style={{ margin: s.subM, textAlign: 'center', fontSize: s.sub, fontWeight: 700, color: SEED.color.gray900, whiteSpace: 'pre-line' }}>{scene.subtitle}</div>}
                {scene.intro && <div style={{ margin: s.descM, textAlign: 'center', fontSize: s.desc, lineHeight: 1.75, color: SEED.color.gray600, whiteSpace: 'pre-line' }}>{scene.intro}</div>}

                {top.length > 0 && (
                    <div style={{ marginTop: s.colTop }}>
                        <Zoom onOpen={zoom(top[0])} label={title} style={{ position: 'relative', height: s.big, overflow: 'hidden', background: SEED.color.gray100 }}>
                            <Photo src={top[0]} alt={`${title}｜${ALT}`} sizes={px(s.w)} />
                        </Zoom>
                        {top.length > 1 && (
                            <div style={{ marginTop: s.colGap, display: 'grid', gridTemplateColumns: top.length > 2 ? '1fr 1fr' : '1fr', gap: s.colGap }}>
                                {top.slice(1).map((src) => (
                                    <Zoom key={src} onOpen={zoom(src)} label={title} style={{ position: 'relative', height: s.small, overflow: 'hidden', background: SEED.color.gray100 }}>
                                        <Photo src={src} alt={`${title}｜${ALT}`} sizes={px(top.length > 2 ? s.w / 2 : s.w)} />
                                    </Zoom>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                <div style={{ padding: s.infoPad, background: SEED.color.paperDefault }}>
                    <div style={{ display: 'grid', gridTemplateColumns: s.infoCols, gap: s.infoGap, alignItems: 'start' }}>
                        <div>
                            {(scene.label || v.move) && (
                                <div style={{ display: 'flex', alignItems: 'baseline', gap: s.labGap, flexWrap: 'wrap', paddingBottom: s.labPb, borderBottom: `1px solid ${SEED.color.gray200}` }}>
                                    {scene.label && <span style={{ fontSize: s.lab, fontWeight: 700, color: SEED.color.primary, letterSpacing: '-0.01em' }}>{scene.label}</span>}
                                    {v.move?.trim() && <span style={{ fontSize: s.move, fontWeight: 700, color: SEED.color.gray500 }}>{v.move.trim()}</span>}
                                </div>
                            )}
                            {meals.length > 0 && (
                                <div style={{ padding: s.mealPad, borderBottom: `1px solid ${SEED.color.gray200}` }}>
                                    {meals.map(([k, x]) => (
                                        <div key={k} style={{ display: 'flex', gap: s.mealGap, fontSize: s.meal, lineHeight: s.mealLh }}>
                                            <span style={{ fontWeight: 700, color: SEED.color.gray900, flexShrink: 0, whiteSpace: 'nowrap' }}>{k}</span>
                                            <span style={{ color: SEED.color.gray700 }}>{x}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                            {stay && <Stay s={s} v={v} stay={stay} variant={variant} amenities={scene.amenities} />}
                        </div>

                        {(title || scene.timelineSub || lines.length > 0) && (
                            <div style={{ position: 'relative', paddingLeft: s.tlPad }}>
                                <div aria-hidden="true" style={{ position: 'absolute', left: s.tlLine, top: s.tlLineTop, bottom: 0, width: 1.5, background: SEED.color.gray300 }} />
                                <div aria-hidden="true" style={{ position: 'absolute', left: 0, top: s.tlDotTop, width: s.tlDot, height: s.tlDot, boxSizing: 'border-box', borderRadius: '50%', border: `${s.tlDotB}px solid ${SEED.color.primary}`, background: SEED.color.paperDefault }} />
                                {title && <div style={{ fontSize: s.tlTitle, lineHeight: 1.25, fontWeight: 700, letterSpacing: '-0.04em', color: SEED.color.gray900 }}>{title}</div>}
                                {scene.timelineSub && <div style={{ marginTop: s.tlSubM, fontSize: s.tlSub, fontWeight: 700, color: SEED.color.gray600 }}>{scene.timelineSub}</div>}
                                {lines.length > 0 && (
                                    <div style={{ marginTop: s.tlLinesM, fontSize: s.tlLines, lineHeight: s.tlLh, color: SEED.color.gray900 }}>
                                        {lines.map((l, i) => <div key={i}>{l}</div>)}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {acts.length > 0 && (
                        <div style={{ marginTop: s.actTop, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: s.actGap }}>
                            {acts.map((a, i) => {
                                const ic = sceneIcon(a.icon);
                                return (
                                    <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: s.actInGap, width: s.actW }}>
                                        <div style={{ width: s.actBox, height: s.actBox, boxSizing: 'border-box', borderRadius: 8, border: `${s.actB}px solid ${SEED.color.primary}`, background: SEED.color.paperDefault, display: 'flex', alignItems: 'center', justifyContent: 'center', color: SEED.color.primary }}>
                                            {ic && <svg {...svgProps(s.actIco, 1.7)} dangerouslySetInnerHTML={{ __html: ic.svg }} />}
                                        </div>
                                        <span style={{ fontSize: s.actLab, fontWeight: 700, color: SEED.color.gray600, textAlign: 'center', lineHeight: 1.3, letterSpacing: '-0.03em' }}>{a.label}</span>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {(blocks.length > 0 || scene.tip) && (
                    <div style={{ background: SEED.color.paperDefault, paddingTop: blocks.length ? s.featTop : 0 }}>
                        {blocks.map((b, bi) => {
                            if (b.kind === 'wide') {
                                const h = s.wide[Math.min(wideNo++, 1)];
                                const c = b.card;
                                // 둘째 큰 사진부터는 시안처럼 위를 띄운다
                                const gap = bi > 0 ? <div style={{ height: s.spacer }} /> : null;
                                return (
                                    <div key={bi}>
                                        {gap}
                                        <Zoom onOpen={zoom(c.image)} label={c.title || title} style={{ position: 'relative', height: h, overflow: 'hidden', background: SEED.color.gray900, color: WHITE }}>
                                            <Photo src={c.image} alt={`${c.title || title}｜${ALT}`} sizes={px(s.w)} />
                                            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(0,0,0,0) 35%, rgba(0,0,0,0.45) 62%, rgba(0,0,0,0.85) 100%)' }} />
                                            <div style={{ position: 'absolute', left: s.wideX, right: s.wideX, bottom: s.wideB, color: WHITE, textAlign: 'left' }}>
                                                {c.title && <div style={{ fontSize: s.wideT, lineHeight: 1.35, fontWeight: 700, letterSpacing: '-0.03em', textShadow: '0 2px 14px rgba(0,0,0,0.4)' }}>{c.title}</div>}
                                                <div style={{ marginTop: c.title ? s.wideBodyM : 0, fontSize: s.wideBody, lineHeight: 1.7, fontWeight: 400, color: 'rgba(255,255,255,0.92)', whiteSpace: 'pre-line' }}>{c.body}</div>
                                            </div>
                                        </Zoom>
                                    </div>
                                );
                            }
                            const n = b.cards.length;
                            // 큰 사진 바로 뒤의 줄은 위를 띄우고, 줄끼리는 카드 사이 간격만큼
                            const afterWide = bi === 0 || blocks[bi - 1].kind === 'wide';
                            const pad = afterWide ? `${s.rowFirst}px ${s.rowPad}px 0` : `0 ${s.rowPad}px`;
                            const mt = afterWide ? 0 : s.rowGap;
                            return (
                                <div key={bi} style={{ padding: pad, marginTop: mt, display: 'grid', gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, gap: s.rowGap }}>
                                    {b.cards.map((c, ci) => (
                                        <Zoom key={ci} onOpen={zoom(c.image)} label={c.title || title} style={{ position: 'relative', height: s.card[n] ?? s.card[2], borderRadius: 8, overflow: 'hidden', background: SEED.color.gray100 }}>
                                            <Photo src={c.image} alt={`${c.title || title}｜${ALT}`} sizes={px((inner - s.rowGap * (n - 1)) / n)} />
                                            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(0,0,0,0.25) 0%, rgba(0,0,0,0) 30%, rgba(0,0,0,0) 65%, rgba(0,0,0,0.35) 100%)' }} />
                                            {c.title && <div style={{ position: 'absolute', bottom: s.capB, left: 0, right: 0, textAlign: 'center', padding: '0 8px', fontSize: s.cap, lineHeight: 1.3, fontWeight: 700, color: WHITE, textShadow: '0 2px 8px rgba(0,0,0,0.6)' }}>{c.title}</div>}
                                        </Zoom>
                                    ))}
                                </div>
                            );
                        })}
                        {scene.tip && (
                            <div style={{ margin: s.tipM, padding: s.tipPad, borderRadius: 8, background: SEED.color.gray50, textAlign: 'center', fontSize: s.tip, lineHeight: 1.7, color: SEED.color.gray700, whiteSpace: 'pre-line' }}>
                                <b style={{ color: SEED.color.mint700 }}>TIP</b> · {scene.tip}
                            </div>
                        )}
                    </div>
                )}
            </section>
            <div style={{ height: s.end }} />
        </div>
    );
}

/** 숙소 줄 — 누르면 숙소 사진 · 이름 · 설명 · 메모가 뜬다(시안과 같은 details 팝업). 편의 표시는 줄 아래 */
function Stay({ s, v, stay, variant, amenities }: { s: Size; v: Record<string, string>; stay: string; variant: CanvasVariant; amenities: string[] }) {
    const chips = amenities.filter(Boolean);
    const chipRow = chips.length > 0 && (
        <div style={{ marginTop: variant === 'pc' ? 14 : 6, display: 'flex', flexWrap: 'wrap', gap: s.chipsGap }}>
            {chips.map((c) => (
                <span key={c} style={{ display: 'inline-flex', alignItems: 'center', gap: s.chipGap, padding: s.chipPad, borderRadius: 999, background: SEED.color.mint50, fontSize: s.chip, fontWeight: 700, color: SEED.color.mint700 }}>
                    <svg {...svgProps(s.chipIco, 2.6)}><path d="M5 12l5 5 9-10" /></svg>{c}
                </span>
            ))}
        </div>
    );
    const img = (v.stay_img || '').trim();
    const head = (v.stay_title || stay).trim();
    const desc = [v.stay_desc, v.room].map((x) => (x || '').trim()).filter(Boolean).join('\n');
    const note = (v.stay_note || '').trim();
    const hasPop = !!(img || desc || note);
    return (
        <div style={{ padding: s.stayPad, borderBottom: `1px solid ${SEED.color.gray200}` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: s.stayGap, flexWrap: 'wrap' }}>
                <span style={{ display: 'inline-flex', color: SEED.color.primary }}><svg {...svgProps(s.stayIco, 2)}><path d="M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6" /></svg></span>
                <span style={{ fontSize: s.stayLab, fontWeight: 700, color: SEED.color.gray500 }}>宿泊</span>
                {hasPop ? (
                    <details className="cs-pop" style={{ position: 'relative' }}>
                        <summary aria-label={`${stay}の宿泊情報を見る`} style={{ listStyle: 'none', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 44, fontSize: s.stay, fontWeight: 700, color: SEED.color.gray900 }}>
                            <span>{stay}</span>
                            <span className="cs-chev" style={{ display: 'inline-flex', transition: 'transform .2s', color: SEED.color.mint700 }}><svg {...svgProps(s.chev, 2.4)}><path d="M6 9l6 6 6-6" /></svg></span>
                        </summary>
                        <div style={{ position: 'absolute', zIndex: 5, left: s.popLeft, top: 'calc(100% + 8px)', width: s.popW, boxSizing: 'border-box', borderRadius: 8, overflow: 'hidden', background: SEED.color.paperDefault, boxShadow: '0 12px 36px rgba(0,0,0,0.18)' }}>
                            {img && <div style={{ position: 'relative', height: s.popImg, background: SEED.color.gray100 }}><Photo src={img} alt={`${head}｜${ALT}`} sizes={`${s.popW}px`} /></div>}
                            <div style={{ padding: s.popPad }}>
                                <div style={{ fontSize: s.popTitle, fontWeight: 700, color: SEED.color.gray900 }}>{head}</div>
                                {desc && <div style={{ marginTop: 8, fontSize: s.popDesc, lineHeight: 1.65, color: SEED.color.gray600, whiteSpace: 'pre-line' }}>{desc}</div>}
                                {note && <div style={{ marginTop: 12, fontSize: s.popNote, fontWeight: 700, color: SEED.color.mint700 }}>{note}</div>}
                            </div>
                        </div>
                    </details>
                ) : (
                    <span style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, fontSize: s.stay, fontWeight: 700, color: SEED.color.gray900 }}>{stay}</span>
                )}
            </div>
            {chipRow}
        </div>
    );
}
