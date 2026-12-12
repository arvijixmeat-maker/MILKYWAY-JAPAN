import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, History, ListPlus, Plus, Save, Trash2 } from 'lucide-react';
import { AdminLayout } from '../components/admin/AdminLayout';
import { Button, Card, ChipFilter, Notice, Tabs } from '../components/admin/ui';
import { fmtAdminDateTime } from '../components/admin/ui/date';
import { api } from '../lib/api';
import { useSettleLang, type SettleLang } from '../components/admin/settleLang';

/**
 * 정산 단가표 (2026-12-12 오너 요청) — `/admin/settle-rates`. 서버 규칙 functions/lib/settleRates.ts.
 * 비용 담당 관리자가 공통 항목 · 식사 · 입장료 · 체험 · 연료 · 숙박 · 인건비 단가(₮)를 적어 두면,
 * 가이드를 배정할 때 예약의 일정 · 숙소 · 인원 · 일수로 경비 정산서 초안이 저절로 만들어진다.
 * 화면 글자는 몽골어 기본(2026-12-12 오너 요청), 한국어 전환(브라우저 localStorage `mw-admin-rates-lang`).
 */

type Cat = 'meal' | 'entry' | 'activity' | 'fuel' | 'stay' | 'staff' | 'other';
type Basis = 'person' | 'once' | 'day' | 'personDay' | 'night';
const BASES: Basis[] = ['once', 'person', 'day', 'personDay', 'night'];
interface RateItem {
    id: string; cat: Cat; name: string; label: string; price: number; keywords: string[];
    basis?: Basis; minDays?: number; split?: boolean; staff?: boolean; role?: 'guide' | 'driver'; hotelId?: string; liters?: number; active: boolean;
}
interface Rates { items: RateItem[]; fuelPerLiter: number; updatedAt: string; updatedBy: string; history: { at: string; by: string; summary: string }[] }
type Lang = SettleLang;

/** 공통 항목을 맨 앞에 — 한 번 넣어 두면 모든 투어에 저절로 들어가는 것 */
const CATS: Cat[] = ['other', 'meal', 'entry', 'activity', 'fuel', 'stay', 'staff'];

const T = {
    ko: {
        title: '정산 단가표',
        desc: '여기 단가로 가이드 배정 때 경비 정산서 초안이 저절로 만들어집니다. 금액은 투그릭(₮).',
        cat: { meal: '식사', entry: '입장료', activity: '체험', fuel: '연료', stay: '숙박', staff: '인건비', other: '공통 항목' } as Record<Cat, string>,
        help: {
            meal: '점심이 있는 날마다 1인 단가 × 인원. 점심 글에 키워드가 있으면 그 항목(예: 샌드위치), 키워드가 없는 항목은 기본 점심.',
            entry: '그날 일정 제목 · 내용에 키워드가 있으면 1인 단가 × 인원.',
            activity: '그날 일정에 키워드(승마 · 낙타 · 유목민 방문 …)가 있으면 1인 단가 × 인원.',
            fuel: '그날 일정에 키워드가 맞는 코스: 정액이 있으면 정액, 없으면 리터 × 리터당 휘발유 값. 키워드 없는 코스 = 다른 날 기본.',
            stay: '숙소 이름 키워드 또는 호텔 마스터 연결 → 1실 1박 단가 × 방 수.',
            staff: '가이드 · 기사 하루 일당 × 일수.',
            other: '한 번만 넣어 두면 모든 투어 정산서에 저절로 들어갑니다. 계산 방식만 고르면 인원 · 일수는 투어마다 알아서 맞춰요. 「찾을 말」을 적으면 일정에 그 말이 있는 날 · 투어에만, 「최소 일수」를 적으면 그보다 긴 투어에만 들어갑니다.',
        } as Record<Cat, string>,
        name: '이름(관리자용)', label: '가이드에게 보이는 이름', labelHint: '몽골어로 적어 주세요 (한글 불가)', price: '단가 ₮', keywords: '찾을 말(쉼표로)',
        staff: '가이드 · 기사 포함', liters: '하루 리터', role: '역할', guide: '가이드', driver: '기사', basis: '계산',
        basisOpt: { once: '투어당 한 번', person: '1인당', day: '하루마다', personDay: '1인 × 하루', night: '1박마다' } as Record<Basis, string>,
        cond: '찾을 말(비우면 모든 투어)', minDays: '최소 일수', split: '날짜별로', example: '예시', exampleOf: (p: number, d: number) => `계산 예시: ${p}명 · ${d}일 투어`, people: '명', days: '일',
        seedCommon: '자주 쓰는 공통 항목 넣기',
        hotel: '호텔 마스터', noHotel: '연결 안 함', active: '사용', add: '항목 추가', addHotels: '호텔 마스터에서 한 번에 추가',
        seed: '기본 항목 넣기', seedHint: '아직 항목이 없습니다. 「기본 항목 넣기」로 자주 쓰는 항목을 넣고 단가만 채워도 됩니다.',
        fuelPerLiter: '휘발유 1리터 ₮', save: '저장', saving: '저장 중…', saved: '저장했습니다.', unsaved: '저장하지 않은 변경이 있습니다.',
        last: '마지막 수정', history: '변경 이력', noHistory: '아직 이력이 없습니다.', empty: '이 분류에 항목이 없습니다.', del: '삭제',
        loading: '불러오는 중…',
    },
    mn: {
        title: 'Зардлын үнийн жагсаалт',
        desc: 'Хөтөч томилоход энэ үнээр зардлын тооцооны ноорог автоматаар гарна. Дүн төгрөгөөр (₮).',
        cat: { meal: 'Хоол', entry: 'Тасалбар', activity: 'Үйл ажиллагаа', fuel: 'Шатахуун', stay: 'Байр', staff: 'Цалин', other: 'Нийтлэг зардал' } as Record<Cat, string>,
        help: {
            meal: 'Өдрийн хоолтой өдөр бүр: 1 хүний үнэ × хүний тоо. Түлхүүр үг таарвал тэр (жишээ: сэндвич), түлхүүр үггүй нь үндсэн өдрийн хоол.',
            entry: 'Тухайн өдрийн хөтөлбөрт түлхүүр үг байвал 1 хүний үнэ × хүний тоо.',
            activity: 'Тухайн өдрийн хөтөлбөрт түлхүүр үг (морь · тэмээ · малчин айл …) байвал 1 хүний үнэ × хүний тоо.',
            fuel: 'Түлхүүр үг таарсан маршрут: тогтмол дүн байвал түүгээр, үгүй бол литр × 1 литрийн үнэ. Түлхүүр үггүй нь бусад өдрийн үндсэн.',
            stay: 'Байрны нэрийн түлхүүр үг эсвэл зочид буудлын бүртгэл → 1 өрөө 1 шөнийн үнэ × өрөөний тоо.',
            staff: 'Хөтөч · жолоочийн өдрийн цалин × өдөр.',
            other: 'Нэг удаа оруулахад бүх аялалын тооцоонд автоматаар орно. Тооцох аргаа сонговол хүн · өдрийг аялал бүрт тааруулна. 「Түлхүүр үг」 бичвэл хөтөлбөрт тэр үг орсон өдөр · аялалд л, 「Хамгийн бага өдөр」 бичвэл түүнээс урт аялалд л орно.',
        } as Record<Cat, string>,
        name: 'Нэр (ажилтанд)', label: 'Хөтөчид харагдах нэр', labelHint: 'Монголоор бичнэ үү (солонгос үсэг болохгүй)', price: 'Үнэ ₮', keywords: 'Түлхүүр үг (таслалаар)',
        staff: 'Хөтөч · жолооч орно', liters: 'Өдрийн литр', role: 'Үүрэг', guide: 'Хөтөч', driver: 'Жолооч', basis: 'Тооцоо',
        basisOpt: { once: 'Аялалд нэг удаа', person: '1 хүнд', day: 'Өдөр бүр', personDay: '1 хүн × өдөр', night: 'Шөнө бүр' } as Record<Basis, string>,
        cond: 'Түлхүүр үг (хоосон бол бүх аялал)', minDays: 'Хамгийн бага өдөр', split: 'Өдрөөр', example: 'Жишээ', exampleOf: (p: number, d: number) => `Тооцооны жишээ: ${p} хүн · ${d} өдөр`, people: 'хүн', days: 'өдөр',
        seedCommon: 'Түгээмэл нийтлэг зардал нэмэх',
        hotel: 'Зочид буудал', noHotel: 'Холбохгүй', active: 'Ашиглах', add: 'Мөр нэмэх', addHotels: 'Зочид буудлуудыг бүгдийг нэмэх',
        seed: 'Үндсэн мөрүүд нэмэх', seedHint: 'Одоогоор мөр алга. 「Үндсэн мөрүүд нэмэх」 дарж үнээ бөглөхөд болно.',
        fuelPerLiter: 'Бензин 1 литр ₮', save: 'Хадгалах', saving: 'Хадгалж байна…', saved: 'Хадгаллаа.', unsaved: 'Хадгалаагүй өөрчлөлт байна.',
        last: 'Сүүлд засварласан', history: 'Өөрчлөлтийн түүх', noHistory: 'Түүх алга.', empty: 'Энэ ангилалд мөр алга.', del: 'Устгах',
        loading: 'Ачаалж байна…',
    },
};

const HANGUL = /[ᄀ-ᇿ㄰-㆏가-힯]/;
const newId = () => `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const num = (v: string) => { const n = Number(String(v).replace(/[^\d.]/g, '')); return Number.isFinite(n) ? n : 0; };
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const blank = (cat: Cat): RateItem => ({
    id: newId(), cat, name: '', label: '', price: 0, keywords: [], active: true,
    ...(cat === 'other' ? { basis: 'once' as Basis } : {}), ...(cat === 'staff' ? { role: 'guide' as const } : {}),
});

/** 처음 쓸 때 넣는 자주 쓰는 항목(단가는 비워 둠) — 키워드는 일정 글(일본어)과 몽골어 */
const SEED_ITEMS = (): RateItem[] => [
    { ...blank('meal'), name: 'Өдрийн хоол (ресторан)', label: 'Өдрийн хоол' },
    { ...blank('meal'), name: 'Сэндвич өдрийн хоол', label: 'Сэндвич', keywords: ['サンドイッチ', 'сэндвич'] },
    { ...blank('entry'), name: 'Чингисийн морьт хөшөө', label: 'Чингис хааны морьт хөшөө - тасалбар', keywords: ['騎馬像'] },
    { ...blank('entry'), name: 'Мэлхий хад, Тэрэлж', label: 'Тэрэлжийн байгалийн цогцолбор - тасалбар', keywords: ['テレルジ'] },
    { ...blank('activity'), name: 'Морь', label: 'Морь унах', keywords: ['乗馬', 'морь'] },
    { ...blank('activity'), name: 'Тэмээ', label: 'Тэмээ унах', keywords: ['ラクダ', 'тэмээ'] },
    { ...blank('activity'), name: 'Малчин айл', label: 'Малчин айлд зочлох', keywords: ['遊牧民', 'малчин'] },
    { ...blank('activity'), name: 'Нохой чарга', label: 'Нохой чарга', keywords: ['犬ぞり', 'нохой чарга'] },
    { ...blank('fuel'), name: 'Үндсэн (өдөрт)', label: 'Шатахуун', liters: 40 },
    { ...blank('fuel'), name: 'Говийн маршрут (өдөрт)', label: 'Шатахуун (Говь)', keywords: ['ゴビ'], liters: 70 },
    { ...blank('staff'), name: 'Хөтөчийн цалин', label: 'Хөтөчийн өдрийн цалин', role: 'guide' },
    { ...blank('staff'), name: 'Жолоочийн цалин', label: 'Жолоочийн өдрийн цалин', role: 'driver' },
    ...COMMON_SEED(),
];

/** 공통 항목 기본 — 단가는 비워 둠 */
const COMMON_SEED = (): RateItem[] => [
    { ...blank('other'), name: 'Ус', label: 'Ус', basis: 'personDay', staff: true },
    { ...blank('other'), name: 'Кофе, амттан', label: 'Кофе, амттан', basis: 'once' },
    { ...blank('other'), name: 'Салфетка, цаас', label: 'Нойтон салфетка, цаас', basis: 'once' },
    { ...blank('other'), name: 'Нисэх буудлын зогсоол', label: 'Нисэх буудлын зогсоолын төлбөр', basis: 'once' },
    { ...blank('other'), name: 'Замын хураамж', label: 'Замын хураамж', basis: 'day' },
];

/** 공통 항목 한 줄이 「인원 · 일수」 투어에서 몇 개로 계산되는지(서버 draftFromItinerary 와 같은 규칙, 찾을 말은 모든 날 맞는 것으로 봄) */
const commonQty = (i: RateItem, people: number, days: number) => {
    if (i.minDays && days < i.minDays) return 0;
    const ppl = people + (i.staff ? 2 : 0);
    switch (i.basis || 'once') {
        case 'person': return ppl;
        case 'day': return days;
        case 'personDay': return ppl * days;
        case 'night': return Math.max(days - 1, 0);
        default: return 1;
    }
};

const cell: React.CSSProperties = { padding: '6px 8px', borderBottom: '1px solid var(--mw-line)', verticalAlign: 'middle' };
const th: React.CSSProperties = { ...cell, fontSize: 12, fontWeight: 700, color: 'var(--mw-muted)', textAlign: 'left', whiteSpace: 'nowrap' };
const field: React.CSSProperties = {
    height: 34, border: '1px solid var(--mw-field-line)', borderRadius: 6, padding: '0 8px', font: 'inherit', fontSize: 13,
    background: 'var(--mw-surface)', color: 'var(--mw-ink)', minWidth: 0, width: '100%',
};

const AdminSettleRates: React.FC = () => {
    const { lang, setLang } = useSettleLang();
    const t = T[lang];
    const [rates, setRates] = useState<Rates | null>(null);
    const [items, setItems] = useState<RateItem[]>([]);
    const [fuelPerLiter, setFuel] = useState(0);
    const [cat, setCat] = useState<Cat>('other');
    const [exPeople, setExPeople] = useState(4);
    const [exDays, setExDays] = useState(5);
    const [hotels, setHotels] = useState<{ id: string; name: string }[]>([]);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [kwDraft, setKwDraft] = useState<Record<string, string>>({});

    const load = useCallback(async () => {
        setError('');
        try {
            const [res, hs] = await Promise.all([api.settlements.rates(), api.hotels.list().catch(() => [])]);
            const r: Rates = res?.rates;
            setRates(r); setItems(r?.items || []); setFuel(r?.fuelPerLiter || 0); setKwDraft({});
            setHotels((Array.isArray(hs) ? hs : []).filter((h: any) => h?.id).map((h: any) => ({ id: String(h.id), name: String(h.name_kr || h.nameKr || h.name || h.id) })));
        } catch (e) { setError(errText(e)); }
    }, []);
    useEffect(() => { void load(); }, [load]);

    const dirty = useMemo(() => !!rates && (JSON.stringify(items) !== JSON.stringify(rates.items) || fuelPerLiter !== rates.fuelPerLiter), [rates, items, fuelPerLiter]);
    const list = items.filter((i) => i.cat === cat);
    const set = (id: string, p: Partial<RateItem>) => { setNotice(''); setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x))); };
    const badLabel = items.find((i) => HANGUL.test(i.label));

    const save = async () => {
        setBusy(true); setError(''); setNotice('');
        try {
            const res = await api.settlements.saveRates({ items, fuelPerLiter, baseUpdatedAt: rates?.updatedAt || '' });
            setRates(res.rates); setItems(res.rates.items); setFuel(res.rates.fuelPerLiter); setKwDraft({});
            setNotice(t.saved);
        } catch (e) { setError(errText(e)); } finally { setBusy(false); }
    };

    const addHotels = () => {
        const linked = new Set(items.filter((i) => i.cat === 'stay' && i.hotelId).map((i) => i.hotelId));
        const extra = hotels.filter((h) => !linked.has(h.id)).map((h) => ({ ...blank('stay'), name: h.name, hotelId: h.id }));
        setItems((xs) => [...xs, ...extra]);
    };

    const tabs = CATS.map((c) => ({ value: c, label: t.cat[c], count: items.filter((i) => i.cat === c).length }));

    return (
        <AdminLayout activePage="settle-rates" title={t.title} description={t.desc}
            actions={<Button variant="primary" icon={<Save size={15} strokeWidth={1.5} />} onClick={save} disabled={busy || !dirty || !!badLabel}>{busy ? t.saving : t.save}</Button>}>
            <div className="stack" style={{ gap: 14 }}>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                    <ChipFilter<Lang> label="언어 · Хэл" value={lang} onChange={setLang} options={[{ value: 'mn', label: 'Монгол' }, { value: 'ko', label: '한국어' }]} />
                    <span style={{ flex: 1 }} />
                    {rates?.updatedAt && (
                        <span style={{ fontSize: 12, color: 'var(--mw-muted)' }}>{t.last}: {fmtAdminDateTime(rates.updatedAt)}{rates.updatedBy ? ` · ${rates.updatedBy}` : ''}</span>
                    )}
                </div>
                {error && <Notice error>{error}</Notice>}
                {badLabel && <Notice icon={<AlertTriangle size={16} />}>「{badLabel.name}」 — {t.label}: {t.labelHint}</Notice>}
                {notice && !dirty && <Notice>{notice}</Notice>}
                {dirty && <Notice icon={<AlertTriangle size={16} />}>{t.unsaved}</Notice>}
                {!rates && !error && <div style={{ fontSize: 13, color: 'var(--mw-muted)' }}>{t.loading}</div>}
                {rates && items.length === 0 && (
                    <Notice>
                        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                            <span>{t.seedHint}</span>
                            <Button size="sm" icon={<ListPlus size={14} strokeWidth={1.5} />} onClick={() => setItems(SEED_ITEMS())}>{t.seed}</Button>
                        </div>
                    </Notice>
                )}
                {rates && (
                    <Card>
                        <Tabs<Cat> tabs={tabs} value={cat} onChange={setCat} label={t.title} />
                        <p style={{ fontSize: 13, color: 'var(--mw-muted)', lineHeight: 1.6, margin: '12px 0' }}>{t.help[cat]}</p>
                        {cat === 'other' && (
                            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: 13, marginBottom: 12 }}>
                                <span style={{ fontWeight: 700 }}>{t.exampleOf(exPeople, exDays)}</span>
                                <input style={{ ...field, width: 64, textAlign: 'right' }} inputMode="numeric" aria-label={t.people} value={exPeople}
                                    onChange={(e) => setExPeople(Math.max(1, Math.min(99, Math.round(num(e.target.value)) || 1)))} />
                                <span>{t.people}</span>
                                <input style={{ ...field, width: 64, textAlign: 'right' }} inputMode="numeric" aria-label={t.days} value={exDays}
                                    onChange={(e) => setExDays(Math.max(1, Math.min(60, Math.round(num(e.target.value)) || 1)))} />
                                <span>{t.days}</span>
                                <span style={{ color: 'var(--mw-muted)' }}>
                                    · {list.filter((i) => i.active).reduce((a, i) => a + commonQty(i, exPeople, exDays) * i.price, 0).toLocaleString('ja-JP')}₮
                                </span>
                            </div>
                        )}
                        {cat === 'fuel' && (
                            <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, marginBottom: 12, maxWidth: 360 }}>
                                <span style={{ whiteSpace: 'nowrap', fontWeight: 700 }}>{t.fuelPerLiter}</span>
                                <input style={{ ...field, textAlign: 'right' }} inputMode="numeric" value={fuelPerLiter ? fuelPerLiter.toLocaleString('ja-JP') : ''}
                                    placeholder="0" onChange={(e) => { setNotice(''); setFuel(num(e.target.value)); }} />
                            </label>
                        )}
                        <div style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: cat === 'other' ? 1080 : 860 }}>
                                <thead>
                                    <tr>
                                        <th style={th}>{t.active}</th><th style={th}>{t.name}</th>
                                        <th style={th}>{t.label}</th>
                                        <th style={{ ...th, textAlign: 'right' }}>{cat === 'fuel' ? `${t.price} (정액 · тогтмол)` : t.price}</th>
                                        {cat === 'other' && <th style={th}>{t.basis}</th>}
                                        {cat !== 'staff' && <th style={th}>{cat === 'other' ? t.cond : t.keywords}</th>}
                                        {(cat === 'meal' || cat === 'entry' || cat === 'activity' || cat === 'other') && <th style={th}>{t.staff}</th>}
                                        {cat === 'other' && <><th style={th}>{t.minDays}</th><th style={th}>{t.split}</th><th style={{ ...th, textAlign: 'right' }}>{t.example}</th></>}
                                        {cat === 'fuel' && <th style={th}>{t.liters}</th>}
                                        {cat === 'stay' && <th style={th}>{t.hotel}</th>}
                                        {cat === 'staff' && <th style={th}>{t.role}</th>}
                                        <th style={th} />
                                    </tr>
                                </thead>
                                <tbody>
                                    {list.map((i) => (
                                        <tr key={i.id} style={i.active ? undefined : { opacity: 0.55 }}>
                                            <td style={{ ...cell, width: 48 }}><input type="checkbox" checked={i.active} aria-label={t.active} onChange={(e) => set(i.id, { active: e.target.checked })} /></td>
                                            <td style={cell}><input style={field} value={i.name} maxLength={80} onChange={(e) => set(i.id, { name: e.target.value })} /></td>
                                            <td style={cell}>
                                                <input style={{ ...field, ...(HANGUL.test(i.label) ? { borderColor: 'var(--mw-error)' } : {}) }} value={i.label} maxLength={80}
                                                    placeholder={t.labelHint} onChange={(e) => set(i.id, { label: e.target.value })} />
                                            </td>
                                            <td style={{ ...cell, width: 130 }}>
                                                <input style={{ ...field, textAlign: 'right' }} inputMode="numeric" value={i.price ? i.price.toLocaleString('ja-JP') : ''}
                                                    placeholder="0" onChange={(e) => set(i.id, { price: num(e.target.value) })} />
                                            </td>
                                            {cat === 'other' && (
                                                <td style={{ ...cell, width: 130 }}>
                                                    <select style={field} value={i.basis || 'once'} onChange={(e) => {
                                                        const b = e.target.value as Basis;
                                                        set(i.id, { basis: b, ...(b === 'day' || b === 'personDay' || b === 'night' ? {} : { split: undefined }) });
                                                    }}>
                                                        {BASES.map((b) => <option key={b} value={b}>{t.basisOpt[b]}</option>)}
                                                    </select>
                                                </td>
                                            )}
                                            {cat !== 'staff' && (
                                                <td style={cell}>
                                                    <input style={field} value={kwDraft[i.id] ?? i.keywords.join(', ')} maxLength={300}
                                                        onChange={(e) => {
                                                            const v = e.target.value;
                                                            setKwDraft((d) => ({ ...d, [i.id]: v }));
                                                            set(i.id, { keywords: v.split(/[,、，]/).map((k) => k.trim()).filter(Boolean).slice(0, 12) });
                                                        }} />
                                                </td>
                                            )}
                                            {(cat === 'meal' || cat === 'entry' || cat === 'activity' || cat === 'other') && (
                                                <td style={{ ...cell, width: 110 }}>
                                                    <input type="checkbox" checked={!!i.staff} aria-label={t.staff}
                                                        disabled={cat === 'other' && i.basis !== 'person' && i.basis !== 'personDay'}
                                                        onChange={(e) => set(i.id, { staff: e.target.checked })} />
                                                </td>
                                            )}
                                            {cat === 'other' && (() => {
                                                const daily = i.basis === 'day' || i.basis === 'personDay' || i.basis === 'night';
                                                const q = commonQty(i, exPeople, exDays);
                                                return (
                                                    <>
                                                        <td style={{ ...cell, width: 90 }}>
                                                            <input style={{ ...field, textAlign: 'right' }} inputMode="numeric" value={i.minDays || ''} placeholder="-"
                                                                onChange={(e) => set(i.id, { minDays: num(e.target.value) > 1 ? Math.round(num(e.target.value)) : undefined })} />
                                                        </td>
                                                        <td style={{ ...cell, width: 80 }}>
                                                            <input type="checkbox" checked={!!i.split} disabled={!daily} aria-label={t.split}
                                                                onChange={(e) => set(i.id, { split: e.target.checked || undefined })} />
                                                        </td>
                                                        <td style={{ ...cell, width: 150, textAlign: 'right', fontSize: 12, color: 'var(--mw-muted)', whiteSpace: 'nowrap' }}>
                                                            {q ? <>{q} × {i.price.toLocaleString('ja-JP')} = <b style={{ color: 'var(--mw-ink)' }}>{(q * i.price).toLocaleString('ja-JP')}₮</b></> : '-'}
                                                        </td>
                                                    </>
                                                );
                                            })()}
                                            {cat === 'fuel' && (
                                                <td style={{ ...cell, width: 100 }}>
                                                    <input style={{ ...field, textAlign: 'right' }} inputMode="decimal" value={i.liters || ''} placeholder="L"
                                                        onChange={(e) => set(i.id, { liters: num(e.target.value) || undefined })} />
                                                </td>
                                            )}
                                            {cat === 'stay' && (
                                                <td style={{ ...cell, width: 200 }}>
                                                    <select style={field} value={i.hotelId || ''} onChange={(e) => set(i.id, { hotelId: e.target.value || undefined })}>
                                                        <option value="">{t.noHotel}</option>
                                                        {hotels.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
                                                    </select>
                                                </td>
                                            )}
                                            {cat === 'staff' && (
                                                <td style={{ ...cell, width: 120 }}>
                                                    <select style={field} value={i.role || 'guide'} onChange={(e) => set(i.id, { role: e.target.value === 'driver' ? 'driver' : 'guide' })}>
                                                        <option value="guide">{t.guide}</option><option value="driver">{t.driver}</option>
                                                    </select>
                                                </td>
                                            )}
                                            <td style={{ ...cell, width: 44 }}>
                                                <button type="button" className="btn btn-link btn-sm" aria-label={t.del}
                                                    onClick={() => { setNotice(''); setItems((xs) => xs.filter((x) => x.id !== i.id)); }}><Trash2 size={14} strokeWidth={1.5} /></button>
                                            </td>
                                        </tr>
                                    ))}
                                    {list.length === 0 && (
                                        <tr><td style={{ ...cell, color: 'var(--mw-muted)', fontSize: 13 }} colSpan={10}>{t.empty}</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                        <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                            <Button size="sm" icon={<Plus size={14} strokeWidth={1.5} />} onClick={() => setItems((xs) => [...xs, blank(cat)])}>{t.add}</Button>
                            {cat === 'other' && (() => {
                                const have = new Set(list.map((i) => i.label || i.name));
                                const extra = COMMON_SEED().filter((x) => !have.has(x.label));
                                return extra.length > 0 && (
                                    <Button size="sm" icon={<ListPlus size={14} strokeWidth={1.5} />}
                                        onClick={() => { setNotice(''); setItems((xs) => [...xs, ...extra]); }}>{t.seedCommon}</Button>
                                );
                            })()}
                            {cat === 'stay' && hotels.length > 0 && (
                                <Button size="sm" icon={<ListPlus size={14} strokeWidth={1.5} />} onClick={addHotels}>{t.addHotels}</Button>
                            )}
                        </div>
                    </Card>
                )}
                {rates && (
                    <Card title={t.history}>
                        {rates.history.length === 0 ? <div style={{ fontSize: 13, color: 'var(--mw-muted)' }}>{t.noHistory}</div> : (
                            <div style={{ display: 'grid', gap: 8 }}>
                                {rates.history.map((h, idx) => (
                                    <div key={`${h.at}-${idx}`} style={{ display: 'flex', gap: 10, fontSize: 13, lineHeight: 1.5 }}>
                                        <History size={14} strokeWidth={1.5} style={{ marginTop: 3, flexShrink: 0, color: 'var(--mw-muted)' }} />
                                        <div>
                                            <div style={{ color: 'var(--mw-muted)', fontSize: 12 }}>{fmtAdminDateTime(h.at)}{h.by ? ` · ${h.by}` : ''}</div>
                                            <div>{h.summary}</div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </Card>
                )}
            </div>
        </AdminLayout>
    );
};

export default AdminSettleRates;
