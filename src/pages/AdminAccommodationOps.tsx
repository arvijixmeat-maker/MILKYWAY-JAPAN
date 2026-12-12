import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AdminLayout } from '../components/admin/AdminLayout';
import {
    BedDouble, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, ExternalLink, ListChecks, ListOrdered, MapPin,
    PlaneLanding, PlaneTakeoff, Plus, RefreshCw, Save, Search, Trash2, Users,
} from 'lucide-react';
import { Button, ChipFilter, EmptyState, Tabs } from '../components/admin/ui';
import { api } from '../lib/api';
import { AssignFields, type OpsGuide } from '../components/admin/ops/AssignFields';
import { OpsDateBoard } from '../components/admin/ops/OpsDateBoard';
import { FleetManager } from '../components/admin/ops/FleetManager';
import { loadFleet, loadTourOps, type OpsFleet, type TourOps } from '../components/admin/ops/opsData';

/**
 * 숙소배정 보드(내부) — 확정 예약의 일차별 숙소 · 객실 · 인원 · 수배 상태를 한 화면에서 관리.
 * 여행 정보(항공 · 여행자)는 reservations.contractData, 숙소는 dailyAccommodations(JSON)에 저장. 마이그레이션 없음.
 * 탭 「날짜별 배정」 · 「차량 · 기사」(2026-12-11, 개선 계획 8번) — 가이드 · 차량 · 기사 · 공항 픽업 배정은
 * components/admin/ops/(고르면 바로 저장: 차량 · 기사 · 픽업 = tour_ops 표, 가이드 = assignedGuide).
 * 화면 글자는 한국어(2026-12-11 오너 결정 — 예전엔 현지 직원용 몽골어). 수배 상태 · 객실 인원 저장값은
 * 예전 몽골어 값 그대로 두고(예약 상세 · 수배 의뢰서 · 저장 데이터가 그 값을 씀) 화면에서만 라벨로 바꿈.
 */

type BookingStatus = 'Илгээгээгүй' | 'Имэйл илгээсэн' | 'Хариу ирсэн' | 'Баталгаажсан';
const STATUS_OPTIONS: BookingStatus[] = ['Илгээгээгүй', 'Имэйл илгээсэн', 'Хариу ирсэн', 'Баталгаажсан'];
const OCCUPANCY_OPTIONS = ['', '1 хүн/өрөө', '2 хүн/өрөө', '3 хүн/өрөө', '4 хүн/өрөө', '5 хүн/өрөө', '6 хүн/өрөө'];
// 숙소 등급 — 선택명은 한국어로 유지(요청)
const GRADE_OPTIONS = ['', '고급 게르', '일반 게르', '5성급 호텔', '4성급호텔', '목조하우스'];
const WD = ['일', '월', '화', '수', '목', '금', '토'];
/** 수배 상태(저장값은 몽골어) → 화면 라벨 — 예약 상세의 BOOKING_STATUS_KO 와 같은 이름 */
const STATUS_LABEL: Record<string, string> = {
    'Хуваарилаагүй': '미배정',
    'Явагдаж байна': '수배 중',
    'Илгээгээгүй': '수배 미발송',
    'Имэйл илгээсэн': '메일 발송됨',
    'Хариу ирсэн': '회신 수신',
    'Баталгаажсан': '수배 확정',
};
const statusLabel = (s?: string) => STATUS_LABEL[s || ''] || s || '-';
/** 객실 인원(저장값 「2 хүн/өрөө」) → 「2인 1실」 */
const occupancyLabel = (o: string) => o.replace(/^(\d+) хүн\/өрөө$/, '$1인 1실');

interface DailyAcc {
    day: number;
    date?: string; // 직접 편집 가능한 날짜(yyyy-mm-dd). 없으면 startDate 기준 자동
    accommodation: {
        id?: string;
        name?: string;
        type?: string;
        location?: string;
        images?: string[];
        description?: string;
        facilities?: string[];
        roomCount?: number;
        occupancy?: string;
        bookingStatus?: BookingStatus;
    };
}
interface Traveler { name?: string; passportName?: string; birthdate?: string; gender?: string; phone?: string }
interface Flight { date?: string; time?: string; flight?: string }
interface Reservation {
    id: string;
    type?: string;
    productName?: string;
    customerName?: string;
    startDate?: string;
    endDate?: string;
    status?: string;
    depositStatus?: string;
    travelers?: number;
    reservationNumber?: string | null;
    createdAt?: string;
    dailyAccommodations?: DailyAcc[];
    assignedGuide?: { id?: string; name?: string; phone?: string; image?: string; kakaoId?: string; languages?: string[]; specialties?: string[] };
    contractData?: {
        region?: string; category?: string;
        travelers?: Traveler[];
        arrival?: Flight; departure?: Flight;
        agreement?: { agreed?: boolean; name?: string; agreedAt?: string; signature?: string };
        vehicle?: { type?: string; phone?: string; driver?: string };
    };
}

type View = 'rooms' | 'assign' | 'fleet';
const VIEWS: View[] = ['rooms', 'assign', 'fleet'];
const ASSIGN_HIDDEN = ['cancelled', 'canceled', 'refunded'];

/** 수배 상태 → 공통 뱃지 톤 (미배정·미발송 회색 / 메일 발송 연민트 / 회신·진행 중 대기 / 확정 진녹색) */
const statusTone = (s?: BookingStatus | 'Хуваарилаагүй' | 'Явагдаж байна'): string => ({
    'Хуваарилаагүй': 'b-new',
    'Илгээгээгүй': 'b-new',
    'Имэйл илгээсэн': 'b-sent',
    'Хариу ирсэн': 'b-wait',
    'Явагдаж байна': 'b-wait',
    'Баталгаажсан': 'b-confirmed',
}[s || 'Хуваарилаагүй'] || 'b-new');

const nightsOf = (r: Reservation): number => {
    if (!r.startDate || !r.endDate) return 0;
    const s = new Date(r.startDate), e = new Date(r.endDate);
    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return 0;
    const n = Math.round((e.getTime() - s.getTime()) / 86400000);
    return n > 0 ? n : 0;
};
const fmtDate = (iso?: string) => {
    if (!iso) return '-';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
};
const monthKey = (iso?: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};
// 오늘 (yyyy-mm-dd, 로컬 기준)
const todayKey = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
// 투어가 이미 끝났는가 — 종료일(없으면 출발일)이 오늘보다 앞이면 지난 투어
const isPastTour = (r: { startDate?: string; endDate?: string }, today: string) => {
    const last = r.endDate || r.startDate;
    if (!last) return false;
    const d = new Date(last);
    if (Number.isNaN(d.getTime())) return false;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return key < today;
};
// startDate + offset일 → yyyy-mm-dd (date input용 기본값)
const isoOffset = (start?: string, offset = 0) => {
    if (!start) return '';
    const d = new Date(start);
    if (Number.isNaN(d.getTime())) return '';
    d.setDate(d.getDate() + offset);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const weekdayOf = (iso?: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? '' : WD[d.getDay()];
};
const regionOf = (r: Reservation) => (r.contractData?.region || r.contractData?.category || r.productName || '-');
const genderKo = (g?: string) => g === '男性' || g === 'male' ? '남성' : g === '女性' || g === 'female' ? '여성' : (g || '-');
const flightLine = (f?: Flight) => [f?.date, f?.time, f?.flight].filter(Boolean).join(' · ') || '-';

// 저장된 dailyAccommodations은 그대로(추가/삭제 보존) 쓰되, 박수보다 적으면 빠진 일차를 빈 행으로 채운다.
// (5박인데 3일치만 입력돼 있으면 3/3 완료가 아니라 3/5로 보이게)
const daysOf = (r: Reservation): DailyAcc[] => {
    const existing = Array.isArray(r.dailyAccommodations) ? r.dailyAccommodations : [];
    const nights = nightsOf(r);
    if (existing.length >= nights) return existing;
    const have = new Set(existing.map(d => Number(d.day)));
    const missing: DailyAcc[] = [];
    for (let day = 1; day <= nights; day++) {
        if (!have.has(day)) missing.push({ day, date: isoOffset(r.startDate, day - 1), accommodation: {} });
    }
    return [...existing, ...missing].sort((a, b) => (Number(a.day) || 0) - (Number(b.day) || 0));
};
const summaryOf = (r: Reservation) => {
    const rows = daysOf(r);
    const total = rows.length;
    const assigned = rows.filter(d => (d.accommodation?.name || '').trim()).length;
    const confirmed = rows.filter(d => d.accommodation?.bookingStatus === 'Баталгаажсан').length;
    const allConfirmed = total > 0 && confirmed === total;
    const label: BookingStatus | 'Хуваарилаагүй' | 'Явагдаж байна' = allConfirmed ? 'Баталгаажсан' : (assigned > 0 || confirmed > 0) ? 'Явагдаж байна' : 'Хуваарилаагүй';
    return { total, assigned, confirmed, allConfirmed, label };
};

const CONFIRMED_STATUSES = ['confirmed', 'paid', 'completed'];

export const AdminAccommodationOps: React.FC = () => {
    const [reservations, setReservations] = useState<Reservation[]>([]);
    const [loading, setLoading] = useState(true);
    const [dirty, setDirty] = useState<Set<string>>(new Set());
    const [savingId, setSavingId] = useState<string | null>(null);
    const [expanded, setExpanded] = useState<Set<string>>(new Set());
    const [materialized, setMaterialized] = useState<Set<string>>(new Set());

    const [q, setQ] = useState('');
    const [month, setMonth] = useState('all');
    const [year, setYear] = useState(() => new Date().getFullYear());
    const [region, setRegion] = useState('all');
    const [confirmFilter, setConfirmFilter] = useState<'all' | 'pending' | 'done'>('all');
    const [scope, setScope] = useState<'confirmed' | 'all'>('confirmed');
    const [hotels, setHotels] = useState<Array<{ id: string; name_kr?: string; name_local?: string; region?: string; address?: string; description?: string; images?: string[]; amenities?: string[] }>>([]);
    // 호텔 마스터에 없는 숙소를 직접 입력 중인 칸 (key = `${reservationId}:${dayIndex}`)
    const [manualHotels, setManualHotels] = useState<Set<string>>(new Set());
    // 탭 — ?view=assign 으로 바로 열 수 있음
    const [view, setViewState] = useState<View>(() => {
        const v = new URLSearchParams(window.location.search).get('view') as View | null;
        return v && VIEWS.includes(v) ? v : 'rooms';
    });
    const setView = (v: View) => {
        setViewState(v);
        try {
            const u = new URL(window.location.href);
            if (v === 'rooms') u.searchParams.delete('view'); else u.searchParams.set('view', v);
            window.history.replaceState(null, '', u.toString());
        } catch { /* noop */ }
    };
    // 현장 배정 — 차량 · 기사 목록, 예약별 배정(tour_ops), 가이드 관리 목록
    const [fleet, setFleet] = useState<OpsFleet>({ vehicles: [], drivers: [] });
    const [opsMap, setOpsMap] = useState<Map<string, TourOps>>(new Map());
    const [opsReady, setOpsReady] = useState(true);
    const [guides, setGuides] = useState<OpsGuide[]>([]);
    useEffect(() => {
        loadFleet().then(setFleet).catch((e) => console.error('차량 · 기사 목록 불러오기 실패:', e));
        loadTourOps().then(({ ready, map }) => { setOpsReady(ready); setOpsMap(map); }).catch((e) => console.error('배정 불러오기 실패:', e));
        api.tourGuides.list().then((d: any) => setGuides(Array.isArray(d) ? d : [])).catch(() => setGuides([]));
    }, []);
    const putOps = (o: TourOps) => setOpsMap(prev => { const n = new Map(prev); n.set(o.reservationId, o); return n; });
    const patchReservation = (id: string, patch: Partial<Reservation>) => setReservations(prev => prev.map(r => r.id === id ? { ...r, ...patch } : r));
    // 차량 · 기사별 배정 건수(지울 때 안내)
    const fleetUsage = useMemo(() => {
        const m = new Map<string, number>();
        opsMap.forEach(o => { for (const k of [o.vehicleId, o.driverId]) if (k) m.set(k, (m.get(k) || 0) + 1); });
        return m;
    }, [opsMap]);
    const assignList = useMemo(() => reservations.filter(r => !ASSIGN_HIDDEN.includes(r.status || '')
        && (CONFIRMED_STATUSES.includes(r.status || '') || r.depositStatus === 'paid')), [reservations]);

    const load = async () => {
        setLoading(true);
        try {
            const data = await api.reservations.list();
            // 사이트 예약 + 맞춤 견적(전환되어 type='quote'로 생성된 예약)을 모두 포함
            const arr: Reservation[] = (Array.isArray(data) ? data : []).filter((r: any) => !!r && !!r.id);
            setReservations(arr);
            setMaterialized(new Set());
        } catch (e) {
            console.error('숙소배정 — 불러오기 실패:', e);
            setReservations([]);
        } finally {
            setLoading(false);
        }
    };
    useEffect(() => { load(); }, []);
    // 호텔 마스터 목록 — 숙소 이름 고르기에 사용
    useEffect(() => {
        (api as any).hotels.list({ active: true })
            .then((d: any) => setHotels(Array.isArray(d) ? d : []))
            .catch(() => setHotels([]));
    }, []);
    const hotelNames = useMemo(() => Array.from(new Set(hotels.map(h => h.name_kr || h.name_local || '').filter(Boolean))), [hotels]);
    // 표시명 → 호텔 마스터 레코드 (선택 시 이미지·지역·설명 등 전체 정보를 숙소에 채우기 위함)
    const hotelByName = useMemo(() => {
        const map = new Map<string, typeof hotels[number]>();
        hotels.forEach(h => { const n = h.name_kr || h.name_local || ''; if (n) map.set(n, h); });
        return map;
    }, [hotels]);

    const base = useMemo(() => reservations.filter(r => scope === 'all' ? true
        : (CONFIRMED_STATUSES.includes(r.status || '') || r.depositStatus === 'paid' || r.type === 'quote')), [reservations, scope]);
    /** 연도 막대에 표시할 월별 건수 + 이동 가능한 연도 범위 */
    const monthStats = useMemo(() => {
        const perMonth = new Map<string, number>();
        const years = new Set<number>();
        base.forEach(r => {
            const k = monthKey(r.startDate);
            if (!k) return;
            perMonth.set(k, (perMonth.get(k) || 0) + 1);
            years.add(Number(k.slice(0, 4)));
        });
        // 올해와 내년은 늘 갈 수 있게 — 내년 예약이 아직 없으면 2026년에서 멈추던 문제
        const thisYear = new Date().getFullYear();
        years.add(thisYear);
        years.add(thisYear + 1);
        const list = Array.from(years).sort();
        // 「전체」 = 고른 연도의 모든 달(출발일이 없는 예약은 늘 보임) — 예전엔 연도와 상관없이 전부 세어 2026년 화면에 2027년 예약이 섞였음
        const total = base.filter(r => { const k = monthKey(r.startDate); return !k || k.startsWith(String(year)); }).length;
        return { perMonth, minYear: list[0], maxYear: list[list.length - 1], total };
    }, [base, year]);
    const regionOptions = useMemo(() => {
        const set = new Set<string>();
        base.forEach(r => { const k = regionOf(r); if (k && k !== '-') set.add(k); });
        return Array.from(set).sort();
    }, [base]);
    const filtered = useMemo(() => {
        const today = todayKey();
        const needle = q.trim().toLowerCase();
        return base.filter(r => {
            const mk = monthKey(r.startDate);
            if (month !== 'all' && mk !== month) return false;
            if (month === 'all' && mk && !mk.startsWith(String(year))) return false;
            if (region !== 'all' && regionOf(r) !== region) return false;
            if (confirmFilter !== 'all') {
                const done = summaryOf(r).allConfirmed;
                if (confirmFilter === 'done' && !done) return false;
                if (confirmFilter === 'pending' && done) return false;
            }
            if (needle) {
                const hay = `${r.customerName || ''} ${r.productName || ''} ${r.reservationNumber || ''} ${regionOf(r)}`.toLowerCase();
                if (!hay.includes(needle)) return false;
            }
            return true;
        }).sort((a, b) => {
            // 끝난 투어는 항상 아래로, 그 안에서는 최근에 끝난 것부터
            const pa = isPastTour(a, today) ? 1 : 0;
            const pb = isPastTour(b, today) ? 1 : 0;
            if (pa !== pb) return pa - pb;
            if (pa === 1) return (b.startDate || '').localeCompare(a.startDate || '');
            // 다가오는 투어는 미확정 먼저 → 출발일 가까운 순
            const da = summaryOf(a).allConfirmed ? 1 : 0;
            const db = summaryOf(b).allConfirmed ? 1 : 0;
            if (da !== db) return da - db;
            return (a.startDate || '').localeCompare(b.startDate || '');
        });
    }, [base, q, month, region, confirmFilter, year]);
    const counts = useMemo(() => {
        let done = 0, pending = 0;
        filtered.forEach(r => { summaryOf(r).allConfirmed ? done++ : pending++; });
        return { total: filtered.length, done, pending };
    }, [filtered]);

    // ── 펼침/구체화 ──
    const openRow = (r: Reservation) => {
        if (!materialized.has(r.id)) {
            setReservations(prev => prev.map(x => x.id === r.id ? { ...x, dailyAccommodations: daysOf(x).map((d, i) => ({ ...d, date: d.date || isoOffset(x.startDate, i) })) } : x));
            setMaterialized(prev => new Set(prev).add(r.id));
        }
        setExpanded(prev => new Set(prev).add(r.id));
    };
    const toggleExpand = (r: Reservation) => expanded.has(r.id) ? setExpanded(prev => { const n = new Set(prev); n.delete(r.id); return n; }) : openRow(r);

    // ?open=<reservationId> — 예약 상세의 「숙소 보드에서 수배 관리」 링크로 진입 시 해당 예약을 자동 펼침
    const openedFromUrl = useRef(false);
    useEffect(() => {
        if (openedFromUrl.current || reservations.length === 0) return;
        const id = new URLSearchParams(window.location.search).get('open');
        if (!id) return;
        const target = reservations.find(x => x.id === id);
        if (!target) return;
        openedFromUrl.current = true;
        // 확정 전 예약이면 기본 필터(확정 예약만)에 걸려 안 보이므로 전체 보기로 전환
        if (!(CONFIRMED_STATUSES.includes(target.status || '') || target.depositStatus === 'paid' || target.type === 'quote')) setScope('all');
        // 다른 해 예약이면 그 해로 옮김(연도 밖 예약은 목록에서 빠지므로)
        const tk = monthKey(target.startDate);
        if (tk) setYear(Number(tk.slice(0, 4)));
        openRow(target);
        setTimeout(() => { try { document.getElementById(`acc-row-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch { /* noop */ } }, 200);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [reservations]);

    // ── 편집 ──
    const markDirty = (rId: string) => setDirty(prev => new Set(prev).add(rId));
    // 저장 전 새로고침·이탈 시 편집 내용이 사라지는 것을 경고 —
    // "다 바꿨는데 어느 순간 되돌아간다"의 흔한 원인이 저장 전 이탈이다.
    useEffect(() => {
        const h = (e: BeforeUnloadEvent) => { if (dirty.size > 0) { e.preventDefault(); e.returnValue = ''; } };
        window.addEventListener('beforeunload', h);
        return () => window.removeEventListener('beforeunload', h);
    }, [dirty]);
    // 일차 번호를 날짜순으로 1..N 재부여 — 2~5처럼 어긋난 옛 데이터를 예약 상세·확정 일정표와 맞춘다
    const renumberDays = (rId: string) => {
        setReservations(prev => prev.map(r => {
            if (r.id !== rId) return r;
            const rows = [...(r.dailyAccommodations || [])];
            rows.sort((a, b) => String(a.date || '9999-99-99').localeCompare(String(b.date || '9999-99-99')) || ((a.day || 0) - (b.day || 0)));
            return { ...r, dailyAccommodations: rows.map((d, i) => ({ ...d, day: i + 1, date: d.date || isoOffset(r.startDate, i) })) };
        }));
        markDirty(rId);
    };
    // 인덱스 기준 편집(일차 번호·날짜를 직접 수정해도 안전)
    const patchDay = (rId: string, idx: number, patch: Partial<DailyAcc['accommodation']>) => {
        setReservations(prev => prev.map(r => {
            if (r.id !== rId) return r;
            const rows = (r.dailyAccommodations || []).map((d, i) => i === idx ? { ...d, accommodation: { ...d.accommodation, ...patch } } : d);
            return { ...r, dailyAccommodations: rows };
        }));
        markDirty(rId);
    };
    // 일차(번호)·날짜 직접 편집
    const patchDayMeta = (rId: string, idx: number, patch: { day?: number; date?: string }) => {
        setReservations(prev => prev.map(r => {
            if (r.id !== rId) return r;
            const rows = (r.dailyAccommodations || []).map((d, i) => i === idx ? { ...d, ...patch } : d);
            return { ...r, dailyAccommodations: rows };
        }));
        markDirty(rId);
    };
    const addDay = (rId: string) => {
        setReservations(prev => prev.map(r => {
            if (r.id !== rId) return r;
            const rows = [...(r.dailyAccommodations || [])];
            const maxDay = rows.reduce((m, d) => Math.max(m, d.day || 0), 0);
            const last = rows[rows.length - 1]?.date;
            const nextDate = last ? isoOffset(last, 1) : isoOffset(r.startDate, rows.length);
            rows.push({ day: maxDay + 1, date: nextDate, accommodation: {} });
            return { ...r, dailyAccommodations: rows };
        }));
        markDirty(rId);
    };
    const removeDay = (rId: string, idx: number) => {
        setReservations(prev => prev.map(r => {
            if (r.id !== rId) return r;
            const rows = (r.dailyAccommodations || []).filter((_, i) => i !== idx);
            return { ...r, dailyAccommodations: rows };
        }));
        markDirty(rId);
    };
    const save = async (r: Reservation) => {
        setSavingId(r.id);
        try {
            // 이 버튼은 일차별 숙소만 저장한다. 가이드 · 차량 · 기사는 「현장 배정」 칸이 고르는 즉시 따로 저장하고,
            // 다른 필드(고객 계약서 등)는 보내지 않아야 오래된 복사본으로 덮어쓰지 않는다.
            const payload: any = { dailyAccommodations: r.dailyAccommodations || [] };
            await api.reservations.update(r.id, payload);
            setDirty(prev => { const n = new Set(prev); n.delete(r.id); return n; });
        } catch (e: any) {
            alert('저장하지 못했습니다: ' + (e?.message || e));
        } finally {
            setSavingId(null);
        }
    };

    const monthChips = Array.from({ length: 12 }, (_, i) => {
        const key = `${year}-${String(i + 1).padStart(2, '0')}`;
        return { key, label: `${i + 1}월`, n: monthStats.perMonth.get(key) || 0 };
    });

    return (
        <AdminLayout
            activePage="accommodation-ops"
            title="숙소배정"
            description={`확정 예약의 일차별 숙소 수배 · ${counts.total}건`}
            actions={<Button icon={<RefreshCw />} onClick={load}>새로고침</Button>}
        >
            <div className="acc route-anim">
                <Tabs<View>
                    label="숙소배정 보기"
                    value={view}
                    onChange={setView}
                    tabs={[
                        { value: 'rooms', label: '숙소 수배' },
                        { value: 'assign', label: '날짜별 배정' },
                        { value: 'fleet', label: '차량 · 기사' },
                    ]}
                />
                {view === 'assign' && (
                    <OpsDateBoard
                        reservations={assignList}
                        ops={opsMap}
                        ready={opsReady}
                        fleet={fleet}
                        guides={guides}
                        onOps={putOps}
                        onReservation={(id, patch) => patchReservation(id, patch as Partial<Reservation>)}
                    />
                )}
                {view === 'fleet' && <FleetManager fleet={fleet} onChange={setFleet} usage={fleetUsage} />}
                {view === 'rooms' && (<>
                <div className="filterbar">
                    <label className="tb-search acc-search">
                        <Search size={18} strokeWidth={1.5} aria-hidden="true" />
                        <span className="sr-only">검색</span>
                        <input type="search" placeholder="고객 · 상품 · 예약번호 검색" value={q} onChange={e => setQ(e.target.value)} />
                    </label>
                    <select aria-label="보기 범위" className="select" value={scope} onChange={e => setScope(e.target.value as any)}>
                        <option value="confirmed">확정 예약만</option>
                        <option value="all">모든 예약</option>
                    </select>
                    <select aria-label="지역 · 상품" className="select" value={region} onChange={e => setRegion(e.target.value)}>
                        <option value="all">모든 지역 · 상품</option>
                        {regionOptions.map(rg => <option key={rg} value={rg}>{rg}</option>)}
                    </select>
                </div>

                {/* 출발월 — 연도 이동 + 월별 건수 칩, 누르면 그 달만 표시 */}
                <div className="acc-year">
                    <div className="acc-year-nav">
                        <button type="button" aria-label="이전 해" disabled={year <= monthStats.minYear} onClick={() => { setYear(y => y - 1); setMonth('all'); }}>
                            <ChevronLeft size={18} strokeWidth={1.5} />
                        </button>
                        <b>{year}년</b>
                        <button type="button" aria-label="다음 해" disabled={year >= monthStats.maxYear} onClick={() => { setYear(y => y + 1); setMonth('all'); }}>
                            <ChevronRight size={18} strokeWidth={1.5} />
                        </button>
                    </div>
                    <span className="acc-year-sum">수배 중 <b>{counts.pending}</b> · 수배 확정 <b>{counts.done}</b></span>
                </div>
                <div className="chip-row" role="group" aria-label="출발 월">
                    <button type="button" className="chip" aria-pressed={month === 'all'} onClick={() => setMonth('all')}>
                        전체<span className="ct">{monthStats.total}</span>
                    </button>
                    {monthChips.map(m => (
                        <button
                            key={m.key} type="button" className="chip" aria-pressed={month === m.key} disabled={m.n === 0}
                            title={m.n === 0 ? '예약 없음' : `${m.label} — ${m.n}건`}
                            onClick={() => setMonth(m.key)}
                        >
                            {m.label}<span className="ct">{m.n === 0 ? '-' : m.n}</span>
                        </button>
                    ))}
                </div>

                <ChipFilter
                    label="수배 상태"
                    value={confirmFilter}
                    onChange={(v) => setConfirmFilter(v)}
                    options={[
                        { value: 'all', label: '전체' },
                        { value: 'pending', label: '수배 중' },
                        { value: 'done', label: '수배 확정' },
                    ]}
                />

                <div className="acc-list">
                    <div className="acc-cols d-only" aria-hidden="true">
                        <span /><span>상태</span><span>고객</span><span>여행 기간</span><span>일정</span><span>지역 · 상품</span><span>인원</span><span>진행</span>
                    </div>
                    {loading && <EmptyState small>불러오는 중…</EmptyState>}
                    {!loading && filtered.length === 0 && <EmptyState icon={<BedDouble strokeWidth={1.5} />}>조건에 맞는 예약이 없습니다.</EmptyState>}
                    {!loading && filtered.map(r => {
                        const sum = summaryOf(r);
                        const open = expanded.has(r.id);
                        const isDirty = dirty.has(r.id);
                        const rows = open ? (r.dailyAccommodations || []) : [];
                        const cd = r.contractData || {};
                        const travelers = cd.travelers || [];
                        const nights = nightsOf(r);
                        const nightsText = nights > 0 ? `${nights}박 ${nights + 1}일` : '-';
                        const extraRows = nights > 0 && sum.total > nights ? sum.total - nights : 0;
                        const pct = sum.total > 0 ? Math.round((sum.confirmed / sum.total) * 100) : 0;
                        const progress = (
                            <span className="acc-progress">
                                <span className="acc-bar"><span style={{ width: `${pct}%` }} /></span>
                                <b>{sum.confirmed}/{sum.total}</b>
                            </span>
                        );
                        return (
                            <article key={r.id} id={`acc-row-${r.id}`} className={`acc-item${open ? ' open' : ''}`}>
                                <button type="button" className="acc-row" aria-expanded={open} onClick={() => toggleExpand(r)}>
                                    {/* PC: 한 줄 */}
                                    <span className="acc-line d-only">
                                        <span>{open ? <ChevronDown size={18} strokeWidth={1.5} /> : <ChevronRight size={18} strokeWidth={1.5} />}</span>
                                        <span><span className={`badge ${statusTone(sum.label)}`}>{statusLabel(sum.label)}</span></span>
                                        <span className="acc-who">
                                            <b>{r.customerName || '-'}</b>
                                            {r.reservationNumber && <span>#{r.reservationNumber}</span>}
                                            {r.type === 'quote' && <span className="badge sm b-new">견적</span>}
                                        </span>
                                        <span className="tnum">{fmtDate(r.startDate)} ~ {fmtDate(r.endDate)}</span>
                                        <span>{nightsText}</span>
                                        <span className="acc-region">{regionOf(r)}</span>
                                        <span>{r.travelers || '-'}명</span>
                                        <span>
                                            {progress}
                                            {extraRows > 0 && <span className="acc-warn">숙박일보다 {extraRows}줄 많음 — 지워 주세요</span>}
                                        </span>
                                    </span>
                                    {/* 휴대폰: 카드 */}
                                    <span className="acc-card m-only">
                                        <span className="acc-card-top">
                                            <span className={`badge ${statusTone(sum.label)}`}>{statusLabel(sum.label)}</span>
                                            {open ? <ChevronUp size={20} strokeWidth={1.5} /> : <ChevronDown size={20} strokeWidth={1.5} />}
                                        </span>
                                        <span className="acc-who"><b>{r.customerName || '-'}</b>{r.reservationNumber && <span>#{r.reservationNumber}</span>}</span>
                                        <span className="acc-meta">
                                            <span><CalendarDays size={14} strokeWidth={1.5} aria-hidden="true" />{fmtDate(r.startDate).slice(5)} ~ {fmtDate(r.endDate).slice(5)} · {nightsText}</span>
                                            <span><MapPin size={14} strokeWidth={1.5} aria-hidden="true" />{regionOf(r)}</span>
                                            <span><Users size={14} strokeWidth={1.5} aria-hidden="true" />{r.travelers || '-'}명</span>
                                        </span>
                                        {progress}
                                        {extraRows > 0 && <span className="acc-warn">숙박일보다 {extraRows}줄 많음 — 지워 주세요</span>}
                                    </span>
                                </button>

                                {open && (
                                    <div className="acc-detail">
                                        {/* ── 여행 정보(수배서 정보) ── */}
                                        <div className="acc-sec-title">여행 정보</div>
                                        <div className="acc-sec">
                                            <div className="acc-flights">
                                                <div><span><PlaneLanding size={14} strokeWidth={1.5} aria-hidden="true" />도착 항공편(몽골 도착)</span><b>{flightLine(cd.arrival)}</b></div>
                                                <div><span><PlaneTakeoff size={14} strokeWidth={1.5} aria-hidden="true" />귀국 항공편(몽골 출발)</span><b>{flightLine(cd.departure)}</b></div>
                                            </div>
                                            {travelers.length > 0 ? (
                                                <div className="tbl-wrap acc-travelers">
                                                    <table className="tbl static" style={{ minWidth: 640 }}>
                                                        <thead><tr>
                                                            <th scope="col">여행자</th>
                                                            <th scope="col">여권 이름</th>
                                                            <th scope="col">이름</th>
                                                            <th scope="col">생년월일</th>
                                                            <th scope="col">성별</th>
                                                            <th scope="col">전화</th>
                                                        </tr></thead>
                                                        <tbody>
                                                            {travelers.map((t, i) => (
                                                                <tr key={i}>
                                                                    <td><b>{i + 1}</b></td>
                                                                    <td><b>{t.passportName || '-'}</b></td>
                                                                    <td>{t.name || '-'}</td>
                                                                    <td className="tnum">{t.birthdate || '-'}</td>
                                                                    <td>{genderKo(t.gender)}</td>
                                                                    <td className="tnum">{t.phone || '-'}</td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            ) : <p className="acc-note">여행자 정보가 없습니다(계약서 미제출).</p>}
                                            {cd.agreement?.name && (
                                                <p className="acc-note acc-sign">
                                                    전자 서명: <b>{cd.agreement.name}</b>
                                                    {cd.agreement.signature && <img src={cd.agreement.signature} alt="" />}
                                                </p>
                                            )}
                                        </div>

                                        {/* ── 일차별 숙소 ── */}
                                        <div className="acc-sec-title">일차별 숙소 수배</div>
                                        <div className="acc-days">
                                            <div className="acc-day acc-day-head d-only" aria-hidden="true">
                                                <span>일차 · 날짜</span><span>지역</span><span>숙소 이름</span><span>등급</span><span>객실</span><span>1실 인원</span><span>수배 상태</span><span />
                                            </div>
                                            {rows.map((d, idx) => {
                                                const acc = d.accommodation || {};
                                                const hasName = (acc.name || '').trim().length > 0;
                                                const st: BookingStatus | 'Хуваарилаагүй' = hasName ? (acc.bookingStatus || 'Илгээгээгүй') : 'Хуваарилаагүй';
                                                // 호텔 마스터에서 셀렉트로 선택. 목록에 없는 숙소만 「직접 입력」.
                                                const mKey = `${r.id}:${idx}`;
                                                const nm = acc.name || '';
                                                const inMaster = !!nm && hotelNames.includes(nm);
                                                const manual = manualHotels.has(mKey) || (!!nm && !inMaster);
                                                return (
                                                    <div className="acc-day" key={idx}>
                                                        <div className="acc-day-when">
                                                            <label className="acc-day-no">
                                                                <span>일차</span>
                                                                <input type="number" min={1} value={d.day} onChange={e => patchDayMeta(r.id, idx, { day: parseInt(e.target.value) || idx + 1 })} />
                                                            </label>
                                                            <input aria-label="날짜" type="date" className="inp" value={d.date || ''} onChange={e => patchDayMeta(r.id, idx, { date: e.target.value })} />
                                                            {d.date && <span className="acc-wd">{weekdayOf(d.date)}</span>}
                                                        </div>
                                                        <input aria-label="지역" className="inp acc-f-loc" value={acc.location || ''} placeholder="지역 입력" onChange={e => patchDay(r.id, idx, { location: e.target.value })} />
                                                        <div className="acc-f-name">
                                                            {manual ? (
                                                                <div className="acc-manual">
                                                                    <input aria-label="숙소 이름" className="inp" value={nm} placeholder="숙소 이름 입력"
                                                                        onChange={e => { if (!manualHotels.has(mKey)) setManualHotels(prev => new Set(prev).add(mKey)); patchDay(r.id, idx, { name: e.target.value }); }} />
                                                                    <button type="button" className="act-btn" title="목록에서 고르기" aria-label="목록에서 고르기"
                                                                        onClick={() => { setManualHotels(prev => { const n = new Set(prev); n.delete(mKey); return n; }); patchDay(r.id, idx, { name: '' }); }}>
                                                                        <ListChecks size={16} strokeWidth={1.5} />
                                                                    </button>
                                                                </div>
                                                            ) : (
                                                                <select aria-label="숙소 이름" className="select" value={inMaster ? nm : ''}
                                                                    onChange={e => {
                                                                        const v = e.target.value;
                                                                        if (v === '__manual__') { setManualHotels(prev => new Set(prev).add(mKey)); patchDay(r.id, idx, { name: '', id: undefined, images: [] }); return; }
                                                                        // 호텔 마스터에서 선택 → 이미지·지역·설명·시설까지 전체를 숙소에 채운다.
                                                                        // (이름만 넣으면 예약 상세·확정 일정표에 이미지가 안 나옴)
                                                                        const h = hotelByName.get(v);
                                                                        const patch: Partial<DailyAcc['accommodation']> = { name: v };
                                                                        if (h) {
                                                                            patch.id = h.id;
                                                                            patch.images = Array.isArray(h.images) ? h.images : [];
                                                                            patch.description = h.description || '';
                                                                            if (!acc.location && h.region) patch.location = h.region;
                                                                            if (Array.isArray(h.amenities) && h.amenities.length) patch.facilities = h.amenities;
                                                                        }
                                                                        patchDay(r.id, idx, patch);
                                                                    }}>
                                                                    <option value="">숙소 고르기…</option>
                                                                    {hotelNames.map(n => <option key={n} value={n}>{n}</option>)}
                                                                    <option value="__manual__">직접 입력(목록에 없음)</option>
                                                                </select>
                                                            )}
                                                        </div>
                                                        <select aria-label="등급" className="select acc-f-grade" value={acc.type || ''} onChange={e => patchDay(r.id, idx, { type: e.target.value || undefined })}>
                                                            {GRADE_OPTIONS.map(g => <option key={g} value={g}>{g || '미정'}</option>)}
                                                        </select>
                                                        <input aria-label="객실 수" className="inp acc-f-rooms" type="number" min={0} value={acc.roomCount ?? ''} placeholder="0" onChange={e => patchDay(r.id, idx, { roomCount: e.target.value === '' ? undefined : Math.max(0, parseInt(e.target.value) || 0) })} />
                                                        <select aria-label="1실 인원" className="select acc-f-occ" value={acc.occupancy || ''} onChange={e => patchDay(r.id, idx, { occupancy: e.target.value || undefined })}>
                                                            {OCCUPANCY_OPTIONS.map(o => <option key={o} value={o}>{o ? occupancyLabel(o) : '미정'}</option>)}
                                                        </select>
                                                        <select aria-label="수배 상태" className={`select acc-f-status ${statusTone(st)}`}
                                                            value={hasName ? (acc.bookingStatus || 'Илгээгээгүй') : 'Илгээгээгүй'} disabled={!hasName}
                                                            onChange={e => patchDay(r.id, idx, { bookingStatus: e.target.value as BookingStatus })}>
                                                            {STATUS_OPTIONS.map(s => <option key={s} value={s}>{statusLabel(s)}</option>)}
                                                        </select>
                                                        <button type="button" className="act-btn danger acc-f-del" title="이 일차 삭제" aria-label={`${d.day}일차 삭제`}
                                                            onClick={() => { if (window.confirm(`${d.day}일차를 삭제할까요?`)) removeDay(r.id, idx); }}>
                                                            <Trash2 size={16} strokeWidth={1.5} />
                                                        </button>
                                                    </div>
                                                );
                                            })}
                                            {rows.length === 0 && <p className="acc-note">일차가 없습니다. 「일차 추가」를 눌러 추가해 주세요.</p>}
                                        </div>
                                        <div className="acc-sec acc-day-tools">
                                            <Button icon={<Plus />} onClick={() => addDay(r.id)}>일차 추가</Button>
                                            <Button icon={<ListOrdered />} title="일차 번호를 날짜순으로 1..N 재정렬합니다." onClick={() => renumberDays(r.id)}>날짜순 정렬</Button>
                                        </div>

                                        {/* ── 현장 배정(고르면 바로 저장) ── */}
                                        <div className="acc-sec-title">현장 배정 — 가이드 · 차량 · 기사 · 공항 픽업 (고르면 바로 저장)</div>
                                        <div className="acc-sec">
                                            <AssignFields
                                                reservation={r}
                                                ops={opsMap.get(r.id)}
                                                fleet={fleet}
                                                guides={guides}
                                                ready={opsReady}
                                                onOps={putOps}
                                                onReservation={(patch) => patchReservation(r.id, patch as Partial<Reservation>)}
                                            />
                                        </div>

                                        <div className="acc-foot">
                                            {isDirty && <span className="acc-dirty">수정됨</span>}
                                            <Button href={`/admin/reservations?open=${r.id}`} icon={<ExternalLink />} title="통합 예약 관리에서 이 예약 상세를 엽니다.">예약 상세 열기</Button>
                                            <Button variant="primary" icon={<Save />} disabled={!isDirty || savingId === r.id} onClick={() => save(r)}>
                                                {savingId === r.id ? '저장 중…' : '저장'}
                                            </Button>
                                        </div>
                                    </div>
                                )}
                            </article>
                        );
                    })}
                </div>
                </>)}
            </div>
        </AdminLayout>
    );
};
