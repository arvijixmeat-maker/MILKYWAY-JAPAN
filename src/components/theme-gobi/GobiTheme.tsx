import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { LINE_URL } from '../common-shell/seed';
import { linkTo, useGo } from '../home-mobile/homeMobileData';
import { SEED } from '../../design-system';
import { GOBI_DAY, GOBI_END, GOBI_HERO, GOBI_NIGHT, GOBI_PLAYS, GOBI_POINTS, GOBI_SPOTS, GOBI_TOURS, type GobiGalleryBlock, type GobiShot, type GobiTile } from '../../lib/gobiTheme';
import { productPath } from '../../lib/tourPath';
import { KH_CSS, useReveal } from '../theme-khuvsgul/khuvsgulMotion';
import { CAMEL, SPOT_CLIP, STARS, TITLE_ART } from './gobiArt';

/**
 * ゴビ砂漠テーマページ — 강토의 시안 「ゴビ砂漠 テーマ紹介」(PC 860 · 휴대폰 430)을 그대로 옮긴 화면.
 * 배치 · 간격 · 글자 · 색 · 움직임은 시안과 똑같아야 한다. 홉스굴 테마 화면과 같은 방법으로 PC 는 860 그대로 가운데에,
 * 휴대폰은 430 을 화면 너비에 맞춰 통째로 줄이고 늘린다(--u). 글 · 사진 목록은 src/lib/gobiTheme.ts.
 */
const BROWN = '#3A2114';
const SOFT = '#6A4C38';
const RED = '#B8431A';
const ORANGE = '#D2501F';
const CREAM = '#FFFCF6';
const GOLD = '#FFD79A';
const NUM = `'Montserrat', ${SEED.font}`;
const DIR = '/img/gobi/theme/';
/** 원본이 작아 큰 파일 하나만 있는 사진 */
const ONE_SIZE = new Set(['gerroom', 'trek']);
const photo = (img: string, pc: boolean) => `${DIR}${img}${pc || ONE_SIZE.has(img) ? '' : '-m'}.webp`;
/** 시안의 치수(px). 휴대폰에서는 화면 너비에 맞춰 바뀐다. */
const u = (n: number) => `calc(${n} * var(--u))`;
const fill: CSSProperties = { position: 'absolute', inset: 0, width: '100%', height: '100%' };
const center: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'center' };
const at = (s: GobiShot, pc: boolean) => (pc ? s.pos : s.posM ?? s.pos) ?? 'center';
const plainBtn: CSSProperties = { appearance: 'none', margin: 0, padding: 0, border: 0, cursor: 'pointer' };
const TREK_CSS = '@keyframes gbTrek{0%{transform:translateX(100%)}100%{transform:translateX(-48%)}}';

/** \n 을 줄바꿈으로 */
const lines = (s: string): ReactNode => s.split('\n').map((t, i) => (i ? [<br key={i} />, t] : t));

function Photo({ shot, pc, eager, style }: { shot: GobiShot; pc: boolean; eager?: boolean; style?: CSSProperties }) {
    return <img src={photo(shot.img, pc)} alt={shot.alt} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} style={{ ...fill, objectFit: 'cover', objectPosition: at(shot, pc), ...style }} />;
}

/** 시안의 선 아이콘(화살표 · 더하기 · 닫기) */
function Stroke({ d, size, width = 2.6, color = 'currentColor', style }: { d: string; size: number; width?: number; color?: string; style?: CSSProperties }) {
    return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" style={{ width: u(size), height: u(size), flex: 'none', ...style }}>
            <path d={d} />
        </svg>
    );
}

/* ───────── 첫 화면 ───────── */

function Hero({ pc }: { pc: boolean }) {
    const shots = [...GOBI_HERO.shots, { ...GOBI_HERO.shots[0], alt: '' }];
    const art = (viewH: number, d: string, color: string, w: number, h: number, style?: CSSProperties) => (
        <svg aria-hidden="true" viewBox={`0 0 1000 ${viewH}`} style={{ display: 'block', overflow: 'visible', width: u(w), height: u(h), ...style }}>
            <path d={d} fill={color} fillRule="evenodd" />
        </svg>
    );
    const dune = pc
        ? { box: '0 0 860 150', back: 'M0 93 C137 15 258 30 395 99 S705 3 860 75 V150 H0Z', front: 'M0 45 C172 135 309 112 481 60 S739 127 860 30 V150 H0Z' }
        : { box: '0 0 430 90', back: 'M0 55 C68 9 129 18 197 59 S352 1 430 45 V90 H0Z', front: 'M0 27 C86 81 154 67 240 36 S369 76 430 18 V90 H0Z' };
    return (
        <section style={{ position: 'relative', height: u(pc ? 900 : 620), overflow: 'hidden', background: '#6B3417' }}>
            <div className="kh" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: '500%', display: 'flex', animation: 'khSlide 24s cubic-bezier(.65,0,.35,1) infinite' }}>
                {shots.map((s, i) => (
                    <img key={i} src={photo(s.img, pc)} alt={s.alt} loading={i === 0 || i === 4 ? 'eager' : 'lazy'} fetchPriority={i === 0 ? 'high' : undefined} style={{ flex: '0 0 20%', width: '20%', height: '100%', objectFit: 'cover', objectPosition: at(s, pc) }} />
                ))}
            </div>
            <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'linear-gradient(180deg,rgba(96,38,8,.2) 0%,rgba(96,38,8,.32) 38%,rgba(96,38,8,.12) 60%,rgba(70,26,6,0) 100%)' }} />
            <div style={{ position: 'absolute', left: 0, right: 0, top: u(pc ? 210 : 150), color: '#fff' }}>
                <h1 data-m="hero" aria-label={GOBI_HERO.title} style={{ margin: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', filter: 'drop-shadow(0 6px 18px rgba(60,20,0,.42))' }}>
                    {art(126.9, TITLE_ART.sea, '#FFC65C', pc ? 468 : 250, pc ? 59 : 32, { marginLeft: u(pc ? -146 : -70) })}
                    {art(250.5, TITLE_ART.gobi, '#fff', pc ? 620 : 326, pc ? 155 : 82, { marginTop: u(pc ? 24 : 12) })}
                    {art(56, TITLE_ART.ridge, '#FFC65C', pc ? 620 : 326, pc ? 35 : 18, { marginTop: u(pc ? 14 : 8) })}
                </h1>
                <div style={{ marginTop: u(pc ? 22 : 14), textAlign: 'center', fontSize: u(pc ? 22 : 16), lineHeight: 1.5, fontWeight: 600, textShadow: '0 1px 10px rgba(60,20,0,.7)' }}>{GOBI_HERO.sub}</div>
            </div>
            {/* 모래언덕 사이를 지나가는 낙타 행렬 */}
            <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: u(pc ? 150 : 90), pointerEvents: 'none' }}>
                <svg viewBox={dune.box} preserveAspectRatio="none" style={fill}><path d={dune.back} fill="#C9702F" /></svg>
                <div className="kh" style={{ position: 'absolute', left: 0, width: '100%', bottom: u(pc ? 54 : 32), animation: 'gbTrek 52s linear -18s infinite' }}>
                    <div style={{ display: 'flex', gap: u(pc ? 18 : 10), alignItems: 'flex-end' }}>
                        {[1.4, 1.5, 1.6, 1.4, 1.5].map((sec, i) => (
                            <svg key={i} className="kh" viewBox="4 2 62 46" fill="#4A2411" style={{ flex: 'none', width: u(pc ? 62 : 38), height: u(pc ? 46 : 28), animation: `khBob ${sec}s ease-in-out ${(i * 0.3).toFixed(1)}s infinite alternate` }}>
                                {CAMEL.map((d) => <path key={d} d={d} />)}
                            </svg>
                        ))}
                    </div>
                </div>
                <svg viewBox={dune.box} preserveAspectRatio="none" style={{ position: 'absolute', left: 0, bottom: -1, width: '100%', height: '56%' }}><path d={dune.front} fill="#FBE9CB" /></svg>
            </div>
        </section>
    );
}

/* ───────── ポイント ───────── */

function Points({ pc }: { pc: boolean }) {
    const [open, setOpen] = useState(0);
    /** 닫힌 칸 너비 · 펼친 칸 글 너비 · 글 높이 */
    const s = pc ? { bar: 84, text: 458, foot: 142 } : { bar: 50, text: 223, foot: 128 };
    return (
        <section style={{ position: 'relative', padding: pc ? '50px 60px 60px' : `${u(40)} ${u(18)} ${u(46)}`, background: 'linear-gradient(180deg,#FBE9CB 0%,#F7D9A6 100%)', overflow: 'hidden' }}>
            <div data-m="up" style={{ textAlign: 'center', color: BROWN }}>
                <h2 style={{ margin: 0, fontSize: u(pc ? 46 : 27), lineHeight: 1.3, fontWeight: 800 }}><span style={{ color: RED }}>{GOBI_POINTS.brand}</span>{GOBI_POINTS.title}</h2>
                <div style={{ marginTop: u(pc ? 8 : 4), fontSize: u(pc ? 18 : 15), lineHeight: 1.45, fontWeight: 600, color: SOFT }}>{GOBI_POINTS.sub}</div>
            </div>
            <div data-m="stack" style={{ marginTop: u(pc ? 30 : 24), display: 'flex', gap: u(pc ? 10 : 7), height: u(pc ? 420 : 350) }}>
                {GOBI_POINTS.items.map((pt, k) => {
                    const on = k === open;
                    return (
                        <button
                            key={pt.tag}
                            type="button"
                            aria-expanded={on}
                            aria-label={pt.h.replace('\n', '')}
                            onClick={() => setOpen(k)}
                            style={{ ...plainBtn, textAlign: 'left', position: 'relative', flex: `${on ? 1 : 0} 1 ${u(s.bar)}`, minWidth: 0, height: '100%', borderRadius: u(s.bar / 2), overflow: 'hidden', background: '#7A2F12', boxShadow: '0 10px 24px rgba(120,60,10,.2)', transition: 'flex-grow .55s cubic-bezier(.3,.7,.2,1)' }}
                        >
                            <span style={{ display: 'block', position: 'absolute', left: 0, right: 0, top: 0, bottom: on ? u(s.foot) : u(0), overflow: 'hidden', transition: 'bottom .55s cubic-bezier(.3,.7,.2,1)' }}><Photo shot={pt} pc={pc} /></span>
                            <span aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg,rgba(70,26,6,0) 55%,rgba(70,26,6,.78) 100%)', opacity: on ? 0 : 1, transition: 'opacity .3s' }} />
                            <span
                                aria-hidden="true"
                                style={{
                                    position: 'absolute', left: 0, width: u(s.bar), color: '#fff', fontWeight: 800, opacity: on ? 0 : 1, transition: 'opacity .3s',
                                    ...(pc ? { bottom: 26, textAlign: 'center', fontSize: 17 } : { bottom: u(22), display: 'flex', justifyContent: 'flex-end', alignItems: 'center', writingMode: 'vertical-rl', fontSize: u(15), lineHeight: 1.2 }),
                                }}
                            >{pt.tag}</span>
                            <span style={{ display: 'block', position: 'absolute', left: 0, bottom: 0, width: u(s.text), height: u(s.foot), boxSizing: 'border-box', padding: pc ? '24px 30px 0' : `${u(16)} ${u(10)} 0 ${u(18)}`, color: '#fff', opacity: on ? 1 : 0, transition: 'opacity .35s' }}>
                                <span style={{ display: 'block', fontSize: u(pc ? 26 : 19), lineHeight: 1.3, fontWeight: 800 }}>{lines(pt.h)}</span>
                                <span style={{ display: 'block', marginTop: u(pc ? 6 : 5), fontSize: u(pc ? 16 : 12), lineHeight: 1.4, fontWeight: 600, color: GOLD }}>{lines(pt.t.join(pc ? '' : '\n'))}</span>
                            </span>
                            <span aria-hidden="true" style={{ ...center, position: 'absolute', right: u(pc ? 16 : 6), top: u(pc ? 16 : 6), width: u(pc ? 52 : 38), height: u(pc ? 52 : 38), borderRadius: '50%', background: on ? ORANGE : '#fff', color: on ? '#fff' : BROWN, boxShadow: '0 3px 10px rgba(70,26,6,.25)', transition: 'background .3s' }}>
                                <Stroke d="M4 12h16M13 5l7 7-7 7" size={pc ? 24 : 19} width={2.5} style={{ transform: on ? 'rotate(0deg)' : 'rotate(45deg)', transition: 'transform .45s' }} />
                            </span>
                        </button>
                    );
                })}
            </div>
        </section>
    );
}

/* ───────── 見どころ(지도) ───────── */

/** 지도 위 누르는 자리 [left, top, width, height] % 와 이름표 자리 [left, top] % · 휴대폰에서 다른 당김 */
const SPOT_BOX: Array<{ box: [number, number, number, number]; tag: [number, number]; pullM?: string }> = [
    { box: [5.61, 22.58, 23.04, 29.29], tag: [43, 107] },
    { box: [31.31, 26.39, 17.53, 23.53], tag: [124, 79] },
    { box: [22.78, 42.67, 16.63, 22.89], tag: [25, 115] },
    { box: [43.72, 49.79, 19.53, 25.33], tag: [53, 117], pullM: '-64%,10%' },
    { box: [64.42, 25.92, 16.76, 22.8], tag: [33, -15], pullM: '-42%,-50%' },
    { box: [69.35, 44.92, 16.88, 23.4], tag: [63, 116], pullM: '-66%,-50%' },
];

function DesertMap({ pc, at: now, onPick, style }: { pc: boolean; at: number; onPick: (k: number) => void; style: CSSProperties }) {
    return (
        <div style={{ position: 'absolute', ...style }}>
            <img src={`${DIR}map.webp`} alt="ゴビ砂漠の6つの見どころを描いた立体地図" loading="lazy" style={{ ...fill, filter: `drop-shadow(0 ${pc ? '18px 22px' : '12px 14px'} rgba(110,50,5,.32))` }} />
            {SPOT_CLIP.map((clipPath, k) => (
                <img key={k} src={`${DIR}map-on.webp`} alt="" loading="lazy" style={{ ...fill, clipPath, transition: 'opacity .25s', opacity: k === now ? 1 : 0 }} />
            ))}
            {GOBI_SPOTS.items.map((s, k) => {
                const on = k === now;
                const { box: [left, top, width, height], tag: [tx, ty], pullM } = SPOT_BOX[k];
                return (
                    <button key={s.name} type="button" aria-pressed={on} aria-label={`${s.name}を見る`} onClick={() => onPick(k)} style={{ ...plainBtn, background: 'transparent', position: 'absolute', left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` }}>
                        <span style={{ position: 'absolute', left: `${tx}%`, top: `${ty}%`, transform: `translate(${(!pc && pullM) || '-50%,-50%'})`, display: 'flex', alignItems: 'center', gap: u(pc ? 7 : 5), padding: pc ? '0 14px 0 6px' : `0 ${u(10)} 0 ${u(4)}`, height: u(pc ? 34 : 28), borderRadius: 999, fontSize: u(pc ? 15 : 12.5), fontWeight: 700, whiteSpace: 'nowrap', background: on ? BROWN : '#fff', color: on ? '#fff' : BROWN, boxShadow: '0 4px 12px rgba(110,50,5,.28)', transition: 'background .2s' }}>
                            <span style={{ ...center, position: 'relative', width: u(pc ? 23 : 20), height: u(pc ? 23 : 20), borderRadius: '50%', background: on ? ORANGE : BROWN, color: '#fff', fontFamily: NUM, fontSize: u(12), fontWeight: 800 }}>
                                {on && <span aria-hidden="true" className="kh" style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: '2px solid #E0622F', boxSizing: 'border-box', animation: 'khRing 1.8s ease-out infinite' }} />}
                                {k + 1}
                            </span>
                            {s.name}
                        </span>
                    </button>
                );
            })}
        </div>
    );
}

function Spots({ pc }: { pc: boolean }) {
    const list = GOBI_SPOTS.items;
    const [now, setNow] = useState(0);
    const [open, setOpen] = useState(false);
    const closeRef = useRef<HTMLButtonElement>(null);
    const plusRef = useRef<HTMLButtonElement>(null);
    const move = (d: number) => setNow((k) => (k + d + list.length) % list.length);
    const close = () => { setOpen(false); plusRef.current?.focus({ preventScroll: true }); };
    useEffect(() => { if (open) closeRef.current?.focus({ preventScroll: true }); }, [open]);
    const spot = list[now];
    const photos = list.map((s, k) => <Photo key={s.name} shot={k === now ? s : { ...s, alt: '' }} pc={pc} style={{ transition: 'opacity .35s', opacity: k === now ? 1 : 0 }} />);
    const round = (label: string, d: string, icon: number, onClick: () => void, style: CSSProperties) => (
        <button type="button" aria-label={label} onClick={onClick} style={{ ...plainBtn, ...center, position: 'absolute', borderRadius: '50%', ...style }}><Stroke d={d} size={icon} color={BROWN} /></button>
    );

    if (!pc) {
        const side: CSSProperties = { top: u(147), width: u(42), height: u(42), background: '#F9E3BF' };
        return (
            <section style={{ position: 'relative', height: u(764), overflow: 'hidden', background: '#F7D9A6' }}>
                <svg aria-hidden="true" viewBox="0 0 430 764" style={fill}>
                    <path d="M0 215 C86 136 154 172 232 227 S369 121 430 172 V764 H0Z" fill="#F0BE7C" />
                    <path d="M0 367 C86 318 146 416 240 385 S369 324 430 349 V764 H0Z" fill="#E7A35B" />
                </svg>
                <div style={{ position: 'absolute', left: u(18), right: u(18), top: u(30), color: BROWN }}>
                    <h2 style={{ margin: 0, fontSize: u(32), lineHeight: 1.2, fontWeight: 800 }}>{GOBI_SPOTS.title}</h2>
                    <div style={{ marginTop: u(4), fontSize: u(14), fontWeight: 600, color: SOFT }}>地図の名前をタップしてみてください</div>
                </div>
                <DesertMap pc={false} at={now} onPick={setNow} style={{ left: u(-11), top: u(106), width: u(452), height: u(304) }} />
                <div style={{ position: 'absolute', left: u(18), right: u(18), top: u(424), height: u(300), borderRadius: u(20), overflow: 'hidden', background: CREAM, boxShadow: '0 14px 34px rgba(110,50,5,.26)' }}>
                    <div style={{ position: 'relative', height: u(136) }}>{photos}</div>
                    {round('前の見どころ', 'M15 5l-7 7 7 7', 20, () => move(-1), { ...side, right: u(58) })}
                    {round('次の見どころ', 'M9 5l7 7-7 7', 20, () => move(1), { ...side, right: u(12) })}
                    <div aria-live="polite" style={{ padding: `${u(12)} ${u(18)} 0`, color: BROWN }}>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: u(9), lineHeight: u(40) }}>
                            <h3 style={{ margin: 0, fontSize: u(18), lineHeight: u(40), fontWeight: 800 }}>{spot.name}</h3>
                            <div style={{ fontFamily: NUM, fontSize: u(13), fontWeight: 700, color: SOFT }}>{now + 1} / {list.length}</div>
                        </div>
                        <div style={{ marginTop: u(3), fontSize: u(15), lineHeight: 1.5, fontWeight: 700 }}>{spot.lead}</div>
                        <div style={{ marginTop: u(5), fontSize: u(13.5), lineHeight: 1.5, fontWeight: 500, color: SOFT }}>{spot.more}</div>
                    </div>
                </div>
            </section>
        );
    }

    const side: CSSProperties = { top: '50%', marginTop: -22, width: 44, height: 44, background: 'transparent' };
    return (
        <section style={{ position: 'relative', height: 903, overflow: 'hidden', background: '#F7D9A6' }}>
            <svg aria-hidden="true" viewBox="0 0 860 903" style={fill}>
                <path d="M0 495 C172 358 309 421 464 516 S739 332 860 421 V903 H0Z" fill="#F0BE7C" />
                <path d="M0 759 C172 674 292 843 481 790 S739 685 860 727 V903 H0Z" fill="#E7A35B" />
            </svg>
            <div style={{ position: 'absolute', left: 48, top: 44, color: BROWN }}>
                <div lang="en" style={{ fontFamily: NUM, fontSize: 17, fontWeight: 700 }}>Gobi Desert</div>
                <h2 style={{ margin: '2px 0 0', fontSize: 44, lineHeight: 1.2, fontWeight: 800 }}>{GOBI_SPOTS.title}</h2>
            </div>
            <div aria-live="polite" style={{ position: 'absolute', left: 48, top: 134, width: 372, height: 112, boxSizing: 'border-box', padding: '18px 22px', borderRadius: 16, background: CREAM, boxShadow: '0 8px 22px rgba(120,60,10,.16)', color: BROWN }}>
                <h3 style={{ margin: 0, fontSize: 20, lineHeight: 'normal', fontWeight: 800 }}>{spot.name}</h3>
                <div style={{ marginTop: 4, fontSize: 16, lineHeight: 1.5, fontWeight: 500, color: SOFT }}>{spot.lead}</div>
            </div>
            <DesertMap pc at={now} onPick={setNow} style={{ left: 38, top: 306, width: 784, height: 527 }} />
            <div style={{ position: 'absolute', left: 480, top: 66, width: 340, height: 340 }}>
                <div style={{ position: 'absolute', inset: 0, boxSizing: 'border-box', border: `10px solid ${CREAM}`, borderRadius: '50%', background: CREAM, overflow: 'hidden', boxShadow: '0 14px 34px rgba(110,50,5,.28)' }}>
                    <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', overflow: 'hidden' }}>{photos}</div>
                </div>
                {round('前の見どころ', 'M15 4 7 12l8 8', 34, () => move(-1), { ...side, left: -50 })}
                {round('次の見どころ', 'M9 4l8 8-8 8', 34, () => move(1), { ...side, right: -39 })}
                <button ref={plusRef} type="button" aria-label="写真を大きく見る" aria-haspopup="dialog" onClick={() => setOpen(true)} style={{ ...plainBtn, ...center, position: 'absolute', right: 14, bottom: 12, width: 56, height: 56, borderRadius: '50%', background: CREAM, boxShadow: '0 6px 18px rgba(110,50,5,.3)' }}>
                    <Stroke d="M12 5v14M5 12h14" size={24} color={BROWN} />
                </button>
            </div>
            <div style={{ position: 'absolute', left: 50, top: 266, fontSize: 15, fontWeight: 600, color: BROWN }}>地図の名前を押してみてください</div>
            {open && (
                <div onClick={close} onKeyDown={(e) => { if (e.key === 'Escape') close(); }} style={{ ...center, position: 'absolute', inset: 0, background: 'rgba(58,24,8,.6)' }}>
                    <div role="dialog" aria-label={spot.name} onClick={(e) => e.stopPropagation()} style={{ position: 'relative', width: 700, borderRadius: 24, overflow: 'hidden', background: CREAM, boxShadow: '0 24px 60px rgba(50,20,0,.4)' }}>
                        <div style={{ position: 'relative', height: 430 }}><Photo shot={spot} pc eager /></div>
                        <div style={{ padding: '22px 28px 28px', color: BROWN }}>
                            <h3 style={{ margin: 0, fontSize: 28, lineHeight: 'normal', fontWeight: 800 }}>{spot.name}</h3>
                            <div style={{ marginTop: 6, fontSize: 17, lineHeight: 1.6, fontWeight: 500, color: SOFT }}>{spot.more}</div>
                        </div>
                        <button ref={closeRef} type="button" aria-label="閉じる" onClick={close} style={{ ...plainBtn, ...center, position: 'absolute', right: 12, top: 12, width: 44, height: 44, borderRadius: '50%', background: CREAM }}>
                            <Stroke d="M5 5l14 14M19 5 5 19" size={20} color={BROWN} />
                        </button>
                    </div>
                </div>
            )}
        </section>
    );
}

/* ───────── 楽しむ体験 ───────── */

function Plays({ pc }: { pc: boolean }) {
    const track = useRef<HTMLDivElement>(null);
    const slide = (d: number) => {
        const el = track.current;
        const card = el?.firstElementChild as HTMLElement | null;
        if (el && card) el.scrollBy({ left: d * (card.offsetWidth + 12), behavior: 'smooth' });
    };
    const cards = GOBI_PLAYS.items.map((c) => (
        <div key={c.h} className="khz" style={{ borderRadius: u(18), overflow: 'hidden', background: CREAM, ...(pc ? { minWidth: 0 } : { flex: `0 0 ${u(186)}`, scrollSnapAlign: 'start' }) }}>
            <div style={{ position: 'relative', height: u(pc ? 176 : 158), overflow: 'hidden' }}><Photo shot={c} pc={pc} /></div>
            <div style={{ padding: pc ? '15px 17px 19px' : `${u(12)} ${u(14)} ${u(15)}`, color: BROWN }}>
                <h3 style={{ margin: 0, fontSize: u(pc ? 19 : 17), lineHeight: 1.35, fontWeight: 800 }}>{c.h}</h3>
                <div style={{ marginTop: u(4), fontSize: u(pc ? 15 : 13.5), lineHeight: 1.5, fontWeight: 500, color: SOFT }}>{lines(c.t)}</div>
            </div>
        </div>
    ));
    const arrow = (d: string, label: string, by: number) => (
        <button type="button" aria-label={label} onClick={() => slide(by)} style={{ ...plainBtn, ...center, flex: 'none', width: u(42), height: u(42), borderRadius: '50%', background: 'rgba(255,255,255,.2)' }}><Stroke d={d} size={20} color="#fff" /></button>
    );
    return (
        <section style={{ position: 'relative', padding: pc ? '56px 60px 80px' : `${u(34)} 0 ${u(44)}`, background: `linear-gradient(180deg,${RED} 0%,#7A2510 100%)` }}>
            <svg aria-hidden="true" viewBox={pc ? '0 0 860 70' : '0 0 430 40'} preserveAspectRatio="none" style={{ position: 'absolute', left: 0, top: u(pc ? -69 : -39), width: '100%', height: u(pc ? 70 : 40), pointerEvents: 'none' }}>
                <path d={pc ? 'M0 43 C137 7 258 14 395 46 S705 1 860 35 V70 H0Z' : 'M0 24 C68 4 129 8 197 26 S352 0 430 20 V40 H0Z'} fill={RED} />
            </svg>
            {pc ? (
                <>
                    <div data-m="up" style={{ position: 'relative', textAlign: 'center', color: '#fff' }}>
                        <div style={{ fontSize: 17, fontWeight: 700, color: GOLD }}>{GOBI_PLAYS.eyebrow}</div>
                        <h2 style={{ margin: '6px 0 0', fontSize: 44, lineHeight: 1.2, fontWeight: 800 }}>{GOBI_PLAYS.title}</h2>
                    </div>
                    <div data-m="stack" style={{ marginTop: 34, display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 16 }}>{cards}</div>
                </>
            ) : (
                <div style={{ position: 'relative' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', padding: `0 ${u(18)}` }}>
                        <div data-m="up" style={{ color: '#fff' }}>
                            <div style={{ fontSize: u(14), fontWeight: 600, color: GOLD }}>{GOBI_PLAYS.eyebrow}</div>
                            <h2 style={{ margin: `${u(3)} 0 0`, fontSize: u(23), lineHeight: 1.25, fontWeight: 800 }}>{GOBI_PLAYS.title}</h2>
                        </div>
                        <div style={{ display: 'flex', gap: u(6) }}>
                            {arrow('M15 5l-7 7 7 7', '前の体験', -1)}
                            {arrow('M9 5l7 7-7 7', '次の体験', 1)}
                        </div>
                    </div>
                    <div ref={track} data-m="stack" className="khp-track" role="group" aria-label="ゴビ砂漠の体験" tabIndex={0} style={{ marginTop: u(20), display: 'flex', gap: u(10), overflowX: 'auto', overscrollBehaviorX: 'contain', scrollSnapType: 'x mandatory', scrollPadding: `0 ${u(18)}`, padding: `0 ${u(18)}` }}>{cards}</div>
                </div>
            )}
        </section>
    );
}

/* ───────── ツアー ───────── */

function Tours({ pc, prices }: { pc: boolean; prices: Record<string, number> }) {
    const go = useGo();
    const tag: CSSProperties = { padding: `${u(3)} ${u(8)}`, borderRadius: u(5), background: '#FADFC0', color: '#8A3110', fontSize: u(12), lineHeight: 1.4, fontWeight: 700, whiteSpace: 'nowrap' };
    return (
        <section id="gobi-tours" style={{ padding: pc ? '64px 48px 68px' : `${u(44)} ${u(18)}`, background: '#FFF5E3', color: BROWN, scrollMarginTop: 96 }}>
            <div data-m="up" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: u(pc ? 16 : 14), fontWeight: 700, color: RED }}>{GOBI_TOURS.eyebrow}</div>
                <h2 style={{ margin: `${u(6)} 0 0`, fontSize: u(pc ? 38 : 28), lineHeight: 1.35, fontWeight: 800 }}>{GOBI_TOURS.title}</h2>
            </div>
            <div data-m="stack" style={pc ? { marginTop: 36, display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 18 } : { marginTop: u(24), display: 'flex', flexDirection: 'column', gap: u(24) }}>
                {GOBI_TOURS.items.map((t) => (
                    <a key={t.id} className="khz" {...linkTo(go, productPath(t.id))} style={{ minWidth: 0, color: 'inherit', ...(pc ? { display: 'block' } : { display: 'flex', gap: u(14), alignItems: 'flex-start' }) }}>
                        <div style={{ position: 'relative', height: u(pc ? 180 : 150), borderRadius: u(14), overflow: 'hidden', background: '#F1CD97', ...(pc ? {} : { flex: `0 0 ${u(118)}` }) }}>
                            <img src={t.img} alt={`${t.h} ${t.days}`} loading="lazy" decoding="async" style={{ ...fill, objectFit: 'cover' }} />
                        </div>
                        <div style={pc ? { padding: '14px 2px 0' } : { flex: '1 1 0', minWidth: 0 }}>
                            <div style={{ display: 'flex', gap: u(4) }}><span style={tag}>ゴビ砂漠</span><span style={tag}>{t.days}</span></div>
                            <h3 style={{ margin: `${u(8)} 0 0`, fontSize: u(pc ? 19 : 17), lineHeight: 1.4, fontWeight: 800 }}>{t.h}</h3>
                            <div style={{ marginTop: u(5), fontSize: u(pc ? 13.5 : 12.5), lineHeight: 1.6, fontWeight: 500, color: SOFT }}>
                                {t.route.map((v, i) => [<span key={v} style={{ display: 'inline-block' }}>{i ? `→ ${v}` : v}</span>, ' '])}
                            </div>
                            <div style={{ marginTop: u(5), fontSize: u(13), lineHeight: 1.5, fontWeight: 700, color: '#A53C16' }}>{t.stay}</div>
                            <div style={{ marginTop: u(5), fontFamily: NUM, fontSize: u(pc ? 21 : 19), lineHeight: 1.3, fontWeight: 800 }}>¥{(prices[t.id] || t.price).toLocaleString('ja-JP')}<span style={{ fontSize: '.75em' }}>〜</span></div>
                        </div>
                    </a>
                ))}
            </div>
            <div style={{ marginTop: u(pc ? 40 : 28), textAlign: 'center' }}>
                <div style={{ fontSize: u(pc ? 15 : 13), lineHeight: 1.6, fontWeight: 600, color: SOFT }}>{GOBI_TOURS.note}</div>
                <a {...linkTo(go, '/custom-estimate')} style={{ marginTop: u(14), display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box', width: '100%', maxWidth: u(420), height: u(pc ? 56 : 50), borderRadius: 999, background: RED, color: '#fff', fontSize: u(pc ? 17 : 15), fontWeight: 800 }}>{GOBI_TOURS.cta}</a>
            </div>
        </section>
    );
}

/* ───────── 사진 모음(낮 · 밤) ───────── */

function Gallery({ pc, block, night }: { pc: boolean; block: GobiGalleryBlock; night?: boolean }) {
    const col = (tiles: GobiTile[], wide: boolean) => (
        <div data-m="tiles" style={{ flex: `0 0 ${u(wide ? (pc ? 440 : 224) : (pc ? 310 : 162))}`, minWidth: 0, display: 'flex', flexDirection: 'column', gap: u(pc ? 14 : 8) }}>
            {tiles.map((t) => (
                <div key={t.img} className="khz" style={{ position: 'relative', height: u(t.h[pc ? 0 : 1]), borderRadius: u(pc ? 18 : 12), overflow: 'hidden', background: '#D9A66A' }}><Photo shot={t} pc={pc} /></div>
            ))}
        </div>
    );
    return (
        <>
            <div data-m="up" style={{ position: 'relative', color: night ? '#fff' : BROWN }}>
                <div style={{ fontSize: u(pc ? 17 : 14), lineHeight: 1.4, fontWeight: 700, color: night ? '#FFC65C' : RED }}>{block.eyebrow}</div>
                <h2 style={{ margin: `${u(pc ? 14 : 8)} 0 0`, fontSize: u(pc ? 46 : 28), lineHeight: pc ? 1.32 : 1.4, fontWeight: 800 }}>{lines(block.title)}</h2>
                <div style={{ marginTop: u(pc ? 20 : 12), fontSize: u(pc ? 19 : 15), lineHeight: 1.6, fontWeight: 600, color: night ? '#E3CDB9' : SOFT }}>{lines(block.text)}</div>
            </div>
            <div style={{ position: 'relative', marginTop: u(pc ? 48 : 28), display: 'flex', gap: u(pc ? 14 : 8), alignItems: 'flex-start' }}>
                {col(block.cols[0], !night)}
                {col(block.cols[1], !!night)}
            </div>
        </>
    );
}

/* ───────── 전체 ───────── */

/** prices: 상품에 저장된 금액(id → 엔). 아직 못 읽었으면 시안의 금액을 보여 준다. */
export function GobiTheme({ pc, prices }: { pc: boolean; prices: Record<string, number> }) {
    const root = useRef<HTMLDivElement>(null);
    useReveal(root);
    const pill: CSSProperties = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: u(8), boxSizing: 'border-box', height: u(pc ? 56 : 50), borderRadius: 999, fontSize: u(pc ? 17 : 15), fontWeight: 800, ...(pc ? { flex: '1 1 0' } : {}) };
    const toTours = () => document.getElementById('gobi-tours')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    return (
        <div ref={root} className={pc ? 'khp' : 'khp khp-m'} style={{ fontFamily: SEED.font, background: '#120D1E', color: BROWN }}>
            <style>{KH_CSS + TREK_CSS}</style>
            <Hero pc={pc} />
            <Points pc={pc} />
            <Spots pc={pc} />
            <Plays pc={pc} />
            <Tours pc={pc} prices={prices} />
            <section style={{ position: 'relative', background: '#FFFBF3', padding: pc ? '96px 48px' : `${u(60)} ${u(18)}` }}><Gallery pc={pc} block={GOBI_DAY} /></section>
            <section style={{ position: 'relative', background: 'linear-gradient(180deg,#3B1A12 0%,#1B1020 26%,#120D1E 100%)', padding: pc ? '104px 48px 64px' : `${u(64)} ${u(18)} ${u(40)}` }}>
                <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>
                    {STARS[pc ? 'pc' : 'm'].map(([left, top, size, sec, delay], i) => (
                        <span key={i} className="kh" style={{ position: 'absolute', left: `${left}%`, top: `${top}%`, width: size, height: size, borderRadius: '50%', background: '#FFE9C4', opacity: 0.7, animation: `khStar ${sec}s ease-in-out ${delay}s infinite` }} />
                    ))}
                </div>
                <Gallery pc={pc} block={GOBI_NIGHT} night />
                <div style={{ position: 'relative', marginTop: u(pc ? 56 : 36), display: 'flex', flexDirection: pc ? undefined : 'column', gap: u(pc ? 14 : 12) }}>
                    <a href="#gobi-tours" onClick={(e) => { e.preventDefault(); toTours(); }} style={{ ...pill, border: '2px solid #fff', color: '#fff' }}>{GOBI_END.tours}<Stroke d="M12 19V5M6 11l6-6 6 6" size={18} width={2.8} /></a>
                    <a href={LINE_URL} target="_blank" rel="noopener noreferrer" style={{ ...pill, background: '#FFC65C', color: BROWN }}>{GOBI_END.line}</a>
                </div>
            </section>
        </div>
    );
}

export default GobiTheme;
