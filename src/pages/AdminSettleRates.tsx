import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AdminLayout } from '../components/admin/AdminLayout';
import { SdIcon, type SdIconName } from '../components/admin/seed/icons';
import { s } from '../components/admin/seed/style';
import { api } from '../lib/api';
import { MoneyBox, RegionMenu, WayMenu } from '../components/settle/ratesParts';
import { T, type Way } from '../components/settle/ratesText';
import { HANGUL, Toast, errText, newId } from '../components/settle/kit';
import '../styles/settle-screens.css';

/**
 * 정산 단가표 `/admin/settle-rates` (2026-12-30 오너 디자인 — 저장 단추 없이 칸을 떠나면 바로 저장).
 * 고친 칸만 { from, to } 로 보내므로 두 사람이 같이 열어도 서로 덮어쓰지 않는다(functions/lib/settleRates.ts patchRates).
 * 금액 · 이름은 Enter 나 칸을 떠날 때 저장 — 쓰는 도중의 금액(15,000 의 「15」)이 정산에 들어가지 않게.
 */
type Cat = 'meal' | 'entry' | 'activity' | 'stay' | 'fuel' | 'other' | 'staff';
interface Row { id: string; cat: Cat; name: string; price: number; liters: number; byLiter: boolean; way: Way | ''; rc: boolean; region: string; active: boolean }
interface Snap { rows: Row[]; fuel: number; yen: number; hotelsLeft: number }
type Field = 'name' | 'price' | 'liters' | 'way' | 'rc' | 'region';
type Op =
    | { op: 'set'; id: string; field: Field; from: unknown; to: unknown }
    | { op: 'add'; item: Record<string, unknown>; row: Row }
    | { op: 'del'; id: string }
    | { op: 'fuel'; from: number; to: number }
    | { op: 'yen'; from: number; to: number };
interface ServerItem { id: string; cat: Cat; name: string; price: number; basis?: string; staff?: boolean; liters?: number; fixed?: boolean; noRc?: boolean; region?: string; active: boolean }
interface ServerRates { items: ServerItem[]; fuelPerLiter: number; yenRate: number }
interface Reply { rates: ServerRates; hotelsLeft: number; clashes?: { id: string; name: string; field: string }[]; added?: string[] }

const GROUPS: { cat: Cat; name: string; icon: SdIconName }[][] = [
    [{ cat: 'meal', name: 'Хоол', icon: 'food' }, { cat: 'entry', name: 'Тасалбар', icon: 'pass' }, { cat: 'activity', name: 'Үйл ажиллагаа', icon: 'compass' }],
    [{ cat: 'stay', name: 'Байр', icon: 'bed' }, { cat: 'fuel', name: 'Шатахуун', icon: 'pump' }, { cat: 'other', name: 'Нийтлэг зардал', icon: 'carton' }, { cat: 'staff', name: 'Цалин', icon: 'people' }],
];
const UNDO_MS = 8000;
const hasWay = (c: Cat) => c !== 'stay' && c !== 'fuel';
const hasRegion = (c: Cat) => c !== 'fuel' && c !== 'staff';

/** 서버 wayOf 와 같은 규칙 */
const wayOf = (i: ServerItem): Way | '' => {
    if (!hasWay(i.cat)) return '';
    if (i.cat === 'staff') return i.basis === 'person' ? (i.staff ? 'gg' : 'g') : 'd';
    if (i.basis === 'day') return 'd';
    if (i.cat === 'other' && i.basis !== 'person') return (i.basis as Way) || 'once';
    return i.staff ? 'gg' : 'g';
};
const snapOf = (r: Reply): Snap => ({
    rows: r.rates.items.map((i) => ({
        id: i.id, cat: i.cat, name: i.name, price: i.price, liters: i.liters || 0, byLiter: i.cat === 'fuel' && !i.price && !i.fixed && !!i.liters,
        way: wayOf(i), rc: !i.noRc, region: i.region || '', active: i.active,
    })),
    fuel: r.rates.fuelPerLiter, yen: r.rates.yenRate, hotelsLeft: r.hotelsLeft || 0,
});
const applyOps = (base: Snap, ops: Op[]): Snap => ops.reduce<Snap>((v, o) => {
    if (o.op === 'fuel') return { ...v, fuel: o.to };
    if (o.op === 'yen') return { ...v, yen: o.to };
    if (o.op === 'del') return { ...v, rows: v.rows.filter((r) => r.id !== o.id) };
    if (o.op === 'add') return v.rows.some((r) => r.id === o.row.id) ? v : { ...v, rows: [...v.rows, o.row] };
    return { ...v, rows: v.rows.map((r) => (r.id === o.id ? { ...r, [o.field]: o.to } : r)) };
}, base);

const without = <V,>(all: Record<string, V>, id: string) => Object.fromEntries(Object.entries(all).filter(([k]) => k !== id));
const digits = (t: string) => t.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 10);
const commas = (t: string) => digits(t).replace(/\B(?=(\d{3})+$)/g, ',');
/** 환율은 소수 둘째 자리까지(22.45) */
const decimal = (t: string) => {
    const [a, ...rest] = t.replace(/,/g, '.').replace(/[^\d.]/g, '').split('.');
    const head = a.replace(/^0+(?=\d)/, '').slice(0, 6);
    return rest.length ? `${head || '0'}.${rest.join('').slice(0, 2)}` : head;
};
const focusBox = (k: string) => window.setTimeout(() => {
    const el = document.querySelector<HTMLInputElement>(`[data-k="${CSS.escape(k)}"]`);
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el.focus({ preventScroll: true });
    el.select();
}, 60);

interface Fresh { cat: Cat; name: string; price: string; way: Way | ''; rc: boolean; region: string }

const AdminSettleRates: React.FC = () => {
    const [base, setBase] = useState<Snap | null>(null);
    /** 아직 서버 답을 못 받은 것 — sending(보내는 중) 다음에 queue */
    const sending = useRef<Op[]>([]);
    const queue = useRef<Op[]>([]);
    const [, bump] = useState(0);
    const redraw = useCallback(() => bump((n) => n + 1), []);
    const [state, setState] = useState<'' | 'saved' | 'failed'>('');
    const [error, setError] = useState('');
    const closeError = useCallback(() => setError(''), []);
    /** 지금 쓰고 있는 금액 칸(칸을 떠나면 저장) */
    const [draft, setDraft] = useState<{ k: string; text: string } | null>(null);
    const [names, setNames] = useState<Record<string, string>>({});
    const [gone, setGone] = useState<Record<string, number>>({});
    const [menu, setMenu] = useState('');
    const [fresh, setFresh] = useState<Fresh | null>(null);
    const [adding, setAdding] = useState(false);

    const load = useCallback(() => api.settlements.rates().then((r: Reply) => setBase(snapOf(r))), []);
    useEffect(() => { load().catch((e: unknown) => setError(errText(e))); }, [load]);

    const wire = (ops: Op[]) => ops.map((o) => (o.op === 'add' ? { op: 'add', item: o.item } : o));
    const flush = useRef<() => void>(() => undefined);
    useEffect(() => {
        let timer = 0;
        let live = true;
        flush.current = async () => {
            if (sending.current.length || !queue.current.length) return;
            window.clearTimeout(timer);
            sending.current = queue.current;
            queue.current = [];
            try {
                const res: Reply = await api.settlements.patchRates(wire(sending.current));
                sending.current = [];
                if (!live) return;
                setBase(snapOf(res));
                setState('saved');
                if (res.clashes?.length) setError(T.clash([...new Set(res.clashes.map((c) => c.name).filter(Boolean))].join(', ')));
            } catch (e) {
                const status = Number((e as { status?: number })?.status) || 0;
                if (status >= 400 && status < 500) {
                    // 서버가 안 받는 값 — 저장된 값으로 되돌린다
                    sending.current = [];
                    if (!live) return;
                    setState('');
                    setError(errText(e));
                    load().catch(() => undefined);
                } else {
                    // 인터넷이 끊긴 것 — 고친 것을 들고 있다가 다시 보낸다
                    queue.current = [...sending.current, ...queue.current];
                    sending.current = [];
                    if (!live) return;
                    setState('failed');
                    timer = window.setTimeout(() => flush.current(), 5000);
                    redraw();
                    return;
                }
            }
            redraw();
            flush.current();
        };
        return () => { live = false; window.clearTimeout(timer); };
    }, [load, redraw]);

    const push = useCallback((op: Op) => {
        const last = op.op === 'set' ? queue.current.find((o): o is Extract<Op, { op: 'set' }> => o.op === 'set' && o.id === op.id && o.field === op.field) : undefined;
        if (last && op.op === 'set') last.to = op.to; else queue.current = [...queue.current, op];
        redraw();
        flush.current();
    }, [redraw]);

    // 큐는 ref — 바뀔 때마다 redraw 로 다시 그린다
    const view = base ? applyOps(base, [...sending.current, ...queue.current]) : null;
    const rowOf = (id: string) => view?.rows.find((r) => r.id === id);

    const commitPrice = (d: { k: string; text: string } | null) => {
        if (!d || !view) return;
        if (d.k === 'yen') { const to = Number(decimal(d.text)) || 0; if (to !== view.yen) push({ op: 'yen', from: view.yen, to }); return; }
        const to = Number(digits(d.text)) || 0;
        if (d.k === 'fuel') { if (to !== view.fuel) push({ op: 'fuel', from: view.fuel, to }); return; }
        const r = rowOf(d.k);
        if (!r) return;
        const field = r.byLiter ? 'liters' : 'price';
        if (r[field] !== to) push({ op: 'set', id: r.id, field, from: r[field], to });
    };
    const commitName = (id: string) => {
        const text = names[id];
        if (text === undefined) return;
        const to = text.trim().slice(0, 80);
        // 한글은 가이드 화면에 나가지 않게 저장하지 않고 둔다(줄 아래 안내)
        if (HANGUL.test(to)) return;
        setNames((all) => without(all, id));
        const r = rowOf(id);
        if (r && to && to !== r.name) push({ op: 'set', id, field: 'name', from: r.name, to });
    };

    /* 창을 닫거나 다른 화면으로 가면 쓰던 칸 · 지우기로 한 줄까지 보낸다 */
    const leave = useRef<(all: boolean) => void>(() => undefined);
    useEffect(() => {
        leave.current = (all) => {
            commitPrice(draft);
            Object.keys(names).forEach(commitName);
            if (!all) return;
            const dels = Object.keys(gone).map((id): Op => { window.clearTimeout(gone[id]); return { op: 'del', id }; });
            const ops = [...sending.current, ...queue.current, ...dels];
            queue.current = [];
            if (ops.length) api.settlements.patchRates(wire(ops), true).catch(() => undefined);
        };
    });
    useEffect(() => {
        const hide = () => leave.current(true);
        const show = (e: PageTransitionEvent) => { if (e.persisted) { setGone({}); load().catch(() => undefined); } };
        const vis = () => {
            if (document.visibilityState === 'hidden') { leave.current(false); return; }
            // 돌아왔을 때 다른 사람이 고친 것을 보여 준다
            if (!sending.current.length && !queue.current.length) load().catch(() => undefined);
        };
        window.addEventListener('pagehide', hide);
        window.addEventListener('pageshow', show);
        document.addEventListener('visibilitychange', vis);
        return () => {
            window.removeEventListener('pagehide', hide);
            window.removeEventListener('pageshow', show);
            document.removeEventListener('visibilitychange', vis);
            leave.current(true);
        };
    }, [load]);
    useEffect(() => {
        if (state !== 'failed') return;
        const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [state]);
    useEffect(() => {
        if (!menu) return;
        const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(''); };
        window.addEventListener('keydown', esc);
        return () => window.removeEventListener('keydown', esc);
    }, [menu]);

    const layout = (body: React.ReactNode) => (
        <AdminLayout seed soft activePage="settle-rates" title={T.title}>
            {body}
            <Toast text={error} onClose={closeError} />
        </AdminLayout>
    );
    if (!view) return layout(<div className="sdx-empty">{T.loading}</div>);

    const valOf = (r: Row) => (r.byLiter ? r.liters : r.price);
    const live = view.rows.filter((r) => !gone[r.id]);
    /** Enter 로 넘어가는 순서 = 화면에 보이는 순서 */
    const order: { k: string; name: string; val: number }[] = GROUPS.flat().flatMap((g) => [
        ...(g.cat === 'fuel' ? [{ k: 'fuel', name: T.fuel, val: view.fuel }] : []), ...live.filter((r) => r.cat === g.cat).map((r) => ({ k: r.id, name: r.name, val: valOf(r) })),
    ]);
    const checks = [...(view.yen ? [] : [{ k: 'yen', name: T.rate, val: 0 }]), ...order.filter((o) => o.val <= 1)];

    const price = (k: string, val: number, aria: string, post = '₮') => {
        const text = draft?.k === k ? draft.text : val ? commas(String(val)) : '';
        const n = Number(digits(text)) || 0;
        return {
            k, post, value: text, low: n <= 1, inputMode: 'numeric' as const, placeholder: T.enter, 'aria-label': aria,
            onFocus: (e: React.FocusEvent<HTMLInputElement>) => e.target.select(),
            onChange: (e: React.ChangeEvent<HTMLInputElement>) => { setState((x) => (x === 'saved' ? '' : x)); setDraft({ k, text: commas(e.target.value) }); },
            onBlur: () => { if (draft?.k === k) { commitPrice(draft); setDraft(null); } },
            onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => {
                if (e.key === 'Escape') { setDraft(null); return; }
                if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
                const next = order[order.findIndex((o) => o.k === k) + 1];
                if (next && k !== 'yen') { e.currentTarget.blur(); focusBox(next.k); } else e.currentTarget.blur();
            },
        };
    };
    const set = (r: Row, field: Field, to: unknown) => { if (r[field] !== to) push({ op: 'set', id: r.id, field, from: r[field], to }); };
    const toggle = (k: string) => setMenu(menu === k ? '' : k);
    const pick = (f: () => void) => { f(); setMenu(''); };

    const remove = (r: Row) => {
        const timer = window.setTimeout(() => { setGone((all) => without(all, r.id)); push({ op: 'del', id: r.id }); }, UNDO_MS);
        setGone((g) => ({ ...g, [r.id]: timer }));
    };
    const undo = (id: string) => { window.clearTimeout(gone[id]); setGone((all) => without(all, id)); };

    const openNew = (cat: Cat) => {
        setMenu('');
        setFresh({ cat, name: '', price: '', way: cat === 'staff' ? 'd' : hasWay(cat) ? 'g' : '', rc: false, region: 'all' });
        focusBox('new');
    };
    const freshBad = !!fresh && HANGUL.test(fresh.name);
    const saveNew = () => {
        const name = fresh?.name.trim();
        if (!fresh || !name || freshBad) return;
        const { cat, way } = fresh;
        const region = hasRegion(cat) ? fresh.region : '';
        // 숙박 · 연료는 고르는 칸이 없어 지금처럼 영수증을 받는다
        const rc = hasWay(cat) ? fresh.rc : true;
        const row: Row = { id: newId('r'), cat, name, price: Number(digits(fresh.price)) || 0, liters: 0, byLiter: false, way, rc, region, active: true };
        push({ op: 'add', row, item: { id: row.id, cat, name, price: row.price, way, noRc: !rc, region } });
        setFresh({ ...fresh, name: '', price: '', rc: false });
        setMenu('');
        focusBox('new');
    };
    const newKey = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); saveNew(); }
        if (e.key === 'Escape') { e.stopPropagation(); setFresh(null); }
    };
    const addHotels = async () => {
        if (adding) return;
        setAdding(true);
        try {
            const res: Reply = await api.settlements.addRateHotels();
            setBase(snapOf(res));
            setState('saved');
            if (res.added?.[0]) focusBox(res.added[0]);
        } catch (e) { setError(errText(e)); } finally { setAdding(false); }
    };

    const line = (r: Row) => {
        if (gone[r.id]) {
            return (
                <li key={r.id}>
                    <div role="status" className="rt-gone">
                        <span>{r.name} {T.gone}</span>
                        <button type="button" onClick={() => undo(r.id)}>{T.back}</button>
                    </div>
                </li>
            );
        }
        const typed = names[r.id];
        const val = valOf(r);
        return (
            <li key={r.id} data-row={r.id} style={r.active ? undefined : { opacity: 0.55 }} title={r.active ? undefined : T.off}>
                <div className={`rt-row${hasWay(r.cat) ? '' : ' short'}`}>
                    <div className="rt-name">
                        <input
                            className="rt-nm" aria-label={T.name} title={r.name} value={typed ?? r.name} maxLength={80}
                            onChange={(e) => { const { value } = e.target; setNames((n) => ({ ...n, [r.id]: value })); }} onBlur={() => commitName(r.id)}
                            onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur(); if (e.key === 'Escape') setNames((all) => without(all, r.id)); }}
                        />
                        {hasRegion(r.cat) && <RegionMenu region={r.region} open={menu === `r${r.id}`} toggle={() => toggle(`r${r.id}`)} onPick={(v) => pick(() => set(r, 'region', v))} />}
                    </div>
                    {hasWay(r.cat) && (
                        <WayMenu
                            way={r.way} was={base?.rows.find((b) => b.id === r.id)?.way} rc={r.rc} open={menu === `w${r.id}`} toggle={() => toggle(`w${r.id}`)}
                            onWay={(w) => pick(() => set(r, 'way', w))} onRc={() => set(r, 'rc', !r.rc)}
                        />
                    )}
                    <MoneyBox {...price(r.id, val, `${r.name} ${T.price}`, r.byLiter ? 'L' : '₮')} />
                    <button type="button" className="rt-del" onClick={() => remove(r)} aria-label={`${r.name} ${T.del}`} title={T.del}><SdIcon name="trash" size={18} /></button>
                </div>
                {typed !== undefined && HANGUL.test(typed) && <div className="rt-hint left">{T.hangul}</div>}
                {val === 1 && !r.byLiter && <div className="rt-hint">{T.one}</div>}
            </li>
        );
    };
    const form = (f: Fresh) => (
        <div className="rt-new">
            <div style={s('display:grid;grid-template-columns:minmax(0,1fr) 150px;gap:8px')}>
                <div className="rt-field"><input data-k="new" aria-label={T.name} placeholder={T.name} value={f.name} maxLength={80} autoComplete="off" onChange={(e) => setFresh({ ...f, name: e.target.value })} onKeyDown={newKey} /></div>
                <div className="rt-field"><input aria-label={T.price} placeholder={T.price} value={f.price} inputMode="numeric" autoComplete="off" onChange={(e) => setFresh({ ...f, price: commas(e.target.value) })} onKeyDown={newKey} /><span>₮</span></div>
            </div>
            {freshBad && <div className="rt-hint left" style={{ margin: 0 }}>{T.hangul}</div>}
            <div className="rt-new-foot">
                <div style={s('display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px')}>
                    {hasWay(f.cat) && <WayMenu way={f.way} rc={f.rc} open={menu === 'wnew'} toggle={() => toggle('wnew')} onWay={(way) => pick(() => setFresh({ ...f, way }))} onRc={() => setFresh({ ...f, rc: !f.rc })} />}
                    {hasRegion(f.cat) && <RegionMenu region={f.region} open={menu === 'rnew'} toggle={() => toggle('rnew')} onPick={(region) => pick(() => setFresh({ ...f, region }))} />}
                </div>
                <div style={s('display:flex;gap:8px;margin-left:auto')}>
                    <button type="button" className="rt-btn white" onClick={() => { setFresh(null); setMenu(''); }}>{T.cancel}</button>
                    <button type="button" className="rt-btn go" disabled={!f.name.trim() || freshBad} onClick={saveNew}>{T.save}</button>
                </div>
            </div>
        </div>
    );

    const yenText = draft?.k === 'yen' ? draft.text : view.yen ? String(view.yen) : '';
    return layout(
        <>
            {menu && <button type="button" tabIndex={-1} aria-label={T.close} className="rt-shade" onClick={() => setMenu('')} />}
            <div style={s('display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px')}>
                <div>
                    <h1 className="rt-h1">{T.title}</h1>
                    <p className="rt-desc">
                        {T.desc}
                        {state === 'saved' && <span role="status" className="rt-saved"><SdIcon name="check" size={16} />{T.saved}</span>}
                        {state === 'failed' && <button type="button" role="alert" className="rt-failed" onClick={() => flush.current()}>{T.failed}</button>}
                    </p>
                </div>
                <div className="rt-yen">
                    <span style={s('font-size:14px;color:(gray-700)')}>{T.rate}</span>
                    <b className="num" style={s('font-size:16px;white-space:nowrap')}>¥1 =</b>
                    <div style={{ width: 112 }}>
                        <MoneyBox
                            {...price('yen', view.yen, T.rateAria)} value={yenText} low={!Number(yenText)} inputMode="decimal" placeholder="0"
                            onChange={(e) => { setState((x) => (x === 'saved' ? '' : x)); setDraft({ k: 'yen', text: decimal(e.target.value) }); }}
                        />
                    </div>
                </div>
            </div>
            {checks.length > 0 && (
                <section aria-label={T.checks} className="rt-checks">
                    <b>{T.checks} <span className="num">{checks.length}</span></b>
                    {checks.map((c) => <button key={c.k} type="button" onClick={() => focusBox(c.k)}>{c.name}</button>)}
                </section>
            )}
            <div className="rt-cols">
                {GROUPS.map((col, n) => (
                    <div key={n} className="rt-col">
                        {col.map((g) => (
                            <section key={g.cat} aria-label={g.name} className="rt-card">
                                <h2><SdIcon name={g.icon} size={20} />{g.name}<span className="num">{live.filter((r) => r.cat === g.cat).length + (g.cat === 'fuel' ? 1 : 0)}</span></h2>
                                <ul>
                                    {g.cat === 'fuel' && (
                                        <li><div className="rt-row short"><div className="rt-name"><b className="rt-nm still">{T.fuel}</b></div><MoneyBox {...price('fuel', view.fuel, `${T.fuel} ${T.price}`)} /><span /></div></li>
                                    )}
                                    {view.rows.filter((r) => r.cat === g.cat).map(line)}
                                </ul>
                                {fresh?.cat === g.cat ? form(fresh) : (
                                    <div className="rt-foot">
                                        <button type="button" className="rt-add" onClick={() => openNew(g.cat)}>{T.add}</button>
                                        {g.cat === 'stay' && view.hotelsLeft > 0 && <button type="button" className="rt-btn" disabled={adding} onClick={addHotels}>{T.hotels}</button>}
                                    </div>
                                )}
                            </section>
                        ))}
                    </div>
                ))}
            </div>
        </>,
    );
};

export default AdminSettleRates;
