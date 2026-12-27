import React, { useEffect, useRef, useState } from 'react';
import { CalendarDays, ChevronRight, CircleCheck, Ellipsis, Undo2 } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Modal } from '../ui';
import { doneLabel, type OldQuote, type TodoGroup, type TodoItem, type TodoResult } from './todoModel';
import './todo.css';

export type TodoAct = 'contacted' | 'later' | 'closed';

const GROUPS: { key: TodoGroup; title: string; rule: string }[] = [
    { key: 'fix', title: '먼저 해결할 일', rule: '' },
    { key: 'waiting', title: '고객이 기다려요', rule: '오래 기다린 순' },
    { key: 'prep', title: '출발 준비', rule: '출발이 가까운 순' },
    { key: 'follow', title: '다시 연락해요', rule: '여행이 가까운 순' },
];
/** 처음에 보여 줄 줄 수 (맨 위 큰 카드 빼고) */
const FIRST_ROWS = 8;

const Num: React.FC<{ t: TodoItem }> = ({ t }) => (
    <span className={`td-num${t.urgent ? ' urgent' : ''}`}><b>{t.num}{t.unit && <i>{t.unit}</i>}</b><span>{t.numLabel}</span></span>
);
const tripOf = (t: TodoItem) => (t.extra > 0 ? `${t.trip} · 외 ${t.extra}건` : t.trip);
const canClose = (t: TodoItem) => t.key.startsWith('q:') && t.sig !== 'request';

/** 「…」 — 사이트 밖에서 처리했거나 미룰 때 */
const RowMenu: React.FC<{ t: TodoItem; busy: boolean; onAct: (t: TodoItem, act: TodoAct) => void }> = ({ t, busy, onAct }) => {
    const [open, setOpen] = useState(false);
    const box = useRef<HTMLSpanElement>(null);
    useEffect(() => {
        if (!open) return;
        const down = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
        const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
        document.addEventListener('mousedown', down);
        document.addEventListener('keydown', key);
        return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); };
    }, [open]);
    const pick = (act: TodoAct) => { setOpen(false); onAct(t, act); };
    return (
        <span className="td-more" ref={box}>
            <Button variant="link" iconOnly aria-label={`${t.name} 님 다른 처리`} aria-haspopup="menu" aria-expanded={open} disabled={busy} icon={<Ellipsis />} onClick={() => setOpen((v) => !v)} />
            {open && (
                <div className="statusdd-menu td-menu" role="menu">
                    {doneLabel(t) && <button type="button" role="menuitem" className="statusdd-item" onClick={() => pick('contacted')}>{doneLabel(t)}</button>}
                    <button type="button" role="menuitem" className="statusdd-item" onClick={() => pick('later')}>내일 다시 보기</button>
                    {canClose(t) && <button type="button" role="menuitem" className="statusdd-item" onClick={() => pick('closed')}>견적 종료</button>}
                </div>
            )}
        </span>
    );
};

const OldQuotesModal: React.FC<{ list: OldQuote[]; busy: boolean; onClose: () => void; onSubmit: (list: OldQuote[]) => void }> = ({ list, busy, onClose, onSubmit }) => {
    const [off, setOff] = useState<Set<string>>(new Set());
    const picked = list.filter((q) => !off.has(q.key));
    const toggle = (key: string) => setOff((prev) => { const next = new Set(prev); if (next.has(key)) next.delete(key); else next.add(key); return next; });
    return (
        <Modal
            open onClose={onClose} size="sm" title="지난 견적 종료하기"
            description="여행 날짜가 지난 견적이에요. 종료해도 지워지지 않고, 언제든 되돌릴 수 있어요."
            footer={<>
                <Button onClick={onClose}>취소</Button>
                <Button variant="primary" disabled={busy || picked.length === 0} onClick={() => onSubmit(picked)}>{picked.length}건 종료하기</Button>
            </>}
        >
            <div className="td-old">
                {list.map((q) => (
                    <label key={q.key}>
                        <input type="checkbox" checked={!off.has(q.key)} onChange={() => toggle(q.key)} />
                        <b>{q.name} 님</b><span>{q.range}</span><span>{q.status}</span>
                    </label>
                ))}
            </div>
        </Modal>
    );
};

/**
 * 대시보드 「오늘 할 일」 화면 — 맨 위 일 하나는 크게, 나머지는 고객마다 한 줄.
 * 민트는 첫 할 일 버튼 하나, 빨강은 막힌 일의 숫자에만. 순서 규칙은 todoModel.ts.
 */
export const TodoBoard: React.FC<{
    data: TodoResult; busy: boolean;
    onAct: (t: TodoItem, act: TodoAct) => void;
    onCloseOld: (list: OldQuote[]) => Promise<boolean>;
    onUndo: (keys: string[]) => void;
    /** 다 불러오지 못했으면 「모두 끝냈어요」 라고 말하지 않는다 */
    incomplete?: boolean;
}> = ({ data, busy, onAct, onCloseOld, onUndo, incomplete }) => {
    const [showAll, setShowAll] = useState(false);
    const [doneOpen, setDoneOpen] = useState(false);
    const [oldOpen, setOldOpen] = useState(false);
    const { items, tours, overlap, old, done, next, month } = data;
    const [first, ...others] = items;
    const rest = showAll ? others : others.slice(0, FIRST_ROWS);
    const hidden = others.length - rest.length;
    const doneShown = doneOpen || !first;
    const stats = [
        { label: '새 견적 요청', value: `${month.quotes}건` },
        { label: '새 예약', value: `${month.reservations}건` },
        { label: '확정 매출', value: `¥${new Intl.NumberFormat('ko-KR').format(month.sales)}` },
    ];

    return (
        <div className="todo">
            <div className="todo-main">
                {first ? (
                    <section className="card td-first" aria-label="가장 먼저 할 일">
                        <div className="td-first-top"><span className="td-kicker">가장 먼저 할 일</span><Num t={first} /></div>
                        <h2>{first.name} 님<br />{first.action}</h2>
                        <p className="td-first-reason">{first.reason}<span>{tripOf(first)}</span></p>
                        {first.note && <blockquote>{first.note}</blockquote>}
                        <div className="td-first-acts">
                            <Button variant="primary" size="lg" href={first.href}>{first.button}</Button>
                            {doneLabel(first) && <Button size="lg" disabled={busy} onClick={() => onAct(first, 'contacted')}>{doneLabel(first)}</Button>}
                            <Button variant="link" size="lg" className="td-later" disabled={busy} onClick={() => onAct(first, 'later')}>내일 다시 보기</Button>
                            {canClose(first) && <Button variant="link" size="lg" className="td-later td-end" disabled={busy} onClick={() => onAct(first, 'closed')}>견적 종료</Button>}
                        </div>
                    </section>
                ) : (
                    <section className="card td-zero">
                        <EmptyState icon={<CircleCheck strokeWidth={1.5} />}>
                            <b>{incomplete ? '불러온 것 중에는 할 일이 없어요' : '오늘 할 일을 모두 끝냈어요'}</b>
                            {incomplete ? '위 안내를 확인해 주세요' : next}
                        </EmptyState>
                    </section>
                )}

                {rest.length > 0 && (
                    <Card className="td-list">
                        {GROUPS.map((g) => {
                            const list = rest.filter((t) => t.group === g.key);
                            if (list.length === 0) return null;
                            return (
                                <section key={g.key} className="td-group">
                                    <div className="td-group-head"><h3>{g.title}</h3><span>{g.rule}</span></div>
                                    {list.map((t) => (
                                        <div key={t.key} className="td-row">
                                            <Num t={t} />
                                            <a className="td-who" href={t.href}><b>{t.name} 님</b><span>{tripOf(t)}</span></a>
                                            <a className="td-what" href={t.href}><b>{t.action}</b><span>{t.reason}</span></a>
                                            <Button size="sm" href={t.href} className="td-go">{t.button}</Button>
                                            <RowMenu t={t} busy={busy} onAct={onAct} />
                                        </div>
                                    ))}
                                </section>
                            );
                        })}
                        {(hidden > 0 || showAll) && (
                            <button type="button" className="td-showall" onClick={() => setShowAll((v) => !v)}>{hidden > 0 ? `${hidden}건 더 보기` : '접기'}</button>
                        )}
                    </Card>
                )}

                {(old.length > 0 || done.length > 0) && (
                    <div className="td-foot">
                        {done.length > 0 && (
                            <div className="td-foot-row">
                                <span><b>오늘 처리한 일 {done.length}건</b></span>
                                {first && <Button variant="link" size="sm" aria-expanded={doneOpen} onClick={() => setDoneOpen((v) => !v)}>{doneOpen ? '접기' : '펼치기'}</Button>}
                            </div>
                        )}
                        {doneShown && done.map((d) => (
                            <div key={d.id} className="td-done">
                                <span>{d.text}</span>
                                {d.keys.length > 0 && <Button variant="link" size="sm" disabled={busy} icon={<Undo2 size={16} strokeWidth={1.5} />} onClick={() => onUndo(d.keys)}>되돌리기</Button>}
                            </div>
                        ))}
                        {old.length > 0 && (
                            <div className="td-foot-row">
                                <span><b>여행 날짜가 지난 견적 {old.length}건</b>할 일에는 넣지 않았어요</span>
                                <Button variant="link" size="sm" onClick={() => setOldOpen(true)}>종료하기</Button>
                            </div>
                        )}
                    </div>
                )}
            </div>

            <aside className="todo-side">
                <Card title="다가오는 투어" action={<a className="link-action" href="/admin/calendar">캘린더</a>}>
                    {tours.length === 0 && <EmptyState small icon={<CalendarDays strokeWidth={1.5} />}>출발을 앞둔 확정 투어가 없어요</EmptyState>}
                    {tours.map((r) => (
                        <a key={r.id} className="td-tour" href={r.href}>
                            <span className="td-tour-d">{r.dday}</span>
                            <span className="td-tour-t"><b>{r.name} 님</b><span>{r.range}</span><span>{r.missing}</span></span>
                            <ChevronRight size={18} strokeWidth={1.5} aria-hidden="true" />
                        </a>
                    ))}
                    {overlap && <div className="td-overlap"><Badge tone="wait">{overlap}</Badge></div>}
                </Card>
                <Card title="이번 달">
                    <dl className="td-stats">{stats.map((s) => <div key={s.label}><dt>{s.label}</dt><dd>{s.value}</dd></div>)}</dl>
                </Card>
            </aside>

            {oldOpen && <OldQuotesModal list={old} busy={busy} onClose={() => setOldOpen(false)} onSubmit={async (list) => { if (await onCloseOld(list)) setOldOpen(false); }} />}
        </div>
    );
};

export const TodoSkeleton: React.FC = () => (
    <div className="todo" aria-busy="true" aria-label="불러오는 중">
        <div className="todo-main">
            <section className="card td-first"><span className="sk" style={{ width: 110 }} /><span className="sk" style={{ width: 240, height: 28, marginTop: 20 }} /><span className="sk" style={{ width: 300, marginTop: 14 }} /><span className="sk" style={{ width: 160, height: 48, marginTop: 28 }} /></section>
            <Card>{[0, 1, 2].map((i) => <div key={i} style={{ padding: '20px 24px' }}><span className="sk" style={{ width: '70%' }} /></div>)}</Card>
        </div>
        <aside className="todo-side"><Card title="다가오는 투어"><div style={{ padding: 20 }}><span className="sk" style={{ width: 160 }} /></div></Card></aside>
    </div>
);
