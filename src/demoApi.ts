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
        contractData: { travelers: [{ passportName: 'SHIKEN TARO', name: '試験 太郎', birthdate: '1990-01-01', gender: '男性', phone: '080-0000-0000' }, { passportName: 'SHIKEN HANA', name: '試験 花', birthdate: '1992-02-02', gender: '女性' }], arrival: { flightNo: 'OM502', date: day(18), time: '13:40' }, departure: { flightNo: 'OM501', date: day(22), time: '07:45' }, agreement: { agreed: true, agreedAt: iso(-3), name: '試験 太郎' } },
        history: [{ timestamp: iso(-9), type: 'created', description: '예약 접수' }, { timestamp: iso(-8), date: iso(-8), type: 'payment_confirmed', description: 'PayPal 입금 확인' }, { timestamp: iso(-5), type: 'admin_memo', description: '창가 자리 요청, 땅콩 알레르기 있음' }, { timestamp: iso(-4), type: 'itinerary_sent', description: '確定日程表をお送りしました。' }, { timestamp: iso(-3), type: 'contract_submitted', description: '契約書のご記入が完了しました。' }],
    }),
    mk(2, 'paid', 40, 5, 4, 560000, { documentContent: docOf(6) }), mk(3, 'confirmed', 25, 6, 2, 420000), mk(4, 'confirmed', 60, 4, 6, 780000, { history: [{ timestamp: iso(-20), type: 'contract_sent', description: '旅行契約書をお送りしました。' }] }),
    mk(5, 'completed', -20, 5, 3, 330000, { depositStatus: 'paid', balanceStatus: 'paid' }), mk(6, 'cancelled', 33, 3, 2, 210000), mk(7, 'confirmed', 5, 3, 2, 198000), mk(8, 'reservation_requested', 90, 5, 5, 640000),
    ...Array.from({ length: 16 }, (_, k) => mk(9 + k, k % 5 === 4 ? 'cancelled' : 'completed', -40 - k * 9, 4, 2 + (k % 4), 200000 + k * 21000, { balanceStatus: 'paid' })),
];
const mq = (i: number, status: string, extra: Row = {}): Row => ({ id: `demo-q${i}`, quoteNumber: `MN${140 + i}`, type: 'personal', name: names[13 - i], destination: ['ゴビ砂漠, 乗馬・トレッキング', 'フブスグル湖', 'テレルジ国立公園', 'カラコルム'][i % 4], headcount: '大人2名', period: `${day(58)} ~ ${day(65)}`, createdAt: sql(-i * 3), updatedAt: sql(-i * 3), status, phone: `080-0000-${String(2001 + i)}`, email: `q${i}@example.com`, travelTypes: ['友だち旅行', '写真・天の川', '乗馬・アクティビティ'], accommodations: ['ゲル: スタンダードツーリストゲル'], vehicle: 'こだわらない', budget: '', additionalRequest: '乗馬と星空がみたいです。\n【航空券】未発券', tracking: null, ...extra });
const quotes: Row[] = [
    mq(0, 'new'), mq(1, 'processing', { documentContent: docOf(5) }),
    mq(2, 'answered', { confirmedPrice: 340000, deposit: 20000, confirmedStartDate: day(58), confirmedEndDate: day(62), documentContent: docOf(5), tracking: { sentAt: sql(-7), firstViewedAt: null, lastViewedAt: null, viewCount: 0 }, updatedAt: sql(-7) }),
    mq(3, 'answered', { email: 'q2@example.com', confirmedPrice: 280000, deposit: 20000, documentContent: docOf(4), tracking: { sentAt: sql(-6), sendFailedAt: sql(-6), sendError: 'invalid recipient', firstViewedAt: null, lastViewedAt: null, viewCount: 0 } }),
];
const products = P.map(([id, name, category], i) => ({ id, name, category, price: 104000 + i * 9000, status: 'active', mainImages: spots[i]?.images || [], thumbnail: spots[i]?.images?.[0], pricingOptions: [{ people: 2, pricePerPerson: 148000 }], included: ['全日程宿泊', '全日程食事付き', '観光地入場料'], excluded: ['国際線航空券', '個人的費用'],
    itineraryBlocks: (SAMPLE_DAYS as any[]).slice(0, 4 + i).flatMap((d) => [{ id: `d${d.day}`, type: 'dayInfo', content: { day: d.day, title: d.title, description: '', meals: d.meals || {}, accommodation: d.accommodation?.name, accommodationImages: d.accommodation?.images } }, ...d.activities.map((a: any, k: number) => ({ id: `t${d.day}${k}`, type: 'timeline', content: { title: a.title, description: a.description, images: a.images } }))]) }));
const guides = [{ id: 'g1', name: '바트 (예시)', phone: '9900-0000', languages: ['일본어', '몽골어'], jlpt_level: 'N1', guide_role: 'guide_driver', has_vehicle: 1, vehicle_model: 'Delica', vehicle_seats: 7 }, { id: 'g2', name: '사라 (예시)', phone: '9911-0000', languages: ['일본어'], jlpt_level: 'N2', guide_role: 'guide', has_vehicle: 0 }, { id: 'g3', name: '투야 (예시)', phone: '9922-0000', languages: ['일본어', '영어'], guide_role: 'guide', has_vehicle: 0 }];
/* 숙소배정용 예시 */
hotels.push({ id: 'dh1', name_kr: 'Demo Hostel (예시)', name_local: '', region: '', address: '', images: [], is_active: true },
    { id: 'dh2', name_kr: 'Demo Terelj Camp (예시)', name_local: '一般ゲル（2〜4名1室）', region: '', address: 'Gorkhi-Terelj National Park, Ulaanbaatar, Mongolia', images: hotels[2]?.images || [], amenities: ['レストラン'], is_active: true },
    { id: 'dh3', name_kr: 'Demo Gobi Camp (예시)', name_local: 'ゲルまたは木造ハウス', region: '', address: 'Khongor sand dunes, Umnugovi province, Mongolia', images: hotels[3]?.images || [], is_active: true });
const stay = (r: Row, count: number, status = 'Баталгаажсан') => Array.from({ length: count }, (_, i) => { const h = hotels[i % 3]; return { day: i + 1, date: new Date(Date.parse(r.startDate) + i * DAY).toISOString().slice(0, 10), accommodation: { id: h.id, name: h.name_kr, images: h.images, location: ['UB', 'Elsentasarkhai', 'Terelj'][i % 3], type: ['4성급호텔', '고급 게르', '고급 게르'][i % 3], roomCount: 1, occupancy: '2 хүн/өрөө', bookingStatus: status } }; });
reservations.forEach((r, i) => { if (i >= 9 && r.status === 'completed') r.dailyAccommodations = stay(r, i === 10 ? 5 : i === 9 ? 3 : 4); });
reservations[1].contractData.arrival = { date: day(18), time: '19:15', flight: 'MIATモンゴル航空　OM502(成田→チンギスハーン国際空港)' }; reservations[1].contractData.departure = { date: day(22), time: '07:45', flight: 'MIATモンゴル航空　OM501(チンギスハーン国際空港→成田)' };
reservations[1].contractData.travelers[1].phone = '080-0000-0001';
reservations[2].dailyAccommodations = stay(reservations[2], 5, 'Хариу ирсэн');
const opsRows: Record<string, Row> = {}; const store: Record<string, string> = {}; const gl: Record<string, Row> = {};
const margins: Row = {};
const calls: string[] = []; (window as any).__calls = calls; (window as any).__db = { reservations, quotes };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } });
const camel = (o: Row) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => [k.replace(/_([a-z])/g, (_, c) => c.toUpperCase()), v]));
const real = window.fetch.bind(window);
window.fetch = async (input: any, init?: RequestInit) => {
    const url = new URL(typeof input === 'string' ? input : input.url || String(input), location.href);
    if (url.origin !== location.origin || !url.pathname.startsWith('/api/')) return real(input, init);
    const method = (init?.method || 'GET').toUpperCase(); const [, , root, id, sub] = url.pathname.split('/');
    let body: Row = {}; try { body = init?.body ? JSON.parse(String(init.body)) : {}; } catch { /* 파일 */ }
    if (method !== 'GET') calls.push(`${method} ${url.pathname} ${JSON.stringify(body).slice(0, 400)}`);
    await new Promise((r) => setTimeout(r, 60));
    if (root === 'auth') return json({ user: { id: 'demo', name: '강토', email: 'demo@example.com', role: 'admin' } });
    const table = root === 'reservations' ? reservations : root === 'quotes' ? quotes : null;
    if (table) {
        if (method === 'GET') return id ? json(table.find((r) => r.id === id) || { error: 'none' }) : json(table);
        if (method === 'POST' && !id) { const row = root === 'quotes' ? mq(table.length, 'new', { ...camel(body), id: `demo-q${table.length}n`, createdAt: sql(0), updatedAt: sql(0) }) : mk(0, 'confirmed', 0, 0, 1, 0, { ...camel(body), id: `demo-r${table.length}n`, reservationNumber: `MN${160 + table.length}`, customerName: body.customer_info?.name || body.customer_name, email: body.customer_info?.email || body.email || '', phone: body.customer_info?.phone || body.phone || '', travelers: body.total_people || 1, totalPeople: body.total_people || 1, depositAmount: body.price_breakdown?.deposit ?? 20000, depositStatus: body.status === 'pending_payment' ? 'unpaid' : 'paid', totalPrice: body.price_breakdown?.total ?? body.total_price, createdAt: sql(0) }); table.unshift(row); return json(row); }
        const row = table.find((r) => r.id === id);
        if (sub === 'customer-mail') { const h = [...(row?.history || []), { timestamp: new Date().toISOString(), type: `${body.kind || 'x'}_sent`, description: `메일 (미리보기라 나가지 않음)` }]; if (row) row.history = h; return json({ success: true, data: { emailed: true }, history: h }); }
        if (sub === 'paypal-invoice') return json({ url: 'https://example.com/paypal-demo' });
        if (method === 'PUT' || method === 'PATCH') { if (row) { Object.assign(row, camel(body)); if (body.total_people) row.travelers = body.total_people; if (body.total_amount) row.totalPrice = body.total_amount; if (body.price_breakdown) Object.assign(row, { totalPrice: body.price_breakdown.total, depositAmount: body.price_breakdown.deposit }); } return json(row || {}); }
        if (method === 'DELETE') { const i = table.findIndex((r) => r.id === id); if (i >= 0) table.splice(i, 1); return json({ success: true }); }
        return json({ success: true });
    }
    const qid = body.quoteId || body.data?.quoteId || body.params?.quoteId;
    if (method === 'POST' && qid) { const q = quotes.find((r) => r.id === qid); if (q) Object.assign(q, { status: 'answered', updatedAt: sql(0), tracking: { sentAt: sql(0), firstViewedAt: null, lastViewedAt: null, viewCount: 0 } }); return json({ success: true, data: { emailed: true, quoteStatus: 'answered' }, quoteStatus: 'answered' }); }
    if (root === 'products') return json(id ? products.find((p) => p.id === id) : products);
    if (root === 'hotels') return json(hotels); if (root === 'tourist-spots') return json(spots); if (root === 'accommodations') return json([]);
    if (root === 'tour-guides') return json(guides); if (root === 'itinerary-templates') return json([{ id: 't1', name: '중앙몽골 4일', description: '', days: JSON.stringify((SAMPLE_DAYS as any[]).slice(0, 4)) }]);
    if (root === 'tour-ops') { if (method === 'GET') return json({ ready: true, items: Object.values(opsRows) }); opsRows[id] = { reservationId: id, vehicleId: '', driverId: '', pickupAt: '', flightNo: '', note: '', balanceBy: '', balanceRole: '', balanceAt: '', depositDue: '', updatedAt: '', ...(opsRows[id] || {}), ...body }; return json(opsRows[id]); }
    if (root === 'guide-links') { if (method === 'POST') gl[id] = { token: 'demo', createdAt: iso(0), lastOpenedAt: '', createdBy: 'admin', active: true, expiresAt: null, reason: '' }; return json({ ready: true, link: gl[id] || null, links: gl, events: [] }); }
    if (root === 'balance-receipts') return json({ ready: true, receipts: {} });
    if (root === 'margins') { const k = url.pathname; if (method !== 'GET') margins[k] = body.sheet ?? body; return json({ ready: true, sheet: margins[k] || null }); }
    if (root === 'settings') { if (method !== 'GET') { Object.assign(store, body); return json({ success: true }); } const k = url.searchParams.get(`k${'ey'}`) || ''; return json(store[k] ? { value: store[k] } : null); } if (root === 'settlements') return id ? json({ error: '미리보기에는 정산 자료가 없어요' }, 404) : json({ ready: true, items: [] });
    if (method !== 'GET') return json({ success: true });
    return json([]);
};
