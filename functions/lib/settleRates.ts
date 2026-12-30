/**
 * 정산 단가표 (2026-12-12, 오너 요청 — 「비용 담당 관리자가 단가를 넣으면 그걸로 정산서를 준비」).
 *
 * - 저장 = settings `private_settle_rates`(JSON, 관리자만 읽음 — 마이그레이션 없음).
 *   { items: RateItem[], fuelPerLiter, updatedAt, updatedBy, history: [{ at, by, summary }] (최근 150) }
 * - 관리자 화면 `/admin/settle-rates`(몽골어)에서 비용 담당자가 고친다. 칸을 떠나면 그 칸만 바로 저장(patchRates).
 * - `draftFromItinerary`(tourSettlements.ts)가 이 표와 예약의 일정 · 숙소 · 인원 · 일수로 정산서 초안을 만든다.
 *   단가가 없어 계산 못 한 항목은 unit 0 + noRate(관리자 화면 「단가 없음」).
 * - `label`(가이드에게 보이는 이름)은 일본어 · 몽골어만 — 가이드 화면에 한국어가 나가지 않게 한글이면 저장을 막는다.
 */

import { RATE_REGIONS, regionOfPlace, type RateRegion } from './rateRegions';

export const SETTLE_RATES_KEY = 'private_settle_rates';

export type RateCat = 'meal' | 'entry' | 'activity' | 'fuel' | 'stay' | 'staff' | 'other';
/**
 * 공통 항목(cat 'other')의 계산 방식 — 2026-12-12 오너 요청 「공통 부분을 미리 넣어 두면 투어에 맞게 자동으로」.
 * once = 투어당 한 번, person = 1인당(인원만큼), day = 하루마다, personDay = 인원 × 일수, night = 1박마다(일수 − 1)
 */
export type RateBasis = 'person' | 'once' | 'day' | 'personDay' | 'night';
export const RATE_BASES: RateBasis[] = ['once', 'person', 'day', 'personDay', 'night'];

export interface RateItem {
    id: string;
    cat: RateCat;
    /** 관리자용 이름(한국어 · 몽골어 아무거나) */
    name: string;
    /** 가이드 정산서에 보이는 이름(일본어 · 몽골어) — 비면 name */
    label: string;
    /** 단가(₮) — 식사 · 입장료 · 체험 = 1인, 숙박 = 1실 1박, 인건비 = 1일, 연료 = 코스 정액(비면 리터 × 리터당) */
    price: number;
    /** 일정 · 숙소 이름에서 찾을 말(쉼표로 여러 개). 식사 = 점심 글, 숙소 = 숙소 이름 */
    keywords: string[];
    /** 공통 항목의 계산 방식. 식사 · 입장료 · 체험은 비면 1인당 · 'day' = 하루 한 번, 인건비는 비면 하루마다 · 'person' = 1인당(2026-12-30) */
    basis?: RateBasis;
    /** 공통 항목: 이 일수 이상인 투어에만(0 · 비면 모든 투어) */
    minDays?: number;
    /** 공통 항목: 날마다 · 1박마다 계산을 그날 줄로 나눠 적는다(가이드 화면의 일차 카드에 들어감) */
    split?: boolean;
    /** 식사 · 입장료 · 체험 · 공통 항목(1인당): 가이드 · 기사도 인원에 넣는다 */
    staff?: boolean;
    /** 인건비: guide = 가이드만 · driver = 기사만 · guide_driver = 가이드 겸 기사(한 사람이 둘 다, 2026-12-28 오너 「Гажо」) */
    role?: StaffRole;
    /** 숙박: 호텔 마스터 ID */
    hotelId?: string;
    /** 숙박: team = 팀 전체 1박, room = 1실 1박(비면 room) */
    per?: 'team' | 'rooms';
    /** 연료 코스: 하루 리터 */
    liters?: number;
    /** 연료 코스: 하루 정액으로 적음(단가가 아직 0 이어도) */
    fixed?: boolean;
    /** 영수증이 필요 없는 항목(가이드에게 사진을 묻지 않음) */
    noRc?: boolean;
    /**
     * 정산서에 들어가는 때. auto = 초안에 저절로, pick = 「가이드 링크 주기」에서 골라 담음.
     * 비면 modeOf 의 기본값(공통 · 인건비 · 연료 = auto, 식사 · 입장료 · 체험 · 숙박 = 찾을 말 · 호텔 연결이 있으면 auto, 없으면 pick).
     */
    mode?: RateMode;
    /** 쓰이는 지역(2026-12-30) — 비면 아직 안 고름 */
    region?: RateRegion;
    active: boolean;
}

export type StaffRole = 'guide' | 'driver' | 'guide_driver';
/** 투어의 인건비 구성: combo = 가이드 겸 기사 한 줄, split = 가이드 + 기사 두 줄 */
export type StaffSetup = 'combo' | 'split';
export type RateMode = 'auto' | 'pick';
export const modeOf = (i: Pick<RateItem, 'mode' | 'cat' | 'keywords' | 'hotelId'>): RateMode => {
    if (i.mode === 'auto' || i.mode === 'pick') return i.mode;
    if (i.cat === 'other' || i.cat === 'staff' || i.cat === 'fuel') return 'auto';
    return (i.keywords && i.keywords.length) || i.hotelId ? 'auto' : 'pick';
};

export interface RateHistory { at: string; by: string; summary: string }

export interface SettleRates {
    items: RateItem[];
    /** 휘발유 리터당(₮) */
    fuelPerLiter: number;
    /** 환율 ¥1 = ₮ — 투어별 수익(판매가 ¥ − 경비 ₮) 계산의 기본값(정산서마다 바꿀 수 있음, 2026-12-12) */
    yenRate: number;
    updatedAt: string;
    updatedBy: string;
    history: RateHistory[];
}

export const RATE_CATS: RateCat[] = ['meal', 'entry', 'activity', 'fuel', 'stay', 'staff', 'other'];
export const MAX_RATE_ITEMS = 300;
/** 칸마다 바로 저장되므로 넉넉히 */
const HISTORY_MAX = 150;

const str = (v: unknown, max = 120) => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v)).slice(0, max);
const money = (v: unknown): number => {
    const n = Number(typeof v === 'string' ? v.replace(/[,\s₮]/g, '') : v);
    return Number.isFinite(n) ? Math.max(0, Math.min(Math.round(n), 9_999_999_999)) : 0;
};
/** 환율(소수 둘째 자리까지) */
export const rate = (v: unknown): number => {
    const n = Number(typeof v === 'string' ? v.replace(/[,\s₮]/g, '') : v);
    return Number.isFinite(n) && n > 0 ? Math.min(Math.round(n * 100) / 100, 100_000) : 0;
};
export const HANGUL = /[ᄀ-ᇿ㄰-㆏가-힯]/;

/** 역할이 「가이드」(옛 기본값)로만 저장된 인건비 줄을 이름으로 맞춤 — Гажо = 가이드 겸 기사(2026-12-28 오너) */
export const roleByName = (name: string): StaffRole | '' => {
    const n = name.toLowerCase();
    if (/гажо|겸|guide.?driver/.test(n) || (/хөтөч/.test(n) && /жолооч/.test(n))) return 'guide_driver';
    if (/жолооч|기사|driver/.test(n)) return 'driver';
    return '';
};

export const emptyRates = (): SettleRates => ({ items: [], fuelPerLiter: 0, yenRate: 0, updatedAt: '', updatedBy: '', history: [] });

const PERSON_CATS: RateCat[] = ['meal', 'entry', 'activity'];
const hasRegionCat = (cat: RateCat) => cat !== 'fuel' && cat !== 'staff';

export const cleanRateItem = (v: any): RateItem | null => {
    if (!v || typeof v !== 'object') return null;
    const cat = RATE_CATS.includes(v.cat) ? v.cat as RateCat : 'other';
    const name = str(v.name, 80);
    if (!name) return null;
    const kw = (Array.isArray(v.keywords) ? v.keywords : String(v.keywords || '').split(/[,、，\n]/))
        .map((k: unknown) => str(k, 40)).filter(Boolean).slice(0, 12);
    const item: RateItem = {
        id: str(v.id, 40) || `r${crypto.randomUUID().slice(0, 8)}`,
        cat, name, label: str(v.label, 80), price: money(v.price), keywords: kw, active: v.active !== false,
    };
    if (v.mode === 'auto' || v.mode === 'pick') item.mode = v.mode;
    // 일당은 따로 켜지 않는 한 영수증을 받지 않는다(예전에 저장한 단가도 같게)
    if (cat === 'staff') item.noRc = v.noRc !== false;
    else if (v.noRc) item.noRc = true;
    if (cat === 'other') {
        item.basis = (RATE_BASES.includes(v.basis) ? v.basis : 'once') as RateBasis;
        const md = Math.round(Number(v.minDays));
        if (Number.isFinite(md) && md > 1) item.minDays = Math.min(md, 60);
        if (v.split && ['day', 'personDay', 'night'].includes(item.basis)) item.split = true;
    }
    if (PERSON_CATS.includes(cat) && v.basis === 'day') item.basis = 'day';
    if (cat === 'staff' && v.basis === 'person') item.basis = 'person';
    if ((PERSON_CATS.includes(cat) || cat === 'other' || item.basis === 'person') && v.staff) item.staff = true;
    if (hasRegionCat(cat) && RATE_REGIONS.includes(v.region)) item.region = v.region;
    if (cat === 'staff') item.role = v.role === 'driver' || v.role === 'guide_driver' ? v.role : (roleByName(name) || 'guide');
    if (cat === 'stay' && v.hotelId) item.hotelId = str(v.hotelId, 80);
    if (cat === 'stay' && (v.per === 'team' || v.per === 'rooms')) item.per = v.per;
    if (cat === 'fuel' && v.fixed) item.fixed = true;
    if (cat === 'fuel') { const l = Number(v.liters); if (Number.isFinite(l) && l > 0) item.liters = Math.min(Math.round(l * 10) / 10, 9999); }
    return item;
};

export const parseRates = (raw: unknown): SettleRates => {
    let d: any = raw;
    if (typeof raw === 'string') { try { d = JSON.parse(raw); } catch { d = null; } }
    if (!d || typeof d !== 'object') return emptyRates();
    const items = (Array.isArray(d.items) ? d.items : []).map(cleanRateItem).filter(Boolean).slice(0, MAX_RATE_ITEMS) as RateItem[];
    // 넣는 때(mode)가 생기기 전 단가표: 찾을 말 없는 첫 식사가 기본 점심이었음 → 그 항목은 자동으로 둬 초안이 그대로 나오게
    const lunch = items.find((i) => i.active && i.cat === 'meal' && !i.keywords.length);
    if (lunch && !items.some((i) => i.cat === 'meal' && i.mode)) lunch.mode = 'auto';
    return {
        items,
        fuelPerLiter: money(d.fuelPerLiter),
        yenRate: rate(d.yenRate),
        updatedAt: str(d.updatedAt, 40),
        updatedBy: str(d.updatedBy, 80),
        history: (Array.isArray(d.history) ? d.history : []).filter((h: any) => h && h.at)
            .map((h: any) => ({ at: str(h.at, 40), by: str(h.by, 80), summary: str(h.summary, 400) })).slice(0, HISTORY_MAX),
    };
};

export const loadRates = async (db: D1Database): Promise<SettleRates> => {
    try {
        const row: any = await db.prepare('SELECT value FROM settings WHERE key = ?').bind(SETTLE_RATES_KEY).first();
        return parseRates(row?.value);
    } catch {
        return emptyRates();
    }
};

const NO_CHANGE = '변경 없음';
/** 바뀐 점 한 줄(이력용) */
const describeChange = (prev: SettleRates, next: SettleRates) => {
    const before = new Map(prev.items.map((i) => [i.id, i]));
    const after = new Map(next.items.map((i) => [i.id, i]));
    const parts: string[] = [];
    const added = next.items.filter((i) => !before.has(i.id)).map((i) => i.name);
    const removed = prev.items.filter((i) => !after.has(i.id)).map((i) => i.name);
    const changed = next.items.filter((i) => {
        const p = before.get(i.id);
        return p && JSON.stringify(p) !== JSON.stringify(i);
    }).map((i) => {
        const p = before.get(i.id)!;
        return p.price !== i.price ? `${i.name} ${p.price.toLocaleString()}→${i.price.toLocaleString()}₮` : i.name;
    });
    if (prev.yenRate !== next.yenRate) parts.push(`환율 ¥1 ${prev.yenRate}→${next.yenRate}₮`);
    if (prev.fuelPerLiter !== next.fuelPerLiter) parts.push(`휘발유 1L ${prev.fuelPerLiter.toLocaleString()}→${next.fuelPerLiter.toLocaleString()}₮`);
    if (added.length) parts.push(`추가: ${added.slice(0, 6).join(', ')}${added.length > 6 ? ` 외 ${added.length - 6}` : ''}`);
    if (changed.length) parts.push(`수정: ${changed.slice(0, 6).join(', ')}${changed.length > 6 ? ` 외 ${changed.length - 6}` : ''}`);
    if (removed.length) parts.push(`삭제: ${removed.slice(0, 6).join(', ')}${removed.length > 6 ? ` 외 ${removed.length - 6}` : ''}`);
    return parts.join(' / ') || NO_CHANGE;
};

/** 저장된 글 그대로 — 저장할 때 그사이 바뀌지 않았는지 이 글로 견준다 */
const readRaw = async (db: D1Database): Promise<string | null> => {
    const row: any = await db.prepare('SELECT value FROM settings WHERE key = ?').bind(SETTLE_RATES_KEY).first();
    return row ? String(row.value ?? '') : null;
};
/** 읽은 뒤로 아무도 고치지 않았을 때만 쓴다. 졌으면 false */
const writeIfSame = async (db: D1Database, raw: string | null, next: SettleRates): Promise<boolean> => {
    const res = raw === null
        ? await db.prepare("INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))").bind(SETTLE_RATES_KEY, JSON.stringify(next)).run()
        : await db.prepare("UPDATE settings SET value = ?, updated_at = datetime('now') WHERE key = ? AND value = ?").bind(JSON.stringify(next), SETTLE_RATES_KEY, raw).run();
    return Number(res.meta?.changes) > 0;
};

type Change = Pick<SettleRates, 'items' | 'fuelPerLiter' | 'yenRate'>;
/** 가장 새 단가표에 고칠 것을 얹어 저장한다. 동시에 저장한 사람이 있으면 그 사람 것을 다시 읽어 그 위에 얹는다(서로 덮어쓰지 않음) */
const updateRates = async (db: D1Database, by: string, change: (prev: SettleRates) => Change): Promise<SettleRates> => {
    for (let n = 0; n < 8; n += 1) {
        const raw = await readRaw(db);
        const prev = parseRates(raw);
        const got = change(prev);
        const bad = got.items.find((i) => HANGUL.test(i.label));
        if (bad) throw new RateError(`「${bad.name}」의 가이드에게 보이는 이름에 한글이 있습니다. 일본어나 몽골어로 적어 주세요.`);
        if (got.items.length > MAX_RATE_ITEMS) throw new RateError(`단가표는 ${MAX_RATE_ITEMS}줄까지입니다.`);
        const summary = describeChange(prev, { ...prev, ...got });
        if (summary === NO_CHANGE) return prev;
        // 같은 시각이면 「그사이 바뀜」을 못 알아채므로 늘 앞선 시각으로
        const at = new Date(Math.max(Date.now(), (Date.parse(prev.updatedAt) || 0) + 1)).toISOString();
        const who = str(by, 80);
        const next: SettleRates = { ...got, updatedAt: at, updatedBy: who, history: [{ at, by: who, summary }, ...prev.history].slice(0, HISTORY_MAX) };
        if (await writeIfSame(db, raw, next)) return next;
    }
    throw new RateError('다른 사람이 함께 고치고 있어 저장하지 못했습니다. 잠시 뒤 다시 해 주세요.');
};

/** 표 전체 저장(예전 화면) — baseUpdatedAt 을 보내면 그사이 바뀐 표는 덮어쓰지 않는다 */
export const saveRates = (db: D1Database, body: any, by: string): Promise<SettleRates> => {
    const items = (Array.isArray(body?.items) ? body.items : []).map(cleanRateItem).filter(Boolean).slice(0, MAX_RATE_ITEMS) as RateItem[];
    return updateRates(db, by, (prev) => {
        if (body?.baseUpdatedAt !== undefined && str(body.baseUpdatedAt, 40) !== prev.updatedAt) throw new RateConflict(prev.updatedBy);
        return { items, fuelPerLiter: money(body?.fuelPerLiter), yenRate: rate(body?.yenRate) };
    });
};

/* ── 칸마다 바로 저장(2026-12-30 오너 디자인) ── */

/** 화면의 「Тооцох арга」: g = 손님 수, gg = 손님 + 가이드, d = 하루마다. 나머지는 공통 항목의 예전 방식 */
export type RateWay = 'g' | 'gg' | 'd' | 'once' | 'night' | 'personDay';
export const wayOf = (i: Pick<RateItem, 'cat' | 'basis' | 'staff'>): RateWay | '' => {
    if (i.cat === 'stay' || i.cat === 'fuel') return '';
    if (i.cat === 'staff') return i.basis === 'person' ? (i.staff ? 'gg' : 'g') : 'd';
    if (i.basis === 'day') return 'd';
    if (i.cat === 'other' && i.basis !== 'person') return (i.basis as RateWay) || 'once';
    return i.staff ? 'gg' : 'g';
};
const withWay = (i: RateItem, way: unknown): any => {
    const base = { ...i, staff: way === 'gg', split: undefined };
    if (way === 'd') return { ...base, basis: i.cat === 'staff' ? undefined : 'day' };
    if (way === 'g' || way === 'gg') return { ...base, basis: i.cat === 'staff' || i.cat === 'other' ? 'person' : undefined };
    return i.cat === 'other' && RATE_BASES.includes(way as RateBasis) ? { ...base, basis: way } : i;
};

export type RateField = 'name' | 'price' | 'liters' | 'way' | 'rc' | 'region';
const FIELDS: RateField[] = ['name', 'price', 'liters', 'way', 'rc', 'region'];
const fieldOf = (i: RateItem, f: RateField): string | number | boolean => (f === 'name' ? i.name : f === 'price' ? i.price : f === 'liters' ? i.liters || 0
    : f === 'way' ? wayOf(i) : f === 'rc' ? !i.noRc : i.region || '');
const withField = (i: RateItem, f: RateField, to: unknown): any => {
    if (f === 'way') return withWay(i, to);
    if (f === 'rc') return { ...i, noRc: !to };
    if (f === 'price') return { ...i, price: money(to), ...(i.cat === 'fuel' ? { fixed: true } : {}) };
    // 이름을 바꾸면 가이드에게 보이는 이름도 같이(화면에 따로 적는 칸이 없음) · 인건비 역할은 새 이름으로 다시 읽음
    if (f === 'name') return { ...i, name: to, label: to, ...(i.cat === 'staff' ? { role: undefined } : {}) };
    return { ...i, [f]: to };
};

/** 고칠 것 하나. from = 화면이 보고 있던 값 — 저장된 값이 그사이 달라졌으면 덮어쓰지 않고 알려 준다 */
export type RateOp =
    | { op: 'set'; id: string; field: RateField; from: unknown; to: unknown }
    | { op: 'add'; item: any }
    | { op: 'del'; id: string }
    | { op: 'fuel' | 'yen'; from: unknown; to: unknown };
export interface RateClash { id: string; name: string; field: string }

export const patchRates = async (db: D1Database, ops: unknown, by: string): Promise<{ rates: SettleRates; clashes: RateClash[]; added: string[] }> => {
    const list = (Array.isArray(ops) ? ops : []).slice(0, 400) as RateOp[];
    let clashes: RateClash[] = [];
    let added: string[] = [];
    const rates = await updateRates(db, by, (prev) => {
        clashes = [];
        added = [];
        let items = prev.items;
        let { fuelPerLiter, yenRate } = prev;
        for (const o of list) {
            if (o?.op === 'fuel') {
                if (fuelPerLiter === money(o.from)) fuelPerLiter = money(o.to);
                else if (fuelPerLiter !== money(o.to)) clashes.push({ id: 'fuel', name: '', field: 'fuel' });
            } else if (o?.op === 'yen') {
                if (yenRate === rate(o.from)) yenRate = rate(o.to);
                else if (yenRate !== rate(o.to)) clashes.push({ id: 'yen', name: '', field: 'yen' });
            } else if (o?.op === 'del') {
                items = items.filter((i) => i.id !== o.id);
            } else if (o?.op === 'add') {
                // 새 항목은 「가이드 링크 주기」에서 골라 담는다(식사 · 입장료 · 체험 · 숙박) — 공통 · 연료 · 인건비는 지금처럼 자동
                const raw: any = o.item || {};
                const item = cleanRateItem({ ...raw, label: raw.name, ...(raw.cat === 'meal' ? { mode: 'pick' } : {}), ...(raw.cat === 'fuel' ? { fixed: true } : {}) });
                if (!item || !str(raw.name, 80)) throw new RateError('이름을 적어 주세요.');
                if (items.some((i) => i.id === item.id)) continue;
                items = [...items, cleanRateItem(withWay(item, raw.way)) || item];
                added.push(item.id);
            } else if (o?.op === 'set' && FIELDS.includes(o.field)) {
                const cur = items.find((i) => i.id === o.id);
                if (!cur) { clashes.push({ id: String(o.id || ''), name: '', field: 'gone' }); continue; }
                const next = cleanRateItem(withField(cur, o.field, o.to));
                if (!next) throw new RateError('이름을 적어 주세요.');
                const now = fieldOf(cur, o.field);
                if (now === fieldOf(next, o.field)) continue;
                if (now !== o.from) { clashes.push({ id: cur.id, name: cur.name, field: o.field }); continue; }
                items = items.map((i) => (i === cur ? next : i));
            }
        }
        return { items, fuelPerLiter, yenRate };
    });
    return { rates, clashes, added };
};

type HotelRow = { id: string; name_kr?: string; name_local?: string; address?: string };
const hotelName = (h: HotelRow) => String(h.name_kr || h.name_local || '').trim();
const hotelsLeft = (items: RateItem[], hotels: HotelRow[]) => hotels.filter((h) => hotelName(h) && !items.some((i) => i.cat === 'stay' && (i.hotelId === h.id || norm(i.name) === norm(hotelName(h)))));
const loadHotels = async (db: D1Database): Promise<HotelRow[]> => {
    try { return ((await db.prepare('SELECT id, name_kr, name_local, address FROM hotels WHERE is_active = 1 ORDER BY name_kr').all()).results || []) as HotelRow[]; } catch { return []; }
};
/** 호텔 마스터에서 아직 단가표에 없는 숙소 수 */
export const countHotelsLeft = async (db: D1Database, rates: SettleRates) => hotelsLeft(rates.items, await loadHotels(db)).length;
/** 호텔 마스터의 숙소를 단가 없이 더한다 — 지역은 이름 · 주소로 알 수 있는 것만 */
export const addHotels = async (db: D1Database, by: string): Promise<{ rates: SettleRates; added: string[] }> => {
    const hotels = await loadHotels(db);
    let added: string[] = [];
    const rates = await updateRates(db, by, (prev) => {
        const rows = hotelsLeft(prev.items, hotels).slice(0, Math.max(0, MAX_RATE_ITEMS - prev.items.length)).map((h) => {
            const name = hotelName(h);
            const label = !HANGUL.test(name) ? name : h.name_local && !HANGUL.test(h.name_local) ? h.name_local : 'Байр';
            return cleanRateItem({ cat: 'stay', name, label, price: 0, hotelId: h.id, region: regionOfPlace(`${name} ${h.name_local || ''} ${h.address || ''}`) });
        }).filter(Boolean) as RateItem[];
        added = rows.map((i) => i.id);
        return { ...prev, items: [...prev.items, ...rows] };
    });
    return { rates, added };
};

/** 「가이드 링크 주기」에서 단가표에 없는 항목을 하나 더함 — 골라 담기 항목으로(다음 투어에 저절로 들어가지 않게) */
export const addRateItem = async (db: D1Database, body: any, by: string): Promise<{ rates: SettleRates; item: RateItem }> => {
    const item = cleanRateItem({ cat: 'other', basis: 'once', ...body, mode: 'pick', id: '', label: body?.label || body?.name });
    if (!item) throw new RateError('이름을 적어 주세요.');
    let used = item;
    const rates = await updateRates(db, by, (prev) => {
        const same = prev.items.find((i) => i.active && i.cat === item.cat && norm(i.name) === norm(item.name) && i.price === item.price);
        used = same || item;
        return same ? prev : { ...prev, items: [...prev.items, item] };
    });
    return { rates, item: used };
};

export class RateError extends Error {}
/** 그사이 다른 사람이 고침 */
export class RateConflict extends Error {}

/* ── 초안 계산에 쓰는 도우미 ── */

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '');
/** 글 안에 키워드가 하나라도 있으면 true */
export const matches = (item: RateItem, text: string) => {
    const t = norm(text);
    return item.keywords.some((k) => k && t.includes(norm(k)));
};
export const labelOf = (item: RateItem) => item.label || item.name;
/** 초안에 저절로 넣는 항목만(골라 담기 항목은 빼고) */
export const activeOf = (rates: SettleRates, cat: RateCat) => rates.items.filter((i) => i.active && i.cat === cat && modeOf(i) === 'auto');

/** 「1 аялагч」「1 өдөр」처럼 이름이 아니라 단위만 적힌 가이드용 이름 */
const UNIT_ONLY = /^\s*(нэг|\d+)?\s*(аялагч|зочин|хүн(ий|д)?|өдөр(т)?|өдрийн|өрөө|шөнө|баг|удаа|литр)\s*$/i;
/** 이름 뒤에 단위가 붙은 것(「Гажо 1 өдөр」) */
const UNIT_TAIL = /\s+\d+\s*(өдөр|шөнө|аялагч|хүн|өрөө|литр)\s*$/i;

/**
 * 가이드에게 보이는 이름. 라벨이 비었거나 단위만 적혀 있으면 이름을 쓰고, 같은 분류에 이름이 같은 항목이 둘이면 「Морь (Хөтөч)」처럼 구분한다.
 * 한글이 들어간 이름은 가이드 화면에 내보내지 않는다(fallback).
 */
export const guideNameOf = (item: RateItem, all: RateItem[], fallback = ''): string => {
    const label = (item.label || '').replace(UNIT_TAIL, '').trim();
    const name = item.name.trim();
    const usable = !!label && !UNIT_ONLY.test(label) && !HANGUL.test(label);
    const nameOk = !HANGUL.test(name);
    if (usable && nameOk && label !== name && all.some((o) => o !== item && o.cat === item.cat && norm(o.name) === norm(name))) return `${name} (${label})`;
    if (usable) return label;
    return nameOk ? name : fallback;
};
