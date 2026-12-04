// 라우트 목록 동기화 검사
// functions/lib/appRoutes.json(서버가 404 를 판단하는 목록)이 src/App.tsx 의 <Route path="…"> 와 같은지 확인한다.
// 다르면 새 화면이 운영에서 404 로 응답하거나, 지운 화면이 200 으로 남는다.
//
// 사용법:  node scripts/check-app-routes.mjs        (다르면 종료 코드 1)
//          node scripts/check-app-routes.mjs --write (App.tsx 기준으로 appRoutes.json 다시 쓰기)

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const app = readFileSync(`${root}src/App.tsx`, 'utf8');
const jsonPath = `${root}functions/lib/appRoutes.json`;

// "*"(화면 없는 주소 → NotFound)는 목록에 넣지 않는다 — 서버는 그런 주소를 404 로 응답한다.
const fromApp = [...new Set([...app.matchAll(/<Route\s+path="([^"]+)"/g)].map((m) => m[1]))].filter((p) => p !== '*').sort();

if (process.argv.includes('--write')) {
    writeFileSync(jsonPath, JSON.stringify(fromApp, null, 2).replace(/\n/g, '\r\n') + '\r\n');
    console.log(`appRoutes.json 갱신: ${fromApp.length}개`);
    process.exit(0);
}

const listed = JSON.parse(readFileSync(jsonPath, 'utf8'));
const missing = fromApp.filter((p) => !listed.includes(p));
const extra = listed.filter((p) => !fromApp.includes(p));

if (missing.length || extra.length) {
    if (missing.length) console.error('appRoutes.json 에 없는 App.tsx 라우트:', missing.join(', '));
    if (extra.length) console.error('App.tsx 에 없는데 appRoutes.json 에 남은 라우트:', extra.join(', '));
    console.error('→ node scripts/check-app-routes.mjs --write 로 맞춘 뒤 커밋하세요.');
    process.exit(1);
}
console.log(`라우트 목록 일치 (${fromApp.length}개)`);
