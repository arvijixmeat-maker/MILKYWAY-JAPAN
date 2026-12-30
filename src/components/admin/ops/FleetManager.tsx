import React, { useState } from 'react';
import { BoxButton, IconButton, TextField } from '../seed/ui';
import { s } from '../seed/style';
import {
    driverLabel, newFleetId, saveFleetItem, vehicleLabel,
    type OpsDriver, type OpsFleet, type OpsVehicle,
} from './opsData';

/**
 * 차량 · 기사 목록 — 날짜별 배정표에서 고르는 목록. settings `private_ops_fleet`(관리자만 읽음)에 저장.
 * 숨김 = 고르기에서만 빠짐(이미 배정한 예약은 그대로). 지워도 예약에 남은 배정은 「이름 없는 차량」으로 보이지 않게
 * 날짜별 배정표가 빈 칸으로 보여 준다.
 */
export const FleetManager: React.FC<{ fleet: OpsFleet; onChange: (fleet: OpsFleet) => void; usage: Map<string, number>; onAssign: () => void }> = ({ fleet, onChange, usage, onAssign }) => {
    const [editV, setEditV] = useState<OpsVehicle | null>(null);
    const [editD, setEditD] = useState<OpsDriver | null>(null);
    const [busy, setBusy] = useState(false);

    const run = async (job: () => Promise<OpsFleet>) => {
        setBusy(true);
        try { onChange(await job()); return true; }
        catch (e: any) { alert('저장하지 못했어요: ' + (e?.message || e)); return false; }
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
        const msg = n > 0 ? `「${label}」을(를) 지울까요? 배정된 예약 ${n}건에서는 빈 칸으로 바뀌어요. 고르기에서만 빼려면 숨기기를 써 주세요.` : `「${label}」을(를) 지울까요?`;
        if (!window.confirm(msg)) return;
        if (kind === 'vehicles') run(() => saveFleetItem('vehicles', { id, remove: true }));
        else run(() => saveFleetItem('drivers', { id, remove: true }));
    };

    const newV = !!editV && !fleet.vehicles.some((v) => v.id === editV.id);
    const newD = !!editD && !fleet.drivers.some((d) => d.id === editD.id);
    const addV = () => setEditV({ id: newFleetId('v'), type: '', plate: '', memo: '' });
    const addD = () => setEditD({ id: newFleetId('d'), name: '', phone: '', memo: '' });
    const vForm = editV && <VehicleForm value={editV} onChange={setEditV} onSave={saveV} onCancel={() => setEditV(null)} busy={busy} />;
    const dForm = editD && <DriverForm value={editD} onChange={setEditD} onSave={saveD} onCancel={() => setEditD(null)} busy={busy} />;

    return (
        <>
            <div className="sdx-row">
                <section className="sdx-panel" style={{ flex: '1 1 340px', gap: 20 }}>
                    <div style={s('min-height:28px;display:flex;align-items:center;justify-content:space-between;gap:8px')}>
                        <h2 style={s('font-size:18px;font-weight:bold;line-height:135%')}>차량 <span className="num">{fleet.vehicles.length}</span>대</h2>
                        {fleet.vehicles.length > 0 && !newV && <BoxButton variant="secondary" disabled={busy} onClick={addV}>차량 추가하기</BoxButton>}
                    </div>
                    {newV && vForm}
                    {fleet.vehicles.length === 0 && !newV && (
                        <div className="sdx-stay-blank">
                            <VanArt />
                            <div><b>등록한 차량이 없어요</b><p>차종 이름은 자유롭게 적어주세요<br />예: 푸르공, 랜드크루저 76</p></div>
                            <BoxButton variant="primary" disabled={busy} onClick={addV}>차량 추가하기</BoxButton>
                        </div>
                    )}
                    {fleet.vehicles.length > 0 && (
                        <ul className="sdx-fleet">
                            {fleet.vehicles.map((v) => editV?.id === v.id ? <li key={v.id}>{vForm}</li> : (
                                <FleetItem
                                    key={v.id} name={vehicleLabel(v)} hidden={!!v.hidden} busy={busy}
                                    info={[v.seats ? `${v.seats}석` : '', v.memo, (usage.get(v.id) || 0) > 0 ? `배정 ${usage.get(v.id)}건` : '']}
                                    onEdit={() => setEditV({ ...v })} onToggle={() => run(() => saveFleetItem('vehicles', { ...v, hidden: !v.hidden }))} onDelete={() => removeItem('vehicles', v.id, vehicleLabel(v))}
                                />
                            ))}
                        </ul>
                    )}
                </section>
                <section className="sdx-panel" style={{ flex: '1 1 340px', gap: 20 }}>
                    <div style={s('min-height:28px;display:flex;align-items:center;justify-content:space-between;gap:8px')}>
                        <h2 style={s('font-size:18px;font-weight:bold;line-height:135%')}>기사 <span className="num">{fleet.drivers.length}</span>명</h2>
                        {fleet.drivers.length > 0 && !newD && <BoxButton variant="secondary" disabled={busy} onClick={addD}>기사 추가하기</BoxButton>}
                    </div>
                    {newD && dForm}
                    {fleet.drivers.length === 0 && !newD && (
                        <div className="sdx-stay-blank">
                            <DriverArt />
                            <div><b>등록한 기사가 없어요</b><p>기사 전화번호는 관리자만 볼 수 있어요</p></div>
                            <BoxButton variant="secondary" disabled={busy} onClick={addD}>기사 추가하기</BoxButton>
                        </div>
                    )}
                    {fleet.drivers.length > 0 && (
                        <ul className="sdx-fleet">
                            {fleet.drivers.map((d) => editD?.id === d.id ? <li key={d.id}>{dForm}</li> : (
                                <FleetItem
                                    key={d.id} name={driverLabel(d)} hidden={!!d.hidden} busy={busy}
                                    info={[d.phone, d.memo, (usage.get(d.id) || 0) > 0 ? `배정 ${usage.get(d.id)}건` : '']}
                                    onEdit={() => setEditD({ ...d })} onToggle={() => run(() => saveFleetItem('drivers', { ...d, hidden: !d.hidden }))} onDelete={() => removeItem('drivers', d.id, driverLabel(d))}
                                />
                            ))}
                        </ul>
                    )}
                </section>
            </div>
            <p style={s('font-size:14px;line-height:150%;color:(gray-700)')}>등록한 차량과 기사는 <button type="button" className="sdx-inline" onClick={onAssign}>날짜별 배정</button>에서 고를 수 있어요</p>
        </>
    );
};

const FleetItem: React.FC<{ name: string; info: (string | undefined)[]; hidden: boolean; busy: boolean; onEdit: () => void; onToggle: () => void; onDelete: () => void }> = ({ name, info, hidden, busy, onEdit, onToggle, onDelete }) => (
    <li>
        <div style={{ ...s('flex:1;min-width:0'), opacity: hidden ? .55 : undefined }}>
            <b style={s('display:block;font-size:15px;line-height:135%')}>{name}</b>
            <span style={s('font-size:13px;line-height:150%;color:(gray-700)')}>{[...info, hidden ? '고르기에서 숨김' : ''].filter(Boolean).join(' · ') || '추가 정보 없음'}</span>
        </div>
        <IconButton plain icon="edit" label={`${name} 고치기`} disabled={busy} onClick={onEdit} />
        <IconButton plain icon={hidden ? 'eye' : 'eye-off'} label={hidden ? `${name} 다시 보이기` : `${name} 고르기에서 숨기기`} disabled={busy} onClick={onToggle} />
        <IconButton plain icon="trash" label={`${name} 지우기`} disabled={busy} onClick={onDelete} />
    </li>
);

const FormShell: React.FC<{ busy: boolean; onSave: () => void; onCancel: () => void; children: React.ReactNode }> = ({ busy, onSave, onCancel, children }) => (
    <form className="sdx-soft" style={{ flex: 1, minWidth: 0 }} onSubmit={(e) => { e.preventDefault(); onSave(); }}>
        {children}
        <div style={s('display:flex;justify-content:flex-end;gap:8px')}>
            <BoxButton variant="white" disabled={busy} onClick={onCancel}>취소</BoxButton>
            <BoxButton variant="primary" disabled={busy} onClick={onSave}>{busy ? '저장하는 중' : '저장하기'}</BoxButton>
        </div>
    </form>
);

const VehicleForm: React.FC<{ value: OpsVehicle; onChange: (v: OpsVehicle) => void; onSave: () => void; onCancel: () => void; busy: boolean }> = ({ value, onChange, ...rest }) => (
    <FormShell {...rest}>
        <div className="sdx-fields">
            <TextField label="차종" autoFocus value={value.type} placeholder="예: 푸르공" onChange={(e) => onChange({ ...value, type: e.target.value })} />
            <TextField label="차량 번호" value={value.plate} placeholder="예: 12-34 УБА" onChange={(e) => onChange({ ...value, plate: e.target.value })} />
            <TextField label="좌석 수" type="number" min={0} value={value.seats ?? ''} onChange={(e) => onChange({ ...value, seats: e.target.value === '' ? undefined : Math.max(0, parseInt(e.target.value) || 0) })} />
        </div>
        <TextField label="메모" value={value.memo || ''} placeholder="예: 소속 회사, 짐칸" onChange={(e) => onChange({ ...value, memo: e.target.value })} />
    </FormShell>
);

const DriverForm: React.FC<{ value: OpsDriver; onChange: (v: OpsDriver) => void; onSave: () => void; onCancel: () => void; busy: boolean }> = ({ value, onChange, ...rest }) => (
    <FormShell {...rest}>
        <div className="sdx-fields">
            <TextField label="이름" autoFocus value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} />
            <TextField label="전화" type="tel" value={value.phone} placeholder="+976 ..." onChange={(e) => onChange({ ...value, phone: e.target.value })} />
        </div>
        <TextField label="메모" value={value.memo || ''} placeholder="예: 일본어 가능, 주로 고비" onChange={(e) => onChange({ ...value, memo: e.target.value })} />
    </FormShell>
);

/** 시안의 빈 화면 그림 */
const VanArt: React.FC = () => (
    <svg viewBox="0 0 220 110" aria-hidden="true" style={{ width: 200, height: 'auto', display: 'block' }}>
        <ellipse cx="110" cy="96" rx="92" ry="9" fill="#212124" opacity=".1" />
        <path d="M22 84V58c0-5 3-8 7-9l18-4 20-22c3-3 7-5 11-5h88c10 0 18 7 19 17l3 24c0 4 2 6 4 8v17c0 3-2 5-5 5H27c-3 0-5-2-5-5z" fill="#fff" stroke="#adb1ba" strokeWidth="2" />
        <path d="M57 46l16-18c2-2 4-3 7-3h24v21zM111 25h32v21h-32zM150 25h15c6 0 11 4 12 10l2 11h-29z" fill="#dcdee3" />
        <path d="M22 66h168v5H22z" fill="#36D1A7" />
        <circle cx="60" cy="86" r="14" fill="#212124" /><circle cx="60" cy="86" r="6" fill="#d1d3d8" />
        <circle cx="156" cy="86" r="14" fill="#212124" /><circle cx="156" cy="86" r="6" fill="#d1d3d8" />
    </svg>
);
const DriverArt: React.FC = () => (
    <svg viewBox="0 0 220 110" aria-hidden="true" style={{ width: 200, height: 'auto', display: 'block' }}>
        <ellipse cx="110" cy="100" rx="62" ry="7" fill="#212124" opacity=".1" />
        <path d="M66 100c0-24 18-38 44-38s44 14 44 38z" fill="#fff" stroke="#adb1ba" strokeWidth="2" />
        <path d="M98 62l12 14 12-14 5 2-17 24-17-24z" fill="#36D1A7" />
        <circle cx="110" cy="40" r="20" fill="#eaebee" stroke="#adb1ba" strokeWidth="2" />
        <path d="M88 36c0-14 9-24 22-24s22 10 22 24c-14-5-30-5-44 0z" fill="#212124" />
        <path d="M86 38c15-6 33-6 48 0l4 4c-18-4-38-4-56 0z" fill="#36D1A7" />
    </svg>
);
