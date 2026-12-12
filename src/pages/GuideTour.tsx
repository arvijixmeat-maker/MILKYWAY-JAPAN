import React, { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { BoxButton, BoxButtonLink, Callout, Spinner, Tabs, TextField, SEED } from '../design-system';
import { LINE_URL, PHONE_HQ } from '../components/common-shell/seed';
import { GUIDE_SAMPLE, GUIDE_SAMPLE_TOKEN } from './guideSample';

/**
 * 가이드 전용 모바일 화면 /guide/:token (2026-12-12, 어드민 남은 작업 1번).
 * 로그인 없이 링크만으로 열림 — 토큰 · 만료 규칙은 functions/lib/guideLinks.ts, 데이터는 /api/guide-view/:token.
 * 탭: 日程 · ホテル · 精算(현장 숙박 · 경비 계산기 — 이 휴대폰에만 저장) · 残金(현지 잔금 받음 체크 → tour_ops).
 */

interface Flight { date: string; time: string; flight: string }
interface Stay {
    /** 실제 숙소 이름(대개 영어) · 다른 이름 · 객실/등급 설명(일본어) */
    name: string; altName?: string; roomType?: string; type: string; address: string; phone: string;
    checkIn: string; checkOut: string; mapUrl: string; roomCount: number | null; occupancy: string;
}
interface Day {
    day: number; date: string; title: string; region: string; summary: string;
    move?: string; note?: string;
    activities: { time: string; title: string; description: string }[];
    meals: Record<string, unknown>;
    stay: Stay | null;
}
interface GuideData {
    expiresAt: string | null;
    /** 관리자 미리보기(열람 기록 안 남김) */
    preview?: boolean;
    /** /guide/sample 견본(가짜 예약 · 저장 안 함) */
    sample?: boolean;
    /** 예약 기준 계산기 저장 키(링크를 다시 만들어도 같음) */
    calcKey?: string;
    tour: {
        reservationNumber: string; productName: string; leadName: string; travelers: number;
        startDate: string; endDate: string; arrival: Flight | null; departure: Flight | null;
        pickupAt: string; pickupFlight: string; customerNote: string; fieldNote: string; guideName: string;
        vehicle: { type: string; plate: string } | null; driver: { name: string; phone: string } | null;
    };
    days: Day[];
    balance: BalanceInfo;
}
interface BalanceInfo {
    amount: number; depositPaid: boolean; collected: boolean; collectedBy: string;
    collectedRole: string; collectedAt: string; canSave: boolean;
}

type Tab = 'days' | 'hotels' | 'calc' | 'zankin';

const yen = (n: number) => `¥${Math.round(n || 0).toLocaleString('ja-JP')}`;
const tugrik = (n: number) => `${Math.round(n || 0).toLocaleString('ja-JP')}₮`;

/** 시작일 + n일 → 「12/24(水)」 */
const dayDate = (start: string, day: number, own: string) => {
    const src = own || start;
    const m = String(src || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return '';
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + (own ? 0 : day - 1));
    return `${d.getMonth() + 1}/${d.getDate()}(${'日月火水木金土'[d.getDay()]})`;
};

const flightLine = (f: Flight | null) => (f ? [f.date, f.time, f.flight].filter(Boolean).join(' ') : '');

const MEAL_LABEL: Record<string, string> = { breakfast: '朝', lunch: '昼', dinner: '夕' };
const mealsLine = (meals: Record<string, unknown>) => Object.entries(MEAL_LABEL)
    .map(([k, label]) => {
        const v = meals?.[k];
        if (v == null || v === '' || v === false) return '';
        return `${label}: ${v === true ? '○' : String(v)}`;
    })
    .filter(Boolean)
    .join(' / ');

const card: React.CSSProperties = {
    background: SEED.color.paperDefault, border: `1px solid ${SEED.color.gray200}`, borderRadius: 8, padding: 16,
};
const label: React.CSSProperties = { fontSize: 12, color: SEED.color.gray600, marginBottom: 2 };
const muted: React.CSSProperties = { fontSize: 13, color: SEED.color.gray600, lineHeight: 1.6 };

/** 사무실 연락처 — 링크가 끊겼을 때도 가이드가 바로 연락할 수 있게 */
const OfficeContact: React.FC = () => (
    <div style={{ ...card, display: 'grid', gap: 8 }}>
        <div style={label}>困ったときは事務所へ</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <BoxButtonLink size="small" variant="outlined" href={`tel:${PHONE_HQ.replace(/[^\d+]/g, '')}`}>電話 {PHONE_HQ}</BoxButtonLink>
            <BoxButtonLink size="small" variant="outlined" href={LINE_URL} target="_blank">LINE</BoxButtonLink>
        </div>
    </div>
);

/* ── 精算(현장 숙박 · 경비 계산기) ── */
interface CalcRow { id: string; label: string; unit: string; qty: string }
/** 예전(링크 기준) 저장 키 — 재발급하면 바뀌어서 입력이 사라졌다. 새 키가 비어 있으면 여기서 한 번 옮겨 온다. */
const legacyCalcKey = (token: string) => `mw-guide-calc:${token.slice(0, 12)}`;
const calcStoreKey = (token: string, key?: string) => (key ? `mw-guide-calc:r:${key}` : legacyCalcKey(token));
const parseNum = (s: string) => {
    const n = Number(String(s || '').replace(/[,\s₮¥]/g, ''));
    return Number.isFinite(n) ? n : 0;
};

const defaultRows = (days: Day[]): CalcRow[] => days
    .filter((d) => d.stay && d.stay.name)
    .map((d) => ({ id: `stay-${d.day}`, label: `${d.day}日目 宿泊 ${d.stay!.name}`, unit: '', qty: String(d.stay!.roomCount || 1) }));

const Calculator: React.FC<{ token: string; storeKey?: string; days: Day[] }> = ({ token, storeKey, days }) => {
    const key = calcStoreKey(token, storeKey);
    const [rows, setRows] = useState<CalcRow[]>(() => {
        for (const k of [key, legacyCalcKey(token)]) {
            try {
                const saved = JSON.parse(localStorage.getItem(k) || 'null');
                if (Array.isArray(saved)) return saved;
            } catch { /* 다음 */ }
        }
        return defaultRows(days);
    });
    useEffect(() => {
        try { localStorage.setItem(key, JSON.stringify(rows)); } catch { /* 저장 공간 없음 */ }
    }, [rows, key]);

    const patch = (id: string, p: Partial<CalcRow>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)));
    const add = (labelText: string) => setRows((rs) => [...rs, { id: `x-${Date.now()}`, label: labelText, unit: '', qty: '1' }]);
    const total = rows.reduce((sum, r) => sum + parseNum(r.unit) * parseNum(r.qty), 0);
    const stayTotal = rows.filter((r) => r.id.startsWith('stay-')).reduce((sum, r) => sum + parseNum(r.unit) * parseNum(r.qty), 0);

    return (
        <div style={{ display: 'grid', gap: 12 }}>
            <Callout variant="info">単価と数量を入れると自動で合計します。入力はこの端末にだけ保存されます。</Callout>
            {rows.map((r) => (
                <div key={r.id} style={{ ...card, display: 'grid', gap: 8 }}>
                    <TextField size="small" label="項目" value={r.label} maxLength={60} showCounter={false} onChange={(e) => patch(r.id, { label: e.target.value })} />
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 88px', gap: 8 }}>
                        <TextField size="small" label="単価(₮)" inputMode="numeric" value={r.unit} onChange={(e) => patch(r.id, { unit: e.target.value })} />
                        <TextField size="small" label={r.id.startsWith('stay-') ? '部屋数' : '数量'} inputMode="numeric" value={r.qty} onChange={(e) => patch(r.id, { qty: e.target.value })} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: 700 }}>{tugrik(parseNum(r.unit) * parseNum(r.qty))}</span>
                        <BoxButton size="xsmall" variant="ghost" onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))}>削除</BoxButton>
                    </div>
                </div>
            ))}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {['食事', '燃料', '入場料', '体験', 'その他'].map((t) => (
                    <BoxButton key={t} size="small" variant="outlined" onClick={() => add(t)}>＋ {t}</BoxButton>
                ))}
            </div>
            <div style={{ ...card, background: SEED.color.gray50 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', ...muted }}><span>宿泊</span><span>{tugrik(stayTotal)}</span></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', ...muted }}><span>経費</span><span>{tugrik(total - stayTotal)}</span></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 18, marginTop: 6 }}><span>合計</span><span>{tugrik(total)}</span></div>
            </div>
            <BoxButton size="small" variant="ghost" onClick={() => { if (window.confirm('入力を消して最初の状態に戻しますか？')) setRows(defaultRows(days)); }}>最初の状態に戻す</BoxButton>
        </div>
    );
};

/* ── 残金 ── */
const BalancePanel: React.FC<{ token: string; data: GuideData; onChange: (b: BalanceInfo) => void }> = ({ token, data, onChange }) => {
    const preview = !!data.preview;
    const b = data.balance;
    const [by, setBy] = useState(data.tour.guideName || '');
    const [saving, setSaving] = useState(false);
    const [err, setErr] = useState('');

    const send = async (collected: boolean) => {
        if (collected && !window.confirm(`${yen(b.amount)} を受け取ったと記録しますか？`)) return;
        if (!collected && !window.confirm('受け取りの記録を取り消しますか？')) return;
        setSaving(true); setErr('');
        if (data.sample) { // 견본은 이 화면에서만 바뀐다
            onChange({ ...b, collected, collectedBy: collected ? by : '', collectedRole: collected ? 'guide' : '', collectedAt: collected ? new Date().toISOString().slice(0, 10) : '' });
            setSaving(false);
            return;
        }
        try {
            const res = await fetch(`/api/guide-view/${encodeURIComponent(token)}/balance`, {
                method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ collected, by }),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(json.error || '保存できませんでした。');
            onChange({ ...b, ...json });
        } catch (e: any) {
            setErr(e.message || '保存できませんでした。');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div style={{ display: 'grid', gap: 12 }}>
            <div style={card}>
                <div style={label}>現地でお受け取りする残金(現金・円)</div>
                <div style={{ fontSize: 28, fontWeight: 700 }}>{yen(b.amount)}</div>
                {!b.depositPaid && <div style={{ ...muted, color: SEED.color.danger, marginTop: 4 }}>予約金の入金が確認できていません。受け取る前に事務所へ確認してください。</div>}
            </div>
            {b.collected ? (
                <Callout variant="info" title="受け取り済み">
                    {b.collectedAt} ・ {b.collectedBy}{b.collectedRole && b.collectedRole !== 'guide' ? '(事務所で記録)' : ''}
                </Callout>
            ) : null}
            {preview ? (
                <Callout variant="info">관리자 미리보기에서는 잔금을 기록하지 않습니다. 수금 체크보드에서 기록하세요.</Callout>
            ) : !b.canSave ? (
                <Callout variant="warning">現在ここでは記録できません。受け取ったら事務所に連絡してください。</Callout>
            ) : b.collected ? (
                b.collectedRole === 'guide' || !b.collectedRole
                    ? <BoxButton variant="outlined" fullWidth loading={saving} onClick={() => send(false)}>受け取りを取り消す</BoxButton>
                    : null
            ) : (
                <div style={{ ...card, display: 'grid', gap: 10 }}>
                    <TextField label="受け取った人" value={by} maxLength={40} showCounter={false} onChange={(e) => setBy(e.target.value)} />
                    <BoxButton size="large" fullWidth loading={saving} disabled={!by.trim()} onClick={() => send(true)}>残金を受け取りました</BoxButton>
                </div>
            )}
            {err && <Callout variant="danger">{err}</Callout>}
        </div>
    );
};

export const GuideTour: React.FC = () => {
    const { token = '' } = useParams();
    const [data, setData] = useState<GuideData | null>(null);
    const [error, setError] = useState('');
    const [tab, setTab] = useState<Tab>('days');

    useEffect(() => {
        document.title = 'ガイド用ツアー情報';
        (async () => {
            if (token === GUIDE_SAMPLE_TOKEN) { setData(GUIDE_SAMPLE as GuideData); return; }
            try {
                const preview = new URLSearchParams(window.location.search).get('preview') === '1';
                const res = await fetch(`/api/guide-view/${encodeURIComponent(token)}${preview ? '?preview=1' : ''}`, { cache: 'no-store' });
                const json = await res.json().catch(() => ({}));
                if (!res.ok) throw new Error(json.error || 'このリンクは無効か、期限が切れています。');
                setData(json);
            } catch (e: any) {
                setError(e.message || '読み込めませんでした。');
            }
        })();
    }, [token]);

    // 같은 호텔에 이어서 묵는 날은 한 줄로
    const hotels = useMemo(() => {
        const out: { stay: Stay; days: number[] }[] = [];
        for (const d of data?.days || []) {
            if (!d.stay?.name) continue;
            const last = out[out.length - 1];
            if (last && last.stay.name === d.stay.name && last.days[last.days.length - 1] === d.day - 1) last.days.push(d.day);
            else out.push({ stay: d.stay, days: [d.day] });
        }
        return out;
    }, [data]);

    const shell: React.CSSProperties = { minHeight: '100vh', background: SEED.color.gray50, fontFamily: SEED.font, color: SEED.color.gray900 };

    if (error) {
        return (
            <div style={{ ...shell, padding: 24 }}>
                <div style={{ maxWidth: 560, margin: '0 auto', display: 'grid', gap: 12 }}>
                    <Callout variant="warning" title="ページを開けません">{error} 新しいリンクは事務所にお問い合わせください。</Callout>
                    <OfficeContact />
                </div>
            </div>
        );
    }
    if (!data) {
        return <div style={{ ...shell, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Spinner /></div>;
    }
    const t = data.tour;

    return (
        <div style={shell}>
            <div style={{ maxWidth: 560, margin: '0 auto', paddingBottom: 40 }}>
                <header style={{ background: SEED.color.paperDefault, padding: '20px 16px 12px', borderBottom: `1px solid ${SEED.color.gray200}` }}>
                    <div style={label}>ガイド用 {t.reservationNumber}</div>
                    <h1 style={{ fontSize: 20, fontWeight: 700, margin: '2px 0 8px', lineHeight: 1.4 }}>{t.productName}</h1>
                    <div style={muted}>
                        {t.startDate} 〜 {t.endDate}<br />
                        代表者 {t.leadName} 様 ・ {t.travelers}名
                        {t.guideName && <><br />担当ガイド {t.guideName}</>}
                    </div>
                </header>
                {data.sample && (
                    <div style={{ background: SEED.color.gray100, padding: '8px 16px', fontSize: 13, color: SEED.color.gray700 }}>
                        見本ページです。実際の予約ではありません。
                    </div>
                )}
                {data.preview && (
                    <div style={{ background: SEED.color.gray100, padding: '8px 16px', fontSize: 13, color: SEED.color.gray700 }}>
                        관리자 미리보기 — 열람 기록에 남지 않습니다.
                    </div>
                )}
                <div style={{ background: SEED.color.paperDefault, position: 'sticky', top: 0, zIndex: 2, borderBottom: `1px solid ${SEED.color.gray200}` }}>
                    <Tabs<Tab>
                        layout="fill"
                        aria-label="表示切り替え"
                        value={tab}
                        onValueChange={setTab}
                        items={[{ value: 'days', label: '日程' }, { value: 'hotels', label: 'ホテル' }, { value: 'calc', label: '精算' }, { value: 'zankin', label: '残金' }]}
                    />
                </div>
                <main style={{ padding: 16, display: 'grid', gap: 12 }}>
                    {tab === 'days' && <>
                        <div style={{ ...card, display: 'grid', gap: 6 }}>
                            {flightLine(t.arrival) && <div><div style={label}>到着便</div>{flightLine(t.arrival)}</div>}
                            {(t.pickupAt || t.pickupFlight) && <div><div style={label}>空港お迎え</div>{[t.pickupAt.replace('T', ' '), t.pickupFlight].filter(Boolean).join(' ・ ')}</div>}
                            {flightLine(t.departure) && <div><div style={label}>出発便</div>{flightLine(t.departure)}</div>}
                            {(t.vehicle || t.driver) && <div>
                                <div style={label}>車両・ドライバー</div>
                                {[t.vehicle?.type, t.vehicle?.plate].filter(Boolean).join(' ')}
                                {t.driver && <> ・ {t.driver.name} {t.driver.phone && <a href={`tel:${t.driver.phone.replace(/[^\d+]/g, '')}`} style={{ color: SEED.color.mint700 }}>{t.driver.phone}</a>}</>}
                            </div>}
                        </div>
                        {(t.customerNote || t.fieldNote) && (
                            <div style={card}>
                                {t.customerNote && <><div style={label}>お客様からのご要望</div><div style={{ ...muted, whiteSpace: 'pre-wrap', color: SEED.color.gray900 }}>{t.customerNote}</div></>}
                                {t.fieldNote && <><div style={{ ...label, marginTop: t.customerNote ? 10 : 0 }}>現場メモ</div><div style={{ ...muted, whiteSpace: 'pre-wrap', color: SEED.color.gray900 }}>{t.fieldNote}</div></>}
                            </div>
                        )}
                        {data.days.length === 0 && <Callout>日程はまだ登録されていません。</Callout>}
                        {data.days.map((d) => (
                            <section key={d.day} style={card}>
                                <div style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}>
                                    <strong style={{ color: SEED.color.mint700 }}>{d.day}日目</strong>
                                    <span style={muted}>{dayDate(t.startDate, d.day, d.date)}</span>
                                </div>
                                {d.title && <div style={{ fontWeight: 700, margin: '4px 0 4px' }}>{d.title}</div>}
                                {(d.region || d.move) && (
                                    <div style={{ ...muted, marginBottom: 6 }}>
                                        {[d.region && `エリア ${d.region}`, d.move && `移動 ${d.move}`].filter(Boolean).join(' ・ ')}
                                    </div>
                                )}
                                {d.summary && <div style={{ fontSize: 14, lineHeight: 1.7, marginBottom: 8, whiteSpace: 'pre-wrap' }}>{d.summary}</div>}
                                {d.activities.length > 0 && (
                                    <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 6 }}>
                                        {d.activities.map((a, i) => (
                                            <li key={i} style={{ fontSize: 14, lineHeight: 1.6 }}>
                                                {a.time && <span style={{ color: SEED.color.gray600 }}>{a.time} </span>}{a.title}
                                                {a.description && <div style={{ ...muted, whiteSpace: 'pre-wrap' }}>{a.description}</div>}
                                            </li>
                                        ))}
                                    </ul>
                                )}
                                {d.note && (
                                    <div style={{ marginTop: 8, padding: '8px 10px', background: SEED.color.gray50, borderRadius: 6, fontSize: 13, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
                                        <strong>ポイント</strong> {d.note}
                                    </div>
                                )}
                                {mealsLine(d.meals) && <div style={{ ...muted, marginTop: 8 }}>食事 {mealsLine(d.meals)}</div>}
                                {d.stay?.name && <div style={{ ...muted, marginTop: 4 }}>宿泊 {d.stay.name}{d.stay.roomType ? ` (${d.stay.roomType})` : ''}</div>}
                            </section>
                        ))}
                    </>}

                    {tab === 'hotels' && <>
                        {hotels.length === 0 && <Callout>宿泊先はまだ登録されていません。</Callout>}
                        {hotels.map(({ stay, days }, i) => (
                            <section key={i} style={{ ...card, display: 'grid', gap: 6 }}>
                                <div style={label}>{days.length > 1 ? `${days[0]}〜${days[days.length - 1]}日目` : `${days[0]}日目`}{stay.roomCount ? ` ・ ${stay.roomCount}室` : ''}</div>
                                <div style={{ fontWeight: 700, fontSize: 16 }}>{stay.name}</div>
                                {stay.altName && <div style={muted}>{stay.altName}</div>}
                                {stay.roomType && <div style={muted}>部屋 {stay.roomType}</div>}
                                {stay.address && <div style={muted}>{stay.address}</div>}
                                {(stay.checkIn || stay.checkOut) && <div style={muted}>チェックイン {stay.checkIn || '—'} ・ チェックアウト {stay.checkOut || '—'}</div>}
                                <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                                    {stay.phone && <BoxButtonLink size="small" variant="outlined" href={`tel:${stay.phone.replace(/[^\d+]/g, '')}`}>電話 {stay.phone}</BoxButtonLink>}
                                    {stay.mapUrl && <BoxButtonLink size="small" variant="outlined" href={stay.mapUrl} target="_blank">地図</BoxButtonLink>}
                                </div>
                            </section>
                        ))}
                    </>}

                    {tab === 'calc' && <Calculator token={token} storeKey={data.calcKey} days={data.days} />}
                    {tab === 'zankin' && <BalancePanel token={token} data={data} onChange={(balance) => setData({ ...data, balance })} />}

                    <OfficeContact />
                    {data.expiresAt && <div style={{ ...muted, textAlign: 'center', marginTop: 8 }}>このページはツアー終了後に自動で見られなくなります。</div>}
                </main>
            </div>
        </div>
    );
};

export default GuideTour;
