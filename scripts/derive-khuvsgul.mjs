// 「홉스굴 공통 상세페이지」 보드 — 중앙몽골 공통 시안(boards/centralcommon)의 글 · 사진만 홉스굴로 바꿔 만든다(배치 · CSS 는 그대로).
//   boards/khuvsgul/pc.json · mobile.json · fields.json   : 풀패키지(고급 게르) — khuvsgul-signature
//   boards/khuvsgul/standard.json · standardPhotos.ts     : 실속형(일반 게르)에서 달라지는 02 보드 · 게르 사진 — khuvsgul-standard
// 중앙몽골 시안을 다시 가져온 뒤(import-design.mjs centralcommon) 이 스크립트 → extract-route-assets.mjs 순서로 다시 돌릴 것:
//   node scripts/derive-khuvsgul.mjs && node scripts/extract-route-assets.mjs
// 바꿀 글을 시안에서 찾지 못하면 멈춘다(중앙몽골 글이 홉스굴 상품에 남지 않게).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const boards = join(dirname(fileURLToPath(import.meta.url)), '..', 'src/components/product/designTemplates/boards');
const read = (f) => JSON.parse(readFileSync(join(boards, 'centralcommon', f), 'utf8'));
const out = join(boards, 'khuvsgul');
mkdirSync(out, { recursive: true });

const P = '/img/khuvsgul/';
const R2 = '/api/images/designs/';
/** 사진 칸 → [사진, 대체 글(고객 화면 alt)] */
const PHOTOS = {
    img_fe1bbe2f: [`${P}cover-lake.webp`, 'フブスグル湖を見下ろす草原'],
    img_10bb7083: [`${P}cover2-milkyway.webp`, 'ゲルの上に広がる天の川'],
    img_354cf38f: [`${P}pt-boat.webp`, '湖上のボート'],
    img_6333b017: [`${P}pt-riding.webp`, '湖畔の乗馬'],
    img_c4470edb: [`${P}pt-reindeer.webp`, 'トナカイと暮らす遊牧民'],
    ph_e07b46cb: [`${P}pt-kayak.webp`, '澄んだ湖でカヤック'],
    img_02857956: [`${R2}central/0fac048a-b37c8e7c.webp`, '湖畔のキャンプファイヤー'],
    img_97672b92: [`${P}milkyway-ger-wide.webp`, 'ゲルの上に立ちのぼる天の川'],
    img_66793730: [`${P}route-lake.webp`, '森に抱かれたフブスグル湖'],
    img_49e765ee: [`${P}m-shore.webp`, '青空の下のフブスグル湖'],
    img_53bb1773: [`${P}m-tsaatan.webp`, 'トナカイと暮らす遊牧民の夫婦'],
    img_6e564b41: [`${P}m-meadow.webp`, '湖畔の草原'],
    img_868bafa0: [`${P}m-boat.webp`, '湖を走るボート'],
    img_ab6421c9: [`${P}m-reindeer.webp`, '湖畔でくつろぐトナカイ'],
};
/** 하이라이트 칸의 글(사진 alt 와 같은 글이 사진 아래에도 있음) */
const POINTS = ['img_354cf38f', 'img_6333b017', 'img_c4470edb', 'ph_e07b46cb', 'img_02857956'];
const STOPS = [
    ['ウランバートル', 'チンギス・ハーン国際空港でガイドと合流し、4つ星ホテルでゆっくりお休みください。'],
    ['エルデネト', '草原の道を北へ走り、銅山とともに育った街エルデネトを目指します。'],
    ['フブスグル湖', '湖上のボートとカヤック、湖畔の乗馬、トナカイと暮らす遊牧民との出会いを楽しみます。'],
    ['テレルジ国立公園', '騎馬像と亀岩を訪ね、ホルホグの夕食と満天の星空で一日を締めくくります。'],
    ['チンギス・ハーン国際空港', '朝食後に空港へ移動し、旅を締めくくります。'],
];

/** 정확히 n 번 나와야 함 */
function swap(html, from, to, where, n = 1) {
    const parts = html.split(from);
    if (parts.length - 1 !== n) throw new Error(`${where}: 「${from.slice(0, 60)}」 이 ${parts.length - 1}번(예상 ${n}번) — 시안 글이 바뀜`);
    return parts.join(to);
}
function photos(html, where) {
    return html.replace(/<img data-wimg="([^"]+)"([^>]*?) alt="([^"]*)"/g, (m, key, mid, alt) => {
        const p = PHOTOS[key];
        return p ? `<img data-wimg="${key}"${mid} alt="${p[1]}"` : m;
    });
}

const NAME = 'フブスグル湖と<br>大自然ツアー';
function common(b, i, mobile) {
    const w = b.id;
    let h = b.html;
    if (i === 0) {
        h = swap(h, 'MILKY WAY SUMMER ADVENTURE', 'MILKY WAY KHUVSGUL ADVENTURE', w);
        h = swap(h, '{{pn:銀河砂漠＆温泉<br>満喫ツアー}}', `{{pn:${NAME}}}`, w);
        h = swap(h, '§4泊5日§', '§6泊7日§', w);
        h = swap(h, '私たちのグループだけで出かける、モンゴリア銀河の夏旅', 'ご一行だけで出かける、モンゴル北部の湖の旅', w);
    }
    if (i === 1) {
        h = swap(h, '>3・4日目<', '>ゲルキャンプ<', w);
        h = swap(h, '※2日目のツェンヘル温泉は高級ゲルのないエリアのため、一般ゲルまたは木造ハウスでのご宿泊となります。', '※エルデネトは市街地のため、市内のホテルでのご宿泊となります。', w);
        h = swap(h, '{{pn:銀河砂漠＆温泉<br>満喫ツアー}}', `{{pn:${NAME}}}`, w);
        h = swap(h, '§4泊5日§', '§6泊7日§', w);
        h = swap(h, '天然温泉・砂漠・草原を一度に楽しむ、充実のモンゴル旅行コース', '湖と森と草原をめぐる、モンゴル北部の大自然コース', w);
        h = swap(h, 'ウランバートル ＋ ツェンヘル温泉 ＋', 'ウランバートル ＋ エルデネト ＋', w);
        h = swap(h, 'ミニゴビ砂漠 ＋ テレルジ国立公園', 'フブスグル湖 ＋ テレルジ国立公園', w);
        const from = h.indexOf('旅程のハイライト');
        for (const key of POINTS) {
            const old = h.match(new RegExp(`data-wimg="${key}"[^>]*? alt="([^"]*)"`))[1];
            const at = h.indexOf(`>${old}<`, from);
            if (at < 0) throw new Error(`${w}: 하이라이트 「${old}」 글을 찾지 못함`);
            h = `${h.slice(0, at)}>${PHOTOS[key][1]}<${h.slice(at + old.length + 2)}`;
        }
    }
    if (i === 2) {
        h = swap(h, 'NEW SUMMER ROUTE', 'KHUVSGUL ROUTE', w);
        h = swap(h, '温泉から砂漠まで、<br>銀河砂漠＆温泉満喫ツアー', '草原の道を北へ、<br>青いフブスグル湖へ', w);
        h = mobile
            ? swap(h, '森に湧く天然温泉から、<br>砂漠のラクダ乗り、草原の乗馬まで。<br>ツェンヘル温泉・ミニゴビ砂漠・テレルジを<br>5日間でめぐります。', '湖上のボートに湖畔の乗馬、<br>トナカイと暮らす人々との出会い。<br>エルデネト・フブスグル湖・テレルジを<br>めぐります。', w)
            : swap(h, '森に湧く天然温泉から、砂漠のラクダ乗り、草原の乗馬まで。<br>ツェンヘル温泉・ミニゴビ砂漠・テレルジを、5日間でめぐります。', '湖上のボートに湖畔の乗馬、トナカイと暮らす人々との出会い。<br>エルデネト・フブスグル湖・テレルジをめぐります。', w);
        // 시안 지도는 중앙몽골 경로라 뺀다 — 상품에서는 일정 탭 일차로 지도를 새로 그린다(registry 의 autoRoute)
        h = h.replace(/<svg[\s\S]*?<\/svg>/, '');
        let k = 0;
        h = h.replace(/(class="stop-num"[^>]*>[^<]*<\/div>\s*<div[^>]*><div[^>]*>)[^<]*(<\/div><div[^>]*>)[\s\S]*?(<\/div><\/div><\/div>)/g, (_, a, c, d) => { const s = STOPS[k++]; return `${a}${s[0]}${c}${s[1]}${d}`; });
        if (k !== STOPS.length) throw new Error(`${w}: 경유지 ${k}곳`);
    }
    return { ...b, html: photos(h, w) };
}

/** 실속형 02 보드 — 고급 게르 · 온수 샤워 · 수세식 화장실 약속을 빼고 일반 게르로 */
function standard(b) {
    const w = `${b.id}(standard)`;
    let h = b.html;
    // 「お湯が出ない」 · 「くみ取り式」 걱정 줄(고급 게르로 답하는 줄)은 뺌
    const rows = h.split('<div class="worry-row"');
    const drop = rows.filter((r, i) => i > 0 && (r.includes('お湯が出ないって') || r.includes('くみ取り式')));
    if (drop.length !== 2) throw new Error(`${w}: 걱정 줄 ${drop.length}개`);
    const last = rows.at(-1);
    const close = last.indexOf('</div>\n</div>\n') + '</div>\n</div>\n'.length;
    const tail = drop.includes(last) ? last.slice(close) : '';
    h = rows.filter((r) => !drop.includes(r)).join('<div class="worry-row"') + tail;
    h = swap(h, '旅行者キャンプでも、追加料金なしで', '旅行者キャンプで味わう', w);
    h = swap(h, '高級ゲルに宿泊', '伝統のゲル泊', w);
    h = swap(h, '旅行者キャンプの高級ゲル', '旅行者キャンプの一般ゲル', w);
    h = swap(h, '一般的なゲルよりも設備が充実した、快適な新型ゲルです。', '遊牧民の暮らしを感じられる、伝統的なつくりのゲルです。<br>シャワーとトイレは、キャンプの共用施設をご利用いただきます。', w);
    h = swap(h, '← 高級ゲルに戻る', '← ゲルに戻る', w);
    // 첫 번째 칸(게르)의 표시만 — 뒤쪽 호텔 칸은 그대로
    const cut = h.indexOf('伝統的なつくりのゲル');
    let g = h.slice(0, cut);
    g = swap(g, '<div>温水シャワー</div>', '<div>シャワー</div>', w);
    g = swap(g, '<div>洋式トイレ</div>', '<div>トイレ</div>', w);
    g = swap(g, '（ゲル内）', '（キャンプ共用）', w, 2);
    h = g + h.slice(cut);
    for (const [key, [, alt]] of Object.entries(STANDARD_PHOTOS)) {
        h = h.replace(new RegExp(`(data-wimg="${key}"[^>]*? alt=")[^"]*"`), `$1${alt}"`);
    }
    for (const bad of ['高級ゲル', '洋式トイレ']) if (h.includes(bad)) throw new Error(`${w}: 「${bad}」 이 남음`);
    return { ...b, html: h };
}
const STANDARD_PHOTOS = {
    img_b0a95fa2: ['/api/images/hotels/1785911953632_6t9qga3ej.webp', '一般ゲルの室内'],
    img_c111f084: ['/api/images/hotels/1785911953635_gyzloy75x.webp', 'ストーブのある一般ゲルの室内'],
    img_fdea1dd4: ['/api/images/hotels/1785911953632_uv51987wu.webp', '一般ゲルの外観'],
    img_27887da1: [`${R2}central/ec8ba954-4f9efe68.webp`, '草原のゲルキャンプ'],
};

const pc = read('pc.json').map((b, i) => common(b, i, false));
const mobile = read('mobile.json').map((b, i) => common(b, i, true));
// 중앙몽골에만 맞는 글이 남지 않았는지
for (const b of [...pc, ...mobile]) for (const bad of ['ツェンヘル', '砂漠', '温泉', 'ラクダ乗り', 'サンドボード', '砂丘']) if (b.html.includes(bad)) throw new Error(`${b.id}: 「${bad}」 이 남음`);

const f = read('fields.json');
const fields = f.fields.map((x) => (PHOTOS[x.key] ? { ...x, label: `사진 — ${PHOTOS[x.key][1]}`, default: PHOTOS[x.key][0] } : x));
const json = (name, v) => writeFileSync(join(out, name), JSON.stringify(v, null, name === 'fields.json' ? 1 : undefined) + '\n');
json('pc.json', pc);
json('mobile.json', mobile);
json('fields.json', { ...f, fields });
json('standard.json', {
    pc: standard(pc[1]),
    mobile: standard(mobile[1]),
});
// 실속형 게르 사진 기본값 — 목록(registry)이 바로 읽으므로 큰 보드 JSON 과 따로
writeFileSync(join(out, 'standardPhotos.ts'), `/** 홉스굴 실속형(일반 게르) 사진 기본값 — scripts/derive-khuvsgul.mjs 가 씀(손으로 고치지 말 것) */
export const KHUVSGUL_STANDARD_PHOTOS: Record<string, string> = ${JSON.stringify(Object.fromEntries(Object.entries(STANDARD_PHOTOS).map(([k, v]) => [k, v[0]])), null, 4)};
`);
console.log(`썼습니다: boards/khuvsgul — PC ${pc.length} · 휴대폰 ${mobile.length} · 실속형 02 보드`);
