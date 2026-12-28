import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CircleAlert, MailWarning, RefreshCw } from 'lucide-react';
import { api } from '../lib/api';
import type { InquiryRecord } from '../types/inquiry';
import { fmtAdminShortDateTime } from '../components/admin/ui/date';
import { AdminLayout } from '../components/admin/AdminLayout';
import { Button, Notice } from '../components/admin/ui';
import type { QuoteLike } from '../components/admin/quoteFollowUp';
import { TodoBoard, TodoSkeleton, type TodoAct } from '../components/admin/todo/TodoBoard';
import {
    buildTodo, markFor, type OldQuote, type OpsRow, type TodoItem, type TodoMarkInput, type TodoMarks, type TodoReservation,
} from '../components/admin/todo/todoModel';

/** 보내지 못한 관리자 알림 메일 — functions/lib/adminMail.ts 의 기록(설정 private_admin_mail_failures) */
type MailFailure = { at: string; kind: string; subject: string; error: string };
const MAIL_FAILURES_KEY = 'private_admin_mail_failures';
const parseFailures = (value: unknown): MailFailure[] => {
    try {
        const list = typeof value === 'string' ? JSON.parse(value) : [];
        return Array.isArray(list) ? list.filter((f) => f && typeof f.at === 'string') : [];
    } catch {
        return [];
    }
};
const failureTime = (iso: string) => fmtAdminShortDateTime(iso, '');

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const todayLabel = (d: Date) => `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEKDAYS[d.getDay()]}요일`;
const pad = (n: number) => `${n}`.padStart(2, '0');
/** 여행 날짜 → 'YYYY-MM-DD'. 예전 예약에는 「2026-08-21T15:00:00.000Z」(한국 · 일본 자정)로 저장된 것이 있어 그대로 자르면 하루 빠르다 */
const dayOf = (value: unknown): string => {
    const s = String(value ?? '').trim();
    if (/T.*(Z|[+-]\d\d:?\d\d)$/.test(s)) {
        const t = Date.parse(s);
        if (Number.isFinite(t)) return new Date(t + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
    }
    const m = s.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    return m ? `${m[1]}-${pad(Number(m[2]))}-${pad(Number(m[3]))}` : '';
};
const parseJson = (raw: unknown): any => {
    if (typeof raw !== 'string') return raw;
    try { return JSON.parse(raw); } catch { return null; }
};
/** 박수만큼 숙소 이름이 정해졌는지 — 숙소배정 화면(daysOf · summaryOf)과 같은 기준 */
const lodgingMissing = (raw: unknown, start: string, end: string): boolean => {
    const days = parseJson(raw);
    const named = (Array.isArray(days) ? days : []).filter((d: any) => String(d?.accommodation?.name || '').trim()).length;
    const nights = start && end ? Math.max(0, Math.round((Date.parse(end) - Date.parse(start)) / 86400000)) : 0;
    return named < Math.max(nights, 1);
};
const toReservation = (r: any): TodoReservation => {
    const start = dayOf(r.startDate || r.start_date || r.date);
    const end = dayOf(r.endDate || r.end_date);
    const people = r.totalPeople || r.total_people || r.travelers;
    return {
        id: String(r.id), status: r.status, createdAt: r.createdAt || r.created_at,
        customerName: r.customerName || r.customer_name || r.customer_info?.name || '이름 없음',
        email: r.email || r.customerEmail || r.customer_email || r.customer_info?.email || '',
        phone: r.phone || r.customerPhone || r.customer_phone || r.customer_info?.phone || '',
        headcount: String(people || r.headcount || ''), startDate: start, endDate: end,
        // 예약 API 는 금액을 totalAmount(= total_price)로 보낸다
        total: Number(r.totalAmount ?? r.totalPrice ?? r.price_breakdown?.total ?? 0) || 0,
        depositPaid: (r.depositStatus || r.deposit_status) === 'paid',
        guideName: String(parseJson(r.assignedGuide || r.assigned_guide)?.name || ''),
        lodgingMissing: lodgingMissing(r.dailyAccommodations || r.daily_accommodations, start, end),
    };
};

interface Loaded {
    quotes: QuoteLike[]; reservations: TodoReservation[]; inquiries: InquiryRecord[];
    ops: { ready: boolean; byId: Map<string, OpsRow> };
    /** 불러오지 못한 것 — 있으면 할 일이 빠졌을 수 있다고 알린다 */
    failed: string[];
}

export const AdminDashboard: React.FC = () => {
    const [data, setData] = useState<Loaded | null>(null);
    const [marks, setMarks] = useState<TodoMarks>({});
    const [errorMessage, setErrorMessage] = useState('');
    const [mailFailures, setMailFailures] = useState<MailFailure[]>([]);
    const [busy, setBusy] = useState(false);
    const [now, setNow] = useState(() => new Date());
    const loadedAt = useRef(0);

    const fetchData = useCallback(async () => {
        loadedAt.current = Date.now();
        setErrorMessage('');
        try {
            const failed: string[] = [];
            const [reservations, quotes, inquiries, ops, todo] = await Promise.all([
                api.reservations.list(),
                api.quotes.list(),
                api.inquiries.list().catch(() => { failed.push('문의'); return [] as InquiryRecord[]; }),
                api.tourOps.list().catch(() => { failed.push('차량 · 기사 배정'); return null; }) as Promise<{ ready?: boolean; items?: OpsRow[] } | null>,
                api.adminTodo.list().catch(() => { failed.push('처리한 일 표시'); return null; }),
            ]);
            setData({
                quotes: Array.isArray(quotes) ? quotes : [],
                reservations: (Array.isArray(reservations) ? reservations : []).map(toReservation),
                inquiries: Array.isArray(inquiries) ? inquiries : [],
                ops: { ready: !!ops?.ready, byId: new Map((ops?.items || []).map((o) => [String(o.reservationId), o])) },
                failed,
            });
            if (todo) setMarks(todo.marks || {});
            setNow(new Date());
            api.settings.get(MAIL_FAILURES_KEY)
                .then((row: { value?: unknown }) => setMailFailures(parseFailures(row?.value)))
                .catch(() => setMailFailures([]));
        } catch (error) {
            console.error('Failed to fetch dashboard data', error);
            setErrorMessage('대시보드 데이터를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
        }
    }, []);

    useEffect(() => {
        void fetchData();
        // 견적을 보내고 「뒤로」 왔거나 다음 날 다시 열었을 때 옛 목록이 남지 않게
        const refresh = () => { if (document.visibilityState === 'visible' && Date.now() - loadedAt.current > 5000) void fetchData(); };
        document.addEventListener('visibilitychange', refresh);
        window.addEventListener('pageshow', refresh);
        return () => { document.removeEventListener('visibilitychange', refresh); window.removeEventListener('pageshow', refresh); };
    }, [fetchData]);

    const todo = useMemo(() => (data ? buildTodo({ ...data, marks, now }) : null), [data, marks, now]);

    const setInquiry = async (id: string, status: 'new' | 'answered') => {
        await api.inquiries.update(id, { status });
        setData((d) => d && ({ ...d, inquiries: d.inquiries.map((x) => (x.id === id ? { ...x, status } : x)) }));
    };
    const save = async (patch: Record<string, TodoMarkInput | null>, inquiryStatus?: 'new' | 'answered'): Promise<boolean> => {
        if (busy) return false;
        setBusy(true);
        try {
            const res = await api.adminTodo.patch(patch);
            setMarks(res.marks || {});
            if (inquiryStatus) for (const key of Object.keys(patch)) if (key.startsWith('i:')) await setInquiry(key.slice(2), inquiryStatus);
            setNow(new Date());
            return true;
        } catch (error) {
            alert(`저장하지 못했습니다: ${error instanceof Error ? error.message : String(error)}`);
            void fetchData();
            return false;
        } finally {
            setBusy(false);
        }
    };
    const act = (t: TodoItem, kind: TodoAct) => void save(markFor(t, kind), kind === 'contacted' ? 'answered' : undefined);
    const closeOld = (list: OldQuote[]) => save(Object.fromEntries(list.map((q) => [q.key, { kind: 'closed' as const, sig: q.sig, text: `${q.name} 님 견적 종료함` }])));
    const undo = (keys: string[]) => {
        const reopen = keys.some((k) => k.startsWith('i:') && marks[k]?.kind === 'done');
        void save(Object.fromEntries(keys.map((k) => [k, null])), reopen ? 'new' : undefined);
    };

    const clearMailFailures = async () => {
        try {
            await api.settings.save(MAIL_FAILURES_KEY, '[]');
            setMailFailures([]);
        } catch {
            alert('기록을 지우지 못했습니다. 잠시 후 다시 시도해 주세요.');
        }
    };
    const retry = <Button size="sm" icon={<RefreshCw />} onClick={() => void fetchData()}>다시 시도</Button>;

    return (
        <AdminLayout activePage="dashboard" title="오늘 할 일" description={todayLabel(now)}>
            <div className="dash route-anim">
                {errorMessage && <Notice error icon={<CircleAlert size={20} strokeWidth={2} />} action={retry}>{errorMessage}</Notice>}
                {!errorMessage && data && data.failed.length > 0 && (
                    <Notice error icon={<CircleAlert size={20} strokeWidth={2} />} action={retry}>{data.failed.join(', ')} 자료를 불러오지 못해 할 일이 빠졌을 수 있어요.</Notice>
                )}

                {mailFailures.length > 0 && (
                    <Notice
                        error icon={<MailWarning size={20} strokeWidth={2} />}
                        action={<Button size="sm" onClick={clearMailFailures}>확인했어요</Button>}
                    >
                        관리자 알림 메일 {mailFailures.length}건을 보내지 못했습니다. 해당 건은 예약 · 견적 · 문의 목록에서 직접 확인해 주세요.
                        {' '}최근: {failureTime(mailFailures[0].at)} {mailFailures[0].kind} — {mailFailures[0].subject} ({mailFailures[0].error})
                    </Notice>
                )}

                {!todo && !errorMessage && <TodoSkeleton />}
                {todo && <TodoBoard data={todo} busy={busy} onAct={act} onCloseOld={closeOld} onUndo={undo} incomplete={data!.failed.length > 0 || !!errorMessage} />}
            </div>
        </AdminLayout>
    );
};
