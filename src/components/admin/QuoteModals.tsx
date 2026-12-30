import React, { useState, useEffect, useRef } from 'react';
import { AdminLayout } from './AdminLayout';
import { BoxButton, Checkbox, IconButton, InfoList, MultilineTextField, NumberField, Panel, Pill, Progress, SelectBox, Sheet, TextButton, TextField, Tile } from './seed/ui';
import { SdIcon } from './seed/icons';
import { GerArt } from './seed/art';
import { s } from './seed/style';

import { api } from '../../lib/api';
import { ReservationDocumentEditor, type ReservationDocContent, type DocPricing } from './ReservationDocumentEditor';
import { periodDates } from '../../constants/quoteOptions';
import { decodeTemplateDescription, mergeDocumentSettings } from '../../pages/AdminTemplateManage';
import { parseQuoteDoc } from './quoteConvert';
import { groupDeposit } from '../../constants/company';

/**
 * 예약금은 팀당 ¥20,000 — 비어 있거나 아직 자동값(이전 총액의 groupDeposit)이면 새 총액을 따라가고,
 * 담당자가 직접 다른 값을 적었으면 그 값을 지킨다 (1인 가격을 한 글자씩 칠 때 중간 값이 굳지 않게).
 */
const followDeposit = (prevDeposit: number | undefined, prevTotal: number | undefined, nextTotal: number): number =>
    !prevDeposit || prevDeposit === groupDeposit(prevTotal || 0) ? groupDeposit(nextTotal) : prevDeposit;
import { quoteFollowUp, sendErrorReason, type QuoteLike, type QuoteTrackingInfo } from './quoteFollowUp';
import { HAND_OVER_CONFIRM } from './quoteSend';
import { quoteNoOf } from './recordNo';

export interface QuoteRequest {
    id: string;
    /** 견적번호 MN### (서버 quote_tracking) */
    quoteNumber?: string | null;
    type: 'personal' | 'business';
    name: string;
    destination: string;
    headcount: string;
    period: string;
    date: string;
    status: 'new' | 'processing' | 'completed' | 'converted' | 'reservation_requested' | 'answered';
    adminNote?: string;
    estimateUrl?: string;
    userId?: string;
    // Detailed fields
    phone: string;
    email: string;
    travelTypes: string[];
    accommodations: string[];
    vehicle: string;
    budget: string;
    additionalRequest: string;
    attachment?: File | Blob;
    createdAt: string;
    confirmed_price?: number;
    confirmed_start_date?: string;
    confirmed_end_date?: string;
    deposit?: number;
    deposit_status?: 'paid' | 'unpaid';
    balance_status?: 'paid' | 'unpaid';
    itineraryTemplateId?: string;
    itinerary_template_id?: string;
    documentContent?: ReservationDocContent | null;
    /** 발송 · 열람 기록과 병합 이력 (관리자 목록 — 서버 quote_tracking) */
    tracking?: QuoteTrackingInfo | null;
    document_content?: any;
}

const yenText = (n?: number) => `¥${Math.round(n || 0).toLocaleString('ja-JP')}`;

const parsePeopleCount = (value?: string) => {
    const matches = String(value || '').match(/\d+/g);
    if (!matches || matches.length === 0) return 1;
    return Math.max(1, matches.reduce((sum, count) => sum + parseInt(count, 10), 0));
};

const parseDocumentPricePerPerson = (content?: ReservationDocContent | null) => {
    const raw = content?.documentSettings?.overview?.pricePerPerson;
    const parsed = typeof raw === 'string' ? parseInt(raw.replace(/[^\d]/g, ''), 10) : Number(raw || 0);
    return Number.isFinite(parsed) ? parsed : 0;
};

const syncDocumentPrice = (content: ReservationDocContent | null, pricePerPerson: number): ReservationDocContent | null => {
    if (!content) return content;
    const settings = mergeDocumentSettings(content.documentSettings);
    return {
        ...content,
        documentSettings: {
            ...settings,
            overview: {
                ...settings.overview,
                pricePerPerson: pricePerPerson > 0 ? String(pricePerPerson) : settings.overview.pricePerPerson,
            },
        },
    };
};

const normalizeDocumentContent = (value: any): ReservationDocContent | null => {
    if (!value) return null;
    let parsed = value;
    for (let depth = 0; depth < 2 && typeof parsed === 'string'; depth += 1) {
        try { parsed = JSON.parse(parsed); } catch { return null; }
    }
    return parsed && typeof parsed === 'object' ? parsed as ReservationDocContent : null;
};

// Conversion Modal Component
export const ConvertSelectionModal: React.FC<{
    request: QuoteRequest | null;
    onClose: () => void;
    onConvert: (data: { startDate: string; endDate: string; totalAmount: number; deposit: number }) => void | Promise<void>;
}> = ({ request, onClose, onConvert }) => {
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [totalAmount, setTotalAmount] = useState(0);
    const [deposit, setDeposit] = useState(0);
    // 예약금은 팀당 ¥20,000 — 직접 고치기 전까지는 총액을 따라간다.
    const [depositEdited, setDepositEdited] = useState(false);
    const [busy, setBusy] = useState(false);
    const alive = useRef(true);
    useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

    useEffect(() => {
        if (!request) return;
        setDepositEdited(!!request.deposit); // 견적에 저장된 예약금이 있으면 그 값을 지킨다

        // 1순위: 이미 견적서에서 확정된 금액/날짜가 있으면 우선 사용
        // (견적 관리 화면은 camelCase, 통합 예약관리는 snake_case 로 넘겨준다)
        const confirmedStart = request.confirmed_start_date || (request as any).confirmedStartDate || '';
        const confirmedEnd = request.confirmed_end_date || (request as any).confirmedEndDate || '';
        if (confirmedStart) setStartDate(String(confirmedStart).substring(0, 10));
        if (confirmedEnd) setEndDate(String(confirmedEnd).substring(0, 10));
        if (request.confirmed_price) {
            setTotalAmount(request.confirmed_price);
            setDeposit(request.deposit || groupDeposit(request.confirmed_price));
            return;
        }

        // 2순위: 확정 데이터 없으면 period 문자열 파싱
        if (!confirmedStart && request.period && /[~〜～]/.test(request.period)) {
            const parts = request.period.split(/[~〜～]/).map(p => p.trim());
            if (parts.length === 2) {
                if (parts[0].includes('-') && parts[0].length >= 10) {
                    setStartDate(parts[0].substring(0, 10));
                    setEndDate(parts[1].substring(0, 10));
                } else if (parts[0].includes('.')) {
                    const year = new Date().getFullYear();
                    const [startMonth, startDay] = parts[0].split('.').map(n => n.padStart(2, '0'));
                    const [endMonth, endDay] = parts[1].split('.').map(n => n.padStart(2, '0'));
                    setStartDate(`${year}-${startMonth}-${startDay}`);
                    setEndDate(`${year}-${endMonth}-${endDay}`);
                }
            }
        }

        // 3순위: 견적 문서의 1인 요금 × 인원
        const docForPrice = parseQuoteDoc(request.documentContent ?? request.document_content);
        const perPerson = parseDocumentPricePerPerson(docForPrice);
        if (!request.confirmed_price && perPerson > 0) {
            const total = perPerson * parsePeopleCount(request.headcount);
            setTotalAmount(total);
            setDeposit(request.deposit || groupDeposit(total));
            return;
        }

        // 4순위: 금액은 예산 문자열에서 파싱
        if (!request.confirmed_price && request.budget) {
            const budgetMatch = request.budget.match(/(\d+)/);
            if (budgetMatch) {
                const budgetNum = parseInt(budgetMatch[1]) * 10000;
                setTotalAmount(budgetNum);
                setDeposit(groupDeposit(budgetNum));
            }
        }
    }, [request]);

    if (!request) return null;
    const convertDoc = parseQuoteDoc(request.documentContent ?? request.document_content);
    const convertDays = Array.isArray(convertDoc?.days) ? convertDoc.days.length : 0;
    const over = totalAmount > 0 && deposit > totalAmount;

    return (
        <Sheet
            title="예약으로 전환" onClose={onClose} locked={busy}
            description={<><b lang="ja">{request.name}</b>님의 견적을 정식 예약으로 바꿔요. 날짜와 금액만 확인해주세요</>}
            footer={<>
                <BoxButton disabled={busy} onClick={onClose}>취소</BoxButton>
                <BoxButton
                    variant="primary" disabled={busy}
                    onClick={async () => {
                        if (!startDate || !endDate || totalAmount <= 0) {
                            alert('날짜와 금액을 모두 입력해주세요.');
                            return;
                        }
                        if (endDate < startDate) {
                            alert('여행 종료일이 시작일보다 빨라요.');
                            return;
                        }
                        setBusy(true);
                        try { await onConvert({ startDate, endDate, totalAmount, deposit }); } finally { if (alive.current) setBusy(false); }
                    }}
                >{busy ? '만드는 중…' : '예약 만들고 확정하기'}</BoxButton>
            </>}
        >
            <div style={s('display:flex;flex-direction:column;gap:22px')}>
                <div style={s('padding:20px;border-radius:16px;background:(gray-50)')}>
                    <div style={s('font-size:13px;color:(gray-700)')}>현지에서 받을 잔금</div>
                    <span className="num" style={{ ...s('font-size:34px;font-weight:bold;line-height:135%'), color: over ? 'var(--seed-semantic-color-danger)' : undefined }}>{yenText(totalAmount - deposit)}</span>
                    <div style={s('margin:10px 0')}><Progress percent={totalAmount > 0 ? (deposit / totalAmount) * 100 : 0} /></div>
                    <div style={s('display:flex;justify-content:space-between;font-size:13px')}><span>예약금 <b className="num">{yenText(deposit)}</b></span><span>총액 <b className="num">{yenText(totalAmount)}</b></span></div>
                    {over && <p role="alert" style={s('margin-top:8px;font-size:13px;color:(red-700)')}>예약금이 총액보다 많아요</p>}
                </div>
                <div className="sdx-fields">
                    <TextField type="date" label="여행 시작일" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                    <TextField type="date" label="여행 종료일" min={startDate || undefined} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                </div>
                <NumberField label="총 확정 금액" suffix="엔" placeholder="0" value={totalAmount || ''} onValue={(v) => { const val = Number(v) || 0; setTotalAmount(val); if (!depositEdited) setDeposit(groupDeposit(val)); }} />
                <NumberField label="예약금 (팀당, 기본 ¥20,000)" suffix="엔" placeholder="0" value={deposit || ''} onValue={(v) => { setDepositEdited(true); setDeposit(Number(v) || 0); }} />
                <div style={s('padding:16px;display:flex;gap:12px;border-radius:16px;background:(gray-50)')}>
                    <span style={{ flex: 'none', color: convertDays > 0 ? 'var(--seed-scale-color-carrot-700)' : 'var(--seed-semantic-color-danger)' }}><SdIcon name={convertDays > 0 ? 'check' : 'warn'} size={20} /></span>
                    <p style={s('font-size:14px;line-height:150%')}>{convertDays > 0
                        ? `고객 정보, 인원, 금액과 견적서 일정 ${convertDays}일(관광지·숙소 사진 포함)이 확정 일정표로 그대로 옮겨져요. 전환하면 새 예약이 열리고 바로 보낼 수 있어요.`
                        : '아직 견적서 일정이 없어요. 전환은 되지만 확정 일정표는 예약 화면에서 새로 작성해야 해요. 견적 제안서를 먼저 작성하는 것이 좋아요.'}</p>
                </div>
            </div>
        </Sheet>
    );
};

/** 견적 상세 — 목록 대신 한 화면으로 열린다 (통합 예약 관리 · 맞춤견적 관리가 같이 씀) */
export const QuoteDetailModal: React.FC<{
    request: QuoteRequest | null;
    onClose: () => void;
    onSendEstimate: (url: string, note: string, priceDetail: any, startDate: string, endDate: string, itineraryTemplateId?: string, byHand?: boolean) => Promise<void>;
    onOpenConvert: () => void;
    onUpdateQuote: (id: string, updates: Partial<QuoteRequest>) => Promise<boolean | void>;
    initialEditorOpen?: boolean;
    activePage?: string;
    pageTitle?: string;
}> = ({ request, onClose, onSendEstimate, onOpenConvert, onUpdateQuote, initialEditorOpen, activePage = 'quotes', pageTitle = '맞춤견적 관리' }) => {
    const [estimateUrl, setEstimateUrl] = useState(request?.estimateUrl || '');
    const [adminNote, setAdminNote] = useState(request?.adminNote || '');
    const [toast, setToast] = useState('');
    const flash = (text: string) => { setToast(text); window.setTimeout(() => setToast(''), 1800); };
    const [previewSaving, setPreviewSaving] = useState(false);
    const [sending, setSending] = useState(false);

    // 맞춤 일정표 — 고객 견적 페이지에 함께 보낼 일정표 템플릿
    const [templatesList, setTemplatesList] = useState<any[]>([]);
    const [itineraryTemplateId, setItineraryTemplateId] = useState<string>(request?.itineraryTemplateId || request?.itinerary_template_id || '');
    const [quoteDocumentContent, setQuoteDocumentContent] = useState<ReservationDocContent | null>(
        normalizeDocumentContent(request?.documentContent || request?.document_content)
    );
    // 「견적 직접 만들기」로 방금 만든 견적이면 편집기를 바로 연다
    const [docEditorOpen, setDocEditorOpen] = useState(!!initialEditorOpen);
    // 중복 요청을 합쳤을 때 지워진 요청의 내용 (관리자만 — 서버 quote_tracking.merged)
    const mergedRequests: NonNullable<QuoteTrackingInfo['merged']> = Array.isArray(request?.tracking?.merged) ? request!.tracking!.merged! : [];
    const scrollToSec = (id: 'info' | 'quote' | 'rail') => document.getElementById(`qsec-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    useEffect(() => { window.scrollTo(0, 0); }, []);
    useEffect(() => {
        api.itineraryTemplates.list().then((d: any) => { if (Array.isArray(d)) setTemplatesList(d); }).catch(() => {});
    }, []);

    // --- Added for Centralized UI Integration ---
    const [priceDetail, setPriceDetail] = useState({
        totalAmount: request?.confirmed_price || ((parseDocumentPricePerPerson(normalizeDocumentContent(request?.documentContent || request?.document_content)) || 0) * parsePeopleCount(request?.headcount)),
        deposit: request?.deposit || 0,
        depositStatus: request?.deposit_status || 'unpaid',
        balanceStatus: request?.balance_status || 'unpaid',
        pricePerPerson: parseDocumentPricePerPerson(normalizeDocumentContent(request?.documentContent || request?.document_content)) || 0,
        peopleCount: parsePeopleCount(request?.headcount),
        manualTotal: Boolean(request?.confirmed_price)
    });

    // Confirmed Dates
    // 견적 관리 화면은 camelCase, 통합 예약관리는 snake_case 로 넘겨준다
    const [confirmedStartDate, setConfirmedStartDate] = useState(String(request?.confirmed_start_date || (request as any)?.confirmedStartDate || '').slice(0, 10));
    const [confirmedEndDate, setConfirmedEndDate] = useState(String(request?.confirmed_end_date || (request as any)?.confirmedEndDate || '').slice(0, 10));

    // Edit Mode State
    const [isEditing, setIsEditing] = useState(false);
    const [editForm, setEditForm] = useState({
        destination: '',
        headcount: '',
        period: '',
        budget: '',
        travelTypes: [] as string[],
        accommodations: [] as string[],
        vehicle: '',
        confirmedPrice: 0,
        deposit: 0
    });

    useEffect(() => {
        if (request) {
            setEstimateUrl(request.estimateUrl || '');
            setAdminNote(request.adminNote || '');
            setEditForm({
                destination: request.destination,
                headcount: request.headcount,
                period: request.period,
                budget: request.budget,
                travelTypes: request.travelTypes,
                accommodations: request.accommodations,
                vehicle: request.vehicle,
                confirmedPrice: request.confirmed_price || 0,
                deposit: request.deposit || 0
            });
            const content = normalizeDocumentContent(request.documentContent || request.document_content);
            const peopleCount = parsePeopleCount(request.headcount);
            const pricePerPerson = parseDocumentPricePerPerson(content) || (request.confirmed_price && peopleCount ? Math.round(request.confirmed_price / peopleCount) : 0);
            const calculatedTotal = pricePerPerson * peopleCount;
            // Reset priceDetail when request changes
            setPriceDetail({
                totalAmount: request.confirmed_price || calculatedTotal,
                deposit: request.deposit || 0,
                depositStatus: request.deposit_status || 'unpaid',
                balanceStatus: request.balance_status || 'unpaid',
                pricePerPerson,
                peopleCount,
                manualTotal: Boolean(request.confirmed_price && calculatedTotal && request.confirmed_price !== calculatedTotal)
            });
            setConfirmedStartDate(request.confirmed_start_date || '');
            setConfirmedEndDate(request.confirmed_end_date || '');
            setItineraryTemplateId(request.itineraryTemplateId || request.itinerary_template_id || '');
            setQuoteDocumentContent(content);
        }
        // 다른 견적을 열 때만 — 저장할 때마다 되돌리면 적던 안내문 · 날짜 · 금액이 사라진다
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [request?.id]);

    const handleSaveEdit = async () => {
        if (!request) return;

        const { destination, headcount, period, budget } = editForm;
        const saved = await onUpdateQuote(request.id, { destination, headcount, period, budget } as any);
        if (saved === false) return;
        const people = parsePeopleCount(headcount);
        if (people !== parsePeopleCount(request.headcount)) updatePeopleCount(people);
        setIsEditing(false);
    };

    if (!request) return null;

    // 문서 편집기 (견적용) — 고객 데이터 자동 채움, document_content 저장
    const quotePeople = priceDetail.peopleCount || parsePeopleCount(request.headcount);
    const quoteHeadcount = quotePeople === parsePeopleCount(request.headcount)
        ? request.headcount
        : `${quotePeople}名`;
    const quoteBalance = Math.max(0, (priceDetail.totalAmount || 0) - (priceDetail.deposit || 0));
    const updatePricePerPerson = (nextPricePerPerson: number) => {
        setPriceDetail(prev => {
            const peopleCount = prev.peopleCount || 1;
            const nextTotal = nextPricePerPerson * peopleCount;
            return {
                ...prev,
                pricePerPerson: nextPricePerPerson,
                totalAmount: prev.manualTotal ? prev.totalAmount : nextTotal,
                deposit: followDeposit(prev.deposit, prev.totalAmount, nextTotal),
            };
        });
    };
    const updatePeopleCount = (nextPeopleCount: number) => {
        setPriceDetail(prev => {
            const peopleCount = Math.max(1, nextPeopleCount || 1);
            const nextTotal = (prev.pricePerPerson || 0) * peopleCount;
            return {
                ...prev,
                peopleCount,
                totalAmount: prev.manualTotal ? prev.totalAmount : nextTotal,
                deposit: followDeposit(prev.deposit, prev.totalAmount, nextTotal),
            };
        });
    };
    const updateManualTotal = (manualTotal: boolean) => {
        setPriceDetail(prev => ({
            ...prev,
            manualTotal,
            totalAmount: manualTotal ? prev.totalAmount : (prev.pricePerPerson || 0) * (prev.peopleCount || 1),
        }));
    };
    const docTripLength = (() => {
        if (!confirmedStartDate || !confirmedEndDate) return '';
        const s = new Date(confirmedStartDate); const e = new Date(confirmedEndDate);
        const ms = e.getTime() - s.getTime();
        if (isNaN(ms) || ms < 0) return '';
        const nights = Math.round(ms / 86400000);
        return `${nights}泊${nights + 1}日`;
    })();
    const docCustomer = {
        tripNumber: quoteNoOf(request).replace(/^#/, ''),
        period: request.period || '',
        tripLength: docTripLength || undefined,
        headcount: quoteHeadcount || '',
        name: request.name,
        tripType: request.destination,
        totalAmount: priceDetail.totalAmount || undefined,
        deposit: priceDetail.deposit || undefined,
        localAmount: priceDetail.totalAmount ? quoteBalance : undefined,
        peopleCount: quotePeople || undefined,
    };
    const templateToDocumentContent = (templateId: string): ReservationDocContent | null => {
        const tpl = templatesList.find((t: any) => t.id === templateId);
        if (!tpl) return null;
        const decoded = decodeTemplateDescription(tpl.description || '');
        let templateDays: any[] = [];
        try { templateDays = typeof tpl.days === 'string' ? JSON.parse(tpl.days || '[]') : (tpl.days || []); } catch { templateDays = []; }
        return {
            name: tpl.name || '',
            description: decoded.description || '',
            days: structuredClone(templateDays),
            documentSettings: structuredClone(decoded.documentSettings),
        };
    };
    const docInitialContent: ReservationDocContent | null = (() => {
        const dc = quoteDocumentContent;
        if (dc && (Array.isArray(dc.days) || dc.documentSettings)) {
            return syncDocumentPrice({ name: dc.name || '', description: dc.description || '', days: dc.days || [], documentSettings: mergeDocumentSettings(dc.documentSettings) }, priceDetail.pricePerPerson);
        }
        return syncDocumentPrice(templateToDocumentContent(itineraryTemplateId), priceDetail.pricePerPerson);
    })();
    const saveQuoteDoc = async (content: ReservationDocContent, dates?: { startDate: string; endDate: string }, pricing?: DocPricing) => {
        // 간단 편집기 — 고객정보(인원·날짜)·금액을 편집기에서 바로 받아 견적에 그대로 저장
        if (pricing) {
            const headcount = pricing.people === parsePeopleCount(request.headcount) ? request.headcount : `大人${pricing.people}名`;
            setPriceDetail(prev => ({ ...prev, pricePerPerson: pricing.pricePerPerson, peopleCount: pricing.people, totalAmount: pricing.total, deposit: pricing.deposit, manualTotal: false }));
            if (dates) { setConfirmedStartDate(dates.startDate); setConfirmedEndDate(dates.endDate); }
            setQuoteDocumentContent(content);
            const saved = await onUpdateQuote(request.id, {
                itineraryTemplateId,
                documentContent: content,
                headcount,
                confirmed_price: pricing.total,
                deposit: pricing.deposit,
                ...(dates ? { confirmed_start_date: dates.startDate || null, confirmed_end_date: dates.endDate || null } : {}),
            } as any);
            if (saved === false) throw new Error('견적 저장에 실패했습니다.');
            return;
        }
        const incomingPricePerPerson = parseDocumentPricePerPerson(content);
        const syncedPricePerPerson = incomingPricePerPerson || priceDetail.pricePerPerson;
        const syncedContent = syncDocumentPrice(content, syncedPricePerPerson) || content;
        const peopleCount = priceDetail.peopleCount || quotePeople || 1;
        const nextTotal = incomingPricePerPerson > 0 && !priceDetail.manualTotal
            ? incomingPricePerPerson * peopleCount
            : priceDetail.totalAmount;
        const nextDeposit = priceDetail.deposit || groupDeposit(nextTotal);
        if (incomingPricePerPerson > 0 && incomingPricePerPerson !== priceDetail.pricePerPerson) {
            setPriceDetail(prev => ({
                ...prev,
                pricePerPerson: incomingPricePerPerson,
                totalAmount: nextTotal,
                deposit: nextDeposit,
            }));
        }
        setQuoteDocumentContent(syncedContent);
        const saved = await onUpdateQuote(request.id, {
            itineraryTemplateId,
            documentContent: syncedContent,
            confirmed_price: nextTotal,
            deposit: nextDeposit,
        } as any);
        if (saved === false) return;
        // 저장 검증 — 서버에 실제로 일정이 남았는지 재조회로 확인.
        // 세션 만료(401)·마이그레이션 누락 등으로 조용히 실패하면 고객 미리보기에
        // 「準備中」만 떠서 원인을 알 수 없으므로, 여기서 바로 드러낸다.
        try {
            const fresh: any = await api.quotes.get(request.id);
            const savedDays = fresh?.documentContent?.days ?? fresh?.itinerary?.days;
            if (!Array.isArray(savedDays) || savedDays.length === 0) {
                alert('일정이 서버에 저장되지 않았습니다.\n\n관리자 로그인이 풀렸을 수 있습니다 — 로그인 상태를 확인하고 다시 저장해 주세요.\n반복되면 /api/migrate-db 실행이 필요할 수 있습니다.');
            }
        } catch { /* 재조회 실패는 무시 — 저장 실패는 위 update 에러로 이미 드러남 */ }
    };
    const saveQuoteBasics = async (): Promise<boolean> => {
        const syncedContent = syncDocumentPrice(quoteDocumentContent, priceDetail.pricePerPerson);
        if (syncedContent) setQuoteDocumentContent(syncedContent);
        const saved = await onUpdateQuote(request.id, {
            headcount: quoteHeadcount,
            confirmed_price: priceDetail.totalAmount,
            deposit: priceDetail.deposit,
            confirmed_start_date: confirmedStartDate,
            confirmed_end_date: confirmedEndDate,
            itineraryTemplateId,
            documentContent: syncedContent,
        } as any);
        return saved !== false;
    };
    const handleTemplateChange = async (templateId: string) => {
        setItineraryTemplateId(templateId);
        const content = templateId ? templateToDocumentContent(templateId) : null;
        const incomingPricePerPerson = parseDocumentPricePerPerson(content);
        const syncedContent = syncDocumentPrice(content, incomingPricePerPerson || priceDetail.pricePerPerson);
        if (incomingPricePerPerson > 0) {
            const nextTotal = incomingPricePerPerson * (priceDetail.peopleCount || quotePeople || 1);
            setPriceDetail(prev => ({
                ...prev,
                pricePerPerson: incomingPricePerPerson,
                totalAmount: prev.manualTotal ? prev.totalAmount : nextTotal,
                deposit: followDeposit(prev.deposit, prev.totalAmount, nextTotal),
            }));
        }
        setQuoteDocumentContent(syncedContent);
        const saved = await onUpdateQuote(request.id, {
            itineraryTemplateId: templateId,
            documentContent: syncedContent,
        } as any);
        if (saved === false) return;
    };

    const QUOTE_STATUS_KO: Record<string, string> = {
        new: '신규 요청', processing: '견적 작성 중', answered: '견적 발송 완료', reservation_requested: '예약 요청', converted: '예약 전환 완료', completed: '완료',
    };
    /** 요청 확인 → 견적 작성 → 고객 발송 → 예약 요청 → 예약 전환 */
    const WORKFLOW = ['new', 'processing', 'answered', 'reservation_requested', 'converted'];
    const finished = request.status === 'converted' || request.status === 'completed';
    const doneSteps = finished ? WORKFLOW.length : Math.max(0, WORKFLOW.indexOf(request.status));
    const hasQuoteItinerary = (docInitialContent?.days?.length ?? 0) > 0;
    const hasQuoteSchedule = hasQuoteItinerary || Boolean(confirmedStartDate && confirmedEndDate);
    const effectivePricePerPerson = priceDetail.pricePerPerson || parseDocumentPricePerPerson(docInitialContent);
    const effectiveTotalAmount = priceDetail.totalAmount || (effectivePricePerPerson * (priceDetail.peopleCount || quotePeople || 1));
    const effectiveDeposit = priceDetail.deposit || (effectiveTotalAmount > 0 ? groupDeposit(effectiveTotalAmount) : 0);
    const missingSendItems = [
        !request.destination || !request.headcount || !request.period ? '여행 조건' : '',
        !hasQuoteSchedule ? '제안 일정 또는 시작/종료일' : '',
        effectiveTotalAmount <= 0 ? '총 견적금액' : '',
        effectiveTotalAmount < effectiveDeposit ? '예약금(총액보다 많아요)' : '',
    ].filter(Boolean);
    // 발송 필수 = 여행 조건 + 제안 일정(문서 일정 또는 날짜) + 금액. 견적서 링크/안내문은 선택.
    const canSendEstimate = missingSendItems.length === 0;
    const quickNotes = [
        {
            label: '기본 안내',
            text: 'お見積りをご確認ください。日程・料金に問題がなければ、予約相談へお進みください。',
        },
        {
            label: '상담 유도',
            text: 'ご希望条件に合わせて日程と料金を調整しました。ご不明点や変更希望があればお気軽にご相談ください。',
        },
    ];

    const handleSend = async (byHand = false) => {
        if (sending) return;
        if (!canSendEstimate) {
            alert(`견적 발송 전에 아래 항목을 확인해 주세요.\n\n- ${missingSendItems.join('\n- ')}`);
            scrollToSec('quote');
            return;
        }
        if (byHand && !window.confirm(HAND_OVER_CONFIRM)) return;
        const normalizedPriceDetail = {
            ...priceDetail,
            pricePerPerson: effectivePricePerPerson,
            totalAmount: effectiveTotalAmount,
            deposit: effectiveDeposit,
        };
        const syncedContent = syncDocumentPrice(quoteDocumentContent, normalizedPriceDetail.pricePerPerson);
        if (syncedContent) setQuoteDocumentContent(syncedContent);
        setSending(true);
        try {
            const saved = await onUpdateQuote(request.id, {
                headcount: quoteHeadcount,
                confirmed_price: normalizedPriceDetail.totalAmount,
                deposit: normalizedPriceDetail.deposit,
                confirmed_start_date: confirmedStartDate,
                confirmed_end_date: confirmedEndDate,
                itineraryTemplateId,
                documentContent: syncedContent,
            } as any);
            if (saved === false) return;
            await onSendEstimate(estimateUrl, adminNote, normalizedPriceDetail, confirmedStartDate, confirmedEndDate, itineraryTemplateId, byHand);
        } finally {
            setSending(false);
        }
    };
    const estimatePageUrl = `${window.location.origin}/estimate/${request.id}`;
    const quoteSent = request.status === 'answered';
    const follow = quoteFollowUp(request as unknown as QuoteLike);
    const { sendFailed } = follow;
    const failedReason = sendErrorReason(request.tracking?.sendError);
    const handlePreview = async () => {
        if (previewSaving) return;
        if (!quoteSent && !hasQuoteItinerary) {
            const shouldEdit = window.confirm('일정표가 아직 없어 고객 화면에는 「準備中」로 표시돼요.\n문서 편집기를 열어 일정을 만들까요?\n\n(취소를 누르면 현재 금액을 저장한 뒤 미리보기를 엽니다)');
            if (shouldEdit) {
                setDocEditorOpen(true);
                return;
            }
        }

        // 팝업 차단을 피하려고 사용자 클릭 시점에 창을 먼저 만들고,
        // 현재 입력값 저장이 끝난 뒤 최신 고객 페이지로 이동시킨다.
        const previewWindow = window.open('about:blank', '_blank');
        if (previewWindow) {
            previewWindow.document.title = '견적 미리보기 준비 중';
            previewWindow.document.body.textContent = '최신 견적 내용을 저장하는 중입니다…';
        }

        setPreviewSaving(true);
        try {
            const saved = await saveQuoteBasics();
            if (!saved) {
                previewWindow?.close();
                return;
            }
            if (!previewWindow) {
                alert('견적 내용은 저장되었습니다. 브라우저에서 팝업을 허용한 뒤 미리보기를 다시 눌러 주세요.');
                return;
            }
            previewWindow.location.replace(`${estimatePageUrl}?preview=${Date.now()}`);
        } finally {
            setPreviewSaving(false);
        }
    };
<<<<<<< HEAD
    const quoteDocStatusText = sendFailed
=======
    const quoteDocStatusText = request.status === 'reservation_requested'
        ? '고객이 이 견적으로 예약을 요청했어요'
        : sendFailed
>>>>>>> fix/admin-month-chart
        ? '메일이 나가지 않았어요. 다시 보내주세요'
        : quoteSent
            ? follow.byHand ? '직접 전달했어요 · 메일로도 보낼 수 있어요' : '보냈어요 · 다시 보낼 수 있어요'
            : !canSendEstimate
                ? `${hasQuoteItinerary ? '일정을 작성했어요 · ' : ''}${missingSendItems[0]} 확인이 필요해요`
                : hasQuoteItinerary ? '작성했어요 · 발송 대기' : '금액만 보낼 수 있어요';
    const copyEstimatePageUrl = async () => {
        await navigator.clipboard.writeText(estimatePageUrl);
        flash('링크를 복사했어요');
    };
    const copyEstimateCustomerMessage = async () => {
        const message = [
            `${request.name}様`,
            '',
            'お見積りのご用意ができました。',
            '下記リンクより日程・料金をご確認ください。',
            estimatePageUrl,
            '',
            '内容に問題がなければ、ページ内の予約相談へお進みください。',
        ].join('\n');
        await navigator.clipboard.writeText(message);
        flash('고객 안내문을 복사했어요');
    };
    const nextAction = (() => {
        if (finished) return null;
        if (request.status === 'reservation_requested') return { label: '예약으로 전환하기', desc: '고객이 예약을 요청했어요', onClick: onOpenConvert };
        if (!canSendEstimate) return { label: hasQuoteItinerary ? '금액 확인하기' : '견적서 만들기', desc: `${missingSendItems[0]} 확인이 필요해요`, onClick: () => (hasQuoteItinerary ? scrollToSec('quote') : setDocEditorOpen(true)) };
        if (!request.email && request.status !== 'answered') return { label: '직접 전달했어요', desc: '메일 주소가 없어요. 링크를 복사해 보낸 뒤 눌러주세요', onClick: () => void handleSend(true) };
        if (sendFailed) return { label: sending ? '보내는 중…' : '다시 보내기', desc: `메일이 나가지 않았어요. ${failedReason}`, onClick: () => void handleSend() };
        if (request.status !== 'answered') return { label: sending ? '보내는 중…' : '견적 보내기', desc: '입력이 끝났어요. 고객에게 보내주세요', onClick: () => void handleSend() };
        return { label: sending ? '보내는 중…' : '견적 다시 보내기', desc: '고객의 예약 요청을 기다려요', onClick: () => void handleSend(!request.email) };
    })();

    /** 희망 일정 — 확정한 날짜가 있으면 그 날짜, 없으면 고객이 적은 기간 */
    const wish = periodDates(request.period);
    const tripStart = confirmedStartDate || wish.start || '';
    const tripEnd = confirmedEndDate || (confirmedStartDate ? '' : wish.end) || '';
    const md = (d: string) => d.slice(5, 10).replace('-', '.');
    const mdKo = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;
<<<<<<< HEAD
    const expiry = follow.daysLeft === null
=======
    const requested = request.status === 'reservation_requested';
    const expiry = requested ? '예약 요청됨' : follow.daysLeft === null
>>>>>>> fix/admin-month-chart
        ? quoteSent ? '기한 없음' : '발송 전'
        : follow.daysLeft < 0 ? '만료됨' : follow.daysLeft === 0 ? '오늘' : `D-${follow.daysLeft}`;
    const viewNote = !quoteSent ? '' : follow.viewed ? `고객 열람 ${follow.viewCount}회` : follow.tracked ? '고객 미열람' : '열람 기록 없음';
    const askedOn = String(request.createdAt || request.date || '').match(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);

    return (
        <AdminLayout seed activePage={activePage} title={pageTitle} crumb={quoteNoOf(request)} onCrumbBack={onClose}>
            <div style={s('display:flex;align-items:center')}>
                <button type="button" className="sdx-back" onClick={onClose}><SdIcon name="left" />목록으로</button>
            </div>

            <section className="sdx-hero with-art">
                <div className="sdx-hero-art" style={s('flex:0 1 220px;min-width:170px;margin-bottom:-24px')}><GerArt /></div>
                <div style={s('flex:1 1 560px;min-width:0;display:flex;flex-direction:column;gap:22px')}>
                    <div style={s('display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px')}>
                        <div style={s('flex:1 1 340px;min-width:0')}>
                            <p style={s('font-size:14px;line-height:150%;color:(gray-700)')}>맞춤견적 · <span className="num">{quoteNoOf(request)}</span> · {sendFailed ? '메일 발송 실패' : QUOTE_STATUS_KO[request.status] || request.status}</p>
                            <h1 lang="ja" style={s('margin-top:2px;font-size:26px;font-weight:bold;line-height:135%')}>{request.destination || '맞춤 견적'}</h1>
                            <p style={s('margin-top:4px;font-size:14px;line-height:150%')}><b>{request.name}</b>{askedOn && ` · ${Number(askedOn[2])}월 ${Number(askedOn[3])}일 요청`}</p>
                        </div>
                        <div className="sdx-next">
                            <div style={s('flex:1;min-width:0;display:flex;flex-direction:column;gap:7px')}>
                                <div style={s('display:flex;justify-content:space-between;font-size:13px')}><b>{nextAction ? '다음 할 일' : '모두 끝났어요'}</b><span className="num">{doneSteps} / {WORKFLOW.length}</span></div>
                                <Progress percent={(doneSteps / WORKFLOW.length) * 100} />
                                <span style={s('font-size:12px;line-height:135%;color:(gray-700)')}>{nextAction ? nextAction.desc : '예약 전환까지 끝난 견적이에요'}</span>
                            </div>
                            {nextAction && <BoxButton variant="primary" onClick={nextAction.onClick} disabled={sending}>{nextAction.label}</BoxButton>}
                        </div>
                    </div>
                    <div className="sdx-tiles">
                        <Tile icon="calendar" label="희망 일정" value={tripStart ? md(tripStart) : '미정'} note={tripEnd ? `${mdKo(tripEnd)}까지` : ''} valueSize={22} onClick={() => scrollToSec('quote')} />
                        <Tile icon="person" label="인원" value={quotePeople} note="명" valueSize={22} onClick={() => scrollToSec('quote')} />
                        <Tile icon="i-wallet" label="총 견적" value={effectiveTotalAmount > 0 ? yenText(effectiveTotalAmount) : '미정'} valueSize={20} onClick={() => scrollToSec('quote')} />
                        <Tile icon="clock" label="견적 만료" value={expiry} note={viewNote} valueSize={20} onClick={() => scrollToSec('rail')} />
                    </div>
                </div>
            </section>

            <div className="sdx-row" style={{ alignItems: 'flex-start' }}>
                <div className="sdx-col-main">
                    <div className="sdx-row" id="qsec-info">
                        <Panel title="신청자" style={{ flex: '1 1 280px' }}>
                            <InfoList rows={[['이름', request.name], ['연락처', <span key="t" className="num">{request.phone || '–'}</span>], ['이메일', request.email || '–']]} />
                        </Panel>
<<<<<<< HEAD
                        <Panel title="여행 조건" style={{ flex: '1 1 280px' }} right={isEditing ? undefined : <TextButton onClick={() => setIsEditing(true)}>정보 수정</TextButton>}>
=======
                        <Panel title="여행 조건" style={{ flex: '1 1 280px' }} right={isEditing ? undefined : <TextButton onClick={() => { setEditForm((f) => ({ ...f, destination: request.destination, headcount: request.headcount, period: request.period, budget: request.budget })); setIsEditing(true); }}>정보 수정</TextButton>}>
>>>>>>> fix/admin-month-chart
                            {isEditing ? <>
                                <TextField label="여행지" value={editForm.destination || ''} onChange={(e) => setEditForm({ ...editForm, destination: e.target.value })} />
                                <div className="sdx-fields">
                                    <TextField label="인원" value={editForm.headcount || ''} onChange={(e) => setEditForm({ ...editForm, headcount: e.target.value })} />
                                    <TextField label="예산" value={editForm.budget || ''} onChange={(e) => setEditForm({ ...editForm, budget: e.target.value })} />
                                </div>
                                <TextField label="희망 일정" value={editForm.period || ''} onChange={(e) => setEditForm({ ...editForm, period: e.target.value })} />
                                <div style={s('display:flex;justify-content:flex-end;gap:8px')}>
                                    <BoxButton onClick={() => { setEditForm((f) => ({ ...f, destination: request.destination, headcount: request.headcount, period: request.period, budget: request.budget })); setIsEditing(false); }}>취소</BoxButton>
                                    <BoxButton variant="secondary" onClick={handleSaveEdit}>저장하기</BoxButton>
                                </div>
                            </> : (
                                <InfoList rows={[
                                    ['여행지', <span key="d" lang="ja">{request.destination || '미정'}</span>],
                                    ['인원', <span key="h" lang="ja">{request.headcount || '미정'}</span>],
                                    ['희망 일정', <span key="p" className="num">{request.period || '미정'}</span>],
                                    ['예산 / 차량', <span key="b" lang="ja">{request.budget || '미정'} · {request.vehicle || '차량 미정'}</span>],
                                ]} />
                            )}
                        </Panel>
                    </div>
                    <Panel title="상세 요청">
                        {(request.travelTypes || []).length + (request.accommodations || []).length > 0 && (
                            <div style={s('display:flex;flex-wrap:wrap;gap:6px')}>
                                {[...(request.travelTypes || []), ...(request.accommodations || [])].map((t, i) => <Pill key={`${t}-${i}`}><span lang="ja">{t}</span></Pill>)}
                            </div>
                        )}
                        {request.additionalRequest
                            ? <p lang="ja" style={s('padding:16px;border-radius:16px;background:(gray-50);font-size:15px;line-height:162%;white-space:pre-wrap;overflow-wrap:anywhere')}>{request.additionalRequest}</p>
                            : <p style={s('font-size:14px;line-height:150%;color:(gray-700)')}>추가 요청이 없어요</p>}
                    </Panel>
                    {mergedRequests.length > 0 && (
                        <Panel title={`합친 요청 ${mergedRequests.length}건`} sub="같은 고객의 중복 요청을 합쳤을 때 지운 요청이에요">
                            {mergedRequests.map((m) => (
                                <div key={m.id} style={s('padding-top:14px;border-top:1px solid (gray-200);font-size:14px;line-height:150%')}>
                                    <b>{[m.destination, m.headcount, m.period, m.budget].filter(Boolean).join(' · ')}</b>
                                    <div>{[m.name, m.email, m.phone].filter(Boolean).join(' · ')}</div>
                                    <div className="num" style={s('font-size:13px;color:(gray-700)')}>#{String(m.id).slice(0, 6)} · 접수 {String(m.createdAt || '').slice(0, 10)} · 합침 {String(m.mergedAt || '').slice(0, 10)}</div>
                                    {m.request && <p lang="ja" style={{ marginTop: 6, whiteSpace: 'pre-wrap' }}>{m.request}</p>}
                                </div>
                            ))}
                        </Panel>
                    )}
                    <Panel id="qsec-quote" title="일정과 금액" right={<BoxButton onClick={() => void saveQuoteBasics().then((ok) => { if (ok) flash('일정과 금액을 저장했어요'); })}>일정·금액 저장하기</BoxButton>}>
                        <div className="sdx-fields">
                            <TextField type="date" label="시작일" value={confirmedStartDate} onChange={(e) => setConfirmedStartDate(e.target.value)} />
                            <TextField type="date" label="종료일" min={confirmedStartDate || undefined} value={confirmedEndDate} onChange={(e) => setConfirmedEndDate(e.target.value)} />
                            <NumberField label="인원" suffix="명" style={{ flex: '.6 1 90px' }} value={priceDetail.peopleCount} onValue={(v) => updatePeopleCount(Number(v))} />
                        </div>
                        <div className="sdx-fields">
                            <NumberField label="1인 기준가" suffix="엔" placeholder="0" value={priceDetail.pricePerPerson || ''} onValue={(v) => updatePricePerPerson(Number(v) || 0)} />
                            <NumberField label="총 견적금액" suffix="엔" placeholder="0" readOnly={!priceDetail.manualTotal} value={priceDetail.totalAmount || ''} onValue={(v) => setPriceDetail((prev) => ({ ...prev, totalAmount: Number(v) || 0 }))} />
                            <NumberField label="예약금 (팀당)" suffix="엔" placeholder="0" value={priceDetail.deposit || ''} onValue={(v) => setPriceDetail({ ...priceDetail, deposit: Number(v) || 0 })} />
                        </div>
                        <div style={s('display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px')}>
                            <Checkbox checked={priceDetail.manualTotal} onChange={updateManualTotal}>총 견적금액을 직접 입력할게요</Checkbox>
                            <span style={s('font-size:14px;color:(gray-700)')}>현지에서 받을 잔금 <b className="num" style={s('color:(gray-900)')}>{yenText(quoteBalance)}</b></span>
                        </div>
                    </Panel>
                </div>

                <div className="sdx-col-rail">
                    <Panel id="qsec-rail" title="문서와 고객 발송" right={<Pill>{doneSteps >= 2 ? 1 : 0} / 1 완료</Pill>}>
                        <div className="sdx-soft">
                            <div style={s('display:flex;align-items:center;gap:12px')}>
                                <span className={`sdx-ico${sendFailed ? ' red' : ''}`}><SdIcon name={sendFailed ? 'warn' : 'doc'} size={20} /></span>
                                <div style={s('flex:1;min-width:0')}>
                                    <div style={s('font-size:15px;font-weight:bold;line-height:135%')}>견적 제안서</div>
                                    <div style={s('font-size:13px;line-height:150%;color:(gray-700)')}>{quoteDocStatusText}</div>
                                </div>
                            </div>
                            {!quoteSent && (
                                <SelectBox aria-label="일정표 템플릿" value={itineraryTemplateId} onValue={(v) => void handleTemplateChange(v)}>
                                    <option value="">일정표 없음 (비용만 안내)</option>
                                    {templatesList.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                                </SelectBox>
                            )}
                            <div style={s('display:flex;align-items:center;gap:6px')}>
                                <div style={s('flex:1;min-width:0')}>
                                    <BoxButton
                                        full variant={quoteSent ? 'tertiary' : 'secondary'} className={quoteSent ? 'on-soft' : ''} disabled={sending || !request.email} onClick={() => void handleSend()}
                                        title={!request.email ? '고객 메일 주소가 없어요' : !canSendEstimate ? `확인 필요: ${missingSendItems.join(', ')}` : undefined}
                                    >{sending ? '보내는 중…' : quoteSent || sendFailed ? '다시 보내기' : '고객에게 보내기'}</BoxButton>
                                </div>
                                <IconButton icon="edit" label={hasQuoteItinerary ? '견적 제안서 편집' : '견적 제안서 만들기'} onClick={() => setDocEditorOpen(true)} />
                                <IconButton icon="eye" label="견적 제안서 미리보기" disabled={previewSaving} onClick={() => void handlePreview()} />
                                <IconButton icon="link" label="견적 제안서 링크 복사" onClick={() => void copyEstimatePageUrl()} />
                            </div>
                        </div>
                        {/* 사이트 예약 요청뿐 아니라 LINE·메일로 확정한 경우에도 바로 전환할 수 있게 발송된 견적에도 표시 */}
                        {(request.status === 'reservation_requested' || request.status === 'answered') && (
                            <BoxButton full variant="secondary" onClick={onOpenConvert} title="견적서 일정, 사진, 금액을 그대로 옮겨 예약과 확정 일정표를 만들어요">예약으로 전환하기</BoxButton>
                        )}
                        <div style={s('padding-top:8px;border-top:1px solid (gray-200)')}>
                            <button type="button" className="sdx-linkrow" onClick={() => void copyEstimateCustomerMessage()}><SdIcon name="copy" size={20} /><span><b>고객 안내문 복사</b><small>견적 페이지 링크와 확인 안내를 함께 복사해요</small></span></button>
                            <button type="button" className="sdx-linkrow" onClick={() => void copyEstimatePageUrl()}><SdIcon name="link" size={20} /><span><b>고객 페이지 링크 복사</b><small>고객이 견적과 일정을 확인하는 페이지예요</small></span></button>
                            {(!quoteSent || sendFailed) && !['reservation_requested', 'converted', 'completed'].includes(request.status) && (
                                <button type="button" className="sdx-linkrow" disabled={sending} onClick={() => void handleSend(true)}><SdIcon name="check" size={20} /><span><b>직접 전달했어요</b><small>LINE이나 Gmail로 링크를 보냈으면 눌러주세요. 메일은 나가지 않아요</small></span></button>
                            )}
                        </div>
                    </Panel>
                    <Panel title="고객 안내문">
                        <div style={s('display:flex;flex-wrap:wrap;gap:8px')}>
                            {quickNotes.map((note) => <BoxButton key={note.label} onClick={() => setAdminNote(note.text)}>{note.label}</BoxButton>)}
                        </div>
                        <MultilineTextField rows={3} aria-label="고객에게 함께 보낼 안내문 (선택)" placeholder="고객에게 함께 보낼 안내문 (선택, 일본어)" value={adminNote} onChange={(e) => setAdminNote(e.target.value)} />
                        <TextField type="url" label="외부 견적서 링크 (선택)" placeholder="비우면 시스템 견적 페이지로 보내요" value={estimateUrl} onChange={(e) => setEstimateUrl(e.target.value)} />
                    </Panel>
                </div>
            </div>

            {toast && <div role="status" className="sdx-toast"><SdIcon name="check" size={18} />{toast}</div>}

            <ReservationDocumentEditor
                open={docEditorOpen}
                onClose={() => setDocEditorOpen(false)}
                title={`${request.name || '고객'} · 見積提案書`}
                customer={docCustomer}
                initialContent={docInitialContent}
                onSave={saveQuoteDoc}
                previewMode="quote"
                // 확정 날짜가 없으면 고객이 적은 희망 일정(예: 2027-08-01 ~ 2027-08-04)으로
                tourStartDate={confirmedStartDate || periodDates(request.period).start}
                tourEndDate={confirmedEndDate || (confirmedStartDate ? '' : periodDates(request.period).end)}
                previewUrl={estimatePageUrl}
                marginOwner={{ kind: 'quote', id: request.id }}
            />
        </AdminLayout>
    );
};
