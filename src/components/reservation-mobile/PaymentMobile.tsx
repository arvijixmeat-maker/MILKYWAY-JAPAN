import { useNavigate } from 'react-router-dom';
import { DEPOSIT_POLICY } from '../../constants/company';
import { S } from '../common-shell/seed';
import { MobileShell } from '../mobile/MobileShell';
import {
    AgreeBox, BkButton, BottomBarM, Bullets, CancelPolicy, CloseBarButton, Field, LineButton, PayPalLine, SectionM, StepperM,
    TourHeadM, TripRows,
} from '../reservation-shared/BookingParts';
import {
    BK_CANCEL_NOTES, BK_CSS, BK_FLOW, BK_PAY_NOTES, BK_RED, balanceOf, bareName, durationLabel, inputStyle, packageLabelOf,
    perPersonNote, textareaStyle, totalNoteOf, tripRows, useRegionName, yenJa, type CustomerInfo, type PaymentStepProps,
} from '../reservation-shared/bookingShared';

/**
 * STEP 2 on mobile (Claude Design: BookingM2) — the chosen trip, the customer form, the amounts,
 * the PayPal deposit and the cancel rule. Validation and submit live in src/pages/Payment.tsx.
 */
export function PaymentMobile(props: PaymentStepProps) {
    const {
        product, nights, days, totalPeople, priceBreakdown, customerInfo, setCustomerInfo, memo, setMemo,
        agreeToTerms, setAgreeToTerms, isProcessing, fieldError, onFieldEdit, onSubmit, onBack,
    } = props;
    const navigate = useNavigate();
    const region = useRegionName(product.category);
    const length = durationLabel(nights, days, product.duration);
    const rows = tripRows(props);
    const totalNote = totalNoteOf(props);
    const balance = balanceOf(priceBreakdown);
    const depNote = perPersonNote(priceBreakdown.deposit, totalPeople);
    const hasDeposit = priceBreakdown.deposit > 0;
    const err = (f: string) => (fieldError?.field === f ? fieldError.msg : undefined);
    const set = (k: keyof CustomerInfo, v: string) => {
        setCustomerInfo({ ...customerInfo, [k]: v });
        onFieldEdit(k);
    };
    const button = isProcessing
        ? <BkButton disabled>送信中…</BkButton>
        : agreeToTerms
            ? <BkButton onClick={onSubmit}>予約を申し込む</BkButton>
            : <BkButton disabled style={{ padding: '0 8px', fontSize: 13, whiteSpace: 'nowrap' }}>規約への同意が必要です</BkButton>;

    return (
        <MobileShell
            title="予約する"
            onBack={onBack}
            barActions={<CloseBarButton onClick={() => navigate(product.id ? `/products/${product.id}` : '/')} />}
            footer={false}
            bottomBar={(
                <BottomBarM
                    caption={hasDeposit ? <><strong style={{ color: S.g900 }}>今お支払い</strong> · 予約金</> : '旅行代金の合計'}
                    amount={yenJa(hasDeposit ? priceBreakdown.deposit : priceBreakdown.total)}
                    button={button}
                    error={err('form')}
                />
            )}
        >
            <style>{BK_CSS}</style>
            <div lang="ja" style={{ background: S.white, color: S.g900 }}>
                <TourHeadM image={product.mainImages?.[0]} name={bareName(product.name)} meta={[packageLabelOf(product), region, length].filter(Boolean).join(' · ')} />
                <StepperM step={2} />

                <SectionM
                    n={1}
                    title="選択した旅行内容"
                    right={<button type="button" onClick={onBack} style={{ flex: 'none', border: 'none', background: 'transparent', padding: 0, fontFamily: 'inherit', fontSize: 13, color: S.g700, textDecoration: 'underline', textUnderlineOffset: 3, cursor: 'pointer' }}>変更</button>}
                >
                    <TripRows compact rows={rows} />
                    {err('date') && <p role="alert" style={{ margin: '10px 0 0', fontSize: 12, color: BK_RED }}>{err('date')}</p>}
                </SectionM>

                <SectionM n={2} title="ご予約者情報" sub="ローマ字はパスポートと同じ表記でご入力ください">
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                        <Field label="お名前（漢字）" required field="name" error={err('name')}>
                            <input type="text" autoComplete="name" placeholder="山田 花子" value={customerInfo.name} onChange={(e) => set('name', e.target.value)} style={inputStyle(50, !!err('name'))} />
                        </Field>
                        <Field label="お名前（ローマ字・パスポート表記）" required field="nameRomaji" error={err('nameRomaji')}>
                            <input type="text" autoComplete="off" autoCapitalize="characters" placeholder="YAMADA HANAKO" value={customerInfo.nameRomaji} onChange={(e) => set('nameRomaji', e.target.value)} onBlur={(e) => set('nameRomaji', e.target.value.toUpperCase())} style={{ ...inputStyle(50, !!err('nameRomaji')), textTransform: 'uppercase' }} />
                        </Field>
                        <Field label="携帯電話番号" required field="phone" error={err('phone')} hint="現地でのご連絡に使用します。">
                            <input type="tel" autoComplete="tel" placeholder="090-1234-5678" value={customerInfo.phone} onChange={(e) => set('phone', e.target.value)} style={inputStyle(50, !!err('phone'))} />
                        </Field>
                        <Field label="メールアドレス" required field="email" error={err('email')} hint="お申込み内容とPayPalのお支払いリンクをこのアドレスにお送りします。">
                            <input type="email" autoComplete="email" placeholder="example@email.com" value={customerInfo.email} onChange={(e) => set('email', e.target.value)} style={inputStyle(50, !!err('email'))} />
                        </Field>
                        <Field label="ご要望・特記事項" field="memo">
                            <textarea placeholder="食物アレルギーやご希望のオプションなどがあればご記入ください" value={memo} onChange={(e) => setMemo(e.target.value)} style={textareaStyle(96)} />
                        </Field>
                    </div>
                </SectionM>

                <SectionM n={3} title="お支払い金額">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, paddingBottom: hasDeposit ? 14 : 0, borderBottom: hasDeposit ? `1px solid ${S.g100}` : 'none' }}>
                        <span style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <span style={{ fontSize: 14, color: S.g700 }}>旅行代金の合計</span>
                            {totalNote && <span style={{ fontSize: 12, color: S.g600 }}>{totalNote}</span>}
                        </span>
                        <span style={{ fontSize: 17, fontWeight: 700, color: S.g900, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{yenJa(priceBreakdown.total)}</span>
                    </div>
                    {hasDeposit && (
                        <>
                            <div style={{ marginTop: 14, padding: '14px 16px', borderRadius: 12, background: S.g50, border: `1px solid ${S.g200}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                                <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                    <span style={{ fontSize: 14, fontWeight: 700, color: S.g900 }}>今お支払いいただく予約金</span>
                                    <span style={{ fontSize: 11, color: S.g600 }}>PayPal{depNote && ` · ${depNote}`}</span>
                                </span>
                                <span style={{ fontSize: 20, fontWeight: 700, color: S.brand600, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{yenJa(priceBreakdown.deposit)}</span>
                            </div>
                            <div style={{ marginTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
                                <span style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                    <span style={{ fontSize: 14, color: S.g700 }}>現地でお支払いいただく残金</span>
                                    <span style={{ fontSize: 12, color: S.g600 }}>モンゴル到着後、ガイドへ日本円の現金でお支払い</span>
                                </span>
                                <span style={{ fontSize: 15, fontWeight: 700, color: S.g900, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{yenJa(balance)}</span>
                            </div>
                        </>
                    )}
                </SectionM>

                <SectionM n={4} title="予約金のお支払い方法" sub="お申込み後、PayPalで予約金をお支払いください。担当者が確認し、予約確定をメールでお知らせします。">
                    <div style={{ border: `1px solid ${S.g200}`, borderRadius: 14, overflow: 'hidden' }}>
                        <div style={{ padding: 16, background: S.g50 }}>
                            <PayPalLine small />
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 16px' }}>
                            <span style={{ fontSize: 13, color: S.g700 }}>お支払いいただく予約金</span>
                            <span style={{ fontSize: 19, fontWeight: 700, color: S.brand600, fontVariantNumeric: 'tabular-nums' }}>{yenJa(priceBreakdown.deposit)}</span>
                        </div>
                    </div>
                    <ol aria-label="お手続きの流れ" style={{ margin: '16px 0 0', padding: '14px 16px', borderRadius: 12, background: S.g50, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {BK_FLOW.map((t, i) => (
                            <li key={t} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: S.g900 }}>
                                <span style={{ flex: 'none', width: 20, height: 20, borderRadius: 9999, background: i === 0 ? S.g900 : S.white, color: i === 0 ? S.white : S.g700, border: i === 0 ? 'none' : `1.5px solid ${S.g200}`, fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' }}>{i + 1}</span>
                                {t}
                            </li>
                        ))}
                    </ol>
                    <div style={{ marginTop: 14 }}>
                        <Bullets compact items={BK_PAY_NOTES} />
                    </div>
                    <LineButton label="お支払いのご質問はLINEで" height={44} style={{ marginTop: 14, fontSize: 13 }} />
                </SectionM>

                <SectionM n={5} title="キャンセル規定" last>
                    <CancelPolicy compact policy={DEPOSIT_POLICY} />
                    <div style={{ marginTop: 12 }}>
                        <Bullets compact items={BK_CANCEL_NOTES} />
                    </div>
                    <div style={{ marginTop: 18 }}>
                        <AgreeBox compact on={agreeToTerms} onToggle={() => { setAgreeToTerms(!agreeToTerms); onFieldEdit('terms'); }} error={err('terms')} />
                    </div>
                </SectionM>
            </div>
        </MobileShell>
    );
}
