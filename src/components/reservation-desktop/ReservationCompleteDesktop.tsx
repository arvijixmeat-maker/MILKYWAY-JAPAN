import { useNavigate } from 'react-router-dom';
import { SIcon } from '../common-shell/ShellIcons';
import { BkButton, BookingPagePC, LineButton, PayPalLine, Thumb } from '../reservation-shared/BookingParts';
import { PayButton, ProgressPC } from '../reservation-shared/BookingDone';
import { BI, balanceOf, bareName, yenJa, type CompleteStepProps } from '../reservation-shared/bookingShared';
import { SEED } from '../../design-system';

/**
 * お申込み完了 on PC (Claude Design: Booking3) — reservation number, the four-step progress,
 * the PayPal deposit button and the booking summary.
 */
export function ReservationCompleteDesktop(props: CompleteStepProps) {
    const { productName, image, period, people, reservationNo, total, deposit } = props;
    const navigate = useNavigate();
    const name = bareName(productName);
    const balance = balanceOf({ total, deposit, local: 0 });
    const hasDeposit = deposit > 0;

    const line = (k: string, sub: string, v: string, green?: boolean, last?: boolean) => (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, padding: last ? '12px 0 0' : '12px 0', borderBottom: last ? 'none' : `1px solid ${SEED.color.gray100}` }}>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <span style={{ fontSize: 13, color: SEED.color.gray600 }}>{k}</span>
                {sub && <span style={{ fontSize: 11, color: SEED.color.gray500 }}>{sub}</span>}
            </span>
            <span style={{ fontSize: 14, fontWeight: 700, color: green ? SEED.color.mint600 : SEED.color.gray900, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{v}</span>
        </div>
    );

    return (
        <BookingPagePC step={3} title="お申込み完了" sub={hasDeposit ? '予約金のお支払いが確認できしだい、ご予約が確定します。' : '担当者が内容を確認のうえ、ご連絡いたします。'} productName={productName}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <section style={{ background: SEED.color.gray00, border: `1px solid ${SEED.color.gray200}`, borderRadius: 8, padding: '36px 40px 32px' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 24 }}>
                        <div style={{ display: 'flex', gap: 18, alignItems: 'flex-start' }}>
                            <span style={{ flex: 'none', width: 52, height: 52, borderRadius: 8, background: SEED.color.gray50, color: SEED.color.mint500, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <SIcon d={BI.check} size={28} width={2.4} />
                            </span>
                            <div>
                                <h2 style={{ margin: '0 0 8px', fontSize: 26, fontWeight: 700, color: SEED.color.gray900 }}>ご予約のお申込みが完了しました</h2>
                                <p style={{ margin: 0, fontSize: 15, lineHeight: 1.7, color: SEED.color.gray600 }}>
                                    ご予約内容はマイページでご確認いただけます。
                                    {hasDeposit && (
                                        <>
                                            <br />
                                            PayPalで予約金をお支払いいただくと、担当者が確認のうえ<strong style={{ color: SEED.color.gray900 }}>ご予約が確定</strong>します。
                                        </>
                                    )}
                                </p>
                            </div>
                        </div>
                        {reservationNo && (
                            <div style={{ flex: 'none', textAlign: 'right' }}>
                                <span style={{ display: 'block', fontSize: 12, color: SEED.color.gray600 }}>予約番号</span>
                                <strong style={{ display: 'block', marginTop: 4, fontSize: 18, letterSpacing: '0.04em', color: SEED.color.gray900 }}>{reservationNo}</strong>
                            </div>
                        )}
                    </div>
                    <ProgressPC paid={props.payState === 'paid'} />
                </section>

                <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start' }}>
                    <div style={{ flex: '1 1 auto', minWidth: 0 }}>
                        <section style={{ background: SEED.color.gray00, border: `1px solid ${SEED.color.gray200}`, borderRadius: 8, overflow: 'hidden' }}>
                            <div style={{ padding: '28px 32px 0' }}>
                                <span style={{ display: 'inline-flex', height: 24, padding: '0 10px', borderRadius: 9999, background: SEED.color.gray50, color: SEED.color.gray900, fontSize: 12, fontWeight: 700, alignItems: 'center' }}>次のステップ</span>
                                <h2 style={{ margin: '12px 0 4px', fontSize: 20, fontWeight: 700, color: SEED.color.gray900 }}>{hasDeposit ? '予約金をお支払いください' : '担当者からのご連絡をお待ちください'}</h2>
                                <p style={{ margin: 0, fontSize: 14, color: SEED.color.gray600 }}>
                                    {hasDeposit ? '下のボタンからPayPalでお支払いください。クレジットカードもご利用いただけます。' : 'ご予約内容を確認し、メールでご案内いたします。'}
                                </p>
                            </div>
                            {hasDeposit && (
                                <>
                                    <div style={{ margin: '24px 32px 0', display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', paddingBottom: 20, borderBottom: `1px dashed ${SEED.color.gray200}` }}>
                                        <span style={{ fontSize: 14, color: SEED.color.gray700 }}>お支払いいただく予約金 <span style={{ color: SEED.color.gray500 }}>· PayPal</span></span>
                                        <span style={{ fontSize: 32, fontWeight: 700, color: SEED.color.mint600, fontVariantNumeric: 'tabular-nums' }}>{yenJa(deposit)}</span>
                                    </div>
                                    <div style={{ margin: '20px 32px 0', padding: '20px 22px', borderRadius: 8, background: SEED.color.gray50 }}>
                                        <PayPalLine />
                                        <p style={{ margin: '8px 0 0', fontSize: 13, lineHeight: 1.6, color: SEED.color.gray700 }}>お支払いリンクは、ご登録のメールアドレスにもお送りしています。</p>
                                    </div>
                                    <p style={{ margin: '14px 32px 0', fontSize: 12, lineHeight: 1.6, color: SEED.color.gray500 }}>
                                        期限までにお支払いが確認できない場合、ご予約が取り消しとなることがあります。お支払いを確認できしだい、予約確定のお知らせをメールでお送りします。
                                    </p>
                                </>
                            )}
                            <div style={{ padding: '24px 32px 28px', display: 'flex', gap: 10 }}>
                                {hasDeposit ? (
                                    <PayButton url={props.payUrl} state={props.payState} />
                                ) : (
                                    <BkButton onClick={() => navigate('/mypage/reservations')}>マイページで予約を確認</BkButton>
                                )}
                            </div>
                        </section>
                    </div>

                    <aside aria-label="お申込み内容" style={{ flex: '0 0 360px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                        <section style={{ background: SEED.color.gray00, border: `1px solid ${SEED.color.gray200}`, borderRadius: 8, padding: '20px 22px' }}>
                            <h2 style={{ margin: '0 0 14px', fontSize: 16, fontWeight: 700, color: SEED.color.gray900 }}>お申込み内容</h2>
                            <div style={{ display: 'flex', gap: 12, paddingBottom: 16, borderBottom: `1px solid ${SEED.color.gray100}` }}>
                                <Thumb src={image} size={64} radius={6} alt={name} />
                                <span style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                                    <span style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.4, color: SEED.color.gray900 }}>{name}</span>
                                    <span style={{ display: 'flex', flexDirection: 'column', gap: 2, fontSize: 12, color: SEED.color.gray600 }}>
                                        {period && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><SIcon d={BI.calendar} size={13} width={1.6} />{period}</span>}
                                        {people > 0 && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><SIcon d={BI.people} size={13} width={1.6} />大人 {people}名</span>}
                                    </span>
                                </span>
                            </div>
                            {line('旅行代金の合計', '', yenJa(total), false, !hasDeposit)}
                            {hasDeposit && line('予約金', 'PayPal · 今お支払い', yenJa(deposit), true)}
                            {hasDeposit && line('現地でお支払いの残金', '旅行中にガイドへ日本円の現金でお支払い', yenJa(balance), false, true)}
                        </section>
                        <BkButton variant="tertiary" onClick={() => navigate('/')}>ホームへ</BkButton>
                        <LineButton label="LINEで問い合わせる" />
                    </aside>
                </div>
            </div>
        </BookingPagePC>
    );
}
