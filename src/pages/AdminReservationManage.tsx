import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AdminLayout } from '../components/admin/AdminLayout';
import { BookingList } from '../components/admin/bookings/BookingList';
import { BLANK_ADD, BLANK_QUOTE, BookingNewSheet, QuoteNewSheet, SOURCE_OPTIONS } from '../components/admin/bookings/NewSheets';
import { BOOKED_STATUSES, BOOKING_VIEW_LABEL, isContractWaiting, isQuietQuote, openHref, type BookingView } from '../components/admin/bookingViews';
import { BoxButton, Empty, IconButton, InfoList, MultilineTextField, NumberField, Panel, Pill, Progress, SelectBox, Sheet, TextButton, TextField, Tile } from '../components/admin/seed/ui';
import { SdIcon, type SdIconName } from '../components/admin/seed/icons';
import { GerArt } from '../components/admin/seed/art';
import { s } from '../components/admin/seed/style';
import { GuideLinkButton, GuideLinkChip, guideLinkEventText, noticeArrival, type GuideLinkEvent, type GuideLinkView } from '../components/admin/GuideLinkButton';
import { useUser } from '../contexts/UserContext';
import { api } from '../lib/api';
import {
    JLPT_FILTERS, ROLE_FILTERS, guideProfileOf, passesJlpt, passesRole, vehicleTextKo,
    type JlptFilter, type RoleFilter,
} from '../lib/guideProfile';
import { groupDeposit } from '../constants/company';
import { type QuoteRequest, ConvertSelectionModal, QuoteDetailModal } from '../components/admin/QuoteModals';
import { buildReservationFromQuote, channelOf } from '../components/admin/quoteConvert';
import { groupDuplicates, quoteFollowUp, type FollowUp, type QuoteLike } from '../components/admin/quoteFollowUp';
import { MergeModal, ReminderModal, type MergeItem } from '../components/admin/QuoteFollowUpParts';
import { numberKey } from '../components/admin/recordNo';
import { sendNotificationEmailOrThrow } from '../lib/email';
import { requestCustomerMail, useConfirmMailAsk } from '../components/admin/ConfirmMailAsk';
import {
    MAIL_LABEL_KO, adminHistoryText, confirmMailSent, contractFilled, failedMailKind, historyAt, isManualConfirm, mergeHistory, needsResend, shouldAskConfirmMail,
    type HistoryEntry,
} from '../lib/customerMail';
import { saveAndSendQuote, sendQuoteMail, type QuoteMail, type QuoteSendResult } from '../components/admin/quoteSend';
import { sendNotification } from '../utils/notification';
import { statusLabelJa } from '../utils/reservationHistory';
import { ReservationDocumentEditor, type ReservationDocContent, type DocPricing } from '../components/admin/ReservationDocumentEditor';
import { MarginCalculator } from '../components/admin/MarginCalculator';
import { SettlementCard } from '../components/admin/SettlementPanel';
import { BalanceReceiptPanel } from '../components/admin/BalanceReceiptPanel';
import { decodeTemplateDescription, mergeDocumentSettings } from './AdminTemplateManage';
import { toTourDateKey } from '../utils/formatDate';
import { addDaysKey, fmtAdminDate, fmtAdminDateTime, fmtAdminShortDateTime, parseAdminDate, toDateKey } from '../components/admin/ui/date';
import { toAmount, expectedBalance } from '../lib/reservationBalance';

// Reservation Interface
interface Reservation {
    id: string;
    /** 고객이 예약 때 남긴 여권 영문 이름 · 요청 (notes 컬럼). */
    notes?: string | null;
    reservationNumber?: string;
    /** 견적 행의 견적번호 MN### (견적을 예약으로 바꾸면 이 번호가 예약번호가 된다) */
    quoteNumber?: string | null;
    /** product=상품 예약, custom=맞춤견적에서 전환된 예약, quote=아직 견적 단계(견적 테이블 행) */
    type: 'product' | 'quote' | 'custom';
    productName: string;
    productId?: string; // 예약한 상품 ID (신규 예약부터 저장 — 동명 상품 혼동 방지)
    customerName: string;
    startDate?: string;
    endDate?: string;
    departureMs?: number;
    date: string;
    bookedAt: string;
    bookedAtMs?: number;
    status: 'pending_payment' | 'paid' | 'confirmed' | 'completed' | 'cancelled' | 'new' | 'processing' | 'answered' | 'reservation_requested' | 'converted';

    // Payment Fields
    totalAmount: number;
    deposit: number;
    depositStatus: 'unpaid' | 'paid';
    balance: number;
    /** DB 에 저장된 잔금 — 가이드 화면 · 영수증 · 계약서가 보여 주는 값. balance(합계 − 예약금)와 다를 수 있다 */
    storedBalance?: number;
    balanceStatus: 'unpaid' | 'paid';

    // Document URLs
    contractUrl?: string; // Excel Sheet URL
    itineraryUrl?: string; // Excel Sheet URL
    itineraryTemplateId?: string; // selected itinerary template
    documentContent?: ReservationDocContent | null; // 고객별 편집·저장된 문서 내용

    contractData?: {
        travelers?: Array<{ name?: string; passportName?: string; age?: number | string; birthdate?: string; phone?: string; gender?: string }>;
        arrival?: { date?: string; time?: string; flight?: string };
        departure?: { date?: string; time?: string; flight?: string };
        region?: string;
        category?: string;
        issuedDate?: string;
        /** signature — 고객 계약서의 손글씨 전자서명 PNG (data URL) */
        agreement?: { agreed?: boolean; name?: string; agreedAt?: string; signature?: string };
        customerSubmittedAt?: string;
    };

    // Assigned Guide & Accommodation
    assignedGuide?: {
        id: string;
        name: string;
        image: string;
        introduction: string;
        phone: string;
        kakaoId: string;
        languages: string[];
        specialties: string[];
    };
    dailyAccommodations?: Array<{
        day: number;
        accommodation: {
            id: string;
            name: string;
            type: string;
            location: string;
            images: string[];
            description: string;
            facilities: string[];
        };
    }>;

    history?: Array<{
        timestamp: string;
        type: string;
        description: string;
        detail?: string;
    }>;

    userId?: string;
    areAssignmentsVisibleToUser?: boolean;

    headcount: string;
    totalPeople: number;
    phone: string;
    email: string;
    manager?: string;
    source?: string; // 주문 경로: line | email | phone | website | visit | other

    // Quote Specific
    quoteDetail?: QuoteRequest;
}

interface ProductSummary {
    id?: string;
    name?: string;
    category?: string;
    thumbnail?: string;
    mainImages?: any; // API가 mainImages/main_images 두 표기를 모두 내려줌 (배열 또는 JSON 문자열)
}

/** 금액을 저장한 뒤 잔금을 어떻게 했는지 알림창에 덧붙이는 말 */
const balanceNoteOf = (outcome: string | undefined, balance: number | undefined): string => {
    const yen = `¥${toAmount(balance).toLocaleString()}`;
    if (outcome === 'updated') return `\n잔금도 ${yen}으로 맞췄습니다.`;
    if (outcome === 'kept_paid') return `\n\n잔금은 이미 입금 처리되어 있어 ${yen} 그대로 두었습니다. 차액이 있으면 따로 확인해 주세요.`;
    if (outcome === 'kept_guide') return `\n\n잔금은 가이드가 이미 받은 것으로 적혀 있어 ${yen} 그대로 두었습니다. 차액이 있으면 따로 확인해 주세요.`;
    if (outcome === 'kept_custom') return `\n\n잔금은 따로 적어 둔 ${yen} 그대로 두었습니다.`;
    return '';
};
/** 귀국일이 지났는지(귀국 다음 날부터 true) — 「YYYY-MM-DD」 끼리 로컬 날짜로 비교 */
const localTodayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const tripEndedOf = (r: { endDate?: string; startDate?: string }) => {
    const end = toTourDateKey(r.endDate || r.startDate || '');
    return !!end && end < localTodayKey();
};
/** 「여행 완료」로 바꿀 차례 — 확정 · 결제된 예약(견적 제외)이고 귀국 다음 날이 됐을 때 */
const canCompleteTrip = (r: { type?: string; status?: string; endDate?: string; startDate?: string }) =>
    r.type !== 'quote' && (r.status === 'confirmed' || r.status === 'paid') && tripEndedOf(r);

const quoteWorkflowMeta: Record<string, { label: string; hint: string; icon: string }> = {
    new: {
        label: '신규 요청',
        hint: '요청 조건 확인 필요',
        icon: 'fiber_new',
    },
    processing: {
        label: '견적 작성 중',
        hint: '일정·금액 입력 단계',
        icon: 'edit_note',
    },
    answered: {
        label: '견적 발송 완료',
        hint: '고객 확인 대기',
        icon: 'mark_email_read',
    },
    reservation_requested: {
        label: '예약 요청',
        hint: '예약 전환 필요',
        icon: 'priority_high',
    },
    converted: {
        label: '예약 전환 완료',
        hint: '예약 관리에서 진행',
        icon: 'task_alt',
    },
};

const getQuoteAction = (reservation: Reservation) => {
    if (canCompleteTrip(reservation)) {
        return {
            label: '여행 완료',
            description: '귀국했어요 — 여행 완료로 바꾸기',
            icon: 'task_alt',
            nextStatus: 'completed' as Reservation['status'],
            primary: true,
        };
    }
    if (reservation.type !== 'quote') {
        return {
            label: '상세 확인',
            description: reservation.status === 'pending_payment' ? '입금 상태 확인' : '예약 내용 관리',
            icon: 'visibility',
            nextStatus: null as Reservation['status'] | null,
            primary: false,
        };
    }

    switch (isNewStatus(reservation.status) ? 'new' : reservation.status) {
        case 'new':
            return {
                label: '검토 시작',
                description: '클릭하면 검토 중으로 변경',
                icon: 'play_arrow',
                nextStatus: 'processing' as Reservation['status'],
                primary: true,
            };
        case 'processing':
            return {
                label: '견적 작성',
                description: '금액·메모·URL 입력',
                icon: 'edit_note',
                nextStatus: null,
                primary: true,
            };
        case 'answered':
            return {
                label: '재확인',
                description: '발송 내용 확인·재발송',
                icon: 'outgoing_mail',
                nextStatus: null,
                primary: false,
            };
        case 'reservation_requested':
            return {
                label: '예약 전환',
                description: '예약 생성 필요',
                icon: 'sync_alt',
                nextStatus: null,
                primary: true,
            };
        default:
            return {
                label: '견적 관리',
                description: '상세 내용 확인',
                icon: 'manage_search',
                nextStatus: null,
                primary: false,
            };
    }
};

const getWorkflowMeta = (reservation: Reservation) => {
    if (reservation.type === 'quote') {
        return quoteWorkflowMeta[isNewStatus(reservation.status) ? 'new' : reservation.status] || {
            label: '견적 진행',
            hint: '상태 확인 필요',
            icon: 'request_quote',
        };
    }

    if (reservation.status === 'pending_payment') {
        return {
            label: '입금 대기',
            hint: '예약금 확인 필요',
            icon: 'payments',
        };
    }

    if (reservation.status === 'confirmed' || reservation.status === 'paid') {
        return {
            label: reservation.status === 'confirmed' ? '예약 확정' : '결제 완료',
            hint: '일정 운영 관리',
            icon: 'event_available',
        };
    }

    return {
        label: STATUS_LABELS[reservation.status] || '예약 관리',
        hint: '상세 확인',
        icon: 'assignment',
    };
};

/** 목록 위 단계 — icon 이 있으면 큰 칸, 없으면 그 아래 작은 글자. value 는 예전 상태 필터 값 그대로 */
const STAGE_CHIPS: { value: string; label: string; status?: string; icon?: SdIconName }[] = [
    { value: '전체 상태', label: '전체', icon: 'dashboard' },
    { value: '신규 견적', label: '신규 요청', status: 'new', icon: 'inbox' },
    { value: '견적 작성 중', label: '작성 중', status: 'processing', icon: 'edit' },
    { value: '견적 발송 완료', label: '견적 발송', status: 'answered', icon: 'mail' },
    { value: '입금 대기', label: '입금 대기', status: 'pending_payment', icon: 'i-wallet' },
    { value: '예약 확정', label: '예약 확정', status: 'confirmed', icon: 'check' },
    { value: '예약 요청', label: '예약 요청', status: 'reservation_requested' },
    { value: '결제 완료', label: '결제 완료', status: 'paid' },
    { value: '여행 완료', label: '여행 완료', status: 'completed' },
    { value: '취소됨', label: '취소됨', status: 'cancelled' },
];
const isNewStatus = (status?: string) => status === 'new' || status === 'pending';
/** 大人2名、子供1名 → 대인 2명, 소인 1명 */
const peopleKo = (v?: string) => String(v || '').replace(/大人\s*/g, '대인 ').replace(/(?:子供|子ども|小人|こども)\s*/g, '소인 ').replace(/幼児\s*/g, '유아 ').replace(/名/g, '명').replace(/[、，]\s*/g, ', ').trim();
const productTextOf = (res: { type: string; productName?: string }) => (res.type === 'quote' ? String(res.productName || '').replace(/ 맞춤 견적$/, '') : res.productName) || '상품 미정';
/** 2027.05.01 – 05.04 (견적은 고객이 적은 희망 일정에서 날짜를 읽고, 날짜가 없으면 적은 그대로) */
const rangeOf = (res: { startDate?: string; endDate?: string; date?: string }): string => {
    const found = [...String(res.startDate ? `${res.startDate} ${res.endDate || ''}` : res.date || '').matchAll(/(\d{4})[-./年]\s*(\d{1,2})[-./月]\s*(\d{1,2})/g)]
        .map((m) => [m[1], m[2].padStart(2, '0'), m[3].padStart(2, '0')]);
    if (found.length === 0) return res.date || '날짜 미정';
    const [a, b] = found;
    if (!b || a.join() === b.join()) return a.join('.');
    return `${a.join('.')} – ${b[0] === a[0] ? b.slice(1).join('.') : b.join('.')}`;
};
const hasContractSent = (r: { history?: Array<{ type?: string; description?: string; detail?: string }> }) => Boolean(r.history?.some((e) =>
    e.type === 'email' && (String(e.description || '').includes('契約') || String(e.detail || '').includes('/documents/contract/'))));
/** 대시보드 · 머리 부분에서 누른 묶음에 드는지 */
const inView = (r: Reservation, view: BookingView): boolean => {
    const today = localTodayKey();
    if (view === 'quiet') return r.type === 'quote' && isQuietQuote((r.quoteDetail || {}) as unknown as Parameters<typeof isQuietQuote>[0]);
    if (r.type === 'quote') return false;
    if (view === 'contract_sent') return hasContractSent(r);
    if (view === 'contract') return isContractWaiting({ status: r.status, startDate: r.startDate, contractSent: !!r.contractUrl, contractFilled: contractFilled(r.contractData) }, today);
    return BOOKED_STATUSES.has(r.status) && !!r.startDate && r.startDate >= today && r.startDate <= addDaysKey(today, 30);
};
type DetailTab = 'order' | 'pay' | 'assign' | 'memo';
const reservationNoOf = (res: Reservation) => res.reservationNumber || res.quoteNumber || `#${res.id.slice(0, 8).toUpperCase()}`;
const typeLabelOf = (res: Reservation) => (res.type === 'quote' ? '맞춤견적' : res.type === 'custom' ? '맞춤예약' : '일반상품');
const amountOf = (res: Reservation) => (typeof res.totalAmount === 'number' && !isNaN(res.totalAmount) && res.totalAmount > 0 ? `¥${res.totalAmount.toLocaleString()}` : '–');
/** 지금 쪽 둘레로 최대 다섯 쪽 번호 */
const pageWindow = (current: number, total: number): number[] => {
    const last = Math.max(total, 1);
    const start = Math.max(1, Math.min(current - 2, last - 4));
    return Array.from({ length: Math.min(5, last) }, (_, i) => start + i);
};

const STATUS_LABELS: Record<string, string> = {
    pending_payment: '입금 대기',
    paid: '결제 완료',
    confirmed: '예약 확정',
    completed: '여행 완료',
    cancelled: '취소됨',
    new: '신규 견적',
    processing: '견적 작성중',
    answered: '견적 발송됨',
    reservation_requested: '예약 요청됨',
    converted: '예약 전환됨',
};

// 숙소 배정 보드(Байр захиалга)의 수배 상태(몽골어 저장값) → 한국어 라벨·색.
// 상세에서는 읽기 전용 표시만 — 상태의 원천은 보드(몽골 현지 스태프).
const BOOKING_STATUS_KO: Record<string, { label: string; tone: 'gray' | 'mint' | 'red' | 'blue' }> = {
    'Илгээгээгүй': { label: '수배 미발송', tone: 'gray' },
    'Имэйл илгээсэн': { label: '메일 발송됨', tone: 'blue' },
    'Хариу ирсэн': { label: '회신 수신', tone: 'blue' },
    'Баталгаажсан': { label: '수배 확정', tone: 'mint' },
};
const yenText = (n?: number) => `¥${Math.round(n || 0).toLocaleString('ja-JP')}`;
const sourceLabel = (v?: string) => SOURCE_OPTIONS.find((o) => o.v === v)?.l || (v === 'quote' ? '견적 전환' : v || '');
const isMacLike = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');
/** 처리 이력의 종류별 아이콘 */
const LOG_ICON: Record<string, SdIconName> = {
    created: 'plus', email: 'mail', payment: 'i-wallet', payment_confirmed: 'i-wallet', admin_payment: 'i-wallet', document_added: 'doc', assignment: 'people', guide_link: 'link',
    confirmation_email_sent: 'mail', payment_confirmation_email_sent: 'mail', request_email_sent: 'mail', contract_reminder: 'mail', contract_submitted: 'contract', status_change: 'refresh', review_submitted: 'star',
};
/** 숙소 → 지역 이름. 숙소 표에는 지역 칸이 따로 없어 주소에서 읽고, 주소가 없으면 「지역 미등록」 */
const STAY_REGIONS: [string, RegExp][] = [
    ['테렐지', /terelj|테를지|테렐지|テレルジ/i],
    ['둔드고비', /dundgov|둔드고비|baga gazr|バガガズリン/i],
    ['남고비', /[oö]mn[oö]gov|umnugov|남고비|dalanzadgad|달란자드가드|南ゴビ/i],
    ['홉스굴', /kh?[uö]vsg|홉스굴|フブスグル|hatgal|khatgal|murun|m[oö]r[oö]n/i],
    ['아르항가이', /arkhangai|아르항가이|tsenkher|쳉헤르|ツェンヘル|tsetserleg/i],
    ['우부르항가이', /[oöu]v[oöu]rkhangai|우부르항가이|kharkhorin|karakorum|카라코룸|カラコルム/i],
    ['볼강', /bulgan|볼강|볼간|elsen|엘승|エルセン/i],
    ['에르데네트', /erdenet|에르데네트|エルデネト/i],
    ['울란바타르', /ulaan ?ba+t[ao]r|울란바|ウランバートル|khoro|duureg|district|\bub\b/i],
];
const stayRegionOf = (a: { region?: string; city?: string; location?: string }): string => {
    const text = [a.region, a.city, a.location].filter(Boolean).join(' ').trim();
    if (!text) return '지역 미등록';
    return STAY_REGIONS.find(([, re]) => re.test(text))?.[0] || '그 밖의 지역';
};
const stayOrder = (r: string) => (r === '울란바타르' ? -1 : r === '그 밖의 지역' ? 98 : r === '지역 미등록' ? 99 : 0);

/** 상태 바꾸기 — 예약 · 견적 두 줄 메뉴 */
const STATUS_GROUPS: [string, Reservation['status'][]][] = [
    ['예약', ['pending_payment', 'paid', 'confirmed', 'completed', 'cancelled']],
    ['견적', ['new', 'processing', 'answered', 'reservation_requested', 'converted']],
];
const StatusDropdown = ({ status, onChange }: { status: string, onChange: (s: Reservation['status']) => void }) => {
    const [open, setOpen] = useState(false);
    const box = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!open) return;
        const onDown = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
        document.addEventListener('mousedown', onDown);
        document.addEventListener('keydown', onKey);
        return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
    }, [open]);
    return (
        <div ref={box} style={{ position: 'relative' }}>
            <button type="button" className="sdx-status" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
                <span className="sdx-dot" style={{ background: status === 'cancelled' ? 'var(--seed-semantic-color-danger)' : 'var(--seed-scale-color-gray-900)' }} />
                {STATUS_LABELS[status] || status} <SdIcon name="down" size={16} />
            </button>
            {open && (
                <div role="menu" aria-label="상태 바꾸기" className="sdx-menu sdx-status-menu">
                    {STATUS_GROUPS.map(([group, keys]) => (
                        <div key={group}>
                            <div style={s('padding:8px 12px 6px;font-size:12px;color:(gray-700)')}>{group}</div>
                            {keys.map((key) => {
                                const on = key === status;
                                return (
                                    <button key={key} type="button" role="menuitemradio" aria-checked={on} onClick={() => { setOpen(false); if (!on) onChange(key); }}>
                                        <span className="sdx-dot" style={{ background: key === 'cancelled' ? 'var(--seed-semantic-color-danger)' : on ? 'var(--seed-scale-color-gray-900)' : undefined }} />
                                        <span style={{ flex: 1 }}>{STATUS_LABELS[key]}</span>{on && <SdIcon name="check" size={18} />}
                                    </button>
                                );
                            })}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

const ReservationDetailModal = ({ reservation, onClose, onUpdate: saveReservation, onHistory, initialTab = 'order' }: {
    reservation: Reservation | null, onClose: () => void,
    initialTab?: DetailTab,
    /** false = 확정 메일 창을 닫아 저장하지 않음 */
    onUpdate: (updated: Reservation) => Promise<boolean>,
    /** 서버가 덧붙인 처리 이력을 화면에 반영 */
    onHistory: (id: string, history: HistoryEntry[]) => void,
}) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editForm, setEditForm] = useState<Reservation | null>(null);
    const onUpdate = async (updated: Reservation) => {
        const saved = await saveReservation(updated);
        if (!saved && !isEditing) setEditForm(reservation); // 저장하지 않았으면 화면의 상태도 되돌린다
        return saved;
    };
    const [resendingMail, setResendingMail] = useState(false);
    const [showGuideModal, setShowGuideModal] = useState(false);
    const [showAccommodationModal, setShowAccommodationModal] = useState(false);
    const [selectedDay, setSelectedDay] = useState(1);
    const [guideList, setGuideList] = useState<any[]>([]);
    /** 가이드 고르기 필터 — 일본어 등급(그 이상) · 역할 */
    const [guideJlpt, setGuideJlpt] = useState<JlptFilter>('all');
    const [guideRole, setGuideRole] = useState<RoleFilter>('all');
    const [accommodationList, setAccommodationList] = useState<any[]>([]);
    const [hotelList, setHotelList] = useState<any[]>([]);
    const [memoDraft, setMemoDraft] = useState('');
    const [copiedDocId, setCopiedDocId] = useState<string | null>(null);
    const [templatesList, setTemplatesList] = useState<any[]>([]);
    const [sendingItinerary, setSendingItinerary] = useState(false);
    const [sendingContract, setSendingContract] = useState(false);
    const [sendingAllDocs, setSendingAllDocs] = useState(false);
    const [docEditorOpen, setDocEditorOpen] = useState(false);
    const [activeDocument, setActiveDocument] = useState<'itinerary' | 'contract'>('itinerary');
    const [tab, setTab] = useState<DetailTab>(initialTab);
    const [staySearch, setStaySearch] = useState('');
    const [stayRegion, setStayRegion] = useState('전체');
    const [allLogs, setAllLogs] = useState(false);
    /** 현장 기록(/api/tour-ops) — 가이드가 잔금을 받은 날 · 받은 사람 */
    const [opsRow, setOpsRow] = useState<{ balanceAt?: string; balanceBy?: string; balanceRole?: string } | null>(null);
    const { user } = useUser();
    const actor = (user?.name || '').trim() || '관리자';
    useEffect(() => {
        const id = reservation?.id;
        if (!id) return;
        let alive = true;
        api.tourOps.list()
            .then((res: any) => { if (alive) setOpsRow((res?.items || []).find((o: any) => String(o.reservationId) === id) || null); })
            .catch(() => { /* 표가 없으면 기록 없이 */ });
        return () => { alive = false; };
    }, [reservation?.id]);
    // 가이드 링크 발급 · 재발급 · 끊김 기록(guide_links 표) — 처리 이력에 섞어 보여 준다. 고객에게는 나가지 않음.
    const [guideLinkEvents, setGuideLinkEvents] = useState<GuideLinkEvent[]>([]);
    // 지금 살아 있는 링크 — 담당 가이드 카드에 상태(열람 · 안 열어 봄)와 복사 · 보내기를 바로 보여 준다
    const [guideLink, setGuideLink] = useState<{ ready: boolean; link: GuideLinkView | null }>({ ready: false, link: null });
    const guideKey = (() => { const g: any = reservation?.assignedGuide; return g ? String(g.id || g.name || '') : ''; })();
    useEffect(() => {
        if (!reservation?.id) return;
        let alive = true;
        // 담당 가이드를 바꾸면 서버가 링크를 저절로 맞추므로 저장이 끝난 뒤 다시 읽는다
        const t = window.setTimeout(() => {
            api.guideLinks.get(reservation.id)
                .then((res: any) => {
                    if (!alive) return;
                    if (Array.isArray(res?.events)) setGuideLinkEvents(res.events);
                    setGuideLink({ ready: res?.ready !== false, link: res?.link || null });
                })
                .catch(() => { /* 표가 없거나 실패 — 이력만 빠짐 */ });
        }, 800);
        return () => { alive = false; window.clearTimeout(t); };
    }, [reservation?.id, guideKey]);
    const [paypalBusy, setPaypalBusy] = useState(false);
    useEffect(() => {
        api.itineraryTemplates.list().then((data: any) => {
            if (Array.isArray(data)) setTemplatesList(data);
        }).catch(() => {});
    }, []);

    // 열 때마다 다시 읽음 — 가이드 관리에서 방금 승인한 가이드도 바로 보이게. 승인 대기 · 비활성은 뺌(날짜별 배정과 같은 규칙)
    useEffect(() => {
        if (!showGuideModal) return;
        api.tourGuides.list().then((data: any) => {
            if (Array.isArray(data)) setGuideList(data.filter((g: any) => g.status !== 'pending' && g.status !== 'inactive'));
        }).catch(() => {});
    }, [showGuideModal]);

    useEffect(() => {
        if (!showAccommodationModal) return;
        if (accommodationList.length === 0) {
            api.accommodations.list().then((data: any) => {
                if (Array.isArray(data)) setAccommodationList(data);
            }).catch(() => {});
        }
        if (hotelList.length === 0) {
            api.hotels.list({ active: true }).then((data: any) => {
                if (Array.isArray(data)) setHotelList(data);
            }).catch(() => {});
        }
    }, [showAccommodationModal]);

    useEffect(() => {
        setEditForm(reservation);
    }, [reservation]);

    if (!reservation || !editForm) return null;

    // Toggle Payment Status Logic
    /** 입금을 직접 확인 · 취소한 기록 (관리자만 보는 이력) — 「입금 내역」의 입금일 · 확인한 사람 */
    const paymentEntry = (kind: 'deposit' | 'local', paid: boolean, amount: number) => ({
        timestamp: new Date().toISOString(), type: 'admin_payment', kind, paid, by: actor,
        description: `${kind === 'deposit' ? '예약금' : '잔금'} ${paid ? '입금을 확인했어요' : '입금 확인을 취소했어요'}`,
        detail: `¥${(amount || 0).toLocaleString()} · ${actor}`,
    });
    const setPeople = (n: number) => setEditForm((prev) => (prev ? { ...prev, totalPeople: Math.max(0, n), headcount: `${Math.max(0, n)}명` } : prev));
    const fullyPaid = editForm.depositStatus === 'paid' && editForm.balanceStatus === 'paid';
    const toggleTotalStatus = () => {
        // 완납 = 예약금 · 잔금을 모두 받은 상태. 취소하면 잔금만 다시 「미납」으로 두고, 완납으로 바뀌었던 상태는 「예약 확정」으로 되돌린다.
        const isCurrentlyPaid = fullyPaid;
        const newStatus: Reservation['status'] = editForm.status === 'completed' ? 'completed'
            : isCurrentlyPaid ? (editForm.status === 'paid' ? 'confirmed' : editForm.status) : 'paid';

        const updated = {
            ...editForm,
            status: newStatus,
            depositStatus: 'paid' as const,
            balanceStatus: isCurrentlyPaid ? 'unpaid' as const : 'paid' as const,
            history: isCurrentlyPaid
                ? [...(editForm.history || []), paymentEntry('local', false, editForm.totalAmount - editForm.deposit)]
                : [
                    ...(editForm.history || []),
                    ...(editForm.depositStatus === 'paid' ? [] : [paymentEntry('deposit', true, editForm.deposit)]),
                    ...(editForm.balanceStatus === 'paid' ? [] : [paymentEntry('local', true, editForm.totalAmount - editForm.deposit)]),
                ],
        };

        setEditForm(updated);
        if (!isEditing) onUpdate(updated);
    };

    // 예약금 PayPal 결제 링크 — 이미 있는 청구서 링크를 복사하고, 없으면 이때 한 번만 만든다
    const copyPayPalLink = async () => {
        setPaypalBusy(true);
        try {
            const res: any = await api.reservations.paypalInvoice(reservation.id);
            if (!res?.payUrl) { alert('청구서는 있지만 결제 링크를 받지 못했습니다. PayPal 관리 화면에서 확인해 주세요.'); return; }
            // 청구서를 만든 뒤 예약금을 바꿨으면 링크의 금액은 옛 금액 그대로다 — 모르고 보내지 않게 먼저 묻는다
            const billed = Number(res.amount) || 0;
            const due = reservation.deposit || 0;
            if (billed > 0 && billed !== due && !window.confirm(`이 예약의 PayPal 청구서는 ${yenText(billed)}인데, 지금 예약금은 ${yenText(due)}이에요.\n링크로 결제하면 ${yenText(billed)}이 청구돼요. 금액은 PayPal 관리 화면의 청구서(${res.invoiceNumber})에서 바꿀 수 있어요.\n\n그래도 이 링크를 복사할까요?`)) return;
            await navigator.clipboard.writeText(res.payUrl);
            alert(res.created
                ? `PayPal 청구서를 새로 만들고 결제 링크를 복사했습니다.\n(${res.invoiceNumber}${reservation.email ? ' · 고객 메일로도 발송됨' : ' · 메일 없이 링크만'})\n\nDM 에 붙여 넣어 보내 주세요.`
                : `기존 청구서(${res.invoiceNumber})의 결제 링크를 복사했습니다.\nDM 에 붙여 넣어 보내 주세요.`);
        } catch (e: any) {
            alert(`결제 링크를 가져오지 못했습니다: ${e?.message || e}`);
        } finally {
            setPaypalBusy(false);
        }
    };

    const toggleDepositStatus = () => {
        const newStatus: 'paid' | 'unpaid' = editForm.depositStatus === 'paid' ? 'unpaid' : 'paid';
        const past = editForm.history || [];
        // 예약금을 받으면 예약이 확정된다(PayPal 자동 확인과 같은 규칙). 입금 취소는 그 버튼으로 확정된 예약만 다시 「입금 대기」로 되돌린다.
        const paidAt = past.map((e: any) => e.type === 'admin_payment' && e.kind === 'deposit' && e.paid).lastIndexOf(true);
        const confirmedByDeposit = paidAt >= 0 && (past[paidAt] as any).confirms === true && !past.slice(paidAt + 1).some((e: any) => e.type === 'status_change' && e.detail !== 'pending_payment -> confirmed');
        const confirms = newStatus === 'paid' && editForm.status === 'pending_payment';
        const status: Reservation['status'] = confirms ? 'confirmed'
            : newStatus === 'unpaid' && editForm.status === 'confirmed' && confirmedByDeposit ? 'pending_payment' : editForm.status;
        const entry = { ...paymentEntry('deposit', newStatus === 'paid', editForm.deposit), ...(confirms ? { confirms: true } : {}) };
        const updated = { ...editForm, status, depositStatus: newStatus, history: [...past, entry] };
        setEditForm(updated);
        // Check if full payment is complete? Optional feature.
        if (!isEditing) onUpdate(updated);
    };

    const toggleBalanceStatus = () => {
        const newStatus: 'paid' | 'unpaid' = editForm.balanceStatus === 'paid' ? 'unpaid' : 'paid';
        const updated = { ...editForm, balanceStatus: newStatus, history: [...(editForm.history || []), paymentEntry('local', newStatus === 'paid', editForm.totalAmount - editForm.deposit)] };
        setEditForm(updated);
        if (!isEditing) onUpdate(updated);
    };

    const handleSave = async () => {
        if (editForm) {
            const finalData = {
                ...editForm,
                balance: editForm.totalAmount - editForm.deposit
            };
            if (await onUpdate(finalData)) setIsEditing(false);
        }
    };

    const handleCancel = () => {
        setEditForm(reservation);
        setIsEditing(false);
    };

    const handleGuideAssign = (guide: any) => {
        if (!reservation) return;

        const parseArr = (v: any) => {
            if (Array.isArray(v)) return v;
            if (typeof v === 'string') {
                try { const p = JSON.parse(v); return Array.isArray(p) ? p : []; } catch { return []; }
            }
            return [];
        };
        const updated = {
            ...reservation,
            assignedGuide: {
                id: guide.id,
                name: guide.name,
                image: guide.image,
                introduction: guide.introduction || guide.bio || '',
                phone: guide.phone,
                kakaoId: guide.kakaoId,
                languages: parseArr(guide.languages),
                specialties: parseArr(guide.specialties)
            },
            history: [
                ...(reservation.history || []),
                {
                    timestamp: new Date().toISOString(),
                    type: 'modification',
                    description: '担当ガイドが決定しました。',
                    detail: `${guide.name}`
                }
            ]
        };

        onUpdate(updated);
    };

    const handleAccommodationAssign = (accommodation: any) => {
        if (!reservation) return;

        const dailyAccommodations = reservation.dailyAccommodations || [];
        const existingIndex = dailyAccommodations.findIndex(d => d.day === selectedDay);
        const prevEntry: any = existingIndex >= 0 ? dailyAccommodations[existingIndex] : null;
        const prevAcc: any = prevEntry?.accommodation || {};
        // 숙소가 실제로 바뀌면 수배(예약 요청)는 다시 해야 하므로 수배 상태를 초기화한다.
        const hotelChanged = !!prevAcc.name && prevAcc.name !== accommodation.name;

        const newDaily = {
            ...(prevEntry || {}), // day·date 등 메타 유지
            day: selectedDay,
            accommodation: {
                // 숙소 배정 보드(Байр захиалга)가 관리하는 운영 필드(방·인실·수배상태)를 보존 —
                // 통째로 교체하면 상세에서 숙소만 바꿔도 보드의 수배 진행 상황이 사라진다.
                ...prevAcc,
                id: accommodation.id,
                name: accommodation.name,
                type: accommodation.type,
                location: accommodation.location,
                images: accommodation.images,
                description: accommodation.description,
                facilities: accommodation.facilities,
                ...(hotelChanged ? { bookingStatus: 'Илгээгээгүй' } : {}),
            }
        };

        let updatedDailies;
        if (existingIndex >= 0) {
            updatedDailies = [...dailyAccommodations];
            updatedDailies[existingIndex] = newDaily;
        } else {
            updatedDailies = [...dailyAccommodations, newDaily].sort((a, b) => a.day - b.day);
        }

        const updated = {
            ...reservation,
            dailyAccommodations: updatedDailies,
            history: [
                ...(reservation.history || []),
                {
                    timestamp: new Date().toISOString(),
                    type: 'modification',
                    description: `${selectedDay}日目の宿泊先が確定しました。`,
                    detail: hotelChanged
                        ? `${accommodation.name} (숙소 변경 — 수배 상태 초기화)`
                        : `${accommodation.name}`
                }
            ]
        };

        onUpdate(updated);
    };

    // 확정 숙소 배정 해제 — 해당 일차의 dailyAccommodations 항목 제거 (문서 편집기의 "선택 해제")
    const handleAccommodationUnassign = (day: number) => {
        if (!reservation) return;
        const existing = (reservation.dailyAccommodations || []).find(d => d.day === day);
        if (!existing) return;
        const updated = {
            ...reservation,
            dailyAccommodations: (reservation.dailyAccommodations || []).filter(d => d.day !== day),
            history: [
                ...(reservation.history || []),
                {
                    timestamp: new Date().toISOString(),
                    type: 'modification',
                    description: `${day}日目の宿泊先の確定を解除しました。`,
                    detail: `${existing.accommodation?.name || ''}`
                }
            ]
        };
        onUpdate(updated);
    };

    // Derived data
    const memos = (reservation.history || []).filter((h: any) => h.type === 'admin_memo');
    const timelineEvents = (reservation.history || []).filter((h: any) => h.type !== 'admin_memo');
    // 처리 이력 카드용 — 예약 history + 가이드 링크 기록(시간순). 문서 발송 여부 판단은 위 timelineEvents 로만.
    const logEvents = [
        ...timelineEvents,
        ...guideLinkEvents.map((e) => ({ timestamp: e.at, type: 'guide_link', ...guideLinkEventText(e) })),
    ].sort((a: any, b: any) => historyAt(a).localeCompare(historyAt(b)));
    const paidAmount = (editForm.depositStatus === 'paid' ? editForm.deposit : 0) + (editForm.balanceStatus === 'paid' ? (editForm.totalAmount - editForm.deposit) : 0);
    const paidPercent = editForm.totalAmount > 0 ? Math.round((paidAmount / editForm.totalAmount) * 100) : 0;
    const reservationNumber = (reservation as any).reservationNumber || reservation.id;
    // 보안: 고객 문서 링크는 추측 가능한 예약번호(MNxxx)가 아닌 UUID(reservation.id)로 생성
    const itineraryUrl = `${window.location.origin}/documents/itinerary/${reservation.id}`;
    const contractUrl = `${window.location.origin}/documents/contract/${reservation.id}`;
    const selectedTemplate = templatesList.find((t: any) => t.id === editForm.itineraryTemplateId);
    // 일정표 준비됨 = 템플릿 선택 OR 편집기로 직접 작성·저장된 문서 보유
    const itineraryReady = !!editForm.itineraryTemplateId || !!reservation.documentContent;
    const contractTravelers = editForm.contractData?.travelers || [];
    const contractAgreement = editForm.contractData?.agreement;
    // 고객이 계약서에서 직접 제출한 내용(여권·항공편·동의)이 있으면 이 페이지에 바로 요약 표시
    const contractSubmitted = contractFilled(editForm.contractData);
    const fmtFlightLine = (f?: { date?: string; time?: string; flight?: string }) => {
        const parts = [f?.date, f?.time, f?.flight].filter(Boolean);
        return parts.length ? parts.join(' · ') : '미입력';
    };
    // 고객이 계약서에서 직접 여행자 정보를 작성하므로, 이메일만 있으면 발송 가능
    const contractReady = !!reservation.email;
    const itinerarySent = timelineEvents.some((e: any) => e.type === 'email' && (e.detail === itineraryUrl || String(e.description || '').includes('日程')));
    const contractSent = timelineEvents.some((e: any) => e.type === 'email' && (e.detail === contractUrl || String(e.description || '').includes('契約')));
    const guideReady = !!reservation.assignedGuide || !!reservation.areAssignmentsVisibleToUser;

    // ── 문서 편집기(예약/견적 자동 채움) ──
    const isQuoteRes = (reservation as any).type === 'quote';
    const docPeopleCount = reservation.totalPeople || (reservation.headcount ? parseInt(String(reservation.headcount).replace(/[^0-9]/g, '')) : 0) || 0;
    const _sd = (reservation as any).startDate;
    const _ed = (reservation as any).endDate;
    const _nights = (_sd && _ed) ? Math.round((new Date(_ed).getTime() - new Date(_sd).getTime()) / 86400000) : NaN;
    const docTripLength = (!Number.isNaN(_nights) && _nights >= 0) ? `${_nights}泊${_nights + 1}日` : undefined;
    const docCustomer = {
        tripNumber: reservationNumber,
        period: reservation.date || '',
        tripLength: docTripLength,
        headcount: reservation.headcount || (docPeopleCount ? `${docPeopleCount}名` : ''),
        name: reservation.customerName,
        tripType: reservation.productName,
        totalAmount: editForm.totalAmount || undefined,
        deposit: editForm.deposit || undefined,
        localAmount: editForm.totalAmount ? (editForm.totalAmount - (editForm.deposit || 0)) : undefined,
        peopleCount: docPeopleCount || undefined,
    };
    const docInitialContent: ReservationDocContent | null = (() => {
        const dc = reservation.documentContent;
        if (dc && (Array.isArray(dc.days) || dc.documentSettings)) {
            return { name: dc.name || '', description: dc.description || '', days: dc.days || [], documentSettings: mergeDocumentSettings(dc.documentSettings) };
        }
        if (selectedTemplate) {
            const decoded = decodeTemplateDescription(selectedTemplate.description || '');
            let tDays: any[] = [];
            try { tDays = typeof selectedTemplate.days === 'string' ? JSON.parse(selectedTemplate.days || '[]') : (selectedTemplate.days || []); } catch { tDays = []; }
            return { name: selectedTemplate.name || '', description: decoded.description || '', days: tDays, documentSettings: decoded.documentSettings };
        }
        return null;
    })();
    // 일자별 숙소 배정이 비어 있어도 일정표에는 "상품 일정의 기본 숙소"가 적용된다.
    // 그 기본 숙소(문서/템플릿 일자 숙소)를 빈 칸에 회색으로 보여줘 혼동을 없앤다.
    const defaultAccomForDay = (day: number): { name?: string; location?: string; images?: string[] } | null => {
        const days = (docInitialContent?.days as any[] | undefined);
        if (!days || !days.length) return null;
        const d = days.find((x: any) => Number(x?.day) === day) || days[day - 1];
        const acc = d?.accommodation;
        if (!acc) return null;
        if (typeof acc === 'string') return { name: acc };
        return {
            name: acc.name,
            location: acc.location,
            images: Array.isArray(acc.images) ? acc.images : (acc.images ? [acc.images] : []),
        };
    };
    const saveDocContent = async (content: ReservationDocContent, tourDates?: { startDate: string; endDate: string }, pricing?: DocPricing) => {
        const payload = {
            document_content: JSON.stringify(content),
            ...(tourDates ? { start_date: tourDates.startDate || null, end_date: tourDates.endDate || null } : {}),
        };
        if (isQuoteRes) await (api.quotes as any).update(reservation.id, payload);
        else await (api.reservations as any).update(reservation.id, payload);
        onUpdate({
            ...reservation,
            documentContent: content,
            ...(tourDates ? {
                startDate: tourDates.startDate,
                endDate: tourDates.endDate,
                date: tourDates.startDate && tourDates.endDate ? `${tourDates.startDate} ~ ${tourDates.endDate}` : '날짜 미정',
            } : {}),
            // 간단 편집기에서 입력한 인원·금액 — handleUpdateReservation 이 바뀐 값만 저장한다
            ...(pricing ? {
                totalPeople: pricing.people,
                totalAmount: pricing.total,
                deposit: pricing.deposit,
                balance: Math.max(0, pricing.total - pricing.deposit),
            } : {}),
        });
    };

    const addHistory = (entry: { type: string; description: string; detail?: string }) => ({
        ...reservation,
        history: [
            ...(reservation.history || []),
            { timestamp: new Date().toISOString(), ...entry }
        ]
    });

    const copyCustomerMessage = async (kind: 'itinerary' | 'contract' | 'final') => {
        const url = kind === 'contract' ? contractUrl : kind === 'itinerary' ? itineraryUrl
            : [itineraryReady ? `確定日程表\n${itineraryUrl}` : '', `海外旅行契約書${contractSubmitted ? '' : '（ご記入をお願いします）'}\n${contractUrl}`].filter(Boolean).join('\n\n');
        const title = kind === 'contract' ? '海外旅行契約書' : kind === 'itinerary' ? '確定日程表' : 'ご出発前の最終案内';
        const body = `${reservation.customerName || 'お客様'} 様\n\nいつもお世話になっております。Milkyway Japanです。\n${reservation.productName}の${title}をご用意しました。\n下記リンクより内容をご確認ください。\n\n${url}\n\nご不明点や修正希望がございましたら、このままご返信ください。`;
        await navigator.clipboard.writeText(body);
        setCopiedDocId(`${kind}-message`);
        setTimeout(() => setCopiedDocId(null), 1500);
    };

    // ── 숙소 수배 의뢰서 (담당자에게 보낼 여행자·항공편·상품 요약) ──
    const bookingSheet = () => {
        const cd = editForm.contractData || {};
        const nights = tripDays > 1 ? `${tripDays - 1}박 ${tripDays}일` : '';
        const total = editForm.totalAmount || 0;
        const deposit = editForm.deposit || 0;
        const won = (n: number) => `¥${(n || 0).toLocaleString()}`;
        return {
            number: reservationNumber,
            product: reservation.productName || '',
            period: reservation.date || '',
            nights,
            people: `${reservation.totalPeople || contractTravelers.length || ''}名`,
            arrival: fmtFlightLine(cd.arrival),
            departure: fmtFlightLine(cd.departure),
            travelers: contractTravelers,
            total: won(total),
            deposit: won(deposit),
            balance: won(total - deposit),
            memos: memos.map((m: any) => String(m.description || '').trim()).filter(Boolean),
            signed: contractAgreement?.agreed
                ? `${contractAgreement.name || ''}${contractAgreement.agreedAt ? ` (${contractAgreement.agreedAt.split('T')[0]})` : ''}`
                : '미동의',
        };
    };

    const copyBookingText = async () => {
        const d = bookingSheet();
        const lines: string[] = [
            `[숙소 수배 의뢰] ${d.number}`,
            `상품: ${d.product}`,
            `기간: ${d.period}${d.nights ? ` (${d.nights})` : ''}`,
            `인원: ${d.people}`,
            `도착편: ${d.arrival}`,
            `출발편: ${d.departure}`,
            '',
            `투어 비용: ${d.total}  /  예약금: ${d.deposit}  /  잔금: ${d.balance}`,
            '',
            '◆ 여행자 명단 (여권명 / 이름 / 생년월일 / 성별 / 연락처)',
            ...d.travelers.map((t, i) => `${i + 1}. ${(t.passportName || '-').toUpperCase()} / ${t.name || '-'} / ${t.birthdate || '-'} / ${t.gender || '-'} / ${t.phone || '-'}`),
        ];
        if (d.memos.length) {
            lines.push('', '◆ 메모', ...d.memos.map((m) => `- ${m}`));
        }
        await navigator.clipboard.writeText(lines.join('\n'));
        setCopiedDocId('booking');
        setTimeout(() => setCopiedDocId(null), 1500);
    };

    const printBookingSheet = () => {
        const d = bookingSheet();
        const esc = (s: any) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m] as string));
        const cell = (v: any) => esc(v || '-');
        // 수배서 PDF는 현지(몽골) 담당자용 — 라벨은 몽골어. 데이터(이름·날짜·금액 등)는 원본 유지.
        const genderMn = (g: any) => {
            const s = String(g || '').trim();
            if (/女|여성|female|^f$/i.test(s)) return 'Эмэгтэй';
            if (/男|남성|male|^m$/i.test(s)) return 'Эрэгтэй';
            return s || '-';
        };
        const nightsMn = tripDays > 1 ? `${tripDays - 1} шөнө ${tripDays} өдөр` : '';
        const peopleCount = reservation.totalPeople || contractTravelers.length || '';
        const peopleMn = peopleCount ? `${peopleCount} хүн` : '-';
        const signedMn = contractAgreement?.agreed
            ? `${contractAgreement.name || ''}${contractAgreement.agreedAt ? ` (${contractAgreement.agreedAt.split('T')[0]})` : ''}`
            : 'Зөвшөөрөөгүй';
        const travelerRows = d.travelers.map((t, i) => `
            <tr>
                <td class="c">${i + 1}</td>
                <td class="up b">${cell((t.passportName || '').toUpperCase())}</td>
                <td>${cell(t.name)}</td>
                <td class="c">${cell(t.birthdate)}</td>
                <td class="c">${esc(genderMn(t.gender))}</td>
                <td>${cell(t.phone)}</td>
            </tr>`).join('');
        const memoBlock = d.memos.length ? `
            <h2>Тэмдэглэл</h2>
            <ul style="margin:0;padding-left:18px">${d.memos.map((m) => `<li style="margin:4px 0;font-size:12.5px;line-height:1.5;white-space:pre-wrap">${esc(m)}</li>`).join('')}</ul>` : '';
        const html = `<!doctype html><html lang="mn"><head><meta charset="utf-8"><title>Зочид буудлын захиалга ${esc(d.number)}</title>
        <style>
          *{box-sizing:border-box} body{font-family:'Pretendard JP Variable','Pretendard JP','Pretendard','Noto Sans','Arial','Malgun Gothic',sans-serif;color:#212124;margin:0;padding:28px 32px}
          h1{font-size:20px;margin:0 0 4px} .sub{color:#868B94;font-size:12px;margin:0 0 18px}
          .meta{width:100%;border-collapse:collapse;margin-bottom:18px}
          .meta td{border:1px solid #EAEBEE;padding:8px 10px;font-size:13px}
          .meta td.k{background:#ECFDF7;color:#067661;font-weight:700;width:135px;white-space:nowrap}
          h2{font-size:14px;margin:18px 0 8px;color:#212124;border-left:4px solid #36D1A7;padding-left:8px}
          table{width:100%;border-collapse:collapse} th,td{border:1px solid #EAEBEE;padding:7px 9px;font-size:12.5px;text-align:left}
          th{background:#F7F8FA;color:#212124;font-weight:700} td.c{text-align:center} td.b{font-weight:700} td.up{text-transform:uppercase}
          .foot{margin-top:22px;color:#868B94;font-size:11px;border-top:1px solid #EAEBEE;padding-top:10px}
          @media print{body{padding:0} @page{margin:14mm}}
        </style></head><body>
          <h1>Зочид буудлын захиалгын хүсэлт</h1>
          <p class="sub">Milkyway Japan · Захиалгын дугаар: ${esc(d.number)}</p>
          <table class="meta">
            <tr><td class="k">Аяллын нэр</td><td colspan="3">${esc(d.product)}</td></tr>
            <tr><td class="k">Аяллын хугацаа</td><td>${esc(d.period)}${nightsMn ? ` <b>(${esc(nightsMn)})</b>` : ''}</td><td class="k">Хүний тоо</td><td>${esc(peopleMn)}</td></tr>
            <tr><td class="k">Ирэх нислэг</td><td colspan="3">${esc(d.arrival)}</td></tr>
            <tr><td class="k">Буцах нислэг</td><td colspan="3">${esc(d.departure)}</td></tr>
            <tr><td class="k">Аяллын төлбөр</td><td class="b">${esc(d.total)}</td><td class="k">Урьдчилгаа / Үлдэгдэл</td><td>${esc(d.deposit)} / ${esc(d.balance)}</td></tr>
          </table>
          <h2>Аялагчдын жагсаалт</h2>
          <table><thead><tr><th style="width:36px">№</th><th>Паспортын нэр</th><th>Нэр</th><th style="width:120px">Төрсөн огноо</th><th style="width:70px">Хүйс</th><th style="width:150px">Холбоо барих</th></tr></thead>
          <tbody>${travelerRows}</tbody></table>
          ${memoBlock}
          ${contractAgreement?.signature && contractAgreement.signature.startsWith('data:image/png;base64,') ? `<p style="margin:14px 0 0"><img src="${contractAgreement.signature}" alt="" style="height:60px;max-width:260px;object-fit:contain"></p>` : ''}
          <p class="foot">Цахим гарын үсэг: ${esc(signedMn)} · Хэвлэсэн өдрийн байдлаарх мэдээлэл. Хувийн мэдээлэл агуулсан тул анхааралтай хадгална уу.</p>
        </body></html>`;
        const w = window.open('', '_blank', 'width=920,height=1000');
        if (!w) { alert('팝업이 차단되었습니다. 브라우저에서 팝업을 허용한 뒤 다시 시도해 주세요.'); return; }
        w.document.write(html);
        w.document.close();
        w.focus();
        setTimeout(() => { try { w.print(); } catch { /* 사용자가 수동 인쇄 */ } }, 350);
    };

    // ── 가이드용 안내서 PDF ──
    // 확정 일정 데이터는 그대로 사용하되, 가이드 업무에 필요한 항공편·고객·일정만
    // 이미지 없이 압축한 전용 인쇄 레이아웃(DocumentItinerary의 guide 모드)으로 연다.
    // 가이드 전용 정보(항공편·요청메모·담당가이드·차량)는 고객용 API 응답에 없으므로
    // localStorage(같은 origin·일회성)로만 전달한다 — 고객에게는 절대 노출되지 않는다.
    // 가이드에게 보내는 안내문 — 도착편까지 한 번에
    const guideNotice = {
        productName: reservation?.productName, startDate: (reservation as any)?.startDate, endDate: (reservation as any)?.endDate,
        customerName: reservation?.customerName, travelers: reservation?.totalPeople,
        arrival: noticeArrival((editForm as any)?.contractData?.arrival || (reservation as any)?.contractData?.arrival),
    };
    const printGuideSheet = () => {
        const d = bookingSheet();
        const g: any = (reservation.assignedGuide as any) || {};
        const v: any = (editForm.contractData as any)?.vehicle || {};
        const payload = {
            customerName: reservation.customerName || '',
            people: d.people || '',
            arrival: d.arrival || '',
            departure: d.departure || '',
            guideName: g.name || '',
            guidePhone: g.phone || '',
            vehicleType: v.type || v.name || '',
            vehiclePhone: v.phone || '',
            memos: d.memos || [],
        };
        try { localStorage.setItem(`guideDoc:${reservation.id}`, JSON.stringify(payload)); } catch { /* ignore */ }
        // Chromium은 숨은 iframe에서 window.print()를 호출해도 상위 관리자 화면을
        // 인쇄하는 경우가 있다. 전용 창을 동기적으로 열어 가이드 문서만 A4로 인쇄한다.
        const url = `${window.location.origin}/documents/itinerary/${reservation.id}?guide=1&autoprint=1&autoclose=1`;
        const printWindow = window.open(url, '_blank', 'popup=yes,width=920,height=1100');
        if (!printWindow) {
            alert('팝업이 차단되었습니다. 브라우저에서 팝업을 허용한 뒤 다시 눌러 주세요.');
            return;
        }
        try { printWindow.focus(); } catch { /* 새 창에서 자동 인쇄 계속 */ }
    };

    // ── 공항 미팅용 가이드 피켓 ──
    // 고정 디자인 PNG 위에 예약 고객명과 투어 기간만 캔버스로 합성해 즉시 내려받는다.
    const downloadGuidePicket = async () => {
        const customerName = String(reservation.customerName || '').trim().toUpperCase();
        if (!customerName) { alert('고객 이름이 없어 가이드 피켓을 만들 수 없습니다.'); return; }

        const parseDate = (value: any) => {
            const match = String(value || '').match(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
            if (!match) return null;
            return { year: match[1], month: match[2].padStart(2, '0'), day: match[3].padStart(2, '0') };
        };
        const contractData: any = editForm.contractData || {};
        const start = parseDate((reservation as any).startDate || contractData.arrival?.date);
        const end = parseDate((reservation as any).endDate || contractData.departure?.date);
        if (!start || !end) { alert('투어 시작일과 종료일을 먼저 입력해 주세요.'); return; }
        const period = start.year === end.year
            ? `${start.year}.${start.month}.${start.day} - ${end.month}.${end.day}`
            : `${start.year}.${start.month}.${start.day} - ${end.year}.${end.month}.${end.day}`;

        try {
            const template = await new Promise<HTMLImageElement>((resolve, reject) => {
                const image = new Image();
                image.onload = () => resolve(image);
                image.onerror = () => reject(new Error('피켓 디자인을 불러오지 못했습니다.'));
                // 파일명을 버전 고정해 CDN/브라우저가 이전 흰색 템플릿을 재사용하지 않게 한다.
                image.src = '/assets/guide-picket-template-dark-v2.png';
            });
            try { await document.fonts?.ready; } catch { /* 시스템 글꼴로 계속 진행 */ }

            const canvas = document.createElement('canvas');
            canvas.width = template.naturalWidth;
            canvas.height = template.naturalHeight;
            const ctx = canvas.getContext('2d');
            if (!ctx) throw new Error('이미지 생성 기능을 사용할 수 없습니다.');
            ctx.drawImage(template, 0, 0);

            // 고객명: 포스터 중앙을 가득 채운 단색 민트(Seed primary) 타이포.
            // 긴 이름은 한 줄에 들어올 때까지 자동 축소한다.
            const nameMaxWidth = canvas.width * 0.92;
            let nameFontSize = Math.round(canvas.width * 0.17);
            // Seed: 글꼴 하나(Pretendard JP 700), 단색 민트(그라데이션 · 빛 테두리 없음). 캔버스는 쓰는 글자를 미리 불러와야 함.
            const nameFontFamily = '"Pretendard JP Variable", "Pretendard JP", "Pretendard", sans-serif';
            try { await document.fonts?.load(`700 64px ${nameFontFamily}`, `${customerName}${period}`); } catch { /* 시스템 글꼴로 계속 진행 */ }
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.font = `700 ${nameFontSize}px ${nameFontFamily}`;
            while (ctx.measureText(customerName).width > nameMaxWidth && nameFontSize > 62) {
                nameFontSize -= 2;
                ctx.font = `700 ${nameFontSize}px ${nameFontFamily}`;
            }
            const nameY = canvas.height * 0.625;
            ctx.save();
            ctx.fillStyle = '#36D1A7'; // Seed primary(민트 400) — 어두운 포스터 위
            ctx.fillText(customerName, canvas.width / 2, nameY, nameMaxWidth);
            ctx.restore();

            // 날짜: 하단 검정 플라크 정중앙.
            const dateMaxWidth = canvas.width * 0.31;
            let dateFontSize = Math.round(canvas.width * 0.033);
            ctx.font = `700 ${dateFontSize}px ${nameFontFamily}`;
            while (ctx.measureText(period).width > dateMaxWidth && dateFontSize > 26) {
                dateFontSize -= 1;
                ctx.font = `700 ${dateFontSize}px ${nameFontFamily}`;
            }
            ctx.save();
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#70E5C2'; // Seed 민트 300
            ctx.fillText(period, canvas.width / 2, canvas.height * 0.79, dateMaxWidth);
            ctx.restore();

            const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(
                (value) => value ? resolve(value) : reject(new Error('PNG 변환에 실패했습니다.')),
                'image/png',
            ));
            const safeName = customerName.replace(/[\\/:*?"<>|]+/g, '_').replace(/\s+/g, '_').slice(0, 70);
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `가이드_피켓_${safeName}_${start.year}${start.month}${start.day}.png`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch (error: any) {
            alert(error?.message || '가이드 피켓을 만들지 못했습니다.');
        }
    };

    const downloadBookingSheetExcel = () => {
        const d = bookingSheet();
        const startDate = String((reservation as any).startDate || '').slice(0, 10);
        const esc = (s: any) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m] as string));
        const safeFile = (s: string) => s.replace(/[\\/:*?"<>|]+/g, '_').replace(/\s+/g, '_').slice(0, 80);
        const endDate = String((reservation as any).endDate || '').slice(0, 10);
        const arrivalDate = editForm.contractData?.arrival?.date || startDate;
        const departureDate = editForm.contractData?.departure?.date || endDate;
        const days = (docInitialContent?.days as any[] | undefined) || [];
        const dayByNumber = (day: number) => days.find((item: any) => Number(item?.day) === day) || days[day - 1] || {};
        const uniqueText = (items: any[]) => Array.from(new Set(items.map((item) => String(item || '').trim()).filter(Boolean))).join(', ');
        const inferTravelRegion = () => {
            const q = reservation.quoteDetail as any;
            const quoteRegions = [
                ...(Array.isArray(q?.destinations) ? q.destinations : []),
                ...(Array.isArray(q?.themes) ? q.themes : []),
                q?.region,
                q?.category,
                q?.destination,
            ];
            const direct = uniqueText([editForm.contractData?.region, editForm.contractData?.category, ...quoteRegions]);
            if (direct) return direct;
            const fromDays = uniqueText(days.map((day: any) => day?.region));
            if (fromDays) return fromDays;
            const product = `${reservation.productName || ''} ${d.product || ''}`;
            const inferred = [
                /고비|ゴビ|gobi/i.test(product) && '고비사막',
                /승마|乗馬|horse/i.test(product) && '승마',
                /홉스굴|フブスグル|khuvsgul/i.test(product) && '홉스굴',
                /중앙|中央|テレルジ|terelj|쳉헤르|ツェンヘル/i.test(product) && '중앙몽골',
            ].filter(Boolean);
            return uniqueText(inferred);
        };
        const tripRegion = inferTravelRegion();
        const roomCountDefault = reservation.totalPeople ? `${Math.max(1, Math.ceil(reservation.totalPeople / 2))}개` : '';
        // 숙소 수배서는 숙박 박수 기준(마지막 날=출발일 제외). 박수를 넘는 저장 데이터가 있으면 그대로 포함해 유실 방지.
        const rows = Array.from({ length: accomRowCount }, (_, i) => {
            const day = i + 1;
            const dayContent = dayByNumber(day);
            const assigned = reservation.dailyAccommodations?.find((item) => item.day === day);
            const fallback = defaultAccomForDay(day);
            const accommodation = assigned?.accommodation || fallback || {};
            const dayDestination = uniqueText([dayContent.region, dayContent.title]) || `${day}일차`;
            return {
                customerName: reservation.customerName || '',
                arrivalDate,
                departureDate,
                people: d.people,
                scheduleLength: d.nights || docTripLength || '',
                travelRegion: tripRegion,
                travelStartPeriod: startDate && endDate ? `${startDate} ~ ${endDate}` : (startDate || d.period),
                day,
                dayDestination,
                stayDate: addDaysKey(startDate, i),
                hotelGrade: accommodation.type || '',
                roomCount: roomCountDefault,
                hotelName: accommodation.name || '',
                hotelStatus: assigned ? '확정' : '미확정',
            };
        });
        const headers: Array<[keyof typeof rows[number], string]> = [
            ['customerName', '고객명'],
            ['arrivalDate', '도착일'],
            ['departureDate', '출발일'],
            ['people', '인원수'],
            ['scheduleLength', '일정'],
            ['travelRegion', '여행지역'],
            ['travelStartPeriod', '여행시작기간'],
            ['day', '일차'],
            ['dayDestination', '일차별 여행지'],
            ['stayDate', '숙박일'],
            ['hotelGrade', '숙소등급'],
            ['roomCount', '방수'],
            ['hotelName', '호텔/숙소 이름'],
            ['hotelStatus', '숙소 확정 여부'],
        ];
        const tableRows = rows.map((row) => `
            <tr>${headers.map(([key]) => `<td>${esc(row[key])}</td>`).join('')}</tr>
        `).join('');
        const html = `<!doctype html><html><head><meta charset="utf-8">
        <style>
          table{border-collapse:collapse;font-family:Arial,'Malgun Gothic',sans-serif;font-size:11pt}
          th{background:#075E4E;color:#fff;font-weight:700;border:1px solid #074D41;padding:6px 8px;white-space:nowrap}
          td{border:1px solid #D1D3D8;padding:6px 8px;white-space:pre-wrap;vertical-align:top}
          .meta td{background:#F7F8FA;font-weight:700}
        </style></head><body>
          <table class="meta">
            <tr><td>숙소 수배 시트</td><td>${esc(d.number)}</td><td>${esc(d.product)}</td><td>${esc(d.period)}</td></tr>
          </table>
          <br>
          <table>
            <thead><tr>${headers.map(([, label]) => `<th>${esc(label)}</th>`).join('')}</tr></thead>
            <tbody>${tableRows}</tbody>
          </table>
        </body></html>`;
        const blob = new Blob(['\ufeff', html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${safeFile(`수배서_${d.number}_${reservation.customerName || ''}`)}.xls`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    };

    const sendItineraryToCustomer = async () => {
        if (!itineraryReady || !reservation.email) {
            alert(!reservation.email ? '고객 이메일이 없습니다.' : '일정표 템플릿을 먼저 선택해 주세요.');
            return;
        }
        setSendingItinerary(true);
        try {
            await sendNotificationEmailOrThrow(reservation.email, 'ITINERARY_READY', {
                customerName: reservation.customerName,
                productName: reservation.productName,
                reservationId: reservationNumber,
                reservationDbId: reservation.id,
                reservationNumber,
                userId: reservation.userId,
                travelDates: reservation.date,
                itineraryUrl,
            });
            // 발송됨 플래그 저장 → 고객 마이페이지에서 確定日程表가 "발송됨"으로 표시됨(itineraryUrl을 플래그로 사용)
            onUpdate({ ...addHistory({ type: 'email', description: '確定日程表をお客様へ送信しました。', detail: itineraryUrl }), itineraryUrl });
            alert('일정표 안내를 고객에게 발송했습니다.');
        } catch (e: any) {
            if (e?.history) onHistory(reservation.id, e.history);
            alert(`발송 실패: ${e.message || e}`);
        } finally {
            setSendingItinerary(false);
        }
    };

    const sendContractToCustomer = async () => {
        if (!reservation.email) {
            alert('고객 이메일이 없습니다.');
            return;
        }
        setSendingContract(true);
        try {
            await sendNotificationEmailOrThrow(reservation.email, 'CONTRACT_READY', {
                customerName: reservation.customerName,
                productName: reservation.productName,
                reservationId: reservationNumber,
                reservationDbId: reservation.id,
                reservationNumber,
                userId: reservation.userId,
                travelDates: reservation.date,
                contractUrl,
            });
            // 발송됨 플래그 저장 → 고객 마이페이지에서 海外旅行契約書가 "발송됨"으로 표시됨(contractUrl을 플래그로 사용)
            onUpdate({ ...addHistory({ type: 'email', description: '海外旅行契約書をお客様へ送信しました。', detail: contractUrl }), contractUrl });
            alert('계약서 안내를 고객에게 발송했습니다.');
        } catch (e: any) {
            if (e?.history) onHistory(reservation.id, e.history);
            alert(`발송 실패: ${e.message || e}`);
        } finally {
            setSendingContract(false);
        }
    };

    const sendReadyDocumentsToCustomer = async () => {
        if (!reservation.email) {
            alert('고객 이메일이 없습니다.');
            return;
        }

        const jobs: Array<{
            key: 'itinerary' | 'contract';
            title: string;
            ready: boolean;
            sent: boolean;
            send: () => Promise<void>;
            history: { type: string; description: string; detail: string };
        }> = [
            {
                key: 'itinerary',
                title: '일정표',
                ready: itineraryReady,
                sent: itinerarySent,
                send: () => sendNotificationEmailOrThrow(reservation.email!, 'ITINERARY_READY', {
                    customerName: reservation.customerName,
                    productName: reservation.productName,
                    reservationId: reservationNumber,
                    reservationDbId: reservation.id,
                    reservationNumber,
                    userId: reservation.userId,
                    travelDates: reservation.date,
                    itineraryUrl,
                }),
                history: { type: 'email', description: '確定日程表をお客様へ送信しました。', detail: itineraryUrl },
            },
            {
                key: 'contract',
                title: '계약서',
                ready: contractReady,
                sent: contractSent,
                send: () => sendNotificationEmailOrThrow(reservation.email!, 'CONTRACT_READY', {
                    customerName: reservation.customerName,
                    productName: reservation.productName,
                    reservationId: reservationNumber,
                    reservationDbId: reservation.id,
                    reservationNumber,
                    userId: reservation.userId,
                    travelDates: reservation.date,
                    contractUrl,
                }),
                history: { type: 'email', description: '海外旅行契約書をお客様へ送信しました。', detail: contractUrl },
            },
        ];

        const readyJobs = jobs.filter((job) => job.ready && !job.sent);
        if (readyJobs.length === 0) {
            alert('새로 발송할 준비된 문서가 없습니다. 이미 발송했거나 필수 정보가 부족합니다.');
            return;
        }

        setSendingAllDocs(true);
        setSendingItinerary(readyJobs.some((job) => job.key === 'itinerary'));
        setSendingContract(readyJobs.some((job) => job.key === 'contract'));

        const sentHistories: Array<{ timestamp: string; type: string; description: string; detail: string }> = [];
        try {
            for (const job of readyJobs) {
                await job.send();
                sentHistories.push({ timestamp: new Date().toISOString(), ...job.history });
            }

            // 발송한 문서만 "발송됨" 플래그 저장 → 고객 마이페이지에 발송됨으로 표시
            const sentKeys = readyJobs.map((job) => job.key);
            onUpdate({
                ...reservation,
                ...(sentKeys.includes('itinerary') ? { itineraryUrl } : {}),
                ...(sentKeys.includes('contract') ? { contractUrl } : {}),
                history: [
                    ...(reservation.history || []),
                    ...sentHistories,
                ],
            });
            alert(`${readyJobs.map((job) => job.title).join(', ')} 안내를 고객에게 발송했습니다.`);
        } catch (e: any) {
            if (e?.history) onHistory(reservation.id, e.history);
            alert(`통합 발송 실패: ${e.message || e}`);
        } finally {
            setSendingAllDocs(false);
            setSendingItinerary(false);
            setSendingContract(false);
        }
    };

    // 처리 이력의 「다시 보내기」 — 실패한 그 메일만, 눌렀을 때만
    const resendMail = async (entry: HistoryEntry) => {
        const kind = failedMailKind(entry);
        if (!kind || resendingMail) return;
        if (!window.confirm(`${reservation.customerName} 님(${reservation.email || '메일 없음'})에게 ${MAIL_LABEL_KO[kind]}을 다시 보낼까요?`)) return;
        if (kind === 'itinerary') return sendItineraryToCustomer();
        if (kind === 'contract') return sendContractToCustomer();
        if (kind === 'guide') { setTab('assign'); alert('「고객에게 알림 발송」을 눌러 다시 보내 주세요.'); return; }
        setResendingMail(true);
        const res = await requestCustomerMail(reservation.id, kind);
        if (res.history) onHistory(reservation.id, res.history);
        setResendingMail(false);
        alert(res.message);
    };
    /** 접수 메일은 아직 입금 대기일 때만 다시 보낼 뜻이 있다 */
    const canResend = (e: HistoryEntry) => needsResend(reservation.history, e)
        && !(failedMailKind(e) === 'request' && reservation.status !== 'pending_payment');

    // 계약서 작성 요청 메일 — 발송했는데 고객이 아직 작성하지 않았을 때
    const lastReminder = [...timelineEvents].reverse().find((e: any) => e.type === 'contract_reminder');
    const remindContract = async () => {
        if (sendingContract) return;
        if (!window.confirm(`${reservation.customerName} 님(${reservation.email || '메일 없음'})에게 계약서 작성을 부탁하는 메일을 보낼까요?`)) return;
        setSendingContract(true);
        const res = await requestCustomerMail(reservation.id, 'contract_reminder');
        if (res.history) onHistory(reservation.id, res.history);
        setSendingContract(false);
        alert(res.message);
    };

    const operationSteps: { title: string; description: string; done: boolean; actionLabel: string; onAction?: () => void }[] = [
        { title: '예약 접수', description: '주문을 받았어요', done: true, actionLabel: '보기', onAction: () => setTab('order') },
        {
            title: '예약금', description: editForm.depositStatus === 'paid' ? '예약금을 받았어요' : '예약금 입금을 확인해주세요',
            done: editForm.depositStatus === 'paid', actionLabel: '입금 확인하기', onAction: () => setTab('pay'),
        },
        {
            title: '일정표', description: itinerarySent ? '일정표를 보냈어요' : itineraryReady ? '작성된 문서를 보낼 수 있어요' : '일정표를 먼저 작성해주세요',
            done: itinerarySent, actionLabel: itineraryReady ? '문서 확인하기' : '일정표 작성하기',
            onAction: () => { setActiveDocument('itinerary'); setDocEditorOpen(true); },
        },
        {
            title: '계약서', description: contractSubmitted ? '고객이 계약서를 작성했어요' : contractSent ? '고객이 계약서를 아직 작성하지 않았어요' : contractReady ? '계약서를 보내면 고객이 직접 작성해요' : '계약서를 보내려면 고객 이메일이 필요해요',
            done: contractSubmitted, actionLabel: contractSent ? '작성 요청하기' : '문서 확인하기',
            onAction: contractSent ? () => { void remindContract(); } : () => { setActiveDocument('contract'); setDocEditorOpen(true); },
        },
        {
            title: '현지 안내', description: reservation.areAssignmentsVisibleToUser ? '가이드와 숙소를 안내했어요' : guideReady ? '가이드와 숙소를 고객에게 알려주세요' : '가이드와 숙소를 정해주세요',
            done: !!reservation.areAssignmentsVisibleToUser, actionLabel: guideReady ? '알림 보내러 가기' : '가이드 배정하기',
            onAction: guideReady ? () => setTab('assign') : () => { setTab('assign'); setShowGuideModal(true); },
        },
    ];

    const addMemo = () => {
        const text = memoDraft.trim();
        if (!text) return;
        const updated = {
            ...reservation,
            history: [
                ...(reservation.history || []),
                { timestamp: new Date().toISOString(), type: 'admin_memo', description: text }
            ]
        };
        onUpdate(updated);
        setMemoDraft('');
    };

    const deleteMemo = (ts: string) => {
        const updated = {
            ...reservation,
            history: (reservation.history || []).filter((h: any) => h.timestamp !== ts)
        };
        onUpdate(updated);
    };

    // 여행 완료 — 귀국 다음 날부터 버튼이 「다음 할 일」 맨 앞에 (취소된 예약 · 견적은 없음)
    if (reservation.type !== 'quote' && editForm.status !== 'cancelled') {
        const ended = tripEndedOf(reservation);
        const done = editForm.status === 'completed';
        const complete = () => { const next = { ...editForm, status: 'completed' as Reservation['status'] }; setEditForm(next); if (!isEditing) onUpdate(next); };
        operationSteps.push({
            title: '여행 완료',
            description: done ? '여행이 끝났어요' : ended ? '귀국했어요. 여행 완료로 바꿔주세요' : '귀국 다음 날부터 완료로 바꿀 수 있어요',
            done,
            actionLabel: ended ? '완료로 바꾸기' : '귀국 후에',
            onAction: ended && !done ? complete : undefined,
        });
    }
    const doneCount = operationSteps.filter((step) => step.done).length;
    const completeStep = operationSteps.find((step) => step.title === '여행 완료');
    const nextStep = completeStep && !completeStep.done && completeStep.onAction ? completeStep : operationSteps.find((step) => !step.done);
    // 여행 일수 — 시작/종료일 차이를 1순위로(가장 정확), 없으면 "n박/n泊" 문자열, 그래도 없으면 일정 일수/배정 수
    const tripDays = (() => {
        if (!Number.isNaN(_nights) && _nights >= 1) return _nights + 1;
        const m = String(reservation.date || '').match(/(\d+)\s*[박泊]/);
        if (m) return parseInt(m[1]) + 1;
        const docDays = (docInitialContent?.days as any[] | undefined)?.length || 0;
        if (docDays > 0) return docDays;
        return Math.max((reservation.dailyAccommodations || []).length, 1);
    })();
    // 숙박 박수 — 4泊5日이면 숙소는 4박(1~4일차 밤). 마지막 날(출발일)에는 숙소 슬롯이 없어야
    // 숙소 배정 보드(Байр захиалга, 박수 기준)와 일차가 일치한다.
    const stayNights = (() => {
        if (!Number.isNaN(_nights) && _nights >= 1) return _nights;
        const m = String(reservation.date || '').match(/(\d+)\s*[박泊]/);
        if (m) return parseInt(m[1]);
        const docDays = (docInitialContent?.days as any[] | undefined)?.length || 0;
        if (docDays > 1) return docDays - 1;
        return Math.max((reservation.dailyAccommodations || []).length, 1);
    })();
    // 이미 박수를 넘는 일차(예: 5일차)에 저장된 배정이 있으면 숨기지 않고 경고와 함께 보여준다.
    const storedAccomMaxDay = Math.max(0, ...(reservation.dailyAccommodations || []).map(d => Number(d.day) || 0));
    const accomRowCount = Math.max(stayNights, storedAccomMaxDay);
    // 일차별 숙박 날짜 (n일차 밤 = 시작일 + n-1)
    const stayDateLabel = (day: number): string => {
        const sd = String((reservation as any).startDate || '').slice(0, 10);
        if (!sd) return '';
        const dt = new Date(`${sd}T00:00:00`);
        if (Number.isNaN(dt.getTime())) return '';
        dt.setDate(dt.getDate() + day - 1);
        const wd = ['일', '월', '화', '수', '목', '금', '토'][dt.getDay()];
        return `${dt.getMonth() + 1}/${dt.getDate()}(${wd})`;
    };

    // 숙소 선택 모달 후보 = 숙소 관리(accommodations) + 호텔 마스터(hotels) + 이 상품 일정에 들어있는 숙소.
    // 이미지가 출처마다 JSON 문자열/배열로 달라 _thumb로 안전하게 통일.
    const firstAccImage = (a: any): string | undefined => {
        if (a?.thumbnail) return a.thumbnail;
        let imgs = a?.images;
        if (typeof imgs === 'string') { try { imgs = JSON.parse(imgs || '[]'); } catch { imgs = []; } }
        return Array.isArray(imgs) ? imgs.find((x: any) => typeof x === 'string' && x) : undefined;
    };
    const pickerAccommodations = (() => {
        const out: any[] = (accommodationList || []).map((a: any) => ({ ...a, _thumb: firstAccImage(a) }));
        const seen = new Set(out.map((a: any) => String(a.name || '').trim()).filter(Boolean));
        // 호텔 마스터(hotels 테이블) — 상품관리 일정탭의 「호텔 마스터 선택」과 동일한 출처
        for (const h of (hotelList || [])) {
            const name = String(h.name_kr || h.name_local || '').trim();
            if (!name || seen.has(name)) continue;
            seen.add(name);
            const images = Array.isArray(h.images) ? h.images : [];
            out.push({
                id: h.id,
                name,
                type: h.star_rating ? `${h.star_rating}성급` : (h.city || h.region || ''),
                location: h.address || [h.city, h.region].filter(Boolean).join(', '),
                images,
                description: h.description || '',
                facilities: Array.isArray(h.amenities) ? h.amenities : [],
                _thumb: firstAccImage({ images }),
                _fromHotelMaster: true,
            });
        }
        // 이 상품 일정에 들어있는 숙소(마스터에 없을 수도)
        const days = (docInitialContent?.days as any[] | undefined) || [];
        for (const d of days) {
            const acc = d?.accommodation;
            if (!acc || typeof acc === 'string') continue;
            const name = String(acc.name || '').trim();
            if (!name || seen.has(name)) continue;
            seen.add(name);
            const images = Array.isArray(acc.images) ? acc.images : (acc.images ? [acc.images] : []);
            out.push({
                id: acc.id || `itinerary-${name}`,
                name,
                type: acc.type,
                location: acc.location,
                images,
                description: acc.description,
                facilities: acc.facilities,
                _thumb: firstAccImage({ images }),
                _fromItinerary: true,
            });
        }
        return out;
    })();

    // 문서별 마지막 발송 일시 (history의 email 이벤트에서)
    const lastEmailAt = (url: string, keyword: string) => {
        const ev = [...timelineEvents].reverse().find((e: any) => e.type === 'email' && (e.detail === url || String(e.description || '').includes(keyword)));
        return ev?.timestamp ? fmtAdminShortDateTime(ev.timestamp, '') : '';
    };
    const itinerarySentAt = lastEmailAt(itineraryUrl, '日程');
    const contractSentAt = lastEmailAt(contractUrl, '契約');

    const crumbNo = reservationNoOf(reservation);
    const failedMails = logEvents.filter((e) => canResend(e as HistoryEntry)).length;
    const assignedNights = (reservation.dailyAccommodations || []).filter((d) => d.accommodation?.name).length;
    const balanceDue = (editForm.totalAmount || 0) - (editForm.deposit || 0);
    const romajiName = contractTravelers.map((t) => t.passportName).find(Boolean) || String(reservation.notes || '').match(/ローマ字氏名:\s*(.+)/)?.[1]?.trim() || '';
    /** 고객이 예약할 때 남긴 말 — 영문 이름 줄은 위 표에 따로 보이므로 뺀다 */
    const requestText = String(reservation.notes || '').split('\n').filter((l) => !/^ローマ字氏名:/.test(l.trim())).join('\n').replace(/^ご要望:\s*/, '').trim();
    const lastMemo = memos[memos.length - 1] as { description?: string; timestamp?: string } | undefined;
    const tripText = tripDays > 1 ? `${tripDays - 1}박 ${tripDays}일` : '당일';
    const startKey = toTourDateKey(reservation.startDate || '');
    const daysLeft = startKey ? Math.round((Date.parse(`${startKey}T00:00:00Z`) - Date.parse(`${localTodayKey()}T00:00:00Z`)) / 86400000) : null;
    const dText = daysLeft === null ? '' : daysLeft > 0 ? `D-${daysLeft}` : daysLeft === 0 ? '오늘 출발' : tripEndedOf(reservation) ? '여행 끝남' : '여행 중';
    const shortDay = (key: string) => { const m = key.match(/(\d{4})-(\d{2})-(\d{2})/); if (!m) return ''; const d = new Date(+m[1], +m[2] - 1, +m[3]); return `${d.getMonth() + 1}/${d.getDate()} (${'일월화수목금토'[d.getDay()]})`; };
    const periodText = startKey ? [shortDay(startKey), shortDay(toTourDateKey(reservation.endDate || ''))].filter(Boolean).join(' – ') : '날짜 미정';
    const peopleText = editForm.totalPeople ? `${editForm.totalPeople}명` : peopleKo(reservation.headcount) || '미정';
    const flash = (id: string) => { setCopiedDocId(id); window.setTimeout(() => setCopiedDocId(null), 1800); };
    const copyLink = (url: string, id: string) => { void navigator.clipboard.writeText(url).then(() => flash(id), () => window.prompt('주소를 복사해 주세요', url)); };
    const openEditor = (doc: 'itinerary' | 'contract') => { setActiveDocument(doc); setDocEditorOpen(true); };
    const openStayPicker = (day: number) => { setSelectedDay(day); setStaySearch(''); setStayRegion('전체'); setShowAccommodationModal(true); };
    const notifyAssignments = async () => {
        if (!reservation.assignedGuide && (!reservation.dailyAccommodations || reservation.dailyAccommodations.length === 0)) {
            alert('배정된 가이드나 숙소가 없습니다.');
            return;
        }
        // 메일이 실제로 나간 뒤에만 「보냄」으로 기록한다. 메일 주소가 없으면 마이페이지에만 공개.
        if (reservation.email) {
            try {
                await sendNotificationEmailOrThrow(reservation.email, 'GUIDE_ASSIGNED', {
                    customerName: reservation.customerName,
                    productName: reservation.productName,
                    guideName: reservation.assignedGuide?.name,
                    guidePhone: reservation.assignedGuide?.phone,
                    userId: reservation.userId,
                    reservationId: reservationNumber,
                    reservationDbId: reservation.id,
                });
            } catch (e: any) {
                if (e?.history) onHistory(reservation.id, e.history);
                alert(`발송 실패: ${e?.message || e}`);
                return;
            }
        }
        onUpdate({
            ...reservation,
            areAssignmentsVisibleToUser: true,
            history: [
                ...(reservation.history || []),
                {
                    timestamp: new Date().toISOString(), type: 'modification',
                    description: reservation.email ? '担当ガイド・宿泊先のご案内を送信しました。' : '担当ガイド・宿泊先のご案内を公開しました。',
                }
            ]
        });
    };

    /** 입금 기록 — PayPal 자동 확인, 관리자가 누른 기록, 가이드가 받은 기록 순으로 찾는다 */
    const paymentRecord = (kind: 'deposit' | 'local'): { at: string; by: string } => {
        const manual = [...(reservation.history || [])].reverse().find((e: any) => e.type === 'admin_payment' && e.kind === kind) as any;
        if (manual?.paid) return { at: fmtAdminDateTime(manual.timestamp), by: manual.by || '관리자' };
        if (kind === 'deposit') {
            const auto = (reservation.history || []).find((e) => e.type === 'payment_confirmed');
            if (auto) return { at: fmtAdminDateTime(historyAt(auto as HistoryEntry)), by: 'PayPal 자동 확인' };
        }
        if (kind === 'local' && opsRow?.balanceAt) return { at: fmtAdminDate(opsRow.balanceAt), by: [opsRow.balanceBy, opsRow.balanceRole === 'guide' ? '가이드' : ''].filter(Boolean).join(' · ') || '현지' };
        return { at: '기록 없음', by: '기록 없음' };
    };
    const fact = (label: string, value: React.ReactNode) => (
        <div style={s('flex:1 1 130px;min-width:0')}>
            <div style={s('font-size:13px;line-height:150%;color:(gray-700)')}>{label}</div>
            <div style={s('font-size:14px;line-height:150%')}>{value}</div>
        </div>
    );
    const depositRec = editForm.depositStatus === 'paid' ? paymentRecord('deposit') : null;
    const balanceRec = editForm.balanceStatus === 'paid' ? paymentRecord('local') : null;
    const thumb = (src: string | undefined, faded = false) => (src
        ? <img src={src} alt="" loading="lazy" style={{ ...s('flex:none;width:48px;height:48px;object-fit:cover;border-radius:12px'), opacity: faded ? 0.85 : 1 }} />
        : <span className="sdx-ico gray" style={{ width: 48, height: 48 }}><SdIcon name="bed" size={22} /></span>);

    const shownGuides = guideList.filter((g: any) => passesJlpt(guideProfileOf(g), guideJlpt) && passesRole(guideProfileOf(g), guideRole));
    const languagesOf = (guide: any): string => {
        let list = guide.languages;
        if (typeof list === 'string') { try { list = JSON.parse(list); } catch { list = []; } }
        return Array.isArray(list) ? list.join(' · ') : '';
    };

    const stayKey = staySearch.trim().toLowerCase();
    const stayFound = pickerAccommodations.filter((a: any) => !stayKey || [a.name, a.location, a.type].some((v) => String(v || '').toLowerCase().includes(stayKey)));
    const stayRegions = [...new Set(stayFound.map((a: any) => stayRegionOf(a)))].sort((a, b) => stayOrder(a) - stayOrder(b) || a.localeCompare(b, 'ko'));
    const currentRegion = stayRegions.includes(stayRegion) ? stayRegion : '전체';
    const assignedOn = (day: number) => reservation.dailyAccommodations?.find((d) => d.day === day);

    const railDoc = (doc: 'itinerary' | 'contract') => {
        const isPlan = doc === 'itinerary';
        const name = isPlan ? '확정 일정표' : '여행 계약서';
        const url = isPlan ? itineraryUrl : contractUrl;
        const ready = isPlan ? itineraryReady : contractReady;
        const sent = isPlan ? itinerarySent : contractSent || contractSubmitted;
        const sending = isPlan ? sendingItinerary : sendingContract;
        const note = isPlan
            ? itinerarySent ? `보냈어요${itinerarySentAt ? ` · ${itinerarySentAt}` : ''}` : itineraryReady ? '작성했어요 · 발송 대기' : '템플릿을 고르거나 직접 작성해주세요'
            : contractSubmitted ? `여행자 ${contractTravelers.length}명 작성 완료`
                : contractSent ? `고객이 아직 작성하지 않았어요${lastReminder ? ` · 요청 ${fmtAdminShortDateTime(historyAt(lastReminder), '')}` : contractSentAt ? ` · 발송 ${contractSentAt}` : ''}`
                    : contractReady ? '작성하고 보낼 수 있어요' : '고객 이메일이 필요해요';
        return (
            <div className="sdx-soft">
                <div style={s('display:flex;align-items:center;gap:12px')}>
                    <span className="sdx-ico"><SdIcon name={isPlan ? 'map' : 'contract'} size={20} /></span>
                    <div style={s('flex:1;min-width:0')}>
                        <div style={s('font-size:15px;font-weight:bold;line-height:135%')}>{name}</div>
                        <div style={s('font-size:13px;line-height:150%;color:(gray-700)')}>{note}</div>
                    </div>
                    {(isPlan ? itinerarySent : contractSubmitted) && <span style={s('color:(carrot-700)')}><SdIcon name="check" size={20} /></span>}
                </div>
                {isPlan && !itinerarySent && (
                    <SelectBox
                        aria-label="일정표 템플릿" value={editForm.itineraryTemplateId || ''}
                        onValue={(v) => {
                            const newId = v || undefined;
                            setEditForm(prev => prev ? { ...prev, itineraryTemplateId: newId } : prev);
                            onUpdate({ ...reservation, itineraryTemplateId: newId } as Reservation);
                        }}
                    >
                        <option value="">일정표 템플릿 선택</option>
                        {templatesList.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </SelectBox>
                )}
                <div style={s('display:flex;align-items:center;gap:6px')}>
                    <div style={s('flex:1;min-width:0')}>
                        <BoxButton variant={sent ? 'tertiary' : 'secondary'} className={sent ? 'on-soft' : ''} full disabled={!ready || sending} onClick={isPlan ? sendItineraryToCustomer : sendContractToCustomer}>
                            {sending ? '보내는 중…' : sent ? '다시 보내기' : '고객에게 보내기'}
                        </BoxButton>
                    </div>
                    <IconButton icon="edit" label={`${name} 편집`} onClick={() => openEditor(doc)} />
                    <IconButton icon="eye" label={`${name} 미리보기`} disabled={isPlan && !itineraryReady} onClick={() => window.open(url, '_blank')} />
                    <IconButton icon="link" label={`${name} 링크 복사`} disabled={isPlan && !itineraryReady} onClick={() => copyLink(url, 'link')} />
                </div>
                {!isPlan && contractSent && !contractSubmitted && (
                    <BoxButton variant="secondary" full disabled={sendingContract} onClick={remindContract} title="계약서를 아직 작성하지 않은 고객에게 작성을 부탁하는 메일을 보내요">계약서 작성 요청하기</BoxButton>
                )}
            </div>
        );
    };

    const TABS: { id: DetailTab; icon: SdIconName; label: string; value: React.ReactNode; note: string; size: number }[] = [
        { id: 'order', icon: 'person', label: '주문 정보', value: peopleText, note: tripText, size: 24 },
        { id: 'pay', icon: 'i-wallet', label: '결제', value: `${paidPercent}%`, note: paidPercent >= 100 ? '완납' : editForm.depositStatus === 'paid' ? `잔금 ${yenText(balanceDue)}` : `예약금 ${yenText(editForm.deposit)} 미납`, size: 24 },
        { id: 'assign', icon: 'bed', label: '가이드·숙소', value: reservation.assignedGuide?.name || '미배정', note: assignedNights > 0 ? `숙소 ${Math.min(assignedNights, stayNights)} / ${stayNights}박 지정` : '숙소는 상품 기본', size: 20 },
        { id: 'memo', icon: 'doc', label: '메모·이력', value: memos.length, note: failedMails > 0 ? `메일 미발송 ${failedMails}건` : `이력 ${logEvents.length}건`, size: 24 },
    ];

    return (
        <AdminLayout seed activePage="reservations" title="통합 예약 관리" crumb={crumbNo} onCrumbBack={onClose}>
            <div style={s('display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px')}>
                {isEditing ? <b style={{ fontSize: 14 }}>주문 정보를 수정하고 있어요</b> : (
                    <button type="button" className="sdx-back" onClick={onClose}><SdIcon name="left" />목록으로</button>
                )}
                <div style={s('display:flex;gap:8px')}>
                    {isEditing ? <>
                        <BoxButton onClick={handleCancel}>취소</BoxButton>
                        <BoxButton variant="primary" onClick={handleSave}>저장하기</BoxButton>
                    </> : <>
                        <StatusDropdown
                            status={editForm.status}
                            onChange={(next) => { setEditForm({ ...editForm, status: next }); onUpdate({ ...editForm, status: next }); }}
                        />
                        <BoxButton onClick={() => setIsEditing(true)}>수정하기</BoxButton>
                    </>}
                </div>
            </div>

            <section className="sdx-hero with-art">
                <div className="sdx-hero-art" style={s('flex:0 1 220px;min-width:170px;margin-bottom:-24px')}><GerArt /></div>
                <div style={s('flex:1 1 560px;min-width:0;display:flex;flex-direction:column;gap:22px')}>
                    <div style={s('display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px')}>
                        <div style={{ minWidth: 0 }}>
                            <p style={s('font-size:14px;line-height:150%;color:(gray-700)')}>{typeLabelOf(reservation)} · <span className="num">{crumbNo}</span></p>
                            <h1 lang="ja" style={s('margin-top:2px;font-size:28px;font-weight:bold;line-height:135%')}>{productTextOf(reservation)}</h1>
                            <p style={s('margin-top:4px;font-size:14px;line-height:150%')}><b>{reservation.customerName}</b> · {[rangeOf(reservation), dText].filter(Boolean).join(' · ')}</p>
                        </div>
                        <div className="sdx-next">
                            <div style={s('flex:1;min-width:0;display:flex;flex-direction:column;gap:7px')}>
                                <div style={s('display:flex;justify-content:space-between;font-size:13px')}><b>{nextStep ? '다음 할 일' : '모두 끝났어요'}</b><span className="num">{doneCount} / {operationSteps.length}</span></div>
                                <Progress percent={(doneCount / operationSteps.length) * 100} />
                                <span style={s('font-size:12px;line-height:135%;color:(gray-700)')}>{nextStep ? nextStep.description : '남은 단계가 없어요'}</span>
                            </div>
                            {nextStep && <BoxButton variant={isEditing ? 'tertiary' : 'primary'} disabled={!nextStep.onAction} onClick={nextStep.onAction}>{nextStep.actionLabel}</BoxButton>}
                        </div>
                    </div>
                    <div className="sdx-tiles" aria-label="예약 상세 묶음">
                        {TABS.map((t) => <Tile key={t.id} icon={t.icon} label={t.label} value={t.value} note={t.note} valueSize={t.size} current={tab === t.id} onClick={() => setTab(t.id)} />)}
                    </div>
                </div>
            </section>

            <div className="sdx-row" style={{ alignItems: 'flex-start' }}>
                <div className="sdx-col-main">
                    {tab === 'order' && <>
                        <div className="sdx-row">
                            <Panel title="여행 정보" style={{ flex: '1 1 300px' }}>
                                <InfoList rows={[
                                    ['여행 기간', <span key="d" className="num">{rangeOf(reservation)}</span>],
                                    ['인원', isEditing ? (
                                        <span key="p" style={s('display:inline-flex;align-items:center;gap:8px')}>
                                            <IconButton icon="minus" label="인원 줄이기" disabled={(editForm.totalPeople || 0) <= 1} onClick={() => setPeople((editForm.totalPeople || 0) - 1)} />
                                            <input aria-label="인원" inputMode="numeric" className="num sdx-people" value={editForm.totalPeople || ''} onChange={(e) => setPeople(parseInt(e.target.value.replace(/\D/g, ''), 10) || 0)} />
                                            <IconButton icon="plus" label="인원 늘리기" onClick={() => setPeople((editForm.totalPeople || 0) + 1)} />명
                                        </span>
                                    ) : peopleText],
                                    ['접수일', <span key="b" className="num">{reservation.bookedAt || '–'}</span>],
                                    ['상품', <span key="n" lang="ja">{productTextOf(reservation)}</span>],
                                    ['주문 경로', sourceLabel(reservation.source) || '–'],
                                ]} />
                            </Panel>
                            <Panel title="예약자 정보" style={{ flex: '1 1 300px' }}>
                                <InfoList rows={[
                                    ['이름', reservation.customerName],
                                    ['영문 이름', romajiName ? romajiName.toUpperCase() : '–'],
                                    ['연락처', <span key="t" className="num">{reservation.phone || '–'}</span>],
                                    ['이메일', reservation.email || '–'],
                                ]} />
                            </Panel>
                        </div>
                        {isEditing && (
                            <Panel title="금액" sub="잔금은 총금액에서 예약금을 뺀 값으로 맞춰져요">
                                <div className="sdx-fields">
                                    <NumberField label="총금액" suffix="엔" value={editForm.totalAmount} onValue={(v) => setEditForm({ ...editForm, totalAmount: Number(v) || 0, balance: (Number(v) || 0) - editForm.deposit })} />
                                    <NumberField label="예약금" suffix="엔" value={editForm.deposit} onValue={(v) => setEditForm({ ...editForm, deposit: Number(v) || 0, balance: editForm.totalAmount - (Number(v) || 0) })} />
                                    <TextField label="잔금" suffix="엔" readOnly value={balanceDue.toLocaleString('ja-JP')} />
                                </div>
                            </Panel>
                        )}
                        <Panel title="고객 요청">
                            {requestText
                                ? <p lang="ja" style={s('padding:16px;border-radius:16px;background:(gray-50);font-size:15px;line-height:162%;white-space:pre-wrap')}>{requestText}</p>
                                : <p style={s('font-size:14px;line-height:150%;color:(gray-700)')}>고객이 남긴 요청이 없어요</p>}
                            {lastMemo && (
                                <button type="button" onClick={() => setTab('memo')} style={s('padding:0;display:flex;gap:12px;border:0;background:none;color:inherit;text-align:left;cursor:pointer')}>
                                    <span style={s('flex:none;color:(carrot-700)')}><SdIcon name="check" size={20} /></span>
                                    <span style={s('font-size:14px;line-height:150%')}>
                                        <b style={{ whiteSpace: 'pre-wrap' }}>{lastMemo.description}</b>
                                        <span style={s('display:block;color:(gray-700)')}>{fmtAdminShortDateTime(lastMemo.timestamp || '', '')} 메모</span>
                                    </span>
                                </button>
                            )}
                        </Panel>
                        {/* 고객이 계약서에서 직접 작성한 항공편 · 여권 · 서명 + 숙소 수배서 */}
                        {contractSubmitted && (
                            <Panel title="고객이 작성한 정보" sub="여행 계약서에서 고객이 직접 적었어요" right={<Pill tone={contractAgreement?.agreed ? 'mint' : 'red'}>{contractAgreement?.agreed ? `동의 완료${contractAgreement.agreedAt ? ` · ${contractAgreement.agreedAt.split('T')[0].replace(/-/g, '.')}` : ''}` : '아직 동의하지 않았어요'}</Pill>}>
                                <div className="sdx-row" style={{ gap: 12 }}>
                                    {([['도착편 (몽골 도착)', editForm.contractData?.arrival], ['출발편 (몽골 출발)', editForm.contractData?.departure]] as const).map(([label, flight]) => (
                                        <div key={label} style={s('flex:1 1 220px;padding:16px;display:flex;align-items:center;gap:12px;border-radius:16px;background:(gray-50)')}>
                                            <span className="sdx-ico"><SdIcon name="plane" size={20} /></span>
                                            <div style={{ minWidth: 0 }}><div style={s('font-size:13px;line-height:150%;color:(gray-700)')}>{label}</div><b className="num" style={{ fontSize: 15, lineHeight: '150%' }}>{fmtFlightLine(flight)}</b></div>
                                        </div>
                                    ))}
                                </div>
                                <div className="sdx-row" style={{ gap: '4px 32px' }}>
                                    {contractTravelers.map((t, i) => (
                                        <div key={i} style={s('flex:1 1 260px;min-width:0')}>
                                            <h3 style={s('margin-top:8px;font-size:14px;font-weight:bold')}>여행자 {i + 1}</h3>
                                            <InfoList rows={[
                                                ['여권 표기명', String(t.passportName || '–').toUpperCase()], ['이름', t.name || '–'],
                                                ['생년월일 · 성별', [t.birthdate, t.gender].filter(Boolean).join(' · ') || '–'], ['연락처', <span key="t" className="num">{t.phone || '–'}</span>],
                                            ]} />
                                        </div>
                                    ))}
                                </div>
                                {contractAgreement?.agreed && (
                                    <div style={s('padding-top:12px;display:flex;align-items:center;justify-content:space-between;gap:16px;border-top:1px solid (gray-200);font-size:14px')}>
                                        <span style={s('color:(gray-700)')}>전자 서명</span>
                                        <span style={s('display:flex;align-items:center;gap:12px')}>
                                            {contractAgreement.signature && <img src={contractAgreement.signature} alt="고객 전자 서명" style={s('height:56px;max-width:220px;object-fit:contain;border-radius:8px;background:(gray-50)')} />}
                                            <b>{contractAgreement.name || '–'}</b>
                                        </span>
                                    </div>
                                )}
                                <div style={s('display:flex;flex-wrap:wrap;gap:8px')}>
                                    <BoxButton onClick={copyBookingText} title="여행자와 항공편 정보를 글로 복사해요">여행자 정보 복사</BoxButton>
                                    <BoxButton onClick={printBookingSheet} title="몽골어 숙소 수배 의뢰서">수배서 PDF</BoxButton>
                                    <BoxButton onClick={downloadBookingSheetExcel} title="일차별 숙소 수배 정보">수배서 엑셀</BoxButton>
                                </div>
                            </Panel>
                        )}
                    </>}

                    {tab === 'pay' && <>
                        <Panel title="결제 현황" right={<BoxButton onClick={toggleTotalStatus}>{fullyPaid ? '완납 취소하기' : '완납 처리하기'}</BoxButton>}>
                            {isEditing ? (
                                <div className="sdx-fields">
                                    <NumberField label="총금액" suffix="엔" value={editForm.totalAmount} onValue={(v) => setEditForm({ ...editForm, totalAmount: Number(v) || 0, balance: (Number(v) || 0) - editForm.deposit })} />
                                    <NumberField label="예약금" suffix="엔" value={editForm.deposit} onValue={(v) => setEditForm({ ...editForm, deposit: Number(v) || 0, balance: editForm.totalAmount - (Number(v) || 0) })} />
                                </div>
                            ) : (
                                <div style={s('display:flex;align-items:baseline;flex-wrap:wrap;gap:10px')}>
                                    <span className="num" style={s('font-size:34px;font-weight:bold;line-height:135%')}>{yenText(paidAmount)}</span>
                                    <span style={s('font-size:14px;color:(gray-700)')}>/ {yenText(editForm.totalAmount)} 받았어요 · {paidPercent}%</span>
                                </div>
                            )}
                            <Progress percent={editForm.totalAmount > 0 ? (paidAmount / editForm.totalAmount) * 100 : 0} />
                            <div style={s('display:flex;flex-wrap:wrap;gap:12px')}>
                                <div className="sdx-paybox">
                                    <div><div style={s('font-size:13px;color:(gray-700)')}>예약금 · {editForm.depositStatus === 'paid' ? '입금 완료' : '미납'}</div><span className="num" style={s('font-size:22px;font-weight:bold;line-height:135%')}>{yenText(editForm.deposit)}</span></div>
                                    {editForm.depositStatus === 'paid'
                                        ? <BoxButton className="on-soft" onClick={toggleDepositStatus}>입금 취소</BoxButton>
                                        : <BoxButton variant="secondary" onClick={toggleDepositStatus}>입금 확인하기</BoxButton>}
                                </div>
                                <div className="sdx-paybox">
                                    <div><div style={s('font-size:13px;color:(gray-700)')}>잔금 · {editForm.balanceStatus === 'paid' ? '입금 완료' : '미납'}</div><span className="num" style={s('font-size:22px;font-weight:bold;line-height:135%')}>{yenText(balanceDue)}</span></div>
                                    {editForm.balanceStatus === 'paid'
                                        ? <BoxButton className="on-soft" onClick={toggleBalanceStatus}>입금 취소</BoxButton>
                                        : <BoxButton variant="secondary" onClick={toggleBalanceStatus}>입금 확인하기</BoxButton>}
                                </div>
                            </div>
                            {editForm.depositStatus !== 'paid' && (
                                <BoxButton full onClick={copyPayPalLink} disabled={paypalBusy} title="예약금 PayPal 결제 링크를 복사해요. 청구서가 없으면 이때 만들어요.">{paypalBusy ? '준비하는 중…' : '예약금 PayPal 결제 링크 복사'}</BoxButton>
                            )}
                        </Panel>
                        <Panel title="입금 내역" right={<Pill>{[editForm.depositStatus, editForm.balanceStatus].filter((v) => v === 'paid').length} / 2 입금</Pill>}>
                            <div style={s('display:flex;flex-direction:column')}>
                                <div style={s('padding-bottom:20px;display:flex;flex-direction:column;gap:14px;border-bottom:1px solid (gray-200)')}>
                                    <div style={s('display:flex;align-items:center;gap:12px')}>
                                        <span className={`sdx-ico ${depositRec ? 'dark' : 'gray'}`}><SdIcon name={depositRec ? 'check' : 'i-wallet'} size={20} /></span>
                                        <div style={s('flex:1;min-width:0')}><h3 style={s('font-size:15px;font-weight:bold;line-height:135%')}>예약금</h3><div style={s('font-size:13px;line-height:150%;color:(gray-700)')}>{depositRec ? '입금 완료' : '아직 받지 않았어요'}</div></div>
                                        <span className="num" style={s('font-size:18px;font-weight:bold;line-height:135%')}>{yenText(editForm.deposit)}</span>
                                    </div>
                                    <div style={s('display:flex;flex-wrap:wrap;gap:12px')}>
                                        {fact('결제 수단', 'PayPal')}
                                        {depositRec ? <>{fact('입금일', depositRec.at)}{fact('확인한 사람', depositRec.by)}</> : fact('받을 때', '예약을 확정하기 전')}
                                    </div>
                                </div>
                                <div style={s('padding-top:20px;display:flex;flex-direction:column;gap:14px')}>
                                    <div style={s('display:flex;align-items:center;gap:12px')}>
                                        <span className={`sdx-ico ${balanceRec ? 'dark' : 'gray'}`}><SdIcon name={balanceRec ? 'check' : 'i-wallet'} size={20} /></span>
                                        <div style={s('flex:1;min-width:0')}><h3 style={s('font-size:15px;font-weight:bold;line-height:135%')}>잔금</h3><div style={s('font-size:13px;line-height:150%;color:(gray-700)')}>{balanceRec ? '입금 완료' : '아직 받지 않았어요'}</div></div>
                                        <span className="num" style={s('font-size:18px;font-weight:bold;line-height:135%')}>{yenText(balanceDue)}</span>
                                    </div>
                                    <div style={s('display:flex;flex-wrap:wrap;gap:12px')}>
                                        {fact('결제 수단', '현지 현금')}
                                        {balanceRec ? <>{fact('입금일', balanceRec.at)}{fact('확인한 사람', balanceRec.by)}</> : <>
                                            {fact('받을 날짜', startKey ? <span className="num">{startKey.replace(/-/g, '.')} 출발일</span> : '날짜 미정')}
                                            {fact('받을 사람', reservation.assignedGuide?.name
                                                ? `가이드 ${reservation.assignedGuide.name}`
                                                : <>가이드 미배정 · <button type="button" className="sdx-inline" onClick={() => { setTab('assign'); setShowGuideModal(true); }}>배정하기</button></>)}
                                        </>}
                                    </div>
                                </div>
                            </div>
                            {/* 고객이 가이드 화면에서 서명한 잔금 영수증 — 「잔금 처리」를 누르면 서버가 잔금 상태를 「입금」으로 바꿈 */}
                            <div className="sdx-legacy">
                                <BalanceReceiptPanel
                                    reservationId={reservation.id}
                                    balancePaid={editForm.balanceStatus === 'paid'}
                                    onProcessed={() => {
                                        const updated = { ...editForm, balanceStatus: 'paid' as const };
                                        setEditForm(updated);
                                        if (!isEditing) onUpdate(updated);
                                    }}
                                />
                            </div>
                        </Panel>
                        <Panel title="원가와 정산" sub="관리자만 보여요">
                            <div className="sdx-legacy" style={s('display:flex;flex-direction:column;gap:12px')}>
                                <MarginCalculator kind="reservation" ownerId={reservation.id} saleTotal={editForm.totalAmount || 0} people={Number(editForm.totalPeople) || 0} />
                                <SettlementCard reservationId={reservation.id} />
                            </div>
                        </Panel>
                    </>}

                    {tab === 'assign' && <>
                        <Panel title="담당 가이드">
                            <div style={s('padding:24px;display:flex;flex-wrap:wrap;align-items:center;gap:16px;border-radius:16px;background:(gray-50)')}>
                                {reservation.assignedGuide?.image
                                    ? <img src={reservation.assignedGuide.image} alt="" style={s('flex:none;width:56px;height:56px;object-fit:cover;border-radius:9999px')} />
                                    : <span style={s('flex:none;width:56px;height:56px;display:flex;align-items:center;justify-content:center;border-radius:9999px;background:#fff')}><SdIcon name="person" size={26} /></span>}
                                <div style={s('flex:1 1 200px;min-width:0')}>
                                    <b style={{ fontSize: 16 }}>{reservation.assignedGuide?.name || '아직 배정한 가이드가 없어요'}</b>
                                    <div style={s('font-size:13px;line-height:150%;color:(gray-700)')}>
                                        {reservation.assignedGuide?.phone && <><span className="num">{reservation.assignedGuide.phone}</span> · </>}{periodText} · 손님 {peopleText}
                                    </div>
                                </div>
                                <BoxButton variant={reservation.assignedGuide ? 'white' : 'secondary'} onClick={() => setShowGuideModal(true)}>{reservation.assignedGuide ? '바꾸기' : '가이드 배정하기'}</BoxButton>
                            </div>
                            {reservation.assignedGuide && guideLink.ready && (
                                <div className="sdx-legacy">
                                    <GuideLinkChip
                                        reservationId={reservation.id} link={guideLink.link || undefined} ready={guideLink.ready} notice={guideNotice} nudge
                                        onLink={(link) => setGuideLink((g) => ({ ...g, link }))}
                                    />
                                </div>
                            )}
                            <div className="sdx-legacy" style={s('display:flex;flex-wrap:wrap;align-items:flex-end;gap:8px')}>
                                <GuideLinkButton reservationId={reservation.id} notice={guideNotice} onEvents={setGuideLinkEvents} />
                                <BoxButton onClick={printGuideSheet} title="확정 일정표, 항공편, 고객명, 요청사항을 담은 가이드용 안내서">가이드 PDF</BoxButton>
                                <BoxButton onClick={downloadGuidePicket} title="고객명과 투어 기간이 들어간 공항 미팅 피켓 그림">가이드 피켓</BoxButton>
                            </div>
                        </Panel>
                        <Panel title="일자별 숙소" sub="지정하지 않으면 상품의 기본 숙소로 일정표가 나가요">
                            <div style={s('display:flex;flex-direction:column')}>
                                {Array.from({ length: accomRowCount }, (_, i) => i + 1).map((day) => {
                                    const assigned = assignedOn(day);
                                    const over = day > stayNights; // 출발일 이후 — 숙박이 없어야 하는 일차
                                    const def = assigned ? null : defaultAccomForDay(day);
                                    const acc: any = assigned?.accommodation;
                                    const status = acc?.bookingStatus ? BOOKING_STATUS_KO[String(acc.bookingStatus)] : undefined;
                                    const rooms = acc ? [acc.roomCount != null && acc.roomCount !== '' ? `방 ${acc.roomCount}` : '', acc.occupancy || ''].filter(Boolean).join(' · ') : '';
                                    return (
                                        <article key={day} style={s('min-width:0;padding:10px 0;display:flex;align-items:center;gap:12px;border-top:1px solid (gray-200)')}>
                                            <div style={s('flex:none;width:60px;display:flex;flex-direction:column;gap:2px')}>
                                                <b style={s('font-size:15px;line-height:135%')}>{day}일차</b>
                                                <span className="num" style={s('font-size:13px;color:(gray-700)')}>{stayDateLabel(day).replace(/\((.)\)/, ' $1')}</span>
                                            </div>
                                            <div style={s('flex:1 1 0;min-width:0;display:flex;align-items:center;gap:12px')}>
                                                {thumb(firstAccImage(acc) || firstAccImage(def), !assigned)}
                                                <div style={{ minWidth: 0 }}>
                                                    <div lang="ja" style={s('font-size:15px;font-weight:bold;line-height:135%;overflow-wrap:anywhere')}>{acc?.name || def?.name || (over ? '출발일' : '정한 숙소가 없어요')}</div>
                                                    <div style={s('font-size:13px;line-height:150%;color:(gray-700)')}>
                                                        {acc ? [acc.location || '지정한 숙소', rooms].filter(Boolean).join(' · ') : over ? '숙박이 없는 날이에요' : def?.name ? '상품 기본 숙소' : '일정표에 숙소가 비어 있어요'}
                                                    </div>
                                                    {(status || (acc && over)) && (
                                                        <div style={s('margin-top:4px;display:flex;flex-wrap:wrap;gap:4px')}>
                                                            {status && <Pill tone={status.tone}>{status.label}</Pill>}
                                                            {acc && over && <Pill tone="red">박수보다 많아요</Pill>}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                            {(!over || acc) && (
                                                <div style={s('flex:none;display:flex;align-items:center;gap:4px')}>
                                                    <BoxButton aria-label={`${day}일차 숙소 ${acc ? '바꾸기' : '지정하기'}`} onClick={() => openStayPicker(day)}>{acc ? '바꾸기' : '지정하기'}</BoxButton>
                                                    {acc && <IconButton icon="close" label={`${day}일차 숙소 지정 풀기`} plain onClick={() => handleAccommodationUnassign(day)} />}
                                                </div>
                                            )}
                                        </article>
                                    );
                                })}
                            </div>
                            <div style={s('display:flex;flex-wrap:wrap;align-items:flex-end;gap:8px')}>
                                <BoxButton href={`/admin/accommodation-ops?open=${reservation.id}`} title="이 예약의 수배 상태, 방, 인실을 관리해요">숙소 보드에서 수배 관리</BoxButton>
                                <BoxButton onClick={notifyAssignments} title="가이드와 숙소 확정 안내를 고객에게 메일과 사이트 알림으로 보내요">{reservation.areAssignmentsVisibleToUser ? '고객에게 알림 다시 보내기' : '고객에게 알림 보내기'}</BoxButton>
                            </div>
                        </Panel>
                    </>}

                    {tab === 'memo' && <>
                        <Panel title="처리 이력">
                            {logEvents.length === 0 ? <Empty>아직 처리 이력이 없어요</Empty> : (
                                <ul style={s('margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:16px')}>
                                    {[...logEvents].reverse().slice(0, allLogs ? undefined : 8).map((e: any, i) => {
                                        const text = adminHistoryText(e);
                                        const failed = !!failedMailKind(e);
                                        return (
                                            <li key={`${historyAt(e)}-${i}`} style={s('display:flex;gap:14px')}>
                                                <span className={`sdx-ico ${failed ? 'red' : 'gray'}`}><SdIcon name={failed ? 'warn' : LOG_ICON[e.type] || 'edit'} size={20} /></span>
                                                <div style={s('flex:1;min-width:0')}>
                                                    <b style={s('font-size:14px;line-height:150%')}>{text.title}</b>
                                                    <div style={s('font-size:13px;line-height:150%;color:(gray-700);overflow-wrap:anywhere')}>{[/^https?:/.test(text.detail) ? '' : text.detail, fmtAdminShortDateTime(historyAt(e), '')].filter(Boolean).join(' · ')}</div>
                                                    {canResend(e) && (
                                                        <div style={{ marginTop: 10 }}><BoxButton disabled={resendingMail || sendingItinerary || sendingContract} onClick={() => resendMail(e)}>{resendingMail ? '보내는 중…' : '다시 보내기'}</BoxButton></div>
                                                    )}
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                            {logEvents.length > 8 && !allLogs && <BoxButton full onClick={() => setAllLogs(true)}>이력 {logEvents.length}건 모두 보기</BoxButton>}
                        </Panel>
                        <Panel title="관리자 메모" right={<span style={s('display:flex;align-items:center;gap:6px;font-size:13px;color:(gray-700)')}><SdIcon name="lock" size={16} />고객에게 안 보여요</span>}>
                            <MultilineTextField
                                rows={2} aria-label="이 예약에 대한 메모" placeholder="이 예약에 대한 메모를 남겨주세요 (예: 고객 특이사항, 파트너 연락 결과)"
                                value={memoDraft} onChange={(e) => setMemoDraft(e.target.value)}
                                onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') addMemo(); }}
                            />
                            <div style={s('display:flex;align-items:center;justify-content:space-between')}>
                                <span style={s('font-size:13px;color:(gray-700)')}>{isMacLike ? '⌘' : 'Ctrl'} + Enter로 저장해요</span>
                                <BoxButton onClick={addMemo} disabled={!memoDraft.trim()}>메모 추가하기</BoxButton>
                            </div>
                            {memos.length > 0 && (
                                <ul style={s('margin:0;padding:0;list-style:none;border-top:1px solid (gray-200)')}>
                                    {[...memos].reverse().map((m: any, i) => (
                                        <li key={m.timestamp} style={{ ...s('padding:14px 0;display:flex;gap:12px'), borderTop: i ? '1px solid var(--seed-scale-color-gray-200)' : undefined }}>
                                            <div style={s('flex:1;min-width:0')}>
                                                <p style={s('font-size:14px;line-height:150%;white-space:pre-wrap;overflow-wrap:anywhere')}>{m.description}</p>
                                                <div style={s('margin-top:4px;font-size:13px;color:(gray-700)')}>관리자 · <span className="num">{fmtAdminDateTime(m.timestamp)}</span></div>
                                            </div>
                                            <IconButton icon="trash" label="메모 삭제" size={36} plain onClick={() => deleteMemo(m.timestamp)} />
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </Panel>
                    </>}
                </div>

                <div className="sdx-col-rail">
                    <Panel title="문서와 고객 발송" right={<Pill>{[itinerarySent, contractSubmitted].filter(Boolean).length} / 2 완료</Pill>}>
                        {railDoc('itinerary')}
                        {railDoc('contract')}
                        <BoxButton full disabled={sendingAllDocs || (!itineraryReady && !contractReady) || (itinerarySent && (contractSent || contractSubmitted))} onClick={sendReadyDocumentsToCustomer}>{sendingAllDocs ? '보내는 중…' : '두 문서 한 번에 보내기'}</BoxButton>
                        <div style={s('padding-top:8px;border-top:1px solid (gray-200)')}>
                            <button type="button" className="sdx-linkrow" onClick={() => void copyCustomerMessage('final')}><SdIcon name="copy" size={20} /><span><b>고객 안내문 복사</b><small>일정표와 계약서 링크를 함께 복사해요</small></span></button>
                            <button type="button" className="sdx-linkrow" onClick={() => copyLink(itineraryUrl, 'link')}><SdIcon name="link" size={20} /><span><b>고객 페이지 링크 복사</b><small>마이페이지에서 같은 문서를 볼 수 있어요</small></span></button>
                        </div>
                    </Panel>
                </div>
            </div>

            {copiedDocId && <div role="status" className="sdx-toast"><SdIcon name="check" size={18} />{copiedDocId === 'final-message' ? '고객 안내문을 복사했어요' : copiedDocId === 'booking' ? '여행자 정보를 복사했어요' : '링크를 복사했어요'}</div>}

            {/* 가이드 선택 */}
            {showGuideModal && (
                <Sheet title="가이드 선택" description={`${periodText} · 손님 ${peopleText} · ${crumbNo}`} over={docEditorOpen} onClose={() => setShowGuideModal(false)}>
                    <div className="sdx-fields" style={{ gap: 8 }}>
                        <SelectBox aria-label="일본어 수준" value={guideJlpt} onValue={(v) => setGuideJlpt(v as JlptFilter)}>{JLPT_FILTERS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}</SelectBox>
                        <SelectBox aria-label="역할" value={guideRole} onValue={(v) => setGuideRole(v as RoleFilter)}>{ROLE_FILTERS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}</SelectBox>
                    </div>
                    {shownGuides.length === 0 ? <Empty>{guideList.length === 0 ? '등록된 가이드가 없어요' : '조건에 맞는 가이드가 없어요'}</Empty> : (
                        <ul style={s('margin:16px 0 0;padding:0;list-style:none;display:flex;flex-direction:column;gap:10px')}>
                            {shownGuides.map((guide: any) => {
                                const prof = guideProfileOf(guide);
                                const current = String(reservation.assignedGuide?.id || '') === String(guide.id);
                                return (
                                    <li key={guide.id} style={s('padding:16px;display:flex;align-items:center;gap:14px;border-radius:16px;background:(gray-50)')}>
                                        {guide.image
                                            ? <img src={guide.image} alt="" loading="lazy" style={s('flex:none;width:52px;height:52px;object-fit:cover;border-radius:9999px')} />
                                            : <span style={s('flex:none;width:52px;height:52px;display:flex;align-items:center;justify-content:center;border-radius:9999px;background:#fff')}><SdIcon name="person" size={24} /></span>}
                                        <div style={s('flex:1;min-width:0')}>
                                            <b style={s('font-size:16px;line-height:135%')}>{guide.name}</b>
                                            <div style={s('font-size:13px;line-height:150%;color:(gray-700)')}>{[languagesOf(guide), prof.jlptLevel, prof.guideRole === 'guide_driver' ? '가이드 겸 기사' : '', vehicleTextKo(prof)].filter(Boolean).join(' · ')}</div>
                                            {guide.phone && <div className="num" style={s('font-size:13px;line-height:150%;color:(gray-700)')}>{guide.phone}</div>}
                                            {prof.vehiclePhotos.length > 0 && (
                                                <div style={s('margin-top:6px;display:flex;gap:4px')}>{prof.vehiclePhotos.map((url) => <img key={url} src={url} alt={`${guide.name} 차량`} loading="lazy" style={s('width:48px;height:36px;border-radius:6px;object-fit:cover')} />)}</div>
                                            )}
                                        </div>
                                        {current ? <Pill tone="mint">배정됨</Pill> : <BoxButton variant="white" onClick={() => { handleGuideAssign(guide); setShowGuideModal(false); }}>배정하기</BoxButton>}
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </Sheet>
            )}

            {/* 숙소 선택 — 날짜를 옮겨 가며 이어서 고른다 */}
            {showAccommodationModal && (
                <Sheet
                    title="숙소 선택" description={`고르면 일정표에 바로 들어가요 · ${crumbNo}`} over={docEditorOpen} onClose={() => setShowAccommodationModal(false)}
                    footer={<>
                        <BoxButton disabled={!assignedOn(selectedDay)} onClick={() => handleAccommodationUnassign(selectedDay)}>상품 기본 숙소로 두기</BoxButton>
                        <BoxButton variant="primary" onClick={() => setShowAccommodationModal(false)}>완료</BoxButton>
                    </>}
                >
                    <div style={s('display:flex;gap:8px;overflow-x:auto')}>
                        {Array.from({ length: accomRowCount }, (_, i) => i + 1).map((day) => {
                            const on = day === selectedDay;
                            return (
                                <button key={day} type="button" aria-pressed={on} onClick={() => setSelectedDay(day)} style={{ ...s('flex:1 0 130px;padding:14px;border:0;border-radius:16px;text-align:left;cursor:pointer'), background: on ? 'var(--seed-scale-color-gray-900)' : 'var(--seed-scale-color-gray-50)', color: on ? '#fff' : 'var(--seed-scale-color-gray-900)' }}>
                                    <b style={{ fontSize: 15 }}>{day}일차</b> <span className="num" style={{ fontSize: 12 }}>{stayDateLabel(day).replace(/\(.\)/, '')}</span>
                                    <div lang="ja" style={{ marginTop: 4, fontSize: 13, lineHeight: '135%', color: on ? 'var(--seed-scale-color-gray-300)' : 'var(--seed-scale-color-gray-700)' }}>{assignedOn(day)?.accommodation?.name || defaultAccomForDay(day)?.name || '미정'}</div>
                                </button>
                            );
                        })}
                    </div>
                    <TextField type="search" aria-label="숙소 이름이나 지역 검색" placeholder="숙소 이름이나 지역 검색" style={{ marginTop: 16 }} value={staySearch} onChange={(e) => setStaySearch(e.target.value)} />
                    <div role="group" aria-label="지역" style={s('margin-top:12px;display:flex;flex-wrap:wrap;gap:6px')}>
                        {['전체', ...stayRegions].map((r) => (
                            <button key={r} type="button" className="sdx-region" aria-pressed={currentRegion === r} onClick={() => setStayRegion(r)}>{r} <b className="num">{r === '전체' ? stayFound.length : stayFound.filter((a: any) => stayRegionOf(a) === r).length}</b></button>
                        ))}
                    </div>
                    {stayFound.length === 0 && <Empty>{pickerAccommodations.length === 0 ? '등록된 숙소가 없어요. 호텔 마스터에서 먼저 추가해주세요' : '찾는 숙소가 없어요'}</Empty>}
                    {stayRegions.filter((r) => currentRegion === '전체' || r === currentRegion).map((r) => (
                        <section key={r} aria-label={`${r} 숙소`} style={{ marginTop: 20 }}>
                            <h2 style={s('font-size:16px;font-weight:bold;line-height:135%')}>{r}</h2>
                            <ul style={s('margin:4px 0 0;padding:0;list-style:none')}>
                                {stayFound.filter((a: any) => stayRegionOf(a) === r).map((acc: any, i: number) => (
                                    <li key={acc.id} style={{ ...s('padding:10px 0;display:flex;align-items:center;gap:14px'), borderTop: i ? '1px solid var(--seed-scale-color-gray-200)' : undefined }}>
                                        {thumb(acc._thumb)}
                                        <div style={s('flex:1;min-width:0')}>
                                            <b className="num" style={s('font-size:15px;line-height:135%')}>{acc.name}</b>
                                            <div style={s('font-size:13px;line-height:150%;color:(gray-700)')}>{[acc.type, acc.location || '주소 미등록', acc._fromItinerary ? '이 상품 일정' : ''].filter(Boolean).join(' · ')}</div>
                                        </div>
                                        {assignedOn(selectedDay)?.accommodation?.name === acc.name ? <Pill tone="mint">선택됨</Pill> : <BoxButton onClick={() => handleAccommodationAssign(acc)}>선택</BoxButton>}
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ))}
                </Sheet>
            )}

            <ReservationDocumentEditor
                open={docEditorOpen}
                onClose={() => setDocEditorOpen(false)}
                title={`${reservation.customerName || '고객'} · ${isQuoteRes ? '見積提案書' : '確定日程表'}`}
                documentType={activeDocument}
                customer={docCustomer}
                initialContent={docInitialContent}
                onSave={saveDocContent}
                tourStartDate={String((reservation as any).startDate || '').slice(0, 10)}
                tourEndDate={String((reservation as any).endDate || '').slice(0, 10)}
                assignedGuide={reservation.assignedGuide}
                dailyAccommodations={reservation.dailyAccommodations}
                onAssignGuide={() => setShowGuideModal(true)}
                onAssignAccommodation={openStayPicker}
                onUnassignAccommodation={handleAccommodationUnassign}
                previewMode={isQuoteRes ? 'quote' : 'confirmed'}
                previewUrl={isQuoteRes ? `${window.location.origin}/estimate/${reservation.id}` : itineraryUrl}
                marginOwner={{ kind: 'reservation', id: reservation.id }}
            />
        </AdminLayout>
    );
};

export const AdminReservationManage: React.FC = () => {
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const openId = params.get('open');
    const [detailTab, setDetailTab] = useState<DetailTab>('order');
    const [selectedReservation, setSelectedReservation] = useState<Reservation | null>(null);

    // Filter States
    const [searchTerm, setSearchTerm] = useState('');
    const [filterStatus, setFilterStatus] = useState(() => STAGE_CHIPS.find((c) => c.status && c.status === new URLSearchParams(window.location.search).get('stage'))?.value || '전체 상태');
    /** 대시보드 · 머리 부분에서 누른 묶음 (견적 무응답 · 계약서 미작성 · 30일 안 출발 …) */
    const [view, setView] = useState<BookingView | null>(() => {
        const v = new URLSearchParams(window.location.search).get('view') as BookingView | null;
        return v && BOOKING_VIEW_LABEL[v] ? v : null;
    });
    const [filterPayment, setFilterPayment] = useState(() => (new URLSearchParams(window.location.search).get('pay') === 'unpaid' ? '잔금 미입금' : '전체 결제'));
    const [filterType, setFilterType] = useState('전체 유형');
    const [filterDeparture, setFilterDeparture] = useState('');
    /** 휴대폰: 세부 필터를 접어 두고 「필터」 버튼으로 연다 */
    const [mFiltersOpen, setMFiltersOpen] = useState(false);
    const [filterSource, setFilterSource] = useState('전체 경로');
    const [convertTarget, setConvertTarget] = useState<QuoteRequest | null>(null);
    // 수동 예약 추가(LINE·메일 등 사이트 외 주문)
    const [showAddModal, setShowAddModal] = useState(false);
    const [creating, setCreating] = useState(false);
    const [addForm, setAddForm] = useState({ ...BLANK_ADD });
    // 견적 직접 만들기 — 인스타·페이스북·메일로 온 문의를 플랫폼 견적으로 등록
    const [showQuoteModal, setShowQuoteModal] = useState(false);
    const [quoteForm, setQuoteForm] = useState({ ...BLANK_QUOTE });
    const [reminderFor, setReminderFor] = useState<Reservation | null>(null);
    const [mergeGroup, setMergeGroup] = useState<number | null>(null);
    // 방금 만든 견적은 상세를 열면서 문서 편집기까지 바로 연다
    const [autoEditQuoteId, setAutoEditQuoteId] = useState<string | null>(null);

    // Pagination State
    const [currentPage, setCurrentPage] = useState(1);
    // 한 페이지 20줄(예전 8줄은 너무 짧았음) + 정렬
    const itemsPerPage = 20;
    const [sortKey, setSortKey] = useState<'booked_desc' | 'departure_asc' | 'departure_desc'>('booked_desc');

    // Reservations State
    const [reservations, setReservations] = useState<Reservation[]>([]);
    const [products, setProducts] = useState<ProductSummary[]>([]);

    // 시각 비교용 ms — 「YYYY-MM-DD」 는 그 날짜, 시간대 없는 D1 시각은 UTC 로 (관리자 공용 parseAdminDate)
    const toTime = (value: any) => parseAdminDate(value)?.getTime() || 0;

    const fetchReservations = async () => {
        try {
            setLoading(true);

            // Fetch reservations and quotes independently so one failure doesn't block the other
            const [resSettled, quoteSettled, productSettled] = await Promise.allSettled([
                api.reservations.list(),
                api.quotes.list(),
                api.products.list()
            ]);
            const resData = resSettled.status === 'fulfilled' ? resSettled.value : null;
            const quoteData = quoteSettled.status === 'fulfilled' ? quoteSettled.value : null;
            const productData = productSettled.status === 'fulfilled' ? productSettled.value : null;
            if (quoteSettled.status === 'rejected') console.error('[Admin] quotes fetch failed:', quoteSettled.reason);
            if (resSettled.status === 'rejected') console.error('[Admin] reservations fetch failed:', resSettled.reason);
            if (productSettled.status === 'rejected') console.error('[Admin] products fetch failed:', productSettled.reason);
            if (Array.isArray(productData)) {
                setProducts(productData.map((p: any) => ({
                    id: p.id,
                    name: p.name,
                    category: p.category,
                    thumbnail: p.thumbnail,
                    mainImages: p.mainImages ?? p.main_images,
                })));
            }

            const allItems: Reservation[] = [];

            // Map Reservations
            if (resData) {
                const mappedReservations: Reservation[] = resData.map((r: any) => {
                    // start_date/end_date는 "YYYY-MM-DD"와 ISO 타임스탬프가 섞여 저장돼 있다.
                    // ISO 값을 그대로 자르면 출발일이 하루 앞당겨 보이므로 여기서 한 번에 정규화한다.
                    const startDate = toTourDateKey(r.startDate || r.start_date);
                    const endDate = toTourDateKey(r.endDate || r.end_date);
                    const createdAt = r.createdAt || r.created_at;
                    const travelers = r.travelers || r.totalPeople || r.total_people || 0;
                    const totalAmount = r.totalPrice || r.total_amount || r.price_breakdown?.total || r.totalAmount || 0;
                    const depositAmt = r.depositAmount || r.deposit_amount || r.price_breakdown?.deposit || r.deposit || 0;
                    return {
                    id: r.id,
                    reservationNumber: r.reservationNumber || r.reservation_number || null,
                    // 예전에 견적에서 전환되며 type 'quote' 로 저장된 예약도 「예약」으로 다룬다
                    // ('quote' 는 견적 테이블 행 표시용 — 그대로 두면 문서가 견적 테이블로 저장된다)
                    type: (r.type === 'quote' ? 'custom' : r.type) || 'product',
                    productName: r.productName || r.product_name,
                    productId: r.productId || r.product_id,
                    customerName: r.customerName || r.customer_name || r.customer_info?.name || 'Unknown',
                    country: r.country || r.customerCountry || r.customer_country || r.customer_info?.country || '일본',
                    startDate,
                    endDate,
                    departureMs: toTime(startDate),
                    date: startDate
                        ? `${fmtAdminDate(startDate)} ~ ${endDate ? fmtAdminDate(endDate) : ''}`
                        : r.duration || '날짜 미정',
                    bookedAt: fmtAdminDate(createdAt, ''),
                    status: r.status,
                    bookedAtMs: toTime(createdAt),
                    totalAmount,
                    deposit: depositAmt,
                    depositStatus: r.depositStatus || r.deposit_status || (r.status === 'pending_payment' ? 'unpaid' : 'paid'),
                    balance: totalAmount - depositAmt,
                    storedBalance: toAmount(r.balanceAmount ?? r.balance_amount),
                    balanceStatus: r.balanceStatus || r.balance_status || 'unpaid',
                    contractUrl: r.contractUrl || r.contract_url,
                    itineraryUrl: r.itineraryUrl || r.itinerary_url,
                    itineraryTemplateId: r.itineraryTemplateId || r.itinerary_template_id,
                    contractData: (() => {
                        const raw = r.contractData || r.contract_data;
                        if (!raw) return undefined;
                        if (typeof raw === 'object') return raw;
                        try { return JSON.parse(raw); } catch { return undefined; }
                    })(),
                    documentContent: (() => {
                        const raw = r.documentContent || r.document_content;
                        if (!raw) return null;
                        let parsed = raw;
                        for (let depth = 0; depth < 2 && typeof parsed === 'string'; depth += 1) {
                            try { parsed = JSON.parse(parsed); } catch { return null; }
                        }
                        return parsed && typeof parsed === 'object' ? parsed : null;
                    })(),
                    assignedGuide: r.assignedGuide || r.assigned_guide,
                    dailyAccommodations: r.dailyAccommodations || r.daily_accommodations,
                    history: r.history || [],
                    areAssignmentsVisibleToUser: r.areAssignmentsVisibleToUser || r.are_assignments_visible_to_user || false,
                    headcount: travelers ? `${travelers}名` : '미정',
                    totalPeople: travelers,
                    phone: r.phone || r.customerPhone || r.customer_phone || r.customer_info?.phone || '',
                    email: r.email || r.customerEmail || r.customer_email || r.customer_info?.email || '',
                    notes: r.notes || null,
                    manager: r.manager || r.assignedAdmin || r.assigned_admin || 'Admin',
                    userId: r.userId || r.user_id,
                    // 경로를 적지 않은 예약 = 홈페이지에서 고객이 직접 한 예약
                    source: r.source || 'website',
                    };
                });
                allItems.push(...mappedReservations);
            }

            // Map Quotes
            if (quoteData) {
                // Filter out already transformed converted quotes if necessary,
                // but usually API returns all. We filter in map or before.
                // The original code filtered: .neq('status', 'converted')
                // We should filter client side if API doesn't.
                // Assuming API returns all.
                const activeQuotes = quoteData.filter((q: any) => q.status !== 'converted');

                const mappedQuotes: Reservation[] = activeQuotes.map((q: any) => {
                    const createdAt = q.createdAt || q.created_at;
                    return {
                        id: q.id,
                        quoteNumber: q.quoteNumber || q.quote_number || null,
                        type: 'quote',
                        productName: `${q.destination || 'モンゴル'} 맞춤 견적`,
                        customerName: q.name,
                        date: q.period || '일정 미정',
                        bookedAt: fmtAdminDate(createdAt, ''),
                        bookedAtMs: toTime(createdAt),
                        status: q.status,
                        totalAmount: q.confirmedPrice || q.confirmed_price || 0,
                        deposit: q.deposit || 0,
                        depositStatus: 'unpaid',
                        balance: (q.confirmedPrice || q.confirmed_price || 0) - (q.deposit || 0),
                        balanceStatus: 'unpaid',
                        headcount: q.headcount,
                        totalPeople: 0,
                        phone: q.phone,
                        email: q.email,
                        manager: q.manager || 'Admin',
                        userId: q.userId || q.user_id,
                        source: (() => { const c = channelOf({ ...q, additionalRequest: q.additionalRequest || q.additional_request } as QuoteRequest); return c === 'quote' ? 'website' : c; })(),
                        quoteDetail: {
                            ...q,
                            userId: q.userId || q.user_id,
                            travelTypes: q.travelTypes || q.travel_types || [],
                            accommodations: q.accommodations || [],
                            additionalRequest: q.additionalRequest || q.additional_request,
                            adminNote: q.adminNote || q.admin_note,
                            estimateUrl: q.estimateUrl || q.estimate_url,
                            confirmedPrice: q.confirmedPrice || q.confirmed_price,
                            confirmed_price: q.confirmed_price || q.confirmedPrice,
                            confirmed_start_date: q.confirmed_start_date || q.confirmedStartDate,
                            confirmed_end_date: q.confirmed_end_date || q.confirmedEndDate,
                            deposit: q.deposit || 0,
                            deposit_status: q.deposit_status || q.depositStatus || 'unpaid',
                            balance_status: q.balance_status || q.balanceStatus || 'unpaid',
                            itineraryTemplateId: q.itineraryTemplateId || q.itinerary_template_id || '',
                            date: fmtAdminDate(createdAt, '')
                        }
                    };
                });
                allItems.push(...mappedQuotes);
            }

            allItems.sort((a, b) => (b.bookedAtMs || 0) - (a.bookedAtMs || 0));
            setReservations(allItems);

        } catch (error) {
            console.error('Error fetching data:', error);
            alert('데이터를 불러오는 데 실패했습니다.');
        } finally {
            setLoading(false);
        }
    };
    // End of fetchReservations

    // 상세를 열 때 해당 예약을 서버에서 재조회 — 숙소 배정 보드 등 다른 화면에서
    // 방금 저장한 배정·가이드·계약 데이터가 목록 로드 시점보다 새것일 수 있다.
    const listScroll = useRef(0);
    const openReservation = (res: Reservation, tab: DetailTab = 'order') => {
        if (!selectedReservation) listScroll.current = window.scrollY;
        setDetailTab(tab);
        setSelectedReservation(res);
        if (openId !== res.id) navigate(openHref(res.id, tab === 'order' ? undefined : tab));
        window.scrollTo(0, 0);
        if (res.type === 'quote') return;
        api.reservations.get(res.id).then((fresh: any) => {
            if (!fresh || !fresh.id) return;
            const merge = (x: Reservation): Reservation => ({
                ...x,
                dailyAccommodations: fresh.dailyAccommodations ?? x.dailyAccommodations,
                assignedGuide: fresh.assignedGuide ?? x.assignedGuide,
                contractData: fresh.contractData ?? x.contractData,
                history: fresh.history ?? x.history,
                status: fresh.status ?? x.status,
            });
            setSelectedReservation(prev => (prev && prev.id === res.id) ? merge(prev) : prev);
            setReservations(prev => prev.map(x => x.id === res.id ? merge(x) : x));
        }).catch(() => { /* 재조회 실패 시 목록 데이터 그대로 사용 */ });
    };

    /** 목록으로 — 주소의 ?open 도 지운다 */
    const closeReservation = () => {
        setSelectedReservation(null);
        setAutoEditQuoteId(null);
        // openId 는 한 박자 늦을 수 있어 실제 주소로 본다 — 열자마자 닫아도 다시 열리지 않게
        if (new URLSearchParams(window.location.search).has('open')) navigate('/admin/reservations', { replace: true });
        window.setTimeout(() => window.scrollTo(0, listScroll.current), 0);
    };

    // 견적 → 예약 전환 · 견적 직접 만들기 직후 새 건을 자동으로 열기 위한 대기 id
    const pendingOpenId = React.useRef<string | null>(null);
    // 주소의 ?open=<id>(&tab=assign) 을 따라 연다 — 대시보드 · 숙소 보드 · 검색 · 알림의 링크, 브라우저 뒤로 가기
    const handledOpen = useRef<string | null>(null);
    useEffect(() => {
        if (pendingOpenId.current) {
            const created = reservations.find(r => r.id === pendingOpenId.current);
            if (created) { pendingOpenId.current = null; handledOpen.current = created.id; openReservation(created); }
            return;
        }
        if (!openId) {
            handledOpen.current = null;
            if (selectedReservation) {
                setSelectedReservation(null);
                setAutoEditQuoteId(null);
                window.setTimeout(() => window.scrollTo(0, listScroll.current), 0);
            }
            return;
        }
        if (handledOpen.current === openId) return;
        const target = reservations.find(r => r.id === openId);
        if (!target) return;
        handledOpen.current = openId;
        if (selectedReservation?.id === openId) return;
        const tab = params.get('tab');
        openReservation(target, tab === 'pay' || tab === 'assign' || tab === 'memo' ? tab : 'order');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [reservations, openId]);

    const { askConfirmMail, confirmMailModal } = useConfirmMailAsk();
    const applyHistory = (id: string, entries: HistoryEntry[]) => {
        const history = entries as Reservation['history'];
        setReservations(prev => prev.map(r => (r.id === id ? { ...r, history } : r)));
        setSelectedReservation(prev => (prev && prev.id === id ? { ...prev, history } : prev));
    };

    /** 저장했으면 true. 확정 메일 창을 닫았거나 저장에 실패하면 false */
    const handleUpdateReservation = async (input: Reservation): Promise<boolean> => {
        let updated = input;
        let sendConfirm = false;
        try {
            // Find old reservation from local state instead of fetching
            // (Assuming local state has full history, which it does from fetchReservations)
            const oldReservation = reservations.find(r => r.id === updated.id);

            if (!oldReservation) throw new Error('Reservation not found');

            // 직접 확정 — 고객에게 확정 메일을 보낼지 먼저 묻는다. 그사이 PayPal 결제가 들어왔을 수 있어 서버의 최신 기록으로 판단한다.
            const manualConfirm = updated.type !== 'quote' && isManualConfirm(oldReservation, updated);
            if (manualConfirm) {
                const withLatest = async (r: Reservation): Promise<Reservation> => {
                    const fresh: any = await api.reservations.get(r.id);
                    return {
                        ...r,
                        history: mergeHistory(r.history || oldReservation.history, fresh?.history) as Reservation['history'],
                        // 화면이 옛것이라 PayPal 이 확정한 상태를 되돌리는 일이 없게
                        ...(fresh?.depositStatus === 'paid' ? { depositStatus: 'paid' as const } : {}),
                        ...(r.status === 'pending_payment' && fresh?.status === 'confirmed' ? { status: 'confirmed' as const } : {}),
                    };
                };
                updated = await withLatest(updated);
                if (shouldAskConfirmMail({
                    before: oldReservation, after: updated, email: updated.email, history: updated.history,
                    lastDay: updated.endDate || updated.startDate, today: toDateKey(new Date()),
                })) {
                    const answer = await askConfirmMail({ customerName: updated.customerName, email: String(updated.email) });
                    if (answer === 'cancel') return false;
                    sendConfirm = answer === 'send';
                    updated = await withLatest(updated);
                }
            }

            // Use updated.history as base so memos/entries added inside the modal are preserved.
            // Fall back to oldReservation.history if updated didn't provide one.
            let history = updated.history ? [...updated.history] : (oldReservation.history ? [...oldReservation.history] : []);

            // Add history entry for status change if changed
            // 고객 타임라인에 그대로 보이는 문구 — 상태명은 일본어 라벨로 남긴다(한국어 라벨 금지).
            if (oldReservation.status !== updated.status) {
                history.push({
                    timestamp: new Date().toISOString(),
                    type: 'status_change',
                    description: `ご予約ステータスが変更されました: ${statusLabelJa(updated.status)}`,
                    detail: `${oldReservation.status} -> ${updated.status}`
                });
            }

            // Add history entry for itinerary upload if changed
            if (updated.itineraryUrl && (!oldReservation.itineraryUrl || oldReservation.itineraryUrl !== updated.itineraryUrl)) {
                history.push({
                    timestamp: new Date().toISOString(),
                    type: 'document_added',
                    description: '確定日程表がアップロードされました',
                    detail: updated.itineraryUrl
                });
            }

            // Add history entry for contract upload if changed
            if (updated.contractUrl && (!oldReservation.contractUrl || oldReservation.contractUrl !== updated.contractUrl)) {
                history.push({
                    timestamp: new Date().toISOString(),
                    type: 'document_added',
                    description: '海外旅行契約書がアップロードされました',
                    detail: updated.contractUrl
                });
            }

            // Prepare update object (Map camelCase back to snake_case for DB)
            // 숙소 배정·가이드·계약 데이터는 이 모달에서 실제로 바뀐 경우에만 전송한다.
            // (PUT은 보낸 키만 갱신하는 부분 업데이트) — 항상 보내면 숙소 배정 보드 등
            // 다른 화면이 저장한 최신 값을 이 페이지의 오래된 복사본으로 덮어써 버린다.
            const updatePayload: any = {
                status: updated.status,
                deposit_status: updated.depositStatus,
                // 잔금 상태는 여기서 바꿨을 때만 — 열어 둔 사이 가이드가 받은 「입금」을 오래된 값으로 되돌리지 않게
                ...(updated.balanceStatus !== oldReservation.balanceStatus ? { balance_status: updated.balanceStatus } : {}),
                contract_url: updated.contractUrl,
                itinerary_url: updated.itineraryUrl,
                itinerary_template_id: updated.itineraryTemplateId,
                ...(updated.startDate !== oldReservation.startDate ? { start_date: updated.startDate || null } : {}),
                ...(updated.endDate !== oldReservation.endDate ? { end_date: updated.endDate || null } : {}),
                ...(updated.contractData !== oldReservation.contractData ? { contract_data: updated.contractData } : {}),
                ...(updated.assignedGuide !== oldReservation.assignedGuide ? { assigned_guide: updated.assignedGuide } : {}),
                ...(updated.dailyAccommodations !== oldReservation.dailyAccommodations ? { daily_accommodations: updated.dailyAccommodations } : {}),
                history: history,
                are_assignments_visible_to_user: updated.areAssignmentsVisibleToUser,
                total_people: updated.totalPeople,
                updated_at: new Date().toISOString()
            };

            // 잔금은 서버가 합계 · 예약금에 맞춰 다시 계산한다(src/lib/reservationBalance.ts).
            // 저장된 잔금이 「합계 − 예약금」과 다르게 적혀 있던 예약만 여기서 먼저 물어보고, 동의할 때만 바꾼다.
            const amountsChanged = updated.totalAmount !== oldReservation.totalAmount || updated.deposit !== oldReservation.deposit;
            const stored = toAmount(oldReservation.storedBalance);
            const nextBalance = expectedBalance(updated.totalAmount, updated.deposit);
            if (updated.type !== 'quote' && updated.balanceStatus !== 'paid' && stored > 0 && stored !== nextBalance
                && (amountsChanged || oldReservation.balanceStatus === 'paid')
                && stored !== expectedBalance(oldReservation.totalAmount, oldReservation.deposit)
                && window.confirm(`저장된 잔금 ¥${stored.toLocaleString()}이 합계 − 예약금 ¥${nextBalance.toLocaleString()}과 다릅니다.\n¥${nextBalance.toLocaleString()}으로 바꿀까요?\n\n「취소」를 누르면 잔금은 그대로 두고 나머지만 저장합니다.`)) {
                updatePayload.balance_amount = nextBalance;
            }

            // Also update flat amount fields if DB has them
            updatePayload.total_amount = updated.totalAmount;
            updatePayload.deposit_amount = updated.deposit;


            // Call API
            let storedBalance = oldReservation.storedBalance;
            let balanceNote = '';
            if (updated.type === 'quote') {
                // Quotes might have different update logic or endpoint?
                // For now assuming we treat them as reservations if they are in this list?
                // Actually quotes are in 'quotes' table, reservations in 'reservations'.
                // If updated.type is quote, we should use quotes API?
                // But the UI seems to treat them unified.
                // However, the ID will be found in 'quotes' table.
                await api.quotes.update(updated.id, updatePayload);
            } else {
                const saved: any = await api.reservations.update(updated.id, updatePayload);
                if (saved?.balanceAmount !== undefined) storedBalance = toAmount(saved.balanceAmount);
                balanceNote = balanceNoteOf(saved?.balanceSync, storedBalance);
            }

            // Optimistic update locally
            setReservations(prev => prev.map(r => r.id === updated.id ? { ...updated, history, storedBalance } : r));
            setSelectedReservation({ ...updated, history, storedBalance });

            // Notification Logic
            const paymentUndone = oldReservation.balanceStatus === 'paid' && updated.balanceStatus !== 'paid'; // 완납 취소는 고객에게 알릴 일이 아니다
            if (oldReservation.status !== updated.status && updated.userId && !paymentUndone) {
                const statusMessages: Record<string, string> = {
                    confirmed: 'ご予約が確定しました！',
                    paid: 'お支払いが完了しました。まもなく確定となります。',
                    cancelled: 'ご予約がキャンセルされました。'
                };
                if (statusMessages[updated.status]) {
                    await sendNotification({
                        userId: updated.userId,
                        type: 'reservation',
                        title: 'ご予約状況の更新',
                        message: `${updated.productName} — ${statusMessages[updated.status]}`,
                        link: `/mypage/reservations`
                    });
                }
            }

            // 메일 주소가 있으면 안내 메일이 사이트 알림도 같이 만든다 (notifications/email.ts)
            if (updated.areAssignmentsVisibleToUser && !oldReservation.areAssignmentsVisibleToUser && updated.userId && !updated.email) {
                await sendNotification({
                    userId: updated.userId,
                    type: 'reservation',
                    title: '担当ガイド・宿泊先のご案内',
                    message: `${updated.productName} の担当ガイドと宿泊先が確定しました。ご確認ください。`,
                    link: `/mypage/reservations`
                });
            }

            let mailNote = '';
            if (sendConfirm) {
                const res = await requestCustomerMail(updated.id, 'confirm');
                if (res.history) applyHistory(updated.id, res.history);
                mailNote = `\n${res.message}`;
            } else if (manualConfirm && !updated.email && !confirmMailSent(updated.history)) {
                mailNote = '\n고객 이메일 주소가 없어 확정 메일은 보내지 않았어요.';
            }

            alert(`예약 정보가 업데이트되었습니다.${balanceNote}${mailNote}`);
            // Only fetch if strictly necessary, otherwise optimistic is fine.
            // fetchReservations(); 
            return true;
        } catch (error) {
            console.error('Error updating reservation:', error);
            alert('예약 정보 수정에 실패했습니다.');
            return false;
        }
    };

    const handleStatusChange = async (id: string, newStatus: string, type: string) => {
        try {
            if (type === 'quote') {
                await api.quotes.update(id, { status: newStatus });
            } else {
                await api.reservations.update(id, { status: newStatus });
            }

            // Find current item to get userId
            const targetItem = reservations.find(r => r.id === id);
            if (targetItem && targetItem.userId) {
                const statusMessages: Record<string, string> = {
                    confirmed: 'ご予約が確定しました！',
                    paid: 'お支払いが完了しました。',
                    cancelled: 'ご予約がキャンセルされました。',
                    answered: 'お見積りが到着しました。',
                };
                if (statusMessages[newStatus]) {
                    await sendNotification({
                        userId: targetItem.userId,
                        type: 'reservation',
                        title: type === 'quote' ? 'お見積り状況の更新' : 'ご予約状況の更新',
                        message: `${targetItem.productName} — ${statusMessages[newStatus]}`,
                        link: type === 'quote' ? '/mypage/estimates' : '/mypage/reservations'
                    });
                }
            }

            const updatedStatus = newStatus as Reservation['status'];

            // Optimistic update
            setReservations(prev => prev.map(r => r.id === id ? {
                ...r,
                status: updatedStatus,
                quoteDetail: r.quoteDetail ? { ...r.quoteDetail, status: updatedStatus as QuoteRequest['status'] } : r.quoteDetail,
            } : r));
            if (selectedReservation && selectedReservation.id === id) {
                setSelectedReservation(prev => prev ? {
                    ...prev,
                    status: updatedStatus,
                    quoteDetail: prev.quoteDetail ? { ...prev.quoteDetail, status: updatedStatus as QuoteRequest['status'] } : prev.quoteDetail,
                } : null);
            }

        } catch (error) {
            console.error('Failed to update status:', error);
            alert('상태 업데이트에 실패했습니다.');
        }
    };

    const handleDelete = async (id: string, type: string) => {
        if (!window.confirm('정말 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.')) return;

        try {
            if (type === 'quote') {
                await api.quotes.delete(id);
            } else {
                await api.reservations.delete(id);
            }

            alert('삭제되었습니다.');
            setReservations(prev => prev.filter(r => r.id !== id));
            if (selectedReservation?.id === id) closeReservation();

        } catch (error: any) {
            console.error('Error deleting item:', error);
            alert(`삭제 중 오류가 발생했습니다: ${error.message}`);
        }
    };


    useEffect(() => {
        fetchReservations();
    }, []);

    // Filter Logic
    // 견적 직접 만들기 → 견적 생성 후 상세 + 문서 편집기를 바로 연다
    const handleCreateQuote = async () => {
        const f = quoteForm;
        if (!f.name.trim()) { alert('고객 이름을 입력해 주세요.'); return; }
        if (f.startDate && f.endDate && f.endDate < f.startDate) { alert('도착일이 출발일보다 빠릅니다.'); return; }
        const people = Math.max(1, parseInt(f.people, 10) || 1);
        const channel = SOURCE_OPTIONS.find(o => o.v === f.source)?.l || f.source;
        setCreating(true);
        try {
            const res: any = await api.quotes.create({
                type: 'custom',
                name: f.name.trim(),
                email: f.email.trim() || null,
                phone: f.contact.trim() || null,
                destination: f.destination.trim() || null,
                headcount: `大人${people}名`,
                period: f.startDate && f.endDate ? `${f.startDate} 〜 ${f.endDate}` : (f.startDate || null),
                // 문의 경로는 예약 전환 때 예약의 「주문 경로」로 이어진다 (quoteConvert 참고)
                additional_request: [`[문의 경로: ${channel}]`, f.memo.trim()].filter(Boolean).join('\n'),
                status: 'processing',
            });
            const id = res?.id;
            if (id && (f.startDate || f.endDate)) {
                await api.quotes.update(id, { confirmed_start_date: f.startDate || null, confirmed_end_date: f.endDate || null });
            }
            setShowQuoteModal(false);
            setQuoteForm({ ...BLANK_QUOTE });
            if (id) { pendingOpenId.current = id; setAutoEditQuoteId(id); }
            fetchReservations();
        } catch (e: any) {
            console.error(e);
            alert(`견적 생성 실패: ${e?.message || e}`);
        } finally {
            setCreating(false);
        }
    };

    const handleCreateReservation = async () => {
        if (!addForm.customerName.trim()) { alert('고객명을 입력해 주세요.'); return; }
        // 처음부터 확정 · 결제 완료로 등록할 때도 확정 메일을 보낼지 묻는다
        const newStatus = addForm.status || 'pending_payment';
        const email = addForm.email.trim();
        const answer = shouldAskConfirmMail({
            before: {}, after: { status: newStatus }, email,
            lastDay: addForm.endDate || addForm.startDate, today: toDateKey(new Date()),
        }) ? await askConfirmMail({ customerName: addForm.customerName.trim(), email }) : 'skip';
        if (answer === 'cancel') return;
        setCreating(true);
        try {
            const total = Number(addForm.totalAmount) || 0;
            // 예약금 칸을 비우면 팀당 ¥20,000 (인원과 상관없이 — 총액이 더 적으면 총액)
            const deposit = String(addForm.deposit).trim() === '' ? groupDeposit(total) : Number(addForm.deposit) || 0;
            const created = await api.reservations.create({
                type: 'tour',
                product_name: addForm.productName.trim() || 'オーダーメイドツアー',
                customer_info: { name: addForm.customerName.trim(), email: addForm.email.trim(), phone: addForm.phone.trim() },
                total_people: Number(addForm.people) || 1,
                start_date: addForm.startDate || null,
                end_date: addForm.endDate || null,
                status: addForm.status || 'pending_payment',
                source: addForm.source,
                price_breakdown: { total, deposit, local: Math.max(0, total - deposit) },
                notes: addForm.notes.trim() || null,
            });
            const mail = answer === 'send' && created?.id ? await requestCustomerMail(created.id, 'confirm') : null;
            setShowAddModal(false);
            setAddForm({ ...BLANK_ADD });
            await fetchReservations();
            alert(`예약이 추가되었습니다.${mail ? `\n${mail.message}` : ''}`);
        } catch (e: any) {
            alert('추가 실패: ' + (e?.message || e));
        } finally {
            setCreating(false);
        }
    };

    /** 견적 행 → 메일에 넣을 내용 (저장된 값) */
    const quoteMailOf = (res: Reservation): QuoteMail => ({
        id: res.id,
        name: res.customerName,
        email: res.email || '',
        destination: res.productName.replace(' 맞춤 견적', ''),
        userId: res.userId,
        estimateUrl: res.quoteDetail?.estimateUrl || '',
        note: res.quoteDetail?.adminNote || '',
        totalAmount: Number(res.quoteDetail?.confirmed_price) || 0,
    });

    /** 발송 결과 반영 — 실패하면 상세를 닫지 않고 「다시 보내기」를 보여 준다 */
    const applySendResult = (id: string, result: QuoteSendResult) => {
        if (result.outcome === 'failed' && result.error) {
            setSelectedReservation(prev => (prev?.id === id && prev.quoteDetail ? {
                ...prev,
                status: (result.status || prev.status) as Reservation['status'],
                quoteDetail: {
                    ...prev.quoteDetail,
                    status: (result.status || prev.quoteDetail.status) as QuoteRequest['status'],
                    tracking: {
                        sentAt: null, firstViewedAt: null, lastViewedAt: null, viewCount: 0,
                        ...prev.quoteDetail.tracking,
                        sendFailedAt: new Date().toISOString(), sendError: result.error,
                    },
                },
            } : prev));
        } else if (result.outcome !== 'failed') {
            closeReservation();
        }
        fetchReservations();
        alert(result.message);
    };

    const [resendingId, setResendingId] = useState<string | null>(null);
    const handleResend = async (res: Reservation) => {
        if (resendingId || !confirm(`${res.customerName} 님(${res.email})에게 견적 메일을 다시 보낼까요?`)) return;
        setResendingId(res.id);
        applySendResult(res.id, await sendQuoteMail(quoteMailOf(res)));
        setResendingId(null);
    };

    // 견적 행의 열람 · 만료 · 중복 (맞춤견적 화면과 같은 규칙 — components/admin/quoteFollowUp.ts)
    const quoteFollowUps = useMemo(() => {
        const now = new Date();
        return new Map<string, FollowUp>(reservations
            .filter(r => r.type === 'quote' && r.quoteDetail)
            .map(r => [r.id, quoteFollowUp(r.quoteDetail as unknown as Record<string, unknown>, now)]));
    }, [reservations]);
    const quoteDup = useMemo(() => groupDuplicates(
        reservations.filter(r => r.type === 'quote'),
        r => {
            const q = (r.quoteDetail || {}) as unknown as Record<string, string | undefined>;
            return { id: r.id, email: r.email, phone: r.phone, createdAt: q.created_at ?? q.createdAt ?? null };
        },
    ), [reservations]);
    // 같은 고객의 중복 견적 합치기 (맞춤견적 화면과 같은 창 · 같은 규칙)
    const mergeItems: MergeItem[] = mergeGroup === null ? [] : (quoteDup.groups.get(mergeGroup) || [])
        .map(id => reservations.find(r => r.id === id))
        .filter((r): r is Reservation => !!r)
        .map((r) => ({
            id: r.id,
            title: [r.customerName, r.quoteDetail?.destination].filter(Boolean).join(' · '),
            meta: [r.email, r.phone, r.bookedAt ? `접수 ${r.bookedAt}` : ''].filter(Boolean).join(' · '),
            excerpt: [r.headcount, r.date].filter(Boolean).join(' · ') + (r.quoteDetail?.additionalRequest ? ` — ${r.quoteDetail.additionalRequest}` : ''),
            statusLabel: getWorkflowMeta(r).label,
            // 고객에게 보낸 견적은 지우면 링크가 죽는다 (서버 MERGEABLE_STATUSES 와 같음)
            removable: ['new', 'pending', 'processing'].includes(r.status || 'pending'),
        }));
    const handleMerge = async (keepId: string, removeIds: string[]) => {
        try {
            await api.quotes.merge(keepId, removeIds);
            await fetchReservations();
            return true;
        } catch (error) {
            alert(`합치지 못했습니다: ${error instanceof Error ? error.message : String(error)}`);
            return false;
        }
    };

    const filteredReservations = useMemo(() => {
        const normalizedSearch = searchTerm.trim().toLowerCase();
        const list = reservations.filter(res => {
            const haystack = [
                res.reservationNumber,
                res.customerName,
                res.email,
                res.phone,
                res.productName,
                res.country,
                res.headcount,
            ].filter(Boolean).join(' ').toLowerCase();

            const searchKey = numberKey(normalizedSearch);
            const matchesSearch = !normalizedSearch || haystack.includes(normalizedSearch) ||
                (!!searchKey && [res.reservationNumber, res.quoteNumber, res.id.slice(0, 8)].some(n => !!n && numberKey(String(n)) === searchKey));
            const matchesStatus = filterStatus === '전체 상태' ||
                (filterStatus === '입금 대기' && res.status === 'pending_payment') ||
                (filterStatus === '결제 완료' && res.status === 'paid') ||
                (filterStatus === '예약 확정' && res.status === 'confirmed') ||
                (filterStatus === '여행 완료' && res.status === 'completed') ||
                (filterStatus === '취소됨' && res.status === 'cancelled') ||
                (filterStatus === '신규 견적' && isNewStatus(res.status)) ||
                (filterStatus === '견적 작성 중' && res.status === 'processing') ||
                (filterStatus === '견적 발송 완료' && res.status === 'answered') ||
                (filterStatus === '예약 요청' && res.status === 'reservation_requested');
            const matchesType = filterType === '전체 유형' ||
                (filterType === '맞춤 견적' && (res.type === 'quote' || res.type === 'custom')) ||
                (filterType === '일반 상품' && res.type !== 'quote' && res.type !== 'custom');
            const matchesPayment = filterPayment === '전체 결제' ||
                (filterPayment === '예약금 미입금' && res.depositStatus !== 'paid') ||
                (filterPayment === '예약금 입금' && res.depositStatus === 'paid') ||
                (filterPayment === '잔금 미입금' && res.balanceStatus !== 'paid') ||
                (filterPayment === '잔금 입금' && res.balanceStatus === 'paid');
            const matchesDeparture = !filterDeparture || res.startDate === filterDeparture;
            const matchesSource = filterSource === '전체 경로' || (res.source || '') === filterSource;

            return matchesSearch && matchesStatus && matchesType && matchesPayment && matchesDeparture && matchesSource && (!view || inView(res, view));
        });
        // 정렬: 접수 최신순(기본) · 출발일 빠른 순 · 출발일 늦은 순 — 출발일이 없는 건은 늘 맨 뒤
        if (sortKey === 'booked_desc') return list.sort((a, b) => (b.bookedAtMs || 0) - (a.bookedAtMs || 0));
        const dep = (r: Reservation) => r.departureMs || toTime(r.startDate);
        return list.sort((a, b) => {
            const da = dep(a), db = dep(b);
            if (!da || !db) return (db ? 1 : 0) - (da ? 1 : 0);
            return sortKey === 'departure_asc' ? da - db : db - da;
        });
    }, [searchTerm, filterStatus, filterPayment, filterType, filterDeparture, filterSource, reservations, sortKey, view]);

    // Pagination Logic
    const totalPages = Math.ceil(filteredReservations.length / itemsPerPage);
    const displayedReservations = filteredReservations.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    );

    const downloadConfirmedReservationsExcel = () => {
        const confirmedReservations = reservations
            .filter((r) => r.type !== 'quote' && r.status === 'confirmed')
            .sort((a: any, b: any) => toTime(a.startDate) - toTime(b.startDate));

        if (confirmedReservations.length === 0) {
            alert('예약 확정 상태의 주문이 없습니다.');
            return;
        }

        const esc = (s: any) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m] as string));
        const uniqueText = (items: any[]) => Array.from(new Set(items.map((item) => String(item || '').trim()).filter(Boolean))).join(', ');
        const normalizeName = (value: any) => String(value || '').replace(/\s+/g, '').toLowerCase();
        const formatFlight = (f: any, fallbackDate: string) => uniqueText([f?.date || fallbackDate, f?.time, f?.flight]);
        const productCategoryOf = (reservation: Reservation) => {
            const product = products.find((p) =>
                normalizeName(p.name) === normalizeName(reservation.productName)
                || normalizeName(reservation.productName).includes(normalizeName(p.name))
                || normalizeName(p.name).includes(normalizeName(reservation.productName))
            );
            return product?.category || '';
        };
        const toKoreanRegion = (value: any) => {
            const text = uniqueText(Array.isArray(value) ? value : [value]);
            if (!text) return '';
            const rules: Array<[RegExp, string]> = [
                [/central|중앙|中央|テレルジ|terelj|ub|울란바토르|ウランバートル|쳉헤르|ツェンヘル|미니사막|ミニ砂漠/i, '중앙몽골'],
                [/gobi|고비|ゴビ/i, '고비사막'],
                [/horse|승마|乗馬/i, '승마'],
                [/khuvsgul|huvsgul|홉스굴|フブスグル/i, '홉스굴'],
                [/trek|트레킹|トレッキング/i, '트레킹'],
                [/golf|골프|ゴルフ/i, '골프'],
            ];
            const mapped = rules.filter(([re]) => re.test(text)).map(([, label]) => label);
            return uniqueText(mapped) || text;
        };
        const translateDestinationKo = (value: any) => {
            let text = String(value || '').trim();
            if (!text) return '';
            const replacements: Array<[RegExp, string]> = [
                [/ウランバートル|Ulaanbaatar|UB/gi, '울란바토르'],
                [/テレルジ|Terelj/gi, '테렐지'],
                [/チンギスハーン国際空港|Chinggis Khaan International Airport/gi, '칭기스칸 국제공항'],
                [/ツェンヘル|Tsenkher|쳉헤르/gi, '쳉헤르'],
                [/ミニ砂漠|Elsen Tasarkhai|エルセンタサルハイ/gi, '미니사막'],
                [/カラコルム|Karakorum|Kharkhorin/gi, '카라코룸'],
                [/ホスタイ|Hustai/gi, '호스타이'],
                [/ゴビ|Gobi/gi, '고비사막'],
                [/ダランザドガド|Dalanzadgad/gi, '달란자드가드'],
                [/ヨリーンアム|Yolyn Am/gi, '욜링암'],
                [/バヤンザグ|Bayanzag/gi, '바얀작'],
                [/ホンゴル砂丘|Khongor/gi, '홍고르 사막'],
                [/フブスグル|Khuvsgul|Huvsgul/gi, '홉스굴'],
                [/乗馬|Horse Riding/gi, '승마'],
                [/市内観光/gi, '시내 관광'],
                [/到着/gi, '도착'],
                [/出発/gi, '출발'],
                [/観光/gi, '관광'],
                [/温泉/gi, '온천'],
            ];
            for (const [from, to] of replacements) text = text.replace(from, to);
            return text;
        };
        const tripDaysOf = (reservation: Reservation) => {
            const sd = String((reservation as any).startDate || '').slice(0, 10);
            const ed = String((reservation as any).endDate || '').slice(0, 10);
            if (sd && ed) {
                const nights = Math.round((new Date(`${ed}T00:00:00`).getTime() - new Date(`${sd}T00:00:00`).getTime()) / 86400000);
                if (!Number.isNaN(nights) && nights >= 0) return nights + 1;
            }
            const docDays = (reservation.documentContent?.days as any[] | undefined)?.length || 0;
            if (docDays > 0) return docDays;
            return Math.max((reservation.dailyAccommodations || []).length, 1);
        };
        const tripLengthOf = (reservation: Reservation) => {
            const sd = String((reservation as any).startDate || '').slice(0, 10);
            const ed = String((reservation as any).endDate || '').slice(0, 10);
            if (sd && ed) {
                const nights = Math.round((new Date(`${ed}T00:00:00`).getTime() - new Date(`${sd}T00:00:00`).getTime()) / 86400000);
                if (!Number.isNaN(nights) && nights >= 0) return `${nights}박 ${nights + 1}일`;
            }
            return reservation.date || '';
        };
        const dayContentOf = (reservation: Reservation, day: number) => {
            const days = (reservation.documentContent?.days as any[] | undefined) || [];
            return days.find((item: any) => Number(item?.day) === day) || days[day - 1] || {};
        };
        const defaultAccommodationOf = (reservation: Reservation, day: number) => {
            const dayContent = dayContentOf(reservation, day);
            const acc = dayContent?.accommodation;
            if (!acc) return null;
            if (typeof acc === 'string') return { name: acc };
            return acc;
        };
        const inferRegionOf = (reservation: Reservation) => {
            const q = reservation.quoteDetail as any;
            const days = (reservation.documentContent?.days as any[] | undefined) || [];
            const quoteRegions = [
                ...(Array.isArray(q?.destinations) ? q.destinations : []),
                ...(Array.isArray(q?.themes) ? q.themes : []),
                q?.region,
                q?.category,
                q?.destination,
            ];
            const category = productCategoryOf(reservation);
            if (category) return toKoreanRegion(category);
            const direct = toKoreanRegion([reservation.contractData?.region, reservation.contractData?.category, ...quoteRegions]);
            if (direct) return direct;
            const fromDays = uniqueText(days.map((day: any) => day?.region));
            if (fromDays) return toKoreanRegion(fromDays);
            const product = reservation.productName || '';
            return toKoreanRegion(uniqueText([
                /고비|ゴビ|gobi/i.test(product) && '고비사막',
                /승마|乗馬|horse/i.test(product) && '승마',
                /홉스굴|フブスグル|khuvsgul/i.test(product) && '홉스굴',
                /중앙|中央|テレルジ|terelj|쳉헤르|ツェンヘル/i.test(product) && '중앙몽골',
            ].filter(Boolean)));
        };

        const rows = confirmedReservations.flatMap((reservation) => {
            const startDate = String((reservation as any).startDate || '').slice(0, 10);
            const endDate = String((reservation as any).endDate || '').slice(0, 10);
            const arrivalFlight = formatFlight(reservation.contractData?.arrival, startDate);
            const departureFlight = formatFlight(reservation.contractData?.departure, endDate);
            const travelPeriod = startDate && endDate ? `${startDate} ~ ${endDate}` : (startDate || reservation.date || '');
            const peopleText = reservation.totalPeople ? `${reservation.totalPeople}명` : reservation.headcount;
            const roomCountDefault = reservation.totalPeople ? `${Math.max(1, Math.ceil(reservation.totalPeople / 2))}개` : '';
            const tripDays = tripDaysOf(reservation);
            // 숙박 박수 기준(출발일 제외). 박수를 넘는 일차에 저장된 배정이 있으면 유실 없이 포함.
            const storedMaxDay = Math.max(0, ...(reservation.dailyAccommodations || []).map((item) => Number(item.day) || 0));
            const stayNights = Math.max(tripDays > 1 ? tripDays - 1 : tripDays, storedMaxDay);
            const englishCustomerName = (reservation.contractData?.travelers || [])
                .map((t) => t?.passportName)
                .find(Boolean) || reservation.customerName || '';

            return Array.from({ length: stayNights }, (_, i) => {
                const day = i + 1;
                const dayContent = dayContentOf(reservation, day);
                const assigned = reservation.dailyAccommodations?.find((item) => item.day === day);
                const fallback = defaultAccommodationOf(reservation, day);
                const accommodation: any = assigned?.accommodation || fallback || {};
                return {
                    customerName: String(englishCustomerName).toUpperCase(),
                    arrivalFlight,
                    departureFlight,
                    people: peopleText || '',
                    scheduleLength: tripLengthOf(reservation),
                    travelRegion: inferRegionOf(reservation),
                    travelStartPeriod: travelPeriod,
                    day,
                    dayDestination: translateDestinationKo(uniqueText([dayContent.region, dayContent.title]) || `${day}일차`),
                    stayDate: addDaysKey(startDate, i),
                    hotelGrade: accommodation.type || '',
                    roomCount: roomCountDefault,
                    hotelName: accommodation.name || '',
                    hotelStatus: assigned ? '확정' : '미확정',
                };
            });
        });
        const headers: Array<[keyof typeof rows[number], string]> = [
            ['customerName', '고객명'],
            ['arrivalFlight', '도착일 / 항공편명 / 시간'],
            ['departureFlight', '출발일 / 항공편명 / 시간'],
            ['people', '인원수'],
            ['scheduleLength', '일정'],
            ['travelRegion', '여행지역'],
            ['travelStartPeriod', '여행시작기간'],
            ['day', '일차'],
            ['dayDestination', '일차별 여행지'],
            ['stayDate', '숙박일'],
            ['hotelGrade', '숙소등급'],
            ['roomCount', '방수'],
            ['hotelName', '호텔/숙소 이름'],
            ['hotelStatus', '숙소 확정 여부'],
        ];
        const tableRows = rows.map((row) => `<tr>${headers.map(([key]) => `<td>${esc(row[key])}</td>`).join('')}</tr>`).join('');
        const html = `<!doctype html><html><head><meta charset="utf-8">
        <style>
          table{border-collapse:collapse;font-family:Arial,'Malgun Gothic',sans-serif;font-size:11pt}
          th{background:#075E4E;color:#fff;font-weight:700;border:1px solid #074D41;padding:6px 8px;white-space:nowrap}
          td{border:1px solid #D1D3D8;padding:6px 8px;white-space:pre-wrap;vertical-align:top}
          .meta td{background:#F7F8FA;font-weight:700}
        </style></head><body>
          <table class="meta"><tr><td>예약 확정 숙소 수배 통합 시트</td><td>${confirmedReservations.length}건</td><td>${toDateKey(new Date())}</td></tr></table>
          <br>
          <table><thead><tr>${headers.map(([, label]) => `<th>${esc(label)}</th>`).join('')}</tr></thead><tbody>${tableRows}</tbody></table>
        </body></html>`;
        const blob = new Blob(['\ufeff', html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `예약확정_숙소수배_${toDateKey(new Date())}.xls`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    };

    const openRow = (res: Reservation) => {
        const isQuote = res.type === 'quote';
        const follow = quoteFollowUps.get(res.id);
        const next = getQuoteAction(res);
        const group = quoteDup.groupOf.get(res.id);
        const duplicates = group ? quoteDup.groups.get(group)?.length || 0 : 0;
        const action = follow?.sendFailed
            ? { label: resendingId === res.id ? '보내는 중…' : '다시 보내기', hint: '저장된 견적 그대로 고객에게 메일을 다시 보내요', strong: true, busy: resendingId !== null, run: () => void handleResend(res) }
            : {
                label: next.label, hint: next.description, strong: next.primary,
                run: () => { if (next.nextStatus) void handleStatusChange(res.id, next.nextStatus, res.type); else openReservation(res); },
            };
        return {
            id: res.id, no: reservationNoOf(res), typeLabel: typeLabelOf(res), customer: res.customerName, contact: res.phone || res.email || '연락처 미입력',
            product: productTextOf(res), people: peopleKo(res.headcount) || '인원 미정', dates: rangeOf(res), status: res.status, statusLabel: getWorkflowMeta(res).label,
            amount: amountOf(res), follow, duplicates, action,
            menu: [
                { label: isQuote ? '견적 열기' : '예약 열기', run: () => openReservation(res) },
                ...(!isQuote ? [
                    { label: '결제 보기', run: () => openReservation(res, 'pay') },
                    { label: '가이드와 숙소 배정', run: () => openReservation(res, 'assign') },
                ] : []),
                ...(follow?.active ? [{ label: '다시 알리는 메일 쓰기', run: () => setReminderFor(res) }] : []),
                ...(group && duplicates > 1 ? [{ label: `중복 견적 ${duplicates}건 합치기`, run: () => setMergeGroup(group) }] : []),
                { label: '삭제하기', danger: true, run: () => void handleDelete(res.id, res.type) },
            ],
            href: openHref(res.id), open: () => openReservation(res),
        };
    };
    const countOf = (stage: string) => reservations.filter((r) => (stage === 'new' ? isNewStatus(r.status) : r.status === stage)).length;
    const viewCount = (v: BookingView) => reservations.filter((r) => inView(r, v)).length;
    const pickStage = (value: string) => { setFilterStatus(value); setView(null); setCurrentPage(1); };
    const pickView = (v: BookingView | null) => { setView(v); setFilterStatus('전체 상태'); setCurrentPage(1); };
    const resetFilters = () => {
        setSearchTerm(''); setFilterStatus('전체 상태'); setFilterPayment('전체 결제'); setFilterType('전체 유형');
        setFilterSource('전체 경로'); setFilterDeparture(''); setSortKey('booked_desc'); setView(null); setCurrentPage(1);
    };
    const activeFilters = [filterType !== '전체 유형', filterPayment !== '전체 결제', filterSource !== '전체 경로', !!filterDeparture, sortKey !== 'booked_desc'].filter(Boolean).length;
    const linkText = s('padding:0;border:0;background:none;font-size:inherit;line-height:inherit;color:inherit;cursor:pointer;text-decoration:underline;text-underline-offset:3px;text-decoration-color:(gray-400)');

    return (
        <>
            {!selectedReservation && (
                <AdminLayout seed activePage="reservations" title="통합 예약 관리">
                    <section className="sdx-hero" style={s('padding:28px;flex-direction:column;gap:20px')}>
                        <div style={s('display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px')}>
                            <div>
                                <h1 style={s('font-size:32px;font-weight:bold;line-height:135%')}>통합 예약 관리</h1>
                                <p style={s('margin-top:2px;font-size:14px;line-height:150%;color:(gray-700)')}>
                                    <button type="button" style={linkText} onClick={() => pickView('soon')}>30일 안에 출발하는 투어 {viewCount('soon')}건</button>
                                    {' · '}<button type="button" style={linkText} onClick={() => pickView('contract_sent')}>계약서 발송 완료 {viewCount('contract_sent')}건</button>
                                </p>
                            </div>
                            <div style={s('display:flex;flex-wrap:wrap;align-items:center;gap:8px')}>
                                <IconButton icon="refresh" label="새로고침" disabled={loading} onClick={() => void fetchReservations()} />
                                <IconButton icon="download" label="엑셀 다운로드" onClick={downloadConfirmedReservationsExcel} />
                                <BoxButton variant="secondary" onClick={() => { setQuoteForm({ ...BLANK_QUOTE }); setShowQuoteModal(true); }}>견적 작성하기</BoxButton>
                                <BoxButton variant="primary" onClick={() => { setAddForm({ ...BLANK_ADD }); setShowAddModal(true); }}>예약 등록하기</BoxButton>
                            </div>
                        </div>
                        <div className="sdx-tiles">
                            {STAGE_CHIPS.filter((c) => c.icon).map((c) => (
                                <Tile
                                    key={c.value} icon={c.icon!} label={c.label} note="건" current={!view && filterStatus === c.value}
                                    value={loading && reservations.length === 0 ? '–' : c.status ? countOf(c.status) : reservations.length} onClick={() => pickStage(c.value)}
                                />
                            ))}
                        </div>
                        <div style={s('display:flex;flex-wrap:wrap;gap:8px 20px;font-size:13px')}>
                            {STAGE_CHIPS.filter((c) => !c.icon).map((c) => {
                                const on = !view && filterStatus === c.value;
                                return (
                                    <button key={c.value} type="button" aria-pressed={on} onClick={() => pickStage(c.value)} style={{ ...s('padding:2px 0;border:0;background:none;font-size:13px;cursor:pointer'), color: on ? 'var(--seed-scale-color-gray-900)' : 'var(--seed-scale-color-gray-700)', textDecoration: on ? 'underline' : undefined, textUnderlineOffset: 4 }}>
                                        {c.label} <b className="num">{countOf(c.status!)}</b>
                                    </button>
                                );
                            })}
                        </div>
                    </section>

                    <section className="sdx-panel" style={{ gap: 12 }}>
                        <div className={`sdx-filters${mFiltersOpen ? ' open' : ''}`}>
                            <TextField type="search" aria-label="예약번호, 고객명, 연락처, 상품명" placeholder="예약번호, 고객명, 연락처, 상품명" style={{ flex: '2 1 240px' }} value={searchTerm} onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }} />
                            <BoxButton className="sdx-m-only sdx-filter-toggle" aria-expanded={mFiltersOpen} onClick={() => setMFiltersOpen((v) => !v)}>필터{activeFilters > 0 ? ` ${activeFilters}` : ''}</BoxButton>
                            <SelectBox aria-label="유형" style={{ flex: '1 1 118px' }} value={filterType} onValue={(v) => { setFilterType(v); setCurrentPage(1); }}>
                                <option value="전체 유형">유형 전체</option><option value="일반 상품">일반상품</option><option value="맞춤 견적">맞춤견적</option>
                            </SelectBox>
                            <SelectBox aria-label="결제" style={{ flex: '1 1 118px' }} value={filterPayment} onValue={(v) => { setFilterPayment(v); setCurrentPage(1); }}>
                                <option value="전체 결제">결제 전체</option><option>예약금 미입금</option><option>예약금 입금</option><option>잔금 미입금</option><option>잔금 입금</option>
                            </SelectBox>
                            <SelectBox aria-label="경로" style={{ flex: '1 1 118px' }} value={filterSource} onValue={(v) => { setFilterSource(v); setCurrentPage(1); }}>
                                <option value="전체 경로">경로 전체</option>{SOURCE_OPTIONS.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}<option value="quote">견적 전환</option>
                            </SelectBox>
                            <SelectBox aria-label="정렬" style={{ flex: '1 1 130px' }} value={sortKey} onValue={(v) => { setSortKey(v as typeof sortKey); setCurrentPage(1); }}>
                                <option value="booked_desc">접수 최신순</option><option value="departure_asc">출발일 빠른 순</option><option value="departure_desc">출발일 늦은 순</option>
                            </SelectBox>
                            <TextField type="date" aria-label="투어일 선택" title="투어일 선택" className={filterDeparture ? '' : 'sdx-date-empty'} style={{ flex: '1 1 130px' }} value={filterDeparture} onChange={(e) => { setFilterDeparture(e.target.value); setCurrentPage(1); }} />
                            <BoxButton onClick={resetFilters}>초기화</BoxButton>
                        </div>
                        {view && (
                            <div style={s('padding:10px 14px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;border-radius:12px;background:(gray-50);font-size:14px')}>
                                <span><b>{BOOKING_VIEW_LABEL[view]}</b>만 보고 있어요</span>
                                <TextButton onClick={() => pickView(null)}>모두 보기</TextButton>
                            </div>
                        )}
                        {displayedReservations.length > 0
                            ? <BookingList rows={displayedReservations.map(openRow)} />
                            : <Empty>{loading ? '불러오는 중이에요' : '조건에 맞는 예약이 없어요'}</Empty>}
                        {filteredReservations.length > 0 && (
                            <div style={s('display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px')}>
                                <span style={s('font-size:13px;color:(gray-700)')}>{filteredReservations.length}건 중 <span className="num">{((currentPage - 1) * itemsPerPage) + 1}–{Math.min(currentPage * itemsPerPage, filteredReservations.length)}</span></span>
                                <div style={s('display:flex;align-items:center;gap:4px')}>
                                    <IconButton icon="left" label="이전 쪽" size={36} disabled={currentPage === 1} onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))} />
                                    {pageWindow(currentPage, totalPages).map((p) => (
                                        <button key={p} type="button" className="num sdx-pagebtn" aria-current={p === currentPage ? 'page' : undefined} onClick={() => setCurrentPage(p)}>{p}</button>
                                    ))}
                                    <IconButton icon="right" label="다음 쪽" size={36} disabled={currentPage >= totalPages} onClick={() => setCurrentPage((p) => Math.min(p + 1, Math.max(totalPages, 1)))} />
                                </div>
                            </div>
                        )}
                    </section>
                </AdminLayout>
            )}

            {showAddModal && (
                <BookingNewSheet form={addForm} onChange={(patch) => setAddForm((f) => ({ ...f, ...patch }))} busy={creating} onClose={() => setShowAddModal(false)} onSubmit={handleCreateReservation} />
            )}
            {showQuoteModal && (
                <QuoteNewSheet form={quoteForm} onChange={(patch) => setQuoteForm((f) => ({ ...f, ...patch }))} busy={creating} onClose={() => setShowQuoteModal(false)} onSubmit={handleCreateQuote} />
            )}
            {reminderFor?.quoteDetail && quoteFollowUps.get(reminderFor.id) && (
                <ReminderModal quote={reminderFor.quoteDetail as unknown as QuoteLike} follow={quoteFollowUps.get(reminderFor.id)!} onClose={() => setReminderFor(null)} />
            )}
            {mergeGroup !== null && mergeItems.length > 1 && (
                <MergeModal
                    noun="견적" items={mergeItems}
                    keepNote="지운 견적의 요청 내용은 남긴 견적의 상세 화면 「합친 요청」에 남습니다(고객에게는 보이지 않음)."
                    onClose={() => setMergeGroup(null)} onMerge={handleMerge}
                />
            )}

            {confirmMailModal}
            {selectedReservation && selectedReservation.type !== 'quote' && (
                <ReservationDetailModal
                    key={selectedReservation.id}
                    reservation={selectedReservation}
                    initialTab={detailTab}
                    onClose={closeReservation}
                    onUpdate={handleUpdateReservation}
                    onHistory={applyHistory}
                />
            )}
            {selectedReservation && selectedReservation.type === 'quote' && selectedReservation.quoteDetail && (
                <QuoteDetailModal
                    key={selectedReservation.id}
                    activePage="reservations"
                    pageTitle="통합 예약 관리"
                    request={selectedReservation.quoteDetail}
                    initialEditorOpen={autoEditQuoteId === selectedReservation.id}
                    onClose={closeReservation}
                    onUpdateQuote={async (id, updates) => {
                        try {
                            await api.quotes.update(id, {
                                destination: updates.destination,
                                headcount: updates.headcount,
                                period: updates.period,
                                budget: updates.budget,
                                travel_types: updates.travelTypes,
                                accommodations: updates.accommodations,
                                vehicle: updates.vehicle,
                                confirmed_price: updates.confirmed_price,
                                confirmed_start_date: updates.confirmed_start_date,
                                confirmed_end_date: updates.confirmed_end_date,
                                deposit: updates.deposit,
                                itinerary_template_id: updates.itineraryTemplateId,
                                document_content: updates.documentContent,
                                updated_at: new Date().toISOString()
                            });
                            // 열려 있는 상세 · 전환 창도 방금 저장한 값으로 — 옛 금액으로 예약이 만들어지지 않게
                            const saved = Object.fromEntries(Object.entries(updates).filter(([, v]) => v !== undefined)) as Partial<QuoteRequest>;
                            setSelectedReservation((prev) => (prev?.id === id && prev.quoteDetail ? {
                                ...prev,
                                ...(saved.destination !== undefined ? { productName: `${saved.destination || 'モンゴル'} 맞춤 견적` } : {}),
                                quoteDetail: {
                                    ...prev.quoteDetail, ...saved,
                                    ...('documentContent' in saved ? { document_content: saved.documentContent } : {}),
                                },
                            } : prev));
                            fetchReservations();
                            return true;
                        } catch (e) {
                            console.error(e);
                            alert('견적 수정 실패');
                            return false;
                        }
                    }}
                    onSendEstimate={async (url, note, priceDetail, confirmedStartDate, confirmedEndDate, itineraryTemplateId, byHand) => {
                        try {
                            const result = await saveAndSendQuote(quoteMailOf(selectedReservation), {
                                url, note, totalAmount: priceDetail.totalAmount, deposit: priceDetail.deposit,
                                startDate: confirmedStartDate, endDate: confirmedEndDate, itineraryTemplateId,
                            }, byHand);
                            applySendResult(selectedReservation.id, result);
                        } catch (e) {
                            console.error(e);
                            alert('견적을 저장하지 못해 보내지 않았습니다. 잠시 후 다시 시도해 주세요.');
                        }
                    }}
                    onOpenConvert={() => {
                        if (selectedReservation.quoteDetail) {
                            setConvertTarget(selectedReservation.quoteDetail);
                        }
                    }}
                />
            )}
            {convertTarget && (
                <ConvertSelectionModal
                    request={convertTarget}
                    onClose={() => setConvertTarget(null)}
                    onConvert={async (data) => {
                        try {
                            // 1. 예약 생성 — 견적 문서(일정·사진·새 견적서 항목)를 그대로 확정일정표로 넘긴다
                            const created: any = await api.reservations.create(buildReservationFromQuote(convertTarget, data));

                            // 2. 견적 상태 → converted (확정 금액·날짜도 함께 기록)
                            await api.quotes.update(convertTarget.id, {
                                status: 'converted',
                                confirmed_price: data.totalAmount,
                                deposit: data.deposit,
                                confirmed_start_date: data.startDate,
                                confirmed_end_date: data.endDate,
                                updated_at: new Date().toISOString()
                            });

                            alert(`예약 ${created?.reservationNumber || ''} 생성 완료!\n견적서 일정·사진이 확정일정표로 그대로 옮겨졌습니다.\n새 예약을 열어 드릴게요 — 「문서와 고객 발송」에서 확인 후 보내면 됩니다.`);

                            setConvertTarget(null);
                            setSelectedReservation(null);
                            if (created?.id) pendingOpenId.current = created.id;
                            fetchReservations();

                        } catch (e: any) {
                            console.error(e);
                            alert(`예약 생성 실패: ${e.message}`);
                        }
                    }}
                />
            )}
        </>
    );
};
