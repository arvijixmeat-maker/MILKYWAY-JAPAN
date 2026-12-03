import { useNavigate } from 'react-router-dom';
import { SIcon } from '../common-shell/ShellIcons';
import { MobileShell } from '../mobile/MobileShell';
import { BkButton, CloseBarButton, LineButton, PayPalLine, StepperM, Thumb } from '../reservation-shared/BookingParts';
import { PayButton, ProgressM } from '../reservation-shared/BookingDone';
import { BI, balanceOf, bareName, yenJa, type CompleteStepProps } from '../reservation-shared/bookingShared';
import { SEED } from '../../design-system';

/**
 * お申込み完了 on mobile (Claude Design: BookingM3) — reservation number, progress, the PayPal deposit
 * (also in the sticky bottom bar) and what was booked.
 */
export function ReservationCompleteMobile(props: CompleteStepProps) {
    const { productName, image, period, people, reservationNo, total, deposit, payUrl, payState } = props;
    const navigate = useNavigate();
    const name = bareName(productName);
    const hasDeposit = deposit > 0;
    const balance = balanceOf({ total, deposit, local: 0 });
    const home = () => navigate('/');
    const band = { padding: '24px 20px', borderBottom: `8px solid ${SEED.color.gray50}` } as const;

    const line = (k: string, sub: string, v: string, green?: boolean, last?: boolean) => (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, padding: '12px 0', borderBottom: last ? 'none' : `1px solid ${SEED.color.gray100}` }}>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <span style={{ fontSize: 13, color: SEED.color.gray700 }}>{k}</span>
                {sub && <span style={{ fontSize: 11, color: SEED.color.gray500 }}>{sub}</span>}
            </span>
            <span style={{ fontSize: 15, fontWeight: 700, color: green ? SEED.color.mint600 : SEED.color.gray900, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{v}</span>
        </div>
    );

    return (
        <MobileShell
            title="お申込み完了"
            onBack={home}
            barActions={<CloseBarButton onClick={home} />}
            footer={false}
            bottomBar={hasDeposit && payState !== 'paid' ? (
                <div style={{ position: 'sticky', bottom: 0, zIndex: 30, background: SEED.color.gray00, borderTop: `1px solid ${SEED.color.gray200}`, padding: '10px 16px calc(14px + env(safe-area-inset-bottom))' }}>
                    <PayButton url={payUrl} state={payState} />
                </div>
            ) : undefined}
        >
            <div lang="ja" style={{ background: SEED.color.gray00, color: SEED.color.gray900 }}>
                <StepperM step={3} />

                <section style={{ ...band, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
                    <span style={{ width: 56, height: 56, borderRadius: 9999, background: SEED.color.gray50, color: SEED.color.mint500, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <SIcon d={BI.check} size={28} width={2.4} />
                    </span>
                    <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, lineHeight: 1.4 }}>ご予約のお申込みが<br />完了しました</h1>
                    <p style={{ margin: 0, fontSize: 13, lineHeight: 1.7, color: SEED.color.gray600 }}>
                        ご予約内容はマイページでご確認いただけます。
                        {hasDeposit && 'PayPalで予約金をお支払いいただくと、担当者が確認のうえご予約が確定します。'}
                    </p>
                    {reservationNo && (
                        <span style={{ height: 32, padding: '0 14px', borderRadius: 9999, background: SEED.color.gray50, display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12, color: SEED.color.gray600 }}>
                            予約番号
                            <strong style={{ fontSize: 14, letterSpacing: '0.04em', color: SEED.color.gray900 }}>{reservationNo}</strong>
                        </span>
                    )}
                    <div style={{ alignSelf: 'stretch', marginTop: 8, padding: '16px 16px 14px', borderRadius: 8, border: `1px solid ${SEED.color.gray200}`, textAlign: 'left' }}>
                        <ProgressM paid={payState === 'paid'} />
                    </div>
                </section>

                {hasDeposit && (
                    <section style={band}>
                        <span style={{ display: 'inline-flex', height: 24, padding: '0 10px', borderRadius: 9999, background: SEED.color.gray50, color: SEED.color.gray900, fontSize: 12, fontWeight: 700, alignItems: 'center' }}>次のステップ</span>
                        <h2 style={{ margin: '10px 0 4px', fontSize: 17, fontWeight: 700 }}>予約金をお支払いください</h2>
                        <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: SEED.color.gray600 }}>下のボタンからPayPalでお支払いください。クレジットカードもご利用いただけます。</p>
                        <div style={{ marginTop: 16, padding: 16, borderRadius: 8, background: SEED.color.gray50 }}>
                            <PayPalLine small />
                            <p style={{ margin: '8px 0 0', fontSize: 12, lineHeight: 1.6, color: SEED.color.gray700 }}>お支払いリンクは、ご登録のメールアドレスにもお送りしています。</p>
                        </div>
                        <div style={{ marginTop: 14, display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
                            <span style={{ fontSize: 13, color: SEED.color.gray700 }}>お支払いいただく予約金</span>
                            <span style={{ fontSize: 24, fontWeight: 700, color: SEED.color.mint600, fontVariantNumeric: 'tabular-nums' }}>{yenJa(deposit)}</span>
                        </div>
                        <p style={{ margin: '10px 0 0', fontSize: 12, lineHeight: 1.6, color: SEED.color.gray500 }}>
                            期限までにお支払いが確認できない場合、ご予約が取り消しとなることがあります。お支払いを確認できしだい、予約確定のお知らせをメールでお送りします。
                        </p>
                    </section>
                )}

                <section style={{ padding: '24px 20px 32px' }}>
                    <h2 style={{ margin: '0 0 14px', fontSize: 17, fontWeight: 700 }}>お申込み内容</h2>
                    <div style={{ display: 'flex', gap: 12, alignItems: 'center', paddingBottom: 14, borderBottom: `1px solid ${SEED.color.gray100}` }}>
                        <Thumb src={image} size={56} radius={6} alt={name} />
                        <span style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
                            <span style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.4 }}>{name}</span>
                            <span style={{ fontSize: 12, color: SEED.color.gray600 }}>{[period, people > 0 && `大人 ${people}名`].filter(Boolean).join(' · ')}</span>
                        </span>
                    </div>
                    {line('旅行代金の合計', '', yenJa(total), false, !hasDeposit)}
                    {hasDeposit && line('予約金', 'PayPal · 今お支払い', yenJa(deposit), true)}
                    {hasDeposit && line('現地でお支払いの残金', '旅行中にガイドへ日本円の現金でお支払い', yenJa(balance), false, true)}
                    <div style={{ marginTop: 20, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        <BkButton variant="tertiary" onClick={home} style={{ height: 48, fontSize: 14 }}>ホームへ</BkButton>
                        <LineButton label="LINEでお問い合わせ" height={48} style={{ fontSize: 13 }} />
                    </div>
                    {!hasDeposit && (
                        <BkButton onClick={() => navigate('/mypage/reservations')} style={{ marginTop: 8 }}>マイページで予約を確認</BkButton>
                    )}
                </section>
            </div>
        </MobileShell>
    );
}
