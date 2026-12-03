import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { sendNotificationEmail } from '../../lib/email';
import { EXC_OPTS, INC_OPTS } from '../../constants/quoteOptions';
import camelImg from '../../assets/quote/camel.jpg';
import lakeImg from '../../assets/quote/lake.jpg';
import steppeRideImg from '../../assets/quote/steppe-ride.jpg';
import gerRocksImg from '../../assets/quote/ger-rocks.jpg';
import horseHerdImg from '../../assets/quote/horse-herd.jpg';
import gerRiverImg from '../../assets/quote/ger-river.jpg';
import heroCamelLineImg from '../../assets/quote/hero-camel-line.jpg';
import heroCamelGrassImg from '../../assets/quote/hero-camel-grass.jpg';
import heroCamelRiderImg from '../../assets/quote/hero-camel-rider.jpg';
import heroDunesImg from '../../assets/quote/hero-dunes.jpg';
import erdeneZuuImg from '../../assets/quote/region-erdene-zuu.jpg';
import gobiCamelImg from '../../assets/quote/region-gobi-camel.jpg';
import horseTrekImg from '../../assets/quote/region-horse-trek.jpg';
import whiteStupaImg from '../../assets/quote/why-white-stupa.jpg';
import starryGerImg from '../../assets/quote/why-starry-ger.jpg';
import caravanImg from '../../assets/quote/why-caravan.jpg';
import deelImg from '../../assets/quote/why-deel.jpg';
import gerCampImg from '../../assets/quote/why-ger-camp.jpg';
import sunsetCamelImg from '../../assets/quote/why-sunset-camel.jpg';
import chinggisImg from '../../assets/quote/feature-chinggis.jpg';
import sheepImg from '../../assets/quote/feature-sheep.jpg';
import turtleRockImg from '../../assets/quote/feature-turtle-rock.jpg';

/*
 * Data side of the custom-quote pages (Claude Design 「홈·공통」 QuoteLanding / Quote / QuoteDone,
 * PC and mobile): areas, form options, the request state and how it is saved.
 * The request goes into the existing quote columns, so the admin screens need no change:
 *   destination ← areas (+ places), travel_types ← companions + experiences,
 *   accommodations ← city stay + ger grade, vehicle ← car, headcount ← adults / children / infants,
 *   additional_request ← wishes + flight times + LINE ID.
 */

export const Q_PHOTOS = {
    camel: camelImg, steppeRide: steppeRideImg, gerRocks: gerRocksImg, horseHerd: horseHerdImg, gerRiver: gerRiverImg,
    heroCamelLine: heroCamelLineImg, heroCamelGrass: heroCamelGrassImg, heroCamelRider: heroCamelRiderImg, heroDunes: heroDunesImg,
    chinggis: chinggisImg, sheep: sheepImg, turtleRock: turtleRockImg,
};

export type RegionKey = 'central' | 'gobi' | 'khuvsgul' | 'trek';

/** A place inside an area; `keys` find its photo among the admin tourist spots. */
export interface QuoteSpot {
    label: string;
    keys: string[];
}

export interface QuoteRegion {
    key: RegionKey;
    /** Form card title. */
    label: string;
    /** Landing circle label and summary wording. */
    short: string;
    /** Wording saved in quotes.destination (the same names the old form used). */
    dest: string;
    badge: string;
    desc: string;
    img: string;
    spots: QuoteSpot[];
    note?: string;
}

export const Q_REGIONS: QuoteRegion[] = [
    {
        key: 'central', label: '中央モンゴルツアー', short: '中央モンゴル', dest: '中央モンゴル', badge: '人気No.1',
        desc: '草原乗馬に温泉。移動が短く、ゆったり回れるコース', img: erdeneZuuImg,
        spots: [
            { label: 'テレルジ国立公園', keys: ['テレルジ'] },
            { label: 'チンギス・ハーン騎馬像', keys: ['チンギス・ハーン騎馬像', '騎馬像'] },
            { label: 'ホスタイ国立公園', keys: ['ホスタイ'] },
            { label: 'エルセン・タサルハイ', keys: ['エルセン'] },
            { label: 'カラコルム', keys: ['カラコルム', 'ハラホリン'] },
            { label: 'オルホンの滝', keys: ['オルホン'] },
            { label: 'ツェンケル温泉', keys: ['ツェンケル'] },
            { label: 'オギー湖', keys: ['オギー'] },
        ],
    },
    {
        key: 'gobi', label: 'ゴビ砂漠ツアー', short: 'ゴビ砂漠', dest: 'ゴビ砂漠', badge: '天の川の名所',
        desc: '降りそそぐ天の川と巨大な砂丘', img: gobiCamelImg,
        spots: [
            { label: 'ホンゴル砂丘', keys: ['ホンゴル'] },
            { label: 'ヨリーンアム', keys: ['ヨリーン'] },
            { label: 'バヤンザグ', keys: ['バヤンザグ'] },
            { label: 'ツァガーン・ソブラ', keys: ['ツァガーン・ソブラ'] },
            { label: 'バガ・ガズリーン・チョロー', keys: ['バガ・ガズリーン'] },
            { label: 'オンギ寺院跡', keys: ['オンギ'] },
            { label: 'ヘルメン・ツァブ', keys: ['ヘルメン'] },
        ],
    },
    {
        key: 'khuvsgul', label: 'フブスグルツアー', short: 'フブスグル', dest: 'フブスグル湖', badge: '夏の避暑',
        desc: '「モンゴルのスイス」と呼ばれる青い湖と針葉樹の森', img: lakeImg,
        spots: [
            { label: 'フブスグル湖', keys: ['フブスグル湖', 'フブスグル'] },
            { label: 'ハトガル', keys: ['ハトガル'] },
            { label: 'ムルン', keys: ['ムルン'] },
            { label: 'ツァータン訪問', keys: ['ツァータン'] },
        ],
        note: 'おすすめの日程は5泊以上です。最終的な移動ルートは担当者が調整します。',
    },
    {
        key: 'trek', label: 'モンゴル・トレッキングツアー', short: '乗馬・トレッキング', dest: '乗馬・トレッキング', badge: 'アクティビティ',
        desc: '草原と山を自分の足で。体力に合わせたコース', img: horseTrekImg, spots: [],
    },
];

const regionByKey = (k: string) => Q_REGIONS.find((r) => r.key === k);

/** `?area=central,gobi` from the landing page → the areas it picked. */
export const parseAreas = (v: string | null): RegionKey[] =>
    (v || '').split(',').filter((k): k is RegionKey => !!regionByKey(k));

export const WHO_OPTS = ['ハネムーン', '家族旅行', '友だち旅行', 'ひとり旅', '親孝行旅行', '団体・研修旅行'];
export const EXP_OPTS = ['のんびり・癒やし', '写真・天の川', '乗馬・アクティビティ', 'トレッキング', '文化・歴史', '秘境探検'];
export const CITY_OPTS = ['ホテル（5つ星）', 'ホテル（4つ星）', 'ゲストハウス', 'こだわらない'];
export const GER_OPTS = ['高級ツーリストゲル', 'スタンダードツーリストゲル', 'こだわらない'];
export const CAR_OPTS: [string, string][] = [
    ['プルゴン（6人乗り）', '定員6名'],
    ['スタレックス（6人乗り）', '定員6名'],
    ['ランドクルーザー（4人乗り）', '定員4名'],
    ['デリカ（6人乗り）', '定員6名'],
    ['大型バス（25人乗り）', '定員25名'],
    ['こだわらない', '人数に合わせて手配'],
];
export const FLIGHT_YES = 'はい、発券済みです';
export const FLIGHT_OPTS = [FLIGHT_YES, 'いいえ、まだです'];

export const carTip = (total: number) =>
    total <= 4
        ? `${total}名様のおすすめ：ランドクルーザー（4人乗り）。荷物の量や道路状況に応じて、最終的な車両は担当者が調整します。`
        : total <= 6
            ? `${total}名様のおすすめ：6人乗りの車両。荷物の量や道路状況に応じて、最終的な車両は担当者が調整します。`
            : `${total}名様のおすすめ：大型バス。最終的な車両は担当者が調整します。`;

/** The eight form sections, in order: anchor id, progress name, heading and its sub line. */
export const Q_SECTIONS = [
    { id: 'q-region', name: '行きたい場所', title: '行きたい場所', sub: 'エリアを選択 · 複数選択可' },
    { id: 'q-date', name: '旅行期間', title: '旅行期間', sub: 'モンゴル入国日と帰国日' },
    { id: 'q-people', name: '参加人数', title: '参加人数', sub: '大人1名以上' },
    { id: 'q-style', name: '旅のスタイル', title: '旅のスタイル', sub: '同行者と旅のお好み' },
    { id: 'q-stay', name: '宿泊・車両', title: '宿泊・車両', sub: '市内の宿 · ゲルのグレード · 車両' },
    { id: 'q-flight', name: '航空券', title: '航空券', sub: '発券の有無' },
    { id: 'q-contact', name: '連絡先', title: '連絡先', sub: 'お見積書の送り先' },
    { id: 'q-agree', name: '同意', title: 'ご要望・同意', sub: '確認して依頼する' },
] as const;

/** The three steps shown on the landing page and above the form. */
export const Q_FLOW = [
    { title: '依頼フォーム入力', sub: '3分で完了' },
    { title: 'オーダーメイドのお見積書', sub: '24時間以内にメール・LINEで' },
    { title: 'ご相談後に確定', sub: '日程・料金の調整' },
];

/** Landing 「…が特別な理由」 tabs. */
export const WHY_TABS = [
    {
        key: 'car', label: '専用車', desc: '空港のお出迎えからお見送りまで、私たちだけで移動',
        cards: [{ img: deelImg, alt: 'エルデネ・ゾー寺院を歩くデールを着た旅行者', title: '私たちだけが乗る専用車' }, { img: sunsetCamelImg, alt: '夕焼けの砂漠をラクダで進む旅行者', title: '長距離の移動も快適に' }],
    },
    {
        key: 'plan', label: '自由な旅程', desc: '行きたい場所も滞在時間も、私たちのペースで組めます',
        cards: [{ img: whiteStupaImg, alt: 'ゴビの大地を見渡してハートを作る旅行者', title: '好きな場所ではゆっくり' }, { img: gerCampImg, alt: 'ゲルキャンプの草原でくつろぐ旅行者たち', title: 'のんびり休む日も入れて' }],
    },
    {
        key: 'guide', label: '現地ガイド', desc: '現地をよく知るガイドが、最初から最後までご一緒します',
        cards: [{ img: caravanImg, alt: '砂丘をラクダで進む家族連れ', title: '体験も安全に' }, { img: starryGerImg, alt: '満天の星空とゲル', title: '星がきれいな時間まで' }],
    },
];

/** Examples of what a quote lists, from the same choices the staff picks in the quote editor. */
const pickOpts = (opts: Array<[string, string]>, names: string[]) => opts.map(([ja]) => ja).filter((ja) => names.includes(ja));
export const INC_SAMPLE = pickOpts(INC_OPTS, ['全日程の宿泊', '全日程のお食事', '空港送迎', '全日程 専用車両', '専用ドライバー', '日本語専門ガイド', '観光地・公演入場料']);
export const EXC_SAMPLE = pickOpts(EXC_OPTS, ['往復航空券', '海外旅行保険', '個人的な費用', 'オプション費用', 'ガイド・ドライバーへのチップ', '一人部屋追加料金']);

/* ------------------------------------------------------------------ request state */

export interface QuoteDraft {
    regions: RegionKey[];
    spots: string[];
    delegate: boolean;
    start: string;
    end: string;
    adult: number;
    child: number;
    infant: number;
    who: string;
    exp: string[];
    city: string;
    ger: string;
    car: string;
    airTicket: string;
    flightIn: string;
    flightOut: string;
    name: string;
    phone: string;
    email: string;
    lineId: string;
    memo: string;
    agree: boolean;
}

const BLANK: QuoteDraft = {
    regions: [], spots: [], delegate: false, start: '', end: '', adult: 2, child: 0, infant: 0,
    who: '', exp: [], city: '', ger: '', car: '', airTicket: '', flightIn: '', flightOut: '',
    name: '', phone: '', email: '', lineId: '', memo: '', agree: false,
};

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phoneOk = (v: string) => /^[0-9+\-\s()]+$/.test(v.trim()) && v.replace(/\D/g, '').length >= 8;

/** 2027-08-01 → 2027.8.1 */
export const dotDate = (v: string) => {
    const [y, m, d] = v.split('-').map(Number);
    return y && m && d ? `${y}.${m}.${d}` : v;
};
/** 2027-08-01T14:30 → 2027.8.1 14:30 */
const dotDateTime = (v: string) => {
    const [date, time] = v.split('T');
    return `${dotDate(date)}${time ? ` ${time}` : ''}`;
};

export const peopleText = (f: Pick<QuoteDraft, 'adult' | 'child' | 'infant'>, sep = ' · ') =>
    [`大人 ${f.adult}`, f.child ? `子ども ${f.child}` : '', f.infant ? `幼児 ${f.infant}` : ''].filter(Boolean).join(sep);

const spotsOf = (f: QuoteDraft, r: QuoteRegion) => r.spots.map((s) => s.label).filter((l) => f.spots.includes(l));

/** 「中央モンゴル（テレルジ国立公園、オルホンの滝） · ゴビ砂漠」 */
const areaText = (f: QuoteDraft, labelOf: (r: QuoteRegion) => string, joiner: string) =>
    f.regions
        .map((k) => regionByKey(k))
        .filter((r): r is QuoteRegion => !!r)
        .map((r) => {
            const s = spotsOf(f, r);
            return s.length ? `${labelOf(r)}（${s.join('、')}）` : labelOf(r);
        })
        .join(joiner);

/** Saved quote row, also handed to the done screen. */
export function buildQuotePayload(f: QuoteDraft, userId: string | null) {
    const flightLine = f.airTicket === FLIGHT_YES
        ? `【航空券】発券済み — モンゴル到着 ${dotDateTime(f.flightIn)} / モンゴル出発 ${dotDateTime(f.flightOut)}`
        : f.airTicket ? '【航空券】未発券' : '';
    return {
        user_id: userId,
        type: 'personal',
        status: 'new',
        name: f.name.trim(),
        phone: f.phone.trim(),
        email: f.email.trim(),
        destination: f.delegate ? 'おまかせ（旅行会社からご提案）' : areaText(f, (r) => r.dest, ', '),
        period: `${f.start} ~ ${f.end}`,
        headcount: [`大人 ${f.adult}名`, f.child ? `子供 ${f.child}名` : '', f.infant ? `幼児 ${f.infant}名` : ''].filter(Boolean).join(', '),
        travel_types: [f.who, ...f.exp].filter(Boolean),
        accommodations: [f.city ? `市内: ${f.city}` : '', f.ger ? `ゲル: ${f.ger}` : ''].filter(Boolean),
        vehicle: f.car,
        additional_request: [f.memo.trim(), flightLine, f.lineId.trim() ? `【LINE ID】${f.lineId.trim()}` : ''].filter(Boolean).join('\n\n'),
        created_at: new Date().toISOString(),
    };
}

export type SavedQuote = ReturnType<typeof buildQuotePayload> & { id: string };

interface Me {
    id?: string;
    name?: string;
    email?: string;
    role?: string;
}

/** The signed-in customer (null for guests). */
function useMe() {
    return useQuery<Me | null>({
        queryKey: ['quote-me'],
        staleTime: 1000 * 60 * 5,
        queryFn: async () => (await api.auth.me().catch(() => null)) || null,
    });
}

/** Latest earlier quote of the signed-in customer, for 「以前のお見積もりを見る」. */
export function usePrevQuote() {
    const { data: me } = useMe();
    const { data } = useQuery<{ id: string; date: string } | null>({
        queryKey: ['quote-prev', me?.id],
        enabled: !!me?.id && me.role !== 'admin',
        staleTime: 1000 * 60 * 5,
        queryFn: async () => {
            const rows = await api.quotes.list().catch(() => []);
            const q = Array.isArray(rows) ? rows[0] : null;
            if (!q?.id) return null;
            const at = new Date(q.created_at || q.createdAt || '');
            return { id: String(q.id), date: Number.isNaN(at.getTime()) ? '' : `${at.getMonth() + 1}月${at.getDate()}日` };
        },
    });
    return data ?? null;
}

/** State, progress and submission of the request form (PC and mobile share it). */
export function useQuoteRequest(initialAreas: RegionKey[]) {
    const [f, setF] = useState<QuoteDraft>(() => ({ ...BLANK, regions: initialAreas }));
    const [sending, setSending] = useState(false);
    const [error, setError] = useState('');
    const { data: me } = useMe();

    // Fill the contact fields from the account once, without overwriting what was typed.
    useEffect(() => {
        if (!me || me.role === 'admin') return;
        setF((p) => ({ ...p, name: p.name || me.name || '', email: p.email || me.email || '' }));
    }, [me]);

    const set = <K extends keyof QuoteDraft>(k: K, v: QuoteDraft[K]) => setF((p) => ({ ...p, [k]: v }));

    const toggleRegion = (k: RegionKey) =>
        setF((p) => {
            if (p.regions.includes(k)) {
                const gone = new Set(regionByKey(k)?.spots.map((s) => s.label));
                return { ...p, regions: p.regions.filter((x) => x !== k), spots: p.spots.filter((s) => !gone.has(s)) };
            }
            return { ...p, regions: [...p.regions, k], delegate: false };
        });
    const toggleSpot = (label: string) =>
        setF((p) => ({ ...p, spots: p.spots.includes(label) ? p.spots.filter((x) => x !== label) : [...p.spots, label] }));
    const toggleDelegate = () => setF((p) => (p.delegate ? { ...p, delegate: false } : { ...p, delegate: true, regions: [], spots: [] }));
    const toggleExp = (v: string) => setF((p) => ({ ...p, exp: p.exp.includes(v) ? p.exp.filter((x) => x !== v) : [...p.exp, v] }));

    const derived = useMemo(() => {
        const total = f.adult + f.child + f.infant;
        const dateBad = !!(f.start && f.end && f.end < f.start);
        const emailBad = !!f.email.trim() && !EMAIL_RE.test(f.email.trim());
        const phoneBad = !!f.phone.trim() && !phoneOk(f.phone);
        const flightBad = !!(f.flightIn && f.flightOut && f.flightOut < f.flightIn);
        const done = [
            f.regions.length > 0 || f.delegate,
            !!(f.start && f.end) && !dateBad,
            f.adult >= 1,
            !!f.who,
            !!(f.city && f.ger && f.car),
            f.airTicket === FLIGHT_YES ? !!(f.flightIn && f.flightOut) && !flightBad : !!f.airTicket,
            !!f.name.trim() && phoneOk(f.phone) && EMAIL_RE.test(f.email.trim()),
            f.agree,
        ];
        const doneCount = done.filter(Boolean).length;
        const firstLeft = done.findIndex((d) => !d);
        const areas = areaText(f, (r) => r.short, ' · ');
        const period = f.start && f.end && !dateBad ? `${dotDate(f.start)} ~ ${dotDate(f.end)}` : '';
        const flightShort = f.airTicket ? (f.airTicket === FLIGHT_YES ? '発券済み' : '未発券') : '';
        const tour = f.delegate ? '旅行会社のおすすめ' : f.regions.map((k) => regionByKey(k)?.short).join(' · ');
        return {
            total,
            dateBad,
            emailBad,
            phoneBad,
            flightBad,
            done,
            doneCount,
            ready: doneCount === done.length,
            firstLeft,
            leftNames: Q_SECTIONS.filter((_, i) => !done[i]).map((s) => s.name),
            carTip: carTip(total),
            headline: f.delegate ? 'エリアは旅行会社にまかせる' : areas || 'どこへ行きましょう？',
            hasHeadline: f.delegate || f.regions.length > 0,
            subline: `${period || '日程未定'} · ${peopleText(f)}`,
            tiles: [
                { label: '旅のスタイル', value: f.who, href: 'q-style' },
                { label: '体験', value: f.exp.join('、'), href: 'q-style' },
                { label: '市内の宿', value: f.city, href: 'q-stay' },
                { label: 'ゲルのグレード', value: f.ger, href: 'q-stay' },
                { label: '車両', value: f.car, href: 'q-stay' },
                { label: '航空券', value: flightShort, href: 'q-flight' },
            ],
            receipt: [
                { k: 'ツアー', v: tour || '-' },
                ...(f.spots.length ? [{ k: '行きたいスポット', v: f.spots.join('、') }] : []),
                { k: '旅行期間', v: period || '-' },
                { k: '人数', v: peopleText(f) },
                { k: '同行者', v: f.who || '-' },
                { k: '体験', v: f.exp.join('、') || '-' },
                { k: '市内の宿', v: f.city || '-' },
                { k: 'ゲルのグレード', v: f.ger || '-' },
                { k: '車両', v: f.car || '-' },
                { k: '航空券', v: flightShort || '-' },
                { k: 'お申込者', v: f.name.trim() || '-' },
                { k: '連絡先', v: f.phone.trim() || '-' },
            ],
        };
    }, [f]);

    /** Saves the request and sends the confirmation mail; resolves with the saved row (+ id). */
    const submit = async (): Promise<SavedQuote | null> => {
        if (!derived.ready || sending) return null;
        setSending(true);
        setError('');
        try {
            const payload = buildQuotePayload(f, me?.id || null);
            const data: { id?: string } = await api.quotes.create(payload);
            try {
                await sendNotificationEmail(payload.email, 'QUOTE_RECEIVED', {
                    customerName: payload.name,
                    productName: `モンゴルオーダーメイド旅行 (${payload.period})`,
                });
            } catch {
                // the confirmation mail is not essential
            }
            return { id: data?.id || '', ...payload };
        } catch {
            setError('送信できませんでした。通信環境をご確認のうえ、もう一度お試しください。');
            return null;
        } finally {
            setSending(false);
        }
    };

    return { f, set, toggleRegion, toggleSpot, toggleDelegate, toggleExp, sending, error, submit, ...derived };
}

export type QuoteRequest = ReturnType<typeof useQuoteRequest>;

/** Today as YYYY-MM-DD (earliest selectable travel date). */
export const todayKey = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
