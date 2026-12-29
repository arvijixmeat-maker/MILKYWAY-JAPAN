import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminLayout } from '../components/admin/AdminLayout';
import { useSettleLang } from '../components/admin/settleLang';
import { api } from '../lib/api';
import { RatesView } from '../components/settle/RatesView';
import { TX } from '../components/settle/ratesText';
import { HANGUL, INK, Toast, errText, fmt, langPills, newId, num, tug } from '../components/settle/kit';
import '../styles/settle-screens.css';

/**
 * 정산 단가표 `/admin/settle-rates` (2026-12-29, 오너 디자인 「단가표 개선」으로 다시 만듦).
 * 분류별 카드에 단가를 바로 적고 Enter 로 다음 칸 → 저장하지 않은 변경 띠에서 「저장」. 이름을 누르면 설정이 펼쳐진다. 모양은 components/settle/RatesView.tsx, 규칙은 functions/lib/settleRates.ts.
 */
type Cat = 'other' | 'meal' | 'entry' | 'activity' | 'fuel' | 'stay' | 'staff';
interface Item {
    id: string; cat: Cat; name: string; label: string; price: number; keywords: string; active: boolean;
    basis?: string; staff?: boolean; minDays?: number; split?: boolean; role?: string; hotelId?: string; liters?: number; fixed?: boolean; per?: string; noRc?: boolean; mode?: string;
    /** 지우기로 표시 — 저장할 때 빠진다(그 전에는 줄이 남아 되돌릴 수 있음) */
    gone?: boolean;
}
interface Snapshot { items: Item[]; fuel: number; yen: string; updatedAt: string }
interface Hotel { id: string; name_kr?: string; name_local?: string; is_active?: number | boolean }

const CATS: Cat[] = ['other', 'meal', 'entry', 'activity', 'fuel', 'stay', 'staff'];
const EMPTY: Snapshot = { items: [], fuel: 0, yen: '', updatedAt: '' };

/** 디자인에 없던 글 */
const X = {
    mn: {
        auto: 'Тооцоонд автоматаар оруулах', pick: 'Сонгож нэмнэ', day: (n: number) => `${n}+ өдөр`, roles: { guide_driver: 'Хөтөч-жолооч', guide: 'Хөтөч', driver: 'Жолооч' } as Record<string, string>,
        badLabel: (n: string) => `«${n}» — хөтөчид харагдах нэрэнд солонгос үсэг байна.`, noName: 'Нэргүй мөр байна.', loading: 'Ачаалж байна…', leave: 'Хадгалаагүй өөрчлөлт байна.', noHotels: 'Нэмэх зочид буудал алга.', hint: 'Дарж нээгээд засна уу.', gone: 'Хадгалахад устна', noPay: 'Цалин автоматаар орохгүй болно',
    },
    ko: {
        auto: '정산서에 자동으로 넣기', pick: '골라 담기', day: (n: number) => `${n}일 이상`, roles: { guide_driver: '가이드 겸 기사', guide: '가이드', driver: '기사' } as Record<string, string>,
        badLabel: (n: string) => `「${n}」 — 가이드에게 보이는 이름에 한글이 있어요.`, noName: '이름이 빈 항목이 있어요.', loading: '불러오는 중…', leave: '저장하지 않은 변경이 있어요.', noHotels: '불러올 호텔이 없어요.', hint: '펼쳐서 고쳐 주세요.', gone: '저장하면 삭제돼요', noPay: '이 일당이 자동으로 안 들어가요',
    },
};

const mk = (cat: Cat, name: string, price: number, x: Partial<Item> = {}): Item => ({ id: newId('r'), cat, name, label: name, price, keywords: '', active: true, ...x });
const isAuto = (i: Item) => (i.mode ? i.mode === 'auto' : i.cat === 'other' || i.cat === 'staff' || i.cat === 'fuel' || !!i.keywords.trim() || !!i.hotelId);
/** 바뀌었는지 비교 — 껐다 켠 칸(false)과 처음부터 없던 칸은 같게 본다 */
const sameKey = (i: Item) => JSON.stringify(Object.entries(i).filter(([, val]) => val !== undefined && val !== false && val !== '').sort(([a], [b]) => a.localeCompare(b)));
/** 이름으로 읽는 인건비 역할 — 서버 roleByName 과 같은 규칙 */
const roleOf = (name: string) => {
    const n = name.toLowerCase();
    if (/гажо|겸|guide.?driver/.test(n) || (/хөтөч/.test(n) && /жолооч/.test(n))) return 'guide_driver';
    return /жолооч|기사|driver/.test(n) ? 'driver' : 'guide';
};
type Raw = Omit<Item, 'keywords'> & { keywords?: string[] };
const fromServer = (r: { items?: Raw[]; fuelPerLiter?: number; yenRate?: number; updatedAt?: string }): Snapshot => ({
    items: (r.items || []).map((i) => ({ ...i, label: i.label || i.name, keywords: (i.keywords || []).join(', ') })),
    fuel: r.fuelPerLiter || 0, yen: r.yenRate ? String(r.yenRate) : '', updatedAt: r.updatedAt || '',
});

const AdminSettleRates: React.FC = () => {
    const { lang, setLang } = useSettleLang();
    const t = TX[lang];
    const x = X[lang];
    const [saved, setSaved] = useState<Snapshot | null>(null);
    const [items, setItems] = useState<Item[]>([]);
    const [fuel, setFuel] = useState(0);
    const [yen, setYen] = useState('');
    const [open, setOpen] = useState<string | null>(null);
    const [more, setMore] = useState(false);
    const [fresh, setFresh] = useState<Record<string, string>>({});
    const [paste, setPaste] = useState(false);
    const [ptext, setPtext] = useState('');
    const [pcat, setPcat] = useState<Cat>('activity');
    const [ok, setOk] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const closeError = useCallback(() => setError(''), []);

    const show = useCallback((s: Snapshot) => { setSaved(s); setItems(s.items); setFuel(s.fuel); setYen(s.yen); }, []);
    useEffect(() => {
        api.settlements.rates().then((r: { rates: Parameters<typeof fromServer>[0] }) => show(fromServer(r.rates))).catch((e: unknown) => setError(errText(e)));
    }, [show]);

    const base = saved || EMPTY;
    const old = useMemo(() => new Map(base.items.map((i) => [i.id, i])), [base]);
    const changes = useMemo(() => {
        const out: string[] = [];
        if (fuel !== base.fuel) out.push(`${t.fuelL} ${tug(base.fuel)} → ${tug(fuel)}`);
        if (num(yen) !== num(base.yen)) out.push(`${t.yenL} ${base.yen || 0}₮ → ${yen || 0}₮`);
        items.forEach((i) => {
            const b = old.get(i.id);
            if (i.gone) { if (b) out.push(`${b.name} ${t.removed}`); return; }
            if (!b) out.push(`${i.name} ${t.added}`);
            else if (b.price !== i.price) out.push(`${i.name} ${tug(b.price)} → ${tug(i.price)}`);
            else if (sameKey(b) !== sameKey(i)) out.push(`${i.name} ${t.edited}`);
        });
        return out;
    }, [items, fuel, yen, base, old, t]);
    const dirty = changes.length > 0;
    /** 지우기로 표시한 줄을 뺀, 저장될 단가 */
    const live = useMemo(() => items.filter((i) => !i.gone), [items]);

    useEffect(() => {
        if (!dirty) return;
        const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [dirty]);

    const change = (f: (list: Item[]) => Item[]) => { setOk(false); setItems(f); };
    const put = (id: string, p: Partial<Item>) => change((list) => list.map((i) => (i.id === id ? { ...i, ...p } : i)));

    const bad = live.find((i) => HANGUL.test(i.label));
    const noName = live.some((i) => !i.name.trim());
    const blocked = !!bad || noName;

    const save = async () => {
        if (blocked || busy) return;
        setBusy(true);
        try {
            const res = await api.settlements.saveRates({
                items: live.map((i) => ({ ...i, keywords: i.keywords.split(/[,、，\n]/).map((k) => k.trim()).filter(Boolean) })),
                fuelPerLiter: fuel, yenRate: num(yen), baseUpdatedAt: base.updatedAt,
            });
            show(fromServer(res.rates));
            setOk(true);
        } catch (e) { setError(errText(e)); } finally { setBusy(false); }
    };
    useEffect(() => {
        if (!ok) return;
        const id = window.setTimeout(() => setOk(false), 4000);
        return () => window.clearTimeout(id);
    }, [ok]);

    const parsed = useMemo(() => ptext.split('\n').map((l) => l.match(/^\s*(.+?)[\t ,;]+₮?\s*([\d,.\s]*\d)\s*₮?\s*$/)).filter((m): m is RegExpMatchArray => !!m).map((m) => {
        const name = m[1].trim();
        return { name, price: Math.round(num(m[2])), hit: live.find((i) => i.name.trim().toLowerCase() === name.toLowerCase()) };
    }), [ptext, live]);
    const priceOn = (i: Item, price: number): Item => (i.cat === 'fuel' ? { ...i, price, fixed: true } : { ...i, price });
    const newOf = (c: Cat, name: string, price: number): Item => {
        if (c === 'other') return mk(c, name, price, { basis: 'once' });
        if (c === 'fuel') return price ? mk(c, name, price, { fixed: true }) : mk(c, name, 0, { liters: 0 });
        if (c === 'staff') return mk(c, name, price, { role: roleOf(name), noRc: true });
        return mk(c, name, price);
    };
    const applyPaste = () => {
        change((list) => {
            let next = list.slice();
            parsed.forEach((p) => { if (p.hit) next = next.map((i) => (i.id === p.hit!.id ? priceOn(i, p.price) : i)); else next.push(newOf(pcat, p.name, p.price)); });
            return next;
        });
        setPaste(false);
        setPtext('');
    };

    const addStays = async () => {
        try {
            const res = await api.hotels.list();
            const list: Hotel[] = Array.isArray(res) ? res : res?.hotels || [];
            const rows = list.filter((h) => h.is_active !== 0 && h.is_active !== false && !live.some((i) => i.hotelId === h.id)).map((h) => {
                const name = (h.name_kr || h.name_local || '').trim();
                return { ...mk('stay', name, 0, { hotelId: h.id }), label: HANGUL.test(name) ? (h.name_local && !HANGUL.test(h.name_local) ? h.name_local : 'Байр') : name };
            }).filter((i) => i.name);
            if (!rows.length) { setError(x.noHotels); return; }
            change((prev) => [...prev, ...rows]);
        } catch (e) { setError(errText(e)); }
    };

    /** 이 인건비 줄을 지우면 일당이 저절로 안 들어가는지 — 겸직은 가이드 · 기사 줄이 둘 다 남으면 그 둘로 들어간다 */
    const noPayWithout = (i: Item) => {
        if (i.cat !== 'staff' || !i.active) return false;
        const has = (role: string) => live.some((k) => k.cat === 'staff' && k.active && (k.role || roleOf(k.name)) === role);
        const role = i.role || roleOf(i.name);
        return !has(role) && !(role === 'guide_driver' && has('guide') && has('driver'));
    };
    const row = (i: Item) => {
        const fixed = i.cat === 'fuel' && !!(i.price || i.fixed);
        const lit = i.cat === 'fuel' && !fixed;
        const val = (lit ? i.liters : i.price) || 0;
        const isOpen = open === i.id && !i.gone;
        const pickOne = (name: string, on: boolean, p: Partial<Item>) => ({ name, on, pick: () => put(i.id, p), bg: on ? INK : '#fff', ink: on ? '#fff' : INK, line: on ? INK : '#dcdee3' });
        const basis = i.basis || 'once';
        const per = basis === 'person';
        const opts = i.cat === 'other' ? [
            pickOne(t.b_once, basis === 'once', { basis: 'once', staff: false }), pickOne(t.b_day, basis === 'day', { basis: 'day', staff: false }),
            pickOne(t.w_g, per && !i.staff, { basis: 'person', staff: false }), pickOne(t.w_gs, per && !!i.staff, { basis: 'person', staff: true }),
            // 디자인에 없는 예전 계산 방식은 그 방식을 쓰는 항목에만 보여 준다
            ...(old.get(i.id)?.basis === 'night' || basis === 'night' ? [pickOne(t.b_night, basis === 'night', { basis: 'night', staff: false })] : []),
            ...(old.get(i.id)?.basis === 'personDay' || basis === 'personDay' ? [pickOne(t.b_personDay, basis === 'personDay', { basis: 'personDay' })] : []),
        ] : i.cat === 'stay' ? [pickOne(t.p_team, i.per === 'team', { per: 'team' }), pickOne(t.p_room, i.per !== 'team', { per: 'rooms' })]
            : i.cat === 'fuel' ? [
                pickOne(t.byLiter, lit, { fixed: false, price: 0, liters: i.liters || 40 }),
                pickOne(t.byFixed, fixed, { fixed: true, price: fixed ? i.price : Math.round((i.liters || 0) * fuel) }),
            ] : i.cat === 'staff' ? [] : [pickOne(t.w_g, !i.staff, { staff: false }), pickOne(t.w_gs, !!i.staff, { staff: true })];
        const how = i.cat === 'fuel' || i.cat === 'staff' ? t.perDay : opts.find((o) => o.on)?.name || '';
        return {
            key: i.id, name: i.name, gone: !!i.gone, op: i.gone ? 0.5 : i.active ? 1 : 0.55, opts,
            unit: i.gone ? [x.gone, noPayWithout(i) ? x.noPay : ''].filter(Boolean).join(' · ') : [i.active ? '' : t.off, how, i.minDays ? x.day(i.minDays) : ''].filter(Boolean).join(' · '),
            open: isOpen, rot: isOpen ? '180deg' : '0deg', toggle: () => { setOpen(isOpen ? null : i.id); setMore(false); },
            onName: (e: React.ChangeEvent<HTMLInputElement>) => { const name = e.target.value; put(i.id, { name, label: i.label === i.name ? name : i.label, ...(i.cat === 'staff' ? { role: roleOf(name) } : {}) }); },
            miss: !val && i.active, post: lit ? 'L' : '₮', aria: `${i.name} ${t.hPrice}`, text: val ? fmt(val) : '',
            onPrice: (e: React.ChangeEvent<HTMLInputElement>) => put(i.id, lit ? { liters: num(e.target.value) } : { price: Math.round(num(e.target.value)) }),
            rc: !i.noRc, onRc: (e: React.ChangeEvent<HTMLInputElement>) => put(i.id, { noRc: !e.target.checked }),
            more, toggleMore: () => setMore(!more), label: i.label, sameLabel: i.label === i.name, bad: HANGUL.test(i.label), onLabel: (e: React.ChangeEvent<HTMLInputElement>) => put(i.id, { label: e.target.value }),
            hasKw: i.cat !== 'staff', kw: i.keywords, onKw: (e: React.ChangeEvent<HTMLInputElement>) => put(i.id, { keywords: e.target.value }),
            active: i.active, onActive: (e: React.ChangeEvent<HTMLInputElement>) => put(i.id, { active: e.target.checked }),
            hasAuto: i.cat === 'meal' || i.cat === 'other', auto: isAuto(i), onAuto: (e: React.ChangeEvent<HTMLInputElement>) => put(i.id, { mode: e.target.checked ? 'auto' : 'pick' }),
            hasMin: i.cat === 'other', minDays: i.minDays || '', onMin: (e: React.ChangeEvent<HTMLInputElement>) => put(i.id, { minDays: num(e.target.value) || undefined }),
            delL: `${i.name} ${t.del}`, backL: `${i.name} ${t.revert}`, del: () => { put(i.id, { gone: true }); if (isOpen) setOpen(null); }, back: () => put(i.id, { gone: undefined }),
        };
    };

    const addNew = (c: Cat) => {
        const name = (fresh[c] || '').trim();
        if (!name) return;
        const item = newOf(c, name, 0);
        change((list) => [...list, item]);
        setFresh((f) => ({ ...f, [c]: '' }));
        // 이름을 넣으면 바로 단가 칸으로
        window.setTimeout(() => document.getElementById(`sr-${item.id}`)?.focus(), 60);
    };
    const group = (c: Cat) => {
        const mine = items.filter((i) => i.cat === c);
        return {
            key: c, name: t.cat[c], isFuel: c === 'fuel', rows: mine.map(row), stayEmpty: c === 'stay' && !mine.length,
            addPh: t.newRow, newName: fresh[c] || '', onNewName: (e: React.ChangeEvent<HTMLInputElement>) => setFresh((f) => ({ ...f, [c]: e.target.value })),
            enter: (e: React.KeyboardEvent) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); addNew(c); } },
            add: () => addNew(c), typing: !!fresh[c],
        };
    };
    const cols = [{ rate: true, groups: (['meal', 'entry', 'activity'] as const).map(group) }, { rate: false, groups: (['stay', 'fuel', 'other', 'staff'] as const).map(group) }];

    /** Enter · 위아래 화살표로 단가 칸 사이를 옮겨 다님 */
    const next = (e: React.KeyboardEvent<HTMLInputElement>) => {
        const down = (e.key === 'Enter' && !e.nativeEvent.isComposing) || e.key === 'ArrowDown';
        if (!down && e.key !== 'ArrowUp') return;
        e.preventDefault();
        const all = [...document.querySelectorAll<HTMLInputElement>('.sr-pg input[data-price]')];
        all[all.indexOf(e.currentTarget) + (down ? 1 : -1)]?.focus();
    };

    const v = {
        t, x, ...langPills(lang, setLang),
        pasteOpen: paste, togglePaste: () => setPaste(!paste), pasteText: ptext, onPaste: (e: React.ChangeEvent<HTMLTextAreaElement>) => setPtext(e.target.value), pasteCat: pcat,
        onPasteCat: (e: React.ChangeEvent<HTMLSelectElement>) => setPcat(e.target.value as Cat), catOptions: CATS.map((c) => ({ id: c, name: t.cat[c] })),
        pasteRows: parsed.slice(0, 6).map((p) => ({ name: p.name, price: (p.hit?.price ? `${tug(p.hit.price)} → ` : '') + tug(p.price), kind: p.hit ? t.change : t.isNew, ink: p.hit ? '#4d5159' : '#067661' })),
        pasteNone: !parsed.length, pasteOp: parsed.length ? 1 : 0.4, pasteBtn: t.pasteGo(parsed.length), applyPaste,
        fuelText: fuel ? fmt(fuel) : '', onFuel: (e: React.ChangeEvent<HTMLInputElement>) => { setOk(false); setFuel(Math.round(num(e.target.value))); },
        yenText: yen, onYen: (e: React.ChangeEvent<HTMLInputElement>) => { setOk(false); setYen(e.target.value.replace(/[^\d.]/g, '')); }, yenMiss: !num(yen),
        selAll: (e: React.FocusEvent<HTMLInputElement>) => e.target.select(), next,
        cols, addStays, dirty, dirtyText: t.dirty(changes.length),
        dirtyList: bad ? `${x.badLabel(bad.name)} ${x.hint}` : noName ? x.noName : changes.join(' · '), badLabel: blocked || busy, savedMsg: ok && !dirty,
        revert: () => { show(base); setOpen(null); }, save,
    };

    return (
        <AdminLayout activePage="settle-rates" title={t.title} bare>
            {saved ? <RatesView v={v} /> : <div className="ss-empty">{x.loading}</div>}
            <Toast text={error} onClose={closeError} />
        </AdminLayout>
    );
};

export default AdminSettleRates;
