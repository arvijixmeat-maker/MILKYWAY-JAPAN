import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { keysToCamel, keysToSnake } from '../utils/mapKeys';
import { AdminLayout } from '../components/admin/AdminLayout';
import { Icon } from '../components/admin/console/Icon';
import { sendNotificationEmail } from '../lib/email';
import { HAND_OVER_CONFIRM, saveAndSendQuote, sendQuoteMail, type QuoteSendResult } from '../components/admin/quoteSend';
import type { QuoteRequest } from '../components/admin/QuoteModals';
import { QuoteDetailModal, ConvertSelectionModal } from '../components/admin/QuoteModals';
import { buildReservationFromQuote } from '../components/admin/quoteConvert';
import { Mail, Layers } from 'lucide-react';
import { Badge, Notice } from '../components/admin/ui';
import { groupDuplicates, parseServerTime, quoteFollowUp, type FollowUp, type QuoteLike } from '../components/admin/quoteFollowUp';
import { FollowUpBadges, MergeModal, ReminderModal, type MergeItem } from '../components/admin/QuoteFollowUpParts';
import { fmtAdminDate, fmtAdminShortDateTime, parseAdminDate } from '../components/admin/ui/date';
import { matchesQuoteNumber, quoteNoOf } from '../components/admin/recordNo';

// 병합으로 지울 수 있는 상태 (서버 MERGEABLE_STATUSES 와 같음) — 고객에게 보낸 견적은 지우면 링크가 죽는다
const MERGEABLE = new Set(['new', 'pending', 'processing']);



// Local Modal definitions removed in favor of centralized QuoteModals.tsx


/**
 * 견적 상태 — 견적표(quotes.status)에서 실제로 쓰는 값만.
 * (예전에는 예약 상태(입금 대기 · 결제 완료 · 예약 확정 · 취소됨)가 섞여 있어, 고르면 견적이 어느 필터에도 안 잡혔다)
 */
const QUOTE_STATUS_OPTIONS: Array<{ key: string; tone: string; label: string }> = [
    { key: 'new', tone: 'b-new', label: '신규' },
    { key: 'processing', tone: 'b-new', label: '작성중' },
    { key: 'answered', tone: 'b-sent', label: '발송됨' },
    { key: 'reservation_requested', tone: 'b-wait', label: '예약 요청' },
    { key: 'converted', tone: 'b-new', label: '예약 전환' },
    { key: 'completed', tone: 'b-new', label: '답변완료' },
];

/** 목록의 상태 버튼 + 메뉴 — 화면 밖(모듈)에 두어야 목록이 다시 그려질 때 메뉴가 저절로 닫히지 않는다 */
const QuoteStatusDropdown = ({ status, onChange, fallback }: { status: string, onChange: (s: QuoteRequest['status']) => void, fallback: { tone: string; label: string } }) => {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = React.useRef<HTMLDivElement>(null);

    // Close dropdown when clicking outside
    React.useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const current = QUOTE_STATUS_OPTIONS.find(o => o.key === status || (status === 'pending' && o.key === 'new')) || fallback;

    const handleSelect = (newStatus: string) => {
        onChange(newStatus as any);
        setIsOpen(false);
    };

    return (
        <div className="statusdd" ref={dropdownRef}>
            <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setIsOpen(!isOpen); }}
                className={`badge ${current.tone} statusdd-btn`}
            >
                <span className="pulse" />
                {current.label}
                <Icon name="expand_more" />
            </button>

            {isOpen && (
                <div className="statusdd-menu" onClick={(e) => e.stopPropagation()}>
                    {QUOTE_STATUS_OPTIONS.map((opt) => (
                        <button
                            key={opt.key}
                            type="button"
                            onClick={() => handleSelect(opt.key)}
                            className={`statusdd-item${status === opt.key ? ' on' : ''}`}
                        >
                            <span className={`sd-dot ${opt.tone}`} />
                            {opt.label}
                            {status === opt.key && <Icon name="check" style={{ marginLeft: 'auto', fontSize: 16 }} />}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

export const AdminQuoteManage: React.FC = () => {
    const navigate = useNavigate();
    // Filter States
    const [searchTerm, setSearchTerm] = useState('');
    const [filterStatus, setFilterStatus] = useState('전체 상태');
    // Pagination State
    const [currentPage, setCurrentPage] = useState(1);
    // 한 페이지 20줄(예전 8줄) + 접수일 정렬
    const itemsPerPage = 20;
    const [sortNewest, setSortNewest] = useState(true);
    // Modal State
    const [selectedRequest, setSelectedRequest] = useState<any>(null);
    const [isConvertModalOpen, setIsConvertModalOpen] = useState(false);
    const [reminderFor, setReminderFor] = useState<{ quote: QuoteLike; follow: FollowUp } | null>(null);
    const [mergeGroup, setMergeGroup] = useState<number | null>(null);

    // Data State
    const [requests, setRequests] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    // Fetch quotes from API
    const fetchQuotes = async () => {
        setLoading(true);
        try {
            const data = await api.quotes.list();

            if (Array.isArray(data)) {
                const mappedQuotes = data.map((q: any) => ({
                    ...keysToCamel(q),
                    // 상세 창(QuoteDetailModal)은 이 칸들을 snake_case 로 읽는다 — 없으면 저장한 금액 · 날짜가 빈 칸으로 열린다
                    confirmed_price: q.confirmed_price ?? q.confirmedPrice,
                    confirmed_start_date: q.confirmed_start_date ?? q.confirmedStartDate,
                    confirmed_end_date: q.confirmed_end_date ?? q.confirmedEndDate,
                    tracking: q.tracking ?? null,
                    quoteNumber: q.quoteNumber ?? null,
                    date: fmtAdminDate(q.created_at ?? q.createdAt)
                }));
                setRequests(mappedQuotes);
            }
        } catch (error) {
            console.error('Error fetching quotes:', error);
        }
        setLoading(false);
    };

    useEffect(() => {
        fetchQuotes();
    }, []);

    // Handle Status Change
    /** 대시보드에서 「종료」한 견적 되돌리기 */
    const handleReopen = async (id: string) => {
        try {
            await api.adminTodo.patch({ [`q:${id}`]: null });
            setRequests(prev => prev.map(req => (req.id === id ? { ...req, closedAt: null } : req)));
        } catch (error) {
            alert(`되돌리지 못했습니다: ${error instanceof Error ? error.message : String(error)}`);
        }
    };

    const handleStatusChange = async (id: string, newStatus: string) => {
        if (newStatus === 'answered' && !confirm(HAND_OVER_CONFIRM)) return;
        try {
            await api.quotes.update(id, { status: newStatus, updated_at: new Date().toISOString() });

            // Reflect in local state
            setRequests(prev => prev.map(req =>
                req.id === id ? { ...req, status: newStatus } : req
            ));
            if (newStatus === 'answered') void fetchQuotes();

        } catch (error) {
            console.error("Failed to update status:", error);
            alert("상태 변경 중 오류가 발생했습니다.");
        }
    };

    // ?open=<견적 ID> — 대시보드 「오늘 할 일」에서 그 견적을 바로 연다
    const openedFromUrl = React.useRef(false);
    useEffect(() => {
        if (openedFromUrl.current || requests.length === 0) return;
        const target = requests.find(r => r.id === new URLSearchParams(window.location.search).get('open'));
        openedFromUrl.current = true;
        if (target) setSelectedRequest(target);
    }, [requests]);

    // 열람 · 만료 (발송된 견적만) — 표가 없으면(마이그레이션 전) 기록 없이 「미열람」으로 보이므로 안내를 띄운다
    const trackingMissing = requests.some(r => r.trackingReady === false);
    const followUps = useMemo(() => {
        const now = new Date();
        return new Map<string, FollowUp>(requests.map(r => [r.id, quoteFollowUp(r, now)]));
    }, [requests]);

    // 같은 고객(메일 · 전화)이 14일 안에 보낸 견적 묶음 — 페이지 나누기 전에 전체 목록으로 계산
    const dup = useMemo(() => groupDuplicates(requests, r => ({
        id: r.id, email: r.email, phone: r.phone, createdAt: r.createdAt ?? r.created_at,
    })), [requests]);

    // Filter Logic
    const filteredRequests = useMemo(() => {
        const list = requests.filter(req => {
            const matchesSearch = String(req.name || '').includes(searchTerm) || String(req.destination || '').includes(searchTerm) || matchesQuoteNumber(req, searchTerm);
            const matchesStatus = filterStatus === '전체 상태' ||
                (filterStatus === '중복 의심' && dup.groupOf.has(req.id)) ||
                (filterStatus === '발송 실패' && !!followUps.get(req.id)?.sendFailed) ||
                (filterStatus === '리마인드' && !req.closedAt && !!followUps.get(req.id)?.needsReminder) ||
                (filterStatus === '종료' && !!req.closedAt) ||
                (filterStatus === '답변 대기' && req.status === 'new' && !req.closedAt) ||
                (filterStatus === '상담 중' && req.status === 'processing' && !req.closedAt) ||
                (filterStatus === '답변 완료' && req.status === 'answered' && !req.closedAt) ||
                (filterStatus === '예약 전환' && req.status === 'converted') ||
                (filterStatus === '예약 요청' && req.status === 'reservation_requested');

            return matchesSearch && matchesStatus;
        });
        const at = (q: any) => parseAdminDate(q.created_at ?? q.createdAt)?.getTime() || 0;
        list.sort((a, b) => (sortNewest ? at(b) - at(a) : at(a) - at(b)));
        // 중복 의심만 볼 때는 같은 묶음끼리 붙여서
        if (filterStatus === '중복 의심') {
            const order = new Map<string, number>();
            for (const [g, ids] of dup.groups) ids.forEach((id, i) => order.set(id, g * 1000 + i));
            list.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
        }
        return list;
    }, [searchTerm, filterStatus, requests, dup, followUps, sortNewest]);

    // Pagination Logic
    const totalPages = Math.ceil(filteredRequests.length / itemsPerPage);
    const displayedRequests = filteredRequests.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    );

    // Stats Logic
    const stats = useMemo(() => {
        return {
            total: requests.length,
            new: requests.filter(r => r.status === 'new' && !r.closedAt).length,
            completed: requests.filter(r => r.status === 'answered' || r.status === 'converted').length
        };
    }, [requests]);

    const handleConvertToReservation = async (data: { startDate: string; endDate: string; totalAmount: number; deposit: number }) => {
        if (!selectedRequest) return;

        try {
            // 박수 계산
            const start = new Date(data.startDate);
            const end = new Date(data.endDate);
            const diffDays = Math.ceil(Math.abs(end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
            const durationText = `${diffDays}박 ${diffDays + 1}일`;

            // 1. 예약 생성 — 견적 문서(일정·사진·새 견적서 항목)를 그대로 확정일정표로 넘긴다
            //    (예약금은 PayPal로만 받으므로 계좌 정보는 넣지 않는다)
            const newReservation = await api.reservations.create(buildReservationFromQuote(selectedRequest, data));

            const reservationNumber = newReservation.reservationNumber || newReservation.id?.slice(0, 8);

            // 3. 견적 상태 → converted
            const requestId = selectedRequest.id;
            await api.quotes.update(requestId, {
                status: 'converted',
                confirmed_price: data.totalAmount,
                deposit: data.deposit,
                confirmed_start_date: data.startDate,
                confirmed_end_date: data.endDate,
                updated_at: new Date().toISOString()
            });

            // 4. 고객에게 예약 확인 이메일 자동 발송
            let mailed = false;
            if (selectedRequest.email) {
                mailed = (await sendNotificationEmail(
                    selectedRequest.email,
                    'RESERVATION_REQUESTED',
                    {
                        customerName: selectedRequest.name,
                        productName: `${selectedRequest.destination} 맞춤견적 (${durationText})`,
                        reservationId: reservationNumber,
                        depositAmount: `¥${data.deposit.toLocaleString()}`,
                        customerPhone: selectedRequest.phone,
                        customerEmail: selectedRequest.email,
                    }
                )).success;
            }

            setRequests(prev => prev.map(req =>
                req.id === requestId ? { ...req, status: 'converted' } : req
            ));
            setIsConvertModalOpen(false);
            setSelectedRequest(null);

            if (confirm(`예약 ${reservationNumber} 생성 완료!\n${mailed ? '고객에게 예약 접수 메일을 보냈습니다.' : '고객에게 예약 접수 메일은 나가지 않았습니다. 직접 알려 주세요.'}\n\n견적서 일정·사진이 확정일정표로 그대로 옮겨졌습니다.\n지금 예약을 열어 확정일정표를 확인·발송할까요?`)) {
                navigate(newReservation?.id ? `/admin/reservations?open=${encodeURIComponent(newReservation.id)}` : '/admin/reservations');
            }

        } catch (error: any) {
            console.error('예약 변환 오류:', error);
            alert(`예약 변환 중 오류가 발생했습니다: ${error.message || error}`);
        }
    };

    /** 발송 결과를 목록 · 열린 상세에 반영 — 실패하면 상세를 닫지 않고 「다시 보내기」를 보여 준다 */
    const applySendResult = (id: string, result: QuoteSendResult) => {
        if (result.outcome === 'failed' && result.error) {
            setSelectedRequest((prev: any) => (prev?.id === id ? {
                ...prev,
                status: result.status || prev.status,
                tracking: { ...prev.tracking, sendFailedAt: new Date().toISOString(), sendError: result.error },
            } : prev));
        } else if (result.outcome !== 'failed') {
            setSelectedRequest(null);
        }
        void fetchQuotes();
        alert(result.message);
    };

    const handleSendEstimate = async (url: string, note: string, priceDetail: any, confirmedStartDate: string, confirmedEndDate: string, itineraryTemplateId?: string, byHand?: boolean) => {
        if (!selectedRequest) return;
        try {
            const result = await saveAndSendQuote(selectedRequest, {
                url, note, totalAmount: priceDetail.totalAmount, deposit: priceDetail.deposit,
                startDate: confirmedStartDate, endDate: confirmedEndDate, itineraryTemplateId,
            }, byHand);
            applySendResult(selectedRequest.id, result);
        } catch (error) {
            console.error("Failed to send estimate:", error);
            alert("견적을 저장하지 못해 보내지 않았습니다. 잠시 후 다시 시도해 주세요.");
        }
    };

    // 목록의 「다시 보내기」 — 저장된 내용 그대로
    const [resendingId, setResendingId] = useState<string | null>(null);
    const handleResend = async (q: any) => {
        if (resendingId || !confirm(`${q.name} 님(${q.email})에게 견적 메일을 다시 보낼까요?`)) return;
        setResendingId(q.id);
        applySendResult(q.id, await sendQuoteMail({
            id: q.id, name: q.name, email: q.email, destination: q.destination, userId: q.userId,
            estimateUrl: q.estimateUrl || '', note: q.adminNote || '', totalAmount: Number(q.confirmedPrice ?? q.confirmed_price) || 0,
        }));
        setResendingId(null);
    };

    const handleUpdateQuote = async (id: string, updates: Partial<QuoteRequest>) => {
        try {
            const dbUpdates = {
                ...keysToSnake(updates as Record<string, unknown>),
                updated_at: new Date().toISOString(),
            };

            await api.quotes.update(id, dbUpdates);

            // Update local state
            setRequests(prev => prev.map(req =>
                req.id === id ? { ...req, ...updates } : req
            ));

            // Also update selectedRequest if it's the same
            if (selectedRequest && selectedRequest.id === id) {
                setSelectedRequest(prev => ({ ...prev, ...updates }));
            }

            return true;

        } catch (error: any) {
            console.error("Failed to update quote:", error);
            // 원인(Unauthorized/컬럼 없음 등)이 보여야 대처 가능 — 에러 메시지를 그대로 노출
            alert(`정보 수정 중 오류가 발생했습니다: ${error?.message || error}`);
            return false;
        }
    };

    // Map a quote status to a badge tone + label
    const STATUS_META: Record<string, { tone: string; label: string }> = {
        new: { tone: 'b-new', label: '신규' },
        reservation_requested: { tone: 'b-wait', label: '예약 요청' },
        processing: { tone: 'b-new', label: '작성중' },
        answered: { tone: 'b-sent', label: '발송됨' },
        converted: { tone: 'b-new', label: '전환됨' },
        completed: { tone: 'b-new', label: '답변완료' },
    };
    const statusMeta = (status: string) => STATUS_META[status] || { tone: 'b-gray', label: status };

    // Status filter chips (mirrors original select options + counts)
    const filters = useMemo(() => ([
        { id: '전체 상태', label: '전체', count: requests.length },
        { id: '답변 대기', label: '답변 대기', count: requests.filter(r => r.status === 'new' && !r.closedAt).length },
        { id: '상담 중', label: '상담 중', count: requests.filter(r => r.status === 'processing' && !r.closedAt).length },
        { id: '답변 완료', label: '답변 완료', count: requests.filter(r => r.status === 'answered' && !r.closedAt).length },
        { id: '예약 요청', label: '예약 요청', count: requests.filter(r => r.status === 'reservation_requested').length },
        { id: '예약 전환', label: '예약 전환', count: requests.filter(r => r.status === 'converted').length },
        { id: '발송 실패', label: '발송 실패', count: requests.filter(r => followUps.get(r.id)?.sendFailed).length },
        { id: '리마인드', label: '리마인드 필요', count: requests.filter(r => !r.closedAt && followUps.get(r.id)?.needsReminder).length },
        { id: '종료', label: '종료', count: requests.filter(r => r.closedAt).length },
        { id: '중복 의심', label: '중복 의심', count: dup.groupOf.size },
    ]), [requests, followUps, dup]);

    const STATUS_LABEL: Record<string, string> = {
        new: '신규', pending: '신규', processing: '작성중', answered: '발송됨',
        reservation_requested: '예약 요청', converted: '예약 전환', completed: '답변완료',
    };
    const mergeItems: MergeItem[] = mergeGroup === null ? [] : (dup.groups.get(mergeGroup) || [])
        .map(id => requests.find(r => r.id === id))
        .filter(Boolean)
        .map((r) => {
            const created = parseServerTime(r.createdAt ?? r.created_at);
            return {
                id: r.id,
                title: [r.name, r.destination].filter(Boolean).join(' · '),
                meta: [r.email, r.phone, created ? `접수 ${fmtAdminShortDateTime(created)}` : ''].filter(Boolean).join(' · '),
                excerpt: [r.headcount, r.period, r.budget].filter(Boolean).join(' · ') + (r.additionalRequest ? ` — ${r.additionalRequest}` : ''),
                statusLabel: STATUS_LABEL[r.status] || r.status || '신규',
                removable: MERGEABLE.has(r.status || 'pending'),
            };
        });

    const handleMerge = async (keepId: string, removeIds: string[]) => {
        try {
            await api.quotes.merge(keepId, removeIds);
            await fetchQuotes();
            return true;
        } catch (error) {
            alert(`합치지 못했습니다: ${error instanceof Error ? error.message : String(error)}`);
            return false;
        }
    };

    // Pagination helper to generate page numbers
    const getPageNumbers = () => {
        const pages: number[] = [];
        const maxDisplayed = 5; // Max page buttons to show
        let startPage = Math.max(1, currentPage - Math.floor(maxDisplayed / 2));
        const endPage = Math.min(totalPages, startPage + maxDisplayed - 1);

        if (endPage - startPage + 1 < maxDisplayed) {
            startPage = Math.max(1, endPage - maxDisplayed + 1);
        }

        for (let i = startPage; i <= endPage; i++) {
            pages.push(i);
        }
        return pages;
    };

    const headerActions = (
        <button type="button" className="btn btn-ghost" onClick={fetchQuotes}>
            <Icon name="refresh" />새로고침
        </button>
    );

    return (
        <AdminLayout activePage="quotes" title="맞춤견적 관리" actions={headerActions}>
            {trackingMissing && (
                <div style={{ marginBottom: 14 }}>
                    <Notice action={<a className="btn btn-sm btn-outline" href="/api/migrate-db" target="_blank" rel="noopener noreferrer">/api/migrate-db 열기</a>}>
                        견적 열람 기록 표가 아직 없습니다. 관리자로 로그인한 상태에서 /api/migrate-db 를 한 번 열면 그때부터 고객이 견적을 열었는지 · 중복 견적 합치기가 동작합니다.
                    </Notice>
                </div>
            )}
            {/* Summary metrics */}
            <section className="metric-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: 18 }}>
                <div className="metric">
                    <div className="metric-top">
                        <span className="metric-ico tint-purple"><Icon name="list_alt" fill /></span>
                    </div>
                    <div className="metric-label">전체 요청</div>
                    <div className="metric-value">{stats.total}<small>건</small></div>
                </div>
                <div className="metric">
                    <div className="metric-top">
                        <span className="metric-ico tint-amber"><Icon name="pending_actions" fill /></span>
                    </div>
                    <div className="metric-label">답변 대기</div>
                    <div className="metric-value">{stats.new}<small>건</small></div>
                </div>
                <div className="metric">
                    <div className="metric-top">
                        <span className="metric-ico tint-green"><Icon name="check_circle" fill /></span>
                    </div>
                    <div className="metric-label">완료된 견적</div>
                    <div className="metric-value">{stats.completed}<small>건</small></div>
                </div>
            </section>

            {/* Toolbar: search */}
            <div className="toolbar">
                <label className="tb-search">
                    <Icon name="search" />
                    <input
                        type="text"
                        placeholder="고객 이름 또는 여행지 검색"
                        value={searchTerm}
                        onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                    />
                </label>
                <div className="spacer" />
                <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => { setSearchTerm(''); setFilterStatus('전체 상태'); setCurrentPage(1); }}
                >
                    <Icon name="refresh" />초기화
                </button>
            </div>

            {/* Status filter chips */}
            <div className="chip-row" style={{ marginBottom: 18 }}>
                {filters.map(f => (
                    <button
                        key={f.id}
                        type="button"
                        className={`chip${filterStatus === f.id ? ' active' : ''}`}
                        onClick={() => { setFilterStatus(f.id); setCurrentPage(1); }}
                    >
                        {f.label}{f.count ? <span className="ct">{f.count}</span> : null}
                    </button>
                ))}
            </div>

            {/* Quote list card */}
            <div className="card">
                <div className="card-head">
                    <h2>견적 목록</h2>
                    <span className="cell-muted" style={{ fontSize: 13 }}>{filteredRequests.length}건</span>
                    <div className="spacer" />
                    <select aria-label="정렬" className="select" value={sortNewest ? 'new' : 'old'} onChange={(e) => { setSortNewest(e.target.value === 'new'); setCurrentPage(1); }}>
                        <option value="new">접수 최신순</option>
                        <option value="old">접수 오래된 순</option>
                    </select>
                </div>
                <div className="tbl-wrap m-cards">
                    <table className="tbl">
                        <thead>
                            <tr>
                                <th>번호</th>
                                <th>고객 / 연락처</th>
                                <th>요청 내용</th>
                                <th className="c">인원</th>
                                <th>희망일</th>
                                <th>상태</th>
                                <th className="r">금액</th>
                                <th className="r">관리</th>
                            </tr>
                        </thead>
                        <tbody>
                            {displayedRequests.map((request) => {
                                const price = request.confirmed_price ?? request.confirmedPrice;
                                return (
                                    <tr key={request.id} onClick={() => setSelectedRequest(request)}>
                                        <td>
                                            <div className="cell-mono">{quoteNoOf(request)}</div>
                                            <div style={{ fontSize: 11, marginTop: 3 }}>
                                                <span className="tag-type quote">맞춤견적</span>
                                            </div>
                                        </td>
                                        <td>
                                            <div>
                                                <div className="cell-strong">{request.name}</div>
                                                <div className="cell-muted" style={{ fontSize: 12 }}>{request.phone}</div>
                                                {dup.groupOf.has(request.id) && (
                                                    <button
                                                        type="button"
                                                        className="badge b-wait sm"
                                                        style={{ marginTop: 4, cursor: 'pointer', gap: 4 }}
                                                        title="같은 메일 · 전화번호로 14일 안에 들어온 견적 — 눌러서 합치기"
                                                        onClick={(e) => { e.stopPropagation(); setMergeGroup(dup.groupOf.get(request.id)!); }}
                                                    >
                                                        <Layers size={12} strokeWidth={1.5} />중복 {dup.groups.get(dup.groupOf.get(request.id)!)?.length}건
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                        <td className="cell-muted" style={{ maxWidth: 240 }}>
                                            <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{request.destination}</div>
                                        </td>
                                        <td className="c cell-mono">{request.headcount}</td>
                                        <td className="cell-muted">{request.period}</td>
                                        <td onClick={(e) => e.stopPropagation()}>
                                            <QuoteStatusDropdown
                                                status={request.status}
                                                fallback={statusMeta(request.status)}
                                                onChange={(newStatus) => handleStatusChange(request.id, newStatus)}
                                            />
                                            {request.closedAt ? (
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 6 }}>
                                                    <Badge small title="대시보드에서 종료한 견적 — 고객 화면은 그대로입니다">종료</Badge>
                                                    <button type="button" className="btn btn-sm btn-link" onClick={() => void handleReopen(request.id)}>되돌리기</button>
                                                </div>
                                            ) : followUps.get(request.id) && <FollowUpBadges follow={followUps.get(request.id)!} />}
                                        </td>
                                        <td className="r cell-price">{price ? `¥${Number(price).toLocaleString()}` : '–'}</td>
                                        <td className="r" onClick={(e) => e.stopPropagation()}>
                                            <span className="row-actions">
                                                {followUps.get(request.id)?.sendFailed && (
                                                    <button type="button" className="btn btn-sm btn-soft" disabled={resendingId !== null} onClick={() => void handleResend(request)}>
                                                        {resendingId === request.id ? '보내는 중…' : '다시 보내기'}
                                                    </button>
                                                )}
                                                {followUps.get(request.id)?.active && (
                                                    <button
                                                        type="button"
                                                        className="act-btn"
                                                        title="리마인드 메일 초안"
                                                        aria-label="리마인드 메일 초안"
                                                        onClick={() => setReminderFor({ quote: request, follow: followUps.get(request.id)! })}
                                                    >
                                                        <Mail size={18} strokeWidth={1.5} />
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    className="act-btn"
                                                    title="상세"
                                                    onClick={() => setSelectedRequest(request)}
                                                >
                                                    <Icon name="visibility" />
                                                </button>
                                            </span>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                    {displayedRequests.length === 0 && (
                        <div className="empty">
                            <Icon name="request_quote" />
                            <p>{loading ? '견적을 불러오는 중입니다…' : '해당 조건의 견적이 없습니다.'}</p>
                        </div>
                    )}
                </div>

                {/* Pagination */}
                {filteredRequests.length > 0 && (
                    <div className="card-head" style={{ borderBottom: 'none', borderTop: '1px solid var(--border-subtle)', justifyContent: 'space-between' }}>
                        <span className="cell-muted" style={{ fontSize: 12 }}>
                            {((currentPage - 1) * itemsPerPage) + 1}-{Math.min(currentPage * itemsPerPage, filteredRequests.length)} / {filteredRequests.length}건
                        </span>
                        <div className="spacer" />
                        <div className="row" style={{ gap: 6 }}>
                            <button
                                type="button"
                                className="act-btn"
                                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                                disabled={currentPage === 1}
                            >
                                <Icon name="chevron_left" />
                            </button>
                            {getPageNumbers().map(pageNum => (
                                <button
                                    key={pageNum}
                                    type="button"
                                    className={`btn btn-sm ${currentPage === pageNum ? 'btn-ink' : 'btn-ghost'}`}
                                    style={{ minWidth: 34, padding: '0 10px' }}
                                    onClick={() => setCurrentPage(pageNum)}
                                >
                                    {pageNum}
                                </button>
                            ))}
                            <button
                                type="button"
                                className="act-btn"
                                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                                disabled={currentPage === totalPages || totalPages === 0}
                            >
                                <Icon name="chevron_right" />
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Detail Modal */}
            {selectedRequest && (
                <QuoteDetailModal
                    request={selectedRequest}
                    onClose={() => setSelectedRequest(null)}
                    onSendEstimate={handleSendEstimate}
                    onOpenConvert={() => setIsConvertModalOpen(true)}
                    onUpdateQuote={handleUpdateQuote}
                />
            )}

            {reminderFor && (
                <ReminderModal quote={reminderFor.quote} follow={reminderFor.follow} onClose={() => setReminderFor(null)} />
            )}

            {mergeGroup !== null && mergeItems.length > 1 && (
                <MergeModal
                    noun="견적"
                    items={mergeItems}
                    keepNote="지운 견적의 요청 내용은 남긴 견적의 상세 화면 「합친 요청」에 남습니다(고객에게는 보이지 않음)."
                    onClose={() => setMergeGroup(null)}
                    onMerge={handleMerge}
                />
            )}

            {/* Convert Logic Modal */}
            {isConvertModalOpen && selectedRequest && (
                <ConvertSelectionModal
                    request={selectedRequest}
                    onClose={() => setIsConvertModalOpen(false)}
                    onConvert={handleConvertToReservation}
                />
            )}
        </AdminLayout>
    );
};
