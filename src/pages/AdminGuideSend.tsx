import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AdminLayout } from '../components/admin/AdminLayout';
import { useSettleLang } from '../components/admin/settleLang';
import { api } from '../lib/api';
import { SendView } from '../components/settle/SendView';
import { TX } from '../components/settle/sendText';
import { HANGUL, INK, Toast, copyText, errText, fmt, langPills, md, newId, num, tug, weekday } from '../components/settle/kit';
import '../styles/settle-screens.css';

/**
 * 가이드 링크 주기 `/admin/guide-send` (2026-12-29, 오너 디자인) — 예약을 고르면 일정표가 날짜별로 나오고,
 * 단가표에서 담거나 새 항목을 더해 경비를 정한 뒤 「확정하고 링크 받기」. 모양은 components/settle/SendView.tsx.
 */
interface Booking { id: string; number: string; customer: string; name: string; nameKo?: string; start: string; end: string }
interface Day { day: number; regions?: string[]; date: string; title: string; acts: string[]; lunch: string; dinner: string; stay: string }
interface ShelfItem { id: string; cat: string; name: string; unit: number; qty: number; qtyAll: number; noRc: boolean; role: string; region?: string }
interface Row { id: string; rateId: string; name: string; cat: string; day: number; qty: string; unit: number; noRc: boolean; isNew?: boolean }
interface ServerRow extends Omit<Row, 'qty'> { qty: number; actual: number | null; byGuide: boolean; photos: number }
interface View {
    booking: Booking & { travelers: number; guide: string };
    days: Day[]; ko: Record<string, string>; koMissing: boolean; rows: ServerRow[]; shelf: ShelfItem[]; yen: number; rate: number; due: number; got: boolean;
    sent: boolean; status: string; confirmedAt: string; token: string; ready: boolean;
}
interface Work { view: View; rows: Row[]; yen: number; rate: string; day: number; dirty: boolean }

const X = {
    mn: { none: 'Томилоогүй', loading: 'Ачаалж байна…', empty: 'Явах гэж буй захиалга алга.', hangul: 'Хөтөчид харагдах тул нэрийг монголоор бичнэ үү.', price: 'Үнийг оруулна уу.', locked: 'Илгээсэн — зардлын хяналтаас харах', sending: 'Хадгалж байна…', saved: 'Хөтөчийн дэлгэц шинэчлэгдлээ', copyFail: 'Хуулж чадсангүй. Холбоосыг дарж хуулна уу.', whole: 'Аялал бүхэлдээ', wholeSub: 'Өдрийн цалин гэх мэт, өдөрт хамааралгүй зардал' },
    ko: { none: '미배정', loading: '불러오는 중…', empty: '앞으로 떠날 예약이 없어요.', hangul: '가이드에게 보이는 이름이라 몽골어로 적어 주세요.', price: '단가를 적어 주세요.', locked: '제출됨 · 지출 관리에서 보기', sending: '저장 중…', saved: '가이드 화면에 반영했어요', copyFail: '복사하지 못했어요. 링크를 눌러 직접 복사해 주세요.', whole: '', wholeSub: '' },
};
const CATS = ['meal', 'entry', 'activity', 'stay', 'other', 'fuel', 'staff'] as const;

const toWork = (view: View, day?: number): Work => ({
    view, rows: view.rows.filter((r) => !r.byGuide).map((r) => ({ id: r.id, rateId: r.rateId, name: r.name, cat: r.cat, day: r.day, qty: String(r.qty), unit: r.unit, noRc: r.noRc })),
    yen: view.yen, rate: view.rate ? String(view.rate) : '', day: day ?? view.days[0]?.day ?? 0, dirty: false,
});

const AdminGuideSend: React.FC = () => {
    const { lang, setLang } = useSettleLang();
    const t = TX[lang];
    const x = X[lang];
    const [params, setParams] = useSearchParams();
    const [bookings, setBookings] = useState<Booking[] | null>(null);
    const [by, setBy] = useState<Record<string, Work>>({});
    const [q, setQ] = useState('');
    const [nn, setNn] = useState('');
    const [np, setNp] = useState('');
    const [ns, setNs] = useState(true);
    const [copied, setCopied] = useState(false);
    const [picker, setPicker] = useState(false);
    const [orig, setOrig] = useState(false);
    const [koBusy, setKoBusy] = useState('');
    const [guide, setGuide] = useState(false);
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState<{ text: string; tone: 'ok' | 'bad' }>({ text: '', tone: 'bad' });
    const bad = useCallback((text: string) => setMsg({ text, tone: 'bad' }), []);
    const closeMsg = useCallback(() => setMsg({ text: '', tone: 'bad' }), []);
    const mobRef = useRef<HTMLDivElement>(null);

    useEffect(() => { api.settlements.bookings().then((r: { bookings: Booking[] }) => setBookings(r.bookings)).catch((e: unknown) => { setBookings([]); bad(errText(e)); }); }, [bad]);
    const rid = params.get('rid') || bookings?.[0]?.id || '';
    const loading = useRef(new Set<string>());
    const load = useCallback((id: string, day?: number) => {
        if (loading.current.has(id)) return;
        loading.current.add(id);
        api.settlements.sendView(id).then((view: View) => setBy((b) => ({ ...b, [id]: toWork(view, day) }))).catch((e: unknown) => bad(errText(e))).finally(() => loading.current.delete(id));
    }, [bad]);
    const c: Work | undefined = by[rid];
    useEffect(() => { if (rid && !by[rid]) load(rid); }, [rid, by, load]);

    // 처음 보는 일정 글이 있으면 한국어로 옮겨 온다 — 못 옮기면 일본어 그대로
    const koAsked = useRef(new Set<string>());
    const needKo = !!c?.view.koMissing;
    useEffect(() => {
        if (!needKo || koAsked.current.has(rid)) return;
        koAsked.current.add(rid);
        setKoBusy(rid);
        api.settlements.itineraryKo(rid)
            .then((r: { ko: Record<string, string>; left: number }) => setBy((b) => (b[rid] ? { ...b, [rid]: { ...b[rid], view: { ...b[rid].view, ko: r.ko, koMissing: r.left > 0 } } } : b)))
            .catch(() => undefined)
            .finally(() => setKoBusy((x) => (x === rid ? '' : x)));
    }, [needKo, rid]);

    const anyDirty = Object.values(by).some((w) => w.dirty);
    useEffect(() => {
        if (!anyDirty) return;
        const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [anyDirty]);

    const cur = (p: Partial<Work>) => { setCopied(false); setBy((b) => (b[rid] ? { ...b, [rid]: { ...b[rid], ...p } } : b)); };
    const edit = (f: (rows: Row[]) => Row[]) => { setCopied(false); setBy((b) => (b[rid] ? { ...b, [rid]: { ...b[rid], rows: f(b[rid].rows), dirty: true } } : b)); };

    const options = useMemo(() => {
        const list = bookings || [];
        // 목록에 없는 지난 예약도 주소(?rid=)로 열 수 있다
        return c && !list.some((b) => b.id === c.view.booking.id) ? [c.view.booking, ...list] : list;
    }, [bookings, c]);
    const optionName = (b: Booking) => [b.number, `${md(b.start)}${b.end ? ` – ${md(b.end)}` : ''}`, b.customer, b.nameKo || by[b.id]?.view.ko[b.name] || b.name].filter(Boolean).join(' · ');

    const layout = (body: React.ReactNode) => (
        <AdminLayout activePage="guide-send" title={t.title} bare links={[{ label: t.openRates, href: '/admin/settle-rates' }, { label: t.openLedger, href: '/admin/settlements' }]}>
            {body}
            <Toast text={msg.text} tone={msg.tone} onClose={closeMsg} />
        </AdminLayout>
    );
    if (!c) return layout(<div className="ss-empty">{bookings && !bookings.length && !rid ? x.empty : x.loading}</div>);

    const { view } = c;
    const { booking: bk, days } = view;
    const locked = view.status !== 'editing';
    const dayNos = [...days.map((d) => d.day), 0];
    const dayOf = (n: number) => days.find((d) => d.day === n);
    const ko = (s?: string) => (s ? view.ko[s] || s : '');
    const now = c.day ? dayOf(c.day) : undefined;
    const say = (s?: string) => (orig ? s || '' : ko(s));
    const label = (n: number) => (n ? md(dayOf(n)?.date || '') || `${n}` : t.all);
    const sum = (rs: Row[]) => rs.reduce((a, r) => a + Math.round(num(r.qty) * r.unit), 0);
    const drop = (id: string) => edit((rows) => rows.filter((r) => r.id !== id));
    const put = (id: string, qty: string) => edit((rows) => rows.map((r) => (r.id === id ? { ...r, qty } : r)));

    const addItem = (i: ShelfItem) => edit((rows) => {
        // 가이드 겸 기사(Гажо)와 가이드 · 기사 일당은 함께 두지 않는다 — 고른 쪽으로 바꾼다
        const against = i.role === 'guide_driver' ? ['guide', 'driver'] : i.role ? ['guide_driver'] : [];
        const kept = against.length ? rows.filter((r) => !against.includes(view.shelf.find((s) => s.id === r.rateId)?.role || '')) : rows;
        return [...kept, { id: newId('n'), rateId: i.id, name: i.name, cat: i.cat, day: c.day, qty: String(c.day ? i.qty : i.qtyAll), unit: i.unit, noRc: i.noRc }];
    });
    const key = q.trim().toLowerCase();
    // 그날 지역의 항목을 먼저, 다른 지역 항목은 뒤로(단가표의 지역 · 2026-12-30)
    const here = now?.regions || [];
    const order = (i: ShelfItem) => (!i.region || !here.length ? 1 : here.includes(i.region) ? 0 : 2);
    const shelf = CATS.map((k) => ({
        key: k, name: t.cat[k], items: view.shelf.filter((i) => i.cat === k && i.name.toLowerCase().includes(key)).sort((a, b) => order(a) - order(b)).map((i) => {
            const hit = c.rows.find((r) => r.rateId === i.id && r.day === c.day);
            return {
                key: i.id, name: i.name, price: tug(i.unit), has: !!hit, bg: hit ? '#ECFDF7' : 'transparent', mark: hit ? '#067661' : '#eaebee', markInk: hit ? '#fff' : INK,
                icon: hit ? 'M5 12.5l4.5 4.5L19 7.5' : 'M12 5v14M5 12h14', add: () => (hit ? drop(hit.id) : addItem(i)),
            };
        }),
    })).filter((g) => g.items.length);

    const nAdd = async () => {
        const name = nn.trim();
        const price = Math.round(num(np));
        if (!name || busy) return;
        if (HANGUL.test(name)) { bad(x.hangul); return; }
        if (!price) { bad(x.price); return; }
        let rateId = '';
        if (ns) {
            setBusy(true);
            try {
                const { item } = await api.settlements.addRate({ name, price });
                rateId = item.id;
                setBy((b) => ({ ...b, [rid]: { ...b[rid], view: { ...b[rid].view, shelf: b[rid].view.shelf.some((i) => i.id === item.id) ? b[rid].view.shelf : [...b[rid].view.shelf, { region: '', id: item.id, cat: item.cat, name: item.name, unit: item.price, qty: 1, qtyAll: 1, noRc: false, role: '' }] } } }));
            } catch (e) { bad(errText(e)); return; } finally { setBusy(false); }
        }
        edit((rows) => [...rows, { id: newId('n'), rateId, name, cat: 'other', day: c.day, qty: '1', unit: price, noRc: false, isNew: true }]);
        setNn('');
        setNp('');
    };

    const total = sum(c.rows);
    const cashN = Math.round(c.yen * num(c.rate));
    const left = cashN - total;
    const link = view.token ? `${window.location.origin}/guide/${view.token}` : '';

    const send = async () => {
        if (busy) return;
        if (locked) { window.location.href = `/admin/settlements/${rid}`; return; }
        setBusy(true);
        try {
            const next: View = await api.settlements.send(rid, { rows: c.rows.map((r) => ({ ...r, qty: num(r.qty) })), yen: c.yen, rate: num(c.rate), baseConfirmedAt: view.confirmedAt });
            const again = view.sent;
            setBy((b) => ({ ...b, [rid]: toWork(next, c.day) }));
            if (again) setMsg({ text: x.saved, tone: 'ok' });
        } catch (e) { bad(errText(e)); } finally { setBusy(false); }
    };

    const v = {
        t, ...langPills(lang, setLang), busy,
        tourId: rid, onTour: (e: React.ChangeEvent<HTMLSelectElement>) => { setParams({ rid: e.target.value }); setQ(''); setCopied(false); },
        tours: options.map((b) => ({ id: b.id, key: b.id, name: optionName(b) })),
        facts: [{ k: t.date, v: `${bk.start.slice(0, 4)}. ${md(bk.start)}${bk.end ? ` – ${md(bk.end)}` : ''}` }, { k: t.ppl, v: `${bk.travelers}${t.pplU}` }, { k: t.guide, v: bk.guide || x.none }],
        nowTitle: c.day ? say(now?.title) || `${c.day}${t.dayN}` : t.common, nowHint: c.day ? '' : t.commonHint, nowLang: orig ? 'ja' : 'ko', nowActs: (now?.acts || []).map(say),
        nowFacts: [{ k: t.lunch, v: say(now?.lunch) }, { k: t.dinner, v: say(now?.dinner) }, { k: t.stay, v: say(now?.stay) }].filter((f) => f.v),
        nowNote: orig || !now ? '' : koBusy === rid ? t.koWait : view.koMissing && [now.title, ...now.acts, now.lunch, now.dinner, now.stay].some((s) => s && !view.ko[s] && /[ぁ-ヺ一-鿿]/.test(s)) ? t.koLeft : '',
        hasOrig: !!now, origOn: orig, origText: orig ? t.origHide : t.orig, toggleOrig: () => setOrig(!orig),
        gFlag: guide ? 'true' : 'false', gOpen: guide, gBtn: guide ? t.gHide : t.gShow, gState: view.sent && !c.dirty ? t.gAfter : t.gBefore, gCalc: `¥${fmt(c.yen)} × ${c.rate || 0}`,
        toggleGuide: () => { setGuide(!guide); if (!guide) window.setTimeout(() => mobRef.current?.querySelector('.ss-guide')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 0); },
        gDays: dayNos.map((d) => {
            const rs = c.rows.filter((r) => r.day === d && num(r.qty) > 0);
            const open = c.day === d;
            return {
                key: d, n: rs.length, name: d ? `${d}-р өдөр` : X.mn.whole, sub: d ? `${label(d)}　${dayOf(d)?.title || ''}` : X.mn.wholeSub, count: `${rs.length} зүйл`, open, turn: open ? 'rotate(180deg)' : 'none',
                pick: () => cur({ day: d }), rows: open ? rs.map((r) => ({ key: r.id, name: r.name, sum: tug(num(r.qty) * r.unit) })) : [],
            };
        }).filter((d) => d.n),
        pickerOpen: picker, pickerFlag: picker ? 'true' : 'false', togglePicker: () => setPicker(!picker), pickerBtn: picker ? t.close : t.open,
        dayCols: days.some((d) => md(d.date).length > 4) ? 5 : 7,
        dayChips: dayNos.map((d) => { const a = c.day === d; return { key: d, text: label(d), aria: d ? `${label(d)} ${ko(dayOf(d)?.title)}` : t.common, on: a, pick: () => cur({ day: d }), bg: a ? INK : '#fff', ink: a ? '#fff' : INK, line: a ? INK : '#dcdee3' }; }),
        q, onQ: (e: React.ChangeEvent<HTMLInputElement>) => setQ(e.target.value), shelf, noHit: !shelf.length,
        nName: nn, onNName: (e: React.ChangeEvent<HTMLInputElement>) => setNn(e.target.value), nPrice: np, onNPrice: (e: React.ChangeEvent<HTMLInputElement>) => setNp(num(e.target.value) ? fmt(num(e.target.value)) : ''),
        nSave: ns, onNSave: (e: React.ChangeEvent<HTMLInputElement>) => setNs(e.target.checked), nAdd: () => void nAdd(),
        nEnter: (e: React.KeyboardEvent) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); void nAdd(); } },
        days: dayNos.map((d) => {
            const rs = c.rows.filter((r) => r.day === d);
            const a = c.day === d;
            const p = d ? dayOf(d) : undefined;
            const w = weekday(p?.date || '');
            return {
                key: d, name: d ? `${d}${t.dayN}` : t.common, week: p && w >= 0 ? `${label(d)} ${t.wk[w]}` : '', title: ko(p?.title),
                sub: rs.length ? '' : t.empty, sum: rs.length ? tug(sum(rs)) : '', bg: a ? '#ECFDF7' : '#f7f8fa', btn: a ? t.here : t.addHere, btnBg: a ? '#067661' : '#fff', btnInk: a ? '#fff' : INK, btnLine: a ? '#067661' : '#dcdee3',
                pick: () => {
                    cur({ day: d });
                    setPicker(true);
                    // 휴대폰에서는 단가 고르기가 위에 있으므로 거기로 올려 준다
                    if (!picker) window.setTimeout(() => { const el = mobRef.current?.querySelector<HTMLElement>('.ss-mob'); if (el?.offsetParent) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 0);
                },
                rows: rs.map((r) => {
                    const n = num(r.qty);
                    const step = r.cat === 'staff' ? 0.5 : 1;
                    return {
                        key: r.id, name: r.name, isNew: !!r.isNew, qty: r.qty, unit: tug(r.unit), sum: tug(n * r.unit), onQty: (e: React.ChangeEvent<HTMLInputElement>) => put(r.id, e.target.value.replace(/[^\d.]/g, '')),
                        dec: () => put(r.id, String(Math.max(0, n - step))), inc: () => put(r.id, String(n + step)), decL: `${r.name} −`, incL: `${r.name} +`, qtyL: `${r.name} ${t.qty}`, del: () => drop(r.id), delL: `${r.name} ${t.del}`,
                    };
                }),
            };
        }),
        yen: fmt(c.yen), onYen: (e: React.ChangeEvent<HTMLInputElement>) => cur({ yen: Math.round(num(e.target.value)), dirty: true }), rate: c.rate, onRate: (e: React.ChangeEvent<HTMLInputElement>) => cur({ rate: e.target.value.replace(/[^\d.]/g, ''), dirty: true }),
        cash: tug(cashN), total: tug(total), left: tug(Math.abs(left)), leftL: left < 0 ? t.short : t.left,
        send: () => void send(), sent: view.sent && !!link, sendText: busy ? x.sending : locked ? x.locked : view.sent ? t.update : t.send, linkText: link.replace(/^https?:\/\//, ''),
        copy: async () => { if (await copyText(link)) setCopied(true); else bad(x.copyFail); }, copyText: copied ? t.copied : t.copy,
    };
    return layout(<div ref={mobRef}><SendView v={v} /></div>);
};

export default AdminGuideSend;
