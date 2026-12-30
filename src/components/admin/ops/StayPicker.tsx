import React, { useEffect, useMemo, useState } from 'react';
import { BoxButton, Empty, IconButton, Sheet, TextField } from '../seed/ui';
import { SdIcon } from '../seed/icons';
import { s } from '../seed/style';
import { Chip, StayThumb } from './StayParts';
import {
    CONFIRMED, GRADES, MAILED, NOT_SENT, NO_REGION, REPLIED,
    defaultRooms, gradeLabel, isNamed, longDate, nameKey, occupancyNumber, occupancyValue, regionsOf, shortDate,
    type BookingStatus, type DailyAcc, type StayAcc, type StayOption, type StayReservation,
} from './stayData';

interface Draft { key: string; name: string; manual: boolean; grade: string; location: string; rooms: number; per: number; status: BookingStatus }

const draftOf = (acc: StayAcc, options: StayOption[], people: number): Draft => {
    const name = (acc.name || '').trim();
    const hit = name ? options.find((o) => nameKey(o.name) === nameKey(name)) : undefined;
    const base = defaultRooms(people, acc.type || '');
    return {
        key: hit?.key || '', name, manual: !!name && !hit, grade: acc.type || '', location: acc.location || '',
        rooms: acc.roomCount ?? base.rooms, per: occupancyNumber(acc.occupancy) || base.per, status: acc.bookingStatus || NOT_SENT,
    };
};

/**
 * 「n일차 숙소 고르기」 — 위에서 일차를 옮겨 가며 고르고, 저장하면 다음 빈 일차로 넘어간다.
 * 등급 · 지역은 예전 예약에서 같은 숙소에 넣은 값이 저절로 채워지고, 처음 쓰는 숙소만 등급을 한 번 묻는다.
 */
export const StayPicker: React.FC<{
    reservation: StayReservation;
    days: DailyAcc[];
    index: number;
    options: StayOption[];
    saving: boolean;
    onIndex: (index: number) => void;
    /** 저장까지 끝나면 true */
    onSave: (index: number, acc: StayAcc) => Promise<boolean>;
    onClose: () => void;
    /** 저장 안 한 내용이 있는지 — 페이지 이탈 경고용 */
    onTouched: (touched: boolean) => void;
}> = ({ reservation, days, index, options, saving, onIndex, onSave, onClose, onTouched }) => {
    const day = days[index];
    const acc = day?.accommodation || {};
    const people = Number(reservation.travelers) || 1;
    const [draft, setDraft] = useState<Draft>(() => draftOf(acc, options, people));
    const [start, setStart] = useState<Draft>(draft);
    const [q, setQ] = useState('');
    const [region, setRegion] = useState('전체');
    const [edit, setEdit] = useState(false);

    // 일차를 옮기면 그 일차의 저장값으로 다시 시작한다
    useEffect(() => {
        const d = draftOf(days[index]?.accommodation || {}, options, people);
        setDraft(d); setStart(d); setEdit(false); setQ(''); setRegion('전체');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [index]);

    const touched = JSON.stringify(draft) !== JSON.stringify(start);
    useEffect(() => { onTouched(touched); return () => onTouched(false); }, [touched]); // eslint-disable-line react-hooks/exhaustive-deps
    const leave = (go: () => void) => { if (!touched || window.confirm('고른 내용을 저장하지 않았어요. 그대로 나갈까요?')) go(); };

    const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
    /** 등급이 바뀌면 객실 기본값도 다시 — 직접 고친 값이 있으면 그대로 둔다 */
    const withGrade = (d: Draft, grade: string): Draft => {
        const was = defaultRooms(people, d.grade);
        if (d.rooms !== was.rooms || d.per !== was.per) return { ...d, grade };
        return { ...d, grade, ...defaultRooms(people, grade) };
    };
    const pick = (o: StayOption) => {
        if (!draft.manual && draft.key === o.key) { set({ key: '', name: '', grade: '', status: NOT_SENT }); setEdit(false); return; }
        // 처음 저장된 숙소를 다시 고르면 저장값으로 되돌린다
        if (start.key === o.key && !start.manual) { setDraft(start); setEdit(false); return; }
        setDraft((d) => ({
            ...d, key: o.key, name: o.name, manual: false, grade: o.grade,
            // 숙소가 바뀌면 지역 · 수배 상태는 새 숙소 것으로(예약 상세의 숙소 고르기와 같은 규칙)
            location: o.location || (start.name ? '' : d.location), status: NOT_SENT, ...defaultRooms(people, o.grade),
        }));
        setEdit(false);
    };

    const found = useMemo(() => {
        const n = q.trim().toLowerCase();
        return n ? options.filter((o) => `${o.name} ${o.region} ${o.address} ${o.location} ${o.hotel.name_local || ''}`.toLowerCase().includes(n)) : options;
    }, [options, q]);
    const regions = useMemo(() => regionsOf(found), [found]);
    const current = region !== '전체' && !regions.includes(region) ? '전체' : region;

    const named = !!draft.name.trim();
    const chosen = named && (!!draft.grade || draft.manual);
    /** 원래 있던 숙소를 빼는 저장 */
    const clearing = !named && !!start.name;
    const ready = clearing || (named && !!draft.grade);
    const nextIndex = (() => {
        const empty = (i: number) => i !== index && !isNamed(days[i]);
        const all = days.map((_, i) => i);
        return [...all.slice(index + 1), ...all.slice(0, index)].find(empty) ?? -1;
    })();

    const save = async () => {
        const opt = draft.manual ? undefined : options.find((o) => o.key === draft.key);
        const same = named && nameKey(start.name) === nameKey(draft.name);
        const h = opt?.hotel;
        const next: StayAcc = clearing ? { location: acc.location } : {
            // 같은 숙소면 사진 · 설명 등 저장된 값을 두고, 바뀌면 호텔 마스터 것으로 바꾼다(예약 상세 · 확정 일정표가 씀)
            ...(same ? acc : {}),
            ...(h && (!same || !acc.images?.length) ? {
                id: h.id, images: Array.isArray(h.images) ? h.images : [], description: h.description || '',
                ...(Array.isArray(h.amenities) && h.amenities.length ? { facilities: h.amenities } : {}),
            } : {}),
            name: same ? acc.name : draft.name.trim(), type: draft.grade, location: draft.location.trim(),
            roomCount: draft.rooms, occupancy: draft.per ? occupancyValue(draft.per) : undefined, bookingStatus: draft.status,
        };
        if (!(await onSave(index, next))) return;
        onTouched(false);
        if (!clearing && nextIndex >= 0) onIndex(nextIndex); else onClose();
    };

    const gradeChips = GRADES.map((g) => <Chip key={g} on={draft.grade === g} onClick={() => setDraft((d) => withGrade(d, g))}>{gradeLabel(g)}</Chip>);
    const perMax = Math.min(6, Math.max(4, draft.per, people >= 5 ? 6 : 4));
    const inProgress = draft.status === MAILED || draft.status === REPLIED;

    const footer = (
        <div className="sdx-stay-foot">
            {!named && !draft.manual && <p className="sdx-stay-hint">{clearing ? '저장하면 이 일차의 숙소가 비워져요' : '숙소를 고르면 등급과 객실이 자동으로 채워져요'}</p>}
            {chosen && (
                <div className="sdx-stay-chosen">
                    <div style={s('flex:1;min-width:0')}>
                        <b className="num" style={s('font-size:15px;line-height:135%')}>{draft.name}</b>
                        <div style={s('font-size:14px;line-height:150%')}>
                            {gradeLabel(draft.grade) || '등급 미정'} · <span className="num">{draft.rooms}</span>실 · {draft.per}인 1실 <span style={s('font-size:13px;color:(gray-700)')}>손님 {people}명 기준</span>
                        </div>
                    </div>
                    <BoxButton variant="white" aria-expanded={edit} onClick={() => setEdit((v) => !v)}>{edit ? '접기' : '바꾸기'}</BoxButton>
                </div>
            )}
            {chosen && edit && (
                <div style={s('display:flex;flex-direction:column;gap:10px')}>
                    <div className="sdx-stay-line"><span>등급</span><div role="group" aria-label="등급">{gradeChips}</div></div>
                    <div className="sdx-stay-line"><span>객실</span><div>
                        <IconButton icon="minus" label="객실 줄이기" disabled={draft.rooms <= 1} onClick={() => set({ rooms: Math.max(1, draft.rooms - 1) })} />
                        <b className="num" style={s('min-width:20px;text-align:center;font-size:16px')}>{draft.rooms}</b>
                        <IconButton icon="plus" label="객실 늘리기" onClick={() => set({ rooms: draft.rooms + 1 })} />
                    </div></div>
                    <div className="sdx-stay-line"><span>1실 인원</span><div role="group" aria-label="1실 인원">
                        {Array.from({ length: perMax }, (_, i) => i + 1).map((n) => <Chip key={n} on={draft.per === n} onClick={() => set({ per: n })}>{n}인 1실</Chip>)}
                    </div></div>
                    <div className="sdx-stay-line"><span>지역</span><TextField aria-label="지역" placeholder="예: Terelj" style={{ flex: 1 }} value={draft.location} onChange={(e) => set({ location: e.target.value })} /></div>
                </div>
            )}
            {named && (
                <div className="sdx-stay-line"><span>수배 상태</span><div role="group" aria-label="수배 상태">
                    <Chip on={draft.status === NOT_SENT} onClick={() => set({ status: NOT_SENT })}>미발송</Chip>
                    <Chip on={inProgress} onClick={() => { if (!inProgress) set({ status: MAILED }); }}>수배 중</Chip>
                    <Chip on={draft.status === CONFIRMED} onClick={() => set({ status: CONFIRMED })}>확정</Chip>
                </div></div>
            )}
            {named && inProgress && (
                <div className="sdx-stay-line"><span>어디까지</span><div role="group" aria-label="수배가 어디까지 됐는지">
                    <Chip on={draft.status === MAILED} onClick={() => set({ status: MAILED })}>메일 발송됨</Chip>
                    <Chip on={draft.status === REPLIED} onClick={() => set({ status: REPLIED })}>회신 수신</Chip>
                </div></div>
            )}
            <div style={s('display:flex;justify-content:flex-end;gap:10px')}>
                <BoxButton disabled={saving} onClick={() => leave(onClose)}>취소</BoxButton>
                <BoxButton variant="primary" disabled={!ready || saving} onClick={save}>
                    {saving ? '저장하는 중' : clearing ? '숙소 비우기' : nextIndex >= 0 ? `저장하고 ${days[nextIndex].day}일차로` : '저장하기'}
                </BoxButton>
            </div>
        </div>
    );

    return (
        <Sheet
            title={`${day.day}일차 숙소 고르기`} width={600} locked={saving} onClose={() => leave(onClose)} footer={footer}
            description={[longDate(day.date), reservation.customerName, `${people}명`].filter(Boolean).join(' · ')}
        >
            <div className="sdx-stay-body">
                <div className="sdx-stay-days">
                    {days.map((d, i) => (
                        <button key={i} type="button" aria-pressed={i === index} onClick={() => i !== index && leave(() => onIndex(i))}>
                            <span><b>{d.day}일차</b>{isNamed(d) && <SdIcon name="check" size={16} />}</span>
                            <small className="num">{shortDate(d.date)}</small>
                        </button>
                    ))}
                </div>
                {draft.manual ? (
                    <div style={s('margin-top:16px;display:flex;flex-direction:column;gap:14px')}>
                        <div style={s('display:flex;align-items:flex-end;gap:8px')}>
                            <TextField label="숙소 이름" placeholder="목록에 없는 숙소 이름" style={{ flex: 1 }} value={draft.name} onChange={(e) => set({ name: e.target.value })} />
                            <BoxButton onClick={() => set({ manual: false, key: '', name: '', grade: '', status: NOT_SENT })}>목록에서 고르기</BoxButton>
                        </div>
                        <TextField label="지역" placeholder="예: Terelj" value={draft.location} onChange={(e) => set({ location: e.target.value })} />
                        <div>
                            <span className="sdx-label">등급</span>
                            <div role="group" aria-label="등급" style={s('display:flex;flex-wrap:wrap;gap:6px')}>{gradeChips}</div>
                        </div>
                    </div>
                ) : (
                    <>
                        <div style={s('margin-top:16px;display:flex;align-items:center;gap:8px')}>
                            <TextField type="search" aria-label="숙소 이름이나 지역 검색" placeholder="숙소 이름이나 지역 검색" style={{ flex: 1 }} value={q} onChange={(e) => setQ(e.target.value)} />
                            <BoxButton onClick={() => { set({ manual: true, key: '', name: '', grade: '', status: NOT_SENT }); setEdit(false); }}>직접 적기</BoxButton>
                        </div>
                        <div role="group" aria-label="지역" style={s('margin-top:10px;display:flex;flex-wrap:wrap;gap:6px')}>
                            {['전체', ...regions].map((r) => (
                                <Chip key={r} on={current === r} onClick={() => setRegion(r)}>{r} <b className="num">{r === '전체' ? found.length : found.filter((o) => o.region === r).length}</b></Chip>
                            ))}
                        </div>
                        <div className="sdx-stay-list">
                            {found.length === 0 && <Empty>{options.length === 0 ? '등록된 숙소가 없어요. 호텔 마스터에서 먼저 추가하거나 직접 적어 주세요' : '찾는 숙소가 없어요. 직접 적기로 넣을 수 있어요'}</Empty>}
                            {regions.filter((r) => current === '전체' || r === current).map((r) => (
                                <section key={r} aria-label={`${r} 숙소`} style={{ marginTop: 14 }}>
                                    <h2 style={s('padding:0 10px;font-size:15px;font-weight:bold;line-height:135%')}>{r}</h2>
                                    <ul style={s('margin:2px 0 0;padding:0;list-style:none')}>
                                        {found.filter((o) => o.region === r).map((o) => {
                                            const on = draft.key === o.key;
                                            const grade = on ? draft.grade : o.grade;
                                            return (
                                                <li key={o.key} className={`sdx-stay-item${on ? ' on' : ''}`}>
                                                    <div style={s('display:flex;align-items:center;gap:14px')}>
                                                        <StayThumb src={o.image} />
                                                        <div style={s('flex:1;min-width:0')}>
                                                            <b className="num" style={s('font-size:15px;line-height:135%')}>{o.name}</b>
                                                            <div style={s('font-size:13px;line-height:150%;color:(gray-700)')}>
                                                                {grade ? <b style={s('color:(gray-900)')}>{gradeLabel(grade)}</b> : <b>등급 미등록</b>} · {o.address || o.location || (r === NO_REGION ? '주소 미등록' : r)}
                                                            </div>
                                                        </div>
                                                        <button type="button" className="sdx-stay-pick" aria-pressed={on} onClick={() => pick(o)}>{on ? '선택됨' : '선택'}</button>
                                                    </div>
                                                    {on && !draft.grade && (
                                                        <div className="sdx-stay-ask">
                                                            <span><b>등급을 한 번만 골라주세요.</b> 다음부터는 자동으로 채워져요</span>
                                                            <div role="group" aria-label="등급" style={s('display:flex;flex-wrap:wrap;gap:6px')}>{gradeChips}</div>
                                                        </div>
                                                    )}
                                                </li>
                                            );
                                        })}
                                    </ul>
                                </section>
                            ))}
                        </div>
                    </>
                )}
            </div>
        </Sheet>
    );
};
