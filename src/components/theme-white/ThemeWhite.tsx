import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { LINE_URL } from '../common-shell/seed';
import { linkTo, useGo } from '../home-mobile/homeMobileData';
import { firstImage } from '../home-seed/seedHome';
import { TourBadge } from '../tour-card/TourBadge';
import { TourLines } from '../tour-card/TourLines';
import { SEED } from '../../design-system';
import type { HomeProduct } from '../home-desktop/homeDesktopData';
import { DAY_ONE_INTRO, DAY_ONE_LABEL } from '../../lib/dayOneTour';
import { productPath } from '../../lib/tourPath';
import { coverFocus } from '../../utils/productImage';
import type { ThemeShot, ThemeTile, ThemeTour, WhiteTheme } from '../../lib/whiteTheme';
import { CAMEL, HORSE, SHEEP_LEGS, type ThemeArt } from './art';
import { WHITE_CSS, useReveal } from './motion';

/**
 * 테마 페이지 4개의 화면 — 강토의 시안 「몽골 테마 소개 화이트 버전」(일본어 · PC 860 · 휴대폰 430)을 그대로 옮겼다(2026-12-22).
 * 배치 · 간격 · 글자 · 색 · 움직임은 시안과 똑같아야 한다. PC 는 시안 너비(860) 그대로 가운데에,
 * 휴대폰은 시안 430 을 화면 너비에 맞춰 통째로 줄이고 늘린다(--u).
 * フブスグル湖만 치수와 장식(새 · 물결 · 배)이 조금 다르다(lake). 글 · 사진은 src/lib/*Theme.ts, 제목 글자 · 지도 자리는 *Art.ts.
 */
const INK = '#16191D';
const SUB = '#5D646B';
const MINT = '#12B28C';
const PALE = '#F4F6F8';
const HOLD = '#E4E7EA';
const NUM = `'Montserrat', ${SEED.font}`;

interface Part { t: WhiteTheme; art: ThemeArt; pc: boolean; lake: boolean }

/** 원본이 작아 큰 파일 하나만 있는 사진 */
const ONE_SIZE = new Set(['khuvsgul/stars', 'gobi/gerroom', 'gobi/trek']);
const photo = (dir: string, img: string, pc: boolean) => {
    if (img.startsWith('/')) return img;
    const [d, name] = img.includes('/') ? img.split('/') : [dir, img];
    return `/img/${d}/theme/${name}${pc || ONE_SIZE.has(`${d}/${name}`) ? '' : '-m'}.webp`;
};
/** 시안의 치수(px). 휴대폰에서는 화면 너비에 맞춰 바뀐다. */
const u = (n: number) => `calc(${n} * var(--u))`;
const fill: CSSProperties = { position: 'absolute', inset: 0, width: '100%', height: '100%' };
const center: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'center' };
const at = (s: ThemeShot, pc: boolean) => (pc ? s.pos : s.posM ?? s.pos) ?? 'center';
const plainBtn: CSSProperties = { appearance: 'none', margin: 0, padding: 0, border: 0, cursor: 'pointer' };
const flat = (s: string) => s.replace(/\n/g, '');

/** \n 을 줄바꿈으로 */
const lines = (s: string): ReactNode => s.split('\n').map((t, i) => (i ? [<br key={i} />, t] : t));

function Photo({ dir, shot, pc, eager, style }: { dir: string; shot: ThemeShot; pc: boolean; eager?: boolean; style?: CSSProperties }) {
    return <img src={photo(dir, shot.img, pc)} alt={shot.alt} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} style={{ ...fill, objectFit: 'cover', objectPosition: at(shot, pc), ...style }} />;
}

/** 시안의 선 아이콘(화살표 · 더하기 · 닫기) */
function Stroke({ d, size, width = 2.6, color = INK, style }: { d: string; size: number; width?: number; color?: string; style?: CSSProperties }) {
    return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" style={{ width: u(size), height: u(size), flex: 'none', ...style }}>
            <path d={d} />
        </svg>
    );
}

/** 휴대폰의 좌우 이동 단추 */
function Round({ d, label, onClick }: { d: string; label: string; onClick: () => void }) {
    return (
        <button type="button" aria-label={label} onClick={onClick} style={{ ...plainBtn, ...center, flex: 'none', width: u(42), height: u(42), borderRadius: '50%', background: PALE }}>
            <Stroke d={d} size={20} />
        </button>
    );
}
const LEFT = 'M15 5l-7 7 7 7';
const RIGHT = 'M9 5l7 7-7 7';
/** 휴대폰의 옆으로 넘기는 줄 */
const trackStyle: CSSProperties = { display: 'flex', gap: u(10), overflowX: 'auto', overscrollBehaviorX: 'contain', scrollSnapType: 'x mandatory', scrollPadding: `0 ${u(18)}`, padding: `0 ${u(18)}` };

/* ───────── 첫 화면 ───────── */

const BIRDS: Array<[string, string]> = [['translate(0 18)', '0s'], ['translate(34 4) scale(.75)', '.25s'], ['translate(58 24) scale(.62)', '.5s']];

function Birds({ pc }: { pc: boolean }) {
    return (
        <div aria-hidden="true" className="hv" style={{ position: 'absolute', left: 0, right: 0, top: '17%', pointerEvents: 'none', animation: 'hvBird 24s linear infinite' }}>
            <svg viewBox="-4 -4 92 48" fill="none" stroke="#fff" strokeWidth={2.6} strokeLinecap="round" style={{ width: u(pc ? 92 : 54), height: u(pc ? 48 : 28) }}>
                {BIRDS.map(([move, delay]) => (
                    <g key={move} transform={move}>
                        <path className="hv" d="M0 9 Q8 0 15 8 Q22 0 30 9" style={{ transformBox: 'fill-box', transformOrigin: '50% 80%', animation: `hvFlap .55s ease-in-out ${delay} infinite alternate` }} />
                    </g>
                ))}
            </svg>
        </div>
    );
}

/** 달리는 말 — [PC 너비, 높이, 휴대폰 너비, 높이, 아래 여백, 색, 걸음, 늦춤] */
const HERD: Array<[number, number, number, number, number, string, string]> = [
    [58, 41, 34, 24, 0, '#2A2F35', '.42s ease-in-out 0s'], [54, 38, 31, 22, 7, '#4A5159', '.43s ease-in-out .13s'], [51, 36, 29, 21, 3, INK, '.44s ease-in-out .26s'],
    [58, 41, 34, 24, 10, '#2A2F35', '.45s ease-in-out .39s'], [54, 38, 31, 22, 6, '#4A5159', '.42s ease-in-out .52s'],
];
/** 양 — [너비, 높이, left, top, 움직임] */
type Sheep = [number, number, string, string, string];
const SHEEP_PC: Sheep[] = [
    [32, 21, '6%', '46%', '2s ease-in-out 0s'], [27, 17, '11%', '37%', '2.3s ease-in-out .4s'], [35, 23, '13%', '54%', '2.6s ease-in-out .8s'],
    [30, 20, '18%', '42%', '2s ease-in-out 1.2s'], [25, 16, '23%', '34%', '2.3s ease-in-out 1.6s'],
];
const SHEEP_M: Sheep[] = [
    [20, 13, '7%', '44%', '2s ease-in-out 0s'], [18, 11, '14%', '36%', '2.3s ease-in-out .4s'], [22, 14, '16%', '52%', '2.6s ease-in-out .8s'], [17, 11, '23%', '40%', '2s ease-in-out 1.2s'],
];

/** 첫 화면 아래 언덕 — 고비는 낙타 줄, 중앙몽골 · 승마는 달리는 말과 양 */
function Hills({ pc, camels }: { pc: boolean; camels: boolean }) {
    const hill = (d: string, color: string, style: CSSProperties) => (
        <svg viewBox={pc ? '0 0 860 150' : '0 0 430 90'} preserveAspectRatio="none" style={{ position: 'absolute', width: '100%', ...style }}><path d={d} fill={color} /></svg>
    );
    return (
        <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: u(pc ? 150 : 90), pointerEvents: 'none' }}>
            {hill(pc ? 'M0 93 C137 15 258 30 395 99 S705 3 860 75 V150 H0Z' : 'M0 55 C68 9 129 18 197 59 S352 1 430 45 V90 H0Z', '#E9EDF0', { inset: 0, height: '100%' })}
            <div className="hv" style={{ position: 'absolute', left: 0, width: '100%', bottom: u(pc ? 54 : 32), animation: camels ? 'hvCaravan 52s linear -18s infinite' : 'hvHerd 24s linear -10s infinite' }}>
                <div style={{ display: 'flex', gap: u(camels ? (pc ? 18 : 10) : (pc ? 14 : 6)), alignItems: 'flex-end' }}>
                    {camels ? ['1.4s ease-in-out 0s', '1.5s ease-in-out .3s', '1.6s ease-in-out .6s', '1.4s ease-in-out .9s', '1.5s ease-in-out 1.2s'].map((step) => (
                        <svg key={step} className="hv" viewBox="4 2 62 46" fill="#2A2F35" style={{ flex: 'none', width: u(pc ? 62 : 38), height: u(pc ? 46 : 28), animation: `hvBob ${step} infinite alternate` }}>
                            {CAMEL.map((d) => <path key={d} d={d} />)}
                        </svg>
                    )) : HERD.map(([w, h, wm, hm, up, color, step]) => (
                        <svg key={step} className="hv" viewBox="0 0 60 43" fill={color} style={{ flex: 'none', width: u(pc ? w : wm), height: u(pc ? h : hm), marginBottom: u(up), animation: `hvGal ${step} infinite alternate` }}>
                            <path d={HORSE} />
                        </svg>
                    ))}
                </div>
            </div>
            {hill(pc ? 'M0 45 C172 135 309 112 481 60 S739 127 860 30 V150 H0Z' : 'M0 27 C86 81 154 67 240 36 S369 76 430 18 V90 H0Z', '#fff', { left: 0, bottom: -1, height: '56%' })}
            {!camels && (pc ? SHEEP_PC : SHEEP_M).map(([w, h, left, top, step]) => (
                <svg key={left} className="hv" viewBox="3 3 38 25" style={{ position: 'absolute', left, top, width: u(w), height: u(h), animation: `hvBob ${step} infinite alternate` }}>
                    <g fill="#fff"><circle cx={12} cy={13} r={7} /><circle cx={19} cy={11} r={7.5} /><circle cx={26} cy={13} r={7} /><circle cx={19} cy={16} r={7.5} /></g>
                    <g fill={INK}><ellipse cx={34} cy={15.5} rx={5} ry={3.9} transform="rotate(28 34 15.5)" /><path d={SHEEP_LEGS} /></g>
                </svg>
            ))}
        </div>
    );
}

function Hero({ t, art, pc, lake }: Part) {
    const shots = [...t.hero.shots, { ...t.hero.shots[0], alt: '' }];
    const camels = t.dir === 'gobi';
    const shadow = lake ? '0 1px 10px rgba(10,14,18,.75)' : camels ? '0 1px 10px rgba(22,28,36,.7)' : '0 1px 3px rgba(22,28,36,.75),0 1px 14px rgba(22,28,36,.8)';
    return (
        <section style={{ position: 'relative', height: u(pc ? 900 : 620), overflow: 'hidden', background: '#DDE2E6' }}>
            <div className="hv" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: '500%', display: 'flex', animation: 'hvSlide 24s cubic-bezier(.65,0,.35,1) infinite' }}>
                {shots.map((s, i) => (
                    <img key={i} src={photo(t.dir, s.img, pc)} alt={s.alt} loading={i === 0 || i === 4 ? 'eager' : 'lazy'} fetchPriority={i === 0 ? 'high' : undefined} style={{ flex: '0 0 20%', width: '20%', height: '100%', objectFit: 'cover', objectPosition: at(s, pc) }} />
                ))}
            </div>
            <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: `linear-gradient(180deg,rgba(16,20,26,.22) 0%,rgba(16,20,26,${lake ? '.34' : '.38'}) 38%,rgba(16,20,26,.14) 62%,rgba(16,20,26,0) 100%)` }} />
            {lake && <Birds pc={pc} />}
            <div style={{ position: 'absolute', left: 0, right: 0, top: u(lake ? (pc ? 236 : 182) : (pc ? 210 : 150)), color: '#fff' }}>
                <h1 data-m="hero" aria-label={t.hero.title} style={{ margin: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', filter: `drop-shadow(0 6px 18px ${lake ? 'rgba(10,14,18,.4)' : 'rgba(22,28,36,.26)'})` }}>
                    {art.title.map((line, i) => {
                        const [w, h] = pc ? line.pc : line.m;
                        const move = u(line.shift[pc ? 0 : 1]);
                        return (
                            <svg key={line.box} aria-hidden="true" viewBox={`0 0 1000 ${line.box}`} style={{ display: 'block', overflow: 'visible', width: u(w), height: u(h), ...(i ? { marginTop: move } : { marginLeft: move }) }}>
                                <path d={line.d} fill="#fff" fillRule="evenodd" />
                            </svg>
                        );
                    })}
                </h1>
                <div style={{ marginTop: u(lake ? (pc ? 26 : 16) : (pc ? 22 : 14)), textAlign: 'center', fontSize: u(pc ? 22 : 16), lineHeight: 1.5, fontWeight: lake || camels ? 600 : 700, textShadow: shadow }}>{t.hero.sub}</div>
            </div>
            {!lake && <Hills pc={pc} camels={camels} />}
        </section>
    );
}

/* ───────── 選ばれる理由 ───────── */

const SPARK = 'M12 0c1 7.5 4.5 11 12 12-7.5 1-11 4.5-12 12-1-7.5-4.5-11-12-12 7.5-1 11-4.5 12-12Z';
const STAR_DOTS: Array<[string, string, number, string]> = [
    ['24%', '34%', 3, '2.6s ease-in-out 0s'], ['40%', '18%', 2, '3.1s ease-in-out .8s'], ['62%', '30%', 3, '2.8s ease-in-out 1.5s'],
    ['76%', '20%', 2, '3.4s ease-in-out .4s'], ['50%', '48%', 2, '2.4s ease-in-out 1.1s'], ['84%', '46%', 3, '3s ease-in-out 2s'],
];

function Points({ t, pc, lake }: Part) {
    const [open, setOpen] = useState(0);
    const spark = (size: number, right: number, top: number, delay: string) => (
        <svg aria-hidden="true" className="hv" viewBox="0 0 24 24" style={{ position: 'absolute', right: u(right), top: u(top), width: u(size), height: u(size), animation: `hvStar 2.8s ease-in-out ${delay} infinite` }}>
            <path d={SPARK} fill={MINT} />
        </svg>
    );
    /** 닫힌 칸 너비 · 펼친 칸 글 너비 · 글 높이 */
    const s = pc ? { bar: 84, text: 458, foot: 142 } : { bar: 50, text: 223, foot: 128 };
    const pad = lake ? (pc ? [58, 60, 50] : [52, 18, 44]) : (pc ? [50, 60, 60] : [40, 18, 46]);
    const wide = t.dir === 'gobi' || lake;
    return (
        <section style={{ position: 'relative', padding: pad.map(u).join(' '), background: '#fff', overflow: 'hidden' }}>
            <div data-m="up" style={{ textAlign: 'center' }}>
                <h2 style={{ margin: 0, fontSize: u(pc ? (wide ? 46 : 42) : (lake ? 32 : 27)), lineHeight: lake && pc ? 1.25 : 1.3, fontWeight: 800, whiteSpace: pc && !wide ? 'nowrap' : undefined }}>
                    <span style={{ color: MINT, ...(lake ? { position: 'relative', display: 'inline-block' } : {}) }}>
                        {t.points.brand}
                        {lake && spark(pc ? 20 : 15, pc ? -6 : -5, pc ? -12 : -9, '0s')}
                        {lake && spark(pc ? 11 : 9, pc ? 20 : 14, pc ? -20 : -14, '1.2s')}
                    </span>
                    {lake && !pc && <br />}{t.points.title}
                </h2>
                <div style={{ marginTop: u(pc ? 8 : 4), fontSize: u(pc ? 18 : 15), lineHeight: 1.45, fontWeight: 600, color: SUB }}>{t.points.sub}</div>
            </div>
            <div data-m="stack" style={{ marginTop: u(pc ? 30 : 24), display: 'flex', gap: u(pc ? 10 : 7), height: u(pc ? 420 : 350) }}>
                {t.points.items.map((pt, k) => {
                    const on = k === open;
                    return (
                        <button
                            key={pt.tag}
                            type="button"
                            aria-expanded={on}
                            aria-label={flat(pt.h)}
                            onClick={() => setOpen(k)}
                            style={{ ...plainBtn, textAlign: 'left', position: 'relative', flex: `${on ? 1 : 0} 1 ${u(s.bar)}`, minWidth: 0, height: '100%', borderRadius: u(s.bar / 2), overflow: 'hidden', background: PALE, boxShadow: `0 10px 24px rgba(22,28,36,${lake ? '.1' : '.12'})`, transition: 'flex-grow .55s cubic-bezier(.3,.7,.2,1)' }}
                        >
                            <span style={{ display: 'block', position: 'absolute', left: 0, right: 0, top: 0, bottom: on ? u(s.foot) : u(0), overflow: 'hidden', transition: 'bottom .55s cubic-bezier(.3,.7,.2,1)' }}>
                                <Photo dir={t.dir} shot={pt} pc={pc} />
                                {lake && pt.img === 'stars' && STAR_DOTS.map(([left, top, size, timing]) => (
                                    <span key={left} aria-hidden="true" className="hv" style={{ position: 'absolute', left, top, width: size, height: size, borderRadius: '50%', background: '#fff', boxShadow: '0 0 6px 1px rgba(255,255,255,.8)', animation: `hvStar ${timing} infinite` }} />
                                ))}
                            </span>
                            <span aria-hidden="true" style={{ position: 'absolute', inset: 0, background: lake ? 'linear-gradient(180deg,rgba(16,20,26,0) 58%,rgba(16,20,26,.66) 100%)' : 'linear-gradient(180deg,rgba(16,20,26,0) 55%,rgba(16,20,26,.68) 100%)', opacity: on ? 0 : 1, transition: 'opacity .3s' }} />
                            <span
                                aria-hidden="true"
                                style={{
                                    position: 'absolute', left: 0, width: u(s.bar), color: '#fff', fontWeight: 800, opacity: on ? 0 : 1, transition: 'opacity .3s',
                                    ...(pc ? { bottom: 26, textAlign: 'center', fontSize: 17 } : { bottom: u(22), display: 'flex', justifyContent: 'flex-end', alignItems: 'center', writingMode: 'vertical-rl', fontSize: u(15), lineHeight: 1.2 }),
                                }}
                            >{pt.tag}</span>
                            <span style={{ display: 'block', position: 'absolute', left: 0, bottom: 0, width: u(s.text), height: u(s.foot), boxSizing: 'border-box', padding: pc ? '24px 30px 0' : lake ? `${u(k ? 18 : 16)} ${u(14)} 0 ${u(18)}` : `${u(16)} ${u(10)} 0 ${u(18)}`, color: INK, opacity: on ? 1 : 0, transition: 'opacity .35s' }}>
                                <span style={{ display: 'block', fontSize: u(pc ? 26 : 19), lineHeight: lake ? (pc ? 1.28 : 1.32) : 1.3, fontWeight: 800 }}>{lines(pt.h)}</span>
                                <span style={{ display: 'block', marginTop: u(pc ? 6 : 5), fontSize: u(pc ? 16 : lake ? 13 : 12), lineHeight: 1.4, fontWeight: 600, color: SUB }}>{lines(pt.t.join(pc ? '' : '\n'))}</span>
                            </span>
                            <span aria-hidden="true" style={{ ...center, position: 'absolute', right: u(pc ? 16 : 6), top: u(pc ? 16 : 6), width: u(pc ? 52 : 38), height: u(pc ? 52 : 38), borderRadius: '50%', background: on ? MINT : '#fff', boxShadow: `0 3px 10px rgba(22,28,36,${lake ? '.12' : '.15'})`, transition: 'background .3s' }}>
                                <Stroke d="M4 12h16M13 5l7 7-7 7" size={pc ? 24 : 19} width={lake ? (pc ? 2.4 : 2.6) : 2.5} style={{ transform: on ? 'rotate(0deg)' : 'rotate(45deg)', transition: 'transform .45s' }} />
                            </span>
                        </button>
                    );
                })}
            </div>
        </section>
    );
}

/* ───────── 見どころ(지도) ───────── */

/** 지도 그림과, 고른 자리만 색이 켜지는 그림 */
function MapArt({ t, art, pc, lake, now }: Part & { now: number }) {
    const ripple = (left: string, top: string, delay: string) => (
        <svg aria-hidden="true" className="hv" viewBox="0 0 58 14" style={{ position: 'absolute', left, top, width: '5.4%', pointerEvents: 'none', opacity: 0.6, animation: `hvRipple 4.5s ease-in-out ${delay} infinite` }}>
            <path d="M2 9q9-7 18 0t18 0t18 0" fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" />
        </svg>
    );
    return (
        <>
            <img src={`/img/${t.dir}/theme/map.webp`} alt={t.spots.mapAlt} loading="lazy" style={{ ...fill, filter: pc ? `drop-shadow(0 18px ${lake ? '20px rgba(22,28,36,.15)' : '22px rgba(22,28,36,.2)'})` : `drop-shadow(0 ${u(10)} ${u(12)} rgba(22,28,36,.16))` }} />
            {art.spots.map((s, k) => (
                <img key={k} src={`/img/${t.dir}/theme/map-on.webp`} alt="" loading="lazy" style={{ ...fill, clipPath: s.clip, transition: 'opacity .25s', opacity: k === now ? 1 : 0 }} />
            ))}
            {lake && (
                <>
                    {ripple('57%', '37.5%', '0s')}{ripple('71.5%', '36%', '1.6s')}{ripple('40%', '54.5%', '2.9s')}
                    <div aria-hidden="true" className="hv" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', animation: 'hvSail 34s ease-in-out infinite' }}>
                        <div className="hv" style={{ position: 'absolute', left: '59.5%', top: '52.5%', width: '6%', animation: 'hvTurn 34s linear infinite' }}>
                            <svg className="hv" viewBox="0 0 64 44" style={{ display: 'block', width: '100%', animation: 'hvBob 1.8s ease-in-out infinite alternate' }}>
                                <path d="M4 38q10-5 20 0t20 0t18 0" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" opacity=".8" />
                                <path d="M4 23H62L52 36H11Z" fill="#fff" />
                                <path d="M9 31H56L52 36H11Z" fill="#DCE8EE" />
                                <path d="M17 10H36L42 23H17Z" fill="#FF8A57" />
                                <path d="M17 10H36L38 14H17Z" fill="#E8703E" />
                            </svg>
                        </div>
                    </div>
                    <div aria-hidden="true" style={{ position: 'absolute', left: pc ? '62%' : '64%', top: pc ? '44%' : '42%', transform: 'translate(-50%,-50%) rotate(-24deg)', fontSize: u(pc ? 19 : 12.5), fontWeight: 700, letterSpacing: '.04em', color: '#0B4F78', whiteSpace: 'nowrap' }}>フブスグル湖</div>
                </>
            )}
        </>
    );
}

/** 휴대폰 — 지도의 번호와 아래 카드가 같이 움직인다 */
function SpotsM(part: Part) {
    const { t, art } = part;
    const list = t.spots.items;
    const [now, setNow] = useState(0);
    const track = useRef<HTMLDivElement>(null);
    /** 눌러서 움직이는 동안에는 넘김으로 번호를 바꾸지 않는다 */
    const lock = useRef(0);
    const left = (k: number) => {
        const el = track.current?.children;
        return el ? (el[k] as HTMLElement).offsetLeft - (el[0] as HTMLElement).offsetLeft : 0;
    };
    const go = (k: number) => {
        const n = (k + list.length) % list.length;
        lock.current = Date.now() + 900;
        setNow(n);
        track.current?.scrollTo({ left: left(n), behavior: 'smooth' });
    };
    const onScroll = () => {
        if (!track.current || Date.now() < lock.current) return;
        const last = list.length - 1;
        const n = Math.max(0, Math.min(last, Math.round(track.current.scrollLeft / left(1))));
        // 맨 끝 카드는 왼쪽 끝까지 오지 못하므로, 골라 둔 것을 앞 번호로 되돌리지 않는다
        if (n !== now && !(now === last && n === last - 1)) setNow(n);
    };
    const num: CSSProperties = { ...center, boxSizing: 'border-box', borderRadius: '50%', fontFamily: NUM, fontWeight: 800 };
    return (
        <section style={{ position: 'relative', overflow: 'hidden', background: '#fff', padding: `${u(30)} 0 ${u(58)}` }}>
            <div style={{ padding: `0 ${u(18)}` }}>
                <h2 style={{ margin: 0, fontSize: u(32), lineHeight: 1.25, fontWeight: 800 }}>{t.spots.title}</h2>
                <div style={{ marginTop: u(4), fontSize: u(14), lineHeight: 1.5, fontWeight: 600, color: SUB }}>地図の番号をタップしてみてください</div>
            </div>
            <div style={{ position: 'relative', zIndex: 0, margin: `${u(12)} 0 0 ${u(10)}`, width: u(410), height: u(art.mapHeight) }}>
                <MapArt {...part} now={now} />
                {list.map((s, k) => (
                    <button key={s.name} type="button" aria-pressed={k === now} aria-label={`${s.name}を見る`} onClick={() => go(k)} style={{ ...plainBtn, ...center, background: 'transparent', position: 'absolute', left: u(art.spots[k].pin[0]), top: u(art.spots[k].pin[1]), width: u(44), height: u(44) }}>
                        <span style={{ ...num, width: u(26), height: u(26), border: `${u(2)} solid #fff`, background: INK, color: '#fff', fontSize: u(12), boxShadow: '0 3px 8px rgba(22,28,36,.28)', opacity: k === now ? 0 : 1, transition: 'opacity .2s' }}>{k + 1}</span>
                    </button>
                ))}
                <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
                    {list.map((s, k) => (
                        <span key={s.name} style={{ ...num, position: 'absolute', left: u(art.spots[k].pin[0] + 4), top: u(art.spots[k].pin[1] + 4), width: u(36), height: u(36), border: `${u(3)} solid #fff`, background: MINT, color: INK, fontSize: u(15), boxShadow: '0 5px 14px rgba(22,28,36,.34)', opacity: k === now ? 1 : 0, transition: 'opacity .2s' }}>
                            <span className="hv" style={{ position: 'absolute', inset: u(-3), borderRadius: '50%', border: `${u(2)} solid ${MINT}`, boxSizing: 'border-box', animation: 'hvRing 1.8s ease-out infinite' }} />
                            {k + 1}
                        </span>
                    ))}
                </div>
                <div style={{ position: 'absolute', right: u(-2), bottom: u(-8), display: 'flex', gap: u(6) }}>
                    <Round d={LEFT} label="前の見どころ" onClick={() => go(now - 1)} />
                    <Round d={RIGHT} label="次の見どころ" onClick={() => go(now + 1)} />
                </div>
            </div>
            <div ref={track} className="twp-track" onScroll={onScroll} role="group" aria-label={t.spots.title} style={{ marginTop: u(24), ...trackStyle }}>
                {list.map((s, k) => {
                    const on = k === now;
                    return (
                        <button key={s.name} type="button" aria-pressed={on} onClick={() => go(k)} style={{ ...plainBtn, color: INK, textAlign: 'left', position: 'relative', flex: `0 0 ${u(186)}`, width: u(186), scrollSnapAlign: 'start', borderRadius: u(18), overflow: 'hidden', background: '#fff', boxShadow: `inset 0 0 0 1px ${HOLD}`, display: 'flex', flexDirection: 'column', justifyContent: 'flex-start', alignItems: 'stretch' }}>
                            <span style={{ display: 'block', position: 'relative', flex: 'none', height: u(158), overflow: 'hidden' }}>
                                <Photo dir={t.dir} shot={s} pc={false} />
                                <span aria-hidden="true" style={{ ...num, position: 'absolute', left: u(10), top: u(10), width: u(28), height: u(28), border: `${u(2)} solid #fff`, background: on ? MINT : INK, color: on ? INK : '#fff', fontSize: u(12), boxShadow: '0 3px 8px rgba(22,28,36,.28)' }}>{k + 1}</span>
                            </span>
                            <span style={{ display: 'block', padding: `${u(12)} ${u(14)} ${u(15)}` }}>
                                <span style={{ display: 'block', fontSize: u(16), lineHeight: 1.35, fontWeight: 800 }}>{s.name}</span>
                                <span style={{ display: 'block', marginTop: u(4), fontSize: u(13.5), lineHeight: 1.5, fontWeight: 500, color: SUB }}>{flat(s.lead)}</span>
                            </span>
                            <span aria-hidden="true" style={{ position: 'absolute', inset: 0, borderRadius: u(18), boxShadow: `inset 0 0 0 2px ${MINT}`, pointerEvents: 'none', opacity: on ? 1 : 0, transition: 'opacity .2s' }} />
                        </button>
                    );
                })}
            </div>
        </section>
    );
}

function SpotsPc(part: Part) {
    const { t, art, lake } = part;
    const list = t.spots.items;
    const [now, setNow] = useState(0);
    const [open, setOpen] = useState(false);
    const closeRef = useRef<HTMLButtonElement>(null);
    const plusRef = useRef<HTMLButtonElement>(null);
    const move = (d: number) => setNow((k) => (k + d + list.length) % list.length);
    const close = () => { setOpen(false); plusRef.current?.focus({ preventScroll: true }); };
    useEffect(() => { if (open) closeRef.current?.focus({ preventScroll: true }); }, [open]);
    const spot = list[now];
    const big = lake || t.dir === 'gobi';
    const arrow = (d: string, label: string, by: number, side: CSSProperties) => (
        <button type="button" aria-label={label} onClick={() => move(by)} style={{ ...plainBtn, ...center, background: 'transparent', borderRadius: '50%', position: 'absolute', top: '50%', width: 44, height: 44, marginTop: -22, ...side }}>
            <Stroke d={d} size={34} width={lake ? 2.4 : 2.6} />
        </button>
    );
    const s = lake
        ? { height: 836, info: { top: 132, boxShadow: '0 8px 22px rgba(22,28,36,.07)' }, name: 19, map: { left: 2, top: 262, width: 706, height: 500 }, circle: { left: 474, top: 72, width: 346, height: 346 }, ring: '.15', tag: '.15', right: -38, plus: { right: 18, bottom: 14, width: 58, height: 58, boxShadow: '0 6px 18px rgba(22,28,36,.17)' }, hint: { right: 48, top: 784, textAlign: 'right' as const }, dim: '.55' }
        : { height: 903, info: { top: 134, height: 112, boxShadow: '0 8px 22px rgba(22,28,36,.1)' }, name: 20, map: { left: 38, top: 306, width: 784, height: 527 }, circle: { left: 480, top: 66, width: 340, height: 340 }, ring: '.17', tag: '.17', right: -39, plus: { right: 14, bottom: 12, width: 56, height: 56, boxShadow: '0 6px 18px rgba(22,28,36,.19)' }, hint: { left: 50, top: 266 }, dim: '.6' };
    return (
        <section style={{ position: 'relative', height: s.height, overflow: 'hidden', background: '#fff' }}>
            <svg aria-hidden="true" viewBox={`0 0 860 ${s.height}`} style={fill}>
                {lake ? (
                    <>
                        <path d="M0 572 C172 526 292 624 473 592 S731 514 860 548 V836 H0Z" fill={PALE} />
                        <g className="hv" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" opacity=".75" style={{ animation: 'hvSway 5s ease-in-out infinite alternate' }}>
                            {['M40 776', 'M150 808', 'M530 790'].map((d) => <path key={d} d={`${d} q9 -9 18 0 t18 0 t18 0`} />)}
                        </g>
                    </>
                ) : (
                    <>
                        <path d="M0 495 C172 358 309 421 464 516 S739 332 860 421 V903 H0Z" fill={PALE} />
                        <path d="M0 759 C172 674 292 843 481 790 S739 685 860 727 V903 H0Z" fill="#ECEFF2" />
                    </>
                )}
            </svg>
            <div style={{ position: 'absolute', left: 48, top: 44 }}>
                <div lang="en" style={{ fontFamily: NUM, fontSize: 17, fontWeight: 700 }}>{t.spots.en}</div>
                <h2 style={{ margin: big ? '2px 0 0' : '5px 0 0', fontSize: big ? 44 : 38, lineHeight: 1.2, fontWeight: 800 }}>{t.spots.title}</h2>
            </div>
            <div aria-live="polite" style={{ position: 'absolute', left: 48, width: 372, boxSizing: 'border-box', padding: '18px 22px', borderRadius: 16, background: '#fff', ...s.info }}>
                <h3 style={{ margin: 0, fontSize: s.name, fontWeight: 800 }}>{spot.name}</h3>
                <div style={{ marginTop: 4, fontSize: 16, lineHeight: 1.5, fontWeight: 500, color: SUB }}>{lines(spot.lead)}</div>
            </div>
            <div style={{ zIndex: 0, position: 'absolute', ...s.map }}>
                <MapArt {...part} now={now} />
                {list.map((it, k) => {
                    const on = k === now;
                    const { box: [left, top, width, height], tag: [tx, ty, pull] } = art.spots[k];
                    return (
                        <button key={it.name} type="button" aria-pressed={on} aria-label={`${it.name}を見る`} onClick={() => setNow(k)} style={{ ...plainBtn, color: INK, background: 'transparent', position: 'absolute', left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` }}>
                            <span style={{ ...center, zIndex: 2, position: 'absolute', left: `${tx}%`, top: `${ty}%`, transform: `translate(${pull}%,-50%)`, gap: 7, padding: '0 14px 0 6px', height: 34, borderRadius: 999, fontSize: 15, fontWeight: 700, whiteSpace: 'nowrap', background: on ? INK : '#fff', color: on ? '#fff' : INK, boxShadow: `0 4px 12px rgba(22,28,36,${s.tag})`, transition: 'background .2s' }}>
                                <span style={{ ...center, position: 'relative', width: 23, height: 23, borderRadius: '50%', background: on ? MINT : INK, color: '#fff', fontFamily: NUM, fontSize: 12, fontWeight: 800 }}>
                                    {on && <span aria-hidden="true" className="hv" style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: `2px solid ${MINT}`, boxSizing: 'border-box', animation: 'hvRing 1.8s ease-out infinite' }} />}
                                    {k + 1}
                                </span>
                                {it.name}
                            </span>
                        </button>
                    );
                })}
            </div>
            <div style={{ position: 'absolute', ...s.circle }}>
                <div style={{ position: 'absolute', inset: 0, boxSizing: 'border-box', border: '10px solid #fff', borderRadius: '50%', background: '#fff', overflow: 'hidden', boxShadow: `0 14px 34px rgba(22,28,36,${s.ring})` }}>
                    <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', overflow: 'hidden' }}>
                        {list.map((it, k) => <Photo key={it.name} dir={t.dir} shot={k === now ? it : { ...it, alt: '' }} pc style={{ transition: 'opacity .35s', opacity: k === now ? 1 : 0 }} />)}
                    </div>
                </div>
                {arrow('M15 4 7 12l8 8', '前の見どころ', -1, { left: -50 })}
                {arrow('M9 4l8 8-8 8', '次の見どころ', 1, { right: s.right })}
                <button ref={plusRef} type="button" aria-label="写真を大きく見る" aria-haspopup="dialog" onClick={() => setOpen(true)} style={{ ...plainBtn, ...center, position: 'absolute', borderRadius: '50%', background: '#fff', ...s.plus }}>
                    <Stroke d="M12 5v14M5 12h14" size={24} />
                </button>
            </div>
            <div style={{ position: 'absolute', fontSize: 15, fontWeight: 600, ...s.hint }}>地図の名前を押してみてください</div>
            {open && (
                <div onClick={close} onKeyDown={(e) => { if (e.key === 'Escape') close(); }} style={{ ...center, position: 'absolute', inset: 0, background: `rgba(22,28,36,${s.dim})` }}>
                    <div role="dialog" aria-label={spot.name} onClick={(e) => e.stopPropagation()} style={{ position: 'relative', width: 700, borderRadius: 24, overflow: 'hidden', background: '#fff', boxShadow: '0 24px 60px rgba(22,28,36,.25)' }}>
                        <div style={{ position: 'relative', height: 430 }}><Photo dir={t.dir} shot={spot} pc eager /></div>
                        <div style={{ padding: '22px 28px 28px' }}>
                            <h3 style={{ margin: 0, fontSize: 28, fontWeight: 800 }}>{spot.name}</h3>
                            <div style={{ marginTop: 6, fontSize: 17, lineHeight: 1.6, fontWeight: 500, color: SUB }}>{lines(spot.more)}</div>
                        </div>
                        <button ref={closeRef} type="button" aria-label="閉じる" onClick={close} style={{ ...plainBtn, ...center, position: 'absolute', right: 12, top: 12, width: 44, height: 44, borderRadius: '50%', background: '#fff' }}>
                            <Stroke d="M5 5l14 14M19 5 5 19" size={20} />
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

function Plays({ t, pc, lake }: Part) {
    const track = useRef<HTMLDivElement>(null);
    const slide = (d: number) => {
        const el = track.current;
        const card = el?.firstElementChild as HTMLElement | null;
        if (el && card) el.scrollBy({ left: d * (card.offsetWidth + 12), behavior: 'smooth' });
    };
    const wave = (opacity: number, anim: string) => (
        <svg className="hv" viewBox="0 0 2400 40" preserveAspectRatio="none" style={{ position: 'absolute', left: 0, bottom: 0, width: u(2400), height: '100%', opacity, animation: `hvWave ${anim}` }}>
            <path d={WAVE} fill="#fff" />
        </svg>
    );
    const edge = lake ? (
        <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, top: u(pc ? -25 : -17), height: u(pc ? 26 : 18), overflow: 'hidden', pointerEvents: 'none' }}>
            {wave(0.45, '26s linear infinite reverse')}{wave(1, '18s linear infinite')}
        </div>
    ) : (
        <svg aria-hidden="true" viewBox={pc ? '0 0 860 70' : '0 0 430 40'} preserveAspectRatio="none" style={{ position: 'absolute', left: 0, top: u(pc ? -69 : -39), width: '100%', height: u(pc ? 70 : 40), pointerEvents: 'none' }}>
            <path d={pc ? 'M0 43 C137 7 258 14 395 46 S705 1 860 35 V70 H0Z' : 'M0 24 C68 4 129 8 197 26 S352 0 430 20 V40 H0Z'} fill="#fff" />
        </svg>
    );
    const embers = (
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
            {EMBERS.map(([left, top, size, dx, timing]) => (
                <span key={left} className="hv" style={{ position: 'absolute', left, top, width: size, height: size, borderRadius: '50%', background: '#FFB45C', boxShadow: '0 0 6px 1px rgba(255,140,50,.8)', animation: `hvEmber ${timing} infinite`, ['--dx' as string]: dx }} />
            ))}
        </div>
    );
    const cards = t.plays.items.map((c) => (
        <div key={c.h} className={pc || !lake ? 'hvz' : undefined} style={{ borderRadius: u(18), overflow: 'hidden', background: '#fff', boxShadow: `${lake && pc ? '' : 'inset '}0 0 0 1px ${HOLD}`, ...(pc ? { minWidth: 0 } : { flex: `0 0 ${u(186)}`, scrollSnapAlign: 'start' }) }}>
            <div style={{ position: 'relative', height: u(pc ? (lake ? 160 : 176) : 158), overflow: 'hidden' }}>
                <Photo dir={t.dir} shot={c} pc={pc} />
                {lake && c.img === 'fire' && embers}
            </div>
            <div style={{ padding: (pc ? [15, 17, 19] : [12, 14, 15]).map(u).join(' ') }}>
                <h3 style={{ margin: 0, fontSize: u(pc ? 19 : 17), lineHeight: lake && pc ? undefined : 1.35, fontWeight: 800 }}>{c.h}</h3>
                <div style={{ marginTop: u(lake ? (pc ? 5 : 3) : 4), fontSize: u(pc ? 15 : 13.5), lineHeight: 1.5, fontWeight: 500, color: SUB }}>{lines(c.t)}</div>
            </div>
        </div>
    ));
    const eyebrow = lake ? undefined : SUB;
    return (
        <section style={{ position: 'relative', padding: pc ? (lake ? '72px 60px 76px' : '56px 60px 80px') : lake ? `${u(40)} 0` : `${u(34)} 0 ${u(44)}`, background: '#fff' }}>
            {edge}
            {pc ? (
                <>
                    <div data-m="up" style={{ position: 'relative', textAlign: 'center' }}>
                        <div style={{ fontSize: 17, fontWeight: 700, color: eyebrow }}>{t.plays.eyebrow}</div>
                        <h2 style={{ margin: '6px 0 0', fontSize: 44, lineHeight: 1.2, fontWeight: 800 }}>{t.plays.title}</h2>
                    </div>
                    <div data-m="stack" style={{ marginTop: 34, display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 16 }}>{cards}</div>
                </>
            ) : (
                <div style={{ position: 'relative' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', padding: `0 ${u(18)}` }}>
                        <div data-m="up">
                            <div style={{ fontSize: u(14), fontWeight: 600, color: eyebrow }}>{t.plays.eyebrow}</div>
                            <h2 style={{ margin: `${u(3)} 0 0`, fontSize: u(23), lineHeight: 1.25, fontWeight: 800 }}>{t.plays.title}</h2>
                        </div>
                        <div style={{ display: 'flex', gap: u(6) }}>
                            <Round d={LEFT} label="前の体験" onClick={() => slide(-1)} />
                            <Round d={RIGHT} label="次の体験" onClick={() => slide(1)} />
                        </div>
                    </div>
                    <div ref={track} data-m="stack" className="twp-track" role="group" aria-label={t.plays.label} tabIndex={0} style={{ marginTop: u(20), ...trackStyle }}>{cards}</div>
                </div>
            )}
        </section>
    );
}

/* ───────── ツアー ───────── */

/** 카테고리에 새로 올라와 아직 손으로 쓴 카드가 없는 상품 — 상품 정보에 있는 것만 보여 준다 */
const newTour = (p: HomeProduct): ThemeTour => ({
    id: p.id,
    tags: [p.duration].filter(Boolean),
    h: p.name.trim(),
    stay: p.facts?.stay || undefined,
});

function Tours({ t, pc, lake, tours }: Part & { tours: HomeProduct[] }) {
    const go = useGo();
    // tours = 카테고리에 올라 있는 상품(ThemePage). 불러오는 중이거나 못 불러왔으면 손으로 쓴 카드를 그대로 둔다
    const live = useMemo(() => new Map(tours.map((p) => [p.id, p])), [tours]);
    const known = tours.length > 0;
    const written = [t.tours.feature, ...t.tours.items].filter((x): x is ThemeTour => !!x);
    const feature = t.tours.feature && (!known || live.has(t.tours.feature.id)) ? t.tours.feature : undefined;
    const items = known ? tours.filter((p) => p.id !== feature?.id).map((p) => written.find((x) => x.id === p.id) ?? newTour(p)) : t.tours.items;

    const tags = (x: ThemeTour, lead: boolean) => x.tags.map((s, i) => (
        <span key={s} style={{ padding: `${u(3)} ${u(8)}`, borderRadius: u(5), background: lead && i === 0 ? MINT : PALE, color: lead && i === 0 ? INK : SUB, fontSize: u(12), lineHeight: 1.4, fontWeight: 700, whiteSpace: 'nowrap' }}>{s}</span>
    ));
    const price = (x: ThemeTour, size: number, top: number) => {
        const yen = live.get(x.id)?.price || x.price;
        return yen ? <div style={{ marginTop: u(top), fontFamily: NUM, fontSize: u(size), lineHeight: 1.3, fontWeight: 800 }}>¥{yen.toLocaleString('ja-JP')}<span style={{ fontSize: '.75em' }}>〜</span></div> : null;
    };
    /** 숙소 · 픽업은 다른 상품 카드와 같은 두 줄(강토, 2026-12-24). 상품을 못 불러왔을 때만 손으로 쓴 숙소 글 */
    const stay = (x: ThemeTour, top: number) => {
        const facts = live.get(x.id)?.facts;
        if (facts) return <TourLines facts={facts} fontSize={u(13)} style={{ marginTop: u(top + 2) }} />;
        return x.stay ? <div style={{ marginTop: u(top), fontSize: u(13), lineHeight: 1.5, fontWeight: 700, color: SUB }}>{x.stay}</div> : null;
    };
    const cover = (x: ThemeTour) => {
        const p = live.get(x.id);
        const img = x.img ?? (p && firstImage(p));
        return img ? <img src={img} alt={`${flat(x.h)} ${x.tags[x.tags.length - 1]}`} loading="lazy" decoding="async" style={{ ...fill, objectFit: 'cover', objectPosition: coverFocus(img) }} /> : null;
    };
    /** 現地発着ツアー는 제목과 설명을 달아 따로 아래에 모은다(강토, 2026-12-28). 한쪽만 있는 테마는 나누지 않는다 */
    const isLocal = (x: ThemeTour) => (known ? !!live.get(x.id)?.facts?.dayOne : !!x.local);
    const locals = items.filter(isLocal);
    const split = locals.length > 0 && (locals.length < items.length || !!feature);
    const main = split ? items.filter((x) => !isLocal(x)) : items;
    const grid = (items: ThemeTour[]) => {
        /** 카드가 2개나 4개면 3칸 줄이 비므로 중앙몽골처럼 2칸씩 */
        const two = t.dir === 'central' || (!feature && (items.length === 2 || items.length === 4));
        /** 카드 사진 높이 [PC, 휴대폰] · 카드 사이 [PC, 휴대폰] */
        const s = lake ? { h: [two ? 200 : 172, 134], gap: ['36px 18px', 20] as const } : t.tours.feature ? { h: [180, 118], gap: ['18px', 20] as const } : t.dir === 'central' ? { h: [200, 150], gap: ['34px 20px', 24] as const } : { h: [two ? 200 : 180, 150], gap: [two ? '34px 20px' : '18px', 24] as const };
        const cols = two ? 2 : 3;
        return (
            <div data-m="stack" style={pc ? { marginTop: feature ? 18 : 36, display: 'grid', gridTemplateColumns: `repeat(${cols},minmax(0,1fr))`, gap: s.gap[0] } : { marginTop: u(feature ? 14 : 24), display: 'flex', flexDirection: 'column', gap: u(s.gap[1]) }}>
                {items.map((x) => {
                    const p = live.get(x.id);
                    return (
                        <a key={x.id} className="hvz" {...linkTo(go, productPath(x.id))} style={{ minWidth: 0, color: 'inherit', ...(pc ? { display: 'block' } : { display: 'flex', gap: u(14), alignItems: 'flex-start' }) }}>
                            <div style={{ position: 'relative', height: u(s.h[pc ? 0 : 1]), borderRadius: u(14), overflow: 'hidden', background: HOLD, ...(pc ? {} : { flex: `0 0 ${u(118)}` }) }}>
                                {cover(x)}
                                {p && <TourBadge p={p} small={!pc} />}
                            </div>
                            <div style={pc ? { padding: '14px 2px 0' } : { flex: '1 1 0', minWidth: 0 }}>
                                <div style={{ display: 'flex', gap: u(4) }}>{tags(x, false)}</div>
                                <h3 style={{ margin: `${u(8)} 0 0`, fontSize: u(feature ? (pc ? 18 : 16) : (pc ? 19 : 17)), lineHeight: 1.4, fontWeight: 800 }}>{pc ? lines(x.h) : flat(x.h)}</h3>
                                {x.route && (
                                    <div style={{ marginTop: u(5), fontSize: u(pc ? 13.5 : lake ? 13 : 12.5), lineHeight: 1.6, fontWeight: 500, color: SUB }}>
                                        {lake ? x.route.join(' → ') : x.route.map((r, i) => <span key={r} style={{ display: 'inline-block' }}>{i ? '→ ' : ''}{r}</span>)}
                                    </div>
                                )}
                                {stay(x, lake ? 4 : 5)}
                                {x.ride && <div style={{ marginTop: u(4), fontSize: u(13), lineHeight: 1.55, fontWeight: 700, color: SUB }}>{x.ride}</div>}
                                {price(x, pc ? 21 : 19, x.ride ? 6 : 5)}
                            </div>
                        </a>
                    );
                })}
            </div>
        );
    };
    const pad = lake ? (pc ? [64, 48, 64] : [48, 18, 44]) : (pc ? [64, 48, 68] : [44, 18]);
    return (
        <section id={t.anchor} style={{ padding: pad.map(u).join(' '), background: '#fff', scrollMarginTop: 96 }}>
            <div data-m="up" style={{ textAlign: 'center' }}>
                <div style={{ fontSize: u(pc ? 16 : 14), fontWeight: 700, color: SUB }}>{t.tours.eyebrow}</div>
                <h2 style={{ margin: `${u(6)} 0 0`, fontSize: u(pc ? 38 : lake ? 27 : 28), lineHeight: 1.35, fontWeight: 800 }}>{t.tours.title}</h2>
            </div>
            {feature && (
                <>
                    <div data-m="stack" style={{ marginTop: u(pc ? 36 : 24) }}>
                        <a className="hvz" {...linkTo(go, productPath(feature.id))} style={{ color: 'inherit', display: 'flex', flexDirection: pc ? undefined : 'column', borderRadius: u(20), overflow: 'hidden', background: '#fff', boxShadow: '0 12px 30px rgba(22,28,36,.1)' }}>
                            <div style={{ position: 'relative', height: u(pc ? 280 : 230), overflow: 'hidden', background: HOLD, ...(pc ? { flex: '0 0 330px' } : {}) }}>{cover(feature)}{live.get(feature.id) && <TourBadge p={live.get(feature.id)!} />}</div>
                            <div style={pc ? { flex: '1 1 0', minWidth: 0, padding: '30px 28px' } : { padding: [18, 18, 20].map(u).join(' ') }}>
                                <div style={{ display: 'flex', gap: u(5) }}>{tags(feature, true)}</div>
                                <h3 style={{ margin: `${u(10)} 0 0`, fontSize: u(pc ? 28 : 24), lineHeight: 1.35, fontWeight: 800 }}>{feature.h}</h3>
                                {feature.text && <div style={{ marginTop: u(6), fontSize: u(pc ? 15 : 14), lineHeight: 1.65, fontWeight: 500, color: SUB }}>{lines(feature.text)}</div>}
                                {stay(feature, 6)}
                                {price(feature, pc ? 28 : 24, 6)}
                            </div>
                        </a>
                    </div>
                    {main.length > 0 && <div data-m="up" style={{ marginTop: u(pc ? 44 : 32), fontSize: u(pc ? 22 : 18), lineHeight: 1.4, fontWeight: 800 }}>{t.tours.listTitle}</div>}
                </>
            )}
            {main.length > 0 && grid(main)}
            {split && (
                <>
                    <div data-m="up" style={{ marginTop: u(pc ? 72 : 52), textAlign: 'center' }}>
                        <h3 style={{ margin: 0, fontSize: u(pc ? 30 : 23), lineHeight: 1.35, fontWeight: 800 }}>{DAY_ONE_LABEL}</h3>
                        <div style={{ marginTop: u(8), fontSize: u(pc ? 15 : 13), lineHeight: 1.7, fontWeight: 600, color: SUB }}>
                            {DAY_ONE_INTRO.map((s) => <div key={s}>{s}</div>)}
                        </div>
                    </div>
                    {grid(locals)}
                </>
            )}
            <div style={{ marginTop: u(lake ? (pc ? 38 : 26) : (pc ? 40 : 28)), textAlign: 'center' }}>
                <div style={{ fontSize: u(pc ? 15 : 13), lineHeight: 1.6, fontWeight: 600, color: SUB }}>{t.tours.note}</div>
                <a {...linkTo(go, '/custom-estimate')} style={{ marginTop: u(14), display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box', width: '100%', maxWidth: u(420), height: u(pc ? 56 : 50), borderRadius: 999, background: MINT, color: INK, fontSize: u(pc ? 17 : 15), fontWeight: 800 }}>{t.tours.cta}</a>
            </div>
        </section>
    );
}

/* ───────── 사진 모음 ───────── */

function Gallery({ t, pc, lake, k, end }: Part & { k: number; end?: ReactNode }) {
    const block = t.gallery[k];
    const col = (tiles: ThemeTile[], wide: boolean) => (
        <div data-m="tiles" style={{ flex: `0 0 ${u(wide ? (pc ? 440 : 224) : (pc ? 310 : 162))}`, minWidth: 0, display: 'flex', flexDirection: 'column', gap: u(pc ? 14 : 8) }}>
            {tiles.map((x) => (
                <div key={x.img} className="hvz" style={{ position: 'relative', height: u(x.h[pc ? 0 : 1]), borderRadius: u(pc ? 18 : 12), overflow: 'hidden', background: HOLD }}><Photo dir={t.dir} shot={x} pc={pc} /></div>
            ))}
        </div>
    );
    /** 위 · 좌우 · 아래 여백 */
    const pad = lake
        ? [[pc ? 92 : 56, pc ? 48 : 18, 0], [pc ? 100 : 64, pc ? 48 : 18, 0]][k]
        : [[pc ? 96 : 60, pc ? 48 : 18, pc ? 96 : 60], [pc ? 56 : 64, pc ? 48 : 18, pc ? 64 : 40]][k];
    return (
        <section style={{ background: '#fff', position: 'relative', padding: pad.map(u).join(' ') }}>
            <div data-m="up">
                <div style={{ fontSize: u(pc ? 17 : 14), lineHeight: 1.4, fontWeight: 700, color: SUB }}>{block.eyebrow}</div>
                <h2 style={{ margin: `${u(pc ? 14 : 8)} 0 0`, fontSize: u(pc ? 46 : 28), lineHeight: pc ? 1.32 : 1.4, fontWeight: 800 }}>{lines(block.title)}</h2>
                <div style={{ marginTop: u(pc ? 20 : 12), fontSize: u(pc ? 19 : 15), lineHeight: 1.6, fontWeight: 600, color: SUB }}>{lines(block.text)}</div>
            </div>
            <div style={{ marginTop: u(pc ? 48 : 28), display: 'flex', gap: u(pc ? 14 : 8), alignItems: 'flex-start' }}>
                {col(block.cols[0], block.wideFirst)}
                {col(block.cols[1], !block.wideFirst)}
            </div>
            {end}
        </section>
    );
}

/* ───────── 맨 아래 안내 글 ───────── */

export interface ThemeArticle { path: string; title: string }

/** 시안에는 없는 구역 — 카테고리 페이지에 있던 안내 글과 가이드 글 링크를 작게 잇는다(강토, 2026-12-22) */
function Guide({ t, pc, articles }: Part & { articles: ThemeArticle[] }) {
    const go = useGo();
    const g = t.guide;
    if (!g) return null;
    const h2: CSSProperties = { margin: 0, fontSize: u(pc ? 22 : 18), lineHeight: 1.45, fontWeight: 800 };
    const text: CSSProperties = { margin: 0, fontSize: u(pc ? 15 : 13.5), lineHeight: 1.75, fontWeight: 500, color: SUB };
    return (
        <section style={{ background: PALE, padding: (pc ? [56, 48, 64] : [40, 18, 48]).map(u).join(' ') }}>
            <h2 style={h2}>{g.heading}</h2>
            <p style={{ ...text, marginTop: u(pc ? 12 : 8) }}>{g.lead}</p>
            <div style={{ marginTop: u(pc ? 28 : 22), display: 'grid', gridTemplateColumns: pc ? 'repeat(3, 1fr)' : '1fr', gap: u(pc ? 28 : 18) }}>
                {g.points.map((p) => (
                    <div key={p.h}>
                        <h3 style={{ margin: 0, fontSize: u(pc ? 16 : 14.5), lineHeight: 1.5, fontWeight: 800 }}>{p.h}</h3>
                        <p style={{ ...text, marginTop: u(6), fontSize: u(pc ? 14 : 13) }}>{p.t}</p>
                    </div>
                ))}
            </div>
            {articles.length > 0 && (
                <>
                    <h2 style={{ ...h2, marginTop: u(pc ? 44 : 34), fontSize: u(pc ? 18 : 16) }}>{g.articlesHeading}</h2>
                    <ul style={{ listStyle: 'none', margin: `${u(pc ? 12 : 8)} 0 0`, padding: 0 }}>
                        {articles.map((a) => (
                            <li key={a.path} style={{ borderTop: `1px solid ${HOLD}` }}>
                                <a {...linkTo(go, a.path)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: u(12), padding: `${u(pc ? 15 : 13)} 0`, fontSize: u(pc ? 15 : 13.5), lineHeight: 1.5, fontWeight: 600, color: INK, textDecoration: 'none' }}>
                                    {a.title}<Stroke d={RIGHT} size={pc ? 18 : 16} color={SUB} />
                                </a>
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </section>
    );
}

/* ───────── 전체 ───────── */

export function ThemeWhite({ t, art, pc, tours, articles }: { t: WhiteTheme; art: ThemeArt; pc: boolean; tours: HomeProduct[]; articles: ThemeArticle[] }) {
    const root = useRef<HTMLDivElement>(null);
    useReveal(root);
    const part: Part = { t, art, pc, lake: t.dir === 'khuvsgul' };
    const pill: CSSProperties = { ...center, display: 'inline-flex', gap: u(8), boxSizing: 'border-box', height: u(pc ? 56 : 50), borderRadius: 999, fontSize: u(pc ? 17 : 15), fontWeight: 800, color: INK, ...(pc ? { flex: '1 1 0' } : {}) };
    const row: CSSProperties = { display: 'flex', flexDirection: pc ? undefined : 'column', gap: u(pc ? 14 : 12) };
    const end = (
        <>
            <a href={`#${t.anchor}`} onClick={(e) => { e.preventDefault(); document.getElementById(t.anchor)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }} style={{ ...pill, border: `2px solid ${INK}` }}>
                {t.end.tours}<Stroke d="M12 19V5M6 11l6-6 6 6" size={18} width={2.8} />
            </a>
            <a href={LINE_URL} target="_blank" rel="noopener noreferrer" style={{ ...pill, background: MINT }}>{t.end.line}</a>
        </>
    );
    return (
        <div ref={root} className={pc ? 'twp' : 'twp twp-m'} style={{ fontFamily: SEED.font }}>
            <style>{WHITE_CSS}</style>
            <Hero {...part} />
            <Points {...part} />
            {pc ? <SpotsPc {...part} /> : <SpotsM {...part} />}
            <Plays {...part} />
            <Tours {...part} tours={tours} />
            <Gallery {...part} k={0} />
            <Gallery {...part} k={1} end={part.lake ? undefined : <div style={{ ...row, marginTop: u(pc ? 56 : 36) }}>{end}</div>} />
            {part.lake && <section aria-label="ご相談とモデルコース" style={{ ...row, padding: (pc ? [56, 48, 64] : [36, 18, 44]).map(u).join(' '), background: '#fff', justifyContent: 'center' }}>{end}</section>}
            <Guide {...part} articles={articles} />
        </div>
    );
}

export default ThemeWhite;
