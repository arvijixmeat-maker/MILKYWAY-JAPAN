import React, { useState } from 'react';
import { Eye, EyeOff, Pencil, Plus, Trash2, Truck, UserRound } from 'lucide-react';
import { Button, Card, EmptyState } from '../ui';
import {
    driverLabel, newFleetId, saveFleetItem, vehicleLabel,
    type OpsDriver, type OpsFleet, type OpsVehicle,
} from './opsData';

/**
 * 차량 · 기사 목록 — 날짜별 배정표에서 고르는 목록. settings `private_ops_fleet`(관리자만 읽음)에 저장.
 * 숨김 = 고르기에서만 빠짐(이미 배정한 예약은 그대로). 지워도 예약에 남은 배정은 「이름 없는 차량」으로 보이지 않게
 * 날짜별 배정표가 빈 칸으로 보여 준다.
 */
export const FleetManager: React.FC<{ fleet: OpsFleet; onChange: (fleet: OpsFleet) => void; usage: Map<string, number> }> = ({ fleet, onChange, usage }) => {
    const [editV, setEditV] = useState<OpsVehicle | null>(null);
    const [editD, setEditD] = useState<OpsDriver | null>(null);
    const [busy, setBusy] = useState(false);

    const run = async (job: () => Promise<OpsFleet>) => {
        setBusy(true);
        try { onChange(await job()); return true; }
        catch (e: any) { alert('저장하지 못했습니다: ' + (e?.message || e)); return false; }
        finally { setBusy(false); }
    };

    const saveV = async () => {
        if (!editV) return;
        if (!editV.type.trim() && !editV.plate.trim()) { alert('차종이나 차량 번호를 적어 주세요.'); return; }
        const item: OpsVehicle = { ...editV, type: editV.type.trim(), plate: editV.plate.trim(), memo: (editV.memo || '').trim() };
        if (await run(() => saveFleetItem('vehicles', item))) setEditV(null);
    };
    const saveD = async () => {
        if (!editD) return;
        if (!editD.name.trim()) { alert('기사 이름을 적어 주세요.'); return; }
        const item: OpsDriver = { ...editD, name: editD.name.trim(), phone: editD.phone.trim(), memo: (editD.memo || '').trim() };
        if (await run(() => saveFleetItem('drivers', item))) setEditD(null);
    };
    const removeItem = (kind: 'vehicles' | 'drivers', id: string, label: string) => {
        const n = usage.get(id) || 0;
        const msg = n > 0 ? `「${label}」을(를) 지울까요? 배정된 예약 ${n}건에서는 빈 칸으로 바뀝니다. 고르기에서만 빼려면 「숨기기」를 쓰세요.` : `「${label}」을(를) 지울까요?`;
        if (!window.confirm(msg)) return;
        if (kind === 'vehicles') run(() => saveFleetItem('vehicles', { id, remove: true }));
        else run(() => saveFleetItem('drivers', { id, remove: true }));
    };

    return (
        <div className="ops-fleet">
            <Card
                title={`차량 ${fleet.vehicles.length}대`}
                action={<Button size="sm" icon={<Plus />} disabled={busy} onClick={() => setEditV({ id: newFleetId('v'), type: '', plate: '', memo: '' })}>차량 추가</Button>}
            >
                {editV && !fleet.vehicles.some((v) => v.id === editV.id) && (
                    <VehicleForm value={editV} onChange={setEditV} onSave={saveV} onCancel={() => setEditV(null)} busy={busy} />
                )}
                {fleet.vehicles.length === 0 && !editV && <EmptyState small icon={<Truck strokeWidth={1.5} />}>등록한 차량이 없습니다.</EmptyState>}
                <ul className="ops-fleet-list">
                    {fleet.vehicles.map((v) => editV?.id === v.id ? (
                        <li key={v.id}><VehicleForm value={editV} onChange={setEditV} onSave={saveV} onCancel={() => setEditV(null)} busy={busy} /></li>
                    ) : (
                        <li key={v.id} className={v.hidden ? 'hidden-item' : ''}>
                            <div className="ops-fleet-main">
                                <b>{vehicleLabel(v)}</b>
                                <span className="cell-muted">{[v.seats ? `${v.seats}석` : '', v.memo, (usage.get(v.id) || 0) > 0 ? `배정 ${usage.get(v.id)}건` : '', v.hidden ? '숨김' : ''].filter(Boolean).join(' · ') || '—'}</span>
                            </div>
                            <FleetActions
                                hidden={!!v.hidden} busy={busy}
                                onEdit={() => setEditV({ ...v })}
                                onToggle={() => run(() => saveFleetItem('vehicles', { ...v, hidden: !v.hidden }))}
                                onDelete={() => removeItem('vehicles', v.id, vehicleLabel(v))}
                            />
                        </li>
                    ))}
                </ul>
            </Card>

            <Card
                title={`기사 ${fleet.drivers.length}명`}
                action={<Button size="sm" icon={<Plus />} disabled={busy} onClick={() => setEditD({ id: newFleetId('d'), name: '', phone: '', memo: '' })}>기사 추가</Button>}
            >
                {editD && !fleet.drivers.some((d) => d.id === editD.id) && (
                    <DriverForm value={editD} onChange={setEditD} onSave={saveD} onCancel={() => setEditD(null)} busy={busy} />
                )}
                {fleet.drivers.length === 0 && !editD && <EmptyState small icon={<UserRound strokeWidth={1.5} />}>등록한 기사가 없습니다.</EmptyState>}
                <ul className="ops-fleet-list">
                    {fleet.drivers.map((d) => editD?.id === d.id ? (
                        <li key={d.id}><DriverForm value={editD} onChange={setEditD} onSave={saveD} onCancel={() => setEditD(null)} busy={busy} /></li>
                    ) : (
                        <li key={d.id} className={d.hidden ? 'hidden-item' : ''}>
                            <div className="ops-fleet-main">
                                <b>{driverLabel(d)}</b>
                                <span className="cell-muted">{[d.phone, d.memo, (usage.get(d.id) || 0) > 0 ? `배정 ${usage.get(d.id)}건` : '', d.hidden ? '숨김' : ''].filter(Boolean).join(' · ') || '—'}</span>
                            </div>
                            <FleetActions
                                hidden={!!d.hidden} busy={busy}
                                onEdit={() => setEditD({ ...d })}
                                onToggle={() => run(() => saveFleetItem('drivers', { ...d, hidden: !d.hidden }))}
                                onDelete={() => removeItem('drivers', d.id, driverLabel(d))}
                            />
                        </li>
                    ))}
                </ul>
            </Card>
            <p className="cell-muted ops-fleet-hint">기사 전화번호는 관리자만 볼 수 있습니다. 차종 이름은 자유롭게 적어 주세요(예: 푸르공, 랜드크루저 76).</p>
        </div>
    );
};

const FleetActions: React.FC<{ hidden: boolean; busy: boolean; onEdit: () => void; onToggle: () => void; onDelete: () => void }> = ({ hidden, busy, onEdit, onToggle, onDelete }) => (
    <div className="ops-fleet-acts">
        <button type="button" className="act-btn" title="고치기" aria-label="고치기" disabled={busy} onClick={onEdit}><Pencil size={16} strokeWidth={1.5} /></button>
        <button type="button" className="act-btn" title={hidden ? '다시 보이기' : '고르기에서 숨기기'} aria-label={hidden ? '다시 보이기' : '숨기기'} disabled={busy} onClick={onToggle}>
            {hidden ? <Eye size={16} strokeWidth={1.5} /> : <EyeOff size={16} strokeWidth={1.5} />}
        </button>
        <button type="button" className="act-btn danger" title="지우기" aria-label="지우기" disabled={busy} onClick={onDelete}><Trash2 size={16} strokeWidth={1.5} /></button>
    </div>
);

const VehicleForm: React.FC<{ value: OpsVehicle; onChange: (v: OpsVehicle) => void; onSave: () => void; onCancel: () => void; busy: boolean }> = ({ value, onChange, onSave, onCancel, busy }) => (
    <div className="ops-fleet-form">
        <label className="ops-f"><span>차종</span><input className="inp" value={value.type} placeholder="예: 푸르공" onChange={(e) => onChange({ ...value, type: e.target.value })} /></label>
        <label className="ops-f"><span>차량 번호</span><input className="inp" value={value.plate} placeholder="예: 12-34 УБА" onChange={(e) => onChange({ ...value, plate: e.target.value })} /></label>
        <label className="ops-f"><span>좌석 수</span><input className="inp" type="number" min={0} value={value.seats ?? ''} onChange={(e) => onChange({ ...value, seats: e.target.value === '' ? undefined : Math.max(0, parseInt(e.target.value) || 0) })} /></label>
        <label className="ops-f ops-f-wide"><span>메모</span><input className="inp" value={value.memo || ''} placeholder="예: 소속 회사, 짐칸" onChange={(e) => onChange({ ...value, memo: e.target.value })} /></label>
        <div className="ops-fleet-form-acts">
            <Button size="sm" onClick={onCancel} disabled={busy}>취소</Button>
            <Button size="sm" variant="primary" onClick={onSave} disabled={busy}>{busy ? '저장 중…' : '저장'}</Button>
        </div>
    </div>
);

const DriverForm: React.FC<{ value: OpsDriver; onChange: (v: OpsDriver) => void; onSave: () => void; onCancel: () => void; busy: boolean }> = ({ value, onChange, onSave, onCancel, busy }) => (
    <div className="ops-fleet-form">
        <label className="ops-f"><span>이름</span><input className="inp" value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} /></label>
        <label className="ops-f"><span>전화</span><input className="inp" type="tel" value={value.phone} placeholder="+976 ..." onChange={(e) => onChange({ ...value, phone: e.target.value })} /></label>
        <label className="ops-f ops-f-wide"><span>메모</span><input className="inp" value={value.memo || ''} placeholder="예: 일본어 가능, 주로 고비" onChange={(e) => onChange({ ...value, memo: e.target.value })} /></label>
        <div className="ops-fleet-form-acts">
            <Button size="sm" onClick={onCancel} disabled={busy}>취소</Button>
            <Button size="sm" variant="primary" onClick={onSave} disabled={busy}>{busy ? '저장 중…' : '저장'}</Button>
        </div>
    </div>
);
