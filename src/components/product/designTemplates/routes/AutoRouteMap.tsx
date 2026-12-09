import type { CSSProperties } from 'react';
import type { AutoMapPoint } from './autoRoute';

/**
 * 일정 탭의 일차로 그리는 루트 지도 — 시안 지도(은하수 3박4일 · 고비 공통 「03 루트」)와 같은 바탕(경위선 · 몽골 윤곽 · 같은 좌표계 760×450),
 * 같은 모양의 지점(흰 동그라미 + 번호 + 지명) · 경로(옅은 굵은 선 + 점선). 지점이 모인 곳만 보이게 확대한다(고비 시안처럼 —
 * 확대하면 동그라미 · 글자 · 선도 같은 비율로 작게 그려 화면에서는 같은 크기). 휴대폰은 시안 휴대폰 지도와 같은 class(m-…)라
 * 화면에 들어오면 윤곽 · 경로 · 지점이 차례로 나타난다(routeAssets.json 의 CSS).
 */
type Variant = 'pc' | 'mobile';

/** 시안 지도의 크기(760 폭 기준) — PC k03 · 휴대폰 km3 */
const SIZE = {
    pc: { dot: 14, dotW: 3, num: 13, label: 16, labelW: 5, ring: 36, ringW: 2, off: 24, glow: 6, dash: 3.5, traveler: 0, travelerW: 0 },
    mobile: { dot: 19, dotW: 4, num: 20, label: 28, labelW: 7, ring: 36, ringW: 3, off: 30, glow: 6, dash: 3.5, traveler: 9, travelerW: 4 },
} as const;
const FULL = { w: 760, h: 450 };
/** 가장 크게 확대했을 때의 폭(고비 시안 지도와 같음) */
const MIN_W = 338;

const C = {
    primary: 'var(--seed-semantic-color-primary)',
    m700: 'var(--seed-scale-color-carrot-700)',
    m800: 'var(--seed-scale-color-carrot-800)',
    white: 'var(--seed-static-color-static-white)',
    g100: 'var(--seed-scale-color-gray-100)',
    g500: 'var(--seed-scale-color-gray-500)',
    g600: 'var(--seed-scale-color-gray-600)',
};

interface Box { x: number; y: number; w: number; h: number }
const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
/** 글자 폭 어림 — 일본어는 한 글자 1em, 영숫자는 0.6em */
const textW = (s: string, f: number) => [...s].reduce((w, ch) => w + (ch.charCodeAt(0) < 0x100 ? 0.6 : 1) * f, 0);

type Side = 'right' | 'left' | 'top' | 'bottom';
interface Placed { x: number; y: number; side: Side }

/** 지점 배치: 확대 범위(viewBox) · 너무 가까운 지점 벌리기 · 지명 위치(겹치지 않고 지도 안에) */
function layout(points: AutoMapPoint[], variant: Variant) {
    const z = SIZE[variant];
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const bx = Math.min(...xs), by = Math.min(...ys);
    const bw = Math.max(...xs) - bx, bh = Math.max(...ys) - by;
    // 지점 범위의 1.6배(지명 자리), 최소 MIN_W, 최대 지도 전체
    const w = Math.min(FULL.w, Math.max(MIN_W, Math.max(bw, bh * FULL.w / FULL.h) * 1.6));
    const k = w / FULL.w;
    const h = FULL.h * k;

    // 너무 가까운 지점(울란바토르 · 공항 · 테를지)을 동그라미가 겹치지 않을 만큼 벌린다 — 화면에 보이는 자리만
    const pos = points.map((p) => ({ x: p.x, y: p.y }));
    const min = (z.dot * 2 + 8) * k;
    for (let it = 0; it < 80; it++) {
        let moved = false;
        for (let i = 0; i < pos.length; i++) {
            for (let j = i + 1; j < pos.length; j++) {
                let dx = pos[j].x - pos[i].x, dy = pos[j].y - pos[i].y;
                let d = Math.hypot(dx, dy);
                if (d >= min) continue;
                if (d < 0.01) { dx = Math.cos(j * 2.4); dy = Math.sin(j * 2.4); d = 1; }
                const push = (min - d) / 2 + 0.01;
                pos[i].x -= (dx / d) * push; pos[i].y -= (dy / d) * push;
                pos[j].x += (dx / d) * push; pos[j].y += (dy / d) * push;
                moved = true;
            }
        }
        if (!moved) break;
    }
    // 확대 범위: 지점 가운데로, 지도 밖으로 나가지 않게
    const cx = (Math.min(...pos.map((p) => p.x)) + Math.max(...pos.map((p) => p.x))) / 2;
    const cy = (Math.min(...pos.map((p) => p.y)) + Math.max(...pos.map((p) => p.y))) / 2;
    const vx = Math.min(Math.max(cx - w / 2, 0), FULL.w - w);
    const vy = Math.min(Math.max(cy - h / 2, 0), FULL.h - h);
    const view: Box = { x: vx, y: vy, w, h };

    // 지명: 오른쪽 · 왼쪽 · 위 · 아래 중 동그라미 · 다른 지명과 겹치지 않고 지도 안에 드는 곳(지점이 모인 쪽의 반대편 먼저)
    const r = (z.dot + 2) * k;
    const dots: Box[] = pos.map((p) => ({ x: p.x - r, y: p.y - r, w: r * 2, h: r * 2 }));
    /** 글자 크기 배율 s 로 지명을 놓아 본다 — 겹침 · 지도 밖 넓이의 합(cost)이 0 이면 다 들어간 것 */
    const place = (s: number) => {
        const f = z.label * k * s, off = z.off * k * Math.max(s, 0.8);
        const taken: Box[] = [];
        let total = 0;
        const placed: Placed[] = pos.map((p, i) => {
            const tw = textW(points[i].label, f);
            const h = f * 1.2;
            const boxOf = (side: Side): Box => {
                switch (side) {
                    case 'right': return { x: p.x + off, y: p.y - h / 2, w: tw, h };
                    case 'left': return { x: p.x - off - tw, y: p.y - h / 2, w: tw, h };
                    case 'top': return { x: p.x - tw / 2, y: p.y - off - h / 2, w: tw, h };
                    default: return { x: p.x - tw / 2, y: p.y + off - h / 2, w: tw, h };
                }
            };
            const sides: Side[] = p.x < cx ? ['left', 'right', 'top', 'bottom'] : ['right', 'left', 'top', 'bottom'];
            let best: { side: Side; cost: number; box: Box } | null = null;
            for (const side of sides) {
                const b = boxOf(side);
                const outside = Math.max(0, view.x - b.x) + Math.max(0, b.x + b.w - (view.x + view.w)) + Math.max(0, view.y - b.y) + Math.max(0, b.y + b.h - (view.y + view.h));
                const hit = [...taken, ...dots.filter((_, j) => j !== i)].reduce((sum, o) => sum + overlap(b, o), 0);
                const cost = hit + outside * h;
                if (!best || cost < best.cost) best = { side, cost, box: b };
                if (cost === 0) break;
            }
            taken.push(best!.box);
            total += best!.cost;
            return { x: p.x, y: p.y, side: best!.side };
        });
        return { placed, total, scale: s, off };
    };
    // 시안 크기부터 — 지명이 길거나 지점이 모여 겹치면 글자를 조금씩 줄인다(휴대폰은 시안 글자가 커서 자주 줄어듦)
    let pick = place(1);
    for (const s of [0.86, 0.74, 0.64, 0.56]) {
        if (pick.total <= 0) break;
        const next = place(s);
        if (next.total < pick.total) pick = next;
    }
    return { view, k, placed: pick.placed, labelScale: pick.scale, labelOff: pick.off };
}

const LABEL_ATTR: Record<Side, { x: (o: number) => number; y: (o: number) => number; anchor: 'start' | 'end' | 'middle' }> = {
    right: { x: (o) => o, y: () => 0, anchor: 'start' },
    left: { x: (o) => -o, y: () => 0, anchor: 'end' },
    top: { x: () => 0, y: (o) => -o, anchor: 'middle' },
    bottom: { x: () => 0, y: (o) => o, anchor: 'middle' },
};

export function AutoRouteMap({ points, order, base, variant, title }: {
    points: AutoMapPoint[];
    order: number[];
    base: { grid: string; country: string };
    variant: Variant;
    title: string;
}) {
    const z = SIZE[variant];
    const mobile = variant === 'mobile';
    const { view, k, placed, labelScale, labelOff } = layout(points, variant);
    const zoomed = k < 1;
    const d = order.map((i, n) => `${n ? 'L' : 'M'}${placed[i].x.toFixed(1)},${placed[i].y.toFixed(1)}`).join(' ');
    const n = placed.length;
    // 휴대폰 지점이 차례로 나타나는 시간(시안 CSS 는 6곳까지 — 그보다 많으면 간격을 줄여 같은 시간 안에)
    const step = n > 1 ? Math.min(0.6, 3.6 / (n - 1)) : 0;
    const ns = zoomed ? { vectorEffect: 'non-scaling-stroke' as const } : {};
    return (
        <svg
            id="route-map"
            viewBox={`${view.x.toFixed(1)} ${view.y.toFixed(1)} ${view.w.toFixed(1)} ${view.h.toFixed(1)}`}
            role="img"
            aria-label={`${title} ルートマップ`}
            style={{ display: 'block', width: '100%', height: 'auto' }}
        >
            <path {...ns} fill="none" strokeOpacity=".12" strokeWidth="1" d={base.grid} style={{ stroke: C.g600 }} />
            <path
                {...ns}
                className={mobile ? 'm-country' : undefined}
                pathLength={mobile ? 1 : undefined}
                strokeDasharray={mobile ? '1' : undefined}
                strokeWidth="2.2"
                strokeLinejoin="round"
                d={base.country}
                style={{ fill: C.g100, stroke: C.g500 }}
            />
            <g>
                <path
                    className={mobile ? 'm-route' : undefined}
                    pathLength={mobile ? 1 : undefined}
                    strokeDasharray={mobile ? '1' : undefined}
                    fill="none"
                    strokeOpacity=".18"
                    strokeWidth={(z.glow * k).toFixed(2)}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d={d}
                    style={{ stroke: C.primary }}
                />
                <path
                    className={mobile ? 'm-dots' : undefined}
                    fill="none"
                    strokeWidth={(z.dash * k).toFixed(2)}
                    strokeLinecap="round"
                    strokeDasharray={`${(2 * k).toFixed(2)} ${(10 * k).toFixed(2)}`}
                    d={d}
                    style={{ stroke: C.m700 }}
                />
            </g>
            {placed.map((p, i) => {
                const a = LABEL_ATTR[p.side];
                const num = points[i].num;
                const numF = z.num * k * (num.length <= 2 ? 1 : 2.4 / num.length);
                const delay: CSSProperties | undefined = mobile ? { animationDelay: `${(1.9 + step * i).toFixed(2)}s` } : undefined;
                return (
                    <g key={i} className={mobile ? `m-stop s${i + 1}` : undefined} transform={`translate(${p.x.toFixed(2)},${p.y.toFixed(2)})`} style={delay}>
                        <text
                            fontSize={(z.label * k * labelScale).toFixed(2)}
                            fontWeight="700"
                            paintOrder="stroke"
                            strokeWidth={(z.labelW * k * labelScale).toFixed(2)}
                            strokeLinejoin="round"
                            x={a.x(labelOff).toFixed(2)}
                            y={a.y(labelOff).toFixed(2)}
                            dominantBaseline="central"
                            textAnchor={a.anchor}
                            style={{ fill: C.m800, stroke: C.white }}
                        >{points[i].label}</text>
                        <circle className={mobile ? 'm-ring' : undefined} fill="none" strokeWidth={(z.ringW * k).toFixed(2)} opacity="0" r={(z.ring * k).toFixed(2)} style={{ stroke: C.primary, ...(mobile ? { animationDelay: `${(5 + 0.5 * i).toFixed(2)}s` } : {}) }} />
                        <circle className={mobile ? 'm-dot' : undefined} strokeWidth={(z.dotW * k).toFixed(2)} r={(z.dot * k).toFixed(2)} style={{ fill: C.white, stroke: C.m700, ...delay }} />
                        <text fontSize={numF.toFixed(2)} fontWeight="700" textAnchor="middle" dominantBaseline="central" style={{ fill: C.m700 }}>{num}</text>
                    </g>
                );
            })}
            {mobile && z.traveler > 0 && (
                <circle className="m-traveler" r={(z.traveler * k).toFixed(2)} strokeWidth={(z.travelerW * k).toFixed(2)} style={{ offsetPath: `path('${d}')`, fill: C.primary, stroke: C.white } as CSSProperties} />
            )}
        </svg>
    );
}
