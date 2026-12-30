import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { contractFilled } from '../lib/customerMail';
import { fmtAdminShortDateTime } from '../components/admin/ui/date';
import { STATUS_META } from '../components/admin/ui';
import { AdminLayout } from '../components/admin/AdminLayout';
import { countBookingRequests, useAdminPending } from '../components/admin/adminNav';
import { BOOKED_STATUSES, isContractWaiting, isQuietQuote, openHref, serverMs, stageHref, viewHref } from '../components/admin/bookingViews';
import { BoxButton, Empty, InlineAlert, Panel, TextButton } from '../components/admin/seed/ui';
import { SdIcon, type SdIconName } from '../components/admin/seed/icons';
import { GerArt } from '../components/admin/seed/art';
import { s } from '../components/admin/seed/style';

type Reservation = {
    id: string;
    status?: string;
    createdAt?: string;
    customerName: string;
    productName: string;
    confirmedPrice: number;
    reservationNumber: string;
    phone: string;
    headcount: string;
    startDate: string;
    endDate: string;
    guideName: string;
    contractSent: boolean;
    contractFilled: boolean;
};

type Quote = { id: string; status?: string; updatedAt?: string; updated_at?: string; tracking?: { sentAt?: string | null; viewCount?: number } | null };
/** 예약별 현장 배정(차량 · 기사) — /api/tour-ops. 표가 없으면 ready=false 라 가이드만 본다 */
type OpsRow = { reservationId: string; vehicleId?: string; driverId?: string };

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
const pad = (n: number) => `${n}`.padStart(2, '0');
const localDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** '2027-05-03T…' · '2027/5/3' → '2027-05-03' (읽지 못하면 빈 문자열) */
const dayOf = (value: unknown): string => {
    const m = String(value ?? '').match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    return m ? `${m[1]}-${pad(Number(m[2]))}-${pad(Number(m[3]))}` : '';
};
const dots = (day: string) => day.replace(/-/g, '.');
const tourRange = (r: Reservation) => {
    if (!r.startDate) return '일정 미정';
    if (!r.endDate || r.endDate === r.startDate) return dots(r.startDate);
    return `${dots(r.startDate)} – ${r.endDate.slice(0, 4) === r.startDate.slice(0, 4) ? dots(r.endDate.slice(5)) : dots(r.endDate)}`;
};
const yen = (value: number) => `¥${Math.round(value).toLocaleString('ja-JP')}`;
const SOLD_STATUSES = new Set(['confirmed', 'completed', 'paid']);
/** 상품별 색 — 시안의 네 가지 */
const SERIES = ['400', '', '200', ''].map((c, i) => (c ? `var(--seed-scale-color-carrot-${c})` : `var(--seed-scale-color-gray-${i === 1 ? 900 : 400})`));
/** 눈금 세 칸 안에 가장 큰 달이 들어가는 간격 (¥100,000 · 200,000 · 500,000 …) */
const niceStep = (max: number): number => {
    for (let base = 100000; ; base *= 10) {
        for (const k of [1, 2, 5]) if (base * k * 3 >= max) return base * k;
    }
};
/** 오늘부터 며칠 남았는지 */
const dDay = (day: string) => {
    const [y, m, d] = day.split('-').map(Number);
    const now = new Date();
    const n = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
    return n === 0 ? '오늘' : `D-${n}`;
};
const bookingNo = (r: Reservation) => r.reservationNumber || `#${r.id.slice(0, 8).toUpperCase()}`;
const guideNameOf = (raw: unknown): string => {
    if (!raw) return '';
    if (typeof raw === 'object') return String((raw as any).name || '');
    try { return String(JSON.parse(String(raw))?.name || ''); } catch { return ''; }
};

/** 출발 월별 막대 — 높이 200px 이 눈금 세 칸 */
const MonthChart: React.FC<{ months: { key: string; label: string; offset: number; sum: number; count: number }[]; step: number }> = ({ months, step }) => (
    <div style={s('overflow-x:auto')}>
        <div style={{ minWidth: 460 }}>
            <div style={s('position:relative;height:236px;margin-top:12px')}>
                {[0, 1, 2, 3].map((n) => (
                    <div key={n} style={{ ...s('position:absolute;left:0;right:0;display:flex;align-items:center;height:0'), bottom: Math.round((n * 200) / 3) }}>
                        <span className="num" style={s('width:96px;font-size:12px;color:(gray-700)')}>{yen(step * n)}</span>
                        <span style={{ flex: 1, borderTop: `1px ${n === 0 ? 'solid' : 'dashed'} var(--seed-scale-color-gray-300)` }} />
                    </div>
                ))}
                <div style={s('position:absolute;inset:0 0 0 96px;display:flex')}>
                    {months.map((m) => (
                        <div key={m.key} title={`${m.key.replace('-', '년 ')}월 출발 ${m.count}건 · ${yen(m.sum)}`} style={s('flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:6px')}>
                            {m.offset === 0 && <span style={s('padding:4px 9px;border-radius:9999px;background:(gray-900);color:#fff;font-size:12px;font-weight:bold;white-space:nowrap')}>이번 달</span>}
                            {m.sum > 0 && <span className="num" style={s('font-size:12px;font-weight:bold;white-space:nowrap;padding:0 4px;background:#fff')}>{yen(m.sum)}</span>}
                            <div style={{ ...s('width:60%;max-width:44px;border-radius:8px 8px 0 0'), height: Math.max(3, Math.round((m.sum / (step * 3)) * 200)), background: m.sum > 0 && m.offset >= 0 ? 'var(--seed-scale-color-carrot-400)' : 'var(--seed-scale-color-gray-300)' }} />
                        </div>
                    ))}
                </div>
            </div>
            <div style={s('padding:10px 0 0 96px;display:flex')}>
                {months.map((m) => <span key={m.key} style={{ ...(m.offset === 0 || (m.offset > 0 && m.sum > 0) ? s('font-weight:bold') : s('color:(gray-700)')), flex: 1, textAlign: 'center', fontSize: 13 }}>{m.label}</span>)}
            </div>
        </div>
    </div>
);

export const AdminDashboard: React.FC = () => {
    const [isLoading, setIsLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState('');
    const [reservations, setReservations] = useState<Reservation[]>([]);
    const [quotes, setQuotes] = useState<Quote[]>([]);
    const [mailFailures, setMailFailures] = useState<MailFailure[]>([]);
    const [ops, setOps] = useState<{ ready: boolean; byId: Map<string, OpsRow> }>({ ready: false, byId: new Map() });
    const pending = useAdminPending();

    const fetchData = useCallback(async () => {
        setIsLoading(true);
        setErrorMessage('');
        try {
            const [reservationData, quoteData] = await Promise.all([api.reservations.list(), api.quotes.list()]);
            setReservations((reservationData || []).map((item: any) => {
                const people = item.totalPeople || item.total_people;
                return {
                    id: String(item.id),
                    status: item.status,
                    createdAt: item.createdAt || item.created_at,
                    customerName: item.customerName || item.customer_name || item.customer_info?.name || '이름 없음',
                    productName: item.productName || item.product_name || '상품 미정',
                    // 예약 API 는 금액을 totalAmount(= total_price)로 보낸다 — confirmedPrice 는 견적 칸이라 늘 0 이었다.
                    confirmedPrice: Number(item.totalAmount ?? item.totalPrice ?? item.price_breakdown?.total ?? item.confirmedPrice ?? 0) || 0,
                    reservationNumber: item.reservationNumber || item.reservation_number || '',
                    phone: item.phone || item.customerPhone || item.customer_phone || item.customer_info?.phone || '',
                    headcount: item.headcount || (people ? `${people}명` : ''),
                    startDate: dayOf(item.startDate || item.start_date || item.date),
                    endDate: dayOf(item.endDate || item.end_date),
                    guideName: guideNameOf(item.assignedGuide || item.assigned_guide),
                    contractSent: !!(item.contractUrl || item.contract_url),
                    contractFilled: contractFilled(item.contractData),
                };
            }));
            setQuotes(quoteData || []);
            api.tourOps.list()
                .then((res: { ready?: boolean; items?: OpsRow[] }) => setOps({
                    ready: !!res?.ready,
                    byId: new Map((res?.items || []).map((o) => [String(o.reservationId), o])),
                }))
                .catch(() => setOps({ ready: false, byId: new Map() }));
            api.settings.get(MAIL_FAILURES_KEY)
                .then((row: { value?: unknown }) => setMailFailures(parseFailures(row?.value)))
                .catch(() => setMailFailures([]));
        } catch (error) {
            console.error('Failed to fetch dashboard data', error);
            setErrorMessage('대시보드 데이터를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => { fetchData(); }, [fetchData]);

    const metrics = useMemo(() => {
        const now = new Date();
        const today = localDay(now);
        const yesterday = localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
        // created_at 은 D1 의 "YYYY-MM-DD HH:MM:SS"(UTC) — new Date() 로 바로 읽으면 Safari 에서 Invalid Date 라 serverMs 로 읽는다
        const createdOn = (day: string) => reservations.filter((item) => {
            const ms = serverMs(item.createdAt);
            return Number.isFinite(ms) && localDay(new Date(ms)) === day;
        }).length;
        const sold = reservations.filter((item) => SOLD_STATUSES.has(String(item.status)));
        return {
            todayReservations: createdOn(today),
            yesterdayReservations: createdOn(yesterday),
            unpaid: reservations.filter((item) => item.status === 'pending_payment').length,
            requested: countBookingRequests(quotes) + countBookingRequests(reservations),
            newQuotes: quotes.filter((item) => item.status === 'pending' || item.status === 'new').length,
            soldCount: sold.length,
            confirmedSales: sold.reduce((sum, item) => sum + item.confirmedPrice, 0),
        };
    }, [reservations, quotes]);

    // 출발 7일 안인데 가이드 · 차량 · 기사 중 빠진 예약
    const unassignedSoon = useMemo(() => {
        const now = new Date();
        const today = localDay(now);
        const limit = localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7));
        return reservations.filter((r) => {
            if (!r.startDate || r.startDate < today || r.startDate > limit) return false;
            if (!BOOKED_STATUSES.has(String(r.status))) return false;
            const o = ops.byId.get(r.id);
            return !r.guideName || (ops.ready && (!o?.vehicleId || !o?.driverId));
        });
    }, [reservations, ops]);

    const quietQuotes = useMemo(() => {
        const nowMs = Date.now();
        return quotes.filter((q) => isQuietQuote(q, nowMs)).length;
    }, [quotes]);

    const upcoming = useMemo(() => {
        const today = localDay(new Date());
        return reservations
            .filter((r) => r.status === 'confirmed' && r.startDate && r.startDate >= today)
            .sort((a, b) => a.startDate.localeCompare(b.startDate))
            .slice(0, 3);
    }, [reservations]);

    const contractWaiting = useMemo(() => {
        const today = localDay(new Date());
        return reservations.filter((r) => isContractWaiting(r, today));
    }, [reservations]);

    // 출발 월별 금액 — 지난 석 달부터 앞으로 다섯 달까지, 결제 완료 · 확정 · 여행 완료 예약
    const byMonth = useMemo(() => {
        const now = new Date();
        const months = Array.from({ length: 9 }, (_, i) => {
            const d = new Date(now.getFullYear(), now.getMonth() - 3 + i, 1);
            return { key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}`, label: `${d.getMonth() + 1}월`, offset: i - 3, sum: 0, count: 0 };
        });
        const inRange: Reservation[] = [];
        for (const r of reservations) {
            if (!SOLD_STATUSES.has(String(r.status))) continue;
            const m = months.find((x) => x.key === r.startDate.slice(0, 7));
            if (!m) continue;
            m.sum += r.confirmedPrice;
            m.count += 1;
            inRange.push(r);
        }
        const products = new Map<string, { name: string; sum: number; count: number }>();
        for (const r of inRange) {
            const p = products.get(r.productName) || { name: r.productName, sum: 0, count: 0 };
            p.sum += r.confirmedPrice;
            p.count += 1;
            products.set(r.productName, p);
        }
        const sorted = [...products.values()].sort((a, b) => b.sum - a.sum);
        const top = sorted.length <= 4 ? sorted : [
            ...sorted.slice(0, 3),
            sorted.slice(3).reduce((a, p) => ({ ...a, sum: a.sum + p.sum, count: a.count + p.count }), { name: `그 밖의 상품 ${sorted.length - 3}개`, sum: 0, count: 0 }),
        ];
        const step = niceStep(Math.max(...months.map((m) => m.sum)));
        return { months, products: top, total: inRange.reduce((sum, r) => sum + r.confirmedPrice, 0), count: inRange.length, step };
    }, [reservations]);

    const recent = useMemo(() => [...reservations]
        .sort((a, b) => (serverMs(b.createdAt) || 0) - (serverMs(a.createdAt) || 0)).slice(0, 6), [reservations]);
    const failed = !!errorMessage;
    const priceOf = (r: Reservation) => (r.confirmedPrice ? yen(r.confirmedPrice) : '–');
    const diff = metrics.todayReservations - metrics.yesterdayReservations;
    const clearMailFailures = async () => {
        try {
            await api.settings.save(MAIL_FAILURES_KEY, '[]');
            setMailFailures([]);
        } catch {
            alert('기록을 지우지 못했습니다. 잠시 후 다시 시도해 주세요.');
        }
    };

    const todos: { icon: SdIconName; title: string; count: number; hint?: string; action: string; href: string }[] = [
        { icon: 'i-wallet' as const, title: '예약금 미입금', count: metrics.unpaid, action: '입금 확인', href: stageHref('pending_payment') },
        { icon: 'doc' as const, title: '새 견적 요청', count: metrics.newQuotes, action: '견적 작성', href: stageHref('new') },
        { icon: 'ticket' as const, title: '예약 요청', count: metrics.requested, hint: '고객이 견적을 보고 예약을 요청했어요', action: '예약 확인', href: stageHref('reservation_requested') },
        {
            icon: 'people' as const, title: '출발 D-7 배정', count: unassignedSoon.length, action: '배정',
            hint: ops.ready ? '7일 안에 출발하는데 가이드 · 차량 · 기사 중 빠진 예약' : '7일 안에 출발하는데 가이드가 정해지지 않은 예약',
            href: '/admin/accommodation-ops?view=assign',
        },
        { icon: 'mail' as const, title: '견적 무응답', count: quietQuotes, hint: '보낸 지 3일이 지났는데 예약 요청이 없는 견적', action: '다시 알리기', href: viewHref('quiet') },
        { icon: 'inbox' as const, title: '미답변 문의', count: pending?.newInquiries ?? 0, action: '답변', href: '/admin/inquiries' },
        {
            icon: 'contract' as const, title: '계약서 미작성', count: contractWaiting.length, hint: '계약서를 보냈는데 고객이 아직 작성하지 않은 예약', action: '예약 확인',
            href: contractWaiting.length === 1 ? openHref(contractWaiting[0].id) : viewHref('contract'),
        },
    ].filter((t) => t.count > 0);
    const todoTotal = todos.reduce((sum, t) => sum + t.count, 0);
    const now = new Date();

    return (
        <AdminLayout seed activePage="dashboard" title="대시보드">
            {failed && (
                <div style={s('display:flex;flex-wrap:wrap;align-items:center;gap:8px')}>
                    <div style={s('flex:1 1 420px;min-width:0')}><InlineAlert>{errorMessage}</InlineAlert></div>
                    <BoxButton onClick={fetchData}>다시 시도</BoxButton>
                </div>
            )}
            {mailFailures.length > 0 && (
                <div style={s('display:flex;flex-wrap:wrap;align-items:center;gap:8px')}>
                    <div style={s('flex:1 1 420px;min-width:0')}>
                        <InlineAlert>
                            <b>관리자 알림 메일 {mailFailures.length}건을 보내지 못했어요.</b> 예약, 견적, 문의 목록에서 직접 확인해주세요.
                            {' '}최근 {failureTime(mailFailures[0].at)} {mailFailures[0].kind}, {mailFailures[0].subject} ({mailFailures[0].error})
                        </InlineAlert>
                    </div>
                    <BoxButton onClick={clearMailFailures}>확인했어요</BoxButton>
                </div>
            )}

            <section aria-label="오늘 처리할 일" className="sdx-hero with-art" aria-busy={isLoading}>
                <div className="sdx-hero-art" style={s('flex:0 1 256px;min-width:180px;margin-bottom:-24px')}><GerArt /></div>
                <div style={s('flex:1 1 560px;min-width:0;display:flex;flex-direction:column;gap:24px')}>
                    <div style={s('display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px')}>
                        <div>
                            <p style={s('font-size:14px;line-height:150%;color:(gray-700)')}>
                                {now.getMonth() + 1}월 {now.getDate()}일 {WEEKDAYS[now.getDay()]}요일
                                {!isLoading && !failed && <> · 오늘 새 예약 {metrics.todayReservations}건, {diff === 0 ? '어제와 같아요' : `어제보다 ${Math.abs(diff)}건 ${diff > 0 ? '많아요' : '적어요'}`}</>}
                            </p>
                            <h1 style={s('margin-top:2px;font-size:34px;font-weight:bold;line-height:135%')}>오늘 처리할 일 <span className="num">{isLoading || failed ? '–' : todoTotal}</span>건</h1>
                        </div>
                        <div style={s('padding:14px 20px;border-radius:16px;background:#fff')} title="결제 완료 · 확정 · 여행 완료 예약의 금액을 모두 더한 값">
                            <div style={s('font-size:13px;line-height:150%;color:(gray-700)')}>확정 매출 · {isLoading || failed ? '–' : metrics.soldCount}건</div>
                            <div className="num" style={s('font-size:24px;font-weight:bold;line-height:135%')}>{isLoading || failed ? '–' : yen(metrics.confirmedSales)}</div>
                        </div>
                    </div>
                    {!isLoading && !failed && (todos.length > 0 ? (
                        <div className="sdx-tiles">
                            {todos.map((t, i) => (
                                <a key={t.title} className={`sdx-todo${i === 0 ? ' first' : ''}`} href={t.href} title={t.hint}>
                                    <span style={s('display:flex;align-items:center;justify-content:space-between')}>
                                        <span className="sdx-todo-ico"><SdIcon name={t.icon} size={20} /></span>
                                        {i === 0 && <span style={s('padding:3px 8px;border-radius:9999px;background:#fff;font-size:12px;font-weight:bold')}>먼저</span>}
                                    </span>
                                    <span style={s('font-size:14px;font-weight:bold;line-height:135%')}>{t.title}</span>
                                    <span style={s('display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:6px')}>
                                        <span className="num" style={s('font-size:28px;font-weight:bold;line-height:100%')}>{t.count}</span>
                                        <span style={i === 0 ? s('font-size:13px') : s('font-size:13px;color:(gray-700)')}>{t.action}</span>
                                    </span>
                                </a>
                            ))}
                        </div>
                    ) : <p style={s('padding:18px 20px;border-radius:16px;background:#fff;font-size:15px;font-weight:bold')}>지금 처리할 일이 없어요</p>)}
                </div>
            </section>

            {!failed && (
                <div className="sdx-row">
                    <section className="sdx-panel" style={s('flex:2 1 520px;gap:0')}>
                        <h2 style={s('font-size:14px;font-weight:normal;line-height:150%;color:(gray-700)')}>출발 월별 예약 금액</h2>
                        <div style={s('display:flex;flex-wrap:wrap;align-items:baseline;gap:0 10px')}>
                            <span className="num" style={s('font-size:34px;font-weight:bold;line-height:135%')}>{isLoading ? '–' : yen(byMonth.total)}</span>
                            <span style={s('font-size:13px;color:(gray-700)')}>확정 예약 {byMonth.count}건 · {byMonth.months[0].key.replace('-', '.')} – {byMonth.months[8].key.replace('-', '.')}</span>
                        </div>
                        <MonthChart months={byMonth.months} step={byMonth.step} />
                    </section>
                    <Panel title="상품별 예약" sub={`위 기간의 예약 ${byMonth.count}건 금액 기준`} style={s('flex:1 1 300px;gap:20px')}>
                        {byMonth.products.length === 0 ? <Empty>{isLoading ? '불러오는 중이에요' : '이 기간에 확정된 예약이 없어요'}</Empty> : <>
                            <div aria-hidden="true" style={s('display:flex;gap:3px;height:12px;border-radius:4px;overflow:hidden')}>
                                {byMonth.products.filter((p) => p.sum > 0).map((p, i) => <span key={p.name} style={{ flex: `${p.sum} 1 0`, background: SERIES[i] }} />)}
                            </div>
                            <div style={s('display:flex;flex-direction:column;gap:14px')}>
                                {byMonth.products.map((p, i) => (
                                    <div key={p.name} style={s('display:flex;align-items:center;gap:12px')}>
                                        <span style={{ ...s('flex:none;width:10px;height:10px;border-radius:9999px'), background: SERIES[i] }} />
                                        <div style={s('flex:1;min-width:0')}>
                                            <div lang="ja" style={s('font-size:14px;line-height:150%')}>{p.name}</div>
                                            <div style={s('font-size:13px;line-height:150%;color:(gray-700)')}>{p.count}건</div>
                                        </div>
                                        <div style={{ textAlign: 'right' }}>
                                            <div className="num" style={s('font-size:14px;font-weight:bold;line-height:150%')}>{yen(p.sum)}</div>
                                            <div className="num" style={s('font-size:13px;line-height:150%;color:(gray-700)')}>{byMonth.total > 0 ? `${((p.sum / byMonth.total) * 100).toFixed(1)}%` : '–'}</div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </>}
                    </Panel>
                </div>
            )}

            {!failed && (
                <div className="sdx-row">
                    <Panel title="최근 예약" right={<TextButton href="/admin/reservations">전체 보기</TextButton>} style={s('flex:2 1 520px;gap:12px')}>
                        {recent.length === 0 ? <Empty>{isLoading ? '불러오는 중이에요' : '아직 들어온 예약이 없어요'}</Empty> : <>
                            <div className="sdx-d-only" style={s('overflow-x:auto')}>
                                <table className="bookings" style={{ minWidth: 640 }}>
                                    <thead><tr>
                                        <th scope="col" style={{ width: '10%' }}>예약번호</th><th scope="col" style={{ width: '19%' }}>고객</th><th scope="col" style={{ width: '26%' }}>상품</th>
                                        <th scope="col" style={{ width: '21%' }}>투어일</th><th scope="col" style={{ width: '13%' }}>상태</th><th scope="col" className="r" style={{ width: '11%', paddingRight: 0 }}>금액</th>
                                    </tr></thead>
                                    <tbody>
                                        {recent.map((r) => (
                                            <tr key={r.id}>
                                                <th scope="row"><a className="num" href={openHref(r.id)}>{bookingNo(r)}</a></th>
                                                <td><b>{r.customerName}</b>{r.phone && <div className="num sub">{r.phone}</div>}</td>
                                                <td><span lang="ja">{r.productName}</span>{r.headcount && <div className="sub">{r.headcount}</div>}</td>
                                                <td className="num" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{tourRange(r)}</td>
                                                <td><span className="sdx-pill">{STATUS_META[r.status || '']?.label || r.status || '–'}</span></td>
                                                <td className="num r" style={{ paddingRight: 0, fontWeight: 'bold' }}>{priceOf(r)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <div className="sdx-m-only" style={s('flex-direction:column')}>
                                {recent.map((r, i) => (
                                    <a key={r.id} href={openHref(r.id)} style={{ ...s('padding:12px 0;display:flex;flex-direction:column;gap:4px;color:inherit'), borderTop: i ? '1px solid var(--seed-scale-color-gray-200)' : undefined }}>
                                        <span style={s('display:flex;align-items:center;justify-content:space-between;gap:8px')}><b style={{ fontSize: 16 }}>{r.customerName}</b><b className="num" style={{ fontSize: 15 }}>{priceOf(r)}</b></span>
                                        <span lang="ja" style={{ lineHeight: '150%' }}>{r.productName}</span>
                                        <span style={s('display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:13px;color:(gray-700)')}><span className="num">{bookingNo(r)} · {tourRange(r)}</span><span className="sdx-pill">{STATUS_META[r.status || '']?.label || r.status || '–'}</span></span>
                                    </a>
                                ))}
                            </div>
                        </>}
                    </Panel>
                    <Panel title="다가오는 투어" right={<TextButton href="/admin/calendar">캘린더</TextButton>} style={s('flex:1 1 300px;gap:12px')}>
                        {upcoming.length === 0 && <Empty>{isLoading ? '불러오는 중이에요' : '예정된 투어가 없어요'}</Empty>}
                        {upcoming.map((r) => (
                            <article key={r.id} style={s('padding:16px;display:flex;flex-direction:column;gap:14px;border-radius:16px;background:(gray-50)')}>
                                <div style={s('display:flex;align-items:flex-start;justify-content:space-between')}>
                                    <div>
                                        <div className="num" style={s('font-size:26px;font-weight:bold;line-height:120%')}>{dots(r.startDate.slice(5))}</div>
                                        <div className="num" style={s('margin-top:2px;font-size:13px;color:(gray-700)')}>{r.startDate.slice(0, 4)}</div>
                                    </div>
                                    <span className="num" style={s('padding:5px 10px;border-radius:9999px;background:#fff;font-size:12px;font-weight:bold')}>{dDay(r.startDate)}</span>
                                </div>
                                <div>
                                    <h3 lang="ja" style={s('font-size:15px;font-weight:bold;line-height:135%')}>{r.productName}</h3>
                                    <p style={s('margin-top:4px;font-size:13px;line-height:150%;color:(gray-700)')}>{[r.customerName, r.headcount, r.guideName ? `가이드 ${r.guideName}` : '가이드 미배정'].filter(Boolean).join(' · ')}</p>
                                </div>
                                <BoxButton variant="secondary" full href={openHref(r.id, r.guideName ? undefined : 'assign')}>{r.guideName ? '예약 보기' : '가이드 배정하기'}</BoxButton>
                            </article>
                        ))}
                    </Panel>
                </div>
            )}
        </AdminLayout>
    );
};
