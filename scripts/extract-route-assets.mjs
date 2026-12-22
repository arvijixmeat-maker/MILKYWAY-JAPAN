// 시안의 「03 루트」 보드에서 지역 루트 블록이 쓰는 것을 떼어 낸다 — 은하수 3박4일(milky3 k03 · km3) · 고비 공통(gobi g03 · gm3).
//   - PC · 휴대폰 보드 CSS(루트 목록 · 지도 움직임 — .wtb-k03 / .wtb-km3 범위). 모든 루트가 은하수 시안의 CSS 하나를 같이 쓴다
//     (두 시안의 CSS 는 접두사만 다르고 같음). 경유지 12곳까지 차례로 나오게 등장 지연을 덧붙임
//   - 지도 SVG(시안이 그린 몽골 지도 + 경로 + 지점) — 시안마다 하나(내장 블록 · 그것을 복제한 블록의 mapSvg)
//   - 내장 블록의 글(제목 · 소개 · 경유지) — 손으로 옮겨 적지 않게
// 시안을 다시 가져온 뒤(import-design.mjs milky3 · gobi) 이 스크립트도 다시 돌릴 것:
//   node scripts/extract-route-assets.mjs
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tpl = join(root, 'src/components/product/designTemplates');
/** 지도 키 → 시안 폴더 · 루트 보드 id */
const SOURCES = [
    { key: 'milky3', dir: 'milky3', pc: 'k03', mobile: 'km3' },
    { key: 'gobi', dir: 'gobi', pc: 'g03', mobile: 'gm3' },
    // 중앙몽골 공통 — 글만(일정 탭으로 만드는 자동 루트의 장면별 기본 설명 · 머리 글). 지도는 쓰지 않음
    { key: 'centralcommon', dir: 'centralcommon', pc: 'c03', mobile: 'cm3', textOnly: true },
    // 홉스굴 공통(derive-khuvsgul.mjs 로 만든 보드) — 머리 글만
    { key: 'khuvsgul', dir: 'khuvsgul', pc: 'c03', mobile: 'cm3', textOnly: true },
];
const MAX_STOPS = 12;

const board = (dir, v, id) => {
    const b = JSON.parse(readFileSync(join(tpl, `boards/${dir}/${v}.json`), 'utf8')).find((x) => x.id === id);
    if (!b) throw new Error(`${dir} 루트 보드(${id})를 찾지 못했습니다`);
    return b;
};
const svgOf = (html) => {
    const s = html.indexOf('<svg');
    const e = html.indexOf('</svg>');
    if (s < 0 || e < 0) throw new Error('지도 SVG 없음');
    return html.slice(s, e + 6);
};
const unhtml = (s) => s.replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/[ \t]+\n/g, '\n').trim();
const pickOpt = (html, re) => { const m = html.match(re); return m ? unhtml(m[1]) : ''; };
const pick = (html, re) => { const m = html.match(re); if (!m) throw new Error(`찾지 못함: ${re}`); return unhtml(m[1]); };

function textOf(pc, mobile) {
    const h = pc.html;
    const stops = [...h.matchAll(/class="stop-num"[^>]*>([^<]*)<\/div>\s*<div[^>]*><div[^>]*>([^<]*)<\/div><div[^>]*>([\s\S]*?)<\/div><\/div><\/div>/g)]
        .map((m) => ({ day: unhtml(m[1]), name: unhtml(m[2]), desc: unhtml(m[3]), move: '' }));
    if (stops.length < 2) throw new Error('경유지를 찾지 못했습니다');
    return {
        label: pick(h, /letter-spacing:0\.06em;color:rgba\(255,255,255,0\.6\)">([^<]*)</),
        title: pick(h, /<h2[^>]*>([\s\S]*?)<\/h2>/),
        intro: pick(h, /<\/h2>\s*<div[^>]*>([\s\S]*?)<\/div><\/div>/),
        // 휴대폰 시안은 소개 글의 줄바꿈 · 문구가 조금 다름
        introMobile: pick(mobile.html, /<\/h2>\s*<div[^>]*>([\s\S]*?)<\/div><\/div>/),
        cardTitle: pick(h, /border-radius:8px;background:var\(--seed-static-color-static-white\)">\s*<div[^>]*>([\s\S]*?)<\/div>/),
        photoAlt: pick(h, /<img data-wimg="[^"]+" alt="([^"]*)"/),
        photoKey: (h.match(/<img data-wimg="([^"]+)"/) ?? [])[1],
        // 카드 맨 아래 「※ …」 메모(고비 시안만)
        note: pickOpt(h, /<div style="margin-top:\d+px;text-align:center;font-size:\d+px;line-height:1\.6;color:var\(--seed-scale-color-gray-600\)">(※[\s\S]*?)<\/div>/),
        stops,
    };
}

/** 경유지 등장 지연(시안 보드는 그 시안의 경유지 수까지만 있음) — 행 i(trail 다음이라 nth-child(i+1)) */
const delays = (cls) => Array.from({ length: MAX_STOPS - 1 }, (_, i) => i + 3)
    .map((n) => `.${cls} #route-list.play .stop-row:nth-child(${n}){animation-delay:${((n - 2) * 0.25).toFixed(2)}s}`).join('\n');

const base = SOURCES[0];
const css = {
    pc: `${board(base.dir, 'pc', base.pc).css}\n${delays(`wtb-${base.pc}`)}`,
    mobile: `${board(base.dir, 'mobile', base.mobile).css}\n${delays(`wtb-${base.mobile}`)}`,
};
const svg = {};
const text = {};
for (const s of SOURCES) {
    const pc = board(s.dir, 'pc', s.pc);
    const mobile = board(s.dir, 'mobile', s.mobile);
    if (!s.textOnly) svg[s.key] = { pc: svgOf(pc.html), mobile: svgOf(mobile.html) };
    text[s.key] = textOf(pc, mobile);
}

/*
 * 자동 루트 지도(routes/AutoRouteMap.tsx)의 바탕 — 은하수 시안 지도의 경위선 · 몽골 윤곽(고비 시안과 같은 좌표계 760×450).
 * 지점 좌표는 public/designs/mongolia-map.html 의 GAZETTEER(경도 · 위도) → routes/mapPlaces.json
 */
const baseSvg = svg.milky3.pc;
const longPaths = [...baseSvg.matchAll(/ d="([^"]{900,})"/g)].map((m) => m[1]);
const grid = longPaths.find((d) => d.startsWith('M-'));
const country = longPaths.find((d) => d.length > 5000);
if (!grid || !country) throw new Error('지도 바탕(경위선 · 윤곽)을 찾지 못했습니다');
const mapHtml = readFileSync(join(root, 'public/designs/mongolia-map.html'), 'utf8');
const gaz = mapHtml.match(/const GAZETTEER = (\{[\s\S]*?\n\});/);
if (!gaz) throw new Error('mongolia-map.html 의 GAZETTEER 를 찾지 못했습니다');
const places = Function(`return (${gaz[1]})`)();
writeFileSync(join(tpl, 'routes/mapPlaces.json'), JSON.stringify(places) + '\n');

// 화면이 루트를 그릴 때만 받는 CSS · 지도와, 첫 HTML(functions)도 읽는 글(작음)을 나눈다
const assets = { css, svg, base: { grid, country } };
writeFileSync(join(tpl, 'routes/routeAssets.json'), JSON.stringify(assets));
writeFileSync(join(tpl, 'routes/routeText.json'), JSON.stringify(text, null, 1) + '\n');
// 예전 이름(은하수 하나만 있던 때)
rmSync(join(tpl, 'routes/milky3Route.json'), { force: true });
rmSync(join(tpl, 'routes/milky3RouteText.json'), { force: true });
console.log(`썼습니다: routes/routeAssets.json (${Math.round(JSON.stringify(assets).length / 1024)}KB) · routes/routeText.json — ${SOURCES.map((s) => `${s.key} 경유지 ${text[s.key].stops.length}`).join(' · ')}`);
