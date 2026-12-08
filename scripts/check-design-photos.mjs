// 시안 사진 누락 검사
// 시안 템플릿(boards/ · functions/lib/designScenes · designDays)이 가리키는 사진(/api/images/designs/…)이
// 모두 운영 R2 에 올라가 있는지 — scripts/designs/r2-uploaded.json(사이트 주소에서 받아지는 것을 확인한 것만 적힘)과 맞춰 본다.
// 사진을 올리기 전에 코드가 먼저 배포되면 고객 화면 · 관리자 화면에서 사진이 깨져 보이므로, 빠진 것이 있으면 빌드를 멈춘다.
//
// 사용법:  node scripts/check-design-photos.mjs   (빠진 사진이 있으면 종료 코드 1)
// 고치는 법: 사이트를 운영하는 Cloudflare 계정으로 npx wrangler login 한 뒤
//            node scripts/import-design.mjs <이름> <아티팩트 폴더>  (--no-upload 없이)

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const DIRS = ['src/components/product/designTemplates/boards', 'functions/lib/designScenes', 'functions/lib/designDays'];
const manifestPath = path.join(root, 'scripts/designs/r2-uploaded.json');
const uploaded = new Set(Object.keys(existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {}));

const files = [];
const walk = (dir) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
        const full = path.join(dir, name);
        if (statSync(full).isDirectory()) walk(full);
        else if (/\.(json|ts|tsx)$/.test(name)) files.push(full);
    }
};
DIRS.forEach((d) => walk(path.join(root, d)));

/** 사진 열쇠 → 그 사진을 쓰는 파일 */
const missing = new Map();
let total = 0;
for (const file of files) {
    const keys = new Set([...readFileSync(file, 'utf8').matchAll(/\/api\/images\/(designs\/[\w-]+\/[\w.-]+\.(?:webp|jpg|jpeg|png|avif))/g)].map((m) => m[1]));
    total += keys.size;
    for (const key of keys) {
        if (uploaded.has(key)) continue;
        if (!missing.has(key)) missing.set(key, path.relative(root, file).replace(/\\/g, '/'));
    }
}

if (missing.size) {
    console.error(`시안 사진 ${missing.size}장이 운영 R2 에 없습니다(scripts/designs/r2-uploaded.json 에 없음) — 이대로 배포하면 사진이 깨져 보입니다.`);
    for (const [key, file] of [...missing].slice(0, 20)) console.error(`  ${key}  ← ${file}`);
    if (missing.size > 20) console.error(`  … 외 ${missing.size - 20}장`);
    console.error('고치는 법: 사이트 운영 Cloudflare 계정으로 npx wrangler login → node scripts/import-design.mjs <이름> <아티팩트 폴더>');
    process.exit(1);
}
console.log(`시안 사진 검사 통과: 파일 ${files.length}개 · 사진 참조 ${total}건 모두 운영 R2 에 있음`);
