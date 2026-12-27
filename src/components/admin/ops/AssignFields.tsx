import React, { useEffect, useState } from 'react';
import { api } from '../../../lib/api';
import { guideProfileOf, guideTagKo, vehicleTextKo } from '../../../lib/guideProfile';
import {
    driverLabel, saveTourOps, vehicleLabel,
    type OpsFleet, type TourOps, type TourOpsPatch,
} from './opsData';

/** 가이드 관리(/api/tour-guides)의 한 사람 — 고르기에 필요한 칸만 */
export interface OpsGuide {
    id: string;
    name: string;
    phone?: string;
    image?: string;
    introduction?: string;
    bio?: string;
    kakaoId?: string;
    languages?: unknown;
    specialties?: unknown;
    status?: string;
}

export interface OpsReservation {
    id: string;
    assignedGuide?: any;
    contractData?: any;
}

const parseArr = (v: unknown): string[] => {
    if (Array.isArray(v)) return v as string[];
    if (typeof v === 'string') { try { const p = JSON.parse(v); return Array.isArray(p) ? p : []; } catch { return []; } }
    return [];
};

type SaveState = '' | 'saving' | 'saved' | 'error';

/**
 * 예약 하나의 현장 배정 입력칸 — 가이드 · 차량 · 기사 · 공항 픽업 · 편명 · 메모.
 * 고르면 바로 저장(차량 · 기사 · 픽업 = tour_ops, 가이드 = 예약의 assignedGuide).
 * 차량 · 기사를 고르면 예전 칸 contractData.vehicle(가이드 인쇄본이 읽음)도 같이 맞춘다.
 */
export const AssignFields: React.FC<{
    reservation: OpsReservation;
    ops?: TourOps;
    fleet: OpsFleet;
    guides: OpsGuide[];
    ready: boolean;
    onOps: (ops: TourOps) => void;
    onReservation: (patch: Partial<OpsReservation>) => void;
    /** 날짜별 배정 표 안 — 메모 칸을 빼고 한 줄로 */
    compact?: boolean;
    /** 담당 가이드 카드가 따로 있는 예약 상세 */
    hideGuide?: boolean;
    /** 샌딩 장소 칸 — tour_ops.dropoff 가 있을 때만 */
    showDropoff?: boolean;
}> = ({ reservation, ops, fleet, guides, ready, onOps, onReservation, compact, hideGuide, showDropoff }) => {
    const [state, setState] = useState<SaveState>('');
    const [pickup, setPickup] = useState(ops?.pickupAt || '');
    const [flight, setFlight] = useState(ops?.flightNo || '');
    const [note, setNote] = useState(ops?.note || '');
    const [dropoff, setDropoff] = useState(ops?.dropoff || '');
    useEffect(() => { setPickup(ops?.pickupAt || ''); setFlight(ops?.flightNo || ''); setNote(ops?.note || ''); setDropoff(ops?.dropoff || ''); }, [ops?.pickupAt, ops?.flightNo, ops?.note, ops?.dropoff]);

    const run = async (job: () => Promise<void>) => {
        setState('saving');
        try { await job(); setState('saved'); }
        catch (e: any) { setState('error'); alert('저장하지 못했습니다: ' + (e?.message || e)); }
    };

    /**
     * 예전 칸 contractData.vehicle(가이드 인쇄본이 읽음)을 지금 배정과 똑같이 맞춘다 — 고른 차량 · 기사의 값 그대로,
     * 「배정 안 함」이면 빈 값. 최신 예약을 다시 읽어 그 칸만 바꾼다(고객이 낸 계약서 내용을 덮지 않게).
     * 최신 예약을 못 읽으면 맞추지 않는다(오래된 복사본으로 덮어쓰지 않게).
     */
    const syncLegacyVehicle = async (vehicleId: string, driverId: string) => {
        const v = fleet.vehicles.find((x) => x.id === vehicleId);
        const d = fleet.drivers.find((x) => x.id === driverId);
        const fresh: any = await api.reservations.get(reservation.id);
        if (!fresh || typeof fresh !== 'object' || !fresh.id) throw new Error('예약을 다시 읽지 못해 인쇄용 차량 칸은 맞추지 못했습니다.');
        const base = fresh.contractData && typeof fresh.contractData === 'object' ? fresh.contractData : {};
        const vehicle = { type: v ? vehicleLabel(v) : '', phone: d ? (d.phone || '') : '', driver: d ? driverLabel(d) : '' };
        const contractData = { ...base, vehicle };
        await api.reservations.update(reservation.id, { contractData });
        onReservation({ contractData });
    };

    const saveOps = (patch: TourOpsPatch, syncVehicle = false) => run(async () => {
        const saved = await saveTourOps(reservation.id, patch);
        onOps(saved);
        if (syncVehicle) await syncLegacyVehicle(saved.vehicleId, saved.driverId);
    });

    const pickGuide = (id: string) => run(async () => {
        const g = guides.find((x) => x.id === id);
        const assignedGuide = g ? {
            id: g.id, name: g.name, image: g.image || '', introduction: g.introduction || g.bio || '',
            phone: g.phone || '', kakaoId: g.kakaoId || '', languages: parseArr(g.languages), specialties: parseArr(g.specialties),
        } : null;
        await api.reservations.update(reservation.id, { assignedGuide });
        onReservation({ assignedGuide });
    });

    const g = reservation.assignedGuide;
    const legacyGuide = g && !g.id && g.name ? g : null;
    const legacyVehicle = !ops?.vehicleId && !ops?.driverId && (reservation.contractData?.vehicle?.type || reservation.contractData?.vehicle?.phone)
        ? reservation.contractData.vehicle : null;
    const arrival = reservation.contractData?.arrival || {};
    const arrivalText = [arrival.date, arrival.time, arrival.flight].filter(Boolean).join(' ');
    const disabled = !ready;
    // 가이드 신청(/guide-apply)으로 들어온 사람(pending)은 고르지 않음 — 예약 상세의 가이드 고르기와 같은 규칙
    const activeGuides = guides.filter((x) => (x.status !== 'pending' && x.status !== 'inactive') || x.id === g?.id);
    // 배정된 가이드가 가이드 겸 기사면 차량(차종 · 사진)을 아래에 보여 줌
    const pickedProfile = g?.id ? guideProfileOf(guides.find((x) => x.id === g.id)) : null;
    const pickedCar = pickedProfile?.guideRole === 'guide_driver' ? pickedProfile : null;

    return (
        <div className={`ops-fields${compact ? ' compact' : ''}`}>
            {!hideGuide && <label className="ops-f">
                <span>가이드</span>
                <select className="select" value={g?.id || (legacyGuide ? '__legacy__' : '')} onChange={(e) => e.target.value !== '__legacy__' && pickGuide(e.target.value)}>
                    <option value="">배정 안 함</option>
                    {legacyGuide && <option value="__legacy__">직접 적은 가이드: {legacyGuide.name}</option>}
                    {activeGuides.map((x) => {
                        const tag = guideTagKo(guideProfileOf(x));
                        return <option key={x.id} value={x.id}>{x.name}{tag ? ` · ${tag}` : ''}{x.phone ? ` · ${x.phone}` : ''}</option>;
                    })}
                </select>
            </label>}
            <label className="ops-f">
                <span>차량</span>
                <select className="select" disabled={disabled} value={fleet.vehicles.some((v) => v.id === ops?.vehicleId) ? ops!.vehicleId : ''} onChange={(e) => saveOps({ vehicleId: e.target.value }, true)}>
                    <option value="">배정 안 함</option>
                    {fleet.vehicles.filter((v) => !v.hidden || v.id === ops?.vehicleId).map((v) => (
                        <option key={v.id} value={v.id}>{vehicleLabel(v)}{v.seats ? ` · ${v.seats}석` : ''}</option>
                    ))}
                </select>
            </label>
            <label className="ops-f">
                <span>기사</span>
                <select className="select" disabled={disabled} value={fleet.drivers.some((d) => d.id === ops?.driverId) ? ops!.driverId : ''} onChange={(e) => saveOps({ driverId: e.target.value }, true)}>
                    <option value="">배정 안 함</option>
                    {fleet.drivers.filter((d) => !d.hidden || d.id === ops?.driverId).map((d) => (
                        <option key={d.id} value={d.id}>{driverLabel(d)}{d.phone ? ` · ${d.phone}` : ''}</option>
                    ))}
                </select>
            </label>
            <label className="ops-f">
                <span>공항 픽업</span>
                <input className="inp" type="datetime-local" disabled={disabled} value={pickup}
                    onChange={(e) => setPickup(e.target.value)}
                    onBlur={() => pickup !== (ops?.pickupAt || '') && saveOps({ pickupAt: pickup })} />
            </label>
            <label className="ops-f">
                <span>편명</span>
                <input className="inp" disabled={disabled} value={flight} placeholder={arrival.flight || '예: OM502'}
                    onChange={(e) => setFlight(e.target.value)}
                    onBlur={() => flight !== (ops?.flightNo || '') && saveOps({ flightNo: flight })} />
            </label>
            {showDropoff && (
                <label className="ops-f">
                    <span>샌딩 장소</span>
                    <input className="inp" disabled={disabled} value={dropoff} placeholder="예: 칭기즈칸 공항, 호텔 이름"
                        onChange={(e) => setDropoff(e.target.value)}
                        onBlur={() => dropoff !== (ops?.dropoff || '') && saveOps({ dropoff })} />
                </label>
            )}
            {!compact && (
                <label className="ops-f ops-f-wide">
                    <span>현장 메모</span>
                    <input className="inp" disabled={disabled} value={note} placeholder="차량 · 기사에게 전할 내용(관리자만 봄)"
                        onChange={(e) => setNote(e.target.value)}
                        onBlur={() => note !== (ops?.note || '') && saveOps({ note })} />
                </label>
            )}
            <div className="ops-f-meta">
                {state === 'saving' && <span className="cell-muted">저장 중…</span>}
                {state === 'saved' && <span className="ops-saved">저장됨</span>}
                {state === 'error' && <span className="ops-err">저장 실패</span>}
                {arrivalText && !ops?.pickupAt && <span className="cell-muted">계약서 도착편: {arrivalText}</span>}
                {legacyVehicle && <span className="cell-muted">예전 입력 차량: {[legacyVehicle.type, legacyVehicle.phone].filter(Boolean).join(' · ')}</span>}
                {pickedCar && (
                    <span className="cell-muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        가이드 차량: {vehicleTextKo(pickedCar)}
                        {pickedCar.vehiclePhotos.slice(0, 2).map((url) => (
                            <a key={url} href={url} target="_blank" rel="noopener noreferrer" title="차량 사진 크게 보기">
                                <img src={url} alt="가이드 차량" loading="lazy" style={{ width: 40, height: 30, borderRadius: 4, objectFit: 'cover', display: 'block' }} />
                            </a>
                        ))}
                    </span>
                )}
            </div>
        </div>
    );
};
