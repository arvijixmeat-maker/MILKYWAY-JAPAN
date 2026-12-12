import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CalendarDays, ExternalLink, Truck } from 'lucide-react';
import { ChipFilter, EmptyState, Notice } from '../ui';
import { AssignFields, type OpsGuide } from './AssignFields';
import { GuideLinkChip, noticeArrival, type GuideLinkView } from '../GuideLinkButton';
import { api } from '../../../lib/api';
import {
    CONFLICT_LABEL, dayKey, daysUntil, findConflicts, guideKeyOf, todayDayKey,
    type OpsFleet, type OpsTrip, type TourOps,
} from './opsData';

export interface BoardReservation {
    id: string;
    type?: string;
    status?: string;
    customerName?: string;
    reservationNumber?: string | null;
    productName?: string;
    startDate?: string;
    endDate?: string;
    travelers?: number;
    assignedGuide?: any;
    contractData?: any;
}

type Range = 'week' | 'twoWeeks' | 'month' | 'upcoming' | 'past';
const RANGE_DAYS: Record<Range, number | null> = { week: 7, twoWeeks: 14, month: 31, upcoming: null, past: null };
const WD = ['일', '월', '화', '수', '목', '금', '토'];
/** 출발 7일 안인데 가이드 · 차량 · 기사 중 빈 칸이 있으면 빨간 경고 */
const WARN_DAYS = 7;

const addDays = (key: string, n: number) => {
    const [y, m, d] = key.split('-').map(Number);
    const t = new Date(y, m - 1, d + n);
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};
const dayLabel = (key: string) => {
    const [y, m, d] = key.split('-').map(Number);
    return `${y}.${String(m).padStart(2, '0')}.${String(d).padStart(2, '0')} (${WD[new Date(y, m - 1, d).getDay()]})`;
};

/**
 * 날짜별 배정표 — 출발일마다 예약을 묶어 가이드 · 차량 · 기사 · 공항 픽업을 그 자리에서 고른다.
 * 같은 차량 · 기사 · 가이드가 여행 기간이 겹치는 두 예약에 들어가면 경고, 출발 7일 안에 빈 칸이 있으면 빨간 경고.
 */
export const OpsDateBoard: React.FC<{
    reservations: BoardReservation[];
    ops: Map<string, TourOps>;
    ready: boolean;
    fleet: OpsFleet;
    guides: OpsGuide[];
    onOps: (ops: TourOps) => void;
    onReservation: (id: string, patch: Partial<BoardReservation>) => void;
}> = ({ reservations, ops, ready, fleet, guides, onOps, onReservation }) => {
    const [range, setRange] = useState<Range>('month');
    const [onlyWarn, setOnlyWarn] = useState(false);

    // 가이드 전용 링크 — 예약마다 살아 있는 최신 링크(발급 상태 · 마지막 열람). 표가 없으면 줄을 그리지 않는다.
    const [links, setLinks] = useState<Record<string, GuideLinkView>>({});
    const [linksReady, setLinksReady] = useState(false);
    const loadLinks = useCallback(async () => {
        try {
            const res: any = await api.guideLinks.list();
            setLinksReady(res?.ready !== false);
            setLinks(res?.links && typeof res.links === 'object' ? res.links : {});
        } catch { setLinksReady(false); }
    }, []);
    useEffect(() => { loadLinks(); }, [loadLinks]);
    // 담당 가이드를 바꾸면 서버가 링크를 저절로 만들거나 끊으므로 다시 읽는다
    const onReservationPatch = (id: string, patch: Partial<BoardReservation>) => {
        onReservation(id, patch);
        if ('assignedGuide' in patch) loadLinks();
    };

    // 지워진 차량 · 기사 id 는 빈 칸으로 본다(목록에서 지워도 tour_ops 에는 id 가 남음)
    const vehicleIds = useMemo(() => new Set(fleet.vehicles.map((v) => v.id)), [fleet]);
    const driverIds = useMemo(() => new Set(fleet.drivers.map((d) => d.id)), [fleet]);
    const vehicleOf = (o?: TourOps) => (o?.vehicleId && vehicleIds.has(o.vehicleId) ? o.vehicleId : '');
    const driverOf = (o?: TourOps) => (o?.driverId && driverIds.has(o.driverId) ? o.driverId : '');

    // 겹침은 화면 범위와 상관없이 모든 확정 예약으로 비교한다
    const conflicts = useMemo(() => {
        const trips: OpsTrip[] = reservations.map((r) => {
            const o = ops.get(r.id);
            const start = dayKey(r.startDate);
            return {
                id: r.id,
                label: `${r.customerName || '-'}${r.reservationNumber ? ` #${r.reservationNumber}` : ''}`,
                start,
                end: dayKey(r.endDate) || start,
                vehicleId: vehicleOf(o),
                driverId: driverOf(o),
                guideKey: guideKeyOf(r.assignedGuide),
            };
        });
        return findConflicts(trips);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [reservations, ops, vehicleIds, driverIds]);

    const missingOf = (r: BoardReservation) => {
        const o = ops.get(r.id);
        const miss: string[] = [];
        if (!r.assignedGuide?.name) miss.push('가이드');
        if (!vehicleOf(o)) miss.push('차량');
        if (!driverOf(o)) miss.push('기사');
        return miss;
    };

    const rows = useMemo(() => {
        const today = todayDayKey();
        const days = RANGE_DAYS[range];
        const until = days == null ? '' : addDays(today, days);
        return reservations
            .filter((r) => {
                const start = dayKey(r.startDate);
                if (!start) return false;
                const end = dayKey(r.endDate) || start;
                if (range === 'past') return end < today;
                if (end < today) return false; // 끝난 여행은 「지난 여행」에서만
                return !until || start <= until;
            })
            .sort((a, b) => (range === 'past' ? -1 : 1) * dayKey(a.startDate).localeCompare(dayKey(b.startDate)));
    }, [reservations, range]);

    const warnOf = (r: BoardReservation) => {
        const left = daysUntil(r.startDate);
        const miss = missingOf(r);
        return {
            urgent: left != null && left <= WARN_DAYS && dayKey(r.endDate || r.startDate) >= todayDayKey() && miss.length > 0,
            miss,
            left,
            conflicts: conflicts.get(r.id) || [],
        };
    };

    const shown = onlyWarn ? rows.filter((r) => { const w = warnOf(r); return w.urgent || w.conflicts.length > 0; }) : rows;
    const warnCount = rows.filter((r) => { const w = warnOf(r); return w.urgent || w.conflicts.length > 0; }).length;

    const groups: { key: string; items: BoardReservation[] }[] = [];
    for (const r of shown) {
        const k = dayKey(r.startDate);
        const last = groups[groups.length - 1];
        if (last && last.key === k) last.items.push(r);
        else groups.push({ key: k, items: [r] });
    }

    return (
        <div className="ops-board">
            {!ready && (
                <Notice error icon={<AlertTriangle size={18} strokeWidth={1.5} />}>
                    배정 표가 아직 없습니다. 관리자로 로그인한 상태에서 /api/migrate-db 를 한 번 열면 차량 · 기사 · 픽업을 저장할 수 있습니다(가이드는 지금도 저장됨).
                </Notice>
            )}
            {(fleet.vehicles.length === 0 || fleet.drivers.length === 0) && (
                <Notice icon={<Truck size={18} strokeWidth={1.5} />}>
                    「차량 · 기사」 탭에서 차량과 기사를 먼저 등록하면 여기서 고를 수 있습니다.
                </Notice>
            )}
            <div className="ops-filter">
                <ChipFilter
                    label="기간"
                    value={range}
                    onChange={(v) => setRange(v)}
                    options={[
                        { value: 'week', label: '7일 안' },
                        { value: 'twoWeeks', label: '2주 안' },
                        { value: 'month', label: '한 달 안' },
                        { value: 'upcoming', label: '앞으로 전체' },
                        { value: 'past', label: '지난 여행' },
                    ]}
                />
                <button type="button" className="chip" aria-pressed={onlyWarn} onClick={() => setOnlyWarn((v) => !v)}>
                    확인 필요만<span className="ct">{warnCount}</span>
                </button>
            </div>

            {shown.length === 0 && (
                <EmptyState icon={<CalendarDays strokeWidth={1.5} />}>
                    {onlyWarn ? '확인이 필요한 예약이 없습니다.' : '이 기간에 출발하는 확정 예약이 없습니다.'}
                </EmptyState>
            )}

            {groups.map((g) => {
                const left = daysUntil(g.key);
                return (
                    <section key={g.key} className="ops-day">
                        <h3 className="ops-day-head">
                            <span className="tnum">{dayLabel(g.key)}</span>
                            {left != null && left >= 0 && <span className="ops-dday">{left === 0 ? '오늘 출발' : `D-${left}`}</span>}
                            {left != null && left < 0 && dayKey(g.items[0].endDate || g.key) >= todayDayKey() && <span className="ops-dday">여행 중</span>}
                            <span className="ops-day-ct">{g.items.length}건</span>
                        </h3>
                        {g.items.map((r) => {
                            const w = warnOf(r);
                            return (
                                <article key={r.id} className={`ops-row${w.urgent || w.conflicts.length ? ' warn' : ''}`}>
                                    <div className="ops-who">
                                        <div>
                                            <b>{r.customerName || '-'}</b>
                                            {r.reservationNumber && <span className="cell-muted"> #{r.reservationNumber}</span>}
                                            {r.type === 'quote' && <span className="badge sm b-new" style={{ marginLeft: 6 }}>견적</span>}
                                        </div>
                                        <div className="cell-muted ops-sub">
                                            {r.productName || '-'} · {dayKey(r.startDate).slice(5).replace('-', '.')} ~ {dayKey(r.endDate).slice(5).replace('-', '.')} · {r.travelers || '-'}명
                                        </div>
                                        {w.urgent && (
                                            <span className="ops-alert">출발 {w.left != null && w.left > 0 ? `D-${w.left}` : '임박'} · {w.miss.join(' · ')} 비어 있음</span>
                                        )}
                                        {w.conflicts.map((c, i) => (
                                            <span key={i} className="ops-alert">{CONFLICT_LABEL[c.kind]} 겹침 — {c.other.label} ({c.other.start.slice(5).replace('-', '.')}~{c.other.end.slice(5).replace('-', '.')})</span>
                                        ))}
                                        <a className="link-action ops-open" href={`/admin/reservations?open=${r.id}`}>
                                            예약 상세 <ExternalLink size={13} strokeWidth={1.5} aria-hidden="true" />
                                        </a>
                                        <GuideLinkChip
                                            reservationId={r.id}
                                            link={links[r.id]}
                                            ready={linksReady}
                                            notice={{ productName: r.productName, startDate: r.startDate, endDate: r.endDate, customerName: r.customerName, travelers: r.travelers, arrival: noticeArrival(r.contractData?.arrival, ops.get(r.id)?.pickupAt, ops.get(r.id)?.flightNo) }}
                                            onLink={(link) => setLinks((m) => {
                                                const next = { ...m };
                                                if (link) next[r.id] = link; else delete next[r.id];
                                                return next;
                                            })}
                                        />
                                    </div>
                                    <AssignFields
                                        compact
                                        reservation={r}
                                        ops={ops.get(r.id)}
                                        fleet={fleet}
                                        guides={guides}
                                        ready={ready}
                                        onOps={onOps}
                                        onReservation={(patch) => onReservationPatch(r.id, patch)}
                                    />
                                </article>
                            );
                        })}
                    </section>
                );
            })}
        </div>
    );
};
