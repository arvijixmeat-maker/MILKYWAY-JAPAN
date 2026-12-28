import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { COMPANY_INFO } from '../../constants/company';
import { GuideDetailModal, AccommodationDetailModal } from '../common/DetailModals';
import { toTourDateKey } from '../../utils/formatDate';
import { computeDays, paymentSummary, parseImage, type Accommodation, type ReservationDetail } from '../../utils/reservationDetail';
import { customerHistoryText, historyAt } from '../../lib/customerMail';
import { isInternalHistoryEntry, localizeHistoryDescription } from '../../utils/reservationHistory';
import { isUsableImage } from '../desktop-primitives/mwTokens';
import { LINE_URL } from '../common-shell/seed';
import { kindLabel } from '../../lib/tourKind';
import { Chip, MIcon, MyButton, MyLoading, MyMobileFrame, MyPcFrame, Thumb } from './MyParts';
import { BOOKING_LABEL, MI, bookingState, ddayText, stampText, tripDates, useMyGo, useMyModel, yenText, type BookingState, type MyModel } from './mySeed';
import { BoxButtonLink, SEED, TextButton } from '../../design-system';
import { productPath as tourPathOf } from '../../lib/tourPath';

type Detail = ReservationDetail & { productId?: string; paypalPayUrl?: string | null };

/** 予約詳細 (Claude Design: MyBookingDetail / MyBookingDetailDone / MyBookingDetailMobile). */
export function MyBookingDetail({ pc }: { pc: boolean }) {
    const m = useMyModel();
    const go = useMyGo();
    const { id = '' } = useParams();
    const { data: r, isPending, error } = useQuery<Detail>({
        queryKey: ['myPage', 'reservation', id],
        enabled: !!id && !!m.me,
        retry: false,
        queryFn: () => api.reservations.get(id),
    });

    const crumbs = [{ label: 'ホーム', path: '/' }, { label: 'マイページ', path: '/mypage' }, { label: '予約履歴', path: '/mypage/reservations' }, { label: '予約詳細' }];
    let body: ReactNode;
    if (m.me && isPending) body = <MyLoading />;
    else if (error || !r) {
        body = (
            <div style={{ padding: '72px 20px 96px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, textAlign: 'center' }}>
                <p style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>予約が見つかりません</p>
                <p style={{ margin: 0, fontSize: 13, color: SEED.color.gray600 }}>URLをご確認いただくか、予約履歴からお選びください。</p>
                <MyButton style={{ marginTop: 10 }} onClick={() => go('/mypage/reservations')}>予約履歴へ</MyButton>
            </div>
        );
    } else body = <DetailBody r={r} m={m} pc={pc} />;

    if (pc) {
        return (
            <MyPcFrame m={m} current="bookings" crumbs={crumbs.slice(1)} bare>
                {body}
            </MyPcFrame>
        );
    }
    return (
        <MyMobileFrame m={m} title="予約詳細" back="/mypage/reservations">
            {body}
        </MyMobileFrame>
    );
}

const DOT: Record<BookingState, string> = { wait: SEED.color.gray900, conf: SEED.color.mint500, done: SEED.color.gray500, cancel: SEED.color.gray500 };

function DetailBody({ r, m, pc }: { r: Detail; m: MyModel; pc: boolean }) {
    const go = useMyGo();
    const [guideOpen, setGuideOpen] = useState(false);
    const [stay, setStay] = useState<{ accommodation: Accommodation; day: number } | null>(null);
    const [allHistory, setAllHistory] = useState(false);
    // 관리자 메모(admin_memo) 같은 내부 항목은 고객 타임라인에 절대 보여 주지 않는다 (서버에서도 걸러지지만 이중으로 막는다)
    const history = useMemo(() => [...(r.history || [])].filter((h) => h && !isInternalHistoryEntry(h) && !!customerHistoryText(h)).reverse(), [r.history]);

    const start = toTourDateKey(r.startDate);
    const end = toTourDateKey(r.endDate);
    const st = bookingState({ status: r.status, start, end }, m.today);
    const dd = st === 'wait' || st === 'conf' ? ddayText({ start, end }, m.today) : '';
    const number = r.reservationNumber || r.id.slice(0, 8).toUpperCase();
    const people = r.totalPeople ?? r.travelers ?? 0;
    const span = computeDays(start, end);
    const product = r.productId ? m.productById.get(r.productId) : undefined;
    const photo = m.photoOf(r.productId || '');
    const tags = [product ? kindLabel(product) : '', product ? m.regionOf(product) : ''].filter(Boolean);
    const pay = paymentSummary(r as unknown as Record<string, unknown>);
    const itineraryUrl = r.itineraryUrl || r.itineraryTemplateId ? `/documents/itinerary/${r.id}` : '';
    const contractUrl = r.contractUrl ? `/documents/contract/${r.id}` : '';
    const stays = r.dailyAccommodations || [];
    const guide = r.assignedGuide;
    const productPath = r.productId ? tourPathOf(r.productId) : '';

    const statusPill = (
        <span style={{ height: pc ? 32 : 26, padding: pc ? '0 14px' : '0 10px', borderRadius: 9999, border: `1px solid ${SEED.color.gray200}`, background: SEED.color.gray00, display: 'inline-flex', alignItems: 'center', gap: pc ? 8 : 6, fontSize: pc ? 13 : 12, fontWeight: 700, color: SEED.color.gray900, flexShrink: 0 }}>
            <span style={{ width: pc ? 7 : 6, height: pc ? 7 : 6, borderRadius: '50%', background: DOT[st] }} />
            {BOOKING_LABEL[st]}
        </span>
    );

    const stats = [
        { label: '期間', value: span ? `${span.nights}泊${span.days}日` : '—' },
        ...(dd ? [{ label: '出発まで', value: dd, accent: true }] : []),
        pc ? { label: '予約番号', value: number } : { label: '人数', value: people > 0 ? `${people}名` : '—' },
    ];

    /* ---------- payment */
    const paymentSection = pay.pb && (
        <Block title="お支払い状況" pc={pc} card>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span style={{ fontSize: 13, color: SEED.color.gray600 }}>支払い済み</span>
                    <span style={{ fontSize: pc ? 26 : 20, fontWeight: 700, color: SEED.color.gray900 }}>
                        {yenText(pay.paid)}
                        <span style={{ fontSize: pc ? 14 : 12, fontWeight: 400, color: SEED.color.gray500 }}> / {yenText(pay.pb.total)}</span>
                    </span>
                </span>
                {pc && pay.paid < pay.pb.total && (
                    <span style={{ fontSize: 13, color: SEED.color.gray600 }}>
                        {pay.depositPaid ? '現地でお支払いいただく残金' : '残りの金額'} <strong style={{ color: SEED.color.gray900 }}>{yenText(pay.pb.total - pay.paid)}</strong>
                    </span>
                )}
            </div>
            <div role="progressbar" aria-valuenow={pay.percent} aria-valuemin={0} aria-valuemax={100} aria-label="お支払いの進み具合" style={{ marginTop: 12, height: pc ? 8 : 6, borderRadius: 9999, background: SEED.color.gray100, overflow: 'hidden' }}>
                <span style={{ display: 'block', width: `${pay.pb.total > 0 ? Math.min(100, (pay.paid / pay.pb.total) * 100) : 0}%`, height: '100%', background: SEED.color.gray900 }} />
            </div>
            <div style={{ marginTop: 8 }}>
                <PayRow
                    pc={pc}
                    label="予約金"
                    chip={pay.depositPaid ? { label: '支払い済み', solid: true } : { label: '未払い' }}
                    sub={pay.depositPaid ? 'PayPal · お支払い確認済み' : 'PayPal · お支払い確認後にご予約確定'}
                    amount={pay.pb.deposit}
                />
                <PayRow
                    pc={pc}
                    label="現地払い"
                    chip={pay.balancePaid ? { label: '支払い済み', solid: true } : pay.depositPaid ? { label: '現地払い予定' } : { label: '未払い' }}
                    sub="モンゴル到着後、ガイドへ日本円の現金でお支払い"
                    amount={pay.pb.local}
                    last
                />
            </div>
            {st === 'cancel' ? null : pay.depositPaid ? (
                <p style={{ margin: '14px 0 0', display: 'flex', alignItems: 'center', gap: 6, fontSize: pc ? 13 : 12, color: SEED.color.gray700 }}>
                    <MIcon d={MI.check} size={18} color={SEED.color.mint500} />
                    {pay.balancePaid ? 'お支払いはすべて完了しました。' : r.status === 'confirmed' ? '予約金のお支払いを確認し、ご予約が確定しました。' : '予約金のお支払いを確認しました。'}
                </p>
            ) : (
                <DepositPay pc={pc} amount={pay.pb.deposit} url={r.paypalPayUrl || ''} />
            )}
        </Block>
    );

    /* ---------- stays */
    const staySection = (
        <Block title={pc ? '宿泊先' : stays.length ? `宿泊先 · ${stays.length}泊` : '宿泊先'} sub={pc ? (stays.length ? `${stays.length}泊` : '日程確定後、日ごとに決まります') : undefined} pc={pc}>
            {stays.length ? (
                <div style={{ display: pc ? 'grid' : 'flex', gridTemplateColumns: '1fr 1fr', flexDirection: 'column', gap: pc ? 10 : 8 }}>
                    {stays.map((s) => {
                        const acc = s.accommodation;
                        const img = parseImage(acc?.images);
                        return (
                            <button
                                key={s.day}
                                type="button"
                                onClick={() => acc && setStay({ accommodation: acc, day: s.day })}
                                style={{ ...tile(pc), padding: pc ? 14 : 12, fontFamily: 'inherit', textAlign: 'left', cursor: acc ? 'pointer' : 'default' }}
                            >
                                {isUsableImage(img) ? (
                                    <Thumb src={img} alt={acc?.name || ''} w={pc ? 72 : 56} h={pc ? 72 : 56} r={6} />
                                ) : (
                                    <IconBox d={MI.bed} size={pc ? 72 : 56} r={6} />
                                )}
                                <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: pc ? 5 : 4 }}>
                                    <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                        <Chip label={`${s.day}日目`} tone="conf" small />
                                        {acc?.type && <span style={{ fontSize: 12, color: SEED.color.gray600 }}>{acc.type}</span>}
                                    </span>
                                    <span style={{ fontSize: pc ? 15 : 14, fontWeight: 700, color: SEED.color.gray900, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{acc?.name || '—'}</span>
                                </span>
                                {acc && <MIcon d={MI.chevron} size={16} color={SEED.color.gray400} />}
                            </button>
                        );
                    })}
                </div>
            ) : (
                <Pending d={MI.bed} title="宿泊先を手配中です" sub="日程が確定しだい、日ごとの宿泊先をお知らせします" pc={pc} />
            )}
        </Block>
    );

    /* ---------- documents */
    const docs = (
        <Block title="旅行書類" sub={pc ? '契約書と旅程表を確認できます。' : undefined} subBelow pc={pc}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: pc ? 10 : 8 }}>
                <DocTile pc={pc} d={MI.map} title="確定旅程表" href={itineraryUrl} ready="日程と宿泊先を確認しましょう" pending="担当者が作成すると、ここに表示されます" />
                <DocTile pc={pc} d={MI.doc} title="旅行契約書" href={contractUrl} ready="契約内容を確認しましょう" pending="発行されるとメールでもお知らせします" />
            </div>
        </Block>
    );

    /* ---------- guide */
    const guideSection = (
        <Block title="担当ガイド" sub={!guide?.name && pc ? '出発の2週間前までに確定します。' : undefined} subBelow pc={pc}>
            {guide?.name ? (
                <button type="button" onClick={() => setGuideOpen(true)} style={{ ...tile(pc), padding: pc ? 16 : 14, fontFamily: 'inherit', textAlign: 'left', cursor: 'pointer' }}>
                    <span style={{ width: pc ? 52 : 48, height: pc ? 52 : 48, borderRadius: '50%', overflow: 'hidden', flexShrink: 0, background: SEED.color.gray100, color: SEED.color.gray500, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {isUsableImage(guide.image) ? <img src={guide.image} alt={guide.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <MIcon d={MI.user} size={24} />}
                    </span>
                    <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                        <span style={{ fontSize: pc ? 16 : 15, fontWeight: 700, color: SEED.color.gray900 }}>{guide.name}</span>
                        <span style={{ fontSize: 12, color: SEED.color.gray600 }}>ガイド紹介を見る</span>
                    </span>
                    <MIcon d={MI.chevron} size={16} color={SEED.color.gray400} />
                </button>
            ) : (
                <Pending d={MI.user} title="担当ガイドを手配中です" sub={pc ? '確定しだい、メールとサイトの通知でお知らせします' : '出発の2週間前までに確定し、メールとサイトの通知でお知らせします'} pc={pc} />
            )}
        </Block>
    );

    /* ---------- timeline */
    const shown = allHistory ? history : history.slice(0, 3);
    const timeline = history.length > 0 && (
        <Block title="タイムライン" pc={pc} card={pc} cardPad="20px">
            <ol style={{ position: 'relative', margin: 0, padding: 0, listStyle: 'none' }}>
                <span aria-hidden="true" style={{ position: 'absolute', left: 4, top: 6, bottom: 10, width: 2, background: SEED.color.gray200 }} />
                {shown.map((h, i) => (
                    <li key={i} style={{ position: 'relative', padding: `0 0 ${i === shown.length - 1 ? 0 : pc ? 20 : 18}px ${pc ? 24 : 22}px` }}>
                        <span style={{ position: 'absolute', left: 0, top: 5, width: 10, height: 10, boxSizing: 'border-box', borderRadius: '50%', background: i === 0 ? SEED.color.gray900 : SEED.color.gray00, border: i === 0 ? 'none' : `2px solid ${SEED.color.gray200}` }} />
                        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: pc ? 12 : 8 }}>
                            <span style={{ fontSize: pc ? 14 : 13, lineHeight: 1.5, fontWeight: i === 0 ? 700 : 400, color: i === 0 ? SEED.color.gray900 : SEED.color.gray700 }}>{localizeHistoryDescription(customerHistoryText(h))}</span>
                            <span style={{ fontSize: pc ? 12 : 11, color: SEED.color.gray500, whiteSpace: 'nowrap' }}>{stampText(historyAt(h))}</span>
                        </div>
                    </li>
                ))}
            </ol>
            {history.length > 3 && (
                <TextButton size="small" bold onClick={() => setAllHistory((v) => !v)} aria-expanded={allHistory} style={{ marginTop: 14 }}>
                    {allHistory ? '閉じる' : `すべて見る（${history.length}件）`}
                </TextButton>
            )}
        </Block>
    );

    const help = (
        <section style={pc ? { padding: 20, borderRadius: 8, background: SEED.color.gray100 } : { padding: 20 }}>
            {pc && <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>ご不明な点はありませんか？</h2>}
            <p style={{ margin: pc ? '6px 0 0' : 0, fontSize: 13, lineHeight: 1.6, color: SEED.color.gray600 }}>
                {pc ? '日本語担当スタッフが24時間以内にお答えします。' : 'ご不明な点は、日本語担当スタッフが24時間以内にお答えします。'}
            </p>
            <div style={{ marginTop: 12, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <BoxButtonLink href={LINE_URL} target="_blank" size="small" variant="tertiary" prefix={<MIcon d={MI.line} size={18} color="#06C755" />}>
                    LINEで相談
                </BoxButtonLink>
                <BoxButtonLink href={`mailto:${COMPANY_INFO.email}`} size="small" variant="tertiary" prefix={<MIcon d={MI.mail} size={18} />}>
                    メールで問い合わせ
                </BoxButtonLink>
            </div>
        </section>
    );

    const modals = (
        <>
            <GuideDetailModal guide={guide || null} open={guideOpen} onClose={() => setGuideOpen(false)} />
            <AccommodationDetailModal accommodation={stay?.accommodation || null} day={stay?.day} open={!!stay} onClose={() => setStay(null)} />
        </>
    );

    if (pc) {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <a
                        href="/mypage/reservations"
                        aria-label="予約履歴へ"
                        onClick={(e) => { e.preventDefault(); go('/mypage/reservations'); }}
                        style={{ width: 40, height: 40, borderRadius: '50%', border: `1px solid ${SEED.color.gray200}`, background: SEED.color.gray00, color: SEED.color.gray900, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    >
                        <MIcon d={MI.back} size={18} />
                    </a>
                    <h1 style={{ margin: 0, fontSize: 28, fontWeight: 700 }}>予約詳細</h1>
                    {statusPill}
                </div>
                <div style={{ display: 'flex', gap: 28, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                    <div style={{ flex: '1 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 32 }}>
                        <div style={{ background: SEED.color.gray00, border: `1px solid ${SEED.color.gray200}`, borderRadius: 8, padding: 24 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                                <Thumb src={photo} alt={r.productName} w={160} h={120} r={8} sizes="320px" />
                                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                                    {tags.length > 0 && <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{tags.map((t) => <Chip key={t} label={t} small />)}</span>}
                                    {productPath ? (
                                        <a href={productPath} onClick={(e) => { e.preventDefault(); go(productPath); }} style={{ fontSize: 21, fontWeight: 700, lineHeight: 1.4, color: SEED.color.gray900, textDecoration: 'none' }}>{r.productName}</a>
                                    ) : (
                                        <span style={{ fontSize: 21, fontWeight: 700, lineHeight: 1.4 }}>{r.productName}</span>
                                    )}
                                    <span style={{ display: 'flex', gap: 16, fontSize: 14, color: SEED.color.gray700, flexWrap: 'wrap' }}>
                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><MIcon d={MI.calendar} size={16} />{tripDates(start, end)}</span>
                                        {people > 0 && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><MIcon d={MI.people} size={16} />大人{people}名</span>}
                                    </span>
                                </div>
                            </div>
                            <div style={{ marginTop: 20, paddingTop: 18, borderTop: `1px solid ${SEED.color.gray100}`, display: 'flex' }}>
                                {stats.map((s, i) => (
                                    <div key={s.label} style={{ flex: 1, padding: '0 20px', display: 'flex', flexDirection: 'column', gap: 4, borderLeft: i ? `1px solid ${SEED.color.gray100}` : 'none' }}>
                                        <span style={{ fontSize: 12, color: SEED.color.gray600 }}>{s.label}</span>
                                        <strong style={{ fontSize: 17, color: s.accent ? SEED.color.mint600 : SEED.color.gray900 }}>{s.value}</strong>
                                    </div>
                                ))}
                            </div>
                        </div>
                        {paymentSection}
                        {staySection}
                    </div>
                    <aside aria-label="旅行書類とお問い合わせ" style={{ flex: '0 1 340px', minWidth: 300, display: 'flex', flexDirection: 'column', gap: 32 }}>
                        {docs}
                        {guideSection}
                        {timeline}
                        {help}
                    </aside>
                </div>
                {modals}
            </div>
        );
    }

    return (
        <>
            <section style={{ padding: '16px 20px 20px', borderBottom: `8px solid ${SEED.color.gray50}` }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ fontSize: 12, color: SEED.color.gray600 }}>予約番号 {number}</span>
                    {statusPill}
                </div>
                <a href={productPath || undefined} onClick={(e) => { e.preventDefault(); if (productPath) go(productPath); }} style={{ display: 'block', marginTop: 12, textDecoration: 'none', color: SEED.color.gray900 }}>
                    <Thumb src={photo} alt={r.productName} w="100%" h={180} r={8} sizes="100vw" />
                    <h1 style={{ margin: '14px 0 0', fontSize: 19, fontWeight: 700, lineHeight: 1.4 }}>{r.productName}</h1>
                </a>
                <p style={{ margin: '6px 0 0', fontSize: 13, color: SEED.color.gray600 }}>{[tripDates(start, end), people > 0 ? `大人${people}名` : ''].filter(Boolean).join(' · ')}</p>
                <div style={{ marginTop: 14, padding: '12px 0', borderRadius: 8, background: SEED.color.gray50, display: 'flex' }}>
                    {stats.map((s, i) => (
                        <div key={s.label} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, borderLeft: i ? `1px solid ${SEED.color.gray200}` : 'none' }}>
                            <span style={{ fontSize: 11, color: SEED.color.gray600 }}>{s.label}</span>
                            <strong style={{ fontSize: 15, color: s.accent ? SEED.color.mint600 : SEED.color.gray900 }}>{s.value}</strong>
                        </div>
                    ))}
                </div>
            </section>
            {paymentSection}
            {staySection}
            {docs}
            {guideSection}
            {timeline}
            {help}
            {modals}
        </>
    );
}

const tile = (pc: boolean): CSSProperties => ({
    width: '100%', display: 'flex', alignItems: 'center', gap: pc ? 14 : 12, border: `1px solid ${SEED.color.gray200}`, borderRadius: 8, background: SEED.color.gray00,
    boxSizing: 'border-box', textDecoration: 'none', color: SEED.color.gray900,
});

/** Titled block: a plain section on PC (optionally in a card) and an 8px-divided section on phones. */
function Block({ title, sub, subBelow, pc, card, cardPad = '24px', children }: { title: string; sub?: string; subBelow?: boolean; pc: boolean; card?: boolean; cardPad?: string; children: ReactNode }) {
    const head = (
        <>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: sub && subBelow ? 4 : pc ? 14 : 12 }}>
                <h2 style={{ margin: 0, fontSize: pc ? 18 : 17, fontWeight: 700, color: SEED.color.gray900 }}>{title}</h2>
                {sub && !subBelow && <span style={{ fontSize: 13, color: SEED.color.gray600 }}>{sub}</span>}
            </div>
            {sub && subBelow && <p style={{ margin: '0 0 14px', fontSize: 13, color: SEED.color.gray600 }}>{sub}</p>}
        </>
    );
    if (pc) {
        return (
            <section>
                {head}
                {card ? <div style={{ background: SEED.color.gray00, border: `1px solid ${SEED.color.gray200}`, borderRadius: 8, padding: cardPad }}>{children}</div> : children}
            </section>
        );
    }
    return (
        <section style={{ padding: '20px 20px 24px', borderBottom: `8px solid ${SEED.color.gray50}` }}>
            {head}
            {children}
        </section>
    );
}

function PayRow({ label, chip, sub, amount, pc, last }: { label: string; chip: { label: string; solid?: boolean }; sub: string; amount: number; pc: boolean; last?: boolean }) {
    return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: pc ? '16px 0' : '14px 0', borderBottom: last ? 'none' : `1px solid ${SEED.color.gray100}` }}>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: pc ? 8 : 6, fontSize: pc ? 15 : 14, fontWeight: 700, color: SEED.color.gray900 }}>
                    {label}
                    <Chip label={chip.label} tone={chip.solid ? 'conf' : 'plain'} small />
                </span>
                <span style={{ fontSize: pc ? 12 : 11, lineHeight: 1.5, color: SEED.color.gray600 }}>{sub}</span>
            </span>
            <span style={{ fontSize: pc ? 16 : 15, fontWeight: 700, color: SEED.color.gray900, whiteSpace: 'nowrap' }}>{yenText(amount)}</span>
        </div>
    );
}

/** PayPal box: the invoice link once it has been issued, otherwise a note that it is coming by mail. */
function DepositPay({ amount, url, pc }: { amount: number; url: string; pc: boolean }) {
    return (
        <>
            <div style={{ marginTop: 16, border: `1px solid ${SEED.color.gray200}`, borderRadius: 8, overflow: 'hidden' }}>
                <div style={{ padding: pc ? '18px 20px' : '14px 16px', background: SEED.color.gray50 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: SEED.color.gray600, flexWrap: 'wrap' }}>
                        <MIcon d={MI.wallet} size={18} color={SEED.color.gray900} />
                        <strong style={{ color: SEED.color.gray900 }}>PayPal</strong>
                        <span style={{ width: 1, height: 11, background: SEED.color.gray200 }} />
                        クレジットカード・デビットカードも利用可
                    </div>
                    <p style={{ margin: '8px 0 0', fontSize: 13, lineHeight: 1.6, color: SEED.color.gray700 }}>
                        {url ? 'お支払いリンクは、ご登録のメールアドレスにもお送りしています。' : 'お支払いリンクを準備しています。準備ができしだい、ご登録のメールアドレスにお送りします。'}
                    </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: pc ? '14px 20px' : '12px 16px' }}>
                    <span style={{ fontSize: pc ? 14 : 13, color: SEED.color.gray700 }}>お支払いいただく予約金</span>
                    <span style={{ fontSize: pc ? 20 : 18, fontWeight: 700, color: SEED.color.mint600 }}>{yenText(amount)}</span>
                </div>
            </div>
            <MyButton size="large" full href={url || undefined} external disabled={!url} style={{ marginTop: 14 }}>
                {url ? 'PayPalで予約金を支払う' : 'お支払いリンクの準備中です'}
            </MyButton>
            <p style={{ margin: '10px 0 0', fontSize: 12, color: SEED.color.gray600, textAlign: pc ? 'left' : 'center' }}>PayPalでのお支払いを担当者が確認しだい、ご予約が確定します。</p>
        </>
    );
}

function IconBox({ d, size, r }: { d: string; size: number; r: number }) {
    return (
        <span style={{ width: size, height: size, borderRadius: r, background: SEED.color.gray100, color: SEED.color.gray500, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <MIcon d={d} size={Math.round(size * 0.36)} />
        </span>
    );
}

function DocTile({ d, title, href, ready, pending, pc }: { d: string; title: string; href: string; ready: string; pending: string; pc: boolean }) {
    const inner = (
        <>
            <span style={{ width: pc ? 40 : 36, height: pc ? 40 : 36, borderRadius: 8, background: SEED.color.gray50, color: href ? SEED.color.gray900 : SEED.color.gray500, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <MIcon d={d} size={20} />
            </span>
            <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 700, color: href ? SEED.color.gray900 : SEED.color.gray600 }}>
                    {title}
                    {!href && <Chip label="準備中" small />}
                </span>
                <span style={{ fontSize: pc ? 12 : 11, lineHeight: 1.5, color: SEED.color.gray600 }}>{href ? ready : pending}</span>
            </span>
            {href && <MIcon d={MI.chevron} size={16} color={SEED.color.gray400} />}
        </>
    );
    const st = { ...tile(pc), padding: pc ? 16 : 14 };
    return href ? <a href={href} style={st}>{inner}</a> : <div style={st}>{inner}</div>;
}

function Pending({ d, title, sub, pc }: { d: string; title: string; sub: string; pc: boolean }) {
    return (
        <div style={{ padding: '28px 20px', borderRadius: 8, border: `1px dashed ${SEED.color.gray200}`, background: SEED.color.gray00, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, textAlign: 'center' }}>
            <span style={{ width: 44, height: 44, borderRadius: 8, background: SEED.color.gray50, color: SEED.color.gray700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <MIcon d={d} size={22} />
            </span>
            <span style={{ fontSize: 14, fontWeight: 700, color: SEED.color.gray900 }}>{title}</span>
            <span style={{ fontSize: 12, lineHeight: 1.5, color: SEED.color.gray600, maxWidth: pc ? 360 : undefined }}>{sub}</span>
        </div>
    );
}

