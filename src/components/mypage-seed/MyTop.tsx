import type { CSSProperties, ReactNode } from 'react';
import type { MyQuote, MyReservation } from '../mypage-desktop/useMyPageData';
import { Avatar, Chip, CountPill, DepositNote, MIcon, MyButton, MyCard, MyMobileFrame, MyPcFrame, Thumb } from './MyParts';
import {
    BOOKING_LABEL, MI, MY_MENU, bookingState, ddayText, displayName, quoteLabel, quotePeriod, quotePath, quotePhoto, quoteState, quoteTitle, shortDay, tripDates, useMyGo, useMyModel, yenText,
    type MyModel,
} from './mySeed';
import { SEED, TextButton } from '../../design-system';

/** マイページ トップ (Claude Design: Main / MyPageMobile / MyPageMobileEmpty). */
export function MyTop({ pc }: { pc: boolean }) {
    const m = useMyModel();
    if (pc) {
        return (
            <MyPcFrame m={m} current="top">
                <NextTrip m={m} pc />
                <QuickLinks pc />
                <RecentQuotes m={m} pc />
            </MyPcFrame>
        );
    }
    return (
        <MyMobileFrame m={m} title={null} back={null}>
            {m.me && <MobileProfile m={m} />}
            <NextTrip m={m} pc={false} />
            <QuickLinks pc={false} />
            <RecentQuotes m={m} pc={false} />
            <MobileMenu m={m} />
            <div style={{ padding: 20 }}>
                <TextButton variant="secondary-low" onClick={m.logout}>
                    ログアウト
                </TextButton>
            </div>
        </MyMobileFrame>
    );
}

const mSection = (pad: string): CSSProperties => ({ padding: pad, borderBottom: `8px solid ${SEED.color.gray50}` });

function SectionHead({ title, more, pc }: { title: string; more?: string; pc: boolean }) {
    const go = useMyGo();
    return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: pc ? 16 : 14 }}>
            <h2 style={{ margin: 0, fontSize: pc ? 18 : 17, fontWeight: 700, color: SEED.color.gray900 }}>{title}</h2>
            {more && (
                <a href={more} onClick={(e) => { e.preventDefault(); go(more); }} style={{ display: 'inline-flex', alignItems: 'center', gap: 2, fontSize: pc ? 13 : 12, color: SEED.color.gray600, textDecoration: 'none' }}>
                    すべて見る
                    <MIcon d={MI.chevron} size={14} />
                </a>
            )}
        </div>
    );
}

function MobileProfile({ m }: { m: MyModel }) {
    const go = useMyGo();
    const me = m.me!;
    const name = displayName(me);
    const stats = [
        { label: '予約', n: m.reservations.data?.length, path: '/mypage/reservations' },
        { label: '進行中', n: m.reservations.data ? m.active : undefined, path: '/mypage/reservations' },
        { label: 'お見積もり', n: m.quotes.length, path: '/mypage/estimates' },
        { label: 'お気に入り', n: m.wishItems.length, path: '/mypage/wishlist' },
    ];
    return (
        <section style={mSection('20px 20px 20px')}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <Avatar src={me.avatarUrl || me.image} name={name} size={56} />
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <span style={{ fontSize: 18, fontWeight: 700, color: SEED.color.gray900 }}>{name}さん</span>
                    {me.email && <span style={{ fontSize: 12, color: SEED.color.gray600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{me.email}</span>}
                </div>
            </div>
            <div style={{ marginTop: 16, padding: '14px 0', borderRadius: 8, background: SEED.color.gray50, display: 'flex' }}>
                {stats.map((s, i) => (
                    <a
                        key={s.label}
                        href={s.path}
                        onClick={(e) => { e.preventDefault(); go(s.path); }}
                        style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, textDecoration: 'none', borderLeft: i ? `1px solid ${SEED.color.gray200}` : 'none' }}
                    >
                        <span style={{ fontSize: 18, fontWeight: 700, color: SEED.color.gray900 }}>{s.n ?? '–'}</span>
                        <span style={{ fontSize: 12, color: SEED.color.gray600 }}>{s.label}</span>
                    </a>
                ))}
            </div>
        </section>
    );
}

/** The trip in progress, otherwise the nearest departure (deposit still open or confirmed). */
const nextTrip = (list: MyReservation[], today: string) =>
    list.filter((r) => ['wait', 'conf'].includes(bookingState(r, today))).sort((a, b) => (a.start || '9999').localeCompare(b.start || '9999'))[0];

function NextTrip({ m, pc }: { m: MyModel; pc: boolean }) {
    const go = useMyGo();
    const loading = m.reservations.isPending;
    const next = nextTrip(m.bookings, m.today);
    const body = (() => {
        if (loading) return <div style={{ padding: '28px 0', fontSize: 13, color: SEED.color.gray500, textAlign: 'center' }}>読み込み中…</div>;
        if (!next) {
            return (
                <div style={{ padding: pc ? '28px 24px 24px' : '28px 20px 22px', border: `1px dashed ${SEED.color.gray200}`, borderRadius: 8, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, textAlign: 'center' }}>
                    <span style={{ width: 52, height: 52, borderRadius: '50%', background: SEED.color.gray50, color: SEED.color.gray600, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}>
                        <MIcon d={MI.bookings} size={24} />
                    </span>
                    <span style={{ fontSize: 15, fontWeight: 700, color: SEED.color.gray900 }}>{m.bookings.length ? '予定している旅行はありません' : 'まだ予約した旅行はありません'}</span>
                    <span style={{ fontSize: 12, color: SEED.color.gray600 }}>モンゴルツアーを見て、次の旅を計画してみましょう。</span>
                    <div style={{ width: '100%', maxWidth: pc ? 420 : undefined, display: 'flex', gap: 8, marginTop: 14 }}>
                        <MyButton full onClick={() => go('/products')}>ツアーを見る</MyButton>
                        <MyButton full variant="tertiary" onClick={() => go('/custom-estimate')}>お見積もり依頼</MyButton>
                    </div>
                </div>
            );
        }
        const st = bookingState(next, m.today);
        const dd = ddayText(next, m.today);
        const deposit = next.deposit;
        const detail = `/mypage/reservations/${next.id}`;
        const meta = [tripDates(next.start, next.end, pc), next.travelers > 0 ? `大人${next.travelers}名` : ''].filter(Boolean).join(' · ');
        return (
            <>
                <a href={detail} className="my-row" onClick={(e) => { e.preventDefault(); go(detail); }} style={{ display: 'flex', alignItems: 'center', gap: pc ? 18 : 12, textDecoration: 'none' }}>
                    <Thumb src={m.photoOf(next.productId)} alt={next.productName} w={pc ? 96 : 72} h={pc ? 96 : 72} r={8} />
                    <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: pc ? 6 : 4 }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <Chip label={BOOKING_LABEL[st]} tone={st} small={!pc} />
                            {pc ? next.number && <span style={{ fontSize: 12, color: SEED.color.gray500 }}>予約番号 {next.number}</span> : dd && <strong style={{ fontSize: 12, color: SEED.color.mint600 }}>{dd}</strong>}
                        </span>
                        <span className="my-title" style={{ fontSize: pc ? 17 : 15, fontWeight: 700, color: SEED.color.gray900, lineHeight: 1.4 }}>{next.productName}</span>
                        <span style={{ fontSize: pc ? 13 : 12, color: SEED.color.gray600 }}>{meta}</span>
                        {pc && dd && <span style={{ fontSize: 13, color: SEED.color.gray600 }}>出発まで <strong style={{ color: SEED.color.mint600 }}>{dd}</strong></span>}
                    </span>
                    <MIcon d={MI.chevron} size={18} color={SEED.color.gray400} />
                </a>
                {st === 'wait' && deposit > 0 && (
                    <DepositNote amount={yenText(deposit)} pc={pc}>
                        <MyButton size={pc ? 'small' : 'medium'} full={!pc} onClick={() => go(detail)}>PayPalで支払う</MyButton>
                    </DepositNote>
                )}
            </>
        );
    })();

    if (pc) {
        return (
            <MyCard pad="24px">
                <SectionHead title="次の旅行" more={m.bookings.length ? '/mypage/reservations' : undefined} pc />
                {body}
            </MyCard>
        );
    }
    return (
        <section style={mSection('20px 20px 24px')}>
            <SectionHead title="次の旅行" more={m.bookings.length ? '/mypage/reservations' : undefined} pc={false} />
            {body}
        </section>
    );
}

const QUICK = [
    { label: 'お見積もり依頼', path: '/custom-estimate', d: MI.quotes },
    { label: '旅仲間募集', path: '/travel-mates/write', d: MI.mateAdd },
    { label: '口コミを書く', path: '/reviews/write', d: MI.pen },
];

function QuickLinks({ pc }: { pc: boolean }) {
    const go = useMyGo();
    const grid = (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: pc ? 12 : 8 }}>
            {QUICK.map((q) => (
                <a
                    key={q.path}
                    href={q.path}
                    onClick={(e) => { e.preventDefault(); go(q.path); }}
                    style={
                        pc
                            ? { display: 'flex', alignItems: 'center', gap: 12, padding: '16px 18px', background: SEED.color.gray00, border: `1px solid ${SEED.color.gray200}`, borderRadius: 8, textDecoration: 'none', fontSize: 15, fontWeight: 700, color: SEED.color.gray900 }
                            : { height: 84, border: `1px solid ${SEED.color.gray200}`, borderRadius: 8, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, textDecoration: 'none', fontSize: 13, fontWeight: 700, color: SEED.color.gray900 }
                    }
                >
                    {pc ? (
                        <>
                            <span style={{ width: 40, height: 40, borderRadius: 8, background: SEED.color.gray50, color: SEED.color.gray900, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <MIcon d={q.d} size={20} />
                            </span>
                            <span style={{ flex: 1 }}>{q.label}</span>
                            <MIcon d={MI.chevron} size={16} color={SEED.color.gray400} />
                        </>
                    ) : (
                        <>
                            <MIcon d={q.d} size={22} color={SEED.color.gray900} />
                            {q.label}
                        </>
                    )}
                </a>
            ))}
        </div>
    );
    return pc ? grid : <section style={mSection('16px 20px')}>{grid}</section>;
}

function QuoteLine({ q, pc }: { q: MyQuote; pc: boolean }) {
    const go = useMyGo();
    const photo = quotePhoto(q);
    const path = quotePath(q);
    const st = quoteState(q.status);
    return (
        <a href={path} className="my-row" onClick={(e) => { e.preventDefault(); go(path); }} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', textDecoration: 'none' }}>
            <Thumb src={photo.src} alt={photo.alt} w={pc ? 56 : 52} h={pc ? 56 : 52} r={6} />
            <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Chip label={quoteLabel(q.status)} tone={st === 'arrived' ? 'arrived' : st === 'cancel' ? 'cancel' : 'plain'} small />
                    {q.createdAt && <span style={{ fontSize: 11, color: SEED.color.gray500 }}>{shortDay(q.createdAt)}依頼</span>}
                </span>
                <span className="my-title" style={{ fontSize: 14, fontWeight: 700, color: SEED.color.gray900, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{quoteTitle(q)}</span>
                {(q.period || q.headcount) && <span style={{ fontSize: 12, color: SEED.color.gray600 }}>{[quotePeriod(q.period), q.headcount].filter(Boolean).join(' · ')}</span>}
            </span>
            <MIcon d={MI.chevron} size={16} color={SEED.color.gray400} />
        </a>
    );
}

function RecentQuotes({ m, pc }: { m: MyModel; pc: boolean }) {
    const go = useMyGo();
    const list = m.quotes.slice(0, 2);
    let body: ReactNode;
    if (m.me && m.quotesQuery.isPending) {
        body = <div style={{ padding: '20px 0', fontSize: 13, color: SEED.color.gray500, textAlign: 'center' }}>読み込み中…</div>;
    } else if (list.length) {
        body = list.map((q, i) => (
            <div key={q.id} style={{ borderTop: i ? `1px solid ${SEED.color.gray100}` : 'none' }}>
                <QuoteLine q={q} pc={pc} />
            </div>
        ));
    } else {
        body = (
            <div style={{ padding: pc ? '20px 22px' : '18px 16px', border: `1px dashed ${SEED.color.gray200}`, borderRadius: 8, display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ fontSize: 14, fontWeight: 700, color: SEED.color.gray900 }}>まだお見積もりのご依頼はありません</span>
                    <span style={{ fontSize: 12, lineHeight: 1.6, color: SEED.color.gray600 }}>日程と人数をお知らせいただければ、お見積もりをお送りします。</span>
                </span>
                <MyButton variant="tertiary" size="small" onClick={() => go('/custom-estimate')}>{pc ? 'お見積もりを依頼する' : '依頼する'}</MyButton>
            </div>
        );
    }
    const more = m.quotes.length ? '/mypage/estimates' : undefined;
    if (pc) {
        return (
            <MyCard pad="24px">
                <SectionHead title="最近のお見積もり依頼" more={more} pc />
                {body}
            </MyCard>
        );
    }
    return (
        <section style={mSection('20px 20px 24px')}>
            <SectionHead title="最近のお見積もり依頼" more={more} pc={false} />
            {body}
        </section>
    );
}

function MobileMenu({ m }: { m: MyModel }) {
    const go = useMyGo();
    return (
        <>
            {MY_MENU.map((g) => (
                <section key={g.group} style={mSection('16px 20px 8px')}>
                    <p style={{ margin: '0 0 4px', fontSize: 12, color: SEED.color.gray500 }}>{g.group}</p>
                    {g.items.filter((it) => it.key !== 'top').map((it) => {
                        const n = it.key === 'bookings' || it.key === 'notices' ? m.counts[it.key] : 0;
                        return (
                            <a
                                key={it.key}
                                href={it.path}
                                onClick={(e) => { e.preventDefault(); go(it.path); }}
                                style={{ height: 52, display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none', color: SEED.color.gray900 }}
                            >
                                <MIcon d={it.d} size={20} color={SEED.color.gray700} />
                                <span style={{ fontSize: 15 }}>{it.label}</span>
                                {!!n && <CountPill n={n} />}
                                <MIcon d={MI.chevron} size={16} color={SEED.color.gray400} style={{ marginLeft: n ? 0 : 'auto' }} />
                            </a>
                        );
                    })}
                </section>
            ))}
        </>
    );
}
