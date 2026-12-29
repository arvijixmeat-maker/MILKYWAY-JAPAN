import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useParams } from 'react-router-dom';
import { AdminLayout } from '../components/admin/AdminLayout';
import { useSettleLang } from '../components/admin/settleLang';
import { api } from '../lib/api';
import { LedgerView, ReceiptViewer } from '../components/settle/LedgerView';
import { TX } from '../components/settle/ledgerText';
import { HANGUL, INK, Toast, addDays, copyText, errText, fmt, md, num, tug } from '../components/settle/kit';
import '../styles/settle-screens.css';

/**
 * 지출 관리 `/admin/settlements` · `/admin/settlements/:rid` (2026-12-29, 오너 디자인) — 가이드가 올린 실제 지출을 투어별 · 전체로 보고 승인하거나 돌려보낸다.
 * 모양은 components/settle/LedgerView.tsx, 값은 GET /api/settlements/ledger. 예전 수익 · 마진 화면은 상단 「수익 보기」(…/profit).
 */
type State = 'sub' | 'late' | 'run' | 'back' | 'ok' | 'pre';
type Cat = 'meal' | 'entry' | 'activity' | 'fuel' | 'stay' | 'staff' | 'other';
interface Row { id: string; day: number; cat: Cat; name: string; plan: number; actual: number | null; extra: boolean; photos: string[]; rc: 'y' | 'n' | 'x' }
interface Tour {
    id: string; number: string; customer: string; name: string; nameKo?: string; start: string; end: string; days: number; guide: string; st: State; note: string; askText: string;
    cash: { due: number; paid: boolean; got: boolean; gotYen: number; yen: number; rate: number; amount: number; ready: boolean; at: string; signed: boolean };
    rows: Row[]; loosePhotos: string[];
}
type Kind = 'rc' | 'over' | 'extra';

const X = {
    mn: {
        pre: 'Явахын өмнө', msgPre: 'Аялал эхлээгүй байна. Хөтөч оруулмагц энд гарна.', profit: 'Ашиг харах', loading: 'Ачаалж байна…', missing: 'Энэ аяллын зардлыг хөтөчид хараахан илгээгээгүй байна.', toSend: 'Хөтөчид холбоос өгөх',
        fix: 'Бүртгэл засах', fixT: 'Хөтөчийн бодитоор авсан мөнгө (¥)', fixGo: 'Засах', fixClear: 'Аваагүй болгох', clearAsk: 'Мөнгө авсан бүртгэлийг устгаж, захиалгыг «төлөөгүй» болгох уу?',
        fixHint: (d: string) => `Авах ёстой дүн ${d}. Дүн таарвал захиалга «төлсөн» болно.`, asked: 'Хөтөчид илгээсэн засвар', loose: 'Бусад баримт', link: 'Хөтөчийн холбоос хуулах', linkOk: 'Хуулсан', copyFail: 'Хуулж чадсангүй:',
        diffT: (g: string, d: string) => `Зочноос ${g} авсан (үлдэгдэл ${d})`, diffS: (g: string) => `${g} дутуу`, diffM: (g: string) => `${g} илүү`, diffHint: 'Дүн таараагүй тул захиалга «төлөөгүй» хэвээр байна. Хөтөчөөс асуугаад «Бүртгэл засах»-аар засна уу.',
        advance: 'Оффисоос урьдчилж өгсөн', unsigned: 'гарын үсэггүй', noDue: 'Зочноос авах үлдэгдэл байхгүй', hangul: 'Хөтөчид харагдана. Монголоор бичнэ үү.', done: 'Батлагдлаа', returned: 'Хөтөчид буцаалаа. Холбоосыг дахин илгээж болно.', fixed: 'Засагдлаа',
    },
    ko: {
        pre: '출발 전', msgPre: '아직 투어 전이에요. 가이드가 입력하면 여기에 나와요.', profit: '수익 보기', loading: '불러오는 중…', missing: '이 투어의 경비를 아직 가이드에게 보내지 않았어요.', toSend: '가이드 링크 주기',
        fix: '기록 고치기', fixT: '가이드가 실제로 받은 돈 (¥)', fixGo: '고치기', fixClear: '받지 않은 것으로', clearAsk: '잔금 받은 기록을 지우고 예약을 「미납」으로 되돌릴까요?',
        fixHint: (d: string) => `받아야 할 잔금은 ${d}이에요. 금액이 맞으면 예약이 「입금」으로 바뀌어요.`, asked: '가이드에게 보낸 말', loose: '그 밖의 영수증', link: '가이드 링크 복사', linkOk: '복사했어요', copyFail: '복사하지 못했어요:',
        diffT: (g: string, d: string) => `손님에게 ${g} 받았어요 (잔금 ${d})`, diffS: (g: string) => `${g} 모자람`, diffM: (g: string) => `${g} 더 받음`, diffHint: '금액이 달라서 예약은 「미납」 그대로예요. 가이드에게 확인한 뒤 「기록 고치기」로 맞춰 주세요.',
        advance: '사무실이 미리 준 돈', unsigned: '서명 없음', noDue: '손님에게 받을 잔금 없음', hangul: '가이드 화면에 보이는 말이라 몽골어로 적어 주세요.', done: '승인했어요', returned: '가이드에게 돌려보냈어요. 링크를 다시 보내 주셔도 돼요.', fixed: '고쳤어요',
    },
};
const ORDER: ('all' | State)[] = ['all', 'sub', 'late', 'run', 'back', 'pre', 'ok'];
const COL: Record<State, [string, string]> = { sub: ['#36D1A7', '#032B25'], late: ['#FBE9EA', '#9D2E34'], run: ['#f2f3f6', INK], back: ['#f2f3f6', INK], pre: ['#f2f3f6', INK], ok: ['#ECFDF7', '#075E4E'] };
const yen = (n: number) => `¥${fmt(n)}`;

const missRc = (r: Row) => r.rc === 'n' && r.actual !== null;
const isOver = (r: Row) => !r.extra && r.actual !== null && r.actual > r.plan;
const KIND: Record<Kind, (r: Row) => boolean> = { rc: missRc, over: isOver, extra: (r) => r.extra };
const KINDS: Kind[] = ['rc', 'over', 'extra'];
/** 쓴 만큼만 견준 차이(예상 − 실제). 계획에 없던 지출은 예상 0 */
const gapOf = (rows: Row[]) => rows.reduce((a, r) => a + (r.actual === null ? 0 : (r.extra ? 0 : r.plan) - r.actual), 0);
const sumOf = (x: Tour) => {
    const plan = x.rows.reduce((a, r) => a + (r.extra ? 0 : r.plan), 0);
    const used = x.rows.reduce((a, r) => a + (r.actual || 0), 0);
    return { plan, used, open: x.rows.some((r) => r.actual === null), left: x.cash.amount - used };
};
const sign = (n: number) => (n === 0 ? '0₮' : (n > 0 ? '−' : '+') + tug(Math.abs(n)));
const chip = (on: boolean) => ({ on, line: on ? INK : '#dcdee3', bg: on ? INK : '#fff', ink: on ? '#fff' : INK });
/** 받은 시각 — 몽골 시각 8/15 13:30 */
const at = (iso: string) => {
    const t = Date.parse(iso);
    if (!Number.isFinite(t)) return '';
    if (iso.length <= 10) return md(iso);
    const d = new Date(t + 8 * 3600000).toISOString();
    return `${md(d)} ${d.slice(11, 16)}`;
};

const AdminLedger: React.FC = () => {
    const { rid = '' } = useParams();
    const navigate = useNavigate();
    const { lang, setLang } = useSettleLang();
    const t = TX[lang];
    const x = X[lang];
    const [tours, setTours] = useState<Tour[] | null>(null);
    const [tab, setTab] = useState<'tour' | 'item'>('tour');
    const [f, setF] = useState<'all' | State>('all');
    const [cat, setCat] = useState<'all' | Cat>('all');
    const [only, setOnly] = useState<Kind | ''>('');
    const [q, setQ] = useState('');
    const [ft, setFt] = useState('');
    const [chk, setChk] = useState<Kind | ''>('');
    const [asking, setAsking] = useState(false);
    const [ask, setAsk] = useState('');
    const [fixing, setFixing] = useState(false);
    const [fixYen, setFixYen] = useState('');
    const [big, setBig] = useState<{ name: string; amount: string; urls: string[]; i: number } | null>(null);
    const [linkOk, setLinkOk] = useState(false);
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState<{ text: string; tone: 'ok' | 'bad' }>({ text: '', tone: 'bad' });
    const closeMsg = useCallback(() => setMsg({ text: '', tone: 'bad' }), []);
    const bad = useCallback((e: unknown) => setMsg({ text: errText(e), tone: 'bad' }), []);

    const load = useCallback(async () => {
        try { setTours((await api.settlements.ledger()).tours || []); } catch (e) { setTours((p) => p || []); bad(e); }
    }, [bad]);
    useEffect(() => {
        void load();
        // 투어 중에는 가이드가 계속 입력하므로 이 창으로 돌아올 때마다 새로 읽는다
        const again = () => { if (document.visibilityState === 'visible') void load(); };
        document.addEventListener('visibilitychange', again);
        return () => document.removeEventListener('visibilitychange', again);
    }, [load]);
    useEffect(() => { setChk(''); setAsking(false); setFixing(false); setLinkOk(false); window.scrollTo(0, 0); }, [rid]);

    const act = async (fn: () => Promise<unknown>, done?: string) => {
        if (busy) return;
        setBusy(true);
        try {
            await fn();
            await load();
            setAsking(false);
            setFixing(false);
            if (done) setMsg({ text: done, tone: 'ok' });
            try { sessionStorage.removeItem('mw-admin-pending'); } catch { /* 무방 */ }
        } catch (e) { bad(e); } finally { setBusy(false); }
    };

    const st = (k: 'all' | State) => (k === 'pre' ? x.pre : t.st[k]);
    const list = useMemo(() => tours || [], [tours]);
    const tour = rid ? list.find((y) => y.id === rid) : undefined;
    const openTour = (id: string) => () => { void navigate(`/admin/settlements/${id}`); };
    const span = (y: Tour) => `${md(y.start)}${y.end ? ` – ${md(y.end)}` : ''}`;
    const titleOf = (y: Tour) => y.nameKo || y.name;
    const who = (y: Tour) => [y.guide, y.customer, y.number].filter(Boolean).join(' · ');
    const dayDate = (y: Tour, d: number) => md(addDays(y.start, d - 1));
    /** 잔금에서 확인할 것 — 받은 기록이 없거나 금액이 다름 */
    const cashFlag = (y: Tour) => {
        if (y.cash.got) return y.cash.gotYen === y.cash.due ? '' : x.diffT(yen(y.cash.gotYen), yen(y.cash.due));
        return y.cash.ready || y.st === 'pre' ? '' : t.fCash(yen(y.cash.due));
    };
    const photoUrls = (y: Tour, ids: string[]) => ids.map((id) => api.settlements.photoUrl(y.id, id));
    const pic = (y: Tour, r: Row) => {
        const urls = photoUrls(y, r.photos);
        return {
            pic: urls.length > 0, bg: urls.length ? `url("${urls[0]}")` : 'none', show: () => setBig({ name: r.name, amount: r.actual === null ? '' : tug(r.actual), urls, i: 0 }), showL: `${r.name} ${t.rc}`,
            rcT: r.actual === null || urls.length ? '' : missRc(r) ? t.noRc : t.noNeed, rcInk: missRc(r) ? '#B0303B' : '#5b6068', rcW: missRc(r) ? 700 : 400,
        };
    };

    /* 지출 전체 */
    const key = q.trim().toLowerCase();
    const base = list.flatMap((y) => y.rows.filter((r) => r.actual !== null).map((r) => ({ y, r }))).filter(({ y, r }) => (cat === 'all' || r.cat === cat) && (!ft || y.id === ft) && r.name.toLowerCase().includes(key));
    const items = base.filter(({ r }) => !only || KIND[only](r));

    /* 투어 하나 */
    let d: Record<string, unknown> = {};
    if (tour) {
        const y = tour;
        const z = sumOf(y);
        const kinds = KINDS.map((k) => ({ k, rows: y.rows.filter(KIND[k]) })).filter((k) => k.rows.length);
        const shown = y.rows.filter((r) => !chk || KIND[chk](r));
        const gap = gapOf(y.rows);
        const flag = cashFlag(y);
        const c = y.cash;
        const cashSub = c.rate ? [`${yen(c.yen)} × ${c.rate}`, c.got ? [at(c.at), c.signed ? t.signed : x.unsigned].filter(Boolean).join(' ') : c.due ? '' : x.noDue].filter(Boolean).join(' · ') : x.advance;
        const known = c.ready;
        d = {
            noCash: !!flag, noCashT: flag, noCashHint: c.got ? x.diffHint : t.noCashHint,
            eq: [
                { k: t.got, v: known ? tug(c.amount) : t.notGot, s: known ? cashSub : yen(c.due), fix: (c.got || c.due > 0) && y.st !== 'ok' && y.st !== 'pre' ? () => { setFixing(!fixing); setFixYen(fmt(c.got ? c.gotYen : c.due)); } : undefined },
                { k: t.used, v: tug(z.used), s: gap >= 0 ? t.diffS(tug(gap)) : t.diffO(tug(-gap)) },
                { k: known && z.left < 0 ? t.toPay : t.toRet, v: known && !z.open ? tug(Math.abs(z.left)) : '–', s: t.planS(tug(z.plan)) },
            ].map((e, i) => ({ ...e, key: i, pad: i ? '0 0 0 24px' : '0', line: i ? '1px solid #eaebee' : '0' })),
            fixing, fixHint: x.fixHint(yen(c.due)), canClear: c.got,
            checks: kinds.length > 0,
            checkL: kinds.map((k) => ({ key: k.k, n: k.rows.length, name: t.only[k.k], what: k.rows.map((r) => r.name).join(', '), on: chk === k.k, act: chk === k.k ? t.seen : t.see, pick: () => setChk(chk === k.k ? '' : k.k) })),
            note: y.note, askText: y.st === 'back' ? y.askText : '',
            loose: y.loosePhotos.length > 0, looseL: photoUrls(y, y.loosePhotos).map((u, i, all) => ({ key: u, bg: `url("${u}")`, show: () => setBig({ name: x.loose, amount: '', urls: all, i }) })),
            listT: chk ? t.only[chk] : t.all, filtered: !!chk, showAll: () => setChk(''),
            days: [...Array.from({ length: y.days }, (_, i) => i + 1), 0].map((n) => ({ n, rows: shown.filter((r) => r.day === n) })).filter((g) => g.rows.length).map((g) => ({
                key: g.n, name: g.n ? t.dayN(g.n) : t.whole, date: g.n ? dayDate(y, g.n) : '', sum: tug(g.rows.reduce((a, r) => a + (r.actual || 0), 0)),
                rows: g.rows.map((r) => ({
                    key: r.id, name: r.name, cat: t.cat[r.cat], extra: r.extra, plan: r.extra ? '–' : tug(r.plan), actual: r.actual === null ? t.wait : tug(r.actual), diff: r.actual === null ? '–' : sign((r.extra ? 0 : r.plan) - r.actual),
                    ink: r.actual !== null && r.actual > (r.extra ? 0 : r.plan) ? '#B0303B' : '#4d5159', ...pic(y, r),
                })),
            })),
            asking: asking && y.st === 'sub', msg: y.st === 'pre' ? x.msgPre : t.msg[y.st], canAct: y.st === 'sub', canUndo: y.st === 'ok', canLink: y.st === 'late' || y.st === 'back',
        };
    }
    const openAsk = () => {
        if (!tour) return;
        const miss = tour.rows.filter(missRc).map((r) => (r.day ? `${TX.mn.dayN(r.day)} ` : '') + r.name).join(', ');
        setAsking(true);
        setAsk(miss ? TX.mn.askRc(miss) : TX.mn.askCheck);
    };
    const copyLink = async () => {
        if (!tour || busy) return;
        setBusy(true);
        try {
            const { token } = await api.settlements.openLink(tour.id);
            const url = `${window.location.origin}/guide/${token}`;
            if (await copyText(url)) { setLinkOk(true); window.setTimeout(() => setLinkOk(false), 2500); } else setMsg({ text: `${x.copyFail} ${url}`, tone: 'bad' });
        } catch (e) { bad(e); } finally { setBusy(false); }
    };

    const v = {
        t, x, busy, langs: (['mn', 'ko'] as const).map((l) => ({ key: l, name: l.toUpperCase(), on: lang === l, pick: () => setLang(l), bg: lang === l ? INK : 'transparent', ink: lang === l ? '#fff' : '#5b6068' })),
        isList: !tour, isTour: !!tour, back: () => void navigate('/admin/settlements'), head: tour ? titleOf(tour) : t.title, sub: tour ? `${span(tour)} · ${t.guide} ${tour.guide || '–'} · ${[tour.customer, tour.number].filter(Boolean).join(' ')} · ${st(tour.st)}` : t.desc,
        byTour: tab === 'tour', byItem: tab === 'item', tabs: ([['tour', t.vTour], ['item', t.vItem]] as const).map(([k, name]) => ({ key: k, name, on: tab === k, pick: () => setTab(k), line: tab === k ? INK : 'transparent', ink: tab === k ? INK : '#6d717a' })),
        stChips: ORDER.map((k) => ({ k, n: list.filter((y) => k === 'all' || y.st === k).length })).filter((c) => c.n || c.k === f || c.k === 'all').map((c) => ({ key: c.k, name: st(c.k), n: c.n, pick: () => setF(c.k), ...chip(f === c.k) })),
        tours: list.filter((y) => f === 'all' || y.st === f).map((y) => {
            const z = sumOf(y);
            const gap = gapOf(y.rows);
            const n = y.rows.filter(missRc).length;
            return {
                key: y.id, name: titleOf(y), st: st(y.st), stBg: COL[y.st][0], stInk: COL[y.st][1], dates: span(y), guide: who(y), flag: [cashFlag(y), n ? `${t.noRc} ${n}` : ''].filter(Boolean).join(' · '),
                plan: tug(z.plan), actual: tug(z.used), diff: sign(gap), dInk: gap < 0 ? '#B0303B' : '#4d5159', ret: y.cash.ready && !z.open ? (z.left < 0 ? `−${tug(-z.left)}` : tug(z.left)) : '–', open: openTour(y.id),
            };
        }),
        noTour: !list.some((y) => f === 'all' || y.st === f),
        q, onQ: (e: React.ChangeEvent<HTMLInputElement>) => setQ(e.target.value), fTour: ft, onTour: (e: React.ChangeEvent<HTMLSelectElement>) => setFt(e.target.value), tourOpts: list.map((y) => ({ key: y.id, id: y.id, name: `${span(y)} ${y.customer || y.number} · ${titleOf(y)}` })),
        catChips: (Object.keys(t.cat) as ('all' | Cat)[]).map((k) => ({ key: k, name: t.cat[k], pick: () => setCat(k), ...chip(cat === k) })),
        onlyChips: KINDS.map((k) => ({ key: k, name: t.only[k], n: base.filter(({ r }) => KIND[k](r)).length, pick: () => setOnly(only === k ? '' : k), ...chip(only === k) })),
        itemCount: t.count(items.length), itemSum: tug(items.reduce((a, { r }) => a + (r.actual || 0), 0)), noItem: !items.length,
        items: items.map(({ y, r }) => ({ key: `${y.id}:${r.id}`, date: dayDate(y, r.day || y.days), name: r.name, cat: t.cat[r.cat], tour: [titleOf(y), y.guide].filter(Boolean).join(' · '), open: openTour(y.id), plan: r.extra ? '–' : tug(r.plan), actual: tug(r.actual || 0), ink: isOver(r) || r.extra ? '#B0303B' : INK, ...pic(y, r) })),
        d, ask, onAsk: (e: React.ChangeEvent<HTMLTextAreaElement>) => setAsk(e.target.value), askOpen: openAsk, askNo: () => setAsking(false),
        askYes: () => { if (!tour || !ask.trim()) return; if (HANGUL.test(ask)) { setMsg({ text: x.hangul, tone: 'bad' }); return; } void act(() => api.settlements.sendBack(tour.id, ask.trim()), x.returned); },
        approve: () => { if (tour) void act(() => api.settlements.approve(tour.id), x.done); }, unapprove: () => { if (tour) void act(() => api.settlements.approve(tour.id, true)); },
        fixYen, onFixYen: (e: React.ChangeEvent<HTMLInputElement>) => setFixYen(num(e.target.value) ? fmt(num(e.target.value)) : ''), fixNo: () => setFixing(false),
        fixYes: () => { if (tour) void act(() => api.settlements.fixCash(tour.id, { action: 'set', yen: num(fixYen) }), x.fixed); },
        fixClear: () => { if (tour && window.confirm(x.clearAsk)) void act(() => api.settlements.fixCash(tour.id, { action: 'cleared' }), x.fixed); },
        copyLink: () => void copyLink(), linkText: linkOk ? x.linkOk : x.link,
        big: big ? { name: big.name, amount: big.amount, bg: `url("${big.urls[big.i]}")`, pos: `${big.i + 1}/${big.urls.length}`, next: big.urls.length > 1 ? () => setBig({ ...big, i: (big.i + 1) % big.urls.length }) : undefined } : null, bigClose: () => setBig(null),
    };
    useEffect(() => {
        if (!big) return;
        const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setBig(null); };
        window.addEventListener('keydown', esc);
        return () => window.removeEventListener('keydown', esc);
    }, [big]);

    return (
        <AdminLayout activePage="settlements" title={t.title} bare links={[{ label: x.profit, href: rid ? `/admin/settlements/${rid}/profit` : '/admin/settlements/profit' }, { label: t.goRates, href: '/admin/settle-rates' }, { label: t.goLink, href: `/admin/guide-send${rid ? `?rid=${rid}` : ''}` }]}>
            {!tours ? <div className="ss-empty">{x.loading}</div>
                : rid && !tour ? <div className="ss-empty">{x.missing}<br /><a href={`/admin/guide-send?rid=${rid}`} style={{ fontWeight: 700 }}>{x.toSend}</a></div>
                    : <LedgerView v={v} />}
            {big && createPortal(<ReceiptViewer v={v} />, document.body)}
            <Toast text={msg.text} tone={msg.tone} onClose={closeMsg} />
        </AdminLayout>
    );
};

export default AdminLedger;
