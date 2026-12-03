import { DEPOSIT_POLICY } from '../../constants/company';
import { S } from '../common-shell/seed';
import { SIcon } from '../common-shell/ShellIcons';
import {
    AgreeBox, AsideRow, BkButton, BookingPagePC, Bullets, CancelPolicy, Field, LineButton, PayPalLine, PayTotals, PcColumns,
    SectionPC, SummaryCardPC, TripRows,
} from '../reservation-shared/BookingParts';
import {
    BI, BK_CANCEL_NOTES, BK_CSS, BK_FLOW, BK_PAY_NOTES, BK_RED, balanceOf, bareName, durationLabel, inputStyle, perPersonNote,
    summaryChips, textareaStyle, totalNoteOf, tripRows, useRegionName, yenJa, type CustomerInfo, type PaymentStepProps,
} from '../reservation-shared/bookingShared';

/**
 * STEP 2 on PC (Claude Design: Booking2) — the chosen trip, the customer form, the amounts,
 * how the deposit is paid (PayPal) and the cancel rule. Validation and submit live in src/pages/Payment.tsx.
 */
export function PaymentDesktop(props: PaymentStepProps) {
    const {
        product, nights, days, totalPeople, priceBreakdown, customerInfo, setCustomerInfo, memo, setMemo,
        agreeToTerms, setAgreeToTerms, isProcessing, fieldError, onFieldEdit, onSubmit, onBack,
    } = props;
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

    const main = (
        <>
            <SectionPC
                n={1}
                title="選択した旅行内容"
                right={<button type="button" onClick={onBack} style={{ border: 'none', background: 'transparent', padding: 0, fontFamily: 'inherit', fontSize: 13, color: S.g700, textDecoration: 'underline', textUnderlineOffset: 3, cursor: 'pointer' }}>変更</button>}
            >
                <TripRows rows={rows} />
                {err('date') && <p role="alert" style={{ margin: '10px 0 0', fontSize: 12, color: BK_RED }}>{err('date')}</p>}
            </SectionPC>

            <SectionPC n={2} title="ご予約者情報" sub="ご予約の確認と現地でのご連絡に使用します。ローマ字はパスポートと同じ表記でご入力ください。">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '18px 14px' }}>
                    <Field label="お名前（漢字）" required field="name" error={err('name')}>
                        <input type="text" autoComplete="name" placeholder="山田 花子" value={customerInfo.name} onChange={(e) => set('name', e.target.value)} style={inputStyle(52, !!err('name'))} />
                    </Field>
                    <Field label="お名前（ローマ字・パスポート表記）" required field="nameRomaji" error={err('nameRomaji')}>
                        <input type="text" autoComplete="off" autoCapitalize="characters" placeholder="YAMADA HANAKO" value={customerInfo.nameRomaji} onChange={(e) => set('nameRomaji', e.target.value)} onBlur={(e) => set('nameRomaji', e.target.value.toUpperCase())} style={{ ...inputStyle(52, !!err('nameRomaji')), textTransform: 'uppercase' }} />
                    </Field>
                    <Field label="携帯電話番号" required field="phone" error={err('phone')}>
                        <input type="tel" autoComplete="tel" placeholder="090-1234-5678" value={customerInfo.phone} onChange={(e) => set('phone', e.target.value)} style={inputStyle(52, !!err('phone'))} />
                    </Field>
                    <Field label="メールアドレス" required full field="email" error={err('email')} hint="お申込み内容とPayPalのお支払いリンクをこのアドレスにお送りします。">
                        <input type="email" autoComplete="email" placeholder="example@email.com" value={customerInfo.email} onChange={(e) => set('email', e.target.value)} style={inputStyle(52, !!err('email'))} />
                    </Field>
                    <Field label="ご要望・特記事項" full field="memo">
                        <textarea placeholder="食物アレルギーやご希望のオプションなどがあればご記入ください" value={memo} onChange={(e) => setMemo(e.target.value)} style={textareaStyle(104)} />
                    </Field>
                </div>
            </SectionPC>

            <SectionPC n={3} title="お支払い金額">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', paddingBottom: hasDeposit ? 16 : 0, borderBottom: hasDeposit ? `1px solid ${S.g100}` : 'none' }}>
                    <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <span style={{ fontSize: 15, color: S.g700 }}>旅行代金の合計</span>
                        {totalNote && <span style={{ fontSize: 12, color: S.g600 }}>{totalNote}</span>}
                    </span>
                    <span style={{ fontSize: 20, fontWeight: 700, color: S.g900, fontVariantNumeric: 'tabular-nums' }}>{yenJa(priceBreakdown.total)}</span>
                </div>
                {hasDeposit && (
                    <>
                        <div style={{ marginTop: 16, padding: '18px 20px', borderRadius: 14, background: S.g50, border: `1px solid ${S.g200}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                            <span style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                                <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, fontWeight: 700, color: S.g900 }}>
                                    今お支払いいただく予約金
                                    <span style={{ height: 22, padding: '0 8px', borderRadius: 9999, background: S.g900, color: S.white, fontSize: 11, fontWeight: 700, display: 'inline-flex', alignItems: 'center' }}>PayPal</span>
                                </span>
                                {depNote && <span style={{ fontSize: 12, color: S.g600 }}>{depNote}</span>}
                            </span>
                            <span style={{ fontSize: 26, fontWeight: 700, color: S.brand600, fontVariantNumeric: 'tabular-nums' }}>{yenJa(priceBreakdown.deposit)}</span>
                        </div>
                        <div style={{ marginTop: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                            <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                <span style={{ fontSize: 15, color: S.g700 }}>現地でお支払いいただく残金</span>
                                <span style={{ fontSize: 12, color: S.g600 }}>旅行中に担当ガイドへ日本円の現金でお支払い</span>
                            </span>
                            <span style={{ fontSize: 17, fontWeight: 700, color: S.g900, fontVariantNumeric: 'tabular-nums' }}>{yenJa(balance)}</span>
                        </div>
                    </>
                )}
            </SectionPC>

            <SectionPC n={4} title="予約金のお支払い方法">
                <div style={{ border: `1px solid ${S.g200}`, borderRadius: 16, overflow: 'hidden' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, padding: '20px 20px 16px' }}>
                        <span style={{ flex: 'none', width: 40, height: 40, borderRadius: 12, background: S.g50, color: S.g900, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <SIcon d={BI.card} size={20} width={1.6} />
                        </span>
                        <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <span style={{ fontSize: 16, fontWeight: 700, color: S.g900 }}>PayPal</span>
                            <span style={{ fontSize: 13, lineHeight: 1.6, color: S.g600 }}>
                                お申込み後、PayPalで予約金をお支払いください。
                                <br />
                                担当者がお支払いを確認し、予約確定のご連絡をメールでお送りします。
                            </span>
                        </span>
                    </div>
                    <div style={{ margin: '0 20px', padding: '18px 20px', borderRadius: 14, background: S.g50 }}>
                        <PayPalLine />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px 18px' }}>
                        <span style={{ fontSize: 14, color: S.g700 }}>お支払いいただく予約金</span>
                        <span style={{ fontSize: 20, fontWeight: 700, color: S.brand600, fontVariantNumeric: 'tabular-nums' }}>{yenJa(priceBreakdown.deposit)}</span>
                    </div>
                </div>
                {/* .bk-flow in BK_CSS turns this row into a list when the column is narrow (1024px window). */}
                <div className="bk-flowwrap" style={{ marginTop: 14 }}>
                <ol aria-label="お手続きの流れ" className="bk-flow" style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', gap: 6 }}>
                    {BK_FLOW.map((t, i) => (
                        <li key={t} style={{ display: 'contents' }}>
                            {i > 0 && <span aria-hidden="true" className="bk-flow-arrow" style={{ flex: 'none', alignSelf: 'center', color: S.g400, display: 'flex' }}><SIcon d={BI.next} size={16} width={1.8} /></span>}
                            <span className="bk-flow-step" style={{ flex: '1 1 0', minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, padding: '6px 12px', boxSizing: 'border-box', borderRadius: 12, background: S.g50 }}>
                                <span style={{ flex: 'none', width: 22, height: 22, borderRadius: 9999, background: i === 0 ? S.g900 : S.white, color: i === 0 ? S.white : S.g700, border: i === 0 ? 'none' : `1.5px solid ${S.g200}`, fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' }}>{i + 1}</span>
                                <span style={{ fontSize: 13, fontWeight: 700, color: S.g900, whiteSpace: 'nowrap' }}>{t}</span>
                            </span>
                        </li>
                    ))}
                </ol>
                </div>
                <div style={{ marginTop: 14, padding: '18px 20px', borderRadius: 14, background: S.g50 }}>
                    <p style={{ margin: '0 0 8px', display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 700, color: S.g900 }}>
                        <SIcon d={BI.info} size={16} width={1.8} />
                        お支払い時の注意事項
                    </p>
                    <Bullets items={BK_PAY_NOTES} color={S.g700} />
                    <div style={{ marginTop: 14, padding: '12px 12px 12px 16px', borderRadius: 12, background: S.white, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                        <span style={{ fontSize: 13, color: S.g700 }}>お支払いについてのご質問は、LINEでお気軽にどうぞ。</span>
                        <LineButton label="LINEでお問い合わせ" height={38} style={{ borderRadius: 9999, fontSize: 13 }} />
                    </div>
                </div>
            </SectionPC>

            <SectionPC n={5} title="キャンセル規定">
                <CancelPolicy policy={DEPOSIT_POLICY} />
                <div style={{ marginTop: 14 }}>
                    <Bullets items={BK_CANCEL_NOTES} />
                </div>
            </SectionPC>

            <AgreeBox on={agreeToTerms} onToggle={() => { setAgreeToTerms(!agreeToTerms); onFieldEdit('terms'); }} error={err('terms')} />
        </>
    );

    const aside = (
        <SummaryCardPC
            image={product.mainImages?.[0]}
            name={bareName(product.name)}
            chips={summaryChips(product, region, length)}
            rows={rows.map((r) => <AsideRow key={r.k} icon={r.icon} k={r.k} v={r.v} sub={r.sub} />)}
            totals={<PayTotals total={priceBreakdown.total} totalNote={totalNote} deposit={priceBreakdown.deposit} balance={balance} />}
        >
            {err('form') && <p role="alert" style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: BK_RED }}>{err('form')}</p>}
            {isProcessing ? (
                <BkButton disabled>送信中…</BkButton>
            ) : agreeToTerms ? (
                <BkButton onClick={onSubmit}>予約を申し込む</BkButton>
            ) : (
                <BkButton disabled>規約に同意してください</BkButton>
            )}
            <p style={{ margin: 0, textAlign: 'center', fontSize: 12, color: S.g600 }}>
                {hasDeposit ? 'お申込み後、PayPalのお支払いリンクをお送りします' : 'お申込み後、担当者からご連絡いたします'}
            </p>
        </SummaryCardPC>
    );

    return (
        <BookingPagePC
            step={2}
            title="ご予約者情報・お支払いの確認"
            sub="ご予約者情報を入力し、予約金のお支払い方法をご確認ください。"
            productName={product.name}
            productId={product.id}
            onBack={onBack}
            backLabel="前のステップ"
        >
            <style>{BK_CSS}</style>
            <PcColumns main={main} aside={aside} />
        </BookingPagePC>
    );
}
