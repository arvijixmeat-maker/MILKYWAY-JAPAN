/**
 * 정산 단가표 (2026-12-12, 오너 요청 — 「비용 담당 관리자가 단가를 넣으면 그걸로 정산서를 준비」).
 *
 * - 저장 = settings `private_settle_rates`(JSON, 관리자만 읽음 — 마이그레이션 없음).
 *   { items: RateItem[], fuelPerLiter, updatedAt, updatedBy, history: [{ at, by, summary }] (최근 30) }
 * - 관리자 화면 `/admin/settle-rates`(한국어 · 몽골어 전환)에서 비용 담당자가 고친다.
 * - `draftFromItinerary`(tourSettlements.ts)가 이 표와 예약의 일정 · 숙소 · 인원 · 일수로 정산서 초안을 만든다.
 *   단가가 없어 계산 못 한 항목은 unit 0 + noRate(관리자 화면 「단가 없음」).
 * - `label`(가이드에게 보이는 이름)은 일본어 · 몽골어만 — 가이드 화면에 한국어가 나가지 않게 한글이면 저장을 막는다.
 */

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
    /** 공통 항목의 계산 방식 */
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
const HISTORY_MAX = 30;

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
    if (['meal', 'entry', 'activity', 'other'].includes(cat) && v.staff) item.staff = true;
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
    return parts.join(' / ') || '변경 없음';
};

export const saveRates = async (db: D1Database, body: any, by: string): Promise<SettleRates> => {
    const prev = await loadRates(db);
    const items = (Array.isArray(body?.items) ? body.items : []).map(cleanRateItem).filter(Boolean).slice(0, MAX_RATE_ITEMS) as RateItem[];
    const bad = items.find((i) => HANGUL.test(i.label));
    if (bad) throw new RateError(`「${bad.name}」의 가이드에게 보이는 이름에 한글이 있습니다. 일본어나 몽골어로 적어 주세요.`);
    const at = new Date().toISOString();
    const next: SettleRates = { items, fuelPerLiter: money(body?.fuelPerLiter), yenRate: rate(body?.yenRate), updatedAt: at, updatedBy: str(by, 80), history: prev.history };
    next.history = [{ at, by: next.updatedBy, summary: describeChange(prev, next) }, ...prev.history].slice(0, HISTORY_MAX);
    await db.prepare("INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))")
        .bind(SETTLE_RATES_KEY, JSON.stringify(next)).run();
    return next;
};

/** 「가이드 링크 주기」에서 단가표에 없는 항목을 하나 더함 — 골라 담기 항목으로(다음 투어에 저절로 들어가지 않게) */
export const addRateItem = async (db: D1Database, body: any, by: string): Promise<{ rates: SettleRates; item: RateItem }> => {
    const current = await loadRates(db);
    const item = cleanRateItem({ cat: 'other', basis: 'once', ...body, mode: 'pick', id: '', label: body?.label || body?.name });
    if (!item) throw new RateError('이름을 적어 주세요.');
    if (current.items.length >= MAX_RATE_ITEMS) throw new RateError(`단가표는 ${MAX_RATE_ITEMS}줄까지입니다.`);
    const same = current.items.find((i) => i.active && i.cat === item.cat && norm(i.name) === norm(item.name) && i.price === item.price);
    if (same) return { rates: current, item: same };
    const rates = await saveRates(db, { ...current, items: [...current.items, item] }, by);
    return { rates, item: rates.items.find((i) => i.id === item.id) || item };
};

export class RateError extends Error {}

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
