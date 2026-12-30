import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { FollowUp } from '../quoteFollowUp';
import { BoxButton, IconButton } from '../seed/ui';
import { SdIcon, type SdIconName } from '../seed/icons';
import { s } from '../seed/style';

/** 통합 예약 관리 목록의 한 줄 — 화면(AdminReservationManage)이 만들어 넘긴다 */
export interface BookingRowView {
    id: string;
    no: string;
    typeLabel: string;
    customer: string;
    contact: string;
    product: string;
    people: string;
    dates: string;
    status: string;
    statusLabel: string;
    amount: string;
    follow?: FollowUp;
    duplicates: number;
    action: { label: string; hint: string; strong: boolean; busy?: boolean; run: () => void };
    menu: { label: string; run: () => void; danger?: boolean }[];
    href: string;
    open: () => void;
}

const STATE: Record<string, { icon: SdIconName; tone: string }> = {
    new: { icon: 'inbox', tone: '' }, pending: { icon: 'inbox', tone: '' }, processing: { icon: 'edit', tone: '' },
    answered: { icon: 'mail', tone: 'blue' }, reservation_requested: { icon: 'ticket', tone: 'blue' }, pending_payment: { icon: 'i-wallet', tone: '' },
    paid: { icon: 'i-wallet', tone: 'mint' }, confirmed: { icon: 'check', tone: 'mint' }, completed: { icon: 'check', tone: '' }, cancelled: { icon: 'close', tone: 'red' },
};
export const StatePill: React.FC<{ status: string; label: string }> = ({ status, label }) => {
    const m = STATE[status] || { icon: 'doc' as const, tone: '' };
    return <span className={`sdx-state ${m.tone}`}><SdIcon name={m.icon} />{label}</span>;
};

/** 「오늘 만료 · 미열람 · 중복 3건」 — 보낸 견적의 뒷일 한 줄 */
const FollowLine: React.FC<{ row: BookingRowView }> = ({ row }) => {
    const f = row.follow;
    const parts: { key: string; text: string; red?: boolean; title?: string }[] = [];
    if (f?.sendFailed) parts.push({ key: 'fail', text: f.failedLabel, red: true, title: '고객에게 메일이 나가지 않았어요' });
    if (f?.active && f.expiryLabel) {
        const past = f.daysLeft !== null && f.daysLeft < 0;
        parts.push({ key: 'exp', text: past ? `${f.expiryLabel.replace('만료 ', '')} 만료` : f.expiryLabel, red: f.daysLeft !== null && f.daysLeft <= 2, title: '고객 견적서에 적힌 유효기한' });
    }
    if (f?.byHand) parts.push({ key: 'hand', text: '직접 전달', title: '사이트 메일이 아니라 견적 링크를 직접 전달한 견적' });
    if (f?.active) parts.push({ key: 'view', text: f.viewedLabel, title: '고객이 견적 페이지를 연 횟수' });
    if (row.duplicates > 1) parts.push({ key: 'dup', text: `중복 ${row.duplicates}건`, title: '같은 메일이나 전화번호로 14일 안에 들어온 견적' });
    if (parts.length === 0) return null;
    return (
        <div style={s('margin:3px 0 0 4px;font-size:12px;line-height:135%;color:(gray-700)')}>
            {parts.map((p, i) => <React.Fragment key={p.key}>{i > 0 && ' · '}{p.red ? <b title={p.title} style={s('color:(red-700)')}>{p.text}</b> : <span title={p.title}>{p.text}</span>}</React.Fragment>)}
        </div>
    );
};

/** 「더 보기」 — 표가 옆으로 밀려도 잘리지 않게 화면 기준으로 띄운다 */
const RowMenu: React.FC<{ row: BookingRowView }> = ({ row }) => {
    const [at, setAt] = useState<{ top: number; right: number } | null>(null);
    const btn = useRef<HTMLSpanElement>(null);
    const menu = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!at) return;
        const close = () => setAt(null);
        const onDown = (e: MouseEvent) => {
            const t = e.target as Node;
            if (!menu.current?.contains(t) && !btn.current?.contains(t)) close();
        };
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
        menu.current?.querySelector('button')?.focus();
        document.addEventListener('mousedown', onDown);
        document.addEventListener('keydown', onKey);
        window.addEventListener('scroll', close, true);
        window.addEventListener('resize', close);
        return () => {
            document.removeEventListener('mousedown', onDown);
            document.removeEventListener('keydown', onKey);
            window.removeEventListener('scroll', close, true);
            window.removeEventListener('resize', close);
        };
    }, [at]);
    const toggle = () => {
        if (at) { setAt(null); return; }
        const r = btn.current?.getBoundingClientRect();
        if (!r) return;
        const height = row.menu.length * 40 + 24;
        setAt({ top: r.bottom + 6 + height > window.innerHeight ? Math.max(8, r.top - 6 - height) : r.bottom + 6, right: Math.max(8, document.documentElement.clientWidth - r.right) });
    };
    const host = typeof document === 'undefined' ? null : document.querySelector('.admin-app-wrapper') || document.body;
    return (
        <>
            <span ref={btn} style={{ display: 'inline-flex' }}>
                <IconButton icon="i-more" label={`${row.no} 더 보기, 삭제`} size={32} plain aria-haspopup="menu" aria-expanded={!!at} onClick={toggle} />
            </span>
            {at && host && createPortal(
                <div className="seed" style={{ position: 'static', background: 'none' }}>
                    <div ref={menu} role="menu" className="sdx-menu" style={{ position: 'fixed', zIndex: 95, top: at.top, right: at.right, minWidth: 180 }}>
                        {row.menu.map((m) => (
                            <button key={m.label} type="button" role="menuitem" className={m.danger ? 'danger' : undefined} onClick={() => { setAt(null); m.run(); }}>{m.label}</button>
                        ))}
                    </div>
                </div>, host)}
        </>
    );
};

const openOn = (row: BookingRowView) => (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; // 새 탭으로 여는 건 브라우저에 맡긴다
    e.preventDefault();
    e.stopPropagation();
    row.open();
};

const ActionButton: React.FC<{ row: BookingRowView }> = ({ row }) => (
    <BoxButton size="xsmall" variant={row.action.strong ? 'secondary' : 'tertiary'} title={row.action.hint} disabled={row.action.busy} onClick={row.action.run}>{row.action.label}</BoxButton>
);

export const BookingList: React.FC<{ rows: BookingRowView[] }> = ({ rows }) => (
    <>
        <div className="sdx-d-only" style={s('overflow-x:auto')}>
            <table className="bookings" style={{ minWidth: 1040 }}>
                <thead><tr>
                    <th scope="col" style={{ width: '8%' }}>예약번호</th><th scope="col" style={{ width: '13%' }}>고객</th><th scope="col" style={{ width: '21%' }}>상품</th>
                    <th scope="col" style={{ width: '16%' }}>투어일</th><th scope="col" style={{ width: '21%' }}>상태</th><th scope="col" className="r" style={{ width: '9%' }}>금액</th>
                    <th scope="col" style={{ width: '12%' }}><span className="sr-only">관리</span></th>
                </tr></thead>
                <tbody>
                    {rows.map((row) => (
                        <tr key={row.id} onClick={row.open} style={{ cursor: 'pointer' }}>
                            <th scope="row"><a className="num" href={row.href} onClick={openOn(row)}>{row.no}</a><div className="sub">{row.typeLabel}</div></th>
                            <td><b>{row.customer}</b><div className="num sub">{row.contact}</div></td>
                            <td><span lang="ja">{row.product}</span><div className="sub">{row.people}</div></td>
                            <td className="num" style={{ fontSize: 12 }}>{row.dates}</td>
                            <td><StatePill status={row.status} label={row.statusLabel} /><FollowLine row={row} /></td>
                            <td className="num r" style={{ fontWeight: 'bold' }}>{row.amount}</td>
                            <td style={{ paddingRight: 0 }} onClick={(e) => e.stopPropagation()}>
                                <div style={s('display:flex;justify-content:flex-end;align-items:center;gap:4px')}><ActionButton row={row} /><RowMenu row={row} /></div>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
        {/* 휴대폰: 한 건씩 세로로 */}
        <div className="sdx-m-only" style={s('flex-direction:column')}>
            {rows.map((row, i) => (
                <article key={row.id} style={{ padding: '14px 0', borderTop: i ? '1px solid var(--seed-scale-color-gray-200)' : undefined }}>
                    <a href={row.href} onClick={openOn(row)} style={s('display:flex;flex-direction:column;gap:6px;color:inherit')}>
                        <span style={s('display:flex;align-items:center;justify-content:space-between;gap:8px')}><span className="num" style={s('font-size:13px;color:(gray-700)')}>{row.no} · {row.typeLabel}</span><StatePill status={row.status} label={row.statusLabel} /></span>
                        <span style={s('display:flex;align-items:baseline;justify-content:space-between;gap:8px')}><b style={{ fontSize: 17 }}>{row.customer}</b><b className="num" style={{ fontSize: 16 }}>{row.amount}</b></span>
                        <span lang="ja" style={{ lineHeight: '150%' }}>{row.product}</span>
                        <span style={s('font-size:13px;color:(gray-700)')}><span className="num">{row.dates}</span> · {row.people}</span>
                        <FollowLine row={row} />
                    </a>
                    <div style={s('margin-top:10px;display:flex;align-items:center;justify-content:flex-end;gap:4px')}><ActionButton row={row} /><RowMenu row={row} /></div>
                </article>
            ))}
        </div>
    </>
);
