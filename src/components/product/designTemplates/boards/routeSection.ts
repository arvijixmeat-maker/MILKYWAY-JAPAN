import type { DesignTemplateField } from '../types';
import { MAP_DESTINATIONS, type MapDestination } from '../mapDestinations';
import { getScene, type SceneDay } from '../scenes';
import { productImageUrl } from '../../../../utils/productImage';

/**
 * 장면 시안의 루트 섹션 — 승마 트레킹 템플릿 「07 루트/지도」와 같은 모양(인트로 · 와이드 사진 ·
 * 旅行ルート情報 지도 · ツアーで訪れる観光スポット 카드)을 Seed 에 맞춰 그린다.
 * 지도 지점과 카드는 일정 탭의 일차(장면)에서 자동으로 만든다:
 *   일차 제목이 지도에 등록된 여행지(일본어 이름)면 그곳, 아니면 그 일차 장면의 place.
 *   바로 앞 일차와 같은 곳은 한 번만. 공항 · 자유행동처럼 지도에 없는 일차는 넣지 않는다.
 * 지도는 public/designs/mongolia-map.html(경로 · 거리 km · 지점 수를 그 안에서 계산).
 */

export interface RouteOptions {
    /** 루트 디자인으로 바꿔 그릴 섹션(보드 section / covers[0]) */
    section: string;
    /** 와이드 사진 입력칸(시안의 루트 사진) */
    photoKey: string;
}

/** 루트 섹션 입력칸 — 시안 입력칸 뒤에 붙인다 */
export function routeFields(section: string): DesignTemplateField[] {
    return [
        { key: 'rt_intro_title', label: '루트 인트로 제목', type: 'text', section, default: 'それでは、ツアーで訪れる場所を詳しく見ていきましょう。' },
        { key: 'rt_intro_p1', label: '루트 인트로 문단 1', type: 'textarea', section, default: '新しくリニューアルしたツアー日程です。' },
        { key: 'rt_intro_p2', label: '루트 인트로 문단 2', type: 'textarea', section, default: 'モンゴルを代表する絶景を、一度に満喫できる旅です。' },
        { key: 'rt_card_title', label: '지도 카드 제목', type: 'text', section, default: '旅行ルート情報', help: '지도 지점 · 관광 스팟 카드는 일정 탭의 일차(장면)에서 자동으로 만들어집니다.' },
        { key: 'rt_spots_label', label: '관광 스팟 라벨', type: 'text', section, default: 'ツアーで訪れる観光スポット' },
        { key: 'rt_spots_hint', label: '스와이프 안내', type: 'text', section, default: '横にスワイプしてご覧ください →' },
    ];
}

const byJa = new Map(MAP_DESTINATIONS.map((d) => [d.ja, d]));
const byKo = new Map(MAP_DESTINATIONS.map((d) => [d.ko, d]));

export interface RouteStop { dest: MapDestination; img: string }

/** 일차들 → 지도 지점(순서대로, 바로 앞과 같은 곳은 건너뜀) */
export function routeStops(days: SceneDay[]): RouteStop[] {
    const out: RouteStop[] = [];
    for (const d of days) {
        const scene = getScene(d.sceneId);
        const title = (d.values.title ?? '').trim();
        const fromTitle = byJa.get(title);
        const fromScene = scene?.place ? byKo.get(scene.place) : undefined;
        const dest = fromTitle ?? fromScene;
        if (!dest) continue;
        // 장면 사진은 그 장면의 곳일 때만(제목으로 다른 곳을 적었으면 사진 없이)
        const img = scene?.thumb && (!fromTitle || fromTitle.ko === fromScene?.ko) ? scene.thumb : '';
        const last = out[out.length - 1];
        if (last?.dest.ko === dest.ko) { if (!last.img) last.img = img; continue; }
        out.push({ dest, img });
    }
    // 같은 곳이 다시 나오면 사진 있는 쪽 사진을 함께 쓴다
    for (const x of out) if (!x.img) x.img = out.find((y) => y.dest.ko === x.dest.ko && y.img)?.img ?? '';
    return out;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const C = {
    primary: 'var(--seed-semantic-color-primary)',
    mint50: 'var(--seed-scale-color-carrot-50)',
    mint100: 'var(--seed-scale-color-carrot-100)',
    mint700: 'var(--seed-scale-color-carrot-700)',
    gray: (n: number) => `var(--seed-scale-color-gray-${n})`,
    white: 'var(--seed-static-color-static-white)',
};

/** 루트 섹션 HTML — {{t:…}} · data-wimg 표시는 보드와 같은 fill() 이 채운다 */
export function routeHtml(variant: 'pc' | 'mobile', days: SceneDay[], photoKey: string): string {
    const pc = variant === 'pc';
    const s = pc
        ? { w: 860, introPad: '110px 70px 60px', star: 30, h2: 50, p: 24, pGap: 40, wide: 420, cardM: '-60px 40px 0', cardPad: '70px 56px 76px', h3: 56, mapM: '56px 0 64px', mapMax: 760, label: 26, hint: 15, cardW: 340, cardH: 420, cardOff: 34, cardGap: 22, cardName: 20, nameInset: 24, end: 90 }
        : { w: 430, introPad: '55px 35px 30px', star: 18, h2: 28, p: 14, pGap: 20, wide: 210, cardM: '-30px 20px 0', cardPad: '35px 24px 38px', h3: 30, mapM: '28px 0 32px', mapMax: 380, label: 15, hint: 12, cardW: 170, cardH: 210, cardOff: 17, cardGap: 11, cardName: 13, nameInset: 12, end: 45 };
    const stops = routeStops(days);
    const mapStops = stops.map((x) => [x.dest.ko, x.dest.ja, x.img ? productImageUrl(x.img, 320) : ''].join('|')).join(';');
    const seen = new Set<string>();
    const cards = stops.filter((x) => (seen.has(x.dest.ko) ? false : (seen.add(x.dest.ko), true)));
    const pad = pc ? 56 : 24;
    const star = `<svg width="${s.star}" height="${s.star}" viewBox="0 0 24 24" aria-hidden="true" style="display:block;margin:0 auto"><path fill="${C.primary}" d="M12 1.5c.5 5.6 4.9 10 10.5 10.5-5.6.5-10 4.9-10.5 10.5C11.5 16.9 7.1 12.5 1.5 12 7.1 11.5 11.5 7.1 12 1.5z"/></svg>`;
    const cardHtml = cards.map((c, i) => `<div style="flex:0 0 ${s.cardW}px;margin-top:${i % 2 ? s.cardOff : 0}px;scroll-snap-align:start;position:relative;height:${s.cardH}px;border-radius:8px;overflow:hidden;background:${C.gray(900)}">${c.img
        ? `<img src="${esc(productImageUrl(c.img, pc ? 720 : 480))}" alt="${esc(c.dest.ja)}" loading="lazy" decoding="async" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">`
        : ''}<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0.3) 0%,rgba(0,0,0,0.05) 40%,rgba(0,0,0,0.72) 100%)"></div><div style="position:absolute;left:${s.nameInset}px;right:${s.nameInset}px;bottom:${s.nameInset + 2}px;font-size:${s.cardName}px;line-height:1.35;font-weight:700;letter-spacing:-0.04em;color:${C.white}">${esc(c.dest.ja)}</div></div>`).join('');

    return `<div class="wtb wt-route" style="width:${s.w}px;margin:0 auto;background:${C.mint50};padding-bottom:${s.end}px;overflow:hidden;word-break:auto-phrase;line-break:strict">
<div style="padding:${s.introPad};text-align:center">
${star}
<h2 style="margin:${pc ? 18 : 9}px 0 0;font-size:${s.h2}px;line-height:1.32;font-weight:700;letter-spacing:-0.04em;color:${C.gray(900)}"><span data-df="rt_intro_title">{{t:rt_intro_title}}</span></h2>
<div data-wif="rt_intro_p1" style="margin-top:${s.pGap}px;font-size:${s.p}px;line-height:1.75;color:${C.gray(700)}"><span data-df="rt_intro_p1">{{t:rt_intro_p1}}</span></div>
<div data-wif="rt_intro_p2" style="margin-top:${s.pGap}px;font-size:${s.p}px;line-height:1.75;color:${C.gray(700)}"><span data-df="rt_intro_p2">{{t:rt_intro_p2}}</span></div>
</div>
<div data-wbox="${photoKey}" style="position:relative;height:${s.wide}px;overflow:hidden;background:${C.mint100}"><img data-wimg="${photoKey}" alt="ツアーの風景" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"></div>
<div style="margin:${s.cardM};position:relative;background:${C.white};border-radius:8px;border:1px solid ${C.gray(200)};padding:${s.cardPad}">
<h3 style="margin:0;text-align:center;font-size:${s.h3}px;line-height:1.4;font-weight:700;letter-spacing:-0.035em;color:${C.gray(900)}"><span data-df="rt_card_title">{{t:rt_card_title}}</span></h3>
${stops.length ? `<div style="margin:${s.mapM};display:flex;justify-content:center"><iframe src="/designs/mongolia-map.html?stops=${esc(encodeURIComponent(mapStops))}" title="モンゴル地図上の旅程ルート" scrolling="no" loading="lazy" style="width:100%;max-width:${s.mapMax}px;aspect-ratio:760/990;border:0;display:block"></iframe></div>` : `<div style="height:${pc ? 40 : 20}px"></div>`}
${cards.length ? `<div style="display:flex;align-items:baseline;justify-content:space-between;gap:${pc ? 20 : 10}px;flex-wrap:wrap">
<div style="font-size:${s.label}px;font-weight:700;letter-spacing:-0.035em;color:${C.gray(900)}"><span data-df="rt_spots_label">{{t:rt_spots_label}}</span></div>
<div style="font-size:${s.hint}px;font-weight:700;color:${C.mint700};letter-spacing:-0.02em"><span data-df="rt_spots_hint">{{t:rt_spots_hint}}</span></div>
</div>
<div style="margin:${pc ? 20 : 10}px -${pad}px 0 0;display:flex;align-items:flex-start;gap:${s.cardGap}px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;padding:2px ${pad}px ${pc ? 16 : 8}px 0">${cardHtml}</div>` : ''}
</div>
</div>`;
}
