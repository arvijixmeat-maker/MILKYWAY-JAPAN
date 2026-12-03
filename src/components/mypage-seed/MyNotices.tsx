import { useState } from 'react';
import { useNotification, type Notification } from '../../contexts/NotificationContext';
import { formatRelativeTime } from '../../utils/formatDate';
import { parseDbTime } from '../mypage-desktop/useMyPageData';
import { MIcon, MyButton, MyCard, MyCardHead, MyEmpty, MyLoading, MyMobileFrame, MyPcFrame, PillTabs } from './MyParts';
import { MI, NOTICE_TABS, groupByDay, noticeKind, useMyGo, useMyModel, type NoticeTab } from './mySeed';
import { SEED } from '../../design-system';

const hhmm = (v: string) => {
    const d = parseDbTime(v);
    return Number.isNaN(d.getTime()) ? '' : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** 通知 (Claude Design: MyNotifications / MyNotificationsMobile). */
export function MyNotices({ pc }: { pc: boolean }) {
    const m = useMyModel();
    const go = useMyGo();
    const { notifications, unreadCount, loading, markAsRead, markAllAsRead } = useNotification();
    const [tab, setTab] = useState<NoticeTab>('all');
    const match = (n: Notification, t: NoticeTab) => t === 'all' || (t === 'unread' ? !n.is_read : noticeKind(n).key === t);
    const shown = notifications.filter((n) => match(n, tab));
    const tabs = NOTICE_TABS.map(([key, label]) => ({ key, label, count: key === 'unread' ? unreadCount : notifications.filter((n) => match(n, key)).length }));

    const open = async (n: Notification) => {
        if (!n.is_read) await markAsRead(n.id);
        if (n.link) go(n.link);
    };
    const readAll = unreadCount > 0 && (
        <MyButton variant="tertiary" size="small" onClick={() => markAllAsRead()} style={pc ? { height: 40, padding: '0 16px', fontSize: 14 } : undefined}>
            すべて既読にする
        </MyButton>
    );
    const empty = (
        <MyEmpty
            pc={pc}
            d={MI.bell}
            title={notifications.length ? 'この種類の通知はありません' : '新しい通知はありません'}
            text="予約やお見積もりの状況が変わると、ここでお知らせします。"
            action={notifications.length ? undefined : { label: 'ツアーを見る', onClick: () => go('/products') }}
        />
    );

    if (pc) {
        return (
            <MyPcFrame m={m} current="notices">
                <MyCard>
                    <MyCardHead title="通知" sub="予約・お見積もりのお知らせやキャンペーン情報をお届けします。" action={readAll} />
                    {notifications.length > 0 && <PillTabs pc label="通知の種類" items={tabs} value={tab} onChange={setTab} />}
                    {loading ? <MyLoading /> : shown.length === 0 ? empty : (
                        <ul style={{ margin: '8px 0 0', padding: 0, listStyle: 'none' }}>
                            {shown.map((n) => {
                                const k = noticeKind(n);
                                return (
                                    <li key={n.id} style={{ borderTop: `1px solid ${SEED.color.gray100}` }}>
                                        <button
                                            type="button"
                                            onClick={() => open(n)}
                                            style={{ width: '100%', padding: '18px 4px', border: 0, background: 'transparent', display: 'flex', alignItems: 'flex-start', gap: 14, fontFamily: 'inherit', textAlign: 'left', cursor: n.link || !n.is_read ? 'pointer' : 'default' }}
                                        >
                                            <span style={{ width: 40, height: 40, borderRadius: 8, background: SEED.color.gray50, color: SEED.color.gray900, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                                <MIcon d={k.d} size={20} />
                                            </span>
                                            <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                                                <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: SEED.color.gray600 }}>
                                                    {k.label}
                                                    {!n.is_read && <span aria-label="未読" style={{ width: 6, height: 6, borderRadius: '50%', background: SEED.color.mint500 }} />}
                                                </span>
                                                <span style={{ fontSize: 15, lineHeight: 1.5, fontWeight: n.is_read ? 400 : 700, color: n.is_read ? SEED.color.gray700 : SEED.color.gray900 }}>{n.title}</span>
                                                {n.message && <span style={{ fontSize: 13, lineHeight: 1.6, color: SEED.color.gray600 }}>{n.message}</span>}
                                            </span>
                                            <span style={{ fontSize: 12, color: SEED.color.gray500, whiteSpace: 'nowrap', flexShrink: 0 }}>{formatRelativeTime(parseDbTime(n.created_at))}</span>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </MyCard>
            </MyPcFrame>
        );
    }

    const groups = groupByDay(shown, (n) => n.created_at, m.now);
    return (
        <MyMobileFrame m={m} title="通知">
            {notifications.length > 0 && <PillTabs pc={false} label="通知の種類" items={tabs} value={tab} onChange={setTab} />}
            {readAll && <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '4px 20px 0' }}>{readAll}</div>}
            {loading ? <MyLoading /> : shown.length === 0 ? empty : (
                <div style={{ padding: '4px 20px 24px' }}>
                    {groups.map((g) => (
                        <section key={g.label} style={{ marginTop: 18 }}>
                            <h3 style={{ margin: '0 0 12px', fontSize: 13, fontWeight: 700, color: SEED.color.gray900 }}>{g.label}</h3>
                            <ol style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                                {g.items.map((n, i) => {
                                    const k = noticeKind(n);
                                    const last = i === g.items.length - 1;
                                    return (
                                        <li key={n.id} style={{ position: 'relative', padding: '0 0 22px 26px' }}>
                                            {!last && <span aria-hidden="true" style={{ position: 'absolute', left: 4, top: 12, bottom: -4, width: 2, background: SEED.color.gray200 }} />}
                                            <span aria-hidden="true" style={{ position: 'absolute', left: 0, top: 4, width: 10, height: 10, boxSizing: 'border-box', borderRadius: '50%', background: n.is_read ? SEED.color.gray00 : SEED.color.mint500, border: n.is_read ? `2px solid ${SEED.color.gray200}` : 'none' }} />
                                            <button
                                                type="button"
                                                onClick={() => open(n)}
                                                style={{ width: '100%', padding: 0, border: 0, background: 'transparent', display: 'flex', flexDirection: 'column', gap: 4, fontFamily: 'inherit', textAlign: 'left', cursor: 'pointer' }}
                                            >
                                                <span style={{ fontSize: 11, color: SEED.color.gray500 }}>
                                                    {[hhmm(n.created_at), k.label].filter(Boolean).join(' · ')}
                                                    {!n.is_read && <strong style={{ marginLeft: 6, color: SEED.color.mint600 }}>新しい通知</strong>}
                                                </span>
                                                <span style={{ fontSize: 14, lineHeight: 1.5, fontWeight: n.is_read ? 400 : 700, color: n.is_read ? SEED.color.gray700 : SEED.color.gray900 }}>{n.title}</span>
                                                {n.message && <span style={{ fontSize: 12, lineHeight: 1.6, color: SEED.color.gray600 }}>{n.message}</span>}
                                            </button>
                                        </li>
                                    );
                                })}
                            </ol>
                        </section>
                    ))}
                </div>
            )}
        </MyMobileFrame>
    );
}
