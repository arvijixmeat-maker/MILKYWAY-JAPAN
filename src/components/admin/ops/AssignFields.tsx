import React, { useEffect, useRef, useState } from 'react';
import { api } from '../../../lib/api';
import { guideProfileOf, guideTagKo, vehicleTextKo } from '../../../lib/guideProfile';
import {
    driverLabel, saveTourOps, vehicleLabel,
    type OpsFleet, type TourOps, type TourOpsPatch,
} from './opsData';
import { parseFlight } from './stayData';
import { SelectBox, TextField } from '../seed/ui';
import { s } from '../seed/style';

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
 * 저장된 값에서 시작하는 입력칸. 다른 칸의 저장이 끝나면서 값이 다시 와도, 적고 있던 글자는 지우지 않는다
 * — 저장된 값이 바뀌었고 아직 손대지 않은 칸만 새 값으로 바꾼다.
 */
const useServerText = (saved: string) => {
    const [text, setText] = useState(saved);
    const last = useRef(saved);
    useEffect(() => {
        const before = last.current;
        last.current = saved;
        setText((cur) => (cur === before ? saved : cur));
    }, [saved]);
    return [text, setText] as const;
};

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
    /** 날짜별 배정 카드 안 — 현장 메모 칸을 뺀다 */
    compact?: boolean;
}> = ({ reservation, ops, fleet, guides, ready, onOps, onReservation, compact }) => {
    const [state, setState] = useState<SaveState>('');
    const [pickup, setPickup] = useServerText(ops?.pickupAt || '');
    const [flight, setFlight] = useServerText(ops?.flightNo || '');
    const [note, setNote] = useServerText(ops?.note || '');

    // 칸을 잇달아 고쳐도 누른 순서대로 하나씩 저장 — 먼저 보낸 답이 늦게 와서 새 값을 되돌리지 않게
    const queue = useRef<Promise<unknown>>(Promise.resolve());
    const run = async (job: () => Promise<void>) => {
        setState('saving');
        const turn = queue.current.then(job);
        queue.current = turn.catch(() => undefined);
        try { await turn; setState('saved'); }
        catch (e: any) { setState('error'); alert('저장하지 못했어요: ' + (e?.message || e)); }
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
    // 편명만 짧게 — 「MIATモンゴル航空 OM502(成田→…)」 → OM502
    const arrivalText = [String(arrival.date || '').replace(/-/g, '.'), arrival.time, parseFlight(arrival).code || arrival.flight].filter(Boolean).join(' ');
    const disabled = !ready;
    // 가이드 신청(/guide-apply)으로 들어온 사람(pending)은 고르지 않음 — 예약 상세의 가이드 고르기와 같은 규칙
    const activeGuides = guides.filter((x) => (x.status !== 'pending' && x.status !== 'inactive') || x.id === g?.id);
    // 배정된 가이드가 가이드 겸 기사면 차량(차종 · 사진)을 아래에 보여 줌
    const pickedProfile = g?.id ? guideProfileOf(guides.find((x) => x.id === g.id)) : null;
    const pickedCar = pickedProfile?.guideRole === 'guide_driver' ? pickedProfile : null;

    const meta = [
        state === 'saving' && '저장하는 중이에요',
        state === 'saved' && '저장했어요',
        state === 'error' && '저장하지 못했어요',
        arrivalText && !ops?.pickupAt && `계약서 도착편은 ${arrivalText}${/[013678]$/.test(arrivalText) ? '이에요' : /[2459]$/.test(arrivalText) ? '예요' : ' 이렇게 적혀 있어요'}`,
        legacyVehicle && `예전에 적은 차량: ${[legacyVehicle.type, legacyVehicle.phone].filter(Boolean).join(' · ')}`,
    ].filter(Boolean) as string[];

    return (
        <>
            <div className="sdx-fields">
                <SelectBox label="가이드" value={g?.id || (legacyGuide ? '__legacy__' : '')} onValue={(v) => v !== '__legacy__' && pickGuide(v)}>
                    <option value="">배정 안 함</option>
                    {legacyGuide && <option value="__legacy__">직접 적은 가이드: {legacyGuide.name}</option>}
                    {activeGuides.map((x) => {
                        const tag = guideTagKo(guideProfileOf(x));
                        return <option key={x.id} value={x.id}>{x.name}{tag ? ` · ${tag}` : ''}{x.phone ? ` · ${x.phone}` : ''}</option>;
                    })}
                </SelectBox>
                <SelectBox label="차량" disabled={disabled} value={fleet.vehicles.some((v) => v.id === ops?.vehicleId) ? ops!.vehicleId : ''} onValue={(v) => saveOps({ vehicleId: v }, true)}>
                    <option value="">배정 안 함</option>
                    {fleet.vehicles.filter((v) => !v.hidden || v.id === ops?.vehicleId).map((v) => (
                        <option key={v.id} value={v.id}>{vehicleLabel(v)}{v.seats ? ` · ${v.seats}석` : ''}</option>
                    ))}
                </SelectBox>
                <SelectBox label="기사" disabled={disabled} value={fleet.drivers.some((d) => d.id === ops?.driverId) ? ops!.driverId : ''} onValue={(v) => saveOps({ driverId: v }, true)}>
                    <option value="">배정 안 함</option>
                    {fleet.drivers.filter((d) => !d.hidden || d.id === ops?.driverId).map((d) => (
                        <option key={d.id} value={d.id}>{driverLabel(d)}{d.phone ? ` · ${d.phone}` : ''}</option>
                    ))}
                </SelectBox>
            </div>
            <div className="sdx-fields">
                <TextField
                    label="공항 픽업" type="datetime-local" className={`sdx-dt${pickup ? '' : ' is-blank'}`} disabled={disabled} value={pickup}
                    onChange={(e) => setPickup(e.target.value)} onBlur={() => pickup !== (ops?.pickupAt || '') && saveOps({ pickupAt: pickup })}
                />
                <TextField
                    label="편명" disabled={disabled} value={flight} placeholder={arrival.flight || '예: OM502'}
                    onChange={(e) => setFlight(e.target.value)} onBlur={() => flight !== (ops?.flightNo || '') && saveOps({ flightNo: flight })}
                />
            </div>
            {(meta.length > 0 || pickedCar) && (
                <div aria-live="polite" style={s('margin-top:-4px;display:flex;flex-direction:column;gap:4px;font-size:13px;line-height:150%;color:(gray-700)')}>
                    {meta.map((m) => <p key={m} style={m.startsWith('저장하지') ? s('color:(red-700);font-weight:bold') : undefined}>{m}</p>)}
                    {pickedCar && (
                        <p style={s('display:flex;flex-wrap:wrap;align-items:center;gap:6px')}>
                            가이드 차량은 {vehicleTextKo(pickedCar)}
                            {pickedCar.vehiclePhotos.slice(0, 2).map((url) => (
                                <a key={url} href={url} target="_blank" rel="noopener noreferrer" title="차량 사진 크게 보기">
                                    <img src={url} alt="가이드 차량" loading="lazy" style={{ width: 40, height: 30, borderRadius: 6, objectFit: 'cover', display: 'block' }} />
                                </a>
                            ))}
                        </p>
                    )}
                </div>
            )}
            {!compact && (
                <TextField
                    label="현장 메모" disabled={disabled} value={note} placeholder="차량·기사에게 전할 내용 (관리자만 보여요)"
                    onChange={(e) => setNote(e.target.value)} onBlur={() => note !== (ops?.note || '') && saveOps({ note })}
                />
            )}
        </>
    );
};
