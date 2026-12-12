import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, History, ListPlus, Plus, Save, Trash2 } from 'lucide-react';
import { AdminLayout } from '../components/admin/AdminLayout';
import { Button, Card, ChipFilter, Notice, Tabs } from '../components/admin/ui';
import { fmtAdminDateTime } from '../components/admin/ui/date';
import { api } from '../lib/api';

/**
 * 정산 단가표 (2026-12-12 오너 요청) — `/admin/settle-rates`. 서버 규칙 functions/lib/settleRates.ts.
 * 비용 담당 관리자가 식사 · 입장료 · 체험 · 연료 · 숙박 · 인건비 · 기타 단가(₮)를 적어 두면,
 * 가이드를 배정할 때 예약의 일정 · 숙소 · 인원 · 일수로 경비 정산서 초안이 저절로 만들어진다.
 * 화면 글자는 한국어 기본, 몽골어 전환(브라우저 localStorage `mw-admin-rates-lang`).
 */

type Cat = 'meal' | 'entry' | 'activity' | 'fuel' | 'stay' | 'staff' | 'other';
type Basis = 'person' | 'once' | 'day';
interface RateItem {
    id: string; cat: Cat; name: string; label: string; price: number; keywords: string[];
    basis?: Basis; staff?: boolean; role?: 'guide' | 'driver'; hotelId?: string; liters?: number; active: boolean;
}
interface Rates { items: RateItem[]; fuelPerLiter: number; updatedAt: string; updatedBy: string; history: { at: string; by: string; summary: string }[] }
type Lang = 'ko' | 'mn';

const CATS: Cat[] = ['meal', 'entry', 'activity', 'fuel', 'stay', 'staff', 'other'];

const T = {
    ko: {
        title: '정산 단가표',
        desc: '여기 적은 단가로 가이드 경비 정산서 초안을 만듭니다(정산서 화면은 다음 업데이트). 금액은 투그릭(₮).',
        cat: { meal: '식사', entry: '입장료', activity: '체험', fuel: '연료', stay: '숙박', staff: '인건비', other: '기타' } as Record<Cat, string>,
        help: {
            meal: '점심이 있는 날마다 1인 단가 × 인원. 점심 글에 키워드가 있으면 그 항목(예: 샌드위치), 키워드가 없는 항목은 기본 점심.',
            entry: '그날 일정 제목 · 내용에 키워드가 있으면 1인 단가 × 인원.',
            activity: '그날 일정에 키워드(승마 · 낙타 · 유목민 방문 …)가 있으면 1인 단가 × 인원.',
            fuel: '그날 일정에 키워드가 맞는 코스: 정액이 있으면 정액, 없으면 리터 × 리터당 휘발유 값. 키워드 없는 코스 = 다른 날 기본.',
            stay: '숙소 이름 키워드 또는 호텔 마스터 연결 → 1실 1박 단가 × 방 수.',
            staff: '가이드 · 기사 하루 일당 × 일수.',
            other: '모든 투어에 들어가는 비용(물 · 커피 · 차량 렌트 …). 계산 방식을 고르세요.',
        } as Record<Cat, string>,
        name: '이름(관리자용)', label: '가이드에게 보이는 이름', labelHint: '일본어 · 몽골어 (한글 불가)', price: '단가 ₮', keywords: '찾을 말(쉼표로)',
        staff: '가이드 · 기사 포함', liters: '하루 리터', role: '역할', guide: '가이드', driver: '기사', basis: '계산',
        basisOpt: { person: '1인당', once: '한 번', day: '하루마다' } as Record<Basis, string>,
        hotel: '호텔 마스터', noHotel: '연결 안 함', active: '사용', add: '항목 추가', addHotels: '호텔 마스터에서 한 번에 추가',
        seed: '기본 항목 넣기', seedHint: '아직 항목이 없습니다. 「기본 항목 넣기」로 자주 쓰는 항목을 넣고 단가만 채워도 됩니다.',
        fuelPerLiter: '휘발유 1리터 ₮', save: '저장', saving: '저장 중…', saved: '저장했습니다.', unsaved: '저장하지 않은 변경이 있습니다.',
        last: '마지막 수정', history: '변경 이력', noHistory: '아직 이력이 없습니다.', empty: '이 분류에 항목이 없습니다.', del: '삭제',
        loading: '불러오는 중…',
    },
    mn: {
        title: 'Зардлын үнийн жагсаалт',
        desc: 'Энэ үнээр хөтөчийн зардлын тооцооны ноорог гарна (тооцооны хуудас дараагийн шинэчлэлтэд). Дүн төгрөгөөр (₮).',
        cat: { meal: 'Хоол', entry: 'Тасалбар', activity: 'Үйл ажиллагаа', fuel: 'Шатахуун', stay: 'Байр', staff: 'Цалин', other: 'Бусад' } as Record<Cat, string>,
        help: {
            meal: 'Өдрийн хоолтой өдөр бүр: 1 хүний үнэ × хүний тоо. Түлхүүр үг таарвал тэр (жишээ: сэндвич), түлхүүр үггүй нь үндсэн өдрийн хоол.',
            entry: 'Тухайн өдрийн хөтөлбөрт түлхүүр үг байвал 1 хүний үнэ × хүний тоо.',
            activity: 'Тухайн өдрийн хөтөлбөрт түлхүүр үг (морь · тэмээ · малчин айл …) байвал 1 хүний үнэ × хүний тоо.',
            fuel: 'Түлхүүр үг таарсан маршрут: тогтмол дүн байвал түүгээр, үгүй бол литр × 1 литрийн үнэ. Түлхүүр үггүй нь бусад өдрийн үндсэн.',
            stay: 'Байрны нэрийн түлхүүр үг эсвэл зочид буудлын бүртгэл → 1 өрөө 1 шөнийн үнэ × өрөөний тоо.',
            staff: 'Хөтөч · жолоочийн өдрийн цалин × өдөр.',
            other: 'Бүх аялалд орох зардал (ус · кофе · машин түрээс …). Тооцох аргаа сонгоно уу.',
        } as Record<Cat, string>,
        name: 'Нэр (ажилтанд)', label: 'Хөтөчид харагдах нэр', labelHint: 'Япон · монголоор (солонгос үсэг болохгүй)', price: 'Үнэ ₮', keywords: 'Түлхүүр үг (таслалаар)',
        staff: 'Хөтөч · жолооч орно', liters: 'Өдрийн литр', role: 'Үүрэг', guide: 'Хөтөч', driver: 'Жолооч', basis: 'Тооцоо',
        basisOpt: { person: '1 хүнд', once: 'Нэг удаа', day: 'Өдөр бүр' } as Record<Basis, string>,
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
    { ...blank('meal'), name: '점심(식당)', label: '昼食' },
    { ...blank('meal'), name: '샌드위치 점심', label: 'サンドイッチ', keywords: ['サンドイッチ', 'сэндвич'] },
    { ...blank('entry'), name: '칭기즈칸 기마상 입장료', label: 'チンギスハーン騎馬像 入場料', keywords: ['騎馬像'] },
    { ...blank('entry'), name: '거북바위 · 테를지 국립공원', label: 'テレルジ国立公園 入場料', keywords: ['テレルジ'] },
    { ...blank('activity'), name: '승마', label: '乗馬', keywords: ['乗馬', 'морь'] },
    { ...blank('activity'), name: '낙타 타기', label: 'ラクダ乗り', keywords: ['ラクダ', 'тэмээ'] },
    { ...blank('activity'), name: '유목민 가정 방문', label: '遊牧民宅訪問', keywords: ['遊牧民', 'малчин'] },
    { ...blank('activity'), name: '개썰매', label: '犬ぞり', keywords: ['犬ぞり', 'нохой чарга'] },
    { ...blank('fuel'), name: '기본(하루)', label: '燃料', liters: 40 },
    { ...blank('fuel'), name: '고비 코스(하루)', label: '燃料（ゴビ）', keywords: ['ゴビ'], liters: 70 },
    { ...blank('staff'), name: '가이드 일당', label: 'ガイド日当', role: 'guide' },
    { ...blank('staff'), name: '기사 일당', label: 'ドライバー日当', role: 'driver' },
    { ...blank('other'), name: '물', label: '水', basis: 'day' },
    { ...blank('other'), name: '커피 · 간식', label: 'コーヒー・おやつ', basis: 'once' },
];

const cell: React.CSSProperties = { padding: '6px 8px', borderBottom: '1px solid var(--mw-line)', verticalAlign: 'middle' };
const th: React.CSSProperties = { ...cell, fontSize: 12, fontWeight: 700, color: 'var(--mw-muted)', textAlign: 'left', whiteSpace: 'nowrap' };
const field: React.CSSProperties = {
    height: 34, border: '1px solid var(--mw-field-line)', borderRadius: 6, padding: '0 8px', font: 'inherit', fontSize: 13,
    background: 'var(--mw-surface)', color: 'var(--mw-ink)', minWidth: 0, width: '100%',
};

const AdminSettleRates: React.FC = () => {
    const [lang, setLang] = useState<Lang>(() => { try { return localStorage.getItem('mw-admin-rates-lang') === 'mn' ? 'mn' : 'ko'; } catch { return 'ko'; } });
    const t = T[lang];
    const [rates, setRates] = useState<Rates | null>(null);
    const [items, setItems] = useState<RateItem[]>([]);
    const [fuelPerLiter, setFuel] = useState(0);
    const [cat, setCat] = useState<Cat>('meal');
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
    useEffect(() => { try { localStorage.setItem('mw-admin-rates-lang', lang); } catch { /* 무방 */ } }, [lang]);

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
                    <ChipFilter<Lang> label="언어 · Хэл" value={lang} onChange={setLang} options={[{ value: 'ko', label: '한국어' }, { value: 'mn', label: 'Монгол' }]} />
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
                        {cat === 'fuel' && (
                            <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, marginBottom: 12, maxWidth: 360 }}>
                                <span style={{ whiteSpace: 'nowrap', fontWeight: 700 }}>{t.fuelPerLiter}</span>
                                <input style={{ ...field, textAlign: 'right' }} inputMode="numeric" value={fuelPerLiter ? fuelPerLiter.toLocaleString('ja-JP') : ''}
                                    placeholder="0" onChange={(e) => { setNotice(''); setFuel(num(e.target.value)); }} />
                            </label>
                        )}
                        <div style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 860 }}>
                                <thead>
                                    <tr>
                                        <th style={th}>{t.active}</th><th style={th}>{t.name}</th>
                                        <th style={th}>{t.label}</th>
                                        <th style={{ ...th, textAlign: 'right' }}>{cat === 'fuel' ? `${t.price} (정액 · тогтмол)` : t.price}</th>
                                        {cat !== 'staff' && cat !== 'other' && <th style={th}>{t.keywords}</th>}
                                        {(cat === 'meal' || cat === 'entry' || cat === 'activity') && <th style={th}>{t.staff}</th>}
                                        {cat === 'fuel' && <th style={th}>{t.liters}</th>}
                                        {cat === 'stay' && <th style={th}>{t.hotel}</th>}
                                        {cat === 'staff' && <th style={th}>{t.role}</th>}
                                        {cat === 'other' && <th style={th}>{t.basis}</th>}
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
                                            {cat !== 'staff' && cat !== 'other' && (
                                                <td style={cell}>
                                                    <input style={field} value={kwDraft[i.id] ?? i.keywords.join(', ')} maxLength={300}
                                                        onChange={(e) => {
                                                            const v = e.target.value;
                                                            setKwDraft((d) => ({ ...d, [i.id]: v }));
                                                            set(i.id, { keywords: v.split(/[,、，]/).map((k) => k.trim()).filter(Boolean).slice(0, 12) });
                                                        }} />
                                                </td>
                                            )}
                                            {(cat === 'meal' || cat === 'entry' || cat === 'activity') && (
                                                <td style={{ ...cell, width: 110 }}><input type="checkbox" checked={!!i.staff} aria-label={t.staff} onChange={(e) => set(i.id, { staff: e.target.checked })} /></td>
                                            )}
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
                                            {cat === 'other' && (
                                                <td style={{ ...cell, width: 130 }}>
                                                    <select style={field} value={i.basis || 'once'} onChange={(e) => set(i.id, { basis: e.target.value as Basis })}>
                                                        {(['once', 'day', 'person'] as Basis[]).map((b) => <option key={b} value={b}>{t.basisOpt[b]}</option>)}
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
                                        <tr><td style={{ ...cell, color: 'var(--mw-muted)', fontSize: 13 }} colSpan={8}>{t.empty}</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                        <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                            <Button size="sm" icon={<Plus size={14} strokeWidth={1.5} />} onClick={() => setItems((xs) => [...xs, blank(cat)])}>{t.add}</Button>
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
