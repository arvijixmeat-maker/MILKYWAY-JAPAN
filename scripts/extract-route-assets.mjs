// 은하수 3박4일 시안(milky3)의 「03 루트」 보드에서 지역 루트 블록이 쓰는 것을 떼어 낸다.
//   - PC · 휴대폰 보드 CSS(루트 목록 · 지도 움직임 — .wtb-k03 / .wtb-km3 범위)
//   - 지도 SVG(시안이 그린 몽골 지도 + 경로 + 지점) — 내장 블록 「중앙몽골 · 은하수 3박4일」만 씀
//   - 내장 블록의 글(제목 · 소개 · 경유지) — 손으로 옮겨 적지 않게
// 시안을 다시 가져온 뒤(import-design.mjs milky3) 이 스크립트도 다시 돌릴 것:
//   node scripts/extract-route-assets.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tpl = join(root, 'src/components/product/designTemplates');
const board = (v, id) => JSON.parse(readFileSync(join(tpl, `boards/milky3/${v}.json`), 'utf8')).find((b) => b.id === id);
const pc = board('pc', 'k03');
const mobile = board('mobile', 'km3');
if (!pc || !mobile) throw new Error('milky3 루트 보드(k03 / km3)를 찾지 못했습니다');

const svgOf = (html) => {
    const s = html.indexOf('<svg');
    const e = html.indexOf('</svg>');
    if (s < 0 || e < 0) throw new Error('지도 SVG 없음');
    return html.slice(s, e + 6);
};
const unhtml = (s) => s.replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/[ \t]+\n/g, '\n').trim();
const pick = (html, re) => { const m = html.match(re); if (!m) throw new Error(`찾지 못함: ${re}`); return unhtml(m[1]); };

const h = pc.html;
const stops = [...h.matchAll(/class="stop-num"[^>]*>([^<]*)<\/div>\s*<div[^>]*><div[^>]*>([^<]*)<\/div><div[^>]*>([\s\S]*?)<\/div><\/div><\/div>/g)]
    .map((m) => ({ day: unhtml(m[1]), name: unhtml(m[2]), desc: unhtml(m[3]), move: '' }));
if (stops.length < 2) throw new Error('경유지를 찾지 못했습니다');

const assets = {
    pc: { css: pc.css, svg: svgOf(pc.html) },
    mobile: { css: mobile.css, svg: svgOf(mobile.html) },
};
const text = {
    label: pick(h, /letter-spacing:0\.06em;color:rgba\(255,255,255,0\.6\)">([^<]*)</),
    title: pick(h, /<h2[^>]*>([\s\S]*?)<\/h2>/),
    intro: pick(h, /<\/h2>\s*<div[^>]*>([\s\S]*?)<\/div><\/div>/),
    // 휴대폰 시안은 소개 글의 줄바꿈 · 문구가 조금 다름
    introMobile: pick(mobile.html, /<\/h2>\s*<div[^>]*>([\s\S]*?)<\/div><\/div>/),
    cardTitle: pick(h, /border-radius:8px;background:var\(--seed-static-color-static-white\)">\s*<div[^>]*>([\s\S]*?)<\/div>/),
    photoAlt: pick(h, /<img data-wimg="[^"]+" alt="([^"]*)"/),
    photoKey: (h.match(/<img data-wimg="([^"]+)"/) ?? [])[1],
    stops,
};
// 화면이 루트를 그릴 때만 받는 CSS · 지도(약 40KB)와, 첫 HTML(functions)도 읽는 글(작음)을 나눈다
writeFileSync(join(tpl, 'routes/milky3Route.json'), JSON.stringify(assets));
writeFileSync(join(tpl, 'routes/milky3RouteText.json'), JSON.stringify(text, null, 1) + '\n');
console.log(`썼습니다: routes/milky3Route.json (${Math.round(JSON.stringify(assets).length / 1024)}KB) · routes/milky3RouteText.json`);
