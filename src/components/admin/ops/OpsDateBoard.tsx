import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BoxButton, ChipToggleButton, Empty, InlineAlert, Pill } from '../seed/ui';
import { SdIcon } from '../seed/icons';
import { s } from '../seed/style';
import { fmtAdminShortDateTime } from '../ui/date';
import { Segments } from './StayParts';
import { AssignFields, type OpsGuide } from './AssignFields';
import { canShare, copyText, guideNoticeText, linkUrl, noticeArrival, openPreview, shareText, type GuideLinkView, type GuideNoticeInfo } from '../GuideLinkButton';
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
const RANGES: [Range, string][] = [['week', '7일 안'], ['twoWeeks', '2주 안'], ['month', '한 달 안'], ['upcoming', '앞으로 전체'], ['past', '지난 여행']];
const md = (key: string) => key.slice(5).replace('-', '.');
const yearDay = (key: string) => {
    const [y, m, d] = key.split('-').map(Number);
    return `${y} · ${WD[new Date(y, m - 1, d).getDay()]}요일`;
};

/** 앞으로 전체에 드는 예약 수 — 아직 끝나지 않은 여행 */
export const upcomingCount = (reservations: BoardReservation[]) => {
    const today = todayDayKey();
    return reservations.filter((r) => { const a = dayKey(r.startDate); return !!a && (dayKey(r.endDate) || a) >= today; }).length;
};

/** 가이드 전용 링크 한 줄 — 만들기 · 복사 · 보내기 · 미리보기 */
const GuideLinkLine: React.FC<{ reservationId: string; link?: GuideLinkView | null; notice: GuideNoticeInfo; onLink: (link: GuideLinkView | null) => void }> = ({ reservationId, link, notice, onLink }) => {
    const [busy, setBusy] = useState(false);
    const [copied, setCopied] = useState('');
    const [manual, setManual] = useState('');
    const active = !!link?.active;
    const url = linkUrl(link || null);
    const issue = async () => {
        if (active && !window.confirm('새 링크를 만들면 지금 링크는 바로 열리지 않아요. 계속할까요?')) return;
        setBusy(true);
        try {
            const res: any = await api.guideLinks.issue(reservationId);
            onLink(res?.link || null);
        } catch (e: any) {
            alert('가이드 링크를 만들지 못했어요: ' + (e?.message || e));
        } finally { setBusy(false); }
    };
    const copy = async (what: string, text: string) => {
        if (await copyText(text)) { setManual(''); setCopied(what); setTimeout(() => setCopied(''), 1500); } else setManual(text);
    };
    return (
        <div style={s('padding-top:14px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;border-top:1px solid (gray-200)')}>
            <span style={s('display:flex;align-items:center;gap:8px;font-size:14px;line-height:150%')}>
                <SdIcon name="link" />
                {active ? `가이드 링크가 있어요 · ${link!.lastOpenedAt ? `${fmtAdminShortDateTime(link!.lastOpenedAt, '')}에 열어 봤어요` : '아직 안 열어 봤어요'}` : link ? '가이드 링크가 만료됐어요' : '가이드에게 보낼 링크가 아직 없어요'}
            </span>
            <span style={s('display:flex;flex-wrap:wrap;gap:8px')}>
                {active && (
                    <>
                        <BoxButton variant="secondary" onClick={() => copy('notice', guideNoticeText(url, notice))}>{copied === 'notice' ? '복사했어요' : '안내문 복사'}</BoxButton>
                        <BoxButton variant="white" onClick={() => copy('url', url)}>{copied === 'url' ? '복사했어요' : '링크 복사'}</BoxButton>
                        {canShare() && <BoxButton variant="white" onClick={() => shareText(guideNoticeText(url, notice))}>보내기</BoxButton>}
                        <BoxButton variant="white" title="열어 본 기록이 남지 않아요" onClick={() => openPreview(url)}>미리보기</BoxButton>
                    </>
                )}
                <BoxButton variant={active ? 'white' : 'secondary'} disabled={busy} onClick={issue}>{busy ? '만드는 중' : active ? '새로 만들기' : '링크 만들기'}</BoxButton>
            </span>
            {manual && <textarea readOnly value={manual} rows={5} aria-label="직접 복사할 글" onFocus={(e) => e.currentTarget.select()} style={s('width:100%;padding:12px;border:1px solid (gray-400);border-radius:6px;font-size:13px')} />}
        </div>
    );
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
    onFleet: () => void;
}> = ({ reservations, ops, ready, fleet, guides, onOps, onReservation, onFleet }) => {
    const [range, setRange] = useState<Range>('upcoming');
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

    const noFleet = fleet.vehicles.length === 0 && fleet.drivers.length === 0;
    const lack = noFleet ? '차량과 기사를' : fleet.vehicles.length === 0 ? '차량을' : fleet.drivers.length === 0 ? '기사를' : '';

    return (
        <>
            {!ready && <InlineAlert>배정 표가 아직 없어요. 관리자로 로그인한 상태에서 /api/migrate-db 를 한 번 열면 차량, 기사, 픽업을 저장할 수 있어요. 가이드는 지금도 저장돼요.</InlineAlert>}
            {lack && (
                <div className="sdx-stay-notice">
                    <SdIcon name="van" size={22} />
                    <p><b>{lack} 먼저 등록해주세요.</b> 등록하면 아래에서 바로 고를 수 있어요.</p>
                    <BoxButton variant="primary" onClick={onFleet}>등록하러 가기</BoxButton>
                </div>
            )}
            <div style={s('display:flex;flex-wrap:wrap;gap:8px')}>
                <div role="group" aria-label="기간" style={s('display:flex;flex-wrap:wrap;gap:8px')}>
                    {RANGES.map(([v, label]) => <ChipToggleButton key={v} selected={range === v} onClick={() => setRange(v)}>{label}</ChipToggleButton>)}
                </div>
                <ChipToggleButton selected={onlyWarn} title="출발이 7일 안인데 빈 칸이 있거나 일정이 겹치는 예약만" onClick={() => setOnlyWarn((v) => !v)}>확인 필요 {warnCount}</ChipToggleButton>
            </div>

            {shown.length === 0 && <section className="sdx-panel"><Empty>{onlyWarn ? '확인이 필요한 예약이 없어요' : range === 'past' ? '지난 여행이 없어요' : '이 기간에 출발하는 확정 예약이 없어요'}</Empty></section>}

            {shown.map((r) => {
                const w = warnOf(r);
                const o = ops.get(r.id);
                const start = dayKey(r.startDate), end = dayKey(r.endDate) || start;
                const filled = [!!r.assignedGuide?.name, !!vehicleOf(o), !!driverOf(o), !!o?.pickupAt];
                const left = w.left ?? 0;
                return (
                    <article key={r.id} className="sdx-stay-trip">
                        <div style={s('flex:1 1 250px;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:14px')}>
                            <div style={s('width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px')}>
                                <div><span className="num" style={s('font-size:34px;font-weight:bold;line-height:120%')}>{md(start)}</span> <span style={s('font-size:14px;color:(gray-700)')}>{yearDay(start)}</span></div>
                                {left > 0 ? <Pill><span className="num">D-{left}</span></Pill> : left === 0 ? <Pill tone="mint">오늘 출발</Pill> : end >= todayDayKey() ? <Pill tone="mint">여행 중</Pill> : null}
                            </div>
                            <div>
                                <h2 style={s('font-size:16px;font-weight:bold;line-height:135%')}><span lang="ja">{r.customerName || '이름 없음'}</span> <span className="num" style={s('font-size:12px;font-weight:normal;color:(gray-700)')}>{r.reservationNumber}</span>{r.type === 'quote' && <span style={s('font-size:12px;font-weight:normal;color:(gray-700)')}> 견적</span>}</h2>
                                <p style={s('margin-top:4px;font-size:13px;line-height:150%;color:(gray-700)')}><span lang="ja">{r.productName || '-'}</span><br /><span className="num">{md(start)} – {md(end)}</span>{r.travelers ? ` · ${r.travelers}명` : ''}</p>
                            </div>
                            {(w.urgent || w.conflicts.length > 0) && (
                                <div style={s('display:flex;flex-direction:column;gap:4px;font-size:13px;line-height:150%;font-weight:bold;color:(red-700)')}>
                                    {w.urgent && <span>{left > 0 ? `출발까지 ${left}일 남았는데` : left === 0 ? '오늘 출발인데' : '이미 출발했는데'} {w.miss.join(', ')} 칸이 비어 있어요</span>}
                                    {w.conflicts.map((c, i) => <span key={i}>{CONFLICT_LABEL[c.kind]} 일정이 겹쳐요: {c.other.label} ({md(c.other.start)}–{md(c.other.end)})</span>)}
                                </div>
                            )}
                            <BoxButton href={`/admin/reservations?open=${r.id}`}>예약 상세</BoxButton>
                        </div>
                        <div className="sdx-stay-assign">
                            <div style={s('display:flex;align-items:center;justify-content:space-between;gap:12px')}>
                                <b style={{ fontSize: 14 }}>배정 <span className="num">{filled.filter(Boolean).length} / 4</span></b>
                                <div style={{ width: 180, display: 'flex' }}><Segments on={filled} /></div>
                            </div>
                            <AssignFields compact reservation={r} ops={o} fleet={fleet} guides={guides} ready={ready} onOps={onOps} onReservation={(patch) => onReservationPatch(r.id, patch)} />
                            {linksReady && (
                                <GuideLinkLine
                                    reservationId={r.id} link={links[r.id]}
                                    notice={{ productName: r.productName, startDate: r.startDate, endDate: r.endDate, customerName: r.customerName, travelers: r.travelers, arrival: noticeArrival(r.contractData?.arrival, o?.pickupAt, o?.flightNo) }}
                                    onLink={(link) => setLinks((m) => {
                                        const next = { ...m };
                                        if (link) next[r.id] = link; else delete next[r.id];
                                        return next;
                                    })}
                                />
                            )}
                        </div>
                    </article>
                );
            })}
        </>
    );
};
