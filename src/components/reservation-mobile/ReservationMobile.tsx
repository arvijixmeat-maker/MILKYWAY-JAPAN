import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SIcon } from '../common-shell/ShellIcons';
import { MobileShell } from '../mobile/MobileShell';
import { BkButton, BottomBarM, CloseBarButton, PayTotals, SectionM, StepperM, TourHeadM } from '../reservation-shared/BookingParts';
import { CounterM, OptionList, PickedRange, RateList, SeedCalendar, TierGridM } from '../reservation-shared/BookingPickers';
import {
    BI, BK_CSS, addDays, balanceOf, bareName, durationLabel, findOption, packageLabelOf, sortTiers, useRegionName, yenJa,
    type ReservationStepProps,
} from '../reservation-shared/bookingShared';
import { SEED } from '../../design-system';
import { productPath } from '../../lib/tourPath';

/**
 * STEP 1 on mobile (Claude Design: BookingM1) — departure date, head count, options and the amount,
 * with 「次へ」 in the sticky bottom bar. State lives in src/pages/Reservation.tsx.
 */
export function ReservationMobile({
    product, parsedDuration, selectedStartDate, setSelectedStartDate, totalPeople, setTotalPeople,
    selectedAccomId, setSelectedAccomId, selectedVehicleId, setSelectedVehicleId, baseOption, priceBreakdown, onNext,
}: ReservationStepProps) {
    const navigate = useNavigate();
    const [ratesOpen, setRatesOpen] = useState(false);
    const tiers = useMemo(() => sortTiers(product.pricingOptions), [product.pricingOptions]);
    const accommodations = product.accommodationOptions ?? [];
    const vehicles = product.vehicleOptions ?? [];
    const nights = Math.max(0, parsedDuration.nights);
    const length = durationLabel(nights, parsedDuration.days, product.duration);
    const endDate = selectedStartDate && nights > 0 ? addDays(selectedStartDate, nights) : null;
    const ready = !!selectedStartDate;
    const region = useRegionName(product.category);
    const per = baseOption?.pricePerPerson ?? 0;
    const hasSurcharge = !!(findOption(accommodations, selectedAccomId)?.priceModifier || findOption(vehicles, selectedVehicleId)?.priceModifier);
    const min = tiers[0]?.people;
    const max = tiers[tiers.length - 1]?.people;
    const groupSaves = tiers.length > 1 && tiers[tiers.length - 1].pricePerPerson < tiers[0].pricePerPerson;
    const hasDeposit = priceBreakdown.deposit > 0;
    const tourPath = product.id ? productPath(product.id) : '/products';
    // Back from STEP 1 returns to the tour page (also when the booking URL was opened directly).
    const back = () => {
        if (window.history.length > 1) navigate(-1);
        else navigate(tourPath);
    };
    let n = 2;

    return (
        <MobileShell
            title="予約する"
            onBack={back}
            barActions={<CloseBarButton onClick={() => navigate(tourPath)} />}
            footer={false}
            bottomBar={(
                <BottomBarM
                    caption={hasDeposit ? <><strong style={{ color: SEED.color.gray900 }}>今お支払い</strong> · 予約金（1組）</> : `旅行代金の合計（大人 ${totalPeople}名）`}
                    amount={yenJa(hasDeposit ? priceBreakdown.deposit : priceBreakdown.total)}
                    button={ready ? <BkButton onClick={onNext}>次へ</BkButton> : <BkButton disabled>日付を選択</BkButton>}
                />
            )}
        >
            <style>{BK_CSS}</style>
            <div lang="ja" style={{ background: SEED.color.gray00, color: SEED.color.gray900 }}>
                <TourHeadM image={product.mainImages?.[0]} name={bareName(product.name)} meta={[packageLabelOf(product), region, length].filter(Boolean).join(' · ')} />
                <StepperM step={1} />

                <SectionM n={1} title="出発日" sub={nights > 0 ? '出発日を選ぶと、帰着日は自動で決まります' : '出発日を選択してください'}>
                    <SeedCalendar pc={false} value={selectedStartDate} onChange={setSelectedStartDate} nights={nights} />
                    {selectedStartDate && <PickedRange pc={false} start={selectedStartDate} end={endDate} length={length} onReset={() => setSelectedStartDate(null)} />}
                </SectionM>

                <SectionM
                    n={2}
                    title="人数"
                    sub={tiers.length > 0 ? [`${min}〜${max}名`, groupSaves && '人数が多いほどお得'].filter(Boolean).join(' · ') : undefined}
                    right={tiers.length > 1 ? <CounterM tiers={tiers} people={totalPeople} onPick={setTotalPeople} /> : undefined}
                >
                    {tiers.length > 1 && <TierGridM tiers={tiers} people={totalPeople} onPick={setTotalPeople} />}
                    {per > 0 && (
                        <div style={{ marginTop: 12, borderRadius: 8, background: SEED.color.gray50, overflow: 'hidden' }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '12px 14px' }}>
                                <span style={{ fontSize: 13, color: SEED.color.gray700 }}>
                                    {totalPeople}名でご参加時のお一人様 <strong style={{ color: SEED.color.gray900, fontVariantNumeric: 'tabular-nums' }}>{yenJa(per)}</strong>
                                </span>
                                {tiers.length > 1 && (
                                    <button type="button" onClick={() => setRatesOpen(!ratesOpen)} aria-expanded={ratesOpen} style={{ flex: 'none', height: 30, padding: '0 8px 0 10px', border: `1px solid ${SEED.color.gray200}`, borderRadius: 9999, background: SEED.color.gray00, fontFamily: 'inherit', fontSize: 12, fontWeight: 700, color: SEED.color.gray900, display: 'inline-flex', alignItems: 'center', gap: 2, cursor: 'pointer' }}>
                                        料金表
                                        <SIcon d={ratesOpen ? BI.up : BI.down} size={14} width={2} />
                                    </button>
                                )}
                            </div>
                            {ratesOpen && (
                                <div style={{ padding: '0 10px 10px' }}>
                                    <RateList compact tiers={tiers} people={totalPeople} onPick={setTotalPeople} />
                                </div>
                            )}
                        </div>
                    )}
                    {tiers.length === 0 && <p style={{ margin: 0, fontSize: 13, color: SEED.color.gray600 }}>このツアーの料金はお見積もりでご案内しています。</p>}
                    <p style={{ margin: '10px 0 0', fontSize: 12, color: SEED.color.gray600 }}>
                        {max ? `${max + 1}名様以上の団体は ` : '団体でのご旅行は '}
                        <a href="/custom-estimate" onClick={(e) => { e.preventDefault(); navigate('/custom-estimate'); }} style={{ color: SEED.color.gray900, fontWeight: 700 }}>お見積もり</a>
                        でご相談ください。
                    </p>
                </SectionM>

                {accommodations.length > 0 && (
                    <SectionM n={++n} title="宿泊オプション" sub="ご希望の宿泊タイプをお選びください">
                        <OptionList pc={false} label="宿泊オプション" options={accommodations} selectedId={selectedAccomId} onSelect={setSelectedAccomId} />
                    </SectionM>
                )}
                {vehicles.length > 0 && (
                    <SectionM n={++n} title="車両オプション" sub="参加人数に合わせて最適な車両を手配します">
                        <OptionList pc={false} label="車両オプション" options={vehicles} selectedId={selectedVehicleId} onSelect={setSelectedVehicleId} />
                    </SectionM>
                )}

                <SectionM n={++n} title="お支払い金額" sub={hasDeposit ? '今お支払いいただくのは予約金のみ。残金は現地でお支払いください' : undefined} last>
                    <PayTotals
                        compact
                        total={priceBreakdown.total}
                        totalNote={per ? `${yenJa(per)} × ${totalPeople}名${hasSurcharge ? ' ＋ オプション' : ''}` : undefined}
                        deposit={priceBreakdown.deposit}
                        balance={balanceOf(priceBreakdown)}
                    />
                    {hasDeposit && (
                        <p style={{ margin: '12px 0 0', display: 'flex', gap: 6, fontSize: 12, lineHeight: '18px', color: SEED.color.gray600 }}>
                            <span style={{ flex: 'none', height: 18, display: 'flex', alignItems: 'center' }}><SIcon d={BI.info} size={14} width={1.8} /></span>
                            <span>予約金は宿泊施設への前払いに充てられるため、キャンセル時も返金されません。</span>
                        </p>
                    )}
                </SectionM>
            </div>
        </MobileShell>
    );
}
