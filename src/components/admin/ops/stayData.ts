/**
 * 숙소배정(일차별 숙소 수배) 공용 데이터 · 계산 — 화면은 components/admin/ops/Stay*.tsx, 페이지는 AdminAccommodationOps.
 * 저장값(수배 상태 · 1실 인원)은 예전 몽골어 값 그대로 두고(예약 상세 · 수배 의뢰서 · 저장 데이터가 그 값을 씀) 화면에서만 라벨로 바꾼다.
 */

export type BookingStatus = 'Илгээгээгүй' | 'Имэйл илгээсэн' | 'Хариу ирсэн' | 'Баталгаажсан';
export const NOT_SENT: BookingStatus = 'Илгээгээгүй';
export const MAILED: BookingStatus = 'Имэйл илгээсэн';
export const REPLIED: BookingStatus = 'Хариу ирсэн';
export const CONFIRMED: BookingStatus = 'Баталгаажсан';

export interface StayAcc {
    id?: string;
    name?: string;
    type?: string;
    location?: string;
    images?: string[];
    description?: string;
    facilities?: string[];
    roomCount?: number;
    occupancy?: string;
    bookingStatus?: BookingStatus;
}
/** date = 직접 편집 가능한 날짜(yyyy-mm-dd). 없으면 startDate 기준 자동 */
export interface DailyAcc { day: number; date?: string; accommodation: StayAcc }
export interface Traveler { name?: string; passportName?: string; birthdate?: string; gender?: string; phone?: string }
export interface Flight { date?: string; time?: string; flight?: string }
export interface StayReservation {
    id: string;
    type?: string;
    productName?: string;
    customerName?: string;
    startDate?: string;
    endDate?: string;
    status?: string;
    depositStatus?: string;
    travelers?: number;
    reservationNumber?: string | null;
    createdAt?: string;
    dailyAccommodations?: DailyAcc[];
    assignedGuide?: any;
    contractData?: any;
}
export interface HotelRow {
    id: string; name_kr?: string; name_local?: string; region?: string; address?: string; description?: string; images?: string[]; amenities?: string[];
}

// ── 등급 · 1실 인원 ──

/** 저장값 — 라벨은 gradeLabel */
export const GRADES = ['4성급호텔', '5성급 호텔', '고급 게르', '일반 게르', '목조하우스'];
export const gradeLabel = (g?: string) => (g === '4성급호텔' ? '4성급 호텔' : g || '');
export const occupancyValue = (n: number) => `${n} хүн/өрөө`;
export const occupancyNumber = (o?: string) => Number(/^(\d+)/.exec(o || '')?.[1] || 0);
/** 「2 хүн/өрөө」 → 「2인 1실」 */
export const occupancyLabel = (o?: string) => (o ? o.replace(/^(\d+) хүн\/өрөө$/, '$1인 1실') : '');

// ── 날짜 ──

export const WD = ['일', '월', '화', '수', '목', '금', '토'];
const parse = (iso?: string) => {
    if (!iso) return null;
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? null : d;
};
const p2 = (n: number) => String(n).padStart(2, '0');
const keyOf = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
/** 「8/13 목」 */
export const shortDate = (iso?: string) => { const d = parse(iso); return d ? `${d.getMonth() + 1}/${d.getDate()} ${WD[d.getDay()]}` : ''; };
/** 「8월 13일 목요일」 */
export const longDate = (iso?: string) => { const d = parse(iso); return d ? `${d.getMonth() + 1}월 ${d.getDate()}일 ${WD[d.getDay()]}요일` : ''; };
export const dotDate = (iso?: string) => { const d = parse(iso); return d ? `${d.getFullYear()}.${p2(d.getMonth() + 1)}.${p2(d.getDate())}` : ''; };
/** 「2026.08.13 – 08.18」 (해가 바뀌면 끝 날짜에도 연도) */
export const periodText = (r: { startDate?: string; endDate?: string }) => {
    const a = dotDate(r.startDate), b = dotDate(r.endDate);
    if (!a || !b) return a || b || '날짜 미정';
    return `${a} – ${a.slice(0, 4) === b.slice(0, 4) ? b.slice(5) : b}`;
};
export const monthKey = (iso?: string) => { const d = parse(iso); return d ? `${d.getFullYear()}-${p2(d.getMonth() + 1)}` : ''; };
/** startDate + offset일 → yyyy-mm-dd */
export const isoOffset = (start?: string, offset = 0) => {
    const d = parse(start);
    if (!d) return '';
    d.setDate(d.getDate() + offset);
    return keyOf(d);
};
export const nightsOf = (r: StayReservation): number => {
    const a = parse(r.startDate), b = parse(r.endDate);
    if (!a || !b) return 0;
    return Math.max(0, Math.round((b.getTime() - a.getTime()) / 86400000));
};
export const nightsText = (r: StayReservation) => { const n = nightsOf(r); return n > 0 ? `${n}박 ${n + 1}일` : ''; };
/** 투어가 이미 끝났는가 — 종료일(없으면 출발일)이 오늘보다 앞 */
export const isPastTour = (r: StayReservation) => { const d = parse(r.endDate || r.startDate); return !!d && keyOf(d) < keyOf(new Date()); };

export const productOf = (r: StayReservation): string => r.contractData?.region || r.contractData?.category || r.productName || '-';

// ── 일차 · 진행 ──

export const isNamed = (d?: DailyAcc) => !!(d?.accommodation?.name || '').trim();
export const isConfirmed = (d?: DailyAcc) => d?.accommodation?.bookingStatus === CONFIRMED;

/**
 * 저장된 dailyAccommodations 는 그대로(추가 · 삭제 보존) 쓰되, 박수보다 적으면 빠진 일차를 빈 줄로 채운다.
 * (5박인데 3일치만 입력돼 있으면 3/3 완료가 아니라 3/5 로 보이게)
 */
export const daysOf = (r: StayReservation): DailyAcc[] => {
    const existing = Array.isArray(r.dailyAccommodations) ? r.dailyAccommodations : [];
    const nights = nightsOf(r);
    if (existing.length >= nights) return existing;
    const have = new Set(existing.map((d) => Number(d.day)));
    const missing: DailyAcc[] = [];
    for (let day = 1; day <= nights; day++) {
        if (!have.has(day)) missing.push({ day, date: isoOffset(r.startDate, day - 1), accommodation: {} });
    }
    return [...existing, ...missing].sort((a, b) => (Number(a.day) || 0) - (Number(b.day) || 0));
};
/** 화면 · 저장에 쓰는 완성된 줄 — 날짜가 없는 옛 줄은 출발일 기준으로 채운다 */
export const fullDays = (r: StayReservation): DailyAcc[] =>
    daysOf(r).map((d, i) => ({ ...d, accommodation: d.accommodation || {}, date: d.date || isoOffset(r.startDate, i) }));

export interface StaySummary { total: number; assigned: number; confirmed: number; done: boolean; extra: number; label: string }
export const summaryOf = (r: StayReservation, rows: DailyAcc[] = daysOf(r)): StaySummary => {
    const nights = nightsOf(r);
    const total = rows.length;
    const assigned = rows.filter(isNamed).length;
    const confirmed = rows.filter(isConfirmed).length;
    const done = total > 0 && confirmed === total;
    return {
        total, assigned, confirmed, done,
        extra: nights > 0 && total > nights ? total - nights : 0,
        label: done ? '수배 확정' : assigned > 0 || confirmed > 0 ? '수배 중' : '미배정',
    };
};

const dayList = (rows: DailyAcc[]) => rows.map((d) => `${d.day}일차`).join(', ');
/** 「확인이 필요해요」 한 줄 */
export const todoText = (r: StayReservation): string => {
    const sum = summaryOf(r);
    const rows = daysOf(r);
    const empty = rows.filter((d) => !isNamed(d));
    const count = `${sum.confirmed}/${sum.total}`;
    if (sum.total === 0) return '여행 날짜가 없어 일차를 만들지 못했어요';
    if (empty.length === rows.length) return `숙소를 아직 하나도 안 정했어요 · ${count}`;
    if (empty.length > 0) return `${empty.length === 2 ? `${empty[0].day}일차와 ${empty[1].day}일차` : dayList(empty)} 숙소가 아직 없어요 · ${count}`;
    return `${dayList(rows.filter((d) => !isConfirmed(d)))} 수배를 아직 확정하지 않았어요 · ${count}`;
};

// ── 숙소 이름 · 지역 · 등급 ──

/** 이름 비교용 — 대소문자 · 띄어쓰기 · 기호 차이를 무시 */
export const nameKey = (s?: string) => (s || '').toLowerCase().replace(/[\s'’\-·.,()（）]/g, '');
export const hotelName = (h: HotelRow) => (h.name_kr || h.name_local || '').trim();

/** 호텔 마스터의 지역 칸이 비어 있어도 주소 · 이름 · 예전에 적은 지역으로 묶는다(위에서부터 먼저 맞는 것) */
const REGIONS: [string, RegExp][] = [
    ['테렐지', /terelj|テレルジ|테렐지/i],
    ['엘승타사르하이', /els[ei]n[\s-]?tasar|\belsen\b|エルセン|엘승/i],
    ['하르호린', /khar\s?khorin|karakorum|カラコルム|하르호린/i],
    ['쳉헤르', /tsenkher|ツェンヘル|쳉헤르/i],
    ['홉스골', /kh?[uo]vsgul|フブスグル|홉스[골굴]/i],
    ['남고비', /umnugovi|k?hongor|yol(iin)?\s?am|bayan\s?zag|dalanzadgad|ホンゴル|ヨリーン|バヤンザグ|남고비|홍고린|욜린/i],
    ['둔드고비', /dundgovi|baga\s?ga[zd]|tsaga+n\s?su|バガ|チャガーン|둔드고비|차강/i],
    ['울란바타르', /ulaan\s?baatar|\bub\b|уб|улаанбаатар|ウランバートル|울란바/i],
];
export const NO_REGION = '지역 미등록';
export const regionOfStay = (...texts: (string | undefined)[]): string => {
    for (const text of texts) {
        if (!text) continue;
        const hit = REGIONS.find(([, re]) => re.test(text));
        if (hit) return hit[0];
    }
    return '';
};

export interface KnownStay { grade?: string; location?: string }
/** 같은 숙소를 예전 예약에 넣을 때 고른 등급 · 지역 — 가장 최근 것. 한 번 고르면 다음부터 저절로 채워지는 근거 */
export const learnStays = (reservations: StayReservation[]): Map<string, KnownStay> => {
    const out = new Map<string, KnownStay>();
    const sorted = [...reservations].sort((a, b) => String(b.startDate || '').localeCompare(String(a.startDate || '')));
    for (const r of sorted) {
        for (const d of Array.isArray(r.dailyAccommodations) ? r.dailyAccommodations : []) {
            const k = nameKey(d?.accommodation?.name);
            if (!k) continue;
            const known = out.get(k) || {};
            if (!known.grade && d.accommodation.type) known.grade = d.accommodation.type;
            if (!known.location && d.accommodation.location?.trim()) known.location = d.accommodation.location.trim();
            out.set(k, known);
        }
    }
    return out;
};
/** 호텔 마스터의 일본어 설명에서 등급을 읽는다 — 하나로 정해질 때만(「ゲルまたは木造」처럼 둘이면 물어본다) */
export const gradeFromText = (text?: string): string => {
    const t = text || '';
    const hits = [
        /5つ星/.test(t) && '5성급 호텔', /4つ星/.test(t) && '4성급호텔', /高級ゲル|ラグジュアリーゲル/.test(t) && '고급 게르',
        /一般ゲル/.test(t) && '일반 게르', /木造/.test(t) && '목조하우스',
    ].filter(Boolean) as string[];
    return hits.length === 1 ? hits[0] : '';
};

export interface StayOption { key: string; name: string; hotel: HotelRow; region: string; address: string; image: string; grade: string; location: string }
export const buildOptions = (hotels: HotelRow[], known: Map<string, KnownStay>): StayOption[] => hotels
    .filter((h) => hotelName(h))
    .map((h) => {
        const name = hotelName(h);
        const k = known.get(nameKey(name));
        return {
            key: h.id, name, hotel: h,
            region: regionOfStay(h.region, h.address, h.name_local, name, k?.location) || h.region?.trim() || NO_REGION,
            address: (h.address || '').trim(),
            image: (h.images || []).find(Boolean) || '',
            grade: k?.grade || gradeFromText(h.name_local),
            location: k?.location || (h.region || '').trim(),
        };
    });
export const regionsOf = (options: StayOption[]): string[] => {
    const have = new Set(options.map((o) => o.region));
    const order = ['울란바타르', ...REGIONS.map(([n]) => n).filter((n) => n !== '울란바타르')];
    return [...order.filter((n) => have.has(n)), ...[...have].filter((n) => !order.includes(n) && n !== NO_REGION).sort(), ...(have.has(NO_REGION) ? [NO_REGION] : [])];
};

/** 인원 → 객실 기본값: 호텔은 2인 1실, 게르 · 목조하우스는 일행끼리 한 채에 4명까지 */
export const defaultRooms = (people: number, grade: string): { rooms: number; per: number } => {
    const n = Math.max(1, Math.round(people) || 1);
    if (/호텔/.test(grade)) return { rooms: Math.ceil(n / 2), per: Math.min(2, n) };
    const rooms = Math.ceil(n / 4);
    return { rooms, per: Math.ceil(n / rooms) };
};

// ── 항공편 ──

/** 계약서의 편명 칸(고객이 자유롭게 적음) 「MIATモンゴル航空 OM502(成田→…)」 → 항공사 · 편명 · 구간. 편명이 하나로 안 읽히면 적은 글 그대로 */
export const parseFlight = (f?: Flight): { airline: string; code: string; route: string } => {
    const text = (f?.flight || '').trim();
    const codes = text.match(/\b(?:[A-Z]{2}|[A-Z]\d|\d[A-Z])\s?\d{3,4}\b/g) || [];
    if (codes.length !== 1) return { airline: '', code: '', route: text };
    const at = text.indexOf(codes[0]);
    const route = text.slice(at + codes[0].length).replace(/^[\s（(]+|[\s）)]+$/g, '').replace(/\s*[→⇨]\s*/g, ' → ');
    return { airline: text.slice(0, at).trim(), code: codes[0].replace(/\s/g, ''), route };
};
