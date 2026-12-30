import React, { useState } from 'react';
import { BoxButton, IconButton, Panel, Pill, Sheet, TextField } from '../seed/ui';
import { GerArt } from '../seed/art';
import { SdIcon, type SdIconName } from '../seed/icons';
import { s } from '../seed/style';
import { AssignFields, type OpsGuide } from './AssignFields';
import { Segments, StayPill, StayThumb } from './StayParts';
import type { OpsFleet, TourOps } from './opsData';
import {
    gradeLabel, isConfirmed, isNamed, nameKey, nightsOf, nightsText, occupancyLabel, parseFlight, periodText, productOf, shortDate, summaryOf,
    type DailyAcc, type Flight, type StayOption, type StayReservation, type Traveler,
} from './stayData';

const genderKo = (g?: string) => (g === '男性' || g === 'male' ? '남성' : g === '女性' || g === 'female' ? '여성' : g || '');

const FlightCard: React.FC<{ icon: SdIconName; title: string; flight?: Flight }> = ({ icon, title, flight }) => {
    const f = parseFlight(flight);
    const [, m, d] = (flight?.date || '').split('-');
    const date = m && d ? `${m}.${d} ${shortDate(flight?.date).split(' ')[1] || ''}` : flight?.date || '';
    return (
        <div className="sdx-soft" style={{ gap: 0 }}>
            <div style={s('display:flex;align-items:center;justify-content:space-between;font-size:13px;color:(gray-700)')}>
                <span style={s('display:flex;align-items:center;gap:6px')}><SdIcon name={icon} size={16} />{title}</span><span className="num">{f.code}</span>
            </div>
            <div style={s('margin-top:6px;display:flex;align-items:baseline;gap:8px')}>
                <span className="num" style={s('font-size:24px;font-weight:bold;line-height:135%')}>{flight?.time || '–'}</span>
                <span className="num" style={s('font-size:13px;color:(gray-700)')}>{date || '날짜 미정'}</span>
            </div>
            {f.route && <div lang="ja" style={s('font-size:13px;line-height:150%;overflow-wrap:anywhere')}>{f.route}</div>}
        </div>
    );
};

/** 일차 번호 · 날짜 직접 고치기 */
const DayMetaSheet: React.FC<{ day: DailyAcc; onClose: () => void; onApply: (patch: { day: number; date: string }) => void }> = ({ day, onClose, onApply }) => {
    const [no, setNo] = useState(String(day.day));
    const [date, setDate] = useState(day.date || '');
    return (
        <Sheet
            title={`${day.day}일차 날짜 바꾸기`} width={420} onClose={onClose} description="적용한 뒤 위의 「저장하기」를 눌러야 저장돼요"
            footer={<><BoxButton onClick={onClose}>취소</BoxButton><BoxButton variant="primary" disabled={!(parseInt(no, 10) > 0)} onClick={() => onApply({ day: parseInt(no, 10), date })}>적용하기</BoxButton></>}
        >
            <div className="sdx-fields">
                <TextField label="일차" type="number" min={1} value={no} onChange={(e) => setNo(e.target.value)} />
                <TextField label="날짜" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
        </Sheet>
    );
};

/** 숙소배정 — 예약 한 건 (일차별 숙소 · 현장 배정 · 항공편 · 여행자) */
export const StayDetail: React.FC<{
    reservation: StayReservation;
    options: StayOption[];
    dirty: boolean;
    saving: boolean;
    ops?: TourOps;
    opsReady: boolean;
    fleet: OpsFleet;
    guides: OpsGuide[];
    onBack: () => void;
    onSave: () => void;
    onPick: (index: number) => void;
    onAddDay: () => void;
    onSort: () => void;
    onRemoveDay: (index: number) => void;
    onDayMeta: (index: number, patch: { day: number; date: string }) => void;
    onOps: (o: TourOps) => void;
    onReservation: (patch: Partial<StayReservation>) => void;
}> = ({ reservation: r, options, dirty, saving, ops, opsReady, fleet, guides, onBack, onSave, onPick, onAddDay, onSort, onRemoveDay, onDayMeta, onOps, onReservation }) => {
    const [meta, setMeta] = useState<number | null>(null);
    const rows = r.dailyAccommodations || [];
    const sum = summaryOf(r, rows);
    const nights = nightsOf(r);
    const cd = r.contractData || {};
    const travelers: Traveler[] = Array.isArray(cd.travelers) ? cd.travelers : [];
    const airline = parseFlight(cd.arrival).airline || parseFlight(cd.departure).airline;
    const hasFlight = [cd.arrival, cd.departure].some((f) => f?.date || f?.time || f?.flight);
    const firstEmpty = rows.findIndex((d) => !isNamed(d));
    const firstOpen = firstEmpty >= 0 ? firstEmpty : rows.findIndex((d) => !isConfirmed(d));
    const imageOf = (d: DailyAcc) => (d.accommodation.images || []).find(Boolean)
        || (isNamed(d) ? options.find((o) => nameKey(o.name) === nameKey(d.accommodation.name))?.image : '') || '';

    return (
        <>
            <div style={s('display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px')}>
                <button type="button" className="sdx-back" onClick={onBack}><SdIcon name="left" />숙소배정 목록</button>
                <div style={s('display:flex;align-items:center;gap:8px')}>
                    <BoxButton href={`/admin/reservations?open=${r.id}`} title="통합 예약 관리에서 이 예약을 열어요">예약 상세 열기</BoxButton>
                    <BoxButton variant="primary" disabled={!dirty || saving} onClick={onSave}>{saving ? '저장하는 중' : dirty ? '저장하기' : '저장됨'}</BoxButton>
                </div>
            </div>

            <section className="sdx-hero with-art">
                <div className="sdx-hero-art" style={s('flex:0 1 220px;min-width:170px;margin-bottom:-24px')}><GerArt /></div>
                <div style={s('flex:1 1 560px;min-width:0;align-self:center;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:20px')}>
                    <div style={{ minWidth: 0 }}>
                        <p style={s('font-size:14px;line-height:150%;color:(gray-700)')}>{r.reservationNumber && <><span className="num">{r.reservationNumber}</span> · </>}<span lang="ja">{productOf(r)}</span></p>
                        <h1 lang="ja" style={s('margin-top:2px;font-size:32px;font-weight:bold;line-height:135%')}>{r.customerName || '이름 없음'}</h1>
                        <p style={s('margin-top:4px;font-size:14px;line-height:150%')}><span className="num">{periodText(r)}</span>{[nightsText(r), r.travelers ? `${r.travelers}명` : ''].filter(Boolean).map((t) => ` · ${t}`)}</p>
                    </div>
                    <div className="sdx-stay-card">
                        <div style={s('display:flex;align-items:center;justify-content:space-between')}>
                            <div>
                                <div style={s('font-size:13px;color:(gray-700)')}>숙소 수배</div>
                                <span className="num" style={s('font-size:28px;font-weight:bold;line-height:135%')}>{sum.confirmed} / {sum.total}</span>
                            </div>
                            <StayPill state={sum.label} />
                        </div>
                        <Segments on={rows.map(isConfirmed)} height={10} />
                        {firstOpen >= 0 && (
                            <BoxButton variant="primary" full onClick={() => onPick(firstOpen)}>
                                {rows[firstOpen].day}일차 {firstEmpty >= 0 ? '숙소 고르기' : '수배 상태 바꾸기'}
                            </BoxButton>
                        )}
                    </div>
                </div>
            </section>

            <div className="sdx-row" style={{ alignItems: 'flex-start' }}>
                <div className="sdx-col-main">
                    <Panel
                        title="일차별 숙소" sub={sum.total === 0 ? '일차 추가하기를 눌러 첫 줄을 만들어 주세요' : sum.done ? `${sum.total}박을 모두 확정했어요` : `${sum.total}박 중 ${sum.confirmed}박을 확정했어요`}
                        right={<div style={s('display:flex;flex-wrap:wrap;gap:8px')}><BoxButton onClick={onAddDay}>일차 추가하기</BoxButton><BoxButton title="일차 번호를 날짜순으로 1부터 다시 매겨요" onClick={onSort}>날짜순으로 정렬</BoxButton></div>}
                    >
                        {nights > 0 && rows.length > nights && <p style={s('font-size:13px;line-height:150%;font-weight:bold;color:(red-700)')}>숙박일보다 {rows.length - nights}줄 많아요. 필요 없는 일차를 지워주세요</p>}
                        <ul style={s('margin:0;padding:0;list-style:none')}>
                            {rows.map((d, i) => {
                                const acc = d.accommodation;
                                const named = isNamed(d);
                                const info = [acc.location?.trim(), gradeLabel(acc.type), acc.roomCount ? `${acc.roomCount}실` : '', occupancyLabel(acc.occupancy)].filter(Boolean).join(' · ');
                                return (
                                    <li key={i} className="sdx-stay-day">
                                        <button type="button" className="sdx-stay-when" title="일차와 날짜 바꾸기" aria-label={`${d.day}일차 ${shortDate(d.date)}, 날짜 바꾸기`} onClick={() => setMeta(i)}>
                                            <b>{d.day}일차</b><span className="num">{shortDate(d.date) || '날짜 미정'}</span>
                                        </button>
                                        <StayThumb src={imageOf(d)} empty={!named} />
                                        <div className="sdx-stay-name">
                                            <b className={named ? 'num' : undefined}>{named ? acc.name : '숙소를 아직 안 정했어요'}</b>
                                            <span>{named ? info || '지역, 등급, 객실이 비어 있어요' : info || '지역, 등급, 객실도 비어 있어요'}</span>
                                        </div>
                                        <span className="sdx-stay-state"><StayPill state={named ? acc.bookingStatus : undefined} /></span>
                                        <BoxButton className="sdx-stay-go" variant={named ? 'tertiary' : 'secondary'} aria-label={`${d.day}일차 ${named ? '숙소 바꾸기' : '숙소 고르기'}`} onClick={() => onPick(i)}>{named ? '바꾸기' : '숙소 고르기'}</BoxButton>
                                        <IconButton icon="trash" label={`${d.day}일차 삭제`} size={36} plain onClick={() => { if (window.confirm(`${d.day}일차를 삭제할까요?`)) onRemoveDay(i); }} />
                                    </li>
                                );
                            })}
                        </ul>
                    </Panel>
                    <Panel title="현장 배정">
                        <AssignFields reservation={r} ops={ops} fleet={fleet} guides={guides} ready={opsReady} onOps={onOps} onReservation={onReservation} />
                    </Panel>
                </div>
                <div className="sdx-col-rail">
                    <Panel title="항공편" right={airline ? <span lang="ja" style={s('font-size:13px;color:(gray-700)')}>{airline}</span> : undefined}>
                        {hasFlight
                            ? <><FlightCard icon="landing" title="몽골 도착" flight={cd.arrival} /><FlightCard icon="takeoff" title="몽골 출발" flight={cd.departure} /></>
                            : <p style={s('font-size:14px;line-height:150%;color:(gray-700)')}>계약서를 받으면 항공편이 여기에 보여요</p>}
                    </Panel>
                    <Panel title="여행자" right={<Pill>{travelers.length || r.travelers || 0}명</Pill>}>
                        {travelers.length > 0 ? (
                            <ul style={s('margin:0;padding:0;list-style:none')}>
                                {travelers.map((t, i) => (
                                    <li key={i} style={{ ...s('padding:12px 0;display:flex;gap:12px'), borderTop: i ? '1px solid var(--seed-scale-color-gray-200)' : undefined }}>
                                        <span className="num sdx-stay-no">{i + 1}</span>
                                        <div style={{ minWidth: 0 }}>
                                            <b className="num" style={s('font-size:14px;line-height:150%')}>{t.passportName || t.name || '이름 없음'}</b>
                                            <div style={s('font-size:13px;line-height:150%;color:(gray-700)')}>{[t.passportName ? t.name : '', genderKo(t.gender)].filter(Boolean).map((x) => `${x} · `)}<span className="num">{t.birthdate ? t.birthdate.replace(/-/g, '.') : '생년월일 없음'}</span></div>
                                            {t.phone && <div className="num" style={s('font-size:13px;line-height:150%;color:(gray-700)')}>{t.phone}</div>}
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        ) : <p style={s('font-size:14px;line-height:150%;color:(gray-700)')}>계약서를 아직 받지 않아 여행자 정보가 없어요</p>}
                        {cd.agreement?.name && (
                            <div style={s('padding:12px 16px;display:flex;align-items:center;gap:8px;border-radius:12px;background:(gray-50);font-size:13px')}>
                                <SdIcon name="contract" /><span style={{ flex: 1 }}>전자 서명 <b>{cd.agreement.name}</b></span>
                                {cd.agreement.signature && <img src={cd.agreement.signature} alt="서명" style={{ height: 28, maxWidth: 110, objectFit: 'contain' }} />}
                            </div>
                        )}
                    </Panel>
                </div>
            </div>
            {meta !== null && rows[meta] && <DayMetaSheet day={rows[meta]} onClose={() => setMeta(null)} onApply={(p) => { onDayMeta(meta, p); setMeta(null); }} />}
        </>
    );
};
