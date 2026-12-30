import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AdminLayout } from '../components/admin/AdminLayout';
import { api } from '../lib/api';
import { IconButton, Tile } from '../components/admin/seed/ui';
import { GerArt } from '../components/admin/seed/art';
import { SdIcon } from '../components/admin/seed/icons';
import { s } from '../components/admin/seed/style';
import type { OpsGuide } from '../components/admin/ops/AssignFields';
import { OpsDateBoard, upcomingCount } from '../components/admin/ops/OpsDateBoard';
import { FleetManager } from '../components/admin/ops/FleetManager';
import { StayList, type StayFilter, type StayScope } from '../components/admin/ops/StayList';
import { StayDetail } from '../components/admin/ops/StayDetail';
import { StayPicker } from '../components/admin/ops/StayPicker';
import { loadFleet, loadTourOps, type OpsFleet, type TourOps } from '../components/admin/ops/opsData';
import {
    buildOptions, fullDays, isPastTour, isoOffset, learnStays, monthKey, productOf, summaryOf,
    type DailyAcc, type HotelRow, type StayAcc, type StayReservation,
} from '../components/admin/ops/stayData';

/**
 * 숙소배정(내부) — 2026-12-30 강토 시안. 숙소 수배(목록 → 예약별 → 숙소 고르기) · 날짜별 배정 · 차량·기사.
 * 여행 정보(항공 · 여행자)는 reservations.contractData, 숙소는 dailyAccommodations(JSON)에 저장. 마이그레이션 없음.
 * 가이드 · 차량 · 기사 · 공항 픽업은 고르면 바로 저장(components/admin/ops/AssignFields).
 * 주소: ?open=<예약 id> 예약별 화면, ?view=assign | fleet 탭.
 */

type View = 'rooms' | 'assign' | 'fleet';
const VIEWS: View[] = ['rooms', 'assign', 'fleet'];
const ASSIGN_HIDDEN = ['cancelled', 'canceled', 'refunded'];
const CONFIRMED_STATUSES = ['confirmed', 'paid', 'completed'];
/** 확정 예약 — 입금했어도 취소 · 환불된 예약은 뺀다 */
const isBooked = (r: StayReservation) => !ASSIGN_HIDDEN.includes(r.status || '') && (CONFIRMED_STATUSES.includes(r.status || '') || r.depositStatus === 'paid');

export const AdminAccommodationOps: React.FC = () => {
    const [params, setParams] = useSearchParams();
    const openId = params.get('open') || '';
    const viewParam = params.get('view') as View | null;
    const view: View = viewParam && VIEWS.includes(viewParam) ? viewParam : 'rooms';
    const go = (next: { view?: View; open?: string }) => {
        const p = new URLSearchParams();
        if (next.view && next.view !== 'rooms') p.set('view', next.view);
        if (next.open) p.set('open', next.open);
        setParams(p);
        window.scrollTo(0, 0);
    };

    const [reservations, setReservations] = useState<StayReservation[]>([]);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [dirty, setDirty] = useState<Set<string>>(new Set());
    const [saving, setSaving] = useState(false);
    const [picker, setPicker] = useState<number | null>(null);
    const [pickerTouched, setPickerTouched] = useState(false);
    const [toast, setToast] = useState('');
    const toastTimer = useRef<number | undefined>(undefined);
    const say = (text: string) => {
        setToast(text);
        window.clearTimeout(toastTimer.current);
        toastTimer.current = window.setTimeout(() => setToast(''), 2200);
    };
    useEffect(() => () => window.clearTimeout(toastTimer.current), []);

    // 목록 거르기
    const [q, setQ] = useState('');
    const [year, setYear] = useState(() => new Date().getFullYear());
    const [month, setMonth] = useState<number | null>(null);
    const [product, setProduct] = useState('all');
    const [filter, setFilter] = useState<StayFilter>('all');
    const [scope, setScope] = useState<StayScope>('confirmed');

    // 숙소 목록 · 현장 배정 — 호텔 마스터, 차량 · 기사 목록, 예약별 배정(tour_ops), 가이드 관리 목록
    const [hotels, setHotels] = useState<HotelRow[]>([]);
    const [fleet, setFleet] = useState<OpsFleet>({ vehicles: [], drivers: [] });
    const [opsMap, setOpsMap] = useState<Map<string, TourOps>>(new Map());
    const [opsReady, setOpsReady] = useState(true);
    const [guides, setGuides] = useState<OpsGuide[]>([]);

    const load = useCallback(async () => {
        setLoading(true);
        loadFleet().then(setFleet).catch((e) => console.error('차량 · 기사 목록 불러오기 실패:', e));
        loadTourOps().then(({ ready, map }) => { setOpsReady(ready); setOpsMap(map); }).catch((e) => console.error('배정 불러오기 실패:', e));
        api.tourGuides.list().then((d: any) => setGuides(Array.isArray(d) ? d : [])).catch(() => setGuides([]));
        (api as any).hotels.list({ active: true }).then((d: any) => setHotels(Array.isArray(d) ? d : [])).catch(() => setHotels([]));
        try {
            const data = await api.reservations.list();
            // 사이트 예약 + 맞춤 견적(전환되어 type='quote'로 생성된 예약)을 모두 포함
            setReservations((Array.isArray(data) ? data : []).filter((r: any) => !!r && !!r.id));
            setDirty(new Set());
            setFailed(false);
        } catch (e) {
            console.error('숙소배정 — 불러오기 실패:', e);
            setReservations([]);
            setFailed(true);
        } finally {
            setLoading(false);
        }
    }, []);
    useEffect(() => { load(); }, [load]);
    const reload = () => { if (dirty.size === 0 || window.confirm('저장하지 않은 숙소 내용이 사라져요. 새로고침할까요?')) load(); };

    // 저장 전 새로고침 · 이탈 시 경고 — 「다 바꿨는데 되돌아간다」의 흔한 원인이 저장 전 이탈이었다
    const unsaved = dirty.size > 0 || pickerTouched;
    useEffect(() => {
        const h = (e: BeforeUnloadEvent) => { if (unsaved) { e.preventDefault(); e.returnValue = ''; } };
        window.addEventListener('beforeunload', h);
        return () => window.removeEventListener('beforeunload', h);
    }, [unsaved]);

    const putOps = (o: TourOps) => setOpsMap((prev) => { const n = new Map(prev); n.set(o.reservationId, o); return n; });
    const patchReservation = (id: string, patch: Partial<StayReservation>) => setReservations((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    /** 차량 · 기사별 배정 건수(지울 때 안내) */
    const fleetUsage = useMemo(() => {
        const m = new Map<string, number>();
        opsMap.forEach((o) => { for (const k of [o.vehicleId, o.driverId]) if (k) m.set(k, (m.get(k) || 0) + 1); });
        return m;
    }, [opsMap]);
    const assignList = useMemo(() => reservations.filter(isBooked), [reservations]);
    const options = useMemo(() => buildOptions(hotels, learnStays(reservations)), [hotels, reservations]);

    // ── 숙소 수배 목록 ──
    const base = useMemo(() => reservations.filter((r) => scope === 'all' || isBooked(r) || (r.type === 'quote' && !ASSIGN_HIDDEN.includes(r.status || ''))), [reservations, scope]);
    const years = useMemo(() => {
        // 올해와 내년은 늘 갈 수 있게 — 내년 예약이 아직 없으면 올해에서 멈추던 문제
        const now = new Date().getFullYear();
        const all = [now, now + 1, ...base.map((r) => Number(monthKey(r.startDate).slice(0, 4))).filter(Boolean)];
        return { min: Math.min(...all), max: Math.max(...all) };
    }, [base]);
    /** 고른 연도의 예약(출발일이 없는 예약은 늘 보임) */
    const inYear = useMemo(() => base.filter((r) => { const k = monthKey(r.startDate); return !k || k.startsWith(String(year)); }), [base, year]);
    const perMonth = useMemo(() => {
        const n = Array(12).fill(0) as number[];
        inYear.forEach((r) => { const k = monthKey(r.startDate); if (k) n[Number(k.slice(5)) - 1]++; });
        return n;
    }, [inYear]);
    const products = useMemo(() => Array.from(new Set(base.map(productOf))).filter((p) => p !== '-').sort(), [base]);
    const byUrgency = (a: StayReservation, b: StayReservation) => {
        // 끝난 투어는 아래로(최근에 끝난 것부터), 다가오는 투어는 미확정 먼저 → 출발일 가까운 순
        const pa = isPastTour(a), pb = isPastTour(b);
        const da = summaryOf(a).done, db = summaryOf(b).done;
        if (pa !== pb) return pa ? 1 : -1;
        if (da !== db) return da ? 1 : -1;
        return pa ? (b.startDate || '').localeCompare(a.startDate || '') : (a.startDate || '').localeCompare(b.startDate || '');
    };
    const matched = useMemo(() => {
        const needle = q.trim().toLowerCase();
        return inYear.filter((r) => {
            if (month !== null && monthKey(r.startDate) !== `${year}-${String(month).padStart(2, '0')}`) return false;
            if (product !== 'all' && productOf(r) !== product) return false;
            return !needle || `${r.customerName || ''} ${r.productName || ''} ${r.reservationNumber || ''} ${productOf(r)}`.toLowerCase().includes(needle);
        }).sort(byUrgency);
    }, [inYear, q, month, product, year]);
    const rows = useMemo(() => (filter === 'all' ? matched : matched.filter((r) => summaryOf(r).done === (filter === 'done'))), [matched, filter]);
    const doneCount = matched.filter((r) => summaryOf(r).done).length;
    const yearDone = inYear.filter((r) => summaryOf(r).done).length;
    const todo = useMemo(() => inYear.filter((r) => { const x = summaryOf(r); return !x.done || x.extra > 0; }).sort((a, b) => Number(summaryOf(a).done) - Number(summaryOf(b).done) || byUrgency(a, b)), [inYear]);

    // ── 예약별 화면 ──
    const found = openId ? reservations.find((r) => r.id === openId) : undefined;
    const current = useMemo(() => (found ? { ...found, dailyAccommodations: dirty.has(found.id) ? (found.dailyAccommodations || []) : fullDays(found) } : undefined), [found, dirty]);
    // 예약 상세의 「숙소 배정」 링크로 들어온 뒤 목록으로 돌아가도 그 예약이 보이게 연도 · 범위를 맞춘다
    const syncedOpen = useRef('');
    useEffect(() => {
        if (!found || syncedOpen.current === found.id) return;
        syncedOpen.current = found.id;
        const y = Number(monthKey(found.startDate).slice(0, 4));
        if (y && y !== year) { setYear(y); setMonth(null); }
        if (!isBooked(found) && found.type !== 'quote') setScope('all');
    }, [found, year]);
    useEffect(() => { setPicker(null); setPickerTouched(false); }, [openId]);

    const editDays = (r: StayReservation, days: DailyAcc[]) => {
        patchReservation(r.id, { dailyAccommodations: days });
        setDirty((prev) => new Set(prev).add(r.id));
    };
    /**
     * 일차별 숙소만 저장한다. 가이드 · 차량 · 기사는 「현장 배정」 칸이 고르는 즉시 따로 저장하고,
     * 다른 필드(고객 계약서 등)는 보내지 않아야 오래된 복사본으로 덮어쓰지 않는다.
     */
    const saveDays = async (r: StayReservation, days: DailyAcc[], done: string): Promise<boolean> => {
        setSaving(true);
        try {
            const payload: any = { dailyAccommodations: days };
            await api.reservations.update(r.id, payload);
            patchReservation(r.id, { dailyAccommodations: days });
            setDirty((prev) => { const n = new Set(prev); n.delete(r.id); return n; });
            say(done);
            return true;
        } catch (e: any) {
            alert('저장하지 못했어요: ' + (e?.message || e));
            return false;
        } finally {
            setSaving(false);
        }
    };
    const days = current?.dailyAccommodations || [];
    const addDay = () => {
        if (!current) return;
        const last = days[days.length - 1]?.date;
        editDays(current, [...days, {
            day: days.reduce((m, d) => Math.max(m, Number(d.day) || 0), 0) + 1,
            date: last ? isoOffset(last, 1) : isoOffset(current.startDate, days.length), accommodation: {},
        }]);
    };
    /** 일차 번호를 날짜순으로 1..N 다시 매김 — 2~5처럼 어긋난 옛 데이터를 예약 상세 · 확정 일정표와 맞춘다 */
    const sortDays = () => {
        if (!current) return;
        const sorted = [...days].sort((a, b) => String(a.date || '9999-99-99').localeCompare(String(b.date || '9999-99-99')) || ((a.day || 0) - (b.day || 0)));
        const next = sorted.map((d, i) => ({ ...d, day: i + 1, date: d.date || isoOffset(current.startDate, i) }));
        if (next.every((d, i) => d.day === days[i].day && d.date === days[i].date)) { say('이미 날짜순이에요'); return; }
        editDays(current, next);
    };
    const pickStay = (index: number, acc: StayAcc) => current
        ? saveDays(current, days.map((d, i) => (i === index ? { ...d, accommodation: acc } : d)), `${days[index].day}일차 숙소를 저장했어요`)
        : Promise.resolve(false);

    const back = () => go({});
    const fleetCount = fleet.vehicles.length + fleet.drivers.length;
    const upcoming = upcomingCount(assignList);
    const dash = loading ? '–' : undefined;

    return (
        <AdminLayout seed activePage="accommodation-ops" title="숙소배정" crumb={current ? current.reservationNumber || current.customerName || '예약' : undefined} onCrumbBack={back}>
            {current ? (
                <StayDetail
                    key={current.id} reservation={current} options={options} dirty={dirty.has(current.id)} saving={saving}
                    ops={opsMap.get(current.id)} opsReady={opsReady} fleet={fleet} guides={guides}
                    onBack={back} onSave={() => saveDays(current, days, '숙소를 저장했어요')} onPick={setPicker}
                    onAddDay={addDay} onSort={sortDays} onRemoveDay={(i) => editDays(current, days.filter((_, k) => k !== i))}
                    onDayMeta={(i, patch) => editDays(current, days.map((d, k) => (k === i ? { ...d, ...patch } : d)))}
                    onOps={putOps} onReservation={(patch) => patchReservation(current.id, patch)}
                />
            ) : (
                <>
                    <section className="sdx-hero with-art" aria-busy={loading}>
                        <div className="sdx-hero-art" style={s('flex:0 1 220px;min-width:170px;margin-bottom:-24px')}><GerArt /></div>
                        <div style={s('flex:1 1 560px;min-width:0;display:flex;flex-direction:column;gap:22px')}>
                            <div style={s('display:flex;align-items:center;justify-content:space-between;gap:16px')}>
                                <div>
                                    <h1 style={s('font-size:32px;font-weight:bold;line-height:135%')}>숙소배정</h1>
                                    <p style={s('margin-top:2px;font-size:14px;line-height:150%;color:(gray-700)')}>{loading ? '예약을 불러오는 중이에요' : `${year}년 ${scope === 'all' ? '모든' : '확정'} 예약 ${inYear.length}건의 일차별 숙소를 관리해요`}</p>
                                </div>
                                <IconButton icon="refresh" label="새로고침" size={44} disabled={loading} onClick={reload} />
                            </div>
                            <div className="sdx-tiles sdx-stay-tabs">
                                <Tile icon="bed" label="숙소 수배" valueSize={24} current={view === 'rooms'} value={dash || `${yearDone} / ${inYear.length}`} note={loading ? '' : inYear.length === yearDone ? '모두 확정했어요' : `${inYear.length - yearDone}건 남았어요`} onClick={() => go({ view: 'rooms' })} />
                                <Tile icon="calendar" label="날짜별 배정" valueSize={24} current={view === 'assign'} value={dash || upcoming} note="앞으로 출발" onClick={() => go({ view: 'assign' })} />
                                <Tile icon="van" label="차량·기사" valueSize={24} current={view === 'fleet'} value={dash || fleetCount} note={fleetCount === 0 ? '아직 등록 전' : `차량 ${fleet.vehicles.length} · 기사 ${fleet.drivers.length}`} onClick={() => go({ view: 'fleet' })} />
                            </div>
                        </div>
                    </section>
                    {view === 'rooms' && (
                        <StayList
                            loading={loading} failed={failed} year={year} minYear={years.min} maxYear={years.max} onYear={(y) => { setYear(y); setMonth(null); }}
                            perMonth={perMonth} month={month} onMonth={setMonth} todo={todo} rows={rows}
                            counts={{ all: matched.length, done: doneCount, pending: matched.length - doneCount }} filter={filter} onFilter={setFilter}
                            q={q} onQ={setQ} scope={scope} onScope={setScope} product={product} products={products} onProduct={setProduct}
                            dirty={dirty} onOpen={(r) => go({ open: r.id })}
                        />
                    )}
                    {view === 'assign' && (
                        <OpsDateBoard
                            reservations={assignList} ops={opsMap} ready={opsReady} fleet={fleet} guides={guides}
                            onOps={putOps} onReservation={(id, patch) => patchReservation(id, patch as Partial<StayReservation>)} onFleet={() => go({ view: 'fleet' })}
                        />
                    )}
                    {view === 'fleet' && <FleetManager fleet={fleet} onChange={setFleet} usage={fleetUsage} onAssign={() => go({ view: 'assign' })} />}
                </>
            )}
            {current && picker !== null && days[picker] && (
                <StayPicker
                    reservation={current} days={days} index={picker} options={options} saving={saving}
                    onIndex={setPicker} onSave={pickStay} onClose={() => setPicker(null)} onTouched={setPickerTouched}
                />
            )}
            {toast && <div className="sdx-toast" role="status"><SdIcon name="check" />{toast}</div>}
        </AdminLayout>
    );
};
