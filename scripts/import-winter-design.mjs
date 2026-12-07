#!/usr/bin/env node
/**
 * 겨울 상품 상세페이지 시안(Claude 아티팩트 「冬の中央モンゴル 4泊5日」)을
 * 사이트의 디자인 템플릿으로 옮기는 변환 스크립트.
 *
 * 사용법:
 *   node scripts/import-winter-design.mjs <아티팩트 폴더>
 *   (<폴더>/project/winter-ja/*.dc.html 과 <폴더>/<blob id>.jpg|webp|mp4 사진을 읽음)
 *
 * 하는 일:
 *   1. 보드(PC 12장 · 휴대폰 8장)의 HTML · CSS 를 읽어 Seed 디자인 시스템에 맞춤
 *      (글꼴 Pretendard JP 하나 · 굵기 400/700 · 라운드 8 · Seed 색 변수 · 카드 그림자 제거 ·
 *       민트 채우기 위 진한 글씨 · 호버는 hover 가능한 기기만 · 카카오톡 → LINE)
 *   2. 관리자가 바꾸는 곳(식사 · 숙소 · 일정 줄 · 사진)을 입력칸으로 바꿈
 *   3. 사진을 WebP 로 줄여 public/designs/winter/ 에 저장
 *   4. 결과 파일을 씀 (손으로 고치지 말고 이 스크립트를 다시 돌릴 것)
 *      - src/components/product/designTemplates/winter/winterBoards.pc.json
 *      - src/components/product/designTemplates/winter/winterBoards.mobile.json
 *      - src/components/product/designTemplates/winter/winterFields.ts
 *      - functions/lib/winterDays.ts (검색엔진용 첫 HTML 에 넣는 일차별 글)
 *
 * 템플릿 HTML 은 .json 으로 저장한다 — 아이콘 검사(scripts/check-icon-subset.mjs)는
 * .ts/.tsx/.html 만 읽으므로, 시안의 문구가 Material Symbols 이름으로 오인되지 않는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_DIR = process.argv[2];
if (!SRC_DIR) {
    console.error('사용법: node scripts/import-winter-design.mjs <아티팩트 폴더>');
    process.exit(1);
}
const BOARD_DIR = path.join(SRC_DIR, 'project', 'winter-ja');
const OUT_TPL = path.join(ROOT, 'src/components/product/designTemplates/winter');
const OUT_IMG = path.join(ROOT, 'public/designs/winter');
const OUT_SEO = path.join(ROOT, 'functions/lib/winterDays.ts');
const IMG_URL = '/designs/winter';
const LINE_URL = 'https://line.me/ti/p/2mQyucsGcT';

/* ───────────── 보드 목록 ───────────── */

const PC = [
    { id: 'w01', file: 'Winter-1', section: '01 표지 · 특전' },
    { id: 'w02', file: 'Winter-1b', section: '02 걱정 · 고급 게르 · 전용 차량 · 식사' },
    { id: 'w03', file: 'Winter-1c', section: '03 루트 · 일정표' },
    { id: 'w04', file: 'Winter-2', section: '04 노천온천 · 어기호수' },
    { id: 'w05', file: 'Winter-3', section: '05 테를지 체험' },
    { id: 'w06', file: 'Winter-4', section: '06 밤하늘 · 숙소 · 쇼핑' },
    { id: 'w07', file: 'Winter-6', section: '07 준비물 · 주의사항 · 난이도' },
    { id: 'w08', file: 'Winter-7', section: '08 1일차', days: true },
    { id: 'w09', file: 'Winter-8', section: '09 2일차', days: true },
    { id: 'w10', file: 'Winter-9', section: '10 3일차', days: true },
    { id: 'w11', file: 'Winter-10', section: '11 4・5일차', days: true },
    { id: 'w12', file: 'Winter-11', section: '12 특별한 순간' },
];
const sec = id => PC.find(b => b.id === id).section;
const MOBILE = [
    { id: 'm1', file: 'Mobile-1', covers: [sec('w01')] },
    { id: 'm2', file: 'Mobile-1b', covers: [sec('w02')] },
    { id: 'm3', file: 'Mobile-1c', covers: [sec('w03')] },
    { id: 'm4', file: 'Mobile-2', covers: [sec('w04'), sec('w05'), sec('w06')] },
    { id: 'm5', file: 'Mobile-3', covers: [sec('w07')] },
    { id: 'm6', file: 'Mobile-4', covers: [sec('w08'), sec('w09')], days: true },
    { id: 'm7', file: 'Mobile-5', covers: [sec('w10'), sec('w11')], days: true },
    { id: 'm8', file: 'Mobile-6', covers: [sec('w12')] },
];

/** 시안의 사진 중 쓰지 않는 것 — 다른 회사 광고 · 한국어 포스터 · 워터마크 */
const EXCLUDED = new Set(['0eaf60cc', '26542470', 'd9ee26fc', '2e7f6223']);
const VIDEO_ID = '785135ab';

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
        top().children.push({ text: html.slice(i, e).replace(/-->/g, ''), parent: top() });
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
    '#E6E8E7': V('scale-color-gray-200'),
    '#EEF0EF': V('scale-color-gray-100'), '#F1F1F1': V('scale-color-gray-100'), '#F2F2F2': V('scale-color-gray-100'),
    '#F7F7F5': V('scale-color-gray-50'),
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

    const { css, keyframes } = scopeCss(cssText, board.id);
    const root = parseHtml(body);
    const boardRoot = elems(root)[0];
    const defaultSection = sectionOf(board);

    /* 일차 추적: 문서 순서대로 「N日目」 제목 · 「DAY N」 표시를 만나면 그 일차 */
    let day = 0;
    const dayInfo = [];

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
                const m = /^(\d)日目/.exec(clean(textOf(n)));
                if (m) {
                    day = Number(m[1]);
                    if (variant === 'pc') {
                        const sib = elems(n.parent);
                        const idx = sib.indexOf(n);
                        const heading = clean(textOf(n)).replace(/^(\d日目)/, '$1 ');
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
                const m = /^DAY (\d)$/.exec(clean(textOf(n)));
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
                        default: real ? `${IMG_URL}/${id.slice(0, 8)}.webp` : '',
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
                default: real ? `${IMG_URL}/${id.slice(0, 8)}.webp` : '',
            });
            delAttr(n, 'src');
            markAttr(n, 'data-wimg', key);
            photoBox(n, key);
        }
        if (t === 'video') {
            const poster = (getAttr(n, 'poster') || '').replace('/_blob/', '');
            setAttr(n, 'src', `${IMG_URL}/winter-video.mp4`);
            if (poster) { usedImages.set(poster.slice(0, 8), poster); setAttr(n, 'poster', `${IMG_URL}/${poster.slice(0, 8)}.webp`); }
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
                        label: '특전 적용 기간', type: 'text', section: sec('w01'), default: '',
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

    const html = serialize(boardRoot).replace(/\n\s*/g, '\n');
    const left = html.match(/\[[^\]<]{1,40}\]/g);
    if (left) warnings.push(`${board.file}: 대괄호 글 남음 ${left.join(' ')}`);
    if (html.includes('/_blob/')) warnings.push(`${board.file}: /_blob/ 주소 남음`);
    return { css, html, dayInfo };
}

/* ───────────── 실행 ───────────── */

fs.mkdirSync(OUT_TPL, { recursive: true });
fs.mkdirSync(OUT_IMG, { recursive: true });

const pcCounter = makeCounter();
const pcBoards = [];
const days = [];
for (const b of PC) {
    const r = convertBoard(b, 'pc', pcCounter, x => x.section);
    pcBoards.push({ id: b.id, section: b.section, css: r.css, html: r.html });
    days.push(...r.dayInfo);
}
const pcKeys = new Set(fields.keys());
const mobileCounter = makeCounter();
const mobileBoards = [];
for (const b of MOBILE) {
    const r = convertBoard(b, 'mobile', mobileCounter, x => x.covers[0]);
    mobileBoards.push({ id: b.id, covers: b.covers, css: r.css, html: r.html });
}
const mobileOnly = [...fields.keys()].filter(k => !pcKeys.has(k));
const pcOnly = [];
const mobileHtml = mobileBoards.map(b => b.html).join('');
for (const k of pcKeys) if (!mobileHtml.includes(`"${k}"`) && !mobileHtml.includes(`:${k}}}`)) pcOnly.push(k);

/* 사진 */
for (const [id8, id] of usedImages) {
    const file = blobFiles.get(id);
    if (!file) { warnings.push(`사진 파일 없음: ${id}`); continue; }
    await sharp(file).rotate().resize({ width: 1720, withoutEnlargement: true }).webp({ quality: 80 }).toFile(path.join(OUT_IMG, `${id8}.webp`));
}
const video = [...blobFiles.keys()].find(k => k.startsWith(VIDEO_ID));
if (video) fs.copyFileSync(blobFiles.get(video), path.join(OUT_IMG, 'winter-video.mp4'));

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

/* 쓰기 */
const banner = '// 자동 생성 파일 — scripts/import-winter-design.mjs 로 다시 만들 것(손으로 고치지 말 것)\n';
fs.writeFileSync(path.join(OUT_TPL, 'winterBoards.pc.json'), JSON.stringify(pcBoards));
fs.writeFileSync(path.join(OUT_TPL, 'winterBoards.mobile.json'), JSON.stringify(mobileBoards));

const fieldList = fieldOrder.map(k => fields.get(k));
// 목록은 .json 으로 — .ts 에 두면 아이콘 검사가 "key" 같은 글자를 아이콘 이름으로 오인한다
fs.writeFileSync(path.join(OUT_TPL, 'winterFields.json'), JSON.stringify({
    sectionDefs: PC.map(b => ({ id: b.section, fieldSections: [b.section], repeatable: false })),
    fields: fieldList,
}, null, 1));
fs.writeFileSync(path.join(OUT_TPL, 'winterFields.ts'), `${banner}import type { DesignSectionDef, DesignTemplateField } from '../types';
import data from './winterFields.json';

/** PC 보드 하나 = 관리자 섹션 하나 (복제하지 않음) */
export const winterSectionDefs = data.sectionDefs as DesignSectionDef[];

/** 관리자 입력칸 — 식사 · 숙소 · 일정 줄 · 사진 */
export const winterFields = data.fields as DesignTemplateField[];
`);

const defaults = Object.fromEntries(fieldList.filter(f => f.type !== 'image').map(f => [f.key, f.default ?? '']));
fs.writeFileSync(OUT_SEO, `${banner}/**
 * 겨울 디자인 템플릿(winter-central)의 일차별 글 — 상품 첫 HTML(검색엔진용 숨은 칸)에 쓴다.
 * 관리자가 입력한 값이 있으면 그 값을, 없으면 시안 기본값을 쓴다.
 */
export const WINTER_TEMPLATE_ID = 'winter-central';

export interface WinterDay {
    day: number;
    /** 이 일차가 들어 있는 템플릿 섹션 — 관리자가 섹션을 빼면 이 일차도 쓰지 않는다 */
    section: string;
    heading: string;
    subtitle: string;
    desc: string;
    keys: { lines: string | null; stay: string | null; breakfast: string | null; lunch: string | null; dinner: string | null };
}

export const WINTER_DAYS: WinterDay[] = ${JSON.stringify(days, null, 4)};

export const WINTER_DEFAULTS: Record<string, string> = ${JSON.stringify(Object.fromEntries(Object.entries(defaults).filter(([k]) => /^d\d_/.test(k))), null, 4)};
`);

/* 보고 */
const imgFields = fieldList.filter(f => f.type === 'image');
console.log(`PC 보드 ${pcBoards.length} · 휴대폰 보드 ${mobileBoards.length}`);
console.log(`입력칸 ${fieldList.length}개 (사진 ${imgFields.length} — 기본 사진 있음 ${imgFields.filter(f => f.default).length} · 빈 칸 ${imgFields.filter(f => !f.default).length})`);
console.log(`일차 ${days.map(d => d.day).join(',')}`);
console.log(`휴대폰에만 있는 칸 ${mobileOnly.length}: ${mobileOnly.join(' ')}`);
console.log(`PC 에만 있는 칸 ${pcOnly.length}: ${pcOnly.join(' ')}`);
console.log(`사진 파일 ${usedImages.size} · JSON ${(fs.statSync(path.join(OUT_TPL, 'winterBoards.pc.json')).size / 1024).toFixed(0)}KB / ${(fs.statSync(path.join(OUT_TPL, 'winterBoards.mobile.json')).size / 1024).toFixed(0)}KB`);
if (unknownHex.size) console.log(`모르는 색: ${[...unknownHex].join(' ')}`);
for (const w of warnings) console.log(`⚠ ${w}`);
