import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { LINE_URL } from '../common-shell/seed';
import { linkTo, useGo } from '../home-mobile/homeMobileData';
import { firstImage } from '../home-seed/seedHome';
import { PlanBadge } from '../tours-seed/ToursParts';
import { SEED } from '../../design-system';
import { useHomeData } from '../../hooks/useHomeData';
import { KH_END, KH_GALLERY, KH_HERO, KH_PLAYS, KH_POINTS, KH_SPOTS, KH_TOURS, type KhShot, type KhTile } from '../../lib/khuvsgulTheme';
import { productPath } from '../../lib/tourPath';
import { SPOT_CLIP, TITLE_ART } from './khuvsgulArt';
import { KH_CSS, useReveal } from './khuvsgulMotion';

/**
 * フブスグル湖テーマページ — 강토의 시안 「フブスグル湖 テーマ紹介(日本語)」(PC 860 · 휴대폰 430)을 그대로 옮긴 화면.
 * 배치 · 간격 · 글자 · 색 · 움직임은 시안과 똑같아야 한다(강토, 2026-12-22). PC 는 시안 너비(860) 그대로 가운데에,
 * 휴대폰은 시안 430 을 화면 너비에 맞춰 통째로 줄이고 늘린다(--u). 글 · 사진 목록은 src/lib/khuvsgulTheme.ts.
 */
const NAVY = '#0B2E4F';
const TEAL = '#029F85';
const TEAL_TEXT = '#01796A';
const NUM = `'Montserrat', ${SEED.font}`;
const DIR = '/img/khuvsgul/theme/';
/** 원본이 작아 큰 파일 하나만 있는 사진 */
const ONE_SIZE = new Set(['stars', 'pier', 'lookout', 'river']);
const photo = (img: string, pc: boolean) => `${DIR}${img}${pc || ONE_SIZE.has(img) ? '' : '-m'}.webp`;
/** 시안의 치수(px). 휴대폰에서는 화면 너비에 맞춰 바뀐다. */
const u = (n: number) => `calc(${n} * var(--u))`;
const fill: CSSProperties = { position: 'absolute', inset: 0, width: '100%', height: '100%' };
const at = (s: KhShot, pc: boolean) => (pc ? s.pos : s.posM ?? s.pos) ?? 'center';
const plainBtn: CSSProperties = { appearance: 'none', margin: 0, padding: 0, border: 0, cursor: 'pointer' };

/** \n 을 줄바꿈으로 */
const lines = (s: string): ReactNode => s.split('\n').map((t, i) => (i ? [<br key={i} />, t] : t));

function Photo({ shot, pc, eager, style }: { shot: KhShot; pc: boolean; eager?: boolean; style?: CSSProperties }) {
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
    const shots = [...KH_HERO.shots, { ...KH_HERO.shots[0], alt: '' }];
    const birds: Array<[string, string]> = [['translate(0 18)', '0s'], ['translate(34 4) scale(.75)', '.25s'], ['translate(58 24) scale(.62)', '.5s']];
    const art = (viewH: number, d: string, color: string, w: number, h: number, style?: CSSProperties, wave?: boolean) => (
        <svg aria-hidden="true" viewBox={`0 0 1000 ${viewH}`} style={{ display: 'block', overflow: 'visible', width: u(w), height: u(h), ...style }}>
            <path className={wave ? 'kh' : undefined} d={d} fill={color} fillRule="evenodd" style={wave ? { animation: 'khSway 3.2s ease-in-out infinite alternate' } : undefined} />
        </svg>
    );
    return (
        <section style={{ position: 'relative', height: pc ? 900 : u(620), overflow: 'hidden', background: '#1B3547' }}>
            <div className="kh" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: '500%', display: 'flex', animation: 'khSlide 24s cubic-bezier(.65,0,.35,1) infinite' }}>
                {shots.map((s, i) => (
                    <img key={i} src={photo(s.img, pc)} alt={s.alt} loading={i === 0 || i === 4 ? 'eager' : 'lazy'} fetchPriority={i === 0 ? 'high' : undefined} style={{ flex: '0 0 20%', width: '20%', height: '100%', objectFit: 'cover', objectPosition: at(s, pc) }} />
                ))}
            </div>
            <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'linear-gradient(180deg,rgba(5,72,136,.4) 0%,rgba(5,72,136,.34) 34%,rgba(5,60,106,.22) 56%,rgba(5,28,44,.06) 72%,rgba(5,28,44,.12) 100%)' }} />
            <div aria-hidden="true" className="kh" style={{ position: 'absolute', left: 0, right: 0, top: '17%', pointerEvents: 'none', animation: 'khBird 24s linear infinite' }}>
                <svg viewBox="-4 -4 92 48" fill="none" stroke="#fff" strokeWidth={2.6} strokeLinecap="round" style={{ display: 'block', width: u(pc ? 92 : 54), height: u(pc ? 48 : 28) }}>
                    {birds.map(([at, delay]) => (
                        <g key={at} transform={at}>
                            <path className="kh" d="M0 9 Q8 0 15 8 Q22 0 30 9" style={{ transformBox: 'fill-box', transformOrigin: '50% 80%', animation: `khFlap .55s ease-in-out ${delay} infinite alternate` }} />
                        </g>
                    ))}
                </svg>
            </div>
            <div style={{ position: 'absolute', left: 0, right: 0, top: pc ? 236 : u(182), color: '#fff' }}>
                <h1 data-m="hero" aria-label={KH_HERO.title} style={{ margin: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', filter: 'drop-shadow(0 6px 18px rgba(4,20,34,.35))' }}>
                    {art(254.1, TITLE_ART.mother, '#8FE6F2', pc ? 372 : 190, pc ? 95 : 48, { marginLeft: u(pc ? -322 : -176) })}
                    {art(196.7, TITLE_ART.lake, '#fff', pc ? 700 : 372, pc ? 138 : 73, { marginTop: u(pc ? 22 : 12) })}
                    {art(70, TITLE_ART.wave, '#8FE6F2', pc ? 700 : 372, pc ? 49 : 26, { marginTop: u(pc ? 12 : 6) }, true)}
                </h1>
                <div style={{ marginTop: u(pc ? 26 : 16), textAlign: 'center', fontSize: pc ? 22 : u(16), lineHeight: 1.5, fontWeight: 600, textShadow: '0 1px 10px rgba(4,30,54,.65)' }}>{KH_HERO.sub}</div>
            </div>
        </section>
    );
}

/* ───────── 選ばれる理由 ───────── */

const SPARK = 'M12 0c1 7.5 4.5 11 12 12-7.5 1-11 4.5-12 12-1-7.5-4.5-11-12-12 7.5-1 11-4.5 12-12Z';
const STAR_DOTS: Array<[string, string, number, string]> = [
    ['24%', '34%', 3, '2.6s ease-in-out 0s'], ['40%', '18%', 2, '3.1s ease-in-out .8s'], ['62%', '30%', 3, '2.8s ease-in-out 1.5s'],
    ['76%', '20%', 2, '3.4s ease-in-out .4s'], ['50%', '48%', 2, '2.4s ease-in-out 1.1s'], ['84%', '46%', 3, '3s ease-in-out 2s'],
];

function Points({ pc }: { pc: boolean }) {
    const [open, setOpen] = useState(0);
    const spark = (size: number, right: number, top: number, delay: string) => (
        <svg aria-hidden="true" className="kh" viewBox="0 0 24 24" style={{ position: 'absolute', right: u(right), top: u(top), width: u(size), height: u(size), animation: `khStar 2.8s ease-in-out ${delay} infinite` }}>
            <path d={SPARK} fill={TEAL} />
        </svg>
    );
    /** 닫힌 칸 너비 · 펼친 칸 글 너비 · 글 높이 */
    const s = pc ? { bar: 84, text: 458, foot: 142 } : { bar: 50, text: 223, foot: 128 };
    return (
        <section style={{ position: 'relative', padding: pc ? '58px 60px 50px' : `${u(52)} ${u(18)} ${u(44)}`, background: 'linear-gradient(180deg,#DDF0F8 0%,#D6EFD9 100%)', overflow: 'hidden' }}>
            <div data-m="up" style={{ textAlign: 'center', color: NAVY }}>
                <h2 style={{ margin: 0, fontSize: pc ? 46 : u(32), lineHeight: pc ? 1.25 : 1.3, fontWeight: 800 }}>
                    <span style={{ position: 'relative', display: 'inline-block', color: TEAL_TEXT }}>
                        {KH_POINTS.brand}
                        {spark(pc ? 20 : 15, pc ? -6 : -5, pc ? -12 : -9, '0s')}
                        {spark(pc ? 11 : 9, pc ? 20 : 14, pc ? -20 : -14, '1.2s')}
                    </span>
                    {!pc && <br />}{KH_POINTS.title}
                </h2>
                <div style={{ marginTop: u(pc ? 8 : 4), fontSize: u(pc ? 18 : 15), lineHeight: 1.45, fontWeight: 600, color: '#24465C' }}>{KH_POINTS.sub}</div>
            </div>
            <div data-m="stack" style={{ marginTop: u(pc ? 30 : 24), display: 'flex', gap: u(pc ? 10 : 7), height: u(pc ? 420 : 350) }}>
                {KH_POINTS.items.map((pt, k) => {
                    const on = k === open;
                    return (
                        <button
                            key={pt.tag}
                            type="button"
                            aria-expanded={on}
                            aria-label={pt.h.replace('\n', '')}
                            onClick={() => setOpen(k)}
                            style={{ ...plainBtn, textAlign: 'left', position: 'relative', flex: `${on ? 1 : 0} 1 ${u(s.bar)}`, minWidth: 0, height: '100%', borderRadius: u(s.bar / 2), overflow: 'hidden', background: NAVY, boxShadow: '0 10px 24px rgba(0,50,80,.16)', transition: 'flex-grow .55s cubic-bezier(.3,.7,.2,1)' }}
                        >
                            <span style={{ display: 'block', position: 'absolute', left: 0, right: 0, top: 0, bottom: on ? u(s.foot) : u(0), overflow: 'hidden', transition: 'bottom .55s cubic-bezier(.3,.7,.2,1)' }}>
                                <Photo shot={pt} pc={pc} />
                                {pt.img === 'stars' && STAR_DOTS.map(([left, top, size, timing]) => (
                                    <span key={left} aria-hidden="true" className="kh" style={{ position: 'absolute', left, top, width: size, height: size, borderRadius: '50%', background: '#fff', boxShadow: '0 0 6px 1px rgba(255,255,255,.8)', animation: `khStar ${timing} infinite` }} />
                                ))}
                            </span>
                            <span aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg,rgba(6,34,58,0) 58%,rgba(6,34,58,.7) 100%)', opacity: on ? 0 : 1, transition: 'opacity .3s' }} />
                            <span
                                aria-hidden="true"
                                style={{
                                    position: 'absolute', left: 0, width: u(s.bar), color: '#fff', fontWeight: 800, opacity: on ? 0 : 1, transition: 'opacity .3s',
                                    ...(pc ? { bottom: 26, textAlign: 'center', fontSize: 17 } : { bottom: u(22), display: 'flex', justifyContent: 'flex-end', alignItems: 'center', writingMode: 'vertical-rl', fontSize: u(15), lineHeight: 1.2 }),
                                }}
                            >{pt.tag}</span>
                            <span style={{ display: 'block', position: 'absolute', left: 0, bottom: 0, width: u(s.text), height: u(s.foot), boxSizing: 'border-box', padding: pc ? '24px 30px 0' : `${u(k ? 18 : 16)} ${u(14)} 0 ${u(18)}`, color: '#fff', opacity: on ? 1 : 0, transition: 'opacity .35s' }}>
                                <span style={{ display: 'block', fontSize: u(pc ? 26 : 19), lineHeight: pc ? 1.28 : 1.32, fontWeight: 800 }}>{lines(pt.h)}</span>
                                <span style={{ display: 'block', marginTop: u(pc ? 6 : 5), fontSize: u(pc ? 16 : 13), lineHeight: 1.4, fontWeight: 600, color: '#A9E6DA' }}>{lines(pt.t.join(pc ? '' : '\n'))}</span>
                            </span>
                            <span aria-hidden="true" style={{ position: 'absolute', right: u(pc ? 16 : 6), top: u(pc ? 16 : 6), width: u(pc ? 52 : 38), height: u(pc ? 52 : 38), borderRadius: '50%', background: on ? TEAL : '#fff', color: on ? '#fff' : NAVY, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 3px 10px rgba(6,34,58,.2)', transition: 'background .3s' }}>
                                <Stroke d="M4 12h16M13 5l7 7-7 7" size={pc ? 24 : 19} width={pc ? 2.4 : 2.6} style={{ transform: on ? 'rotate(0deg)' : 'rotate(45deg)', transition: 'transform .45s' }} />
                            </span>
                        </button>
                    );
                })}
            </div>
        </section>
    );
}

/* ───────── 見どころ(지도) ───────── */

/** 지도 위 누르는 자리 [left, top, width, height] % 와 이름표 자리 [left, top, 가로 당김] % — PC · 휴대폰 */
const SPOT_BOX: Array<{ box: [number, number, number, number]; pc: [number, number, number]; m: [number, number, number] }> = [
    { box: [9.1, 56.65, 15.43, 15.5], pc: [51, 125, -50], m: [51, 131, -50] },
    { box: [9.68, 43.12, 13.64, 14.91], pc: [13, -24, -41], m: [43, -24, -41] },
    { box: [24.27, 43.48, 13.02, 13.86], pc: [109, 126, -50], m: [113, 123, -50] },
    { box: [23.43, 29.03, 15.06, 15.88], pc: [-16, -22, -50], m: [-16, -19, -50] },
    { box: [34.65, 10.06, 22.27, 23.76], pc: [-7, -23, -50], m: [-7, -21, -50] },
    { box: [47.86, 49.81, 9.16, 10.48], pc: [100, 164, -50], m: [165, 183, -50] },
];

function LakeMap({ pc, at, onPick, style }: { pc: boolean; at: number; onPick: (k: number) => void; style: CSSProperties }) {
    const ripple = (left: string, top: string, delay: string) => (
        <svg aria-hidden="true" className="kh" viewBox="0 0 58 14" style={{ position: 'absolute', left, top, width: '5.4%', pointerEvents: 'none', opacity: 0.6, animation: `khRipple 4.5s ease-in-out ${delay} infinite` }}>
            <path d="M2 9q9-7 18 0t18 0t18 0" fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" />
        </svg>
    );
    const cloud = (left: string, top: string, width: string, sec: number) => (
        <svg aria-hidden="true" className="kh" viewBox="0 0 100 44" style={{ position: 'absolute', left, top, width, pointerEvents: 'none', filter: 'drop-shadow(0 8px 6px rgba(20,80,70,.16))', animation: `khCloud ${sec}s ease-in-out infinite alternate` }}>
            <path d="M18 42a15 15 0 0 1-2-29.8A20 20 0 0 1 52 9a14 14 0 0 1 23 7.4A13 13 0 0 1 84 42Z" fill="#fff" />
        </svg>
    );
    return (
        <div style={{ position: 'absolute', ...style }}>
            <img src={`${DIR}map.webp`} alt="フブスグル湖と6つの見どころを描いた立体地図" loading="lazy" style={{ ...fill, filter: `drop-shadow(0 ${pc ? '18px 20px' : '12px 14px'} rgba(10,70,90,.25))` }} />
            {SPOT_CLIP.map((clipPath, k) => (
                <img key={k} src={`${DIR}map-on.webp`} alt="" loading="lazy" style={{ ...fill, clipPath, transition: 'opacity .25s', opacity: k === at ? 1 : 0 }} />
            ))}
            {ripple('57%', '37.5%', '0s')}{ripple('71.5%', '36%', '1.6s')}{ripple('40%', '54.5%', '2.9s')}
            <div aria-hidden="true" className="kh" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', animation: 'khSail 34s ease-in-out infinite' }}>
                <div className="kh" style={{ position: 'absolute', left: '59.5%', top: '52.5%', width: '6%', animation: 'khTurn 34s linear infinite' }}>
                    <svg className="kh" viewBox="0 0 64 44" style={{ display: 'block', width: '100%', animation: 'khBob 1.8s ease-in-out infinite alternate' }}>
                        <path d="M4 38q10-5 20 0t20 0t18 0" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" opacity=".8" />
                        <path d="M4 23H62L52 36H11Z" fill="#fff" />
                        <path d="M9 31H56L52 36H11Z" fill="#DCE8EE" />
                        <path d="M17 10H36L42 23H17Z" fill="#FF8A57" />
                        <path d="M17 10H36L38 14H17Z" fill="#E8703E" />
                    </svg>
                </div>
            </div>
            <div aria-hidden="true" style={{ position: 'absolute', left: pc ? '62%' : '64%', top: pc ? '44%' : '42%', transform: 'translate(-50%,-50%) rotate(-24deg)', fontSize: u(pc ? 19 : 15), fontWeight: 700, letterSpacing: '.04em', color: '#0B4F78', whiteSpace: 'nowrap' }}>フブスグル湖</div>
            {KH_SPOTS.items.map((s, k) => {
                const on = k === at;
                const { box: [left, top, width, height], ...tag } = SPOT_BOX[k];
                const [tx, ty, pull] = pc ? tag.pc : tag.m;
                return (
                    <button key={s.name} type="button" aria-pressed={on} aria-label={`${s.name}を見る`} onClick={() => onPick(k)} style={{ ...plainBtn, background: 'transparent', position: 'absolute', left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` }}>
                        <span style={{ position: 'absolute', left: `${tx}%`, top: `${ty}%`, transform: `translate(${pull}%,-50%)`, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: pc ? '0 14px 0 6px' : `0 ${u(11)} 0 ${u(4)}`, height: u(pc ? 34 : 30), gap: u(pc ? 7 : 5), borderRadius: 999, fontSize: u(pc ? 15 : 13), fontWeight: 700, whiteSpace: 'nowrap', background: on ? NAVY : '#fff', color: on ? '#fff' : NAVY, boxShadow: '0 4px 12px rgba(10,60,80,.25)', transition: 'background .2s' }}>
                            <span style={{ position: 'relative', width: u(pc ? 23 : 22), height: u(pc ? 23 : 22), borderRadius: '50%', background: on ? TEAL : NAVY, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: NUM, fontSize: u(12), fontWeight: 800 }}>
                                {on && <span aria-hidden="true" className="kh" style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: `2px solid ${TEAL}`, boxSizing: 'border-box', animation: 'khRing 1.8s ease-out infinite' }} />}
                                {k + 1}
                            </span>
                            {s.name}
                        </span>
                    </button>
                );
            })}
            {cloud('70%', pc ? '5%' : '3%', '13%', 9)}
            {cloud(pc ? '2%' : '6%', pc ? '12%' : '8%', '10%', 12)}
        </div>
    );
}

function Spots({ pc }: { pc: boolean }) {
    const list = KH_SPOTS.items;
    const [at, setAt] = useState(0);
    const [open, setOpen] = useState(false);
    const closeRef = useRef<HTMLButtonElement>(null);
    const plusRef = useRef<HTMLButtonElement>(null);
    const move = (d: number) => setAt((k) => (k + d + list.length) % list.length);
    const close = () => { setOpen(false); plusRef.current?.focus({ preventScroll: true }); };
    useEffect(() => { if (open) closeRef.current?.focus({ preventScroll: true }); }, [open]);
    const spot = list[at];
    const photos = list.map((s, k) => <Photo key={s.name} shot={k === at ? s : { ...s, alt: '' }} pc={pc} style={{ transition: 'opacity .35s', opacity: k === at ? 1 : 0 }} />);
    const swell = (ds: string[]) => (
        <g className="kh" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" opacity=".75" style={{ animation: 'khSway 5s ease-in-out infinite alternate' }}>
            {ds.map((d) => <path key={d} d={`${d} q9 -9 18 0 t18 0 t18 0`} />)}
        </g>
    );

    if (!pc) {
        const arrow = (d: string, label: string, by: number, right: number) => (
            <button type="button" aria-label={label} onClick={() => move(by)} style={{ ...plainBtn, position: 'absolute', right: u(right), top: u(157), width: u(42), height: u(42), borderRadius: '50%', background: '#E4F1F5', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Stroke d={d} size={20} color={NAVY} />
            </button>
        );
        return (
            <section style={{ position: 'relative', height: u(816), overflow: 'hidden', background: '#D6EFD9' }}>
                <svg aria-hidden="true" viewBox="0 0 430 816" style={fill}>
                    <path d="M0 324 C86 278 146 376 236 344 S366 266 430 300 V816 H0Z" fill="#5FBFE3" />
                    {swell(['M330 438', 'M24 446'])}
                </svg>
                <div style={{ position: 'absolute', left: u(18), right: u(18), top: u(30), color: NAVY }}>
                    <h2 style={{ margin: 0, fontSize: u(32), lineHeight: 1.2, fontWeight: 800 }}>{KH_SPOTS.title}</h2>
                    <div style={{ marginTop: u(4), fontSize: u(14), fontWeight: 600, color: '#24465C' }}>地図の名前をタップしてみてください</div>
                </div>
                <LakeMap pc={false} at={at} onPick={setAt} style={{ left: u(-8), top: u(112), width: u(500), height: u(354) }} />
                <div style={{ position: 'absolute', left: u(18), right: u(18), top: u(470), height: u(310), borderRadius: u(20), overflow: 'hidden', background: '#fff', boxShadow: '0 14px 34px rgba(10,60,80,.24)' }}>
                    <div style={{ position: 'relative', height: u(146) }}>{photos}</div>
                    {arrow('M15 5l-7 7 7 7', '前の見どころ', -1, 58)}
                    {arrow('M9 5l7 7-7 7', '次の見どころ', 1, 12)}
                    <div aria-live="polite" style={{ padding: `${u(12)} ${u(18)} 0`, color: NAVY }}>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: u(9), lineHeight: u(40) }}>
                            <h3 style={{ margin: 0, fontSize: u(21), fontWeight: 800 }}>{spot.name}</h3>
                            <div style={{ fontFamily: NUM, fontSize: u(13), fontWeight: 700, color: '#4A6170' }}>{at + 1} / {list.length}</div>
                        </div>
                        <div style={{ marginTop: u(3), fontSize: u(15), lineHeight: 1.5, fontWeight: 700, color: NAVY }}>{lines(spot.lead)}</div>
                        <div style={{ marginTop: u(5), fontSize: u(13.5), lineHeight: 1.5, fontWeight: 500, color: '#4A6170' }}>{lines(spot.more)}</div>
                    </div>
                </div>
            </section>
        );
    }

    const arrow = (d: string, label: string, by: number, side: CSSProperties) => (
        <button type="button" aria-label={label} onClick={() => move(by)} style={{ ...plainBtn, background: 'transparent', position: 'absolute', top: '50%', width: 44, height: 44, marginTop: -22, display: 'flex', alignItems: 'center', justifyContent: 'center', ...side }}>
            <Stroke d={d} size={34} width={2.4} color={NAVY} />
        </button>
    );
    return (
        <section style={{ position: 'relative', height: 836, overflow: 'hidden', background: '#D6EFD9' }}>
            <svg aria-hidden="true" viewBox="0 0 860 836" style={fill}>
                <path d="M0 572 C172 526 292 624 473 592 S731 514 860 548 V836 H0Z" fill="#5FBFE3" />
                {swell(['M40 776', 'M150 808', 'M530 790'])}
            </svg>
                <div style={{ position: 'absolute', left: 48, top: 44, color: NAVY }}>
                    <div lang="en" style={{ fontFamily: NUM, fontSize: 17, fontWeight: 700 }}>Khuvsgul Lake</div>
                    <h2 style={{ margin: '2px 0 0', fontSize: 44, lineHeight: 1.2, fontWeight: 800 }}>{KH_SPOTS.title}</h2>
                </div>
                <div aria-live="polite" style={{ position: 'absolute', left: 48, top: 132, width: 372, boxSizing: 'border-box', padding: '18px 22px', borderRadius: 16, background: '#fff', boxShadow: '0 8px 22px rgba(20,80,60,.12)', color: NAVY }}>
                    <h3 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>{spot.name}</h3>
                    <div style={{ marginTop: 4, fontSize: 16, lineHeight: 1.5, fontWeight: 500, color: '#3C5566' }}>{lines(spot.lead)}</div>
                </div>
                <LakeMap pc at={at} onPick={setAt} style={{ left: 2, top: 262, width: 706, height: 500 }} />
                <div style={{ position: 'absolute', left: 474, top: 72, width: 346, height: 346 }}>
                    <div style={{ position: 'absolute', inset: 0, boxSizing: 'border-box', border: '10px solid #fff', borderRadius: '50%', background: '#fff', overflow: 'hidden', boxShadow: '0 14px 34px rgba(10,60,80,.24)' }}>
                        <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', overflow: 'hidden' }}>{photos}</div>
                    </div>
                    {arrow('M15 4 7 12l8 8', '前の見どころ', -1, { left: -50 })}
                    {arrow('M9 4l8 8-8 8', '次の見どころ', 1, { right: -38 })}
                    <button ref={plusRef} type="button" aria-label="写真を大きく見る" aria-haspopup="dialog" onClick={() => setOpen(true)} style={{ ...plainBtn, position: 'absolute', right: 18, bottom: 14, width: 58, height: 58, borderRadius: '50%', background: '#fff', boxShadow: '0 6px 18px rgba(10,60,80,.28)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Stroke d="M12 5v14M5 12h14" size={24} color={NAVY} />
                    </button>
                </div>
                <div style={{ position: 'absolute', right: 48, top: 784, textAlign: 'right', fontSize: 15, fontWeight: 600, color: NAVY }}>地図の名前を押してみてください</div>
            {open && (
                <div onClick={close} onKeyDown={(e) => { if (e.key === 'Escape') close(); }} style={{ position: 'absolute', inset: 0, background: 'rgba(6,34,58,.55)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <div role="dialog" aria-label={spot.name} onClick={(e) => e.stopPropagation()} style={{ position: 'relative', width: 700, borderRadius: 24, overflow: 'hidden', background: '#fff', boxShadow: '0 24px 60px rgba(0,20,40,.4)' }}>
                        <div style={{ position: 'relative', height: 430 }}><Photo shot={spot} pc eager /></div>
                        <div style={{ padding: '22px 28px 28px', color: NAVY }}>
                            <h3 style={{ margin: 0, fontSize: 28, fontWeight: 800 }}>{spot.name}</h3>
                            <div style={{ marginTop: 6, fontSize: 17, lineHeight: 1.6, fontWeight: 500, color: '#3C5566' }}>{lines(spot.more)}</div>
                        </div>
                        <button ref={closeRef} type="button" aria-label="閉じる" onClick={close} style={{ ...plainBtn, position: 'absolute', right: 12, top: 12, width: 44, height: 44, borderRadius: '50%', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Stroke d="M5 5l14 14M19 5 5 19" size={20} color={NAVY} />
                        </button>
                    </div>
                </div>
            )}
        </section>
    );
}

/* ───────── 楽しむ体験 ───────── */

const WAVE = `M0 14 ${Array.from({ length: 8 }, () => 'q75 -22 150 0 t150 0').join(' ')} V40 H0Z`;
const EMBERS: Array<[string, string, number, string, string]> = [
    ['36%', '66%', 3, '-14px', '2.8s ease-out 0s'], ['44%', '60%', 2, '18px', '3.3s ease-out .7s'], ['50%', '68%', 3, '30px', '2.6s ease-out 1.3s'],
    ['41%', '70%', 2, '-24px', '3.6s ease-out 1.9s'], ['55%', '62%', 2, '42px', '3s ease-out 2.4s'],
];

function Plays({ pc }: { pc: boolean }) {
    const track = useRef<HTMLDivElement>(null);
    const slide = (d: number) => {
        const el = track.current;
        const card = el?.firstElementChild as HTMLElement | null;
        if (el && card) el.scrollBy({ left: d * (card.offsetWidth + 12), behavior: 'smooth' });
    };
    const wave = (opacity: number, anim: string) => (
        <svg className="kh" viewBox="0 0 2400 40" preserveAspectRatio="none" style={{ position: 'absolute', left: 0, bottom: 0, width: u(2400), height: '100%', opacity, animation: `khWave ${anim}` }}>
            <path d={WAVE} fill="#2C8FBF" />
        </svg>
    );
    const embers = (
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
            {EMBERS.map(([left, top, size, dx, timing]) => (
                <span key={left} className="kh" style={{ position: 'absolute', left, top, width: size, height: size, borderRadius: '50%', background: '#FFB45C', boxShadow: '0 0 6px 1px rgba(255,140,50,.8)', animation: `khEmber ${timing} infinite`, ['--dx' as string]: dx }} />
            ))}
        </div>
    );
    const cards = KH_PLAYS.items.map((c) => (
        <div key={c.h} className={pc ? 'khz' : undefined} style={pc ? { minWidth: 0, background: '#fff', borderRadius: 18, overflow: 'hidden', boxShadow: '0 10px 26px rgba(0,40,70,.2)' } : { flex: `0 0 ${u(186)}`, scrollSnapAlign: 'start', borderRadius: u(18), overflow: 'hidden', background: '#fff' }}>
            <div style={{ position: 'relative', height: u(pc ? 160 : 158), overflow: 'hidden' }}>
                <Photo shot={c} pc={pc} />
                {c.img === 'fire' && embers}
            </div>
            <div style={{ padding: pc ? '15px 17px 19px' : `${u(12)} ${u(14)} ${u(15)}`, color: NAVY }}>
                <h3 style={{ margin: 0, fontSize: u(pc ? 19 : 17), lineHeight: pc ? undefined : 1.35, fontWeight: 800 }}>{c.h}</h3>
                <div style={{ marginTop: u(pc ? 5 : 3), fontSize: u(pc ? 15 : 13.5), lineHeight: 1.5, fontWeight: 500, color: '#4A6170' }}>{lines(c.t)}</div>
            </div>
        </div>
    ));
    const arrow = (d: string, label: string, by: number) => (
        <button type="button" aria-label={label} onClick={() => slide(by)} style={{ ...plainBtn, flex: 'none', width: u(42), height: u(42), borderRadius: '50%', background: 'rgba(255,255,255,.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Stroke d={d} size={20} color="#fff" />
        </button>
    );
    return (
        <section style={{ position: 'relative', padding: pc ? '72px 60px 76px' : `${u(40)} 0`, background: 'linear-gradient(180deg,#2C8FBF 0%,#1A6F9C 100%)' }}>
            <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, top: u(pc ? -25 : -17), height: u(pc ? 26 : 18), overflow: 'hidden', pointerEvents: 'none' }}>
                {wave(0.45, '26s linear infinite reverse')}{wave(1, '18s linear infinite')}
            </div>
            {pc ? (
                <>
                    <div data-m="up" style={{ textAlign: 'center', color: '#fff' }}>
                        <div style={{ fontSize: 17, fontWeight: 700 }}>{KH_PLAYS.eyebrow}</div>
                        <h2 style={{ margin: '6px 0 0', fontSize: 44, lineHeight: 1.2, fontWeight: 800 }}>{KH_PLAYS.title}</h2>
                    </div>
                    <div data-m="stack" style={{ marginTop: 34, display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 16 }}>{cards}</div>
                </>
            ) : (
                <>
                    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', padding: `0 ${u(18)}` }}>
                        <div data-m="up" style={{ color: '#fff' }}>
                            <div style={{ fontSize: u(14), fontWeight: 600 }}>{KH_PLAYS.eyebrow}</div>
                            <h2 style={{ margin: `${u(3)} 0 0`, fontSize: u(23), lineHeight: 1.25, fontWeight: 800 }}>{KH_PLAYS.title}</h2>
                        </div>
                        <div style={{ display: 'flex', gap: u(6) }}>
                            {arrow('M15 5l-7 7 7 7', '前の体験', -1)}
                            {arrow('M9 5l7 7-7 7', '次の体験', 1)}
                        </div>
                    </div>
                    <div ref={track} data-m="stack" className="khp-track" role="group" aria-label="フブスグル湖の体験" tabIndex={0} style={{ marginTop: u(20), display: 'flex', gap: u(10), overflowX: 'auto', overscrollBehaviorX: 'contain', scrollSnapType: 'x mandatory', scrollPadding: `0 ${u(18)}`, padding: `0 ${u(18)}` }}>{cards}</div>
                </>
            )}
        </section>
    );
}

/* ───────── モデルコース ───────── */

function Tours({ pc }: { pc: boolean }) {
    const go = useGo();
    const { data, isLoading } = useHomeData();
    const live = useMemo(() => new Map(data.products.filter((p) => !p.status || p.status === 'active').map((p) => [p.id, p])), [data.products]);
    // 상품을 내리면 여기서도 빠진다. 불러오는 중이거나 못 불러왔으면 글은 그대로 두고 배지만 비운다
    const items = isLoading || live.size === 0 ? KH_TOURS.items : KH_TOURS.items.filter((t) => live.has(t.id));
    const tag: CSSProperties = { padding: `${u(3)} ${u(8)}`, borderRadius: u(5), background: '#DDF1EC', color: '#01695A', fontSize: u(12), lineHeight: 1.4, fontWeight: 700, whiteSpace: 'nowrap' };
    return (
        <section id="hovs-tours" style={{ padding: pc ? '64px 48px 64px' : `${u(48)} ${u(18)} ${u(44)}`, background: '#F3F7F8', color: NAVY, scrollMarginTop: 96 }}>
            <div data-m="up" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: u(pc ? 16 : 14), fontWeight: 700, color: TEAL_TEXT }}>{KH_TOURS.eyebrow}</div>
                <h2 style={{ margin: `${u(6)} 0 0`, fontSize: u(pc ? 38 : 27), lineHeight: 1.35, fontWeight: 800 }}>{KH_TOURS.title}</h2>
            </div>
            <div data-m="stack" style={pc ? { marginTop: 36, display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: '36px 18px' } : { marginTop: u(24), display: 'flex', flexDirection: 'column', gap: u(20) }}>
                {items.map((t) => {
                    const p = live.get(t.id);
                    const img = t.img ?? (p && firstImage(p));
                    return (
                    <a key={t.id} className="khz" {...linkTo(go, productPath(t.id))} style={{ minWidth: 0, color: 'inherit', ...(pc ? { display: 'block' } : { display: 'flex', gap: u(14), alignItems: 'flex-start' }) }}>
                        <div style={{ position: 'relative', overflow: 'hidden', background: '#CFE3EC', borderRadius: u(14), height: u(pc ? 172 : 134), ...(pc ? {} : { flex: `0 0 ${u(118)}` }) }}>
                            {img && <img src={img} alt={t.h.replace('\n', '')} loading="lazy" decoding="async" style={{ ...fill, objectFit: 'cover' }} />}
                            {p && <PlanBadge p={p} big={pc} style={{ left: pc ? 12 : 8, top: pc ? 12 : 8 }} />}
                        </div>
                        <div style={pc ? { padding: '14px 2px 0' } : { flex: '1 1 0', minWidth: 0 }}>
                            <div style={{ display: 'flex' }}><span style={tag}>{t.days}</span></div>
                            <h3 style={{ margin: `${u(8)} 0 0`, fontSize: u(pc ? 19 : 17), lineHeight: 1.4, fontWeight: 800 }}>{pc ? lines(t.h) : t.h.replace('\n', '')}</h3>
                            <div style={{ marginTop: u(5), fontSize: u(pc ? 13.5 : 13), lineHeight: 1.6, fontWeight: 500, color: '#4A6170' }}>{t.route}</div>
                            <div style={{ marginTop: u(4), fontSize: u(13), lineHeight: 1.5, fontWeight: 700, color: '#01695A' }}>{t.stay}</div>
                        </div>
                    </a>
                    );
                })}
            </div>
            <div style={{ marginTop: u(pc ? 38 : 26), textAlign: 'center' }}>
                <div style={{ fontSize: u(pc ? 15 : 13), lineHeight: 1.6, fontWeight: 600, color: '#4A6170' }}>{KH_TOURS.note}</div>
                <a {...linkTo(go, '/custom-estimate')} style={{ marginTop: u(14), display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box', width: '100%', maxWidth: 420, height: u(pc ? 56 : 50), borderRadius: 999, background: NAVY, color: '#fff', fontSize: u(pc ? 17 : 15), fontWeight: 800 }}>{KH_TOURS.cta}</a>
            </div>
        </section>
    );
}

/* ───────── 사진 모음 ───────── */

function Gallery({ pc, block, first }: { pc: boolean; block: (typeof KH_GALLERY)[number]; first: boolean }) {
    const col = (tiles: KhTile[], wide: boolean) => (
        <div data-m="tiles" style={{ flex: `0 0 ${u(wide ? (pc ? 440 : 224) : (pc ? 310 : 162))}`, minWidth: 0, display: 'flex', flexDirection: 'column', gap: u(pc ? 14 : 8) }}>
            {tiles.map((t) => (
                <div key={t.img} className="khz" style={{ position: 'relative', height: u(t.h[pc ? 0 : 1]), borderRadius: u(pc ? 18 : 12), overflow: 'hidden', background: '#DCE8EE' }}><Photo shot={t} pc={pc} /></div>
            ))}
        </div>
    );
    return (
        <section style={{ background: '#fff', position: 'relative', padding: pc ? `${first ? 92 : 100}px 48px 0` : `${u(first ? 56 : 64)} ${u(18)} 0` }}>
            <div data-m="up" style={{ color: NAVY }}>
                <div style={{ fontSize: u(pc ? 17 : 14), lineHeight: 1.4, fontWeight: 700, color: TEAL_TEXT }}>{block.eyebrow}</div>
                <h2 style={{ margin: `${u(pc ? 14 : 8)} 0 0`, fontSize: pc ? 46 : u(28), lineHeight: pc ? 1.32 : 1.4, fontWeight: 800 }}>{lines(block.title)}</h2>
                <div style={{ marginTop: u(pc ? 20 : 12), fontSize: u(pc ? 19 : 15), lineHeight: 1.6, fontWeight: 600, color: '#5A6B76' }}>{lines(block.text)}</div>
            </div>
            <div style={{ marginTop: u(pc ? 48 : 28), display: 'flex', gap: u(pc ? 14 : 8), alignItems: 'flex-start' }}>
                {col(block.cols[0], block.wideFirst)}
                {col(block.cols[1], !block.wideFirst)}
            </div>
        </section>
    );
}

/* ───────── 전체 ───────── */

export function KhuvsgulTheme({ pc }: { pc: boolean }) {
    const root = useRef<HTMLDivElement>(null);
    useReveal(root);
    const pill: CSSProperties = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: u(8), boxSizing: 'border-box', height: u(pc ? 56 : 50), borderRadius: 999, fontSize: u(pc ? 17 : 15), fontWeight: 800, ...(pc ? { flex: '1 1 0' } : {}) };
    return (
        <div ref={root} className={pc ? 'khp' : 'khp khp-m'} style={{ fontFamily: SEED.font }}>
            <style>{KH_CSS}</style>
            <Hero pc={pc} />
            <Points pc={pc} />
            <Spots pc={pc} />
            <Plays pc={pc} />
            <Tours pc={pc} />
            {KH_GALLERY.map((b, i) => <Gallery key={b.title} pc={pc} block={b} first={i === 0} />)}
            <section aria-label="ご相談とモデルコース" style={{ padding: pc ? '56px 48px 64px' : `${u(36)} ${u(18)} ${u(44)}`, background: '#fff', display: 'flex', flexDirection: pc ? undefined : 'column', gap: u(pc ? 14 : 12), justifyContent: 'center' }}>
                    <a href="#hovs-tours" onClick={(e) => { e.preventDefault(); document.getElementById('hovs-tours')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }} style={{ ...pill, border: `2px solid ${NAVY}`, background: '#fff', color: NAVY }}>
                        {KH_END.tours}<Stroke d="M12 19V5M6 11l6-6 6 6" size={18} width={2.8} />
                    </a>
                    <a href={LINE_URL} target="_blank" rel="noopener noreferrer" style={{ ...pill, background: NAVY, color: '#fff' }}>{KH_END.line}</a>
            </section>
        </div>
    );
}

export default KhuvsgulTheme;
