import React from 'react';
import { BoxButton, ChipToggleButton, Empty, IconButton, Panel, Pill, SelectBox, TextButton, TextField } from '../seed/ui';
import { SdIcon } from '../seed/icons';
import { s } from '../seed/style';
import { Segments, StayPill } from './StayParts';
import { isPastTour, nightsText, periodText, productOf, summaryOf, todoText, type StayReservation } from './stayData';

export type StayFilter = 'all' | 'pending' | 'done';
export type StayScope = 'confirmed' | 'all';

const openOn = (open: () => void) => (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; // 새 탭으로 여는 건 브라우저에 맡긴다
    e.preventDefault();
    e.stopPropagation();
    open();
};
const hrefOf = (r: StayReservation) => `/admin/accommodation-ops?open=${encodeURIComponent(r.id)}`;

/** 앞에서부터 확정한 만큼 채운다 */
const Progress: React.FC<{ r: StayReservation; dirty: boolean }> = ({ r, dirty }) => {
    const sum = summaryOf(r);
    return (
        <>
            <div style={s('display:flex;align-items:center;gap:10px')}>
                <Segments on={Array.from({ length: sum.total }, (_, i) => i < sum.confirmed)} />
                <b className="num" style={s('flex:none;font-size:13px')}>{sum.confirmed}/{sum.total}</b>
            </div>
            {sum.extra > 0 && <div style={s('margin-top:5px;font-size:12px;font-weight:bold;color:(red-700)')}>숙박일보다 {sum.extra}줄 많아요</div>}
            {dirty && <div style={s('margin-top:5px;font-size:12px;font-weight:bold;color:(red-700)')}>저장하지 않은 내용이 있어요</div>}
        </>
    );
};

/** 숙소 수배 탭 — 월별 출발 · 확인이 필요해요 · 예약별 숙소 */
export const StayList: React.FC<{
    loading: boolean;
    failed: boolean;
    year: number;
    minYear: number;
    maxYear: number;
    onYear: (y: number) => void;
    /** 1~12월 건수 */
    perMonth: number[];
    month: number | null;
    onMonth: (m: number | null) => void;
    todo: StayReservation[];
    rows: StayReservation[];
    counts: { all: number; pending: number; done: number };
    filter: StayFilter;
    onFilter: (f: StayFilter) => void;
    q: string;
    onQ: (q: string) => void;
    scope: StayScope;
    onScope: (v: StayScope) => void;
    product: string;
    products: string[];
    onProduct: (v: string) => void;
    dirty: Set<string>;
    onOpen: (r: StayReservation) => void;
}> = ({ loading, failed, year, minYear, maxYear, onYear, perMonth, month, onMonth, todo, rows, counts, filter, onFilter, q, onQ, scope, onScope, product, products, onProduct, dirty, onOpen }) => {
    const max = Math.max(1, ...perMonth);
    const shownTodo = todo.slice(0, 2);
    return (
        <>
            <div className="sdx-row">
                <Panel
                    style={{ flex: '1.6 1 460px' }} title="월별 출발"
                    sub={month ? <>{month}월 예약만 보고 있어요 · <button type="button" className="sdx-inline" onClick={() => onMonth(null)}>전체 보기</button></> : '달을 누르면 그 달 예약만 보여요'}
                    right={(
                        <div style={s('display:flex;align-items:center;gap:4px')}>
                            <IconButton plain icon="left" label={`${year - 1}년`} disabled={year <= minYear} onClick={() => onYear(year - 1)} />
                            <b className="num" style={{ fontSize: 15 }}>{year}</b>
                            <IconButton plain icon="right" label={`${year + 1}년`} disabled={year >= maxYear} onClick={() => onYear(year + 1)} />
                        </div>
                    )}
                >
                    <div className="sdx-bars" role="group" aria-label="출발 월">
                        {perMonth.map((n, i) => (
                            <button key={i} type="button" disabled={n === 0} aria-label={`${i + 1}월 ${n}건`} aria-pressed={month === i + 1} onClick={() => onMonth(month === i + 1 ? null : i + 1)}>
                                <span className="num">{n || ''}</span><i style={{ height: n ? Math.max(8, Math.round((n / max) * 182)) : 3 }} /><span>{i + 1}월</span>
                            </button>
                        ))}
                    </div>
                </Panel>
                <Panel style={{ flex: '1 1 300px' }} title="확인이 필요해요" right={<Pill>{todo.length}건</Pill>}>
                    {todo.length === 0 && <Empty>{loading ? '불러오는 중이에요' : `${year}년 예약은 모두 확인했어요`}</Empty>}
                    {shownTodo.map((r) => {
                        const sum = summaryOf(r);
                        return (
                            <div key={r.id} className="sdx-soft">
                                <div style={s('display:flex;align-items:flex-start;gap:12px')}>
                                    <span className="sdx-todo-ico" style={s('flex:none;background:#fff;color:(red-700)')}><SdIcon name={sum.done ? 'warn' : 'clock'} /></span>
                                    <div style={s('flex:1;min-width:0')}>
                                        <b lang="ja" style={s('font-size:15px;line-height:135%')}>{r.customerName || '이름 없음'}</b> <span className="num" style={s('font-size:12px;color:(gray-700)')}>{r.reservationNumber}</span>
                                        <div style={s('font-size:13px;line-height:150%;color:(gray-700)')}>{sum.done ? `숙박일보다 ${sum.extra}줄 많아요. 지워주세요` : todoText(r)}</div>
                                    </div>
                                </div>
                                {sum.done
                                    ? <BoxButton full onClick={() => onOpen(r)}>확인하기</BoxButton>
                                    : <BoxButton full variant="primary" onClick={() => onOpen(r)}>{sum.assigned > 0 ? '이어서 수배하기' : '수배 시작하기'}</BoxButton>}
                            </div>
                        );
                    })}
                    {todo.length > shownTodo.length && <TextButton onClick={() => { onFilter('pending'); document.getElementById('stay-list')?.scrollIntoView({ behavior: 'smooth' }); }}>외 {todo.length - shownTodo.length}건은 아래 목록에서 볼 수 있어요</TextButton>}
                </Panel>
            </div>

            <section className="sdx-panel" id="stay-list" style={{ gap: 14 }}>
                <div style={s('display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px')}>
                    <h2 style={s('font-size:18px;font-weight:bold;line-height:135%')}>예약별 숙소</h2>
                    <div role="group" aria-label="수배 상태" style={s('display:flex;flex-wrap:wrap;gap:8px')}>
                        <ChipToggleButton selected={filter === 'all'} onClick={() => onFilter('all')}>전체 {counts.all}</ChipToggleButton>
                        <ChipToggleButton selected={filter === 'pending'} onClick={() => onFilter('pending')}>수배 중 {counts.pending}</ChipToggleButton>
                        <ChipToggleButton selected={filter === 'done'} onClick={() => onFilter('done')}>수배 확정 {counts.done}</ChipToggleButton>
                    </div>
                </div>
                <div style={s('display:flex;flex-wrap:wrap;align-items:flex-end;gap:8px')}>
                    <TextField type="search" aria-label="고객, 상품, 예약번호 검색" placeholder="고객, 상품, 예약번호 검색" style={{ flex: '3 1 260px' }} value={q} onChange={(e) => onQ(e.target.value)} />
                    <SelectBox aria-label="예약 종류" style={{ flex: '1 1 140px' }} value={scope} onValue={(v) => onScope(v as StayScope)}>
                        <option value="confirmed">확정 예약만</option><option value="all">모든 예약</option>
                    </SelectBox>
                    <SelectBox aria-label="지역과 상품" style={{ flex: '1 1 170px' }} value={product} onValue={onProduct}>
                        <option value="all">모든 지역·상품</option>
                        {products.map((p) => <option key={p} value={p}>{p}</option>)}
                    </SelectBox>
                </div>
                {loading && <Empty>불러오는 중이에요</Empty>}
                {!loading && rows.length === 0 && <Empty>{failed ? '예약을 불러오지 못했어요. 새로고침을 눌러 주세요' : '조건에 맞는 예약이 없어요'}</Empty>}
                {!loading && rows.length > 0 && (
                    <>
                        <div className="sdx-d-only" style={s('overflow-x:auto')}>
                            <table className="bookings" style={{ minWidth: 960 }}>
                                <thead><tr>
                                    <th scope="col" style={{ width: '17%' }}>고객</th><th scope="col" style={{ width: '18%' }}>여행 기간</th><th scope="col" style={{ width: '24%' }}>상품</th>
                                    <th scope="col" style={{ width: '20%' }}>숙소 진행</th><th scope="col" style={{ width: '12%' }}>상태</th><th scope="col" style={{ width: '9%' }}><span className="sr-only">열기</span></th>
                                </tr></thead>
                                <tbody>
                                    {rows.map((r) => {
                                        const sum = summaryOf(r);
                                        return (
                                            <tr key={r.id} onClick={() => onOpen(r)} style={{ cursor: 'pointer' }}>
                                                <th scope="row"><a href={hrefOf(r)} lang="ja" style={{ whiteSpace: 'nowrap' }} onClick={openOn(() => onOpen(r))}>{r.customerName || '이름 없음'}</a><div className="num sub">{r.reservationNumber || '번호 없음'}</div></th>
                                                <td><span className="num" style={s('font-size:13px;white-space:nowrap')}>{periodText(r)}</span><div className="sub">{nightsText(r) || '–'}</div></td>
                                                <td><span lang="ja">{productOf(r)}</span><div className="sub">{r.travelers || '–'}명</div></td>
                                                <td><Progress r={r} dirty={dirty.has(r.id)} /></td>
                                                <td><StayPill state={sum.label} /></td>
                                                <td style={{ paddingRight: 0, textAlign: 'right' }}>
                                                    <BoxButton size="xsmall" variant={sum.done || isPastTour(r) && sum.assigned === 0 ? 'tertiary' : 'secondary'} onClick={(e) => { e.stopPropagation(); onOpen(r); }}>{sum.done ? '열어보기' : sum.assigned > 0 ? '이어서 하기' : '숙소 고르기'}</BoxButton>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        {/* 휴대폰: 한 건씩 세로로 */}
                        <div className="sdx-m-only" style={s('flex-direction:column')}>
                            {rows.map((r, i) => (
                                <a key={r.id} href={hrefOf(r)} onClick={openOn(() => onOpen(r))} style={{ ...s('padding:14px 0;display:flex;flex-direction:column;gap:6px;color:inherit'), borderTop: i ? '1px solid var(--seed-scale-color-gray-200)' : undefined }}>
                                    <span style={s('display:flex;align-items:center;justify-content:space-between;gap:8px')}><span className="num" style={s('font-size:13px;color:(gray-700)')}>{r.reservationNumber || '번호 없음'}</span><StayPill state={summaryOf(r).label} /></span>
                                    <b lang="ja" style={{ fontSize: 17 }}>{r.customerName || '이름 없음'}</b>
                                    <span lang="ja" style={{ lineHeight: '150%' }}>{productOf(r)}</span>
                                    <span style={s('font-size:13px;color:(gray-700)')}><span className="num">{periodText(r)}</span>{[nightsText(r), r.travelers ? `${r.travelers}명` : ''].filter(Boolean).map((t) => ` · ${t}`)}</span>
                                    <div><Progress r={r} dirty={dirty.has(r.id)} /></div>
                                </a>
                            ))}
                        </div>
                    </>
                )}
            </section>
        </>
    );
};
