import { DEMO_SCHEMA } from './demoSchema';
import { onRequest } from '../functions/api/[[route]]';
/* 미리보기 전용 — 절대 병합하지 않는다. /api 를 브라우저 안의 가짜 데이터로 바꿔서 실제 예약 · 메일에 닿지 않게 한다. 이름은 모두 지어낸 것 */
import { SAMPLE_DAYS, SAMPLE_HOTELS, SAMPLE_SPOTS } from './components/trip-doc/devSample';
const DAY = 86400000; const now = Date.now();
const iso = (off: number, h = 3) => new Date(Math.floor(now / DAY) * DAY + off * DAY + h * 3600000).toISOString();
const day = (off: number) => iso(off).slice(0, 10);
const sql = (off: number) => iso(off).slice(0, 19).replace('T', ' ');
type Row = Record<string, any>;
const P = [['prod-a', '銀河の大自然満喫ツアー', 'central'], ['prod-b', 'ゴビ砂漠 感動の7日間', 'gobi'], ['prod-c', 'フブスグル湖と草原の旅', 'khuvsgul'], ['prod-d', '草原の乗馬ツアー', 'riding']];
const names = ['見本 花子', '試験 太郎', '例文 さくら', '仮名 一郎', '見本 由美', '試験 健', '例文 まり', '仮名 葵', '見本 翔', '試験 奈々', '例文 大輔', '仮名 美咲', '見本 直樹', '試験 恵'];
const hotels: Row[] = SAMPLE_HOTELS as any; const spots: Row[] = SAMPLE_SPOTS as any;
const docOf = (n: number) => ({ name: P[0][1], description: '', days: (SAMPLE_DAYS as any[]).slice(0, n), documentSettings: undefined });
const mk = (i: number, status: string, start: number, nights: number, people: number, total: number, extra: Row = {}): Row => ({
    id: `demo-r${i}`, reservationNumber: `MN${100 + i}`, type: 'product', productId: P[i % 4][0], productName: P[i % 4][1], customerName: names[i % names.length],
    startDate: day(start), endDate: day(start + nights), createdAt: sql(-i * 9), status, travelers: people, totalPeople: people, totalPrice: total, depositAmount: 20000, balanceAmount: total - 20000,
    depositStatus: status === 'pending_payment' ? 'unpaid' : 'paid', balanceStatus: 'unpaid', phone: `080-0000-${String(1001 + i)}`, email: 'name@example.com', notes: '', source: i % 3 ? null : 'line',
    history: [{ timestamp: iso(-i * 9), type: 'created', description: '예약 접수' }], ...extra,
});
const reservations: Row[] = [
    mk(0, 'pending_payment', 122, 3, 3, 312000, { notes: 'ローマ字氏名: MIHON HANAKO\nご要望: 到着が深夜2時ごろになります。空港まで迎えに来てもらえますか？\n星空をゆっくり見たいです。' }),
    mk(1, 'confirmed', 18, 4, 2, 296000, {
        documentContent: docOf(5), itineraryUrl: 'x', assignedGuide: { id: 'g1', name: '바트 (예시)', phone: '9900-0000' },
        dailyAccommodations: [{ day: 1, accommodation: { name: hotels[0].name_kr, images: hotels[0].images, location: hotels[0].address, bookingStatus: 'Баталгаажсан', roomCount: 1 } }, { day: 2, accommodation: { name: hotels[1].name_kr, images: hotels[1].images, bookingStatus: 'Имэйл илгээсэн' } }],
        contractData: { travelers: [{ passportName: 'SHIKEN TARO', name: '試験 太郎', birthdate: '1990-01-01', gender: '男性', phone: '080-0000-0000' }, { passportName: 'SHIKEN HANA', name: '試験 花', birthdate: '1992-02-02', gender: '女性' }], arrival: { flight: 'OM502', date: day(18), time: '13:40' }, departure: { flight: 'OM501', date: day(22), time: '07:45' }, agreement: { agreed: true, agreedAt: iso(-3), name: '試験 太郎' } },
        history: [{ timestamp: iso(-9), type: 'created', description: '예약 접수' }, { timestamp: iso(-8), date: iso(-8), type: 'payment_confirmed', description: 'PayPal 입금 확인' }, { timestamp: iso(-5), type: 'admin_memo', description: '창가 자리 요청, 땅콩 알레르기 있음' }, { timestamp: iso(-4), type: 'email', description: '確定日程表をお客様へ送信しました。' }, { timestamp: iso(-3), type: 'contract_submitted', description: '契約書のご記入が完了しました。' }],
    }),
    mk(2, 'paid', 40, 5, 4, 560000, { documentContent: docOf(6) }), mk(3, 'confirmed', 25, 6, 2, 420000), mk(4, 'confirmed', 60, 4, 6, 780000, { contractUrl: 'x', history: [{ timestamp: iso(-20), type: 'email', description: '海外旅行契約書をお客様へ送信しました。' }] }),
    mk(5, 'completed', -20, 5, 3, 330000, { depositStatus: 'paid', balanceStatus: 'paid' }), mk(6, 'cancelled', 33, 3, 2, 210000), mk(7, 'confirmed', 5, 3, 2, 198000), mk(8, 'reservation_requested', 90, 5, 5, 640000),
    mk(30, 'confirmed', -9, 4, 2, 250000, { createdAt: sql(-70) }),
    ...Array.from({ length: 16 }, (_, k) => mk(9 + k, k % 5 === 4 ? 'cancelled' : 'completed', -40 - k * 9, 4, 2 + (k % 4), 200000 + k * 21000, { balanceStatus: 'paid' })),
];
const mq = (i: number, status: string, extra: Row = {}): Row => ({ id: `demo-q${i}`, quoteNumber: `MN${140 + i}`, type: 'personal', name: names[(13 - i) % 14], destination: ['ゴビ砂漠, 乗馬・トレッキング', 'フブスグル湖', 'テレルジ国立公園', 'カラコルム'][i % 4], headcount: '大人2名', period: `${day(58)} ~ ${day(65)}`, createdAt: sql(-i * 3), updatedAt: sql(-i * 3), status, phone: `080-0000-${String(2001 + i)}`, email: `q${i}@example.com`, travelTypes: ['友だち旅行', '写真・天の川', '乗馬・アクティビティ'], accommodations: ['ゲル: スタンダードツーリストゲル'], vehicle: 'こだわらない', budget: '', additionalRequest: '乗馬と星空がみたいです。\n【航空券】未発券', tracking: null, ...extra });
const quotes: Row[] = [
    mq(0, 'new'), mq(1, 'processing', { documentContent: docOf(5) }),
    mq(2, 'answered', { confirmedPrice: 340000, deposit: 20000, confirmedStartDate: day(58), confirmedEndDate: day(62), documentContent: docOf(5), tracking: { sentAt: sql(-7), firstViewedAt: null, lastViewedAt: null, viewCount: 0 }, updatedAt: sql(-7) }),
    mq(3, 'answered', { email: 'q2@example.com', confirmedPrice: 280000, deposit: 20000, documentContent: docOf(4), tracking: { sentAt: sql(-6), sendFailedAt: sql(-6), sendError: 'invalid recipient', firstViewedAt: null, lastViewedAt: null, viewCount: 0 } }),
    mq(4, 'new', { email: 'dup@example.com', phone: '080-0000-7777' }), mq(5, 'new', { email: 'dup@example.com', phone: '080-0000-7777', additionalRequest: '重複の要望' }),
];
const products = P.map(([id, name, category], i) => ({ id, name, category, price: 104000 + i * 9000, status: 'active', mainImages: spots[i]?.images || [], thumbnail: spots[i]?.images?.[0], pricingOptions: [{ people: 2, pricePerPerson: 148000 }], included: ['全日程宿泊', '全日程食事付き', '観光地入場料'], excluded: ['国際線航空券', '個人的費用'],
    itineraryBlocks: (SAMPLE_DAYS as any[]).slice(0, 4 + i).flatMap((d) => [{ id: `d${d.day}`, type: 'dayInfo', content: { day: d.day, title: d.title, description: '', meals: d.meals || {}, accommodation: d.accommodation?.name, accommodationImages: d.accommodation?.images } }, ...d.activities.map((a: any, k: number) => ({ id: `t${d.day}${k}`, type: 'timeline', content: { title: a.title, description: a.description, images: a.images } }))]) }));
const guides = [{ id: 'g1', name: '바트 (예시)', phone: '9900-0000', languages: ['일본어', '몽골어'], jlpt_level: 'N1', guide_role: 'guide_driver', has_vehicle: 1, vehicle_model: 'Delica', vehicle_seats: 7 }, { id: 'g2', name: '사라 (예시)', phone: '9911-0000', languages: ['일본어'], jlpt_level: 'N2', guide_role: 'guide', has_vehicle: 0 }, { id: 'g3', name: '투야 (예시)', phone: '9922-0000', languages: ['일본어', '영어'], guide_role: 'guide', has_vehicle: 0 }];

/* ── 브라우저 안의 서버 — 사이트의 실제 서버 코드(functions/api)를 가짜 DB(sql.js) 위에서 그대로 돌린다. 메일 · PayPal 은 기록만 한다 ── */
const W = window as any; const real = window.fetch.bind(window);
type Log = { mails: Row[]; paypal: Row[]; dialogs: string[]; clip: string[]; opened: string[]; files: Row[]; errors: string[]; calls: string[] };
const log: Log = { mails: [], paypal: [], dialogs: [], clip: [], opened: [], files: [], errors: [], calls: [] };
let db: any; let SQL: any;
const toSql = (v: any) => { if (v === undefined) throw new Error("D1_TYPE_ERROR: Type 'undefined' not supported for value 'undefined'"); return typeof v === 'boolean' ? (v ? 1 : 0) : v; };
const save = () => { try { let s = ''; const b: Uint8Array = db.export(); for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); sessionStorage.setItem('demoDb', btoa(s)); } catch (e) { console.warn('demo db not kept', e); } };
let saveT = 0; const saveSoon = () => { clearTimeout(saveT); saveT = window.setTimeout(save, 60); };
class Stmt {
    q: string; a: any[]; constructor(q: string, a: any[] = []) { this.q = q; this.a = a; }
    bind(...a: any[]) { return new Stmt(this.q, a.map(toSql)); }
    rows(asArray = false) { let st: any; try { st = db.prepare(this.q); st.bind(this.a); const out: any[] = []; const cols = st.getColumnNames(); while (st.step()) { const v = st.get(); out.push(asArray ? v : Object.fromEntries(cols.map((c: string, i: number) => [c, v[i]]))); } return out; } catch (e: any) { throw new Error(`D1_ERROR: ${e?.message || e}: SQLITE_ERROR`); } finally { st?.free(); if (!/^\s*(select|with|pragma)/i.test(this.q)) saveSoon(); } }
    async all() { const results = this.rows(); return { results, success: true, meta: { changes: db.getRowsModified() } }; }
    async run() { return this.all(); }
    async raw(o?: any) { return o?.columnNames ? [[], ...this.rows(true)] : this.rows(true); }
    async first(c?: string) { const r = this.rows()[0]; return r ? (c ? r[c] : r) : null; }
}
const D1 = { prepare: (q: string) => new Stmt(q), batch: async (l: Stmt[]) => { db.run('BEGIN'); try { const r = []; for (const x of l) r.push(await x.all()); db.run('COMMIT'); return r; } catch (e) { db.run('ROLLBACK'); throw e; } }, exec: async (q: string) => { db.exec(q); } };
const bucket = new Map<string, any>();
const R2 = { put: async (k: string, v: any, o: any) => { bucket.set(k, { v, o }); return { key: k }; }, get: async (k: string) => { const x = bucket.get(k); return x ? { body: x.v, httpMetadata: x.o?.httpMetadata || {}, httpEtag: '"x"', writeHttpMetadata() { /**/ }, arrayBuffer: async () => x.v } : null; }, delete: async (k: string) => { bucket.delete(k); }, head: async (k: string) => bucket.get(k) || null };
const env = { DB: D1, BUCKET: R2, RESEND_API_KEY: 'demo', ADMIN_EMAIL: 'admin@example.com', ENVIRONMENT: 'production', PAYPAL_CLIENT_ID: 'demo', PAYPAL_SECRET_KEY: 'demo', PAYPAL_BUSINESS_EMAIL: 'shop@example.com', PAYPAL_ENVIRONMENT: 'sandbox', GOOGLE_CLIENT_ID: 'x', GOOGLE_CLIENT_SECRET: 'x' };
const SNAKE = (k: string) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const put = (table: string, row: Row) => { const cols = db.exec(`PRAGMA table_info(${table})`)[0].values.map((v: any) => v[1]); const e = Object.entries(row).map(([k, v]) => [SNAKE(k), v] as const).filter(([k, v]) => cols.includes(k) && v !== undefined); db.run(`INSERT INTO ${table} (${e.map(([k]) => k).join(',')}) VALUES (${e.map(() => '?').join(',')})`, e.map(([, v]) => (v !== null && typeof v === 'object' ? JSON.stringify(v) : v as any))); };
const seed = () => {
    db = new SQL.Database(); db.exec(DEMO_SCHEMA);
    put('users', { id: 'admin1', name: '강토', email: 'admin@example.com', role: 'admin' }); put('users', { id: 'cust1', name: '見本 花子', email: 'name@example.com', role: 'user' });
    put('sessions', { id: 'demoadmin', userId: 'admin1', expiresAt: Math.floor(now / 1000) + 86400 * 25 }); put('sessions', { id: 'democust', userId: 'cust1', expiresAt: Math.floor(now / 1000) + 86400 * 25 });
    for (const r of reservations) put('reservations', { ...r, customerEmail: r.email, customerPhone: r.phone, userId: r.id === 'demo-r0' ? 'cust1' : null, itineraryUrl: r.itineraryUrl ? 'x' : null });
    for (const q of quotes) { put('quotes', q); put('quote_tracking', { quoteId: q.id, quoteNumber: q.quoteNumber, sentAt: q.tracking?.sentAt || null, sendFailedAt: q.tracking?.sendFailedAt || null, sendError: q.tracking?.sendError || null }); }
    for (const p of products) put('products', { ...p, images: p.mainImages }); for (const h of hotels) put('hotels', { ...h }); for (const x of spots) put('tourist_spots', { ...x }); for (const g of guides) put('guides', { ...g });
    put('itinerary_templates', { id: 't1', name: '중앙몽골 4일', description: '', days: (SAMPLE_DAYS as any[]).slice(0, 4) });
    put('inquiries', { id: 'i1', name: '例文 質問', email: 'ask@example.com', kind: 'general', message: '質問です', status: 'new' });
    // 정산 단가표 — 금액은 모두 지어낸 것
    const rate = (id: string, cat: string, name: string, price: number, x: Row = {}) => ({ id, cat, name, label: name, price, keywords: [], active: true, ...x });
    put('settings', { key: 'private_settle_rates', value: JSON.stringify({ fuelPerLiter: 0, yenRate: 0, updatedAt: iso(-1), updatedBy: 'Admin', history: [], items: [
        rate('m1', 'meal', 'Хорхог', 1, { mode: 'auto', region: 'all', noRc: true }), rate('t1', 'entry', 'Тэрэлж тасалбар', 11000, { region: 'te' }), rate('t2', 'entry', 'Цонжин болдог хөшөө', 22000, { staff: true, region: 'te', noRc: true }),
        rate('a1', 'activity', 'Морь', 33000, { region: 'te', noRc: true }), rate('a2', 'activity', 'Тэмээ', 33000, { region: 'el', noRc: true }),
        rate('s1', 'staff', 'Гажо', 220000, { noRc: true, role: 'guide_driver' }), rate('s2', 'staff', 'Жолооч', 110000, { noRc: true, role: 'driver' }), rate('s3', 'staff', 'Хөтөч', 120000, { noRc: true, role: 'guide' }),
    ] }) });
    put('settings', { key: 'private_admin_mail_failures', value: JSON.stringify([{ at: iso(-1), kind: '새 예약', subject: '시험 알림', error: 'test' }]) });
    save();
};
const json = (b: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json', ...headers } });
const ready = (async () => {
    await new Promise<void>((ok, no) => { const el = document.createElement('script'); el.src = '/demo/sql-wasm-browser.js'; el.onload = () => ok(); el.onerror = no; document.head.appendChild(el); });
    SQL = await W.initSqlJs({ locateFile: () => '/demo/sql-wasm-browser.wasm' });
    const kept = new URLSearchParams(location.search).has('fresh') ? null : sessionStorage.getItem('demoDb');
    if (kept) { const s = atob(kept); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i += 1) b[i] = s.charCodeAt(i); db = new SQL.Database(b); } else seed();
})();
const failNext = { mail: false, api: '' };
const invoices = new Map<string, any>();
const outside = async (url: URL, init?: RequestInit): Promise<Response | null> => {
    const body = (() => { try { return JSON.parse(String(init?.body)); } catch { return {}; } })();
    if (url.hostname === 'api.resend.com') { if (failNext.mail) { failNext.mail = false; return json({ message: 'API key is invalid' }, 401); } log.mails.push(body); return json({ id: 'demo' }); }
    if (/paypal\.com$/.test(url.hostname)) {
        if (url.pathname.endsWith('/token')) return json({ access_token: 't' });
        if (url.pathname.endsWith('/send')) { const id = url.pathname.split('/').slice(-2)[0]; return json({ href: `https://www.sandbox.paypal.com/invoice/p/#${id}` }); }
        if ((init?.method || 'GET') === 'GET') { const inv = invoices.get(url.pathname.split('/').pop()!); return json({ amount: { value: inv?.items?.[0]?.unit_amount?.value } }); }
        if ((init?.method || 'GET') === 'POST') { const id = `INV2-DEMO-${invoices.size + 1}`; invoices.set(id, body); log.paypal.push(body); return json({ id }, 201, { Location: `https://x/${id}` }); }
    }
    return null;
};
const role = () => sessionStorage.getItem('demoAs') || 'admin';
{ const as = new URLSearchParams(location.search).get('as'); if (as) sessionStorage.setItem('demoAs', as); }
window.fetch = async (input: any, init?: RequestInit) => {
    const url = new URL(typeof input === 'string' ? input : input.url || String(input), location.href);
    if (url.origin !== location.origin) return (await outside(url, init)) || real(input, init);
    if (!url.pathname.startsWith('/api/')) return real(input, init);
    await ready;
    const method = (init?.method || 'GET').toUpperCase();
    if (method !== 'GET') log.calls.push(`${method} ${url.pathname} ${typeof init?.body === 'string' ? init.body.slice(0, 300) : ''}`);
    if (failNext.api && `${method} ${url.pathname}`.startsWith(failNext.api)) { failNext.api = ''; return json({ error: '시험용 저장 실패' }, 500); }
    const headers = new Headers(init?.headers); const sid = { admin: 'demoadmin', customer: 'democust' }[role()]; if (sid) headers.set('Cookie', `auth_session=${sid}`); headers.set('Host', 'mongolryokou.com');
    const src = new Response(method === 'GET' ? null : (init?.body as any));
    if (init?.body instanceof FormData) headers.set('Content-Type', src.headers.get('Content-Type') || '');
    const target = new URL(url.pathname + url.search, 'https://mongolryokou.com').href;
    const request: any = { method, url: target, headers, body: src.body, json: () => src.json(), text: () => src.text(), arrayBuffer: () => src.arrayBuffer(), formData: () => src.formData(), blob: () => src.blob(), clone() { return this; } };
    const waits: Promise<unknown>[] = [];
    const res: Response = await (onRequest as any)({ request, env, params: {}, data: {}, functionPath: '', waitUntil: (p: Promise<unknown>) => { waits.push(Promise.resolve(p).catch(() => { /**/ })); }, passThroughOnException() { /**/ }, next: async () => new Response('', { status: 404 }) });
    if (res.status >= 400) log.errors.push(`${method} ${url.pathname} → ${res.status} ${(await res.clone().text()).slice(0, 200)}`);
    void Promise.all(waits);
    return res;
};
/* 창 · 복사 · 내려받기도 기록한다 */
const answers: boolean[] = [];
const auto = () => W.__auto === true;
const realAlert = window.alert.bind(window), realConfirm = window.confirm.bind(window);
window.alert = (m?: any) => { log.dialogs.push(`알림: ${m}`); if (!auto()) realAlert(m); };
window.confirm = (m?: string) => { log.dialogs.push(`확인: ${m}`); return auto() ? answers.shift() ?? true : realConfirm(m); };
try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t: string) => { log.clip.push(t); } } }); } catch { /**/ }
const realOpen = window.open.bind(window);
window.open = ((u?: any, t?: any, f?: any) => {
    if (!auto()) return realOpen(u, t, f);
    const rec: any = { url: String(u || ''), html: '' }; log.opened.push(rec.url); const i = log.opened.length - 1;
    const set = (v: string) => { log.opened[i] = v; };
    return { document: { write: (h: string) => { set(`HTML ${h}`); }, close() { /**/ }, title: '', body: { textContent: '' } }, focus() { /**/ }, print() { /**/ }, close() { set('closed'); }, location: { replace: set, set href(v: string) { set(v); } } } as any;
}) as any;
const realBlobUrl = URL.createObjectURL.bind(URL); const blobs = new Map<string, Blob>();
URL.createObjectURL = (b: any) => { const u = realBlobUrl(b); blobs.set(u, b); return u; };
const realClick = HTMLAnchorElement.prototype.click;
HTMLAnchorElement.prototype.click = function click(this: HTMLAnchorElement) {
    if (this.download) { const f: Row = { name: this.download, size: 0, text: '' }; const b = blobs.get(this.href); if (b) { f.size = b.size; f.type = b.type; if (!/image/.test(b.type)) void b.text().then((t) => { f.text = t; }); } log.files.push(f); if (auto()) return; }
    realClick.call(this);
};
window.addEventListener('error', (e) => log.errors.push(`화면 오류: ${e.message}`));
window.addEventListener('unhandledrejection', (e) => log.errors.push(`처리 안 된 오류: ${e.reason?.message || e.reason}`));
const ce = console.error.bind(console); console.error = (...a: any[]) => { log.errors.push(`console: ${a.map((x) => x?.message || (typeof x === 'string' ? x : JSON.stringify(x))).join(' ').slice(0, 240)}`); ce(...a); };
export const demo = { log, ready, seed: () => { seed(); }, save, answers, failNext, rows: (q: string, a: any[] = []) => new Stmt(q, a.map(toSql)).rows(), realOpen };
W.__demo = demo;
