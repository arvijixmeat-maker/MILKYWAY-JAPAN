import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { LINE_URL, PHONE_HQ } from '../components/common-shell/seed';
import { GuideView } from '../components/settle/GuideView';
import { TX } from '../components/settle/guideText';
import { INK, addDays, errText, fmt, md, newId, num, tug, weekday } from '../components/settle/kit';
import { ApiError, guideCall, shrinkPhoto, useGuideSettle, type GBalance, type GData, type GRow, type GSettle } from '../components/settle/useGuideSettle';
import { guideSample, GUIDE_SAMPLE_TOKEN } from './guideSample';
import '../styles/settle-screens.css';

/**
 * 가이드 화면 /guide/:token (2026-12-29, 오너 디자인으로 다시 만듦) — 로그인 없이 링크만으로 열림.
 * 출발 전 확인 → 일정 · 잔금 받기(고객 서명) · 지출(오늘 것을 하나씩 물어봄 + 영수증 사진) · 정보 → 마지막 날 제출. 몽골어 기본 · 일본어 전환.
 * 토큰 · 만료 규칙은 functions/lib/guideLinks.ts, 데이터는 /api/guide-view/:token, 모양은 components/settle/GuideView.tsx, 저장은 useGuideSettle.ts.
 */
interface Flight { date: string; time: string; flight: string }
interface Stay { name: string; altName?: string; roomType?: string; phone: string; mapUrl: string; roomCount: number | null; checkIn: string }
interface Day { day: number; date: string; title: string; region: string; summary: string; move?: string; note?: string; activities: { time: string; title: string; description: string }[]; meals: Record<string, unknown>; stay: Stay | null }
interface Guide {
    preview?: boolean; sample?: boolean; calcKey?: string; settlement: GSettle | null; balance: GBalance; days: Day[];
    tour: {
        productName: string; leadName: string; travelers: number; startDate: string; endDate: string; arrival: Flight | null; departure: Flight | null; pickupAt: string; pickupFlight: string;
        customerNote: string; fieldNote: string; guideName: string; vehicle: { type: string; plate: string } | null; driver: { name: string; phone: string } | null;
    };
}
type Lang = 'mn' | 'ja';

/** 디자인에 없던 글 */
const X = {
    mn: {
        loading: 'Ачаалж байна…', dead: 'Энэ холбоос хүчингүй эсвэл хугацаа нь дууссан байна.', deadHint: 'Оффистой холбогдоно уу.', netFail: 'Интернэт холболтоо шалгаад дахин оролдоно уу.', again: 'Дахин оролдох',
        otherYen: 'Өөр дүн авсан', yenH: 'Зочноос хэдэн иен авсан бэ?', yenL: 'Авсан мөнгө (¥)', yenOk: 'Болсон', part: (d: string) => `Үлдэгдэл төлбөр ${d}. Зөрүүг оффис шалгана.`,
        noDueH: 'Зочноос авах мөнгө байхгүй', noDueD: 'Үлдэгдэл төлбөрийг оффис хүлээж авсан байна.', prepH: 'Оффис зардлыг бэлдэж байна', prepD: 'Бэлэн болмогц энд гарна.', askH: 'Оффисоос засвар хүссэн',
        beforeT: 'Аялал эхлээгүй байна', beforeK: 'Эхлэх өдөр', offline: (n: number) => `Интернэтгүй байна. ${n} зүйл утсанд хадгалагдсан.`, sending: 'Илгээж байна…', saving: 'Хадгалж байна…', wait: 'Хадгалж дуусахыг хүлээнэ үү.',
        none: 'Байхгүй', noFlight: 'Нислэг бүртгэгдээгүй. Оффисоос асууна уу.', driver: 'Жолооч', photoFail: 'Зургийг уншиж чадсангүй. Дахин авна уу.', diffK: 'Авах ёстой байсан', signFail: 'Хадгалж чадсангүй. Дахин дарна уу.', close: 'Хаах',
        wk: ['Ня', 'Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя'],
    },
    ja: {
        loading: '読み込み中…', dead: 'このリンクは無効か、期限が切れています。', deadHint: '事務所にご連絡ください。', netFail: '通信状態を確認して、もう一度お試しください。', again: 'もう一度',
        otherYen: '違う金額を受け取った', yenH: 'いくら受け取りましたか？', yenL: '受け取った金額（¥）', yenOk: '決定', part: (d: string) => `残金は${d}です。差額は事務所が確認します。`,
        noDueH: '受け取る残金はありません', noDueD: '残金は事務所で受け取り済みです。', prepH: '事務所が経費を準備しています', prepD: '準備ができると、ここに表示されます。', askH: '事務所からの修正のお願い',
        beforeT: 'ツアーはまだ始まっていません', beforeK: '開始日', offline: (n: number) => `オフラインです。${n}件を携帯に保存しました。`, sending: '提出しています…', saving: '保存しています…', wait: '保存が終わるまでお待ちください。',
        none: 'なし', noFlight: '航空便はまだ登録されていません。事務所に確認してください。', driver: 'ドライバー', photoFail: '写真を読み込めませんでした。撮り直してください。', diffK: '受け取るべき金額', signFail: '保存できませんでした。もう一度押してください。', close: '閉じる',
        wk: ['日', '月', '火', '水', '木', '金', '土'],
    },
};
const EXTRA = ['meal', 'entry', 'activity', 'fuel', 'stay', 'other'];
const WAIVER = '免責同意書をもらってから始めてください';
const RULES: [string, string[]][] = [
    ['安全', ['乗馬・ラクダ体験の前に、必ず免責同意書をもらってください。', '車では全員のシートベルトを確認してください。', '夜は、お客様が一人で遠くへ行かないよう気を配ってください。', '水分と寒さに気をつけ、体調が悪い方がいたらまず事務所に連絡してください。']],
    ['マナー', ['お客様とお酒を飲むこと、お客様のそばでたばこを吸うことは禁止です。', '写真や個人情報をSNSに載せないでください。', '買い物、チップ、追加料金を求めないでください。']],
    ['連絡と時間', ['お迎えには10分前までに着いてください。遅れそうなときはすぐ事務所に連絡してください。', '日程の変更や問題が起きたときは、必ず事務所に連絡してください。']],
];
const yen = (n: number) => `¥${fmt(n)}`;
const tel = (p: string) => `tel:${p.replace(/[^\d+]/g, '')}`;
const mapOf = (n: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${n} Mongolia`)}`;
/** 몽골 시각 지금 */
const nowUB = () => { const s = new Date(Date.now() + 8 * 3600000).toISOString(); return { date: s.slice(0, 10), time: s.slice(11, 16) }; };
const store = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* 저장 불가 */ } } };
const isActualTime = (s: string) => /^\d{1,2}:\d{2}/.test(s);
const hhmm = (s: string) => (isActualTime(s) ? s.replace(/^(\d):/, '0$1:').slice(0, 5) : '');

interface Step { key: string; time: string; title: string; rule: string; stay?: Stay }

const stepsOf = (d: Day, tour: Guide['tour'], isFirst: boolean, isLast: boolean): Step[] => {
    const out: Step[] = [];
    const transfer = d.activities.some((a) => /空港|お迎え|送迎/.test(a.title));
    const pick = tour.pickupAt.replace('T', ' ').split(' ')[1] || tour.arrival?.time || '';
    if (isFirst && !transfer && (pick || tour.arrival)) out.push({ key: 'pick', time: hhmm(pick), title: '空港お迎え', rule: [tour.pickupFlight || tour.arrival?.flight].filter(Boolean).join(' ') });
    d.activities.forEach((a, i) => out.push({ key: `a${i}`, time: hhmm(a.time), title: a.title || a.description, rule: [/乗馬|ラクダ/.test(a.title) ? WAIVER : '', a.title ? a.description : ''].filter(Boolean).join('\n') }));
    const meal = (v: unknown) => (typeof v === 'string' ? v.trim() : v ? 'あり' : '');
    const meals = ([['breakfast', '朝食'], ['lunch', '昼食'], ['dinner', '夕食']] as const).map(([k, l]) => [l, meal(d.meals?.[k])]).filter(([, v]) => v).map(([l, v]) => `${l}：${v}`);
    if (meals.length) out.push({ key: 'meals', time: '', title: '食事', rule: meals.join('\n') });
    if (isLast && !transfer && tour.departure?.time) out.push({ key: 'dep', time: hhmm(tour.departure.time), title: '出発便', rule: tour.departure.flight || '' });
    if (d.stay?.name) out.push({ key: 'stay', time: hhmm(d.stay.checkIn || ''), title: d.stay.name, rule: [d.stay.roomType, d.stay.roomCount ? `${d.stay.roomCount}室` : ''].filter(Boolean).join(' ・ '), stay: d.stay });
    return out;
};

const Plain: React.FC<{ title: string; hint?: string; children?: React.ReactNode }> = ({ title, hint, children }) => (
    <div className="sg-gd" style={{ maxWidth: 480, minHeight: '100dvh', margin: '0 auto', padding: '96px 24px', boxSizing: 'border-box', background: '#fff', color: INK, font: '400 16px/1.6 var(--ss-font)', textAlign: 'center' }}>
        <b style={{ fontSize: 18 }}>{title}</b>
        {hint && <p style={{ color: '#4d5159' }}>{hint}</p>}
        {children}
    </div>
);

const Screen: React.FC<{ data: Guide; token: string; reload: () => Promise<Guide | null> }> = ({ data, token, reload }) => {
    const { tour } = data;
    const local = !!(data.sample || data.preview);
    const keyBase = data.calcKey || token.slice(0, 16);
    const [lang, setLang] = useState<Lang>(() => (store.get('mw-guide-lang') === 'ja' ? 'ja' : 'mn'));
    const x = X[lang];
    const base = TX[lang];
    const [err, setErr] = useState('');
    const rootRef = useRef<HTMLDivElement>(null);

    const refresh = useCallback(async () => { const d = await reload(); if (d) setServerRef.current?.({ settlement: d.settlement, balance: d.balance }); }, [reload]);
    const setServerRef = useRef<((d: GData) => void) | null>(null);
    const onReject = useCallback((e: ApiError) => { setErr(e.message); void refresh(); }, [refresh]);
    const st = useGuideSettle(token, { settlement: data.settlement, balance: data.balance }, `mw-guide-ops:${keyBase}`, local, onReject);
    useEffect(() => { setServerRef.current = st.setServer; }, [st.setServer]);
    // 다른 앱(카메라 · 전화)에서 돌아오면 사무실이 바꾼 내용을 다시 읽는다 — 보내는 중인 것이 있으면 그것부터
    const waitingRef = useRef(0);
    useEffect(() => { waitingRef.current = st.waiting; }, [st.waiting]);
    useEffect(() => {
        if (local) return;
        const again = () => { if (document.visibilityState === 'visible' && !waitingRef.current) void refresh(); };
        document.addEventListener('visibilitychange', again);
        return () => document.removeEventListener('visibilitychange', again);
    }, [local, refresh]);
    useEffect(() => { if (!err) return; const id = window.setTimeout(() => setErr(''), 9000); return () => window.clearTimeout(id); }, [err]);
    const [now, setNow] = useState(nowUB);
    useEffect(() => { const id = window.setInterval(() => setNow(nowUB()), 60000); return () => window.clearInterval(id); }, []);

    /* ── 날짜 ── */
    const start = tour.startDate.slice(0, 10);
    const days: Day[] = useMemo(() => {
        if (data.days.length) return data.days;
        const n = Math.min(60, Math.max(1, Math.round((Date.parse(tour.endDate) - Date.parse(tour.startDate)) / 86400000) + 1 || 1));
        return Array.from({ length: n }, (_, i) => ({ day: i + 1, date: '', title: '', region: '', summary: '', activities: [], meals: {}, stay: null }));
    }, [data.days, tour.endDate, tour.startDate]);
    const dateOf = (d: number) => days.find((q) => q.day === d)?.date?.slice(0, 10) || addDays(start, d - 1);
    const lastNo = days[days.length - 1].day;
    const end = tour.endDate.slice(0, 10) || dateOf(lastNo);
    const during = !!start && now.date >= start && now.date <= end;
    /** 오늘이 몇 일차인지 — 출발 전 0, 끝난 뒤 마지막 날 */
    const today = !start || now.date < start ? 0 : during ? [...days].reverse().find((d) => dateOf(d.day) <= now.date)?.day || 1 : lastNo;
    const lastDay = today === lastNo && today > 0;
    const isToday = (d: number) => during && d === today;

    /* ── 화면 상태 ── */
    const startKey = `mw-guide-start:${keyBase}`;
    const [screen, setScreen] = useState<'start' | 'app'>(() => (!local && store.get(startKey) === '1' ? 'app' : 'start'));
    const [tab, setTab] = useState(0);
    const [seen, setSeen] = useState<Record<number, boolean>>({ 0: true });
    const [chk, setChk] = useState<number | null>(0);
    const [dOpen, setDOpen] = useState<Record<number, boolean>>({ [today || days[0].day]: true });
    const [gOpen, setGOpen] = useState<Record<number, boolean>>({ [today]: true });
    const [rule, setRule] = useState(0);
    const [all, setAll] = useState(false);
    const [sheet, setSheet] = useState<'' | 'row' | 'add' | 'review' | 'call' | 'nosign' | 'yen'>('');
    const [id, setId] = useState('');
    const [camp, setCamp] = useState<Stay | null>(null);
    const [amt, setAmt] = useState('');
    const [rcId, setRcId] = useState<string | null>(null);
    const [skip, setSkip] = useState<string[]>([]);
    const [last, setLast] = useState<{ id: string; text: string } | null>(null);
    const [cat, setCat] = useState(-1);
    const [aDay, setADay] = useState('0');
    const [tmp, setTmp] = useState<{ id: string; blob: Blob; url: string }[]>([]);
    const [big, setBig] = useState<number | null>(null);
    const [note, setNote] = useState<string | null>(null);
    const [payYen, setPayYen] = useState<number | null>(null);
    const [sign, setSign] = useState(false);
    const [ink, setInk] = useState(false);
    const [sig, setSig] = useState('');
    const [busy, setBusy] = useState(false);
    const [signErr, setSignErr] = useState('');
    const camId = useRef('');
    const pen = useRef(false);

    /* ── 돈 ── */
    const s = st.settlement;
    const b = st.balance;
    const sent = !!s && s.status !== 'editing';
    const notGot = !b.got && b.amount > 0;
    const ready = !notGot;
    const due = b.amount;
    const take = payYen ?? due;
    const rows = useMemo(() => (s?.rows || []).slice().sort((p, q) => (p.day || 999) - (q.day || 999)), [s]);
    const planOf = (r: GRow) => (r.byGuide ? 0 : Math.round(r.qty * r.unit));
    const plan = rows.reduce((a, r) => a + planOf(r), 0);
    const used = rows.reduce((a, r) => a + (r.actual || 0), 0);
    const cash = ready ? b.cash?.amount || 0 : 0;
    const left = cash - used;
    const done = rows.filter((r) => r.actual !== null).length;
    const full = rows.length > 0 && done === rows.length && ready;
    const lead = `${tour.leadName} 様`;
    const rateText = b.cash?.rate ? `${b.cash.rate}` : '';
    const t = {
        ...base, lead: lang === 'mn' ? `Зочин ${lead}` : `代表 ${lead}`, pax: lang === 'mn' ? `${tour.travelers} хүн` : `${tour.travelers}名`,
        askNoD: base.askNoD.replace('¥244,000', yen(take)), notYet: base.notYet.replace('¥244,000', yen(due)), rateK: base.rateK.replace('22.4', rateText),
    };
    const nameOf = (r: GRow) => (r.byGuide ? t.cats[Math.max(0, EXTRA.indexOf(r.cat))] : r.name);
    const dn = (d: number) => (d ? t.dayN(d) : t.whole);
    const photosOf = (rowId: string) => [
        ...(s?.photos || []).filter((p) => p.rowId === rowId).map((p) => ({ id: p.id, url: `/api/guide-view/${encodeURIComponent(token)}/settlement/photo/${p.id}` })),
        ...st.photos.filter((p) => p.rowId === rowId).map((p) => ({ id: p.id, url: p.url })),
    ];
    const cur = rows.find((r) => r.id === id);
    const close = () => { setSheet(''); setTmp([]); };
    const edit = (r: GRow) => () => { if (sent) return; setSheet('row'); setId(r.id); setAmt(fmt(r.actual ?? planOf(r))); setLast(null); };
    const answer = (r: GRow, actual: number | null) => {
        st.setActual(r.id, actual);
        setLast(actual === null ? null : { id: r.id, text: `${nameOf(r)} ${tug(actual)}` });
    };
    /** 버튼을 누르는 순간 휴대폰 카메라를 엶. 찍지 않고 돌아오면 「영수증을 찍어 주세요」 칸이 남아 있음 */
    const shoot = (rowId: string) => { camId.current = rowId; rootRef.current?.querySelector<HTMLInputElement>('.sg-cam')?.click(); };
    const addPhoto = async (file: File | undefined, to: string | 'tmp') => {
        if (!file) return;
        try {
            const blob = await shrinkPhoto(file);
            if (to === 'tmp') setTmp((p) => [...p, { id: newId('p'), blob, url: URL.createObjectURL(blob) }]);
            else st.addPhoto(to, blob);
        } catch { setErr(x.photoFail); }
    };

    /* 물어볼 순서: 지난 날 빠뜨린 것 → 오늘 → 마지막 날에는 투어 전체 비용. 「나중에」는 맨 뒤로 */
    const waiting = rows.filter((r) => r.actual === null && (r.day ? r.day <= today : lastDay));
    const rank = (r: GRow) => skip.indexOf(r.id);
    const queue = [...waiting.filter((r) => rank(r) < 0), ...waiting.filter((r) => rank(r) >= 0).sort((p, q) => rank(p) - rank(q))];
    const q = queue[0];
    const rcRow = rcId && !sent ? rows.find((r) => r.id === rcId && r.actual !== null && !photosOf(r.id).length) : undefined;
    const todayRows = rows.filter((r) => (r.day ? r.day === today : lastDay));
    const doneRows = todayRows.filter((r) => r.actual !== null);
    const noRcOf = (r: GRow) => !!r.noReceipt && !photosOf(r.id).length;

    const isRow = sheet === 'row' && !!cur;
    const isAdd = sheet === 'add';
    const isReview = sheet === 'review';
    const isYen = sheet === 'yen';
    const isNo = sheet === 'nosign';
    const val = amt === '' ? null : num(amt);
    const diff = val === null || !cur || cur.byGuide ? 0 : val - planOf(cur);
    const canOk = !busy && (isReview || isNo || (isRow ? val !== null && !(cur!.byGuide && !val) : isYen ? !!val : cat >= 0 && !!val));

    /** 잔금 기록 · 제출은 서버가 받았다고 할 때만 화면을 넘긴다 */
    const online = async (fn: () => Promise<GData>, onFail: (m: string) => void): Promise<boolean> => {
        if (busy) return false;
        setBusy(true);
        try { st.setServer(await fn()); return true; } catch (e) {
            onFail(e instanceof ApiError && e.status < 500 ? e.message : x.netFail);
            if (e instanceof ApiError && (e.data.changed || e.status === 409)) { setPayYen(null); void refresh(); }
            return false;
        } finally { setBusy(false); }
    };
    const sampleGot = (signed: boolean): GData => ({
        settlement: s, balance: { ...b, got: true, gotYen: take, gotAt: new Date().toISOString(), receipt: signed ? { signedAt: '', signerName: tour.leadName, status: '' } : b.receipt, cash: b.cash && { ...b.cash, ready: true, yen: take, amount: Math.round(take * b.cash.rate) } },
    });
    const ok = async () => {
        if (!canOk) return;
        if (isRow && cur) {
            const first = cur.actual === null;
            st.setActual(cur.id, val, noRcOf(cur));
            close();
            if (first && val && !cur.noRc && !photosOf(cur.id).length && !all) { setRcId(cur.id); shoot(cur.id); }
        } else if (isAdd) {
            const rid = newId('g');
            const d = Number(aDay);
            st.addRow({ id: rid, cat: EXTRA[cat], day: d, name: TX.mn.cats[cat], actual: val || 0 });
            tmp.forEach((p) => st.addPhoto(rid, p.blob));
            setGOpen((g) => ({ ...g, [d]: true }));
            close();
        } else if (isYen) {
            setPayYen(val === due ? null : val);
            close();
        } else if (isNo) {
            const fine = await online(() => (local ? Promise.resolve(sampleGot(false)) : guideCall(token, '/balance', 'PUT', { collected: true, yen: take, due })), setErr);
            if (fine) setPayYen(null);
            close();
        } else if (isReview) {
            if (st.waiting) { setErr(st.offline ? x.netFail : x.wait); st.retry(); close(); return; }
            const text = note ?? s?.guideNote ?? '';
            await online(() => (local && s ? Promise.resolve({ settlement: { ...s, status: 'submitted' as const }, balance: b }) : guideCall(token, '/settlement/submit', 'POST', { note: text })), setErr);
            close();
        }
    };
    const signOk = async () => {
        const c = rootRef.current?.querySelector<HTMLCanvasElement>('.sg-pad');
        if (!ink || !c) return;
        const png = c.toDataURL('image/png');
        const fine = await online(() => (local ? Promise.resolve(b.got ? { settlement: s, balance: { ...b, receipt: { signedAt: '', signerName: tour.leadName, status: '' } } } : sampleGot(true))
            : guideCall(token, '/receipt', 'POST', { signature: png, signerName: tour.leadName, yen: b.got ? b.gotYen : take, due: b.got ? undefined : due })), (m) => setSignErr(m));
        if (fine) { setSign(false); setSig(png); setTab(1); setPayYen(null); }
    };
    const pt = (e: React.PointerEvent<HTMLCanvasElement>): [CanvasRenderingContext2D, number, number] => {
        const c = e.currentTarget;
        const r = c.getBoundingClientRect();
        return [c.getContext('2d')!, (e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height];
    };

    const flights = (['arr', 'dep'] as const).map((k) => { const f = k === 'arr' ? tour.arrival : tour.departure; return { k: t[k], time: f?.time || '—', sub: [md(f?.date || '') || f?.date, f?.flight].filter(Boolean).join(' ') || '\u3000', has: !!(f?.time || f?.flight) }; });
    const pickAt = tour.pickupAt.replace('T', ' ').split(' ');
    const facts = [
        { k: t.pick, v: [`${md(pickAt[0] || tour.arrival?.date || '')} ${pickAt[1] || tour.arrival?.time || ''}`.trim(), tour.pickupFlight || tour.arrival?.flight].filter(Boolean).join(' ・ ') },
        { k: t.car, v: tour.vehicle ? `${tour.vehicle.type} ${tour.vehicle.plate}` : '' }, { k: x.driver, v: tour.driver?.name || '' }, { k: t.guests, v: `${tour.travelers}名 ・ 代表 ${lead}` },
    ].filter((f) => f.v).map((f, i) => ({ ...f, line: i ? '1px solid #eaebee' : '0' }));
    const flightLines = flights.filter((f) => f.has).map((f, i) => `${i === 0 && f.k === t.arr ? '到着' : '出発'}\u3000${f.sub}\u3000${f.time}`);
    const checks: [string, string[]][] = [[t.c1, flightLines.length ? flightLines : [x.noFlight]], [t.c2, [tour.customerNote || x.none, tour.fieldNote].filter(Boolean)], [t.c3, RULES.flatMap((r) => r[1])]];
    const rem = 3 - [0, 1, 2].filter((i) => seen[i]).length;
    const contacts = [
        ...(camp?.phone ? [{ name: camp.name, sub: camp.phone, href: tel(camp.phone) }] : []),
        ...(tour.driver?.phone ? [{ name: `${tour.driver.name} (${x.driver})`, sub: tour.driver.phone, href: tel(tour.driver.phone) }] : []),
        { name: t.office, sub: PHONE_HQ, href: tel(PHONE_HQ) }, { name: 'LINE', sub: 'Milkyway Japan', href: LINE_URL },
    ];
    const callTo = (c: Stay | null) => () => { setCamp(c); setSheet('call'); };
    const stays = days.filter((d) => d.stay?.name).map((d) => ({ key: d.day, name: d.stay!.name, date: `${md(dateOf(d.day))} · ${dn(d.day)}`, call: callTo(d.stay), callL: `${d.stay!.name} ${t.phone}`, map: d.stay!.mapUrl || mapOf(d.stay!.name), mapL: `${d.stay!.name} ${t.map}` }));
    const pics = isAdd ? tmp.map((p) => ({ id: p.id, url: p.url })) : cur ? photosOf(cur.id) : [];
    const delPic = (pid: string) => { if (isAdd) setTmp((p) => p.filter((q2) => q2.id !== pid)); else st.removePhoto(pid); };
    const gotDate = b.gotAt ? new Date(Date.parse(b.gotAt) + 8 * 3600000).toISOString() : '';
    const signed = !!b.receipt;
    const groupsOf = [...days.map((d) => d.day), 0].filter((d) => rows.some((r) => (r.day || 0) === d));
    const count = rows.length - done;
    const beforeStart = today === 0;

    const strip = err ? { text: err, btn: x.close, go: () => setErr(''), bg: '#9D2E34', ink: '#fff' }
        : st.offline ? { text: x.offline(st.waiting), btn: x.again, go: st.retry, bg: '#FFEFC2', ink: INK } : null;

    const v = {
        t, x, lang, strip, sent, notice: data.sample ? '見本ページ · Жишээ — хадгалагдахгүй' : data.preview ? '관리자 미리보기 — 저장되지 않아요' : '',
        guideName: tour.guideName, span: `${md(start)} – ${md(end)}`, leadName: lead, tourName: tour.productName, swapLang: () => { const n = lang === 'mn' ? 'ja' : 'mn'; setLang(n); store.set('mw-guide-lang', n); }, otherLang: lang === 'mn' ? '日本語' : 'Монгол',
        isStart: screen === 'start', isApp: screen === 'app', isDay: tab === 0, isPay: tab === 1, isAsk: tab === 2 && !all, isAll: tab === 2 && all, isInfo: tab === 3,
        checks: checks.map(([name, lines], i) => ({ key: i, name, lines, open: chk === i, state: seen[i] ? t.read : t.open, mark: seen[i] ? '✓' : String(i + 1), bg: seen[i] ? '#36D1A7' : '#f2f3f6', ink: seen[i] ? '#032B25' : INK, toggle: () => { setChk(chk === i ? null : i); setSeen((p) => ({ ...p, [i]: true })); } })),
        start: () => { if (rem) return; setScreen('app'); setTab(0); if (!local) store.set(startKey, '1'); }, startOff: !!rem, startText: rem ? t.remain(rem) : t.begin, startBg: rem ? '#eaebee' : '#36D1A7', startInk: rem ? '#4d5159' : '#032B25',
        flights, facts,
        daysL: days.map((d, i) => {
            const steps = stepsOf(d, tour, i === 0, i === days.length - 1);
            const up = isToday(d.day) ? steps.find((r) => r.time && r.time >= now.time) : null;
            const open = !!dOpen[d.day];
            const past = today > d.day || (!during && today > 0);
            const info = [[d.region, d.move ? `移動 ${d.move}` : ''].filter(Boolean).join(' ・ '), d.summary, d.note].filter(Boolean).join('\n');
            const w = weekday(dateOf(d.day));
            const list = info ? [{ key: 'info', time: '', title: '', rule: info } as Step, ...steps] : steps;
            return {
                key: d.day, date: md(dateOf(d.day)), wk: `${w >= 0 ? `${x.wk[w]} · ` : ''}DAY ${d.day}`, title: d.title || dn(d.day), stay: d.stay?.name || '', today: isToday(d.day), open, turn: open ? 'rotate(180deg)' : 'none', ink: past ? '#6d717a' : INK, top: i ? '1px solid #eaebee' : '0',
                toggle: () => setDOpen((p) => ({ ...p, [d.day]: !p[d.day] })),
                line: !open ? [] : list.map((r, k) => {
                    const isUp = r === up;
                    const gone = past || (isToday(d.day) && !!r.time && r.time < now.time);
                    return { key: r.key, time: r.time, title: r.title, rule: r.rule, now: isUp, stay: !!r.stay, call: callTo(r.stay || null), map: r.stay ? r.stay.mapUrl || mapOf(r.stay.name) : '', ink: gone ? '#5b6068' : INK, rail: k === list.length - 1 ? 'transparent' : '#dcdee3', ring: isUp || gone ? '#36D1A7' : '#b0b3ba', fill: gone || isUp ? '#36D1A7' : '#fff' };
                }),
            };
        }),
        openCall: callTo(null), openAdd: () => { if (sent) return; setSheet('add'); setTmp([]); setLast(null); setAmt(''); setCat(-1); setADay(String(today)); },
        ready, preparing: !s, askText: s?.sentBack ? s.askText : '',
        left: tug(Math.abs(left)), leftL: left < 0 ? t.over : t.left, leftInk: left < 0 ? '#C93B45' : INK, used: tug(used), plan: tug(plan), cash: tug(cash), cashCalc: ready && rateText ? `${yen(b.cash?.yen || 0)} × ${rateText}` : '',
        got: b.got, notGot, noDue: !b.got && !notGot, payAmt: yen(take), partT: payYen !== null ? x.part(yen(due)) : '', gotAmt: yen(b.gotYen), signAmt: yen(b.got ? b.gotYen : take),
        groups: groupsOf.map((d) => {
            const rs = rows.filter((r) => (r.day || 0) === d);
            const n = rs.filter((r) => r.actual !== null).length;
            const k = n === rs.length;
            const open = !!gOpen[d];
            return {
                key: d, name: dn(d), today: !!d && isToday(d), sub: d ? `${md(dateOf(d))}\u3000${days.find((q2) => q2.day === d)?.title || ''}` : t.wholeS, lang: d ? 'ja' : lang, count: k ? `✓ ${tug(rs.reduce((a, r) => a + (r.actual || 0), 0))}` : d > today || (!d && !lastDay) ? t.soon : t.nLeft(rs.length - n), ink: k ? '#067661' : '#4d5159', open, turn: open ? 'rotate(180deg)' : 'none',
                toggle: () => setGOpen((g) => ({ ...g, [d]: !open })),
                rows: open ? rs.map((r) => { const p = photosOf(r.id).length; return { key: r.id, name: nameOf(r), amount: tug(r.actual ?? planOf(r)), st: r.actual === 0 ? t.zero : r.actual !== null ? `✓ ${t.paid}` : (r.day || 0) > today || (!r.day && !lastDay) ? t.soon : t.unpaid, ink: INK, pics: p || '', picsL: `${t.receipt} ${p}`, edit: edit(r) }; }) : [],
            };
        }),
        toReview: () => {
            if (sent) return;
            if (full) { setSheet('review'); return; }
            if (count === 0) { setTab(1); setLast(null); return; }
            const g = groupsOf.find((d) => rows.some((r) => (r.day || 0) === d && r.actual === null));
            if (g !== undefined) { setGOpen((p) => ({ ...p, [g]: true })); setAll(true); }
        },
        subText: sent ? t.sent : full ? t.send : count === 0 ? t.firstPay : t.sendLeft(count), subBg: full && !sent ? '#36D1A7' : '#eaebee', subInk: full && !sent ? '#032B25' : '#4d5159',
        wish: tour.customerNote || x.none, memo: tour.fieldNote || x.none, stays,
        rules: RULES.map(([name, lines], i) => ({ key: i, name, lines, n: lines.length, open: rule === i, turn: rule === i ? 'rotate(180deg)' : 'none', toggle: () => setRule(rule === i ? -1 : i) })),
        tabs: ['M5 5h14v15H5zM5 10h14M9 3v4M15 3v4', 'M6.500 4L12 11l5.500-7M12 11v9M8 13.500h8M8 17h8', 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9.500 8h5M9.500 12h5', 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01'].map((d, i) => ({ key: i, d, dot: i === 1 && notGot, name: t.tabs[i], cur: tab === i ? 'page' : 'false', ink: tab === i ? INK : '#6d717a', go: () => { setTab(i); setLast(null); setAll(false); setRcId(null); } })),
        openAll: () => { setAll(true); setLast(null); setRcId(null); }, closeAll: () => setAll(false),
        hasQ: !rcRow && !!q && !sent, noQ: !rcRow && (!q || sent), hasRc: !!rcRow, rc: rcRow ? { name: nameOf(rcRow), amount: tug(rcRow.actual || 0), shoot: () => shoot(rcRow.id), none: () => { st.setActual(rcRow.id, rcRow.actual, true); setRcId(null); setLast(null); } } : {},
        camGot: (e: React.ChangeEvent<HTMLInputElement>) => { const file = e.target.files?.[0]; e.target.value = ''; if (file && camId.current) { void addPhoto(file, camId.current); setRcId(null); setLast(null); } },
        canSkip: queue.length > 1, qLeft: t.qN(queue.length),
        q: q ? {
            when: q.day ? `${dn(q.day)} · ${md(dateOf(q.day))}` : t.whole, name: nameOf(q), amount: tug(planOf(q)), cam: !q.noRc,
            yes: () => { answer(q, planOf(q)); if (q.noRc || !planOf(q)) return; setRcId(q.id); shoot(q.id); }, other: edit(q), none: () => answer(q, 0), later: () => { setLast(null); setSkip((p) => [...p.filter((k) => k !== q.id), q.id]); },
        } : {},
        endT: sent ? t.endSent : beforeStart ? x.beforeT : lastDay ? t.endAll : t.endDay, endK: beforeStart && !sent ? x.beforeK : lastDay || sent ? t.allUsed : t.dayUsed, endV: beforeStart && !sent ? md(start) : tug(lastDay || sent ? used : todayRows.reduce((a, r) => a + (r.actual || 0), 0)),
        canSend: lastDay && !sent, hasDone: doneRows.length > 0,
        doneL: doneRows.map((r) => { const p = photosOf(r.id).length; return { key: r.id, name: nameOf(r), amount: tug(r.actual || 0), noRc: noRcOf(r), pics: p || '', picsL: `${t.receipt} ${p}`, edit: edit(r) }; }),
        undo: !!last && !sheet && !strip && tab === 2, undoT: last?.text || '', undoDo: () => { if (last) st.setActual(last.id, null); setLast(null); setRcId(null); },
        sheet: !!sheet && (sheet !== 'row' || !!cur), close, isRow, isAdd, isReview, isYen, isCall: sheet === 'call', hasOk: sheet !== 'call', shTitle: isRow ? nameOf(cur!) : isAdd ? t.addCost : isReview ? t.review : isNo ? t.askNo : isYen ? x.yenH : t.call,
        shDesc: isRow ? dn(cur!.day || 0) + (cur!.day ? ` · ${md(dateOf(cur!.day))}` : '') : isNo ? t.askNoD : '', contacts,
        hasPlan: isRow && !cur!.byGuide, calc: cur ? `${cur.qty} × ${tug(cur.unit)}` : '', rowPlan: cur ? tug(planOf(cur)) : '', amt, onAmt: (e: React.ChangeEvent<HTMLInputElement>) => { const d = e.target.value.replace(/[^\d]/g, '').slice(0, 10); setAmt(d === '' ? '' : fmt(Number(d))); }, selAll: (e: React.FocusEvent<HTMLInputElement>) => e.target.select(),
        quiet: isRow, quietT: cur?.byGuide ? t.dropX : cur && cur.actual !== null ? t.unpay : t.zero, quietDo: () => { if (!cur) return; if (cur.byGuide) st.removeRow(cur.id); else st.setActual(cur.id, cur.actual !== null ? null : 0); close(); },
        diffT: diff > 0 ? t.more(tug(diff)) : diff < 0 ? t.less(tug(-diff)) : '', diffInk: '#4d5159',
        onPhoto: (e: React.ChangeEvent<HTMLInputElement>) => { const file = e.target.files?.[0]; e.target.value = ''; void addPhoto(file, isAdd ? 'tmp' : id); },
        noPics: !pics.length, hasPics: !!pics.length, pics: pics.map((p, i) => ({ key: p.id, bg: `url("${p.url}")`, show: () => setBig(i), showL: `${t.receipt} ${i + 1}`, del: () => delPic(p.id), delL: `${t.del} ${i + 1}` })),
        big: big !== null && !!pics[big] && (isRow || isAdd), bigBg: big !== null && pics[big] ? `url("${pics[big].url}")` : 'none', bigClose: () => setBig(null), bigDel: () => { if (big !== null && pics[big]) delPic(pics[big].id); setBig(null); },
        cats: t.cats.map((name: string, i: number) => ({ key: i, name, on: cat === i, pick: () => setCat(i), line: cat === i ? INK : '#dcdee3', bg: cat === i ? INK : '#fff', ink: cat === i ? '#fff' : INK })), aDay, onADay: (e: React.ChangeEvent<HTMLSelectElement>) => setADay(e.target.value),
        dayOpts: [...days.map((d) => d.day), 0].map((d) => ({ key: d, v: String(d), t: dn(d) + (d ? ` · ${md(dateOf(d))}` : '') })),
        sum: [{ k: t.got, v: tug(cash) }, { k: t.spent, v: `− ${tug(used)}` }], backT: left < 0 ? t.getBack : t.giveBack, note: note ?? s?.guideNote ?? '', onNote: (e: React.ChangeEvent<HTMLTextAreaElement>) => setNote(e.target.value.slice(0, 1000)),
        ok: () => void ok(), okOff: !canOk, okText: busy ? x.sending : isRow ? t.save : isAdd ? t.add : isNo ? t.yesGot : isYen ? x.yenOk : t.doSend, okBg: canOk ? '#36D1A7' : '#eaebee', okInk: canOk ? '#032B25' : '#4d5159',
        isSign: sign, openSign: () => { setSign(true); setInk(false); setSignErr(''); }, closeSign: () => { if (!busy) setSign(false); },
        rcpt: [{ k: 'ツアー', v: tour.productName }, { k: '旅行期間', v: `${start.replace(/-/g, '.')} 〜 ${end.slice(5).replace('-', '.')} ・ ${tour.travelers}名` }, { k: '発行', v: 'Milkyway Japan' }, { k: '受領者', v: tour.guideName || 'ガイド' }],
        noInk: !ink, signBg: ink && !busy ? '#36D1A7' : '#eaebee', signInk: ink && !busy ? '#032B25' : '#4d5159', signOk: () => void signOk(), signText: busy ? '送信しています…' : '署名して提出する', signErr,
        goPay: () => { setTab(1); setLast(null); }, noSign: () => { setErr(''); setSheet('nosign'); }, otherYen: () => { setErr(''); setAmt(payYen ? fmt(payYen) : ''); setSheet('yen'); }, unsigned: b.got && !signed, hasSig: !!sig, sigBg: sig ? `url("${sig}")` : 'none', how: t.how.map((text: string, i: number) => ({ key: i, n: i + 1, text })),
        gotRows: [
            { k: t.dateK, v: gotDate ? `${md(gotDate)} ${gotDate.slice(11, 16)}` : '–' }, { k: t.sigK, v: signed ? `${lead} ✓` : t.none },
            ...(b.gotYen !== due ? [{ k: x.diffK, v: yen(due) }] : []), ...(b.cash?.rate ? [{ k: t.rateK, v: tug(Math.round(b.gotYen * b.cash.rate)) }] : []),
        ],
        penDown: (e: React.PointerEvent<HTMLCanvasElement>) => { const [c, px, py] = pt(e); try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 무방 */ } c.lineWidth = 5; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = INK; c.beginPath(); c.moveTo(px, py); pen.current = true; },
        penMove: (e: React.PointerEvent<HTMLCanvasElement>) => { if (!pen.current) return; const [c, px, py] = pt(e); c.lineTo(px, py); c.stroke(); if (!ink) setInk(true); },
        penUp: () => { pen.current = false; }, wipe: () => { const c = rootRef.current?.querySelector<HTMLCanvasElement>('.sg-pad'); c?.getContext('2d')?.clearRect(0, 0, c.width, c.height); setInk(false); },
    };
    return <GuideView v={v} rootRef={rootRef} />;
};

const useGuideHead = () => useEffect(() => {
    document.title = 'Milkyway Japan · Guide';
    if (!document.querySelector('link[data-mw-montserrat]')) {
        const l = document.createElement('link');
        l.rel = 'stylesheet';
        l.href = 'https://fonts.googleapis.com/css2?family=Montserrat:wght@500;700&display=swap';
        l.setAttribute('data-mw-montserrat', '');
        document.head.appendChild(l);
    }
    // 링크가 곧 열쇠라 검색에 올리지 않고 다른 사이트에 주소를 넘기지 않는다
    const metas = [['robots', 'noindex, nofollow'], ['referrer', 'no-referrer']].map(([name, content]) => { const m = document.createElement('meta'); m.name = name; m.content = content; document.head.appendChild(m); return m; });
    return () => metas.forEach((m) => m.remove());
}, []);

export const GuideTour: React.FC = () => {
    const { token = '' } = useParams();
    const [data, setData] = useState<Guide | null>(null);
    const [state, setState] = useState<'loading' | 'ok' | 'dead' | 'net'>('loading');
    const x = X[store.get('mw-guide-lang') === 'ja' ? 'ja' : 'mn'];
    useGuideHead();
    const fetchIt = useCallback(async (): Promise<Guide | null> => {
        if (token === GUIDE_SAMPLE_TOKEN) return null;
        const preview = new URLSearchParams(window.location.search).get('preview') === '1';
        const res = await fetch(`/api/guide-view/${encodeURIComponent(token)}${preview ? '?preview=1' : ''}`, { cache: 'no-store' });
        if (res.status === 404) throw new ApiError('gone', 404, {});
        if (!res.ok) throw new Error(String(res.status));
        return (await res.json()) as Guide;
    }, [token]);
    const load = useCallback(async () => {
        setState('loading');
        if (token === GUIDE_SAMPLE_TOKEN) { setData(guideSample()); setState('ok'); return; }
        try { setData(await fetchIt()); setState('ok'); } catch (e) { console.warn('guide', errText(e)); setState(e instanceof ApiError ? 'dead' : 'net'); }
    }, [token, fetchIt]);
    useEffect(() => { const id = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(id); }, [load]);
    /** 열려 있는 동안 다시 읽기 — 실패하면 지금 화면을 그대로 둔다 */
    const reload = useCallback(async () => { try { return await fetchIt(); } catch { return null; } }, [fetchIt]);

    if (state === 'loading') return <Plain title={x.loading} />;
    if (state === 'dead' || !data) {
        return <Plain title={x.dead} hint={x.deadHint}><p><a href={tel(PHONE_HQ)} style={{ fontWeight: 700 }}>{PHONE_HQ}</a>{' · '}<a href={LINE_URL} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 700 }}>LINE</a></p></Plain>;
    }
    if (state === 'net') return <Plain title={x.netFail}><button type="button" onClick={() => void load()} style={{ minHeight: 52, padding: '0 28px', border: 0, borderRadius: 12, background: '#36D1A7', color: '#032B25', fontSize: 16, fontWeight: 700 }}>{x.again}</button></Plain>;
    return <Screen key={token} data={data} token={token} reload={reload} />;
};
