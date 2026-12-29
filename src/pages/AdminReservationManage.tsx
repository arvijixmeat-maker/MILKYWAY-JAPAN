import React, { useState, useMemo, useEffect, useRef } from 'react';
import { CalendarDays, Check, ChevronLeft, ChevronRight, Download, FilePen, Plus, ReceiptText, RefreshCw, Search, SlidersHorizontal, Trash2, Users } from 'lucide-react';
import { Button, ChipFilter, EmptyState, Modal, STATUS_META, toneClass } from '../components/admin/ui';
import { AdminLayout } from '../components/admin/AdminLayout';
import { GuideLinkButton, GuideLinkChip, guideLinkEventText, noticeArrival, type GuideLinkEvent, type GuideLinkView } from '../components/admin/GuideLinkButton';
import { Icon } from '../components/admin/console/Icon';
import { api } from '../lib/api';
import {
    JLPT_FILTERS, ROLE_FILTERS, guideProfileOf, guideTagKo, passesJlpt, passesRole, vehicleTextKo,
    type JlptFilter, type RoleFilter,
} from '../lib/guideProfile';
import { DEPOSIT_PER_GROUP, groupDeposit } from '../constants/company';
import { type QuoteRequest, ConvertSelectionModal, QuoteDetailModal } from '../components/admin/QuoteModals';
import { buildReservationFromQuote } from '../components/admin/quoteConvert';
import { groupDuplicates, quoteFollowUp, type FollowUp } from '../components/admin/quoteFollowUp';
import { FollowUpBadges } from '../components/admin/QuoteFollowUpParts';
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

const SOURCE_OPTIONS: Array<{ v: string; l: string }> = [
    { v: 'instagram', l: '인스타그램' },
    { v: 'facebook', l: '페이스북' },
    { v: 'line', l: 'LINE' },
    { v: 'email', l: '메일' },
    { v: 'phone', l: '전화' },
    { v: 'website', l: '홈페이지' },
    { v: 'visit', l: '직접방문' },
    { v: 'other', l: '기타' },
];
const sourceLabel = (s?: string) => SOURCE_OPTIONS.find(o => o.v === s)?.l || (s === 'quote' ? '견적 전환' : (s || ''));
const sourceColor = (_s?: string): { bg: string; fg: string } => ({ bg: 'var(--mw-gray-100)', fg: 'var(--mw-gray-800)' });
const BLANK_ADD = { customerName: '', phone: '', email: '', source: 'line', productName: '', startDate: '', endDate: '', people: '1', totalAmount: '', deposit: '', status: 'pending_payment', notes: '' };
// 견적 직접 만들기 (인스타·페이스북·메일 문의)
const BLANK_QUOTE = { name: '', source: 'instagram', contact: '', email: '', destination: '', people: '2', startDate: '', endDate: '', memo: '' };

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

    switch (reservation.status) {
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
        return quoteWorkflowMeta[reservation.status] || {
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
        label: '예약 관리',
        hint: '상세 확인',
        icon: 'assignment',
    };
};

// status → design-system badge tone (b-*) for the new admin console look
// 톤은 관리자 UI 키트의 상태표(ui/status.ts) 하나를 따른다.
const STATUS_TONE: Record<string, string> = Object.fromEntries(
    Object.entries(STATUS_META).map(([key, meta]) => [key, toneClass(meta.tone)]),
);

/** 목록 위 단계 칩 — value 는 예전 상태 필터 값 그대로 */
const STAGE_CHIPS: { value: string; label: string; status?: string }[] = [
    { value: '전체 상태', label: '전체' },
    { value: '신규 견적', label: '신규 요청', status: 'new' },
    { value: '견적 작성 중', label: '견적 작성 중', status: 'processing' },
    { value: '견적 발송 완료', label: '견적 발송 완료', status: 'answered' },
    { value: '예약 요청', label: '예약 요청', status: 'reservation_requested' },
    { value: '입금 대기', label: '입금 대기', status: 'pending_payment' },
    { value: '결제 완료', label: '결제 완료', status: 'paid' },
    { value: '예약 확정', label: '예약 확정', status: 'confirmed' },
    { value: '여행 완료', label: '여행 완료', status: 'completed' },
    { value: '취소됨', label: '취소됨', status: 'cancelled' },
];
const reservationNoOf = (res: Reservation) => res.reservationNumber || res.quoteNumber || `#${res.id.slice(0, 8).toUpperCase()}`;
const typeLabelOf = (res: Reservation) => (res.type === 'quote' ? '맞춤견적' : res.type === 'custom' ? '맞춤예약' : '일반상품');
const amountOf = (res: Reservation) => (typeof res.totalAmount === 'number' && !isNaN(res.totalAmount) && res.totalAmount > 0 ? `¥${res.totalAmount.toLocaleString()}` : '–');
/** 지금 쪽 둘레로 최대 다섯 쪽 번호 */
const pageWindow = (current: number, total: number): number[] => {
    const last = Math.max(total, 1);
    const start = Math.max(1, Math.min(current - 2, last - 4));
    return Array.from({ length: Math.min(5, last) }, (_, i) => start + i);
};

// 「곧 출발하는 투어」에 노출할 확정 상태 — 입금 대기(pending_payment)는 제외한다.
const CONFIRMED_TOUR_STATUSES = new Set(['confirmed', 'paid']);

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
const BOOKING_STATUS_KO: Record<string, { label: string; bg: string; fg: string }> = {
    'Илгээгээгүй': { label: '수배 미발송', bg: 'var(--mw-gray-100)', fg: 'var(--mw-gray-800)' },
    'Имэйл илгээсэн': { label: '메일 발송됨', bg: 'var(--mw-accent-soft)', fg: 'var(--mw-accent)' },
    'Хариу ирсэн': { label: '회신 수신', bg: 'var(--mw-warn-soft)', fg: 'var(--mw-accent)' },
    'Баталгаажсан': { label: '수배 확정', bg: 'var(--mw-accent)', fg: 'var(--mw-on-dark)' },
};

const StatusDropdown = ({ status, onChange }: { status: string, onChange: (s: Reservation['status']) => void }) => {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = React.useRef<HTMLDivElement>(null);

    React.useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const labels = STATUS_LABELS;

    const statusKey = status as keyof typeof labels;
    const tone = STATUS_TONE[status] || 'b-gray';

    const handleSelect = (newStatus: Reservation['status']) => {
        onChange(newStatus);
        setIsOpen(false);
    };

    return (
        <div className="statusdd" ref={dropdownRef}>
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className={`badge statusdd-btn ${tone}`}
            >
                <span className={`sd-dot ${tone}`} />
                <span>{labels[statusKey] || status}</span>
                <Icon name={isOpen ? 'expand_less' : 'expand_more'} style={{ fontSize: 16, opacity: 0.7 }} />
            </button>

            {isOpen && (
                <div className="statusdd-menu">
                    {(Object.keys(labels) as Array<keyof typeof labels>).map((key) => (
                        <button
                            key={key}
                            type="button"
                            onClick={() => handleSelect(key)}
                            className={`statusdd-item${status === key ? ' on' : ''}`}
                        >
                            <span className={`sd-dot ${STATUS_TONE[key] || 'b-gray'}`} />
                            <span style={{ flex: 1 }}>{labels[key]}</span>
                            {status === key && <Icon name="check" style={{ fontSize: 14 }} />}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

const ReservationDetailModal = ({ reservation, onClose, onUpdate: saveReservation, onHistory, products = [] }: {
    reservation: Reservation | null, onClose: () => void,
    /** false = 확정 메일 창을 닫아 저장하지 않음 */
    onUpdate: (updated: Reservation) => Promise<boolean>,
    /** 서버가 덧붙인 처리 이력을 화면에 반영 */
    onHistory: (id: string, history: HistoryEntry[]) => void,
    products?: ProductSummary[],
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
    const [memoFocused, setMemoFocused] = useState(false);
    const [copiedDocId, setCopiedDocId] = useState<string | null>(null);
    const [templatesList, setTemplatesList] = useState<any[]>([]);
    const [sendingItinerary, setSendingItinerary] = useState(false);
    const [sendingContract, setSendingContract] = useState(false);
    const [sendingAllDocs, setSendingAllDocs] = useState(false);
    const [docEditorOpen, setDocEditorOpen] = useState(false);
    const [activeDocument, setActiveDocument] = useState<'itinerary' | 'contract'>('itinerary');
    // Trip.com식 원페이지: 탭 대신 섹션 앵커 스크롤
    const [activeSec, setActiveSec] = useState<'info' | 'pay' | 'assign' | 'log'>('info');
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
    const bodyRef = useRef<HTMLDivElement | null>(null);
    const scrollToSec = (id: 'info' | 'pay' | 'assign' | 'log') => {
        setActiveSec(id);
        bodyRef.current?.querySelector(`#sec-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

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
    const toggleTotalStatus = () => {
        // Master toggle logic
        // If currently paid -> switch to pending (unpaid)
        // If currently not paid -> switch to paid AND mark all sub-payments as paid
        const isCurrentlyPaid = editForm.status === 'paid';

        const newStatus: Reservation['status'] = isCurrentlyPaid ? 'pending_payment' : 'paid';


        const updated = {
            ...editForm,
            status: newStatus,
            depositStatus: isCurrentlyPaid ? editForm.depositStatus : 'paid',
            balanceStatus: isCurrentlyPaid ? editForm.balanceStatus : 'paid'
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
        const updated = { ...editForm, depositStatus: newStatus };
        setEditForm(updated);
        // Check if full payment is complete? Optional feature.
        if (!isEditing) onUpdate(updated);
    };

    const toggleBalanceStatus = () => {
        const newStatus: 'paid' | 'unpaid' = editForm.balanceStatus === 'paid' ? 'unpaid' : 'paid';
        const updated = { ...editForm, balanceStatus: newStatus };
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
    const getInitials = (name: string) => (name || '?').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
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
        const url = kind === 'contract' ? contractUrl : itineraryUrl;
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
        if (kind === 'guide') { scrollToSec('assign'); alert('「고객에게 알림 발송」을 눌러 다시 보내 주세요.'); return; }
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

    const operationSteps = [
        {
            title: '예약 접수',
            description: '주문 내용 확인 및 고객 정보 확보',
            icon: 'assignment_turned_in',
            done: true,
            actionLabel: '상세 확인',
            onAction: undefined as (() => void) | undefined,
        },
        {
            title: '결제 확인',
            description: editForm.depositStatus === 'paid' ? '예약금 입금 확인 완료' : '예약금 입금 확인 필요',
            icon: 'payments',
            done: editForm.depositStatus === 'paid',
            actionLabel: editForm.depositStatus === 'paid' ? '완료' : '입금 확인',
            onAction: editForm.depositStatus === 'paid' ? () => scrollToSec('pay') : () => { scrollToSec('pay'); toggleDepositStatus(); },
        },
        {
            title: '일정표',
            description: itinerarySent ? '고객 발송 완료' : itineraryReady ? `${selectedTemplate?.name || (reservation.documentContent ? '작성된 문서' : '선택한 템플릿')} 발송 가능` : '템플릿 선택 또는 문서 작성 필요',
            icon: 'map',
            done: itinerarySent,
            actionLabel: itineraryReady ? '문서 확인' : '일정표 작성',
            onAction: () => setActiveDocument('itinerary'),
        },
        {
            title: '계약서',
            description: contractSubmitted ? '고객 작성 완료' : contractSent ? '발송했지만 고객이 아직 작성하지 않았어요' : '발송하면 고객이 직접 작성',
            icon: 'description',
            done: contractSubmitted,
            actionLabel: contractReady ? '문서 확인' : '이메일 없음',
            onAction: () => setActiveDocument('contract'),
        },
        {
            title: '현지 안내',
            description: guideReady ? '가이드/숙소 안내 가능' : '가이드와 숙소 배정 필요',
            icon: 'support_agent',
            done: !!reservation.areAssignmentsVisibleToUser,
            actionLabel: guideReady ? '안내문 복사' : '가이드 배정',
            onAction: guideReady ? () => copyCustomerMessage('final') : () => { scrollToSec('assign'); setShowGuideModal(true); },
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
        setMemoFocused(false);
    };

    const deleteMemo = (ts: string) => {
        const updated = {
            ...reservation,
            history: (reservation.history || []).filter((h: any) => h.timestamp !== ts)
        };
        onUpdate(updated);
    };

    const timelineIcon: Record<string, string> = {
        created: 'add_circle',
        email: 'mail',
        note: 'sticky_note_2',
        call: 'call',
        modification: 'edit_note',
        payment: 'payments',
        document_added: 'description',
        assignment: 'assignment_ind',
        guide_link: 'smartphone',
    };

    // Trip.com식 섹션 앵커 (탭 대신 원페이지 스크롤)
    const SECTION_ANCHORS: Array<{ id: 'info' | 'pay' | 'assign' | 'log'; label: string }> = [
        { id: 'info', label: '주문 정보' },
        { id: 'pay', label: '결제' },
        { id: 'assign', label: '가이드·숙소' },
        { id: 'log', label: '메모·이력' },
    ];

    // NEXT 바 — 운영 단계 중 첫 미완료 1개만 제시 (개요 탭의 5단계 카드 그리드 대체)
    const doneCount = operationSteps.filter(s => s.done).length;
    // 여행 완료 — 귀국 다음 날부터 버튼이 「다음 할 일」 맨 앞에 (취소된 예약 · 견적은 없음)
    if (reservation.type !== 'quote' && editForm.status !== 'cancelled') {
        const ended = tripEndedOf(reservation);
        const done = editForm.status === 'completed';
        const complete = () => { const next = { ...editForm, status: 'completed' as Reservation['status'] }; setEditForm(next); if (!isEditing) onUpdate(next); };
        operationSteps.push({
            title: '여행 완료',
            description: done ? '여행 완료 처리됨' : ended ? '귀국했어요 — 여행 완료로 바꿔 주세요' : '귀국 다음 날부터 바꿀 수 있어요',
            icon: 'task_alt',
            done,
            actionLabel: ended ? '완료로 바꾸기' : '귀국 후',
            onAction: ended && !done ? complete : undefined,
        });
    }
    const completeStep = operationSteps.find(s => s.title === '여행 완료');
    const nextStep = completeStep && !completeStep.done && completeStep.onAction ? completeStep : operationSteps.find(s => !s.done);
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

    // 예약된 상품의 대표 이미지.
    // 1순위: 예약에 저장된 상품 ID 정확 매칭 (신규 예약부터 저장됨).
    // 2순위(과거 예약): 상품명이 '유일하게' 정확히 일치할 때만 —
    //   동명 상품(예: 銀河の大自然満喫ツアー 4일/5일)이 있으면 추측하지 않고 이미지 생략.
    // 수동 예약(자유 입력 상품명)은 대부분 미매칭 → 이미지 없이 기존 그대로.
    const productImage = (() => {
        let p = reservation.productId ? products.find(x => x.id === reservation.productId) : undefined;
        if (!p) {
            const norm = (v: any) => String(v || '').replace(/\s+/g, '').toLowerCase();
            const rn = norm(reservation.productName);
            if (rn) {
                const exact = products.filter(x => norm(x.name) === rn);
                if (exact.length === 1) p = exact[0];
            }
        }
        if (!p) return undefined;
        let imgs: any = p.mainImages;
        if (typeof imgs === 'string') { try { imgs = JSON.parse(imgs || '[]'); } catch { imgs = []; } }
        return p.thumbnail || (Array.isArray(imgs) && imgs.length ? imgs[0] : undefined);
    })();

    return (<>
        <div className="drawer-scrim reservation-workspace-scrim" onClick={onClose}>
            <div className="drawer reservation-workspace tcom" onClick={e => e.stopPropagation()}>

                {/* Header */}
                <div className="drawer-head">
                    {productImage && (
                        <img src={productImage} alt={reservation.productName} loading="lazy"
                            style={{ width: 52, height: 52, flex: 'none', borderRadius: 8, objectFit: 'cover', border: '1px solid var(--mw-gray-200)' }} />
                    )}
                    <div style={{ minWidth: 0, flex: 1 }}>
                        <div className="row" style={{ gap: 8, marginBottom: 5, flexWrap: 'wrap' }}>
                            <span className={`tag-type ${reservation.type !== 'quote' ? 'reservation' : 'quote'}`}>
                                {reservation.type !== 'quote' ? '일반상품' : '맞춤견적'}
                            </span>
                            <span className="cell-mono" style={{ fontSize: 13 }}>{reservationNoOf(reservation)}</span>
                        </div>
                        <div className="page-title" style={{ fontSize: 18, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{reservation.productName}</div>
                    </div>
                    <StatusDropdown
                        status={editForm.status}
                        onChange={(s) => { setEditForm({ ...editForm, status: s }); if (!isEditing) onUpdate({ ...editForm, status: s }); }}
                    />
                    <button className="icon-btn" style={{ width: 36, height: 36 }} onClick={onClose}><Icon name="close" /></button>
                </div>

                {/* NEXT — 다음 할 일 1개 + 진행 점 스텝퍼 (개요의 5단계 카드 대체) */}
                <div className={`next-bar${nextStep ? '' : ' all-done'}`}>
                    <span className="nb-label">{nextStep ? '다음 할 일' : '처리 완료'}</span>
                    {nextStep ? (
                        <>
                            <button className="btn btn-sm btn-ink" onClick={nextStep.onAction} disabled={!nextStep.onAction}>
                                <Icon name={nextStep.icon} />{nextStep.title} · {nextStep.actionLabel}
                            </button>
                            <span className="nb-desc">{nextStep.description}</span>
                        </>
                    ) : (
                        <span className="row" style={{ gap: 6, fontSize: 13, fontWeight: 700, color: 'var(--mrt-green)' }}>
                            <Icon name="check_circle" fill />모든 운영 단계가 완료되었습니다
                        </span>
                    )}
                    <span className="step-dots">
                        {operationSteps.map((s) => <span key={s.title} className={`sd${s.done ? ' on' : ''}`} title={`${s.title} — ${s.description}`} />)}
                        <span className="sd-n">{doneCount}/{operationSteps.length}</span>
                    </span>
                </div>

                {/* 섹션 앵커 — Trip.com식 원페이지 내비게이션 */}
                <div className="tc-anchors">
                    {SECTION_ANCHORS.map(a => (
                        <button key={a.id} type="button" className={activeSec === a.id ? 'active' : ''} onClick={() => scrollToSec(a.id)}>
                            {a.label}
                            {a.id === 'log' && memos.length > 0 && <span className="dtab-ct">{memos.length}</span>}
                        </button>
                    ))}
                </div>

                <div className="reservation-workspace-main">
                {/* Body */}
                <div className="drawer-body reservation-workspace-body" ref={bodyRef}>
                    <div className="stack" style={{ gap: 18 }}>
                    <section id="sec-info" style={{ scrollMarginTop: 8 }}>
                        {/* 주문 정보 — 여행/예약자 */}
                        <div className="grid-2" style={{ gridTemplateColumns: '1fr 1fr', gap: 14, alignItems: 'stretch' }}>
                            <div className="card">
                                <div className="card-head"><Icon name="flight_takeoff" style={{ color: 'var(--mrt-gray-600)' }} /><h2>여행 정보</h2></div>
                                <div className="card-pad" style={{ paddingTop: 14 }}>
                                    <div className="kv"><span>여행 기간</span><b>{reservation.date}</b></div>
                                    <div className="kv">
                                        <span>인원</span>
                                        {isEditing ? (
                                            <span className="row" style={{ gap: 4 }}>
                                                <input
                                                    type="number"
                                                    value={editForm.totalPeople || ''}
                                                    onChange={(e) => setEditForm(prev => prev ? ({ ...prev, totalPeople: parseInt(e.target.value) || 0, headcount: `${e.target.value}명` }) : null)}
                                                    className="inp"
                                                    style={{ width: 72, height: 32 }}
                                                />
                                                <span className="cell-muted" style={{ fontSize: 12 }}>명</span>
                                            </span>
                                        ) : (
                                            <b>{reservation.headcount}</b>
                                        )}
                                    </div>
                                    <div className="kv"><span>접수일</span><b>{reservation.bookedAt}</b></div>
                                    <div className="kv" style={{ borderBottom: 'none' }}><span>상품</span><b style={{ textAlign: 'right', whiteSpace: 'normal' }}>{reservation.productName}</b></div>
                                </div>
                            </div>
                            <div className="card">
                                <div className="card-head"><Icon name="person" style={{ color: 'var(--mrt-gray-600)' }} /><h2>예약자 정보</h2></div>
                                <div className="card-pad" style={{ paddingTop: 14 }}>
                                    <div className="kv"><span>이름</span><b>{reservation.customerName}</b></div>
                                    <div className="kv"><span>연락처</span><b style={{ fontVariantNumeric: 'tabular-nums' }}>{reservation.phone || '—'}</b></div>
                                    <div className="kv" style={reservation.notes ? undefined : { borderBottom: 'none' }}><span>이메일</span><b style={{ textAlign: 'right' }}>{reservation.email || '—'}</b></div>
                                    {reservation.notes && (
                                        <div style={{ paddingTop: 12 }}>
                                            <span style={{ display: 'block', fontSize: 13, color: 'var(--text-tertiary)', fontWeight: 700, marginBottom: 6 }}>고객 메모 (영문 이름 · 요청)</span>
                                            <p style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 14, lineHeight: 1.6 }}>{reservation.notes}</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* 고객이 계약서에서 직접 작성·제출한 내용(여권·항공편·동의)을 이 페이지에 바로 표시 */}
                        {contractSubmitted && (
                            <div className="card" style={{ marginTop: 14 }}>
                                <div className="card-head">
                                    <Icon name="assignment_ind" style={{ color: 'var(--mrt-gray-600)' }} />
                                    <h2>고객 제출 정보</h2>
                                    <div style={{ flex: 1 }} />
                                    <button type="button" className="btn btn-sm btn-ghost" style={{ flex: 'none' }} onClick={copyBookingText} title="여행자·항공편 정보를 텍스트로 복사 (카톡·메일에 붙여넣기)">
                                        <Icon name={copiedDocId === 'booking' ? 'check' : 'content_copy'} />{copiedDocId === 'booking' ? '복사됨' : '복사'}
                                    </button>
                                    <button type="button" className="btn btn-sm btn-blue" style={{ flex: 'none' }} onClick={printBookingSheet} title="숙소 수배 의뢰서를 PDF로 저장·인쇄">
                                        <Icon name="picture_as_pdf" />수배서 PDF
                                    </button>
                                    <button type="button" className="btn btn-sm btn-ghost" style={{ flex: 'none' }} onClick={downloadBookingSheetExcel} title="일차별 숙소 수배 정보를 Excel 파일로 다운로드">
                                        <Icon name="table_view" />수배서 Excel
                                    </button>
                                    {contractAgreement?.agreed
                                        ? <span className="badge b-green" style={{ flex: 'none' }}>동의 완료{contractAgreement.agreedAt ? ` · ${contractAgreement.agreedAt.split('T')[0]}` : ''}</span>
                                        : <span className="badge b-amber" style={{ flex: 'none' }}>미동의</span>}
                                </div>
                                <div className="card-pad" style={{ paddingTop: 14 }}>
                                    {/* 항공편 — 송영 手配용, 가장 중요 */}
                                    <div className="grid-2" style={{ gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
                                        <div className="pay-cell">
                                            <div className="row" style={{ gap: 6, marginBottom: 6, color: 'var(--text-secondary)' }}>
                                                <Icon name="flight_land" /><span style={{ fontSize: 12.5, fontWeight: 700 }}>도착편 (몽골 도착)</span>
                                            </div>
                                            <div style={{ fontSize: 14, fontWeight: 700 }}>{fmtFlightLine(editForm.contractData?.arrival)}</div>
                                        </div>
                                        <div className="pay-cell">
                                            <div className="row" style={{ gap: 6, marginBottom: 6, color: 'var(--text-secondary)' }}>
                                                <Icon name="flight_takeoff" /><span style={{ fontSize: 12.5, fontWeight: 700 }}>출발편 (몽골 출발)</span>
                                            </div>
                                            <div style={{ fontSize: 14, fontWeight: 700 }}>{fmtFlightLine(editForm.contractData?.departure)}</div>
                                        </div>
                                    </div>

                                    {/* 여행자별 여권 정보 */}
                                    {contractTravelers.map((t, i) => (
                                        <div key={i} style={{ paddingTop: i ? 10 : 0, marginTop: i ? 10 : 0, borderTop: i ? '1px solid var(--mrt-gray-100)' : 'none' }}>
                                            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 4 }}>여행자 {i + 1}</div>
                                            <div className="kv"><span>여권 표기명</span><b style={{ textTransform: 'uppercase', textAlign: 'right' }}>{t.passportName || '—'}</b></div>
                                            <div className="kv"><span>이름</span><b style={{ textAlign: 'right' }}>{t.name || '—'}</b></div>
                                            <div className="kv"><span>생년월일 · 성별</span><b style={{ textAlign: 'right' }}>{[t.birthdate, t.gender].filter(Boolean).join(' · ') || '—'}</b></div>
                                            <div className="kv" style={{ borderBottom: 'none' }}><span>연락처</span><b style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{t.phone || '—'}</b></div>
                                        </div>
                                    ))}

                                    {contractAgreement?.agreed && (
                                        <div className="kv" style={{ borderBottom: 'none', borderTop: '1px solid var(--mrt-gray-100)', marginTop: 10, paddingTop: 10 }}>
                                            <span>전자 서명</span>
                                            <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                                                <b style={{ textAlign: 'right' }}>{contractAgreement.name || '—'}</b>
                                                {contractAgreement.signature && (
                                                    <img src={contractAgreement.signature} alt="고객 전자서명" style={{ height: 56, maxWidth: 220, objectFit: 'contain', border: '1px solid var(--mrt-gray-100)', borderRadius: 8, background: 'var(--mw-surface)' }} />
                                                )}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </section>

                    <section id="sec-pay" style={{ scrollMarginTop: 8 }}>
                    <div className="stack" style={{ gap: 14 }}>
                            {/* Payment with Progress Ring */}
                            <div className="card card-pad">
                                <div className="row" style={{ marginBottom: 16, gap: 16 }}>
                                    <div className="ring">
                                        <svg width="62" height="62" viewBox="0 0 62 62">
                                            <circle cx="31" cy="31" r="26" fill="none" stroke="var(--mrt-gray-100)" strokeWidth="6" />
                                            <circle cx="31" cy="31" r="26" fill="none" stroke="var(--mw-green-600)" strokeWidth="6" strokeLinecap="round"
                                                strokeDasharray={2 * Math.PI * 26}
                                                strokeDashoffset={2 * Math.PI * 26 * (1 - paidPercent / 100)}
                                                transform="rotate(-90 31 31)"
                                                style={{ transition: 'stroke-dashoffset 500ms cubic-bezier(0.16, 1, 0.3, 1)' }}
                                            />
                                        </svg>
                                        <span className="ring-n">{paidPercent}<small>%</small></span>
                                    </div>
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div className="cell-muted" style={{ fontSize: 12.5 }}>
                                            {paidPercent >= 100 ? '완납 완료' : `잔액 ¥${(editForm.totalAmount - paidAmount).toLocaleString()}`}
                                        </div>
                                        <div className="row" style={{ gap: 6, marginTop: 2 }}>
                                            {isEditing ? (
                                                <input
                                                    type="number"
                                                    value={editForm.totalAmount}
                                                    onChange={(e) => setEditForm({ ...editForm, totalAmount: Number(e.target.value), balance: Number(e.target.value) - editForm.deposit })}
                                                    className="inp"
                                                    style={{ width: 140, height: 36 }}
                                                />
                                            ) : (
                                                <>
                                                    <span className="cell-price" style={{ fontSize: 22 }}>¥{paidAmount.toLocaleString()}</span>
                                                    <span className="cell-muted" style={{ fontSize: 12 }}>/ ¥{(editForm.totalAmount || 0).toLocaleString()}</span>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                    <button
                                        onClick={toggleTotalStatus}
                                        className={`btn btn-sm ${editForm.status === 'paid' ? 'btn-blue' : 'btn-ghost'}`}
                                    >
                                        <Icon name="done_all" />
                                        {editForm.status === 'paid' ? '전액완납' : '완납 처리'}
                                    </button>
                                </div>
                                {/* Deposit + Balance cells */}
                                <div className="grid-2" style={{ gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                                    <div className={`pay-cell${editForm.depositStatus === 'paid' ? ' paid' : ''}`}>
                                        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                                            <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-secondary)' }}>예약금</span>
                                            <span className={`badge ${editForm.depositStatus === 'paid' ? 'b-green' : 'b-amber'}`}>
                                                {editForm.depositStatus === 'paid' ? '입금' : '미납'}
                                            </span>
                                        </div>
                                        {isEditing ? (
                                            <input
                                                type="number"
                                                value={editForm.deposit}
                                                onChange={(e) => setEditForm({ ...editForm, deposit: Number(e.target.value), balance: editForm.totalAmount - Number(e.target.value) })}
                                                className="inp"
                                                style={{ height: 36 }}
                                            />
                                        ) : (
                                            <div className="cell-price" style={{ fontSize: 16 }}>¥{(editForm.deposit || 0).toLocaleString()}</div>
                                        )}
                                        {editForm.depositStatus !== 'paid' && (
                                            <button onClick={toggleDepositStatus} className="btn btn-sm btn-blue" style={{ width: '100%', marginTop: 10 }}>
                                                <Icon name="check" />입금 확인
                                            </button>
                                        )}
                                        {editForm.depositStatus !== 'paid' && (
                                            <button onClick={copyPayPalLink} disabled={paypalBusy} className="btn btn-sm btn-ghost" style={{ width: '100%', marginTop: 6 }}
                                                title="예약금 PayPal 결제 링크를 복사합니다 — 인스타·페이스북 DM 으로 보낼 때. 청구서가 없으면 이때 만듭니다.">
                                                <Icon name="content_copy" />{paypalBusy ? '준비 중…' : 'PayPal 결제 링크 복사'}
                                            </button>
                                        )}
                                        {editForm.depositStatus === 'paid' && (
                                            <button onClick={toggleDepositStatus} className="btn btn-sm btn-ghost" style={{ width: '100%', marginTop: 10 }}>
                                                입금 취소
                                            </button>
                                        )}
                                    </div>
                                    <div className={`pay-cell${editForm.balanceStatus === 'paid' ? ' paid' : ''}`}>
                                        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                                            <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-secondary)' }}>잔금</span>
                                            <span className={`badge ${editForm.balanceStatus === 'paid' ? 'b-green' : 'b-amber'}`}>
                                                {editForm.balanceStatus === 'paid' ? '입금' : '미납'}
                                            </span>
                                        </div>
                                        <div className="cell-price" style={{ fontSize: 16 }}>
                                            ¥{((editForm.totalAmount || 0) - (editForm.deposit || 0)).toLocaleString()}
                                        </div>
                                        {editForm.balanceStatus !== 'paid' && (
                                            <button onClick={toggleBalanceStatus} className="btn btn-sm btn-blue" style={{ width: '100%', marginTop: 10 }}>
                                                <Icon name="check" />입금 확인
                                            </button>
                                        )}
                                        {editForm.balanceStatus === 'paid' && (
                                            <button onClick={toggleBalanceStatus} className="btn btn-sm btn-ghost" style={{ width: '100%', marginTop: 10 }}>
                                                입금 취소
                                            </button>
                                        )}
                                    </div>
                                </div>
                                {/* 고객이 가이드 화면에서 서명한 잔금 영수증 — 「잔금 처리」를 누르면 서버가 잔금 상태를 「입금」으로 바꿈 */}
                                <BalanceReceiptPanel
                                    reservationId={reservation.id}
                                    balancePaid={editForm.balanceStatus === 'paid'}
                                    onProcessed={() => {
                                        const updated = { ...editForm, balanceStatus: 'paid' as const };
                                        setEditForm(updated);
                                        if (!isEditing) onUpdate(updated);
                                    }}
                                />
                                {/* 간이 마진 계산기 — 내부 전용(고객 화면에 나가지 않음), 견적 · 일정 편집기와 같은 기록 */}
                                <div style={{ marginTop: 12 }}>
                                    <MarginCalculator kind="reservation" ownerId={reservation.id} saleTotal={editForm.totalAmount || 0} people={Number(editForm.totalPeople) || 0} />
                                </div>
                                {/* 가이드 경비 정산서 — 선지급 · 예정은 사무실, 실제 · 영수증은 가이드가 링크 「精算」 탭에서 */}
                                <div style={{ marginTop: 12 }}>
                                    <SettlementCard reservationId={reservation.id} />
                                </div>
                            </div>

                    </div>
                    </section>

                    <section id="sec-assign" style={{ scrollMarginTop: 8 }}>
                    <div className="stack" style={{ gap: 14 }}>
                            {/* 담당 가이드 */}
                            <div className="card">
                                <div className="card-head">
                                    <Icon name="badge" style={{ color: 'var(--mrt-gray-600)' }} /><h2>담당 가이드</h2>
                                    <div className="spacer" style={{ flex: 1 }} />
                                    <button className="link-action" onClick={() => setShowGuideModal(true)}>
                                        {reservation.assignedGuide ? '변경' : '배정'}<Icon name="chevron_right" />
                                    </button>
                                </div>
                                {/* 가이드에게 넘기는 것 — 계약서 제출 전(방금 들어온 예약)에도 바로 쓰도록 여기 둔다.
                                    계약서의 항공편 · 여권 정보가 없으면 그 칸만 빈 채로 나온다. */}
                                <div className="card-pad" style={{ paddingTop: 12, paddingBottom: 0, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                                    <GuideLinkButton
                                        reservationId={reservation.id}
                                        notice={guideNotice}
                                        onEvents={setGuideLinkEvents}
                                    />
                                    <button type="button" className="btn btn-sm btn-ink" style={{ flex: 'none' }} onClick={printGuideSheet} title="가이드용 안내서(확정 일정표·항공편·고객명·요청사항)를 PDF로 저장·인쇄">
                                        <Icon name="hiking" />가이드 PDF
                                    </button>
                                    <button type="button" className="btn btn-sm btn-ink" style={{ flex: 'none' }} onClick={downloadGuidePicket} title="고객명과 투어 기간이 자동 입력된 공항 미팅 피켓을 PNG로 다운로드">
                                        <Icon name="badge" />가이드 피켓
                                    </button>
                                </div>
                                {reservation.assignedGuide && guideLink.ready && (
                                    <div className="card-pad" style={{ paddingTop: 10, paddingBottom: 0 }}>
                                        <GuideLinkChip
                                            reservationId={reservation.id}
                                            link={guideLink.link || undefined}
                                            ready={guideLink.ready}
                                            notice={guideNotice}
                                            nudge
                                            onLink={(link) => setGuideLink((g) => ({ ...g, link }))}
                                        />
                                    </div>
                                )}
                                <div className="card-pad" style={{ paddingTop: 12 }}>
                                    {reservation.assignedGuide ? (
                                        <div className="assign-row">
                                            {reservation.assignedGuide.image ? (
                                                <img className="avatar round" src={reservation.assignedGuide.image} alt={reservation.assignedGuide.name} />
                                            ) : (
                                                <span className="avatar round tint-blue">{getInitials(reservation.assignedGuide.name)}</span>
                                            )}
                                            <div style={{ minWidth: 0 }}>
                                                <div className="cell-strong">{reservation.assignedGuide.name}</div>
                                                <div className="cell-muted" style={{ fontSize: 12 }}>{reservation.assignedGuide.phone}</div>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="assign-empty" onClick={() => setShowGuideModal(true)}>
                                            <Icon name="person_add" />가이드를 배정하세요
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* 일자별 숙소 배정 + 고객 알림 발송 */}
                            <div className="card">
                                <div className="card-head">
                                    <Icon name="hotel" style={{ color: 'var(--mrt-gray-600)' }} /><h2>일자별 숙소 배정</h2>
                                    <div className="spacer" style={{ flex: 1 }} />
                                    <a className="link-action" href={`/admin/accommodation-ops?open=${reservation.id}`} title="숙소배정 보드에서 이 예약의 수배 상태·방·인실을 관리합니다.">
                                        <Icon name="night_shelter" />숙소 보드에서 수배 관리
                                    </a>
                                    <button
                                        className="link-action"
                                        onClick={async () => {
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
                                        }}
                                        title="가이드/숙소 확정 안내를 고객에게 이메일+인앱 알림으로 보냅니다."
                                    >
                                        <Icon name={reservation.areAssignmentsVisibleToUser ? 'mark_email_read' : 'send'} />
                                        {reservation.areAssignmentsVisibleToUser ? '알림 재발송' : '고객에게 알림 발송'}
                                    </button>
                                </div>
                                <div className="card-pad" style={{ paddingTop: 12 }}>
                                    <p className="cell-muted" style={{ fontSize: 11.5, marginBottom: 10, lineHeight: 1.5 }}>
                                        비워두면 <b>상품 일정의 기본 숙소</b>가 그대로 일정표에 적용됩니다. 실제 묵을 숙소를 확정하려면 날짜별로 「직접 지정」하세요.
                                    </p>
                                    <div className="stack" style={{ gap: 8 }}>
                                        {Array.from({ length: accomRowCount }, (_, i) => i + 1).map((day) => {
                                            const assigned = reservation.dailyAccommodations?.find(d => d.day === day);
                                            const overNights = day > stayNights; // 출발일 이후 — 숙박이 없어야 하는 일차
                                            return (
                                                <div className="accom-day" key={day}>
                                                    <span className="th-day" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1 }}>
                                                        <span>{day}일차</span>
                                                        {stayDateLabel(day) && <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--mrt-gray-400)' }}>{stayDateLabel(day)} 밤</span>}
                                                    </span>
                                                    {assigned ? (
                                                        <div className="assign-row" style={{ flex: 1, padding: 0 }}>
                                                            {(assigned.accommodation.images && assigned.accommodation.images[0]) ? (
                                                                <img className="thumb" src={assigned.accommodation.images[0]} alt={assigned.accommodation.name} loading="lazy" />
                                                            ) : (
                                                                <span className="thumb" style={{ display: 'grid', placeItems: 'center', color: 'var(--mrt-gray-400)' }}><Icon name="hotel" /></span>
                                                            )}
                                                            <div style={{ minWidth: 0, flex: 1 }}>
                                                                <div className="cell-strong">
                                                                    {assigned.accommodation.name}
                                                                    {overNights && <span style={{ marginLeft: 6, fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 999, background: 'var(--mw-error-soft)', color: 'var(--mw-error-ink)' }}>박수 초과 · 출발일</span>}
                                                                </div>
                                                                <div className="cell-muted" style={{ fontSize: 12 }}>{assigned.accommodation.location || '—'}</div>
                                                                {(() => {
                                                                    // 보드에서 관리하는 수배 진행 상황을 상세에서도 보이게 (읽기 전용)
                                                                    const acc: any = assigned.accommodation;
                                                                    const bs = acc.bookingStatus ? BOOKING_STATUS_KO[String(acc.bookingStatus)] : undefined;
                                                                    const rooms = [acc.roomCount != null && acc.roomCount !== '' ? `방 ${acc.roomCount}` : '', acc.occupancy || ''].filter(Boolean).join(' · ');
                                                                    if (!bs && !rooms) return null;
                                                                    return (
                                                                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginTop: 4, flexWrap: 'wrap' }}>
                                                                            {bs && <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: bs.bg, color: bs.fg }}>{bs.label}</span>}
                                                                            {rooms && <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--mrt-gray-500)' }}>{rooms}</span>}
                                                                        </div>
                                                                    );
                                                                })()}
                                                            </div>
                                                            <button className="act-btn" title="변경" onClick={() => { setSelectedDay(day); setShowAccommodationModal(true); }}><Icon name="edit" /></button>
                                                            <button className="act-btn" title="배정 해제" onClick={() => handleAccommodationUnassign(day)}><Icon name="close" /></button>
                                                        </div>
                                                    ) : (() => {
                                                        if (overNights) return <div className="cell-muted" style={{ flex: 1, fontSize: 12, alignSelf: 'center' }}>출발일 — 숙박 없음</div>;
                                                        const def = defaultAccomForDay(day);
                                                        if (def?.name) {
                                                            return (
                                                                <div className="assign-row" style={{ flex: 1, padding: 0 }}>
                                                                    {def.images && def.images[0] ? (
                                                                        <img className="thumb" src={def.images[0]} alt={def.name} loading="lazy" style={{ opacity: 0.7 }} />
                                                                    ) : (
                                                                        <span className="thumb" style={{ display: 'grid', placeItems: 'center', color: 'var(--mrt-gray-400)' }}><Icon name="hotel" /></span>
                                                                    )}
                                                                    <div style={{ minWidth: 0, flex: 1 }}>
                                                                        <div className="cell-strong" style={{ color: 'var(--mrt-gray-500)' }}>
                                                                            {def.name}
                                                                            <span style={{ marginLeft: 6, fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 999, background: 'var(--mrt-gray-100)', color: 'var(--mrt-gray-500)' }}>상품 기본</span>
                                                                        </div>
                                                                        <div className="cell-muted" style={{ fontSize: 12 }}>{def.location || '일정표에 적용 중 · 비워두면 이대로 발송'}</div>
                                                                    </div>
                                                                    <button className="btn btn-sm btn-ghost" onClick={() => { setSelectedDay(day); setShowAccommodationModal(true); }}>
                                                                        <Icon name="edit" />직접 지정
                                                                    </button>
                                                                </div>
                                                            );
                                                        }
                                                        return (
                                                            <button className="accom-empty" onClick={() => { setSelectedDay(day); setShowAccommodationModal(true); }}>
                                                                <Icon name="add" />숙소 선택
                                                            </button>
                                                        );
                                                    })()}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>

                    </div>
                    </section>

                    <section id="sec-log" style={{ scrollMarginTop: 8 }}>
                    <div className="stack" style={{ gap: 14 }}>
                            {/* Admin Memo */}
                            <div className="card">
                                <div className="card-head">
                                    <Icon name="sticky_note_2" style={{ color: 'var(--mrt-gray-600)' }} /><h2>관리자 메모</h2>
                                    <div className="spacer" style={{ flex: 1 }} />
                                    <span className="cell-muted" style={{ fontSize: 11.5 }}>고객 비공개 · 내부 전용</span>
                                </div>
                                <div className="card-pad" style={{ paddingTop: 12 }}>
                                    <div className="memo-box">
                                        <textarea
                                            value={memoDraft}
                                            onChange={e => setMemoDraft(e.target.value)}
                                            onFocus={() => setMemoFocused(true)}
                                            onBlur={() => setMemoFocused(false)}
                                            onKeyDown={e => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') addMemo(); }}
                                            placeholder="이 예약에 대한 메모를 남기세요. (예: 고객 특이사항, 파트너 연락 결과…)"
                                            rows={memoFocused || memoDraft ? 3 : 2}
                                        />
                                        <div className="row" style={{ justifyContent: 'space-between', marginTop: 8 }}>
                                            <span className="cell-muted" style={{ fontSize: 11.5 }}>⌘ + Enter 로 저장</span>
                                            <button
                                                onClick={addMemo}
                                                disabled={!memoDraft.trim()}
                                                className={`btn btn-sm ${memoDraft.trim() ? 'btn-ink' : 'btn-soft'}`}
                                            >
                                                메모 추가
                                            </button>
                                        </div>
                                    </div>
                                    {memos.length > 0 && (
                                        <div className="stack" style={{ gap: 8, marginTop: 12 }}>
                                            {[...memos].reverse().map((m: any) => (
                                                <div className="memo-item" key={m.timestamp}>
                                                    <p>{m.description}</p>
                                                    <div className="row" style={{ gap: 6, marginTop: 6 }}>
                                                        <b style={{ fontSize: 11, color: 'var(--text-secondary)' }}>관리자</b>
                                                        <span className="cell-muted" style={{ fontSize: 11 }}>· {fmtAdminDateTime(m.timestamp)}</span>
                                                        <div className="spacer" style={{ flex: 1 }} />
                                                        <button className="act-btn danger" style={{ width: 26, height: 26 }} onClick={() => deleteMemo(m.timestamp)} title="메모 삭제">
                                                            <Icon name="delete_outline" style={{ fontSize: 15 }} />
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* History Timeline */}
                            <div className="card">
                                <div className="card-head"><Icon name="history" style={{ color: 'var(--mrt-gray-600)' }} /><h2>처리 이력</h2></div>
                                {logEvents.length > 0 ? (
                                    <div style={{ padding: '8px 20px 16px' }}>
                                        {[...logEvents].reverse().map((e: any, i: number, arr: any[]) => (
                                            <div key={i} className="tl-row">
                                                <span className="tl-ico tint-blue"><Icon name={failedMailKind(e) ? 'warning' : timelineIcon[e.type] || 'radio_button_checked'} /></span>
                                                {i < arr.length - 1 && <span className="tl-line" />}
                                                <div style={{ flex: 1, minWidth: 0 }}>
                                                    <div className="cell-strong" style={{ fontSize: 13, whiteSpace: 'normal' }}>{adminHistoryText(e).title}</div>
                                                    {adminHistoryText(e).detail && <div className="cell-muted" style={{ fontSize: 11.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{adminHistoryText(e).detail}</div>}
                                                    <div className="cell-muted" style={{ fontSize: 11.5 }}>
                                                        {fmtAdminShortDateTime(historyAt(e), '')}
                                                    </div>
                                                    {canResend(e) && (
                                                        <button className="btn btn-sm btn-ghost" style={{ marginTop: 6 }} disabled={resendingMail || sendingItinerary || sendingContract} onClick={() => resendMail(e)}>
                                                            <Icon name="forward_to_inbox" />{resendingMail ? '발송 중' : '다시 보내기'}
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="empty"><Icon name="history" /><p>처리 이력이 없습니다.</p></div>
                                )}
                            </div>
                    </div>
                    </section>
                    </div>
                </div>

                <aside className="reservation-action-rail">
                    <div className="action-rail-head">
                        <div>
                            <span className="action-rail-eyebrow">문서</span>
                            <h2>문서와 고객 발송</h2>
                        </div>
                        <span className={`badge ${itinerarySent && contractSubmitted ? 'b-green' : 'b-blue'}`}>
                            {[itinerarySent, contractSubmitted].filter(Boolean).length}/2 완료{contractSent && !contractSubmitted ? ' · 계약서 미작성' : ''}
                        </span>
                    </div>

                    <div className="action-rail-stack">
                        <section className={`action-doc ${activeDocument === 'itinerary' ? 'active' : ''}`}>
                            <button type="button" className="action-doc-title" onClick={() => setActiveDocument('itinerary')}>
                                <span className="action-doc-icon tint-blue"><Icon name="map" /></span>
                                <span>
                                    <b>확정 일정표</b>
                                    <small>{itinerarySent ? `발송 완료${itinerarySentAt ? ` · ${itinerarySentAt}` : ''}` : itineraryReady ? '작성됨 · 발송 대기' : '템플릿 선택 또는 문서 작성 필요'}</small>
                                </span>
                                <Icon name={itinerarySent ? 'check_circle' : 'chevron_right'} />
                            </button>
                            {!itinerarySent && (
                                <select
                                    className="inp"
                                    value={editForm.itineraryTemplateId || ''}
                                    onChange={e => {
                                        const newId = e.target.value || undefined;
                                        const updated = { ...reservation, itineraryTemplateId: newId } as Reservation;
                                        setEditForm(prev => prev ? { ...prev, itineraryTemplateId: newId } : prev);
                                        onUpdate(updated);
                                        setActiveDocument('itinerary');
                                    }}
                                >
                                    <option value="">일정표 템플릿 선택</option>
                                    {templatesList.map((template: any) => (
                                        <option key={template.id} value={template.id}>{template.name}</option>
                                    ))}
                                </select>
                            )}
                            <div className="action-doc-buttons">
                                {!itinerarySent ? (
                                    <>
                                        <button className="btn btn-sm btn-blue" disabled={!itineraryReady || sendingItinerary} onClick={sendItineraryToCustomer}>
                                            <Icon name="send" />{sendingItinerary ? '발송 중' : '고객에게 발송'}
                                        </button>
                                        <button className="btn btn-sm btn-ghost" onClick={() => { setActiveDocument('itinerary'); setDocEditorOpen(true); }}>
                                            <Icon name="edit_document" />{reservation.documentContent ? '편집' : '일정표 만들기'}
                                        </button>
                                        <button className="btn btn-sm btn-ghost" disabled={!itineraryReady} onClick={() => window.open(itineraryUrl, '_blank')}>
                                            <Icon name="visibility" />미리보기
                                        </button>
                                        <button className="btn btn-sm btn-ghost" disabled={!itineraryReady} onClick={() => { navigator.clipboard.writeText(itineraryUrl); setCopiedDocId('itinerary'); setTimeout(() => setCopiedDocId(null), 1500); }}>
                                            <Icon name={copiedDocId === 'itinerary' ? 'check' : 'content_copy'} />{copiedDocId === 'itinerary' ? '복사됨' : '링크'}
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        <button className="btn btn-sm btn-blue" onClick={() => window.open(itineraryUrl, '_blank')}>
                                            <Icon name="visibility" />미리보기
                                        </button>
                                        <button className="btn btn-sm btn-ghost" onClick={() => { setActiveDocument('itinerary'); setDocEditorOpen(true); }}>
                                            <Icon name="edit_document" />편집
                                        </button>
                                        <button className="btn btn-sm btn-ghost" onClick={() => { navigator.clipboard.writeText(itineraryUrl); setCopiedDocId('itinerary'); setTimeout(() => setCopiedDocId(null), 1500); }}>
                                            <Icon name={copiedDocId === 'itinerary' ? 'check' : 'content_copy'} />{copiedDocId === 'itinerary' ? '복사됨' : '링크'}
                                        </button>
                                        <button className="btn btn-sm btn-ghost" disabled={sendingItinerary} onClick={sendItineraryToCustomer}>
                                            <Icon name="forward_to_inbox" />{sendingItinerary ? '발송 중' : '재발송'}
                                        </button>
                                    </>
                                )}
                            </div>
                        </section>

                        <section className={`action-doc ${activeDocument === 'contract' ? 'active' : ''}`}>
                            <button type="button" className="action-doc-title" onClick={() => setActiveDocument('contract')}>
                                <span className="action-doc-icon tint-purple"><Icon name="contract" /></span>
                                <span>
                                    <b>여행 계약서</b>
                                    <small>
                                        {contractSubmitted
                                            ? `여행자 ${contractTravelers.length}명 작성 완료`
                                            : contractSent
                                                ? `고객 미작성${lastReminder ? ` · 요청 ${fmtAdminShortDateTime(historyAt(lastReminder), '')}` : contractSentAt ? ` · 발송 ${contractSentAt}` : ''}`
                                                : contractReady ? '작성·발송 가능' : '고객 이메일 필요'}
                                    </small>
                                </span>
                                <Icon name={contractSubmitted ? 'check_circle' : contractSent ? 'hourglass_top' : 'chevron_right'} />
                            </button>
                            <div className="action-doc-buttons">
                                {!contractSent ? (
                                    <>
                                        <button className="btn btn-sm btn-blue" disabled={!contractReady || sendingContract} onClick={sendContractToCustomer}>
                                            <Icon name="send" />{sendingContract ? '발송 중' : '고객에게 발송'}
                                        </button>
                                        <button className="btn btn-sm btn-ghost" onClick={() => { setActiveDocument('contract'); setDocEditorOpen(true); }}>
                                            <Icon name="edit_document" />{reservation.documentContent ? '편집' : '계약서 만들기'}
                                        </button>
                                        <button className="btn btn-sm btn-ghost" onClick={() => window.open(contractUrl, '_blank')}>
                                            <Icon name="visibility" />미리보기
                                        </button>
                                        <button className="btn btn-sm btn-ghost" onClick={() => { navigator.clipboard.writeText(contractUrl); setCopiedDocId('contract'); setTimeout(() => setCopiedDocId(null), 1500); }}>
                                            <Icon name={copiedDocId === 'contract' ? 'check' : 'content_copy'} />{copiedDocId === 'contract' ? '복사됨' : '링크'}
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        <button className="btn btn-sm btn-blue" onClick={() => window.open(contractUrl, '_blank')}>
                                            <Icon name="visibility" />{contractSubmitted ? '작성 내용 확인' : '미리보기'}
                                        </button>
                                        <button className="btn btn-sm btn-ghost" onClick={() => { setActiveDocument('contract'); setDocEditorOpen(true); }}>
                                            <Icon name="edit_document" />편집
                                        </button>
                                        <button className="btn btn-sm btn-ghost" onClick={() => { navigator.clipboard.writeText(contractUrl); setCopiedDocId('contract'); setTimeout(() => setCopiedDocId(null), 1500); }}>
                                            <Icon name={copiedDocId === 'contract' ? 'check' : 'content_copy'} />{copiedDocId === 'contract' ? '복사됨' : '링크'}
                                        </button>
                                        <button className="btn btn-sm btn-ghost" disabled={sendingContract} onClick={sendContractToCustomer}>
                                            <Icon name="forward_to_inbox" />{sendingContract ? '발송 중' : '재발송'}
                                        </button>
                                        {!contractSubmitted && (
                                            <button className="btn btn-sm btn-ghost" disabled={sendingContract} onClick={remindContract}
                                                title="계약서를 아직 작성하지 않은 고객에게 작성을 부탁하는 메일을 보냅니다.">
                                                <Icon name="mail" />작성 요청
                                            </button>
                                        )}
                                    </>
                                )}
                            </div>
                        </section>

                        <button
                            className="btn btn-blue action-send-all"
                            onClick={sendReadyDocumentsToCustomer}
                            disabled={sendingAllDocs || (!itineraryReady && !contractReady) || (itinerarySent && contractSent)}
                        >
                            <Icon name={sendingAllDocs ? 'hourglass_top' : 'outgoing_mail'} />
                            {sendingAllDocs ? '발송 중' : '준비 문서 일괄 발송'}
                        </button>
                    </div>

                    <div className="action-rail-group">
                        <h3>고객 공유</h3>
                        <button className="action-link" onClick={() => copyCustomerMessage('final')}>
                            <Icon name="content_copy" />
                            <span><b>고객 안내문 복사</b><small>일정표와 계약서 링크를 함께 복사합니다.</small></span>
                            <Icon name="chevron_right" />
                        </button>
                        <button className="action-link" onClick={() => { navigator.clipboard.writeText(itineraryUrl); setCopiedDocId('itinerary'); }}>
                            <Icon name="link" />
                            <span><b>고객 페이지 링크</b><small>마이페이지에서 동일한 문서를 확인합니다.</small></span>
                            <Icon name="chevron_right" />
                        </button>
                    </div>

                    <div className="action-rail-group">
                        <h3>최근 활동</h3>
                        {timelineEvents.length > 0 ? [...timelineEvents].reverse().slice(0, 3).map((event: any, index: number) => (
                            <div className="action-history" key={`${event.timestamp}-${index}`}>
                                <span className="action-history-dot" />
                                <div>
                                    <b>{adminHistoryText(event).title}</b>
                                    <small>{fmtAdminShortDateTime(historyAt(event), '')}</small>
                                </div>
                            </div>
                        )) : <p className="action-rail-empty">아직 처리 이력이 없습니다.</p>}
                    </div>
                </aside>
                </div>

                {/* Footer */}
                <div className="drawer-foot">
                    {isEditing ? (
                        <>
                            <button onClick={handleCancel} className="btn btn-ghost">취소</button>
                            <div className="spacer" style={{ flex: 1 }} />
                            <button onClick={handleSave} className="btn btn-ink"><Icon name="check" />저장</button>
                        </>
                    ) : (
                        <>
                            <button onClick={onClose} className="btn btn-ghost">닫기</button>
                            <div className="spacer" style={{ flex: 1 }} />
                            <button onClick={() => setIsEditing(true)} className="btn btn-ink"><Icon name="edit" />수정</button>
                        </>
                    )}
                </div>

                {copiedDocId === 'final-message' && (
                    <div className="drawer-toast"><Icon name="check_circle" fill />고객 안내문이 복사되었습니다</div>
                )}
            </div>
        </div>

        {/* Guide Selection Modal */}
        {showGuideModal && (
            <div className="picker-scrim" onClick={() => setShowGuideModal(false)}>
                <div className="picker" onClick={e => e.stopPropagation()}>
                    <div className="card-head">
                        <h2>가이드 선택</h2>
                        <div className="spacer" style={{ flex: 1 }} />
                        <button className="icon-btn" style={{ width: 34, height: 34 }} onClick={() => setShowGuideModal(false)}><Icon name="close" /></button>
                    </div>
                    <div className="row" style={{ gap: 8, padding: '0 18px 10px' }}>
                        <select className="select" value={guideJlpt} onChange={(e) => setGuideJlpt(e.target.value as JlptFilter)} aria-label="일본어 등급">
                            {JLPT_FILTERS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
                        </select>
                        <select className="select" value={guideRole} onChange={(e) => setGuideRole(e.target.value as RoleFilter)} aria-label="역할">
                            {ROLE_FILTERS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
                        </select>
                    </div>
                    <div className="picker-list">
                        {(() => {
                            const shown = guideList.filter((g: any) => passesJlpt(guideProfileOf(g), guideJlpt) && passesRole(guideProfileOf(g), guideRole));
                            if (guideList.length === 0) return <div className="empty"><Icon name="person_off" /><p>등록된 가이드가 없습니다</p></div>;
                            if (shown.length === 0) return <div className="empty"><Icon name="person_off" /><p>조건에 맞는 가이드가 없습니다</p></div>;
                            return shown.map((guide: any) => {
                                const prof = guideProfileOf(guide);
                                return (
                            <button
                                key={guide.id}
                                className="picker-item"
                                onClick={() => { handleGuideAssign(guide); setShowGuideModal(false); }}
                            >
                                {guide.image ? (
                                    <img className="avatar round" src={guide.image} alt={guide.name} />
                                ) : (
                                    <span className="avatar round tint-blue"><Icon name="person" /></span>
                                )}
                                <div style={{ minWidth: 0, flex: 1 }}>
                                    <div className="cell-strong">{guide.name}</div>
                                    <div className="cell-muted" style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                        {[guide.phone, guideTagKo(prof), vehicleTextKo(prof)].filter(Boolean).join(' · ')}
                                    </div>
                                    {prof.vehiclePhotos.length > 0 && (
                                        <div className="row" style={{ gap: 4, marginTop: 4 }}>
                                            {prof.vehiclePhotos.map((url) => (
                                                <img key={url} src={url} alt={`${guide.name} 차량`} loading="lazy" style={{ width: 48, height: 36, borderRadius: 6, objectFit: 'cover' }} />
                                            ))}
                                        </div>
                                    )}
                                    {guide.languages && (
                                        <div className="row" style={{ gap: 4, marginTop: 4, flexWrap: 'wrap' }}>
                                            {(typeof guide.languages === 'string' ? JSON.parse(guide.languages) : guide.languages).slice(0, 3).map((l: string) => (
                                                <span key={l} className="badge b-blue" style={{ fontSize: 10, padding: '1px 7px' }}>{l}</span>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                <Icon name="add_circle" style={{ color: 'var(--mw-green-700)' }} />
                            </button>
                                );
                            });
                        })()}
                    </div>
                </div>
            </div>
        )}

        {/* Accommodation Selection Modal */}
        {showAccommodationModal && (
            <div className="picker-scrim" onClick={() => setShowAccommodationModal(false)}>
                <div className="picker" onClick={e => e.stopPropagation()}>
                    <div className="card-head">
                        <h2>{selectedDay}일차 숙소 선택</h2>
                        <div className="spacer" style={{ flex: 1 }} />
                        <button className="icon-btn" style={{ width: 34, height: 34 }} onClick={() => setShowAccommodationModal(false)}><Icon name="close" /></button>
                    </div>
                    <div className="picker-list">
                        {pickerAccommodations.length === 0 ? (
                            <div className="empty"><Icon name="hotel" /><p>등록된 숙소가 없습니다 — 「숙소 관리」에서 먼저 추가하세요</p></div>
                        ) : pickerAccommodations.map((acc: any) => (
                            <button
                                key={acc.id}
                                className="picker-item"
                                onClick={() => { handleAccommodationAssign(acc); setShowAccommodationModal(false); }}
                            >
                                {acc._thumb ? (
                                    <img className="thumb sq" src={acc._thumb} alt={acc.name} loading="lazy" />
                                ) : (
                                    <span className="thumb sq" style={{ display: 'grid', placeItems: 'center', color: 'var(--mrt-gray-400)' }}><Icon name="hotel" /></span>
                                )}
                                <div style={{ minWidth: 0, flex: 1 }}>
                                    <div className="cell-strong">
                                        {acc.name}
                                        {acc._fromHotelMaster && <span style={{ marginLeft: 6, fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 999, background: 'var(--mw-accent-soft)', color: 'var(--mw-accent)' }}>호텔 마스터</span>}
                                        {acc._fromItinerary && <span style={{ marginLeft: 6, fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 999, background: 'var(--mrt-gray-100)', color: 'var(--mrt-gray-500)' }}>이 상품 일정</span>}
                                    </div>
                                    {acc.type && <div className="cell-muted" style={{ fontSize: 12 }}>{acc.type}</div>}
                                    {acc.location && <div className="cell-muted" style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{acc.location}</div>}
                                </div>
                                <Icon name="add_circle" style={{ color: 'var(--mw-green-700)' }} />
                            </button>
                        ))}
                    </div>
                </div>
            </div>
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
            onAssignAccommodation={(day) => { setSelectedDay(day); setShowAccommodationModal(true); }}
            onUnassignAccommodation={handleAccommodationUnassign}
            previewMode={isQuoteRes ? 'quote' : 'confirmed'}
            previewUrl={isQuoteRes ? `${window.location.origin}/estimate/${reservation.id}` : itineraryUrl}
            aiDraftQuoteId={isQuoteRes ? reservation.id : undefined}
            marginOwner={{ kind: 'reservation', id: reservation.id }}
        />
    </>);
};

export const AdminReservationManage: React.FC = () => {
    const [isDarkMode, setIsDarkMode] = useState(false);
    const [selectedReservation, setSelectedReservation] = useState<Reservation | null>(null);

    // Filter States
    const [searchTerm, setSearchTerm] = useState('');
    const [filterStatus, setFilterStatus] = useState('전체 상태');
    const [filterPayment, setFilterPayment] = useState(() => (new URLSearchParams(window.location.search).get('pay') === 'unpaid' ? '잔금 미입금' : '전체 결제'));
    const [filterType, setFilterType] = useState('전체 유형');
    const [filterDeparture, setFilterDeparture] = useState('');
    /** 휴대폰: 세부 필터(유형 · 결제 · 경로 · 정렬 · 출발일)를 접어 두고 「필터」 버튼으로 연다 */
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
            setReservations([]); // Clear first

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
        }
    };
    // End of fetchReservations

    // 상세를 열 때 해당 예약을 서버에서 재조회 — 숙소 배정 보드 등 다른 화면에서
    // 방금 저장한 배정·가이드·계약 데이터가 목록 로드 시점보다 새것일 수 있다.
    const openReservation = (res: Reservation) => {
        setSelectedReservation(res);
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

    // ?open=<reservationId> — 숙소 보드(Байр захиалга)의 「Захиалгын дэлгэрэнгүй」 링크로
    // 진입 시 해당 예약 상세를 자동으로 연다.
    const openedFromUrl = React.useRef(false);
    // 견적 → 예약 전환 직후 새 예약을 자동으로 열기 위한 대기 id
    const pendingOpenId = React.useRef<string | null>(null);
    useEffect(() => {
        if (reservations.length === 0) return;
        if (pendingOpenId.current) {
            const created = reservations.find(r => r.id === pendingOpenId.current);
            if (created) { pendingOpenId.current = null; openReservation(created); }
            return;
        }
        if (openedFromUrl.current) return;
        const openId = new URLSearchParams(window.location.search).get('open');
        if (!openId) return;
        const target = reservations.find(r => r.id === openId);
        if (!target) return;
        openedFromUrl.current = true;
        openReservation(target);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [reservations]);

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
            if (oldReservation.status !== updated.status && updated.userId) {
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
            if (selectedReservation?.id === id) setSelectedReservation(null);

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
                product_name: addForm.productName.trim() || '맞춤 예약',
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
            setSelectedReservation(null);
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
    const quoteExtras = (res: Reservation) => {
        if (res.type !== 'quote') return null;
        const follow = quoteFollowUps.get(res.id);
        const group = quoteDup.groupOf.get(res.id);
        const groupSize = group ? quoteDup.groups.get(group)?.length || 0 : 0;
        if (!follow?.active && !follow?.sendFailed && !groupSize) return null;
        return (
            <>
                {follow && <FollowUpBadges follow={follow} />}
                {groupSize > 1 && (
                    <div style={{ marginTop: 4 }}>
                        <span className="badge b-wait sm" title="같은 메일 · 전화번호로 14일 안에 들어온 견적 — 맞춤견적 화면에서 합칠 수 있어요">중복 {groupSize}건</span>
                    </div>
                )}
            </>
        );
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
                (filterStatus === '신규 견적' && res.status === 'new') ||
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

            return matchesSearch && matchesStatus && matchesType && matchesPayment && matchesDeparture && matchesSource;
        });
        // 정렬: 접수 최신순(기본) · 출발일 빠른 순 · 출발일 늦은 순 — 출발일이 없는 건은 늘 맨 뒤
        if (sortKey === 'booked_desc') return list.sort((a, b) => (b.bookedAtMs || 0) - (a.bookedAtMs || 0));
        const dep = (r: Reservation) => r.departureMs || toTime(r.startDate);
        return list.sort((a, b) => {
            const da = dep(a), db = dep(b);
            if (!da || !db) return (db ? 1 : 0) - (da ? 1 : 0);
            return sortKey === 'departure_asc' ? da - db : db - da;
        });
    }, [searchTerm, filterStatus, filterPayment, filterType, filterDeparture, filterSource, reservations, sortKey]);

    // Pagination Logic
    const totalPages = Math.ceil(filteredReservations.length / itemsPerPage);
    const displayedReservations = filteredReservations.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    );

    const upcomingTours = useMemo(() => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const todayMs = today.getTime();
        const horizonMs = todayMs + 30 * 86400000;

        return reservations
            .filter((reservation) => {
                const departureMs = reservation.departureMs || toTime(reservation.startDate);
                // 입금 대기·취소·견적은 제외하고 확정된 팀(예약 확정 / 결제 완료)만 노출한다.
                return reservation.type !== 'quote'
                    && CONFIRMED_TOUR_STATUSES.has(reservation.status)
                    && departureMs >= todayMs
                    && departureMs <= horizonMs;
            })
            .sort((a, b) => (a.departureMs || toTime(a.startDate)) - (b.departureMs || toTime(b.startDate)))
            .map((reservation) => {
                const departureMs = reservation.departureMs || toTime(reservation.startDate);
                return {
                    reservation,
                    departureMs,
                    daysUntil: Math.max(0, Math.round((departureMs - todayMs) / 86400000)),
                };
            });
    }, [reservations]);

    const formatUpcomingDate = (value?: string) => {
        if (!value) return '날짜 미정';
        const time = toTime(toTourDateKey(value));
        if (!time) return '날짜 미정';
        return new Intl.DateTimeFormat('ko-KR', { month: 'short', day: 'numeric', weekday: 'short' }).format(new Date(time));
    };

    // Stats
    const stats = useMemo(() => {
        const activeQuoteStatuses = ['new', 'processing', 'reservation_requested'];
        const hasContractSent = (r: Reservation) => Boolean(r.history?.some((event: any) =>
            event.type === 'email' && (String(event.description || '').includes('契約') || String(event.detail || '').includes('/documents/contract/'))
        ));

        return {
            total: reservations.length,
            // 단계 칩 「입금 대기」와 같은 기준 — 예전엔 예약금 미입금 표시가 남은 견적 · 취소 건까지 세어 숫자가 달랐다.
            pending: reservations.filter(r => r.status === 'pending_payment').length,
            confirmed: reservations.filter(r => r.status === 'confirmed' || r.status === 'paid').length,
            quoteTodo: reservations.filter(r => r.type === 'quote' && activeQuoteStatuses.includes(r.status)).length,
            contractSent: reservations.filter(hasContractSent).length,
            departingSoon: upcomingTours.length,
        };
    }, [reservations, upcomingTours]);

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

    const toggleTheme = () => {
        setIsDarkMode(!isDarkMode);
        document.documentElement.classList.toggle('dark');
    };

    return (
        <>
            <AdminLayout
                activePage="reservations"
                title="통합 예약 관리"
                description="견적 요청부터 예약 확정·출발까지 한 목록에서 관리해요"
                isDarkMode={isDarkMode}
                toggleTheme={toggleTheme}
                actions={
                    <>
                        <Button iconOnly aria-label="새로고침" title="새로고침" icon={<RefreshCw />} onClick={fetchReservations} />
                        <Button
                            icon={<Download />} onClick={downloadConfirmedReservationsExcel}
                            title="예약 확정 상태의 모든 주문을 일차별 숙소 수배 Excel로 다운로드"
                        >
                            엑셀 다운로드
                        </Button>
                        <Button
                            variant="soft" icon={<ReceiptText />}
                            onClick={() => { setQuoteForm({ ...BLANK_QUOTE }); setShowQuoteModal(true); }}
                            title="인스타·페이스북·메일 등으로 온 견적 문의를 등록하고 견적서를 바로 작성"
                        >
                            견적 작성
                        </Button>
                        <Button
                            variant="primary" icon={<Plus />}
                            onClick={() => { setAddForm({ ...BLANK_ADD }); setShowAddModal(true); }}
                            title="LINE·메일·전화 등 사이트 외 주문을 수동으로 예약에 추가"
                        >
                            예약 등록
                        </Button>
                    </>
                }
            >
                <div className="resv route-anim">
                    {/* 단계 필터 — 알약 칩 (휴대폰에서는 가로로 밀어서 본다) */}
                    <ChipFilter
                        label="단계"
                        value={filterStatus}
                        onChange={(v) => { setFilterStatus(v); setCurrentPage(1); }}
                        options={STAGE_CHIPS.map((c) => ({
                            value: c.value, label: c.label,
                            count: c.status ? reservations.filter((r) => r.status === c.status).length : reservations.length,
                        }))}
                    />

                    {/* 요약 */}
                    <div className="stat-row">
                        {[
                            { label: '입금 대기', value: stats.pending },
                            { label: '예약 확정', value: stats.confirmed },
                            { label: '맞춤 견적 진행중', value: stats.quoteTodo },
                            { label: '계약서 발송 완료', value: stats.contractSent },
                            { label: '30일 내 출발', value: stats.departingSoon },
                        ].map((card) => (
                            <div key={card.label} className="stat">
                                <span>{card.label}</span>
                                <b>{card.value}<small> 건</small></b>
                            </div>
                        ))}
                    </div>

                    {/* 곧 출발하는 투어 */}
                    {upcomingTours.length > 0 && (
                        <section className="card card-clip" aria-labelledby="upcoming-tours-title">
                            <div className="card-head">
                                <div style={{ minWidth: 0 }}>
                                    <h2 id="upcoming-tours-title">곧 출발하는 투어</h2>
                                    <div className="sub">30일 이내 출발 · 확정 팀만 · 가까운 날짜순</div>
                                </div>
                                <div className="spacer" />
                                <span className="badge b-new">{upcomingTours.length}건 예정</span>
                            </div>
                            <div className="rows">
                                {upcomingTours.slice(0, 5).map(({ reservation, daysUntil }) => {
                                    const peopleText = reservation.headcount || (reservation.totalPeople ? `${reservation.totalPeople}명` : '인원 미정');
                                    return (
                                        <a key={reservation.id} href="#" onClick={(e) => { e.preventDefault(); openReservation(reservation); }}>
                                            <div className="date-chip wide">
                                                <span>{formatUpcomingDate(reservation.startDate)}</span>
                                                <b>{daysUntil === 0 ? '오늘' : `D-${daysUntil}`}</b>
                                            </div>
                                            <div className="row-text">
                                                <b>{reservation.productName || '상품명 미정'}</b>
                                                <span>{reservation.customerName || '고객명 미정'} · {peopleText}{reservation.phone ? ` · ${reservation.phone}` : ''}</span>
                                            </div>
                                            <span className={`badge ${STATUS_TONE[reservation.status] || 'b-new'}`}>
                                                {STATUS_LABELS[reservation.status] || reservation.status}
                                            </span>
                                        </a>
                                    );
                                })}
                            </div>
                            {upcomingTours.length > 5 && (
                                <div className="resv-more">가까운 5건을 표시 중입니다. 이후 일정이 {upcomingTours.length - 5}건 더 있습니다.</div>
                            )}
                        </section>
                    )}

                    {/* 필터 + 목록 */}
                    <section className="card card-clip">
                        <div className={`resv-filters${mFiltersOpen ? ' open' : ''}`}>
                            <label className="tb-search">
                                <Search size={18} strokeWidth={1.5} aria-hidden="true" />
                                <span className="sr-only">예약 검색</span>
                                <input
                                    type="search"
                                    placeholder="예약번호, 고객명, 연락처, 상품명"
                                    value={searchTerm}
                                    onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                                />
                            </label>
                            {(() => {
                                const n = (filterType !== '전체 유형' ? 1 : 0) + (filterPayment !== '전체 결제' ? 1 : 0)
                                    + (filterSource !== '전체 경로' ? 1 : 0) + (filterDeparture ? 1 : 0) + (sortKey !== 'booked_desc' ? 1 : 0);
                                return (
                                    <button
                                        type="button" className={`btn btn-outline m-only resv-filter-toggle${n > 0 ? ' on' : ''}`}
                                        aria-expanded={mFiltersOpen} onClick={() => setMFiltersOpen((v) => !v)}
                                    >
                                        <SlidersHorizontal size={18} strokeWidth={1.5} aria-hidden="true" />
                                        필터{n > 0 && <span className="resv-filter-n">{n}</span>}
                                    </button>
                                );
                            })()}
                            <select aria-label="유형" value={filterType} onChange={(e) => { setFilterType(e.target.value); setCurrentPage(1); }} className="select">
                                <option value="전체 유형">유형: 전체</option>
                                <option value="일반 상품">일반 상품</option>
                                <option value="맞춤 견적">맞춤 견적</option>
                            </select>
                            <select aria-label="결제" value={filterPayment} onChange={(e) => { setFilterPayment(e.target.value); setCurrentPage(1); }} className="select">
                                <option value="전체 결제">결제: 전체</option>
                                <option>예약금 미입금</option>
                                <option>예약금 입금</option>
                                <option>잔금 미입금</option>
                                <option>잔금 입금</option>
                            </select>
                            <select aria-label="주문 경로" value={filterSource} onChange={(e) => { setFilterSource(e.target.value); setCurrentPage(1); }} className="select">
                                <option value="전체 경로">경로: 전체</option>
                                {SOURCE_OPTIONS.map(s => <option key={s.v} value={s.v}>{s.l}</option>)}
                            </select>
                            <select aria-label="정렬" value={sortKey} onChange={(e) => { setSortKey(e.target.value as typeof sortKey); setCurrentPage(1); }} className="select">
                                <option value="booked_desc">정렬: 접수 최신순</option>
                                <option value="departure_asc">출발일 빠른 순</option>
                                <option value="departure_desc">출발일 늦은 순</option>
                            </select>
                            <input aria-label="출발일" type="date" value={filterDeparture} onChange={(e) => { setFilterDeparture(e.target.value); setCurrentPage(1); }} className="inp" />
                            <Button
                                variant="link" size="sm"
                                onClick={() => { setSearchTerm(''); setFilterStatus('전체 상태'); setFilterPayment('전체 결제'); setFilterType('전체 유형'); setFilterSource('전체 경로'); setFilterDeparture(''); setCurrentPage(1); }}
                            >
                                초기화
                            </Button>
                        </div>

                        {/* PC: 표 */}
                        <div className="tbl-wrap d-only">
                            <table className="tbl" style={{ minWidth: 900 }}>
                                <thead>
                                    <tr>
                                        <th scope="col">예약번호</th>
                                        <th scope="col">고객 / 연락처</th>
                                        <th scope="col">상품</th>
                                        <th scope="col" className="c">인원</th>
                                        <th scope="col">투어일</th>
                                        <th scope="col">상태</th>
                                        <th scope="col" className="r">금액</th>
                                        <th scope="col" className="r">관리</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {displayedReservations.map((res) => {
                                        const workflow = getWorkflowMeta(res);
                                        const nextAction = getQuoteAction(res);
                                        const sendFailed = !!quoteFollowUps.get(res.id)?.sendFailed;
                                        const runAction = () => {
                                            if (nextAction.nextStatus) handleStatusChange(res.id, nextAction.nextStatus, res.type);
                                            else openReservation(res);
                                        };
                                        return (
                                            <tr key={res.id} onClick={() => openReservation(res)}>
                                                <td>
                                                    <div className="cell-2">
                                                        <b className="resv-no">{reservationNoOf(res)}</b>
                                                        <span>{typeLabelOf(res)}{res.source ? ` · ${sourceLabel(res.source)}` : ''}</span>
                                                    </div>
                                                </td>
                                                <td>
                                                    <div className="cell-2">
                                                        <b>{res.customerName}</b>
                                                        <span>{res.phone || res.email || '연락처 미입력'}</span>
                                                    </div>
                                                </td>
                                                <td className="wrap">{res.productName}</td>
                                                <td className="c">{res.headcount || '미정'}</td>
                                                <td className="tnum date">{res.date}</td>
                                                <td><span className={`badge ${STATUS_TONE[res.status] || 'b-new'}`}>{workflow.label}</span>{quoteExtras(res)}</td>
                                                <td className="r cell-price tnum">{amountOf(res)}</td>
                                                <td className="r" onClick={(e) => e.stopPropagation()}>
                                                    <div className="row-actions">
                                                        {sendFailed && (
                                                            <button type="button" className="btn btn-sm btn-soft" disabled={resendingId !== null} onClick={() => void handleResend(res)}>
                                                                {resendingId === res.id ? '보내는 중…' : '다시 보내기'}
                                                            </button>
                                                        )}
                                                        <button
                                                            type="button"
                                                            className={`btn btn-sm ${nextAction.primary && !sendFailed ? 'btn-soft' : 'btn-outline'}`}
                                                            onClick={runAction}
                                                            title={nextAction.description}
                                                        >
                                                            {nextAction.label}
                                                        </button>
                                                        <button type="button" className="act-btn danger" aria-label="삭제" title="삭제" onClick={() => handleDelete(res.id, res.type)}>
                                                            <Trash2 size={16} strokeWidth={1.5} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {/* 휴대폰: 카드 목록 */}
                        <div className="m-only resv-cards">
                            {displayedReservations.map((res) => {
                                const workflow = getWorkflowMeta(res);
                                const nextAction = getQuoteAction(res);
                                return (
                                    <article key={res.id} className="rcard">
                                        <a href="#" onClick={(e) => { e.preventDefault(); openReservation(res); }}>
                                            <div className="rcard-top">
                                                <span className="tnum">{reservationNoOf(res)}</span>
                                                <span className={`badge ${STATUS_TONE[res.status] || 'b-new'}`}>{workflow.label}</span>
                                            </div>
                                            <div className="rcard-mid"><b>{res.customerName}</b><b className="tnum">{amountOf(res)}</b></div>
                                            <span className="rcard-product">{res.productName}</span>
                                            {quoteExtras(res)}
                                            <div className="rcard-meta">
                                                <span><CalendarDays size={14} strokeWidth={1.5} aria-hidden="true" />{res.date}</span>
                                                <span><Users size={14} strokeWidth={1.5} aria-hidden="true" />{res.headcount || '미정'}</span>
                                            </div>
                                        </a>
                                        {/* 카드를 누르면 상세가 열리므로 「상세」 버튼은 두지 않고, 다음 단계 버튼만 남긴다 */}
                                        {quoteFollowUps.get(res.id)?.sendFailed && (
                                            <div className="rcard-actions">
                                                <button type="button" className="btn btn-soft" disabled={resendingId !== null} onClick={() => void handleResend(res)}>
                                                    {resendingId === res.id ? '보내는 중…' : '다시 보내기'}
                                                </button>
                                            </div>
                                        )}
                                        {nextAction.nextStatus && (
                                            <div className="rcard-actions">
                                                <button
                                                    type="button" className="btn btn-soft"
                                                    onClick={() => handleStatusChange(res.id, nextAction.nextStatus!, res.type)}
                                                >
                                                    {nextAction.label}
                                                </button>
                                            </div>
                                        )}
                                    </article>
                                );
                            })}
                        </div>

                        {displayedReservations.length === 0 && (
                            <EmptyState icon={<Search strokeWidth={1.5} />}>검색 결과가 없습니다.</EmptyState>
                        )}

                        {/* 페이지 */}
                        <div className="pager">
                            <span>
                                {filteredReservations.length}건 중 {filteredReservations.length === 0 ? 0 : ((currentPage - 1) * itemsPerPage) + 1}–{Math.min(currentPage * itemsPerPage, filteredReservations.length)}
                            </span>
                            <div className="pager-btns">
                                <button type="button" aria-label="이전 페이지" onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))} disabled={currentPage === 1}>
                                    <ChevronLeft size={16} strokeWidth={1.5} />
                                </button>
                                {pageWindow(currentPage, totalPages).map((p) => (
                                    <button key={p} type="button" aria-current={p === currentPage ? 'page' : undefined} onClick={() => setCurrentPage(p)}>{p}</button>
                                ))}
                                <button type="button" aria-label="다음 페이지" onClick={() => setCurrentPage(prev => Math.min(prev + 1, Math.max(totalPages, 1)))} disabled={currentPage >= totalPages || totalPages === 0}>
                                    <ChevronRight size={16} strokeWidth={1.5} />
                                </button>
                            </div>
                        </div>
                    </section>
                </div>
            </AdminLayout>

            <Modal
                open={showAddModal}
                onClose={() => { if (!creating) setShowAddModal(false); }}
                title="예약 등록"
                description="LINE·메일·전화 등 사이트 외 주문을 직접 등록합니다."
                lockBackdrop={creating}
                footer={<>
                    <Button onClick={() => setShowAddModal(false)} disabled={creating}>취소</Button>
                    <Button variant="primary" icon={<Check />} onClick={handleCreateReservation} disabled={creating}>{creating ? '추가 중…' : '예약 추가'}</Button>
                </>}
            >
                <div className="form-grid">
                            {[
                                { k: 'customerName', label: '고객명 *', el: <input className="inp" style={{ width: '100%' }} value={addForm.customerName} onChange={e => setAddForm(f => ({ ...f, customerName: e.target.value }))} placeholder="고객명" /> },
                                { k: 'source', label: '주문 경로', el: <select className="select" style={{ width: '100%' }} value={addForm.source} onChange={e => setAddForm(f => ({ ...f, source: e.target.value }))}>{SOURCE_OPTIONS.map(s => <option key={s.v} value={s.v}>{s.l}</option>)}</select> },
                                { k: 'phone', label: '연락처', el: <input className="inp" style={{ width: '100%' }} value={addForm.phone} onChange={e => setAddForm(f => ({ ...f, phone: e.target.value }))} placeholder="090-1234-5678" /> },
                                { k: 'email', label: '이메일', el: <input className="inp" style={{ width: '100%' }} value={addForm.email} onChange={e => setAddForm(f => ({ ...f, email: e.target.value }))} placeholder="example@mail.com" /> },
                                { k: 'productName', label: '상품 / 투어명', full: true, el: <input className="inp" style={{ width: '100%' }} value={addForm.productName} onChange={e => setAddForm(f => ({ ...f, productName: e.target.value }))} placeholder="예: 銀河の大自然満喫ツアー (4日)" /> },
                                { k: 'startDate', label: '여행 시작일', el: <input type="date" className="inp" style={{ width: '100%' }} value={addForm.startDate} onChange={e => setAddForm(f => ({ ...f, startDate: e.target.value }))} /> },
                                { k: 'endDate', label: '여행 종료일', el: <input type="date" className="inp" style={{ width: '100%' }} value={addForm.endDate} onChange={e => setAddForm(f => ({ ...f, endDate: e.target.value }))} /> },
                                { k: 'people', label: '인원', el: <input type="number" min={1} className="inp" style={{ width: '100%' }} value={addForm.people} onChange={e => setAddForm(f => ({ ...f, people: e.target.value }))} /> },
                                { k: 'status', label: '상태', el: <select className="select" style={{ width: '100%' }} value={addForm.status} onChange={e => setAddForm(f => ({ ...f, status: e.target.value }))}><option value="pending_payment">입금 대기</option><option value="confirmed">예약 확정</option><option value="paid">결제 완료</option></select> },
                                { k: 'totalAmount', label: '총금액 (¥)', el: <input type="number" min={0} className="inp" style={{ width: '100%' }} value={addForm.totalAmount} onChange={e => setAddForm(f => ({ ...f, totalAmount: e.target.value }))} placeholder="0" /> },
                                { k: 'deposit', label: '예약금 (¥)', el: <input type="number" min={0} className="inp" style={{ width: '100%' }} value={addForm.deposit} onChange={e => setAddForm(f => ({ ...f, deposit: e.target.value }))} placeholder={`비우면 ¥${(groupDeposit(Number(addForm.totalAmount) || 0) || DEPOSIT_PER_GROUP).toLocaleString()} (팀당)`} /> },
                                { k: 'notes', label: '메모', full: true, el: <textarea className="inp" style={{ width: '100%', minHeight: 60, resize: 'vertical' }} value={addForm.notes} onChange={e => setAddForm(f => ({ ...f, notes: e.target.value }))} placeholder="주문 메모 (LINE ID 등)" /> },
                            ].map(field => (
                                <div key={field.k} className={`field${field.full ? ' full' : ''}`}>
                                    <span className="field-label">{field.label}</span>
                                    {field.el}
                                </div>
                            ))}
                        </div>
            </Modal>

            <Modal
                open={showQuoteModal}
                onClose={() => { if (!creating) setShowQuoteModal(false); }}
                title="견적 작성"
                description="인스타·페이스북·메일로 온 문의를 등록합니다. 만들면 바로 견적서 편집기가 열립니다."
                lockBackdrop={creating}
                footer={<>
                    <Button onClick={() => setShowQuoteModal(false)} disabled={creating}>취소</Button>
                    <Button variant="primary" icon={<FilePen />} onClick={handleCreateQuote} disabled={creating}>{creating ? '만드는 중…' : '만들고 견적서 작성'}</Button>
                </>}
            >
                <div className="form-grid">
                            {[
                                { k: 'name', label: '고객 이름 *', el: <input className="inp" style={{ width: '100%' }} value={quoteForm.name} onChange={e => setQuoteForm(f => ({ ...f, name: e.target.value }))} placeholder="山田 太郎" autoFocus /> },
                                { k: 'source', label: '문의 경로', el: <select className="select" style={{ width: '100%' }} value={quoteForm.source} onChange={e => setQuoteForm(f => ({ ...f, source: e.target.value }))}>{SOURCE_OPTIONS.map(s => <option key={s.v} value={s.v}>{s.l}</option>)}</select> },
                                { k: 'contact', label: '연락처 (SNS 계정·전화)', el: <input className="inp" style={{ width: '100%' }} value={quoteForm.contact} onChange={e => setQuoteForm(f => ({ ...f, contact: e.target.value }))} placeholder="@instagram_id / 090-…" /> },
                                { k: 'email', label: '이메일 (있으면 메일 발송 가능)', el: <input className="inp" style={{ width: '100%' }} value={quoteForm.email} onChange={e => setQuoteForm(f => ({ ...f, email: e.target.value }))} placeholder="example@mail.com" /> },
                                { k: 'destination', label: '행선지', el: <input className="inp" style={{ width: '100%' }} value={quoteForm.destination} onChange={e => setQuoteForm(f => ({ ...f, destination: e.target.value }))} placeholder="中央モンゴル / ゴビ砂漠" /> },
                                { k: 'people', label: '인원', el: <input type="number" min={1} className="inp" style={{ width: '100%' }} value={quoteForm.people} onChange={e => setQuoteForm(f => ({ ...f, people: e.target.value }))} /> },
                                { k: 'startDate', label: '출발일', el: <input type="date" className="inp" style={{ width: '100%' }} value={quoteForm.startDate} onChange={e => setQuoteForm(f => ({ ...f, startDate: e.target.value }))} /> },
                                { k: 'endDate', label: '도착일', el: <input type="date" className="inp" style={{ width: '100%' }} min={quoteForm.startDate || undefined} value={quoteForm.endDate} onChange={e => setQuoteForm(f => ({ ...f, endDate: e.target.value }))} /> },
                                { k: 'memo', label: '요청 메모', full: true, el: <textarea className="inp" style={{ width: '100%', minHeight: 60, resize: 'vertical' }} value={quoteForm.memo} onChange={e => setQuoteForm(f => ({ ...f, memo: e.target.value }))} placeholder="DM에서 받은 요청 내용 (乗馬したい、高級ゲル希望 등)" /> },
                            ].map(field => (
                                <div key={field.k} className={`field${field.full ? ' full' : ''}`}>
                                    <span className="field-label">{field.label}</span>
                                    {field.el}
                                </div>
                            ))}
                        </div>
            </Modal>

            {confirmMailModal}
            {selectedReservation && selectedReservation.type !== 'quote' && (
                <ReservationDetailModal
                    reservation={selectedReservation}
                    onClose={() => setSelectedReservation(null)}
                    onUpdate={handleUpdateReservation}
                    onHistory={applyHistory}
                    products={products}
                />
            )}



            {selectedReservation && selectedReservation.type === 'quote' && selectedReservation.quoteDetail && (
                <QuoteDetailModal
                    request={selectedReservation.quoteDetail}
                    initialEditorOpen={autoEditQuoteId === selectedReservation.id}
                    onClose={() => { setSelectedReservation(null); setAutoEditQuoteId(null); }}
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
