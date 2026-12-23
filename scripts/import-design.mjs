#!/usr/bin/env node
/**
 * 상품 상세페이지 시안(Claude 아티팩트의 보드 HTML)을 사이트의 디자인 템플릿으로 옮기는 변환 스크립트.
 * 시안마다 다른 점(보드 목록 · 섹션 이름 · 빼는 사진 · 동영상)은 scripts/designs/<이름>.mjs 에 둔다.
 *
 * 사용법:
 *   node scripts/import-design.mjs <이름> <아티팩트 폴더> [--no-upload]
 *   예) node scripts/import-design.mjs milky3 ./artifact-files/45ece729-…
 *   (<폴더>/project/<boardDir>/*.dc.html 과 <폴더>/<blob id>.jpg|png|webp|mp4 사진을 읽음)
 *
 * 하는 일:
 *   1. 보드(PC · 휴대폰)의 HTML · CSS 를 읽어 Seed 디자인 시스템에 맞춤
 *      (글꼴 Pretendard JP 하나 · 굵기 400/700 · 라운드 8 · Seed 색 변수 · 카드 그림자 제거 ·
 *       민트 채우기 위 진한 글씨 · 호버는 hover 가능한 기기만 · 카카오톡 → LINE)
 *   2. 관리자가 바꾸는 곳(식사 · 숙소 · 일정 줄 · 사진)을 입력칸으로 바꿈
 *   3. 사진을 WebP(폭 1720 이하)로 줄여 R2(milkyway-assets)의 designs/<이름>/ 에 올림 — 코드 저장소에는 넣지 않음.
 *      고객 화면은 /api/images/… 주소를 Cloudflare 가 화면 크기에 맞춰 줄여서 보낸다.
 *      올린 파일은 scripts/designs/r2-uploaded.json 에 적어 두고 다시 올리지 않는다(파일 이름에 내용 해시가 들어감).
 *      동영상만 public/designs/<이름>/ 에 둔다(/api/images 는 이어 받기(Range)를 지원하지 않음).
 *   4. 결과 파일을 씀 (손으로 고치지 말고 시안을 고친 뒤 이 스크립트를 다시 돌릴 것)
 *      - src/components/product/designTemplates/boards/<이름>/pc.json · mobile.json · fields.json
 *      - functions/lib/designDays/<이름>.ts (검색엔진용 첫 HTML 에 넣는 일차별 글) + index.ts
 *
 * 템플릿 HTML · 입력칸은 .json 으로 저장한다 — 아이콘 검사(scripts/check-icon-subset.mjs)는
 * .ts/.tsx/.html 만 읽으므로, 시안의 문구가 Material Symbols 이름으로 오인되지 않는다.
 * R2 에 올리려면 `npx wrangler login` 이 되어 있어야 한다.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [NAME, SRC_DIR] = process.argv.slice(2).filter(a => !a.startsWith('--'));
const NO_UPLOAD = process.argv.includes('--no-upload');
if (!NAME || !SRC_DIR) {
    console.error('사용법: node scripts/import-design.mjs <이름> <아티팩트 폴더> [--no-upload]');
    process.exit(1);
}
const CONFIG_FILE = path.join(ROOT, 'scripts/designs', `${NAME}.mjs`);
if (!fs.existsSync(CONFIG_FILE)) {
    console.error(`설정 파일이 없습니다: scripts/designs/${NAME}.mjs`);
    process.exit(1);
}
const CFG = (await import(pathToFileURL(CONFIG_FILE).href)).default;

const BOARD_DIR = path.join(SRC_DIR, 'project', CFG.boardDir);
const OUT_TPL = path.join(ROOT, 'src/components/product/designTemplates/boards', NAME);
const OUT_DAYS = path.join(ROOT, 'functions/lib/designDays');
const OUT_PUBLIC = path.join(ROOT, 'public/designs', NAME);
const CACHE = path.join(os.tmpdir(), 'mw-design-import', NAME);
const R2_BUCKET = 'milkyway-assets';
const SITE = 'https://mongolryokou.com';
const R2_PREFIX = `designs/${NAME}`;
const IMG_URL = `/api/images/${R2_PREFIX}`;
const MANIFEST = path.join(ROOT, 'scripts/designs/r2-uploaded.json');
const LINE_URL = 'https://line.me/ti/p/2mQyucsGcT';

/* ───────────── 보드 목록 ───────────── */

/**
 * mode: 'scenes' = 상품 템플릿 없이 「일차 장면」만 만드는 시안(여행지마다 PC 한 장 · 휴대폰 <파일>-m 한 장).
 * 시안에는 「N日目」 · 이동 시간이 없으므로, 읽을 때 제목에 일차 번호(+ 민트 지역명)와 이동 시간 칸을 넣어
 * 일반 시안의 일차 보드와 같은 모양으로 만든 뒤 같은 길로 변환한다. 일차 번호는 장면마다 다르게(1, 2, …).
 */
const SCENES_ONLY = CFG.mode === 'scenes';
const PLACE_SECTION = '일차 장면';
const PC = SCENES_ONLY
    ? CFG.places.map((p, i) => ({ id: `${NAME}${i + 1}`, file: p.file, section: PLACE_SECTION, days: true, sceneDay: i + 1 }))
    : CFG.pc;
const sec = id => {
    const b = PC.find(x => x.id === id);
    if (!b) throw new Error(`설정 오류: PC 보드 ${id} 가 없음`);
    return b.section;
};
const MOBILE = SCENES_ONLY
    ? CFG.places.map((p, i) => ({ id: `${NAME}m${i + 1}`, file: `${p.file}-m`, covers: [PLACE_SECTION], days: true, sceneDay: i + 1 }))
    : CFG.mobile.map(m => ({ ...m, covers: m.covers.map(sec) }));
/** 일차 번호 → 장면 { id, name, place } */
const SCENE_CFG = SCENES_ONLY ? Object.fromEntries(CFG.places.map((p, i) => [i + 1, p])) : CFG.scenes;

/** 시안의 사진 중 쓰지 않는 것 — 다른 회사 광고 · 한국어 포스터 · 워터마크 */
const EXCLUDED = new Set(CFG.excluded ?? []);
const VIDEO_ID = CFG.video?.id ?? null;

/** 사진 id(앞 8자리) → 올릴 R2 열쇠 · 고객 화면 주소. 사진을 WebP 로 만든 뒤 내용 해시를 붙여 정한다 */
const photoKey = new Map();
/** 변환 중에는 자리표시를 넣고, 사진을 만든 뒤 해시가 붙은 주소로 바꾼다 */
const photoUrl = id8 => `@@IMG:${id8}@@`;

/* ───────────── HTML 파서 · 출력 ───────────── */

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);

function parseHtml(html) {
    const root = { tag: '#root', attrs: [], children: [], parent: null };
    const stack = [root];
    let i = 0;
    const top = () => stack[stack.length - 1];
    while (i < html.length) {
        if (html.startsWith('<!--', i)) {
            // 시안은 주석 안에 주석을 넣기도 한다(「삭제됨」 블록) — 겹친 만큼 닫힘을 센다
            let depth = 1, j = i + 4;
            while (depth > 0 && j < html.length) {
                const open = html.indexOf('<!--', j);
                const close = html.indexOf('-->', j);
                if (close === -1) { j = html.length; break; }
                if (open !== -1 && open < close) { depth++; j = open + 4; } else { depth--; j = close + 3; }
            }
            i = j;
            continue;
        }
        if (html[i] === '<' && html[i + 1] === '/') {
            const e = html.indexOf('>', i);
            const name = html.slice(i + 2, e).trim().toLowerCase();
            for (let k = stack.length - 1; k > 0; k--) {
                if (stack[k].tag === name) { stack.length = k; break; }
            }
            i = e + 1;
            continue;
        }
        if (html[i] === '<' && /[a-zA-Z]/.test(html[i + 1] || '')) {
            const m = /^<([a-zA-Z][\w-]*)/.exec(html.slice(i, i + 40));
            const name = m[1].toLowerCase();
            let j = i + m[0].length;
            const attrs = [];
            let selfClose = false;
            for (;;) {
                while (/\s/.test(html[j])) j++;
                if (html[j] === '>') { j++; break; }
                if (html[j] === '/' && html[j + 1] === '>') { selfClose = true; j += 2; break; }
                const an = /^[^\s=/>]+/.exec(html.slice(j, j + 80))[0];
                j += an.length;
                while (/\s/.test(html[j])) j++;
                let val = null;
                if (html[j] === '=') {
                    j++;
                    while (/\s/.test(html[j])) j++;
                    const q = html[j];
                    if (q === '"' || q === "'") {
                        const e = html.indexOf(q, j + 1);
                        val = html.slice(j + 1, e);
                        j = e + 1;
                    } else {
                        const v = /^[^\s>]+/.exec(html.slice(j))[0];
                        val = v;
                        j += v.length;
                    }
                }
                attrs.push([an, val]);
            }
            const node = { tag: name, attrs, children: [], parent: top() };
            top().children.push(node);
            if (name === 'style' || name === 'script') {
                const e = html.indexOf(`</${name}`, j);
                node.children.push({ text: html.slice(j, e), parent: node });
                i = html.indexOf('>', e) + 1;
                continue;
            }
            if (!selfClose && !VOID.has(name)) stack.push(node);
            i = j;
            continue;
        }
        let e = html.indexOf('<', i + 1);
        if (e === -1) e = html.length;
        // 시안에 여는 표시 없이 남은 주석 닫힘(-->)은 글자로 보이므로 버린다
        top().children.push({ text: html.slice(i, e).replace(/-->|--&gt;/g, ''), parent: top() });
        i = e;
    }
    return root;
}

function serialize(node) {
    if (node.text !== undefined) return node.text;
    const inner = node.children.map(serialize).join('');
    if (node.tag === '#root') return inner;
    const attrs = node.attrs
        .map(([k, v]) => (v === null ? ` ${k}` : ` ${k}="${String(v).replace(/"/g, '&quot;')}"`))
        .join('');
    if (VOID.has(node.tag)) return `<${node.tag}${attrs}>`;
    return `<${node.tag}${attrs}>${inner}</${node.tag}>`;
}

const getAttr = (n, k) => n.attrs?.find(a => a[0] === k)?.[1] ?? null;
function setAttr(n, k, v) {
    const a = n.attrs.find(x => x[0] === k);
    if (a) a[1] = v; else n.attrs.push([k, v]);
}
function delAttr(n, k) { n.attrs = n.attrs.filter(a => a[0] !== k); }
/** 표시용 속성(data-w*)은 맨 앞에 — 템플릿이 정규식으로 찾기 쉽게 */
function markAttr(n, k, v) { delAttr(n, k); n.attrs.unshift([k, v]); }

const elems = n => n.children.filter(c => c.tag);
function walk(n, fn) {
    fn(n);
    for (const c of [...(n.children || [])]) walk(c, fn);
}
function textOf(n) {
    if (n.text !== undefined) return n.text;
    if (n.tag === 'br') return '\n';
    if (n.tag === 'style' || n.tag === 'script' || n.tag === 'svg') return '';
    return n.children.map(textOf).join('');
}
const decode = s => s
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const clean = s => decode(s).replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').trim();
const textNode = (t, parent) => ({ text: t, parent });

/* ───────────── 스타일 · Seed 변환 ───────────── */

function parseDecls(style) {
    const out = [];
    let depth = 0, cur = '';
    for (const ch of style) {
        if (ch === '(') depth++;
        if (ch === ')') depth--;
        if (ch === ';' && depth === 0) { if (cur.trim()) out.push(cur); cur = ''; } else cur += ch;
    }
    if (cur.trim()) out.push(cur);
    return out.map(d => {
        const k = d.indexOf(':');
        return [d.slice(0, k).trim().toLowerCase(), d.slice(k + 1).trim()];
    }).filter(([k]) => k);
}
const joinDecls = decls => decls.map(([k, v]) => `${k}:${v}`).join(';');

const V = name => `var(--seed-${name})`;
const PRIMARY = V('semantic-color-primary');
const ON_PRIMARY = V('semantic-color-on-primary');
const WHITE = V('static-color-static-white');
const HEX = {
    '#FFF': WHITE, '#FFFFFF': WHITE,
    '#06C4A0': PRIMARY,
    '#00332E': V('scale-color-carrot-800'), '#0E5349': V('scale-color-carrot-800'),
    '#029F85': V('scale-color-carrot-700'), '#067F6C': V('scale-color-carrot-700'),
    '#EFFEF9': V('scale-color-carrot-50'),
    '#C8FFEF': V('scale-color-carrot-100'), '#DDF5EE': V('scale-color-carrot-100'), '#CFE3DC': V('scale-color-carrot-100'),
    '#91FEE0': V('scale-color-carrot-200'),
    '#1F1F1F': V('scale-color-gray-900'), '#2B2B2B': V('scale-color-gray-900'),
    '#02100E': V('scale-color-gray-900'), '#17332F': V('scale-color-gray-900'),
    '#3A3A3A': V('scale-color-gray-700'), '#5A5A5A': V('scale-color-gray-700'),
    '#6A6F6D': V('scale-color-gray-600'), '#7A7F7D': V('scale-color-gray-600'),
    '#8A8A8A': V('scale-color-gray-600'), '#8A8F8D': V('scale-color-gray-600'),
    '#9A9A9A': V('scale-color-gray-500'), '#9AA3A1': V('scale-color-gray-500'),
    '#B9B9B9': V('scale-color-gray-500'), '#C4CBC9': V('scale-color-gray-500'),
    '#D5D9D8': V('scale-color-gray-300'), '#D5E7E1': V('scale-color-gray-300'),
    '#E6E8E7': V('scale-color-gray-200'), '#E6E9E8': V('scale-color-gray-200'),
    '#EEF0EF': V('scale-color-gray-100'), '#F1F1F1': V('scale-color-gray-100'), '#F2F2F2': V('scale-color-gray-100'),
    '#F7F7F5': V('scale-color-gray-50'),
    // 은하수 3박4일 시안에서 더 쓴 색
    '#3FF2CB': V('scale-color-carrot-300'), '#CFF5EC': V('scale-color-carrot-100'), '#E6FAF5': V('scale-color-carrot-50'),
    '#0A6558': V('scale-color-carrot-700'), '#0B1F1B': V('scale-color-gray-900'),
    '#E6E6E6': V('scale-color-gray-200'), '#C9C9C9': V('scale-color-gray-400'),
    '#E5484D': V('semantic-color-danger'), '#FCE4E5': V('scale-color-red-100'), '#F2B8BA': V('scale-color-red-300'),
};
const unknownHex = new Set();

function seedValue(v) {
    let out = v.replace(/#[0-9a-fA-F]{3,8}\b/g, h => {
        const r = HEX[h.toUpperCase()];
        if (!r) { unknownHex.add(h.toUpperCase()); return h; }
        return r;
    });
    // 옛 민트 → Seed 민트, 진한 남색 · 녹색 계열 반투명 → 검정 계열(사진 보호막 · 팝오버 그림자)
    out = out.replace(/rgba\(\s*6\s*,\s*196\s*,\s*160\s*,/g, 'rgba(54,209,167,');
    out = out.replace(/rgba\(\s*(0\s*,\s*51\s*,\s*46|0\s*,\s*32\s*,\s*52|0\s*,\s*20\s*,\s*32|2\s*,\s*16\s*,\s*14|0\s*,\s*30\s*,\s*26)\s*,/g, 'rgba(0,0,0,');
    return out;
}

function seedWeight(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return v === 'bold' ? '700' : v;
    return n >= 600 ? '700' : '400';
}
function seedRadius(v) {
    return v.replace(/(\d*\.?\d+)px/g, (m, n) => {
        const x = Number(n);
        if (x >= 99) return '999px';
        return x > 8 ? '8px' : m;
    });
}
/** 카드 그림자는 지우고, 링 · 빛(0 0 0 Npx / 흰 빛)과 떠 있는 팝오버 그림자만 남긴다 */
function keepShadow(v, popover) {
    if (/^0\s+0\s+0\s/.test(v)) return true;
    if (/^0\s+0\s+\d+px\s+rgba\(255/.test(v)) return true;
    return popover;
}

const KAKAO = /pf\.kakao\.com/;

/** 인라인 style 한 개를 Seed 로. ctx.onPrimary = 민트 채우기 안 */
function seedStyle(style, ctx) {
    let decls = parseDecls(style);
    const popover = decls.some(([k]) => k === 'z-index') && decls.some(([k, v]) => k === 'position' && v === 'absolute');
    decls = decls.filter(([k, v]) => {
        if (k === 'font-family') return false;
        if (k === 'box-shadow') return keepShadow(v, popover);
        return true;
    });
    decls = decls.map(([k, v]) => {
        if (k === 'font-weight') return [k, seedWeight(v)];
        if (k.includes('radius')) return [k, seedRadius(v)];
        if (ctx?.keyframes) v = renameAnim(k, v, ctx.keyframes);
        v = seedValue(v);
        if (ctx?.onPrimary && (k === 'color' || k === 'stroke' || k === 'fill') && v === WHITE) v = ON_PRIMARY;
        return [k, v];
    });
    return joinDecls(decls);
}

function renameAnim(k, v, keyframes) {
    if (k !== 'animation' && k !== 'animation-name') return v;
    return v.replace(/[A-Za-z_][\w-]*/g, w => (keyframes.has(w) ? keyframes.get(w) : w));
}

/* ───────────── CSS (보드마다 범위 · 키프레임 이름 분리) ───────────── */

function parseCss(css) {
    const rules = [];
    let i = 0;
    while (i < css.length) {
        while (i < css.length && /\s/.test(css[i])) i++;
        if (i >= css.length) break;
        if (css.startsWith('/*', i)) { i = css.indexOf('*/', i) + 2; continue; }
        const open = css.indexOf('{', i);
        if (open === -1) break;
        const prelude = css.slice(i, open).trim();
        let depth = 1, j = open + 1;
        while (j < css.length && depth > 0) {
            if (css[j] === '{') depth++;
            else if (css[j] === '}') depth--;
            j++;
        }
        const body = css.slice(open + 1, j - 1);
        if (prelude.startsWith('@media') || prelude.startsWith('@supports')) rules.push({ at: prelude, rules: parseCss(body) });
        else if (prelude.startsWith('@keyframes')) rules.push({ keyframes: prelude.slice(10).trim(), body });
        else rules.push({ sel: prelude, body });
        i = j;
    }
    return rules;
}

function scopeCss(cssText, boardId) {
    const scope = `.wtb-${boardId}`;
    const rules = parseCss(cssText);
    const keyframes = new Map();
    const collect = list => list.forEach(r => {
        if (r.keyframes) keyframes.set(r.keyframes, `wt${boardId}-${r.keyframes}`);
        if (r.rules) collect(r.rules);
    });
    collect(rules);

    const declsOut = (body, opts = {}) => {
        let decls = parseDecls(body).filter(([k]) => k !== 'font-family');
        if (opts.dropShadow) decls = decls.filter(([k]) => k !== 'box-shadow');
        else if (!opts.inKeyframes) decls = decls.filter(([k, v]) => k !== 'box-shadow' || keepShadow(v, false));
        return joinDecls(decls.map(([k, v]) => {
            if (k === 'font-weight') return [k, seedWeight(v)];
            if (k.includes('radius')) return [k, seedRadius(v)];
            return [k, seedValue(renameAnim(k, v, keyframes))];
        }));
    };
    const emit = (list) => {
        const out = [];
        for (const r of list) {
            if (r.keyframes) {
                const inner = parseCss(r.body).map(f => `${f.sel}{${declsOut(f.body, { inKeyframes: true })}}`).join('');
                out.push(`@keyframes ${keyframes.get(r.keyframes)}{${inner}}`);
                continue;
            }
            if (r.at) {
                if (/print/.test(r.at)) continue;
                out.push(`${r.at}{${emit(r.rules).join('')}}`);
                continue;
            }
            if (/^@font-face/.test(r.sel)) continue;
            const sels = r.sel.split(',').map(s => s.trim()).filter(Boolean);
            if (sels.some(s => s === 'body')) continue; // 바탕 · 글꼴은 템플릿 바깥 틀이 정함
            const hover = sels.some(s => s.includes(':hover'));
            const scoped = sels.map(s => `${scope} ${s}`).join(',');
            const rule = `${scoped}{${declsOut(r.body, { dropShadow: hover })}}`;
            out.push(hover ? `@media (hover: hover){${rule}}` : rule);
        }
        return out;
    };
    // 같은 규칙이 여러 <style> 에 반복돼 있으므로 마지막 것만 남긴다(겹침 순서는 그대로)
    const all = emit(rules);
    const seen = new Set();
    const dedup = [];
    for (let k = all.length - 1; k >= 0; k--) {
        if (seen.has(all[k])) continue;
        seen.add(all[k]);
        dedup.unshift(all[k]);
    }
    return { css: dedup.join('\n'), keyframes };
}

/* ───────────── 입력칸 · 사진 ───────────── */

const fields = new Map(); // key → field
const fieldOrder = [];
function addField(key, f) {
    if (fields.has(key)) return;
    fields.set(key, { key, ...f });
    fieldOrder.push(key);
}

const usedImages = new Map(); // id8 → full id (실제 사진)
const blobFiles = new Map(); // full id → file path
for (const f of fs.readdirSync(SRC_DIR)) {
    const m = /^([0-9a-f]{32})\.(jpg|jpeg|png|webp|mp4)$/i.exec(f);
    if (m) blobFiles.set(m[1], path.join(SRC_DIR, f));
}
const isPhoto = id => blobFiles.has(id) && !EXCLUDED.has(id.slice(0, 8)) && !blobFiles.get(id).endsWith('.mp4');

const hash = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 6);
const warnings = [];

/**
 * 한 보드를 변환한다. variant 마다 같은 사진 칸은 나온 순서로 번호를 매겨
 * PC 와 휴대폰이 같은 key 를 쓰게 한다.
 */
function makeCounter() {
    const m = new Map();
    return k => { const n = (m.get(k) || 0) + 1; m.set(k, n); return n; };
}

function convertBoard(board, variant, counter, sectionOf) {
    const raw = fs.readFileSync(path.join(BOARD_DIR, `${board.file}.dc.html`), 'utf8');
    const helmet = raw.slice(raw.indexOf('<helmet>') + 8, raw.indexOf('</helmet>'));
    const cssText = [...helmet.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n');
    let body = raw.slice(raw.indexOf('</helmet>') + 9, raw.indexOf('</x-dc>'));
    if (body.includes('{{')) throw new Error(`${board.file}: 시안에 {{ 가 있음 — 입력칸 표시와 겹침`);
    if (board.sceneDay) body = asSceneDay(body, board.sceneDay, variant, board.file);

    const { css, keyframes } = scopeCss(cssText, board.id);
    const root = parseHtml(body);
    const boardRoot = elems(root)[0];
    const defaultSection = sectionOf(board);

    /* 일차 추적: 문서 순서대로 「N日目」 제목 · 「DAY N」 표시를 만나면 그 일차 */
    let day = 0;
    const dayInfo = [];
    /** 이 보드에서 일정 줄 입력칸으로 바꾼 일차 — 같은 날의 두 번째 목록(온천 주의사항 등)은 고정 글로 둔다 */
    const linesDone = new Set();

    const imageKey = (id8, alt, isReal) => {
        const n = counter(`img:${id8}`);
        return `${isReal ? 'img' : 'ph'}_${id8}${n > 1 ? `_${n}` : ''}`;
    };

    const photoBox = (imgNode, key, label) => {
        // 칸을 꽉 채우는 사진(position:absolute)만 칸째 숨기거나 어둡게 한다.
        // 글 옆의 작은 사진(칩 · 목록의 썸네일)은 사진만 빠지고 글은 그대로 남는다.
        if (!/position:\s*absolute/.test(getAttr(imgNode, 'style') || '')) return label;
        const parent = imgNode.parent;
        const others = elems(parent).filter(c => c !== imgNode);
        const hasText = others.some(c => clean(textOf(c)) !== '');
        if (hasText) markAttr(parent, 'data-wcap', key);
        else markAttr(parent, 'data-wbox', key);
        return label;
    };

    walk(boardRoot, (n) => {
        if (!n.tag) return;
        const t = n.tag;

        /* 일차 */
        if (board.days) {
            if (t === 'h2') {
                const m = /^(\d+)日目/.exec(clean(textOf(n)));
                if (m) {
                    day = Number(m[1]);
                    if (variant === 'pc') {
                        const sib = elems(n.parent);
                        const idx = sib.indexOf(n);
                        const heading = clean(textOf(n)).replace(/^(\d+日目)/, '$1 ');
                        dayInfo.push({
                            day,
                            section: board.section,
                            heading,
                            subtitle: clean(textOf(sib[idx + 1] || { text: '' })),
                            desc: clean(textOf(sib[idx + 2] || { text: '' })),
                        });
                    }
                }
            }
            if (t === 'span') {
                const m = /^DAY (\d+)$/.exec(clean(textOf(n)));
                if (m) day = Number(m[1]);
            }
        }

        /* 식사: <div><span>朝食</span><span>-</span></div> */
        if (board.days && day && t === 'div') {
            const kids = elems(n);
            if (kids.length === 2 && kids.every(k => k.tag === 'span')) {
                const label = clean(textOf(kids[0]));
                const meal = { 朝食: 'breakfast', 昼食: 'lunch', 夕食: 'dinner' }[label];
                if (meal) {
                    const key = `d${day}_${meal}`;
                    const val = clean(textOf(kids[1]));
                    addField(key, {
                        label: `${day}일차 ${{ breakfast: '아침', lunch: '점심', dinner: '저녁' }[meal]} 식사`,
                        type: 'text', section: defaultSection,
                        default: /^\[.*\]$/.test(val) ? '' : val,
                        help: '비우면 칸이 비어 보입니다. 식사가 없으면 「-」',
                    });
                    markAttr(kids[1], 'data-df', key);
                    kids[1].children = [textNode(`{{m:${key}}}`, kids[1])];
                }
            }
        }

        /* 숙소 팝업 */
        if (board.days && day && t === 'details' && /stay-pop/.test(getAttr(n, 'class') || '')) {
            const summary = elems(n).find(c => c.tag === 'summary');
            const pop = elems(n).find(c => c.tag === 'div');
            const sKey = `d${day}_stay`;
            const name = clean(summary.children.filter(c => c.text !== undefined).map(c => c.text).join(''));
            addField(sKey, { label: `${day}일차 숙소 이름`, type: 'text', section: defaultSection, default: name });
            setAttr(summary, 'aria-label', `{{a:${sKey}}}の宿泊情報を見る`);
            summary.children = summary.children.filter(c => c.text === undefined || c.text.trim() === '');
            summary.children.unshift({ tag: 'span', attrs: [['data-df', sKey]], children: [], parent: summary });
            summary.children[0].children = [textNode(`{{t:${sKey}}}`, summary.children[0])];
            if (pop) {
                const [imgBox, info] = elems(pop);
                const img = imgBox && elems(imgBox).find(c => c.tag === 'img');
                if (img) {
                    const id = (getAttr(img, 'src') || '').replace('/_blob/', '');
                    const real = isPhoto(id);
                    if (real) usedImages.set(id.slice(0, 8), id);
                    const key = `d${day}_stay_img`;
                    addField(key, {
                        label: `${day}일차 숙소 사진 (숙소 이름을 누르면 열리는 칸)`, type: 'image', section: defaultSection,
                        default: real ? photoUrl(id.slice(0, 8)) : '',
                    });
                    delAttr(img, 'src');
                    markAttr(img, 'data-wimg', key);
                    markAttr(imgBox, 'data-wbox', key);
                    img.done = true;
                }
                if (info) {
                    const [title, desc, note] = elems(info);
                    const set = (node, key, label, def, type = 'text') => {
                        addField(key, { label, type, section: defaultSection, default: def });
                        markAttr(node, 'data-df', key);
                        node.children = [textNode(`{{t:${key}}}`, node)];
                    };
                    if (title) set(title, `d${day}_stay_title`, `${day}일차 숙소 팝업 제목`, clean(textOf(title)));
                    if (desc) {
                        const full = clean(textOf(desc));
                        const lines = full.split('\n');
                        const roomLine = lines.find(l => /^\[.*\]$/.test(l));
                        const text = lines.filter(l => l !== roomLine).join('\n');
                        const dKey = `d${day}_stay_desc`;
                        const rKey = `d${day}_room`;
                        addField(dKey, { label: `${day}일차 숙소 설명`, type: 'textarea', section: defaultSection, default: text });
                        addField(rKey, {
                            label: `${day}일차 객실 타입 · 침대 수`, type: 'text', section: defaultSection, default: '',
                            help: '예: ツインルーム（シングルベッド2台）. 비우면 표시하지 않습니다',
                        });
                        markAttr(desc, 'data-df', dKey);
                        desc.children = [textNode(`{{t:${dKey}}}{{br:${rKey}}}`, desc)];
                    }
                    if (note) set(note, `d${day}_stay_note`, `${day}일차 숙소 편의 (샤워 · 충전 등)`, clean(textOf(note)));
                }
            }
        }

        /* 일정 줄: 글만 든 div 가 3개 이상 나란히 */
        if (board.days && day && t === 'div') {
            const kids = n.children.filter(c => c.tag || c.text.trim() !== '');
            if (kids.length >= 3 && kids.every(k => k.tag === 'div' && k.attrs.length === 0 && k.children.every(c => c.text !== undefined))) {
                const key = `d${day}_lines`;
                if (linesDone.has(key)) {
                    warnings.push(`${board.file}: ${day}일차 일정 줄 모양의 목록이 또 있음 — 고정 글로 둠(${clean(textOf(kids[0])).slice(0, 20)}…)`);
                    return;
                }
                linesDone.add(key);
                if (!fields.has(key) || variant === 'mobile') {
                    addField(key, {
                        label: `${day}일차 일정 (한 줄에 하나)`, type: 'textarea', section: defaultSection,
                        default: kids.map(k => clean(textOf(k))).join('\n'),
                    });
                } else if (n.done !== true && fields.get(key).default !== kids.map(k => clean(textOf(k))).join('\n')) {
                    warnings.push(`${board.file}: ${day}일차 일정 줄이 두 번 나옴 — 두 번째는 고정 글로 둠`);
                    return;
                }
                markAttr(n, 'data-df', key);
                n.children = [textNode(`{{lines:${key}}}`, n)];
            }
        }

        /* 사진 */
        if (t === 'img' && !n.done) {
            const src = getAttr(n, 'src') || '';
            const id = src.replace('/_blob/', '');
            if (!src.startsWith('/_blob/')) return;
            const real = isPhoto(id);
            if (real) usedImages.set(id.slice(0, 8), id);
            const alt = decode(getAttr(n, 'alt') || '');
            const key = imageKey(id.slice(0, 8), alt, real);
            addField(key, {
                label: `사진 — ${alt || id.slice(0, 8)}`, type: 'image', section: defaultSection,
                default: real ? photoUrl(id.slice(0, 8)) : '',
            });
            delAttr(n, 'src');
            markAttr(n, 'data-wimg', key);
            photoBox(n, key);
        }
        if (t === 'video') {
            const poster = (getAttr(n, 'poster') || '').replace('/_blob/', '');
            if (CFG.video) setAttr(n, 'src', `/designs/${NAME}/${CFG.video.file}`);
            if (poster) { usedImages.set(poster.slice(0, 8), poster); setAttr(n, 'poster', photoUrl(poster.slice(0, 8))); }
        }

        /* 글자로 된 사진 자리(「宿泊先の写真」 등) */
        if (t === 'div') {
            const st = getAttr(n, 'style') || '';
            if (/inset:\s*0/.test(st) && /background:\s*#EEF0EF/i.test(st) && /display:\s*flex/.test(st)
                && n.children.length === 1 && n.children[0].text !== undefined) {
                const label = clean(n.children[0].text);
                const key = `ph_t${hash(label)}${(c => (c > 1 ? `_${c}` : ''))(counter(`t:${label}`))}`;
                addField(key, { label: `사진 — ${label}`, type: 'image', section: defaultSection, default: '' });
                n.tag = 'img';
                n.attrs = [['data-wimg', key], ['alt', label], ['style', 'position:absolute; inset:0; width:100%; height:100%; object-fit:cover']];
                n.children = [];
                photoBox(n, key);
            }
        }

        /* 동영상 자리(「〜の動画を入れてください」) → 동영상 주소 입력칸. 비면 그 칸(section)을 숨김 */
        if (t === 'div' && /動画を入れてください/.test(textOf(n)) && elems(n).every(c => !/動画を入れてください/.test(textOf(c)) || elems(c).length === 0)) {
            const title = clean(textOf(elems(n).find(c => /動画\d/.test(textOf(c))) || { text: '' })).replace(/^動画\d+\s*·\s*/, '');
            const key = `video_${hash(title || 'video')}`;
            addField(key, {
                label: `동영상 — ${title || '영상'} (mp4 주소)`, type: 'text', section: defaultSection, default: '',
                help: '세로 3:4 mp4 영상 주소. 비우면 이 칸을 숨깁니다',
            });
            n.tag = 'div';
            n.attrs = [];
            n.children = [textNode(`{{video:${key}}}`, n)];
            let box = n.parent;
            while (box && box.tag !== 'section' && box.parent) box = box.parent;
            markAttr(box || n.parent, 'data-wif', key);
        }

        /* 특전 적용 기간 */
        if (t !== 'style') {
            for (const c of n.children) {
                if (c.text !== undefined && c.text.includes('[適用期間を入力]')) {
                    addField('perk_period', {
                        label: '특전 적용 기간', type: 'text', section: defaultSection, default: '',
                        help: '예: 2027年1月〜2月. 비우면 기간 줄을 숨깁니다',
                    });
                    c.text = c.text.replace('[適用期間を入力]', '{{t:perk_period}}');
                    markAttr(n, 'data-wif', 'perk_period');
                    markAttr(n, 'data-df', 'perk_period');
                }
            }
        }

        /* 카카오톡 → LINE */
        if (t === 'a' && KAKAO.test(getAttr(n, 'href') || '')) {
            setAttr(n, 'href', LINE_URL);
            setAttr(n, 'target', '_blank');
            setAttr(n, 'rel', 'noopener noreferrer');
            n.children = [textNode('LINEでお問い合わせ', n)];
        }
    });

    /* Seed 변환: style · SVG 색 속성 · 민트 채우기 위 글씨 */
    const isPrimaryBg = st => /background(-color)?:\s*#06C4A0/i.test(st);
    const fix = (n, onPrimary) => {
        if (!n.tag) return;
        const st0 = getAttr(n, 'style') || '';
        const here = onPrimary || isPrimaryBg(st0);
        // SVG 색 속성은 var() 가 안 먹으므로 style 로 옮긴다
        const moved = [];
        for (const k of ['fill', 'stroke', 'stop-color']) {
            const v = getAttr(n, k);
            if (v && /^#/.test(v)) { moved.push(`${k}:${v}`); delAttr(n, k); }
        }
        if (st0 || moved.length) {
            const st = [st0, ...moved].filter(Boolean).join(';');
            setAttr(n, 'style', seedStyle(st, { onPrimary: here, keyframes }));
        }
        if (n.tag === 'style' || n.tag === 'script') return;
        n.children.forEach(c => fix(c, here));
    };
    fix(boardRoot, false);
    // 스크립트 · 스타일 태그는 보드 HTML 에 두지 않는다(CSS 는 따로, 동작은 템플릿이 맡음)
    walk(boardRoot, n => { if (n.children) n.children = n.children.filter(c => c.tag !== 'script' && c.tag !== 'style'); });

    const cls = getAttr(boardRoot, 'class');
    setAttr(boardRoot, 'class', `${cls ? `${cls} ` : ''}wtb wtb-${board.id}`);

    const scenePieces = SCENE_CFG && board.days ? splitScenes(boardRoot) : [];

    const html = serialize(boardRoot).replace(/\n\s*/g, '\n');
    const left = html.match(/\[[^\]<]{1,40}\]/g);
    if (left) warnings.push(`${board.file}: 대괄호 글 남음 ${left.join(' ')}`);
    if (html.includes('/_blob/')) warnings.push(`${board.file}: /_blob/ 주소 남음`);
    return { css, html, dayInfo, scenePieces, empty: elems(boardRoot).every(isSpacer) };
}

/* ───────────── 일차 장면 ─────────────
 * 설정에 scenes 가 있으면 일차 보드의 「N日目」 덩어리(보드 바로 아래 칸 하나)를 떼어 「장면」으로 만든다.
 * 상품은 일정 탭에서 일차마다 장면을 고르고, 장면 안의 일차 번호 · 이동 시간 · 식사 · 숙소 · 일정 줄은
 * 그 일차의 일정 탭 값으로 채운다(입력칸 {{…:__이름}}). 사진 · 지역 소개 · TIP 은 장면(시안) 그대로.
 */
/**
 * 여행지 한 장(mode: 'scenes')을 일차 보드 모양으로: 제목 「地域名」 → 「N日目<민트>地域名</민트>」,
 * 영문 라벨(TERELJ 등) 옆에 이동 시간 칸(비면 숨김). 지역명 · 영문 라벨은 시안 그대로 둔다.
 */
function asSceneDay(body, day, variant, file) {
    const pc = variant === 'pc';
    let ok = false;
    let out = body.replace(/(<h2\b[^>]*>)([^<]+)(<\/h2>)/, (_, open, region, close) => {
        ok = true;
        return `${open}${day}日目<span style="margin-left:${pc ? 14 : 8}px; color:#06C4A0">${region.trim()}</span>${close}`;
    });
    if (!ok) throw new Error(`${file}: 제목(h2)을 찾지 못함`);
    ok = false;
    out = out.replace(/(<span style="font-family:Montserrat[^"]*">[^<]*<\/span>)/, (m) => {
        ok = true;
        return `${m}<span data-wif="__move" style="font-size:${pc ? 18 : 12}px; font-weight:700; color:#9AA3A1">@@MOVE@@</span>`;
    });
    if (!ok) warnings.push(`${file}: 영문 라벨이 없어 이동 시간 칸을 넣지 못함`);
    return out;
}

const isSpacer = n => n.tag === 'div' && elems(n).length === 0 && clean(textOf(n)) === '';
const dayOf = n => { const m = /^(\d+)日目/.exec(clean(textOf(n))); return m ? Number(m[1]) : 0; };

function splitScenes(boardRoot) {
    const kids = elems(boardRoot);
    const pieces = [];
    const keep = [];
    for (let i = 0; i < kids.length; i++) {
        const k = kids[i];
        const day = dayOf(k);
        if (!day) { keep.push(k); continue; }
        const piece = [k];
        // 보드 끝 여백(빈 div)은 그 장면에 붙여 둔다 — 장면 사이 간격을 시안과 같게
        if (kids[i + 1] && isSpacer(kids[i + 1])) { piece.push(kids[i + 1]); i++; }
        // 숙소 줄(숙소 팝업 + 편의 칩)은 숙소가 없는 날 숨긴다
        walk(k, (n) => {
            if (n.tag === 'details' && /stay-pop/.test(getAttr(n, 'class') || '')) {
                const block = n.parent?.parent;
                if (block) markAttr(block, 'data-wif', `d${day}_stay`);
            }
        });
        const wrap = { ...boardRoot, children: piece };
        pieces.push({ day, node: k, html: serialize(wrap).replace(/\n\s*/g, '\n') });
    }
    // 장면을 떼고 남은 것: 남은 칸이 여백뿐이면 여백도 지운다
    boardRoot.children = keep.every(isSpacer) ? [] : keep;
    return pieces;
}

const regionOf = html => /\d+日目<span[^>]*>([^<]*)<\/span>/.exec(html)?.[1].trim() ?? '';

/** 장면 HTML 의 일차 표시를 입력칸으로. 기본값(시안 글)을 같이 돌려준다 */
function tokenizeScene(html, day) {
    const defaults = {};
    let out = html.replace(new RegExp(`\\bd${day}_([a-z_]+)\\b`, 'g'), '__$1');
    out = out.replace(new RegExp(`>${day}日目`), '>{{t:__day}}日目');
    // 제목 옆 지역명 = 일정 탭의 일차 제목(비우면 장면 지역명)
    out = out.replace(/(\{\{t:__day\}\}日目<span[^>]*>)([^<]*)(<\/span>)/, '$1{{t:__title}}$3');
    out = out.replace(new RegExp(`(>DAY )${day}(</span><span[^>]*>)([^<]*)(<)`), (_, a, b, move, c) => {
        defaults.move = clean(move);
        return `${a}{{t:__day}}${b}{{t:__move}}${c}`;
    });
    if (!out.includes('DAY {{t:__day}}')) out = out.replace(new RegExp(`(>DAY )${day}<`), '$1{{t:__day}}<');
    if (SCENES_ONLY) {
        // 이동 시간 칸(asSceneDay) · 일정 칸 머리의 지역명(제목과 같은 글)도 그 일차의 값으로
        out = out.replace('@@MOVE@@', '{{t:__move}}');
        const region = /\{\{t:__day\}\}日目<span[^>]*>\{\{t:__title\}\}/.test(out) ? regionOf(html) : '';
        if (region) out = out.replace(`>${region}</div>`, '>{{t:__title}}</div>');
    }
    return { html: out, defaults };
}

/* ───────────── 실행 ───────────── */

fs.mkdirSync(OUT_TPL, { recursive: true });
fs.mkdirSync(OUT_DAYS, { recursive: true });
fs.mkdirSync(CACHE, { recursive: true });

const pcCounter = makeCounter();
const pcBoards = [];
const days = [];
/** 일차 번호 → { pc, mobile } 장면 조각 */
const scenePieces = new Map();
const addPieces = (variant, r) => {
    for (const p of r.scenePieces) {
        const e = scenePieces.get(p.day) ?? {};
        e[variant] = { ...p, css: r.css };
        scenePieces.set(p.day, e);
    }
};
for (const b of PC) {
    const r = convertBoard(b, 'pc', pcCounter, x => x.section);
    if (!r.empty) pcBoards.push({ id: b.id, section: b.section, css: r.css, html: r.html });
    days.push(...r.dayInfo);
    addPieces('pc', r);
}
const pcKeys = new Set(fields.keys());
const mobileCounter = makeCounter();
const mobileBoards = [];
for (const b of MOBILE) {
    const r = convertBoard(b, 'mobile', mobileCounter, x => x.covers[0]);
    if (!r.empty) mobileBoards.push({ id: b.id, covers: b.covers, css: r.css, html: r.html });
    addPieces('mobile', r);
}

/* 장면: 일차 입력칸(d1_…)은 템플릿 입력칸에서 빼고 장면의 기본값으로 옮긴다 */
const SCENE_FIELDS = ['breakfast', 'lunch', 'dinner', 'stay', 'stay_title', 'stay_desc', 'room', 'stay_note', 'stay_img', 'lines'];
const scenes = [];
if (SCENE_CFG) {
    const keptSections = new Set(pcBoards.map(b => b.section));
    for (const [dayStr, sc] of Object.entries(SCENE_CFG)) {
        const day = Number(dayStr);
        const pieces = scenePieces.get(day);
        if (!pieces?.pc || !pieces?.mobile) throw new Error(`장면 ${sc.id}: ${day}일차 조각이 PC · 휴대폰 둘 다 있어야 함`);
        const pc = tokenizeScene(pieces.pc.html, day);
        const mobile = tokenizeScene(pieces.mobile.html, day);
        const info = days.find(d => d.day === day);
        const defaults = { move: pc.defaults.move ?? '' };
        for (const f of SCENE_FIELDS) defaults[f] = fields.get(`d${day}_${f}`)?.default ?? '';
        const h2 = elems(pieces.pc.node).length ? (() => { let t = ''; walk(pieces.pc.node, n => { if (!t && n.tag === 'h2') t = clean(textOf(n)); }); return t; })() : '';
        scenes.push({
            id: sc.id,
            name: sc.name,
            // 루트 지도의 지점(mapDestinations 의 ko 이름). 없으면(공항 · 귀국일) 지도에 넣지 않음
            place: sc.place ?? '',
            design: NAME,
            region: h2.replace(/^\d+日目\s*/, ''),
            subtitle: info?.subtitle ?? '',
            desc: info?.desc ?? '',
            defaults,
            pc: { css: pieces.pc.css, html: pc.html },
            mobile: { css: pieces.mobile.css, html: mobile.html },
        });
    }
    for (const key of [...fields.keys()]) {
        if (/^d\d+_/.test(key)) { fields.delete(key); fieldOrder.splice(fieldOrder.indexOf(key), 1); continue; }
        // 장면 안의 사진은 일정이 시작하는 섹션 입력칸으로 모은다(상품마다 바꿀 수 있게)
        const f = fields.get(key);
        if (!keptSections.has(f.section)) f.section = CFG.itinerarySection;
    }
}
const mobileOnly = [...fields.keys()].filter(k => !pcKeys.has(k));
const pcOnly = [];
const mobileHtml = [...mobileBoards.map(b => b.html), ...[...scenePieces.values()].map(p => p.mobile?.html ?? '')].join('');
for (const k of pcKeys) if (!mobileHtml.includes(`"${k}"`) && !mobileHtml.includes(`:${k}}}`)) pcOnly.push(k);

/* 사진: WebP 로 만들고 내용 해시를 붙인 이름으로 R2 에 올린다 */
const uploaded = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) : {};
const toUpload = [];
for (const [id8, id] of usedImages) {
    const file = blobFiles.get(id);
    if (!file) { warnings.push(`사진 파일 없음: ${id}`); continue; }
    const buf = await sharp(file).rotate().resize({ width: 1720, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
    const h = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 8);
    const key = `${R2_PREFIX}/${id8}-${h}.webp`;
    photoKey.set(id8, key);
    if (!uploaded[key]) {
        const out = path.join(CACHE, `${id8}-${h}.webp`);
        fs.writeFileSync(out, buf);
        toUpload.push({ key, file: out, size: buf.length });
    }
}
const resolveImg = s => s.replace(/@@IMG:([0-9a-f]{8})@@/g, (_, id8) => {
    const key = photoKey.get(id8);
    if (!key) { warnings.push(`사진 주소를 만들지 못함: ${id8}`); return ''; }
    return `/api/images/${key}`;
});
for (const f of fields.values()) if (f.default) f.default = resolveImg(f.default);
for (const b of [...pcBoards, ...mobileBoards]) b.html = resolveImg(b.html);
for (const sc of scenes) {
    sc.pc.html = resolveImg(sc.pc.html);
    sc.mobile.html = resolveImg(sc.mobile.html);
    sc.defaults.stay_img = resolveImg(sc.defaults.stay_img);
}

/**
 * wrangler 를 돌려 출력을 돌려준다. Windows 에서는 끝날 때 비정상 종료 코드를 내기도 하고,
 * 오류(버킷 없음)에도 0 을 내기도 해서 종료 코드는 믿지 않는다 — 성공은 isLive 로 확인.
 */
function wrangler(args) {
    return new Promise((resolve) => {
        const p = spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['wrangler', ...args], { cwd: ROOT, shell: process.platform === 'win32' });
        let out = '';
        p.stdout.on('data', d => { out += d; });
        p.stderr.on('data', d => { out += d; });
        p.on('close', () => resolve(out));
        p.on('error', e => resolve(String(e)));
    });
}
/** 사이트 주소에서 실제로 사진으로 받아지는지 */
async function isLive(key) {
    try {
        const r = await fetch(`${SITE}/api/images/${key}?check=${Date.now()}`, { headers: { 'Cache-Control': 'no-cache' } });
        return r.ok && (r.headers.get('content-type') || '').startsWith('image/');
    } catch { return false; }
}
/** 운영 R2 에 한 개 올린다 — 새 열쇠만 추가하고 기존 파일은 건드리지 않음. 받아지는 것을 확인한 것만 목록에 적는다 */
async function putR2({ key, file }) {
    if (await isLive(key)) return;
    const out = await wrangler(['r2', 'object', 'put', `${R2_BUCKET}/${key}`, '--file', file,
        // 띄어쓰기 없이 — Windows 는 shell 로 돌려서 'public, max-age=…' 가 두 인자로 쪼개짐
        '--content-type', 'image/webp', '--cache-control', 'public,max-age=31536000', '--remote']);
    if (!(await isLive(key))) {
        const lines = out.trim().split('\n');
        throw new Error(`${key}: 올라가지 않음 — ${lines.filter(l => /error/i.test(l)).pop() || lines.pop()}`);
    }
}
if (toUpload.length && NO_UPLOAD) {
    warnings.push(`--no-upload: R2 에 올리지 않은 사진 ${toUpload.length}장 — 고객 화면에서 깨져 보임`);
} else if (toUpload.length) {
    // 먼저 wrangler 가 사이트의 버킷을 볼 수 있는지 확인(다른 Cloudflare 계정으로 로그인돼 있으면 여기서 멈춤)
    // 버킷 이름만으로는 부족 — 다른 계정에도 같은 이름의 버킷이 있을 수 있어 사이트의 Pages 프로젝트(milkyway-japan)도 확인
    const buckets = await wrangler(['r2', 'bucket', 'list']);
    const projects = await wrangler(['pages', 'project', 'list']);
    if (!new RegExp(`name:\\s*${R2_BUCKET}\\s`).test(`${buckets}\n`) || !/│\s*milkyway-japan\s*│/.test(projects)) {
        console.error(`wrangler 로그인 계정에서 R2 버킷 ${R2_BUCKET} 이 보이지 않습니다 — 사이트를 운영하는 Cloudflare 계정으로 npx wrangler login 한 뒤 다시 돌리세요.`);
        console.error('(결과 파일은 쓰지 않았습니다. 업로드 없이 화면만 보려면 --no-upload)');
        process.exit(1);
    }
    console.log(`R2 업로드 ${toUpload.length}장 (${(toUpload.reduce((a, x) => a + x.size, 0) / 1024 / 1024).toFixed(1)}MB)…`);
    const queue = [...toUpload];
    const workers = Array.from({ length: 4 }, async () => {
        while (queue.length) {
            const item = queue.shift();
            try {
                await putR2(item);
                uploaded[item.key] = new Date().toISOString().slice(0, 10);
                fs.writeFileSync(MANIFEST, `${JSON.stringify(Object.fromEntries(Object.entries(uploaded).sort()), null, 1)}\n`);
                process.stdout.write('.');
            } catch (e) {
                warnings.push(`R2 업로드 실패 ${e.message}`);
                process.stdout.write('x');
            }
        }
    });
    await Promise.all(workers);
    process.stdout.write('\n');
}

/* 동영상은 Pages 정적 파일로 */
if (VIDEO_ID) {
    const video = [...blobFiles.keys()].find(k => k.startsWith(VIDEO_ID));
    if (video) {
        fs.mkdirSync(OUT_PUBLIC, { recursive: true });
        fs.copyFileSync(blobFiles.get(video), path.join(OUT_PUBLIC, CFG.video.file));
    } else warnings.push(`동영상 파일 없음: ${VIDEO_ID}`);
}

/* 일차별 글: 일정 줄 · 숙소 · 식사 key 를 붙여 둔다 */
for (const d of days) {
    d.keys = {
        lines: fields.has(`d${d.day}_lines`) ? `d${d.day}_lines` : null,
        stay: fields.has(`d${d.day}_stay`) ? `d${d.day}_stay` : null,
        breakfast: fields.has(`d${d.day}_breakfast`) ? `d${d.day}_breakfast` : null,
        lunch: fields.has(`d${d.day}_lunch`) ? `d${d.day}_lunch` : null,
        dinner: fields.has(`d${d.day}_dinner`) ? `d${d.day}_dinner` : null,
    };
}

/*
 * 표지의 투어 이름 · 기간 → 상품 값 표시(BoardTemplate 의 fillProduct). 설정 productText = { name, duration?, boards }:
 * name = 시안 HTML 그대로의 이름(줄바꿈 <br> 포함), duration = 시안의 「4泊5日」 — 바로 앞 <br> 과 감싼 <span> 까지 한 덩어리로
 * (상품 기간이 비면 그 줄째 숨김). boards = 바꿀 보드 id(표지 · 안내 머리 — 루트 보드는 자동 루트가 대신 그림).
 */
if (CFG.productText && !SCENES_ONLY) {
    // durationAfterName: 시안에 기간 글이 없을 때(고비 — 「シグネチャーコース」) 이름 바로 뒤에 기간 줄을 더함(시안 값 없음 → 상품 기간이 있을 때만).
    //   제목(h1) 안이면 중앙몽골 표지처럼 민트 글씨.
    const { name, duration, durationAfterName, boards: ids } = CFG.productText;
    const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const H1_DURATION = '<span style="color:var(--seed-scale-color-carrot-300)">';
    for (const b of [...pcBoards, ...mobileBoards]) {
        if (!ids.includes(b.id)) continue;
        let h = b.html;
        if (duration) {
            const re = new RegExp(`<br>(<span[^>]*>)?${reEsc(duration)}(</span>)?`, 'g');
            const before = h;
            h = h.replace(re, (_, open = '', close = '') => `{{pd:<br>${open}§${duration}§${close}}}`);
            if (h === before) warnings.push(`productText: ${b.id} 에 기간 「${duration}」 없음`);
        }
        if (!h.includes(name)) warnings.push(`productText: ${b.id} 에 이름 「${name}」 없음`);
        h = h.split(name).map((part, i, all) => {
            if (i === all.length - 1) return part;
            if (!durationAfterName) return `${part}{{pn:${name}}}`;
            const upto = all.slice(0, i + 1).join(name);
            const inH1 = upto.lastIndexOf('<h1') > upto.lastIndexOf('</h1>');
            return `${part}{{pn:${name}}}{{pd:<br>${inH1 ? H1_DURATION : ''}§§${inH1 ? '</span>' : ''}}}`;
        }).join('');
        b.html = h;
    }
}

/* 쓰기 */
const banner =`// 자동 생성 파일 — node scripts/import-design.mjs ${NAME} <아티팩트 폴더> 로 다시 만들 것(손으로 고치지 말 것)\n`;
const fieldList = fieldOrder.map(k => fields.get(k));
// 장면만 만드는 시안(mode: 'scenes')은 상품 템플릿이 없으므로 보드 · 입력칸 파일을 쓰지 않는다
if (!SCENES_ONLY) {
    fs.writeFileSync(path.join(OUT_TPL, 'pc.json'), JSON.stringify(pcBoards));
    fs.writeFileSync(path.join(OUT_TPL, 'mobile.json'), JSON.stringify(mobileBoards));
    // 목록은 .json 으로 — .ts 에 두면 아이콘 검사가 "key" 같은 글자를 아이콘 이름으로 오인한다
    fs.writeFileSync(path.join(OUT_TPL, 'fields.json'), JSON.stringify({
        sectionDefs: pcBoards.map(b => ({ id: b.section, fieldSections: [b.section], repeatable: false })),
        fields: fieldList,
    }, null, 1));
}

const defaults = Object.fromEntries(fieldList.filter(f => f.type !== 'image').map(f => [f.key, f.default ?? '']));
const ident = NAME.replace(/[^A-Za-z0-9]/g, '_').toUpperCase();
const identOf = n => n.replace(/[^A-Za-z0-9]/g, '_').toUpperCase();

/* 장면: 화면용(boards/<이름>/scenes*.json) · 첫 HTML 용(functions/lib/designScenes) · 모든 시안의 장면 목록 */
const OUT_SCENES_FN = path.join(ROOT, 'functions/lib/designScenes');
const BOARDS_ROOT = path.dirname(OUT_TPL);
if (scenes.length) {
    // 시안에서 고쳐 쓰는 스타일(설정 파일의 pcReplace · mobileReplace) — 다시 만들어도 남게
    // 시안의 숙소 설명 기본값 중 고쳐 쓰는 문장(설정 파일의 stayDescReplace)
    for (const [from, to] of CFG.stayDescReplace ?? []) for (const s of scenes) s.defaults.stay_desc = s.defaults.stay_desc.replaceAll(from, to);
    for (const [from, to] of CFG.pcReplace ?? []) for (const s of scenes) s.pc.html = s.pc.html.replaceAll(from, to);
    for (const [from, to] of CFG.mobileReplace ?? []) for (const s of scenes) s.mobile.html = s.mobile.html.replaceAll(from, to);
    const thumbOf = (sc) => {
        const key = /data-wimg="(img_[\w]+)"/.exec(sc.pc.html)?.[1];
        return (key && fields.get(key)?.default) || '';
    };
    const meta = scenes.map(({ pc, mobile, ...m }) => ({ ...m, designName: CFG.name, thumb: thumbOf({ pc }) }));
    // 장면 사진의 시안 값 — 다른 시안의 템플릿 안에서 그릴 때(그 템플릿에 이 사진 입력칸이 없을 때) 쓴다
    const photosOf = html => Object.fromEntries([...html.matchAll(/data-wimg="([\w-]+)"/g)]
        .map(m => [m[1], fields.get(m[1])?.default ?? ''])
        .filter(([, url]) => url));
    fs.writeFileSync(path.join(OUT_TPL, 'scenes.json'), JSON.stringify(meta, null, 1));
    fs.writeFileSync(path.join(OUT_TPL, 'scenes.pc.json'), JSON.stringify(scenes.map(s => ({ id: s.id, ...s.pc, photos: photosOf(s.pc.html) }))));
    fs.writeFileSync(path.join(OUT_TPL, 'scenes.mobile.json'), JSON.stringify(scenes.map(s => ({ id: s.id, ...s.mobile, photos: photosOf(s.mobile.html) }))));
    fs.mkdirSync(OUT_SCENES_FN, { recursive: true });
    fs.writeFileSync(path.join(OUT_SCENES_FN, `${NAME}.ts`), `${banner}import type { DesignSceneSet } from './types';

/** ${CFG.name} — 일차 장면의 글(상품 첫 HTML 의 검색엔진용 숨은 칸). 일정 탭에서 장면을 고른 일차에 쓴다 */
export const ${ident}: DesignSceneSet = ${JSON.stringify({
        // 장면만 만드는 시안은 템플릿이 없음(templateId '' — SCENE_SETS 에는 넣지 않고 SCENES 로만 찾는다)
        templateId: CFG.templateId ?? '',
        defaultScenes: SCENES_ONLY ? [] : scenes.map(s => s.id),
        scenes: scenes.map(s => ({ id: s.id, region: s.region, subtitle: s.subtitle, desc: s.desc, defaults: Object.fromEntries(Object.entries(s.defaults).filter(([k]) => k !== 'stay_img')) })),
    }, null, 4)};
`);
    // 장면을 쓰는 시안은 일차 글을 designDays 대신 designScenes 에서 읽는다
    fs.rmSync(path.join(OUT_DAYS, `${NAME}.ts`), { force: true });
}
{
    const sets = fs.existsSync(OUT_SCENES_FN) ? fs.readdirSync(OUT_SCENES_FN).filter(f => f.endsWith('.ts') && f !== 'index.ts' && f !== 'types.ts').map(f => f.slice(0, -3)).sort() : [];
    if (sets.length) fs.writeFileSync(path.join(OUT_SCENES_FN, 'index.ts'), `${banner.replace(` ${NAME} `, ' <이름> ')}import type { DesignScene, DesignSceneSet } from './types';
${sets.map(n => `import { ${identOf(n)} } from './${n}';`).join('\n')}

export type { DesignScene, DesignSceneSet } from './types';

const SETS: DesignSceneSet[] = [${sets.map(identOf).join(', ')}];
/** 일차를 장면으로 그리는 디자인 템플릿 — 템플릿 id → 장면 묶음 */
export const SCENE_SETS = new Map<string, DesignSceneSet>(SETS.filter((s) => s.templateId).map((s) => [s.templateId, s]));
/** 장면 id → 장면 글 (다른 시안의 장면도 고를 수 있음) */
export const SCENES = new Map<string, DesignScene>(SETS.flatMap((s) => s.scenes.map((x) => [x.id, x] as const)));
`);
    const withScenes = fs.readdirSync(BOARDS_ROOT).filter(d => fs.existsSync(path.join(BOARDS_ROOT, d, 'scenes.json'))).sort();
    fs.writeFileSync(path.join(BOARDS_ROOT, 'sceneIndex.ts'), `${banner.replace(` ${NAME} `, ' <이름> ')}import type { SceneMeta, SceneBoard } from '../scenes/types';
${withScenes.map(d => `import ${identOf(d)} from './${d}/scenes.json';`).join('\n')}

/** 모든 시안의 일차 장면(글 · 기본값 · 썸네일). 장면 HTML 은 고를 때 · 그릴 때만 따로 받는다 */
export const SCENE_LIST: SceneMeta[] = [${withScenes.map(d => `...(${identOf(d)} as SceneMeta[])`).join(', ')}];

export const SCENE_BOARDS: Record<string, { pc: () => Promise<SceneBoard[]>; mobile: () => Promise<SceneBoard[]> }> = {
${withScenes.map(d => `    ${JSON.stringify(d)}: {
        pc: () => import('./${d}/scenes.pc.json').then((m) => m.default as unknown as SceneBoard[]),
        mobile: () => import('./${d}/scenes.mobile.json').then((m) => m.default as unknown as SceneBoard[]),
    },`).join('\n')}
};
`);
}

// 일차 보드가 없는 템플릿(고비 공통 — 일차는 다른 장면 묶음이 그림)은 일차 글 파일을 만들지 않는다
if (!scenes.length && !days.length) fs.rmSync(path.join(OUT_DAYS, `${NAME}.ts`), { force: true });
if (!scenes.length && days.length) fs.writeFileSync(path.join(OUT_DAYS, `${NAME}.ts`), `${banner}import type { DesignDays } from './types';

/** ${CFG.name} — 일차별 글(상품 첫 HTML 의 검색엔진용 숨은 칸). 관리자 값이 없으면 시안 기본값을 쓴다 */
export const ${ident}: DesignDays = {
    templateId: ${JSON.stringify(CFG.templateId)},
    days: ${JSON.stringify(days, null, 4).replace(/\n/g, '\n    ')},
    defaults: ${JSON.stringify(Object.fromEntries(Object.entries(defaults).filter(([k]) => /^d\d_/.test(k))), null, 4).replace(/\n/g, '\n    ')},
};
`);
// 목록(index.ts)은 폴더에 있는 시안을 모두 모아 다시 쓴다
const all = fs.readdirSync(OUT_DAYS).filter(f => f.endsWith('.ts') && f !== 'index.ts' && f !== 'types.ts').map(f => f.slice(0, -3)).sort();
fs.writeFileSync(path.join(OUT_DAYS, 'index.ts'), `${banner.replace(` ${NAME} `, ' <이름> ')}import type { DesignDays } from './types';
${all.map(n => `import { ${identOf(n)} } from './${n}';\n`).join('')}
export type { DesignDay, DesignDays } from './types';

/** 일차별 일정을 스스로 그리는 디자인 템플릿 — 템플릿 id → 일차별 글 */
export const DESIGN_DAYS = new Map<string, DesignDays>(
    ([${all.map(identOf).join(', ')}] as DesignDays[]).map((d) => [d.templateId, d]),
);
`);

/* 보고 */
const imgFields = fieldList.filter(f => f.type === 'image');
console.log(`${CFG.name}: PC 보드 ${pcBoards.length} · 휴대폰 보드 ${mobileBoards.length}`);
console.log(`입력칸 ${fieldList.length}개 (사진 ${imgFields.length} — 기본 사진 있음 ${imgFields.filter(f => f.default).length} · 빈 칸 ${imgFields.filter(f => !f.default).length})`);
console.log(`일차 ${days.map(d => d.day).join(',')}`);
if (scenes.length) console.log(`장면 ${scenes.map(s => `${s.id}(${s.region})`).join(' · ')}`);
console.log(`휴대폰에만 있는 칸 ${mobileOnly.length}: ${mobileOnly.join(' ')}`);
console.log(`PC 에만 있는 칸 ${pcOnly.length}: ${pcOnly.join(' ')}`);
const kb = f => (fs.existsSync(path.join(OUT_TPL, f)) ? `${(fs.statSync(path.join(OUT_TPL, f)).size / 1024).toFixed(0)}KB` : '-');
console.log(`사진 ${usedImages.size}장 (새로 올림 ${NO_UPLOAD ? 0 : toUpload.length}) · JSON ${SCENES_ONLY ? `${kb('scenes.pc.json')} / ${kb('scenes.mobile.json')}` : `${kb('pc.json')} / ${kb('mobile.json')}`}`);
if (unknownHex.size) console.log(`모르는 색: ${[...unknownHex].join(' ')}`);
for (const w of warnings) console.log(`⚠ ${w}`);
