import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SIcon } from '../common-shell/ShellIcons';
import { AsideRow, BkButton, BookingPagePC, PayTotals, PcColumns, SectionPC, SummaryCardPC } from '../reservation-shared/BookingParts';
import { OptionList, PickedRange, RateList, RateNote, SeedCalendar, TierGridPC } from '../reservation-shared/BookingPickers';
import {
    BI, BK_CSS, addDays, balanceOf, bareName, durationLabel, findOption, fmtShort, optionPriceLabel, periodShort, sortTiers, summaryChips,
    useRegionName, yenJa, type ReservationStepProps,
} from '../reservation-shared/bookingShared';
import { SEED } from '../../design-system';
import { productPath } from '../../lib/tourPath';

/**
 * STEP 1 on PC (Claude Design: Booking) — departure date, head count and any options, with the sticky summary.
 * All state lives in src/pages/Reservation.tsx so PC and mobile share one data flow.
 */
export function ReservationDesktop({
    product, parsedDuration, selectedStartDate, setSelectedStartDate, totalPeople, setTotalPeople,
    selectedAccomId, setSelectedAccomId, selectedVehicleId, setSelectedVehicleId, baseOption, priceBreakdown, onNext,
}: ReservationStepProps) {
    const navigate = useNavigate();
    const [tipOpen, setTipOpen] = useState(false);
    const [tipSeen, setTipSeen] = useState(false);
    const tiers = useMemo(() => sortTiers(product.pricingOptions), [product.pricingOptions]);
    const accommodations = product.accommodationOptions ?? [];
    const vehicles = product.vehicleOptions ?? [];
    const nights = Math.max(0, parsedDuration.nights);
    const length = durationLabel(nights, parsedDuration.days, product.duration);
    const endDate = selectedStartDate && nights > 0 ? addDays(selectedStartDate, nights) : null;
    const ready = !!selectedStartDate;
    const region = useRegionName(product.category);
    const name = bareName(product.name);
    const per = baseOption?.pricePerPerson ?? 0;
    const accom = findOption(accommodations, selectedAccomId);
    const vehicle = findOption(vehicles, selectedVehicleId);
    const hasSurcharge = !!(accom?.priceModifier || vehicle?.priceModifier);
    const min = tiers[0]?.people;
    const max = tiers[tiers.length - 1]?.people;
    const groupSaves = tiers.length > 1 && tiers[tiers.length - 1].pricePerPerson < tiers[0].pricePerPerson;
    const back = () => navigate(product.id ? productPath(product.id) : '/products');
    const openTip = () => {
        setTipOpen(true);
        setTipSeen(true);
    };

    const rateChip = tiers.length > 1 && (
        <button
            type="button"
            className={tipSeen ? undefined : 'tip-hint'}
            aria-label="人数別の料金を見る"
            aria-expanded={tipOpen}
            onClick={() => (tipOpen ? setTipOpen(false) : openTip())}
            onMouseEnter={openTip}
            style={{ height: 30, padding: '0 12px', border: 'none', borderRadius: 9999, background: SEED.color.gray100, color: SEED.color.gray700, fontFamily: 'inherit', fontSize: 13, fontWeight: 400, display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}
        >
            <SIcon d={BI.coin} size={15} width={1.6} />
            人数別の料金
        </button>
    );

    const main = (
        <>
            <SectionPC n={1} title="出発日を選択" sub={nights > 0 ? `${length}の旅です。出発日を選ぶと、帰着日は自動で決まります。` : '出発日を選択してください。'}>
                <SeedCalendar pc value={selectedStartDate} onChange={setSelectedStartDate} nights={nights} />
                {selectedStartDate && <PickedRange pc start={selectedStartDate} end={endDate} length={nights > 0 ? length : ''} onReset={() => setSelectedStartDate(null)} />}
            </SectionPC>

            <div style={{ position: 'relative' }} onMouseLeave={() => setTipOpen(false)}>
                <SectionPC
                    n={2}
                    title="人数を選択"
                    right={rateChip}
                    sub={tiers.length > 0 ? [groupSaves && '人数が多いほどお一人様の料金がお得です', `${min}名様からご予約いただけます`].filter(Boolean).join(' · ') : undefined}
                >
                    {tiers.length > 0 ? (
                        <TierGridPC tiers={tiers} people={totalPeople} onPick={setTotalPeople} />
                    ) : (
                        <p style={{ margin: 0, fontSize: 14, color: SEED.color.gray600 }}>このツアーの料金はお見積もりでご案内しています。</p>
                    )}
                    <p style={{ margin: '14px 0 0', fontSize: 12, color: SEED.color.gray600 }}>
                        {max ? `${max + 1}名様以上の団体は ` : '団体でのご旅行は '}
                        <a href="/custom-estimate" onClick={(e) => { e.preventDefault(); navigate('/custom-estimate'); }} style={{ color: SEED.color.gray900, fontWeight: 700 }}>お見積もり</a>
                        でご相談ください。
                    </p>
                </SectionPC>
                {tipOpen && tiers.length > 1 && (
                    <div role="dialog" aria-label="人数別の料金" style={{ position: 'absolute', right: 32, width: 360, top: 72, zIndex: 30, background: SEED.color.gray00, border: `1px solid ${SEED.color.gray200}`, borderRadius: 8, boxShadow: '0 16px 40px rgba(0,0,0,0.12)', padding: '18px 18px 16px', boxSizing: 'border-box' }}>
                        <span aria-hidden="true" style={{ position: 'absolute', right: 56, top: -6, width: 10, height: 10, background: SEED.color.gray00, borderLeft: `1px solid ${SEED.color.gray200}`, borderTop: `1px solid ${SEED.color.gray200}`, transform: 'rotate(45deg)' }} />
                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 14 }}>
                            <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                <span style={{ fontSize: 15, fontWeight: 700, color: SEED.color.gray900 }}>人数別のお一人様料金</span>
                                {groupSaves && <span style={{ fontSize: 12, color: SEED.color.gray600 }}>一緒に行く人数が多いほどお得です</span>}
                            </span>
                            <button type="button" aria-label="閉じる" onClick={() => setTipOpen(false)} style={{ flex: 'none', width: 28, height: 28, margin: '-4px -6px 0 0', border: 'none', background: 'transparent', color: SEED.color.gray600, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}>
                                <SIcon d={BI.close} size={18} width={1.8} />
                            </button>
                        </div>
                        <RateList tiers={tiers} people={totalPeople} onPick={setTotalPeople} />
                        <RateNote deposit={priceBreakdown.deposit} />
                    </div>
                )}
            </div>

            {accommodations.length > 0 && (
                <SectionPC n={3} title="宿泊オプション" sub="ご希望の宿泊タイプをお選びください。">
                    <OptionList pc label="宿泊オプション" options={accommodations} selectedId={selectedAccomId} onSelect={setSelectedAccomId} />
                </SectionPC>
            )}
            {vehicles.length > 0 && (
                <SectionPC n={accommodations.length > 0 ? 4 : 3} title="車両オプション" sub="参加人数に合わせて最適な車両を手配します。">
                    <OptionList pc label="車両オプション" options={vehicles} selectedId={selectedVehicleId} onSelect={setSelectedVehicleId} />
                </SectionPC>
            )}
        </>
    );

    const aside = (
        <SummaryCardPC
            image={product.mainImages?.[0]}
            name={name}
            chips={summaryChips(product, region, length)}
            rows={(
                <>
                    <AsideRow
                        icon={BI.calendar}
                        k="旅行期間"
                        v={selectedStartDate ? (endDate ? periodShort(selectedStartDate, endDate) : fmtShort(selectedStartDate)) : '出発日を選択してください'}
                        sub={selectedStartDate && nights > 0 ? length : undefined}
                        muted={!selectedStartDate}
                    />
                    <AsideRow icon={BI.people} k="人数" v={`大人 ${totalPeople}名`} sub={per ? `お一人様 ${yenJa(per)}` : undefined} />
                    {accom && <AsideRow icon={BI.stay} k="宿泊" v={accom.name} sub={optionPriceLabel(accom.priceModifier, accom.isDefault)} />}
                    {vehicle && <AsideRow icon={BI.car} k="車両" v={vehicle.name} sub={optionPriceLabel(vehicle.priceModifier, vehicle.isDefault)} />}
                </>
            )}
            totals={(
                <PayTotals
                    total={priceBreakdown.total}
                    totalNote={per ? `${yenJa(per)} × ${totalPeople}名${hasSurcharge ? ' ＋ オプション' : ''}` : undefined}
                    deposit={priceBreakdown.deposit}
                    balance={balanceOf(priceBreakdown)}
                />
            )}
        >
            {ready ? (
                <BkButton onClick={onNext}>
                    次へ · ご予約者情報の入力
                    <SIcon d={BI.arrow} size={18} width={2} />
                </BkButton>
            ) : (
                <BkButton disabled>出発日を選択してください</BkButton>
            )}
            {priceBreakdown.deposit > 0 && <p style={{ margin: 0, textAlign: 'center', fontSize: 12, color: SEED.color.gray600 }}>予約金はキャンセル時も返金されません</p>}
        </SummaryCardPC>
    );

    return (
        <BookingPagePC
            step={1}
            title="予約する"
            sub="出発日と人数を選ぶと、お支払い金額がすぐに計算されます。"
            productName={product.name}
            productId={product.id}
            onBack={back}
            backLabel="ツアーへ戻る"
        >
            <style>{BK_CSS}</style>
            <PcColumns main={main} aside={aside} />
        </BookingPagePC>
    );
}
