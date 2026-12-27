import React, { useState } from 'react';
import { CalendarCheck, Check, ChevronRight } from 'lucide-react';
import { Badge, Button, Card, EmptyState } from '../ui';
import { STEP_LABEL, activeRows, md, overlapOf, type BoardRow, type NextKind, type StepState } from './progressModel';
import './progress.css';

/** 단계 표시 — 끝남(회색 체크) · 지금(노랑) · 7일 안(빨강) · 아직(빈 원) */
const STATE_KO: Record<StepState, string> = { done: '끝남', now: '할 일', late: '급함', later: '아직' };
export const Mark: React.FC<{ state: StepState; big?: boolean }> = ({ state, big }) => (
    <span className={`bp-mark ${state}${big ? ' big' : ''}`} role="img" aria-label={STATE_KO[state]}>{state === 'done' && <Check size={big ? 16 : 14} strokeWidth={3} aria-hidden="true" />}</span>
);

const tripOf = (r: BoardRow) => `${r.people > 0 ? `${r.people}명` : '인원 미정'} · ${r.p.start ? `${md(r.p.start)}${r.p.end !== r.p.start ? ` – ${md(r.p.end)}` : ''}` : '날짜 미정'}`;

const Row: React.FC<{ r: BoardRow; overlap: string; onOpen: (id: string, next?: NextKind) => void }> = ({ r, overlap, onOpen }) => (
    <div className={`bp-row${r.v.finished ? ' finished' : ''}`} onClick={() => onOpen(r.id)}>
        <span className={`bp-d${r.v.urgent ? ' urgent' : ''}`}>{r.v.dday}</span>
        <button type="button" className="bp-who"><b>{r.name} 님</b><span>{tripOf(r)}</span>{overlap && <span className="bp-overlap">{overlap}</span>}</button>
        {r.v.steps.map((s) => (
            <span key={s.key} className={`bp-cell ${s.state}`}>
                <Mark state={s.state} />
                <span className="bp-cell-t"><b>{s.text}</b>{s.sub && <span>{s.sub}</span>}</span>
            </span>
        ))}
        <span className="bp-go">
            {r.v.finished ? <Badge>여행 완료</Badge>
                : r.v.next ? <Button size="sm" onClick={(e: React.MouseEvent) => { e.stopPropagation(); onOpen(r.id, r.v.next!.kind); }}>{r.v.next.button}</Button>
                    : <span className="bp-none">할 일 없음</span>}
        </span>
    </div>
);

/** 휴대폰 — 누르면 상세가 열리는 한 덩어리 */
const PhoneRow: React.FC<{ r: BoardRow; overlap: string; onOpen: (id: string, next?: NextKind) => void }> = ({ r, overlap, onOpen }) => (
    <button type="button" className="bp-prow" onClick={() => onOpen(r.id)}>
        <span className="bp-ptop">
            <span className={`bp-d${r.v.urgent ? ' urgent' : ''}${/^D|오늘/.test(r.v.dday) ? '' : ' word'}`}>{r.v.dday}</span>
            <span className="bp-who"><b>{r.name} 님</b><span>{tripOf(r)}</span></span>
            <ChevronRight size={18} strokeWidth={1.5} aria-hidden="true" />
        </span>
        <span className="bp-psteps">
            {r.v.steps.map((s) => <span key={s.key} className={`bp-pstep ${s.state}`}><Mark state={s.state} /><span>{STEP_LABEL[s.key]}</span></span>)}
        </span>
        {!r.v.finished && <span className="bp-pnext"><b>{r.v.next ? r.v.next.label : '지금은 할 일이 없어요'}</b>{overlap && <span>{overlap}</span>}</span>}
    </button>
);

const FIRST_FINISHED = 2;

/** 통합 예약 관리 「예약 진행」 — 출발이 가까운 예약부터 단계를 한 줄로 */
export const BookingBoard: React.FC<{ rows: BoardRow[]; loading: boolean; onOpen: (id: string, next?: NextKind) => void }> = ({ rows, loading, onOpen }) => {
    const [showAll, setShowAll] = useState(false);
    const active = activeRows(rows);
    const finished = rows.filter((r) => r.v.finished).sort((a, b) => b.p.start.localeCompare(a.p.start));
    const shown = showAll ? finished : finished.slice(0, FIRST_FINISHED);
    if (loading) return <Card className="bp-card"><div aria-busy="true" aria-label="불러오는 중">{[0, 1, 2].map((i) => <div key={i} className="bp-sk"><span className="sk" style={{ width: '60%' }} /></div>)}</div></Card>;
    return (
        <div className="bp">
            <Card className="bp-card">
                {active.length === 0 ? <EmptyState icon={<CalendarCheck strokeWidth={1.5} />}>진행 중인 예약이 없어요</EmptyState> : <>
                    <div className="d-only">
                        <div className="bp-row bp-head">
                            <span className="bp-d">출발</span><span className="bp-who">고객</span>
                            {active[0].v.steps.map((s) => <span key={s.key} className="bp-cell">{STEP_LABEL[s.key]}</span>)}
                            <span className="bp-go">다음 할 일</span>
                        </div>
                        {active.map((r, i) => <Row key={r.id} r={r} overlap={overlapOf(active, i)} onOpen={onOpen} />)}
                    </div>
                    <div className="m-only">{active.map((r, i) => <PhoneRow key={r.id} r={r} overlap={overlapOf(active, i)} onOpen={onOpen} />)}</div>
                </>}
            </Card>
            {finished.length > 0 && (
                <Card className="bp-card">
                    <div className="bp-fin">
                        <span><b>다녀온 예약 {finished.length}건</b><span>여행이 끝나고 잔금까지 받으면 여기로 옮겨져요</span></span>
                        <button type="button" className={`bp-link${finished.length > FIRST_FINISHED ? '' : ' m-only'}`} aria-expanded={showAll} onClick={() => setShowAll((v) => !v)}>{showAll ? '접기' : '모두 보기'}</button>
                    </div>
                    <div className="d-only">{shown.map((r) => <Row key={r.id} r={r} overlap="" onOpen={onOpen} />)}</div>
                    {showAll && <div className="m-only bp-pfin">{shown.map((r) => <PhoneRow key={r.id} r={r} overlap="" onOpen={onOpen} />)}</div>}
                </Card>
            )}
        </div>
    );
};
