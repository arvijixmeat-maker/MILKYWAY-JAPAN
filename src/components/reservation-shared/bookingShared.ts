import type { CSSProperties } from 'react';
import type { AccommodationOption, PackageType, TourPricingOption, VehicleOption } from '../../types/product';
import { S } from '../common-shell/seed';
import { useHomeData } from '../../hooks/useHomeData';

/**
 * Types, copy and pure helpers shared by the PC and mobile booking screens
 * (Claude Design: Booking / Booking2 / Booking3 and BookingM1–M3). No state and no requests live here:
 * the three pages (Reservation, Payment, ReservationComplete) own the booking logic.
 */

export interface PriceBreakdown {
    total: number;
    deposit: number;
    local: number;
}

export interface ParsedDuration {
    nights: number;
    days: number;
}

export interface CustomerInfo {
    name: string;
    /** Passport spelling, e.g. "YAMADA HANAKO". */
    nameRomaji: string;
    phone: string;
    email: string;
}

export interface FieldError {
    field: string;
    msg: string;
}

export type BookingStepNo = 1 | 2 | 3;

/** What the booking screens read from a product. Quote bookings only carry id / name / duration. */
export interface BookingProduct {
    id?: string;
    name: string;
    duration?: string;
    category?: string;
    packageType?: PackageType | null;
    mainImages?: string[];
    pricingOptions?: TourPricingOption[];
    accommodationOptions?: AccommodationOption[];
    vehicleOptions?: VehicleOption[];
}

/** STEP 1 (/reservation/:id): state and handlers owned by pages/Reservation.tsx. */
export interface ReservationStepProps {
    product: BookingProduct;
    parsedDuration: ParsedDuration;
    selectedStartDate: Date | null;
    setSelectedStartDate: (d: Date | null) => void;
    totalPeople: number;
    setTotalPeople: (n: number) => void;
    selectedAccomId: string;
    setSelectedAccomId: (id: string) => void;
    selectedVehicleId: string;
    setSelectedVehicleId: (id: string) => void;
    baseOption: TourPricingOption | null;
    priceBreakdown: PriceBreakdown;
    onNext: () => void;
}

/** STEP 2 (/payment): state and handlers owned by pages/Payment.tsx. */
export interface PaymentStepProps {
    product: BookingProduct;
    isQuote: boolean;
    selectedStartDate: Date | null;
    endDate: Date | null;
    nights: number;
    days: number;
    totalPeople: number;
    baseOption: TourPricingOption | null;
    priceBreakdown: PriceBreakdown;
    selectedAccomId?: string;
    selectedVehicleId?: string;
    customerInfo: CustomerInfo;
    setCustomerInfo: (info: CustomerInfo) => void;
    memo: string;
    setMemo: (s: string) => void;
    agreeToTerms: boolean;
    setAgreeToTerms: (b: boolean) => void;
    isProcessing: boolean;
    fieldError: FieldError | null;
    /** Clears the error once the customer edits the field it points at. */
    onFieldEdit: (field: string) => void;
    onSubmit: () => void;
    onBack: () => void;
}

/** State of the PayPal pay link on the complete screen (the invoice is issued in the background). */
export type PayLinkState = 'loading' | 'ready' | 'mail' | 'paid';

/** 完了 (/reservation-complete): values read from the saved reservation. */
export interface CompleteStepProps {
    productName: string;
    image: string;
    /** "9/12（金） 〜 9/15（月）", or the quote's duration text. */
    period: string;
    people: number;
    reservationNo: string;
    total: number;
    deposit: number;
    local: number;
    payUrl: string;
    payState: PayLinkState;
}

/** Stroke icon paths (24px grid) used only by the booking screens. */
export const BI = {
    back: 'M15 6l-6 6 6 6',
    next: 'M9 6l6 6-6 6',
    close: 'M6 6l12 12M18 6L6 18',
    calendar: 'M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM4 10h16M8 3v4M16 3v4',
    people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.5a6.5 6.5 0 0 1 3.5 5.5',
    stay: 'M3 20h18M5 20V10l7-6 7 6v10M10 20v-5h4v5',
    car: 'M5 16V9l2-4h10l2 4v7M3 16h18v3H3zM7 19v2M17 19v2M5 12h14',
    card: 'M3 6h18v12H3zM3 10h18M7 15h3',
    info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01',
    check: 'M5 12l5 5 9-10',
    arrow: 'M5 12h14M13 6l6 6-6 6',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    down: 'M6 9l6 6 6-6',
    up: 'M6 15l6-6 6 6',
    coin: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 8v8M9.5 10h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3h4',
    external: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
} as const;

export const BK_STEPS: { label: string; short: string }[] = [
    { label: '日程・人数の選択', short: '日程・人数' },
    { label: 'ご予約者情報・お支払い', short: '情報・お支払い' },
    { label: 'お申込み完了', short: '完了' },
];

/** STEP 2 「お支払い時の注意事項」. */
export const BK_PAY_NOTES = [
    '予約金は、ご案内する期限までにお支払いください。',
    '期限までにお支払いが確認できない場合、ご予約が取り消しとなることがあります。',
    '残金はモンゴル到着後、担当ガイドに日本円の現金で直接お支払いください。',
];

export const BK_CANCEL_NOTES = [
    'キャンセルや日程変更は、できるだけ早くLINEまたはメールでご連絡ください。',
    '詳しい契約条件は、ご予約後にお送りする旅行契約書をご確認ください。',
];

export const BK_FLOW = ['予約金のお支払い', '担当者がお支払いを確認', '予約確定をメールでご連絡'];

const WEEK = '日月火水木金土';
export const BK_WEEK = WEEK.split('');

/** "92,000円" */
export const yenJa = (n: number): string => `${Math.round(n).toLocaleString('ja-JP')}円`;

export const startOfToday = (): Date => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
};

export const addDays = (date: Date, n: number): Date => {
    const d = new Date(date);
    d.setDate(d.getDate() + n);
    return d;
};

export const sameDay = (a: Date | null, b: Date | null): boolean =>
    !!a && !!b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** STEP 1 choices, kept for this tab so going back from STEP 2 does not reset them. */
export interface BookingDraft {
    startDate: Date | null;
    totalPeople: number;
    selectedAccomId: string;
    selectedVehicleId: string;
}

const draftKey = (productId: string) => `mw-booking-draft:${productId}`;

export const saveBookingDraft = (productId: string, draft: BookingDraft): void => {
    try {
        const d = draft.startDate;
        sessionStorage.setItem(draftKey(productId), JSON.stringify({
            ...draft,
            startDate: d ? [d.getFullYear(), d.getMonth(), d.getDate()] : null,
        }));
    } catch {
        // Storage can be blocked (private mode); the flow works without it.
    }
};

export const readBookingDraft = (productId: string): BookingDraft | null => {
    try {
        const raw = sessionStorage.getItem(draftKey(productId));
        if (!raw) return null;
        const v = JSON.parse(raw);
        const ymd = Array.isArray(v.startDate) && v.startDate.length === 3 ? v.startDate.map(Number) : null;
        const startDate = ymd && ymd.every(Number.isFinite) ? new Date(ymd[0], ymd[1], ymd[2]) : null;
        return {
            startDate,
            totalPeople: Number.isFinite(Number(v.totalPeople)) ? Number(v.totalPeople) : 0,
            selectedAccomId: typeof v.selectedAccomId === 'string' ? v.selectedAccomId : '',
            selectedVehicleId: typeof v.selectedVehicleId === 'string' ? v.selectedVehicleId : '',
        };
    } catch {
        return null;
    }
};

export const clearBookingDraft = (productId: string): void => {
    try {
        sessionStorage.removeItem(draftKey(productId));
    } catch {
        // see saveBookingDraft
    }
};

/** "9/12（金）" */
export const fmtShort = (d: Date): string => `${d.getMonth() + 1}/${d.getDate()}（${WEEK[d.getDay()]}）`;

/** "2026年9月12日（金）" */
export const fmtLong = (d: Date): string => `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日（${WEEK[d.getDay()]}）`;

export const periodShort = (start: Date, end: Date): string => `${fmtShort(start)} 〜 ${fmtShort(end)}`;

/** "4泊5日" when the tour has nights, otherwise the product's own duration text. */
export const durationLabel = (nights: number, days: number, fallback?: string): string =>
    nights > 0 ? `${nights}泊${days}日` : fallback || '';

/** Admin titles sometimes start with a "[カテゴリ]" tag; the booking screens show the bare name. */
export const bareName = (name: string): string => name.replace(/^\[[^\]]+\]\s*/, '');

export const signedYen = (n: number): string => (n < 0 ? `−${yenJa(Math.abs(n))}` : `+${yenJa(n)}`);

export const optionPriceLabel = (modifier: number, isDefault?: boolean): string =>
    modifier === 0 ? (isDefault ? '基本料金に含む' : '追加料金なし') : signedYen(modifier);

export const packageLabelOf = (p: BookingProduct): string =>
    p.packageType === 'full' ? 'フルパッケージ' : p.packageType === 'value' ? 'コスパ重視' : '';

export const sortTiers = (options?: TourPricingOption[]): TourPricingOption[] =>
    (options ?? []).filter((o) => o.people > 0 && o.pricePerPerson > 0).sort((a, b) => a.people - b.people);

export const findOption = <T extends { id: string }>(options: T[] | undefined, id?: string): T | undefined =>
    id ? (options ?? []).find((o) => o.id === id) : undefined;

/** Pay-on-site amount: whatever the deposit does not cover (option surcharges included). */
export const balanceOf = (b: PriceBreakdown): number => Math.max(0, b.total - b.deposit);

/** "6,000円 × 2名" when the deposit splits evenly per person. */
export const perPersonNote = (amount: number, people: number): string =>
    people > 0 && amount > 0 && amount % people === 0 ? `お一人様 ${yenJa(amount / people)} × ${people}名` : '';

/** Same number the customer sees in My Page (reservation number, else the short id). */
export const reservationNoOf = (r: { id?: string; reservationNumber?: string | null; reservation_number?: string | null }): string =>
    String(r.reservationNumber || r.reservation_number || (r.id ? r.id.slice(0, 8).toUpperCase() : ''));

/** Passport spelling: Latin letters, spaces, hyphen, apostrophe and dot. */
export const isRomaji = (s: string): boolean => /^[A-Za-z][A-Za-z .'-]*$/.test(s.trim());

/** Saved on the reservation's notes so the team sees the passport name and the request. */
export const reservationNotes = (info: CustomerInfo, memo: string): string =>
    [
        info.nameRomaji.trim() && `ローマ字氏名: ${info.nameRomaji.trim().toUpperCase()}`,
        memo.trim() && `ご要望: ${memo.trim()}`,
    ].filter(Boolean).join('\n');

export const BK_RED = '#D93B3B';

const INPUT: CSSProperties = { width: '100%', border: `1px solid ${S.g200}`, borderRadius: 12, fontFamily: 'inherit', fontSize: 15, color: S.g900, background: S.white, boxSizing: 'border-box', outline: 'none' };

export const inputStyle = (h: number, error?: boolean): CSSProperties => ({ ...INPUT, height: h, padding: '0 16px', borderColor: error ? BK_RED : S.g200 });
export const textareaStyle = (h: number): CSSProperties => ({ ...INPUT, height: h, padding: '14px 16px', resize: 'none', lineHeight: 1.6 });

/** Hover and the pulsing 「人数別の料金」 hint; rendered once per booking screen. */
export const BK_CSS = [
    '.bk-day:not(:disabled):not([data-sel]):hover{background:#f2f3f6!important}',
    '.tip-hint{animation:bkTipPulse 1.8s ease-out infinite}',
    '@keyframes bkTipPulse{0%{box-shadow:0 0 0 0 rgba(54,209,167,.55)}70%{box-shadow:0 0 0 7px rgba(54,209,167,0)}100%{box-shadow:0 0 0 0 rgba(54,209,167,0)}}',
    '@media (prefers-reduced-motion: reduce){.tip-hint{animation:none}}',
    // PC head-count cards: one row of up to 5; a narrow column (1024px window) splits 5 cards 3 + 2.
    '.bk-tierwrap{container-type:inline-size}',
    '.bk-tiers{grid-template-columns:repeat(var(--bk-cols),minmax(0,1fr))}',
    '@container (max-width:560px){.bk-tiers{grid-template-columns:repeat(var(--bk-cols-narrow),minmax(0,1fr))}}',
    // PC payment flow (1 → 2 → 3): a row of three boxes, a plain list when the column is too narrow.
    '.bk-flowwrap{container-type:inline-size}',
    '@container (max-width:660px){.bk-flow{flex-direction:column}.bk-flow .bk-flow-arrow{display:none!important}.bk-flow .bk-flow-step{flex:none!important;justify-content:flex-start!important;min-height:44px!important}}',
].join('');

/** Region name for the summary chip (tours store their category's id or its name). */
export function useRegionName(category?: string): string {
    const { data } = useHomeData();
    if (!category) return '';
    return data.categories.find((c) => c.id === category || c.name === category)?.name || category;
}

/** Summary chips: package type (outlined) and "region · length". */
export const summaryChips = (p: BookingProduct, region: string, length: string): { label: string; outline?: boolean }[] => {
    const pkg = packageLabelOf(p);
    const meta = [region, length].filter(Boolean).join(' · ');
    return [pkg && { label: pkg, outline: true }, meta && { label: meta }].filter(Boolean) as { label: string; outline?: boolean }[];
};

/** STEP 2 section 1 rows: period, head count and any chosen options. */
export function tripRows(p: PaymentStepProps): { icon: string; k: string; v: string; sub?: string }[] {
    const length = durationLabel(p.nights, p.days, p.product.duration);
    const period = p.selectedStartDate
        ? (p.endDate && p.nights > 0 ? periodShort(p.selectedStartDate, p.endDate) : fmtShort(p.selectedStartDate))
        : p.product.duration || '日程はご相談のうえ決定';
    const per = p.baseOption?.pricePerPerson ?? 0;
    const accom = findOption(p.product.accommodationOptions, p.selectedAccomId);
    const vehicle = findOption(p.product.vehicleOptions, p.selectedVehicleId);
    return [
        { icon: BI.calendar, k: '旅行期間', v: period, sub: p.selectedStartDate && p.nights > 0 ? length : undefined },
        { icon: BI.people, k: '人数', v: `大人 ${p.totalPeople}名`, sub: per ? `お一人様 ${yenJa(per)}` : undefined },
        ...(accom ? [{ icon: BI.stay, k: '宿泊', v: accom.name, sub: optionPriceLabel(accom.priceModifier, accom.isDefault) }] : []),
        ...(vehicle ? [{ icon: BI.car, k: '車両', v: vehicle.name, sub: optionPriceLabel(vehicle.priceModifier, vehicle.isDefault) }] : []),
    ];
}

/** "105,000円 × 2名" (+ options) under the travel total, when the tour has a per-person price. */
export const totalNoteOf = (p: Pick<PaymentStepProps, 'baseOption' | 'totalPeople' | 'product' | 'selectedAccomId' | 'selectedVehicleId'>): string | undefined => {
    const per = p.baseOption?.pricePerPerson ?? 0;
    if (!per) return undefined;
    const extra = !!(findOption(p.product.accommodationOptions, p.selectedAccomId)?.priceModifier || findOption(p.product.vehicleOptions, p.selectedVehicleId)?.priceModifier);
    return `${yenJa(per)} × ${p.totalPeople}名${extra ? ' ＋ オプション' : ''}`;
};
