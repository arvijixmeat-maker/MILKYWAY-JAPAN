import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { sendNotificationEmail } from '../lib/email';
import { SEO } from '../components/seo/SEO';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { PaymentDesktop } from '../components/reservation-desktop/PaymentDesktop';
import { PaymentMobile } from '../components/reservation-mobile/PaymentMobile';
import { BookingFallback } from '../components/reservation-shared/BookingFallback';
import { clearBookingDraft, isRomaji, reservationNotes, type CustomerInfo, type PaymentStepProps } from '../components/reservation-shared/bookingShared';
import { toLocalDateKey } from '../utils/formatDate';

export const Payment: React.FC = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();
    const isDesktop = useIsDesktop();
    const [fieldError, setFieldError] = useState<{ field: string; msg: string } | null>(null);

    // Customer info state
    const [customerInfo, setCustomerInfo] = useState<CustomerInfo>({
        name: '',
        nameRomaji: '',
        phone: '',
        email: ''
    });
    const [agreeToTerms, setAgreeToTerms] = useState(false);
    // Free-form memo (optional textarea on both layouts). Forwarded with the
    // customer info so it lands on the reservation record when filled in.
    const [memo, setMemo] = useState('');

    // Processing state
    const [isProcessing, setIsProcessing] = useState(false);

    // Each step is a new URL: start it at the top (the router keeps the previous scroll).
    useEffect(() => {
        window.scrollTo(0, 0);
    }, []);


    // Extract reservation data from navigation state
    const reservationData = location.state as {
        product: any;
        selectedStartDate?: Date;
        totalPeople: number;
        parsedDuration?: { nights: number; days: number };
        priceBreakdown: { total: number; deposit: number; local: number };
        selectedAccomId?: string;
        selectedVehicleId?: string;
        // Quote specific fields
        isQuote?: boolean;
        quoteId?: string;
        customerInfo?: { name: string; phone: string; email: string };
    } | null;

    // Derived state from reservationData
    const product = reservationData?.product;
    const isQuote = reservationData?.isQuote || false;
    const quoteId = reservationData?.quoteId;
    const selectedStartDate = reservationData?.selectedStartDate;
    const totalPeople = reservationData?.totalPeople;
    const parsedDuration = reservationData?.parsedDuration;
    const priceBreakdown = reservationData?.priceBreakdown;

    /** Where to come back to after logging in: STEP 1 keeps the tour choices in its draft. */
    const loginReturn = isQuote
        ? (quoteId ? `/estimate/${quoteId}` : '/mypage/estimates')
        : (product?.id ? `/reservation/${product.id}` : '/products');

    // Booking needs a member account: send a logged-out visitor to the login screen before they
    // type anything here (they come back to STEP 1, whose draft restores their choices).
    // Otherwise pre-fill the contact fields from the account.
    useEffect(() => {
        if (!reservationData) return;
        let cancelled = false;
        (async () => {
            const me = await api.auth.me();
            if (cancelled) return;
            if (!me) {
                navigate('/login', { replace: true, state: { from: loginReturn } });
                return;
            }
            setCustomerInfo(prev => ({
                ...prev,
                name: me.name || me.full_name || prev.name,
                email: me.email || prev.email,
                phone: me.phone || prev.phone
            }));
        })();
        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- once per visit to this step
    }, []);

    useEffect(() => {
        if (!fieldError || fieldError.field === 'form') return;
        const target = document.querySelector(`[data-payment-field="${fieldError.field}"]`);
        target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, [fieldError]);


    // Auto-fill customer info from quote if passed
    useEffect(() => {
        if (reservationData?.customerInfo) {
            setCustomerInfo(prev => ({
                ...prev,
                name: reservationData.customerInfo?.name || prev.name,
                phone: reservationData.customerInfo?.phone || prev.phone,
                email: reservationData.customerInfo?.email || prev.email
            }));
        }
    }, [reservationData?.customerInfo]);

    // Calculate endDate safely (for regular products)
    const endDate = React.useMemo(() => {
        if (!selectedStartDate || !parsedDuration) return null;
        
        const start = new Date(selectedStartDate);
        // Use nights as primary offset, fallback to days-1 if nights is 0 but days > 0
        const offsetDays = parsedDuration.nights > 0 
            ? parsedDuration.nights 
            : Math.max(0, parsedDuration.days - 1);
            
        return new Date(start.getTime() + offsetDays * 24 * 60 * 60 * 1000);
    }, [selectedStartDate, parsedDuration]);

    const formatPrice = (price: number) => price ? price.toLocaleString() : '0';

    const handlePayment = async () => {
        // Prevent double click
        if (isProcessing) return;

        // For regular products, dates are required; for quotes, they are optional
        if (!reservationData || !product || !priceBreakdown) {
            setFieldError({ field: 'form', msg: '予約情報を確認できません。商品ページからもう一度お試しください。' });
            return;
        }

        // For regular products, require dates
        if (!isQuote && (!selectedStartDate || !parsedDuration)) {
            setFieldError({ field: 'date', msg: '旅行日程を選択してください。' });
            return;
        }

        // Validate customer info
        if (!customerInfo.name.trim()) {
            setFieldError({ field: 'name', msg: 'お名前を入力してください。' });
            return;
        }
        if (!customerInfo.nameRomaji.trim()) {
            setFieldError({ field: 'nameRomaji', msg: 'お名前（ローマ字）を入力してください。' });
            return;
        }
        if (!isRomaji(customerInfo.nameRomaji)) {
            setFieldError({ field: 'nameRomaji', msg: 'パスポートと同じローマ字（半角英字）でご入力ください。' });
            return;
        }
        if (!customerInfo.phone.trim()) {
            setFieldError({ field: 'phone', msg: '携帯電話番号を入力してください。' });
            return;
        }
        if (!customerInfo.email.trim()) {
            setFieldError({ field: 'email', msg: 'メールアドレスを入力してください。' });
            return;
        }
        // Basic email validation
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(customerInfo.email)) {
            setFieldError({ field: 'email', msg: '正しいメールアドレスを入力してください。' });
            return;
        }
        if (!agreeToTerms) {
            setFieldError({ field: 'terms', msg: '予約内容・キャンセル規定への同意が必要です。' });
            return;
        }

        try {
            setFieldError(null);
            setIsProcessing(true);
            const me = await api.auth.me();
            if (!me) {
                // The session ended while this step was open: log in again and come back.
                setIsProcessing(false);
                navigate('/login', { state: { from: loginReturn } });
                return;
            }

            const now = new Date().toISOString();

            // Tuck the optional memo into customer_info so admin sees it
            // alongside the customer's contact details on the reservation
            // detail page (no schema change required).
            const customerInfoForSave = {
                ...customerInfo,
                nameRomaji: customerInfo.nameRomaji.trim().toUpperCase(),
                ...(memo.trim() ? { memo: memo.trim() } : {}),
            };

            const newReservation: any = {
                user_id: me.id,
                type: isQuote ? 'quote' : 'tour',
                status: 'pending_payment',
                product_name: product.name,
                product_id: isQuote ? null : product.id,
                total_people: totalPeople,
                customer_info: customerInfoForSave,
                price_breakdown: priceBreakdown,
                // 서버는 customer_info 를 통째로 저장하지 않으므로, 여권 영문 이름과 요청은 notes 로 보낸다.
                notes: reservationNotes(customerInfo, memo) || null,
                created_at: now
            };

            // Add date fields only for regular products
            if (!isQuote && selectedStartDate && parsedDuration) {
                // 캘린더에서 고른 날짜는 로컬 자정 Date다. toISOString()을 씌우면 JST/KST(UTC+9)
                // 기준으로 전날 15:00Z가 되어 출발일이 하루 앞당겨 저장된다 → "YYYY-MM-DD"로 저장.
                newReservation.start_date = toLocalDateKey(selectedStartDate);
                newReservation.end_date = endDate ? toLocalDateKey(endDate) : null;
                newReservation.duration = `${parsedDuration.nights}박 ${parsedDuration.days}일`;
            } else if (isQuote) {
                // For quotes, use duration string from product if available
                newReservation.duration = product.duration || null;
            }

            // 견적 예약은 견적 id 를 함께 보내 서버가 「전환 완료」 표시와 중복 방지를 맡는다.
            // (고객 계정으로 견적을 직접 수정하던 예전 방식은 권한 부족으로 실패해,
            //  관리자가 다시 전환하면서 예약·PayPal 청구서가 두 번 만들어졌다)
            if (isQuote && quoteId) newReservation.quote_id = quoteId;
            const data = await api.reservations.create(newReservation);
            const reservationId = data.id;
            const reservationNumber = data.reservationNumber
                ? String(data.reservationNumber)
                : `MN-${data.id.slice(0, 8).toUpperCase()}`;

            // The reservation is already persisted at this point. Notification
            // failures must not turn a successful booking into a customer-facing error.
            try {
                await sendNotificationEmail(
                    newReservation.customer_info.email,
                    'RESERVATION_REQUESTED',
                    {
                        customerName: newReservation.customer_info.name,
                        productName: newReservation.product_name,
                        reservationId: reservationNumber,
                        reservationDbId: reservationId,
                        userId: me.id,
                        depositAmount: formatPrice(newReservation.price_breakdown.deposit),
                        customerPhone: newReservation.customer_info.phone,
                        customerEmail: newReservation.customer_info.email,
                        totalAmount: formatPrice(newReservation.price_breakdown.total),
                        localAmount: formatPrice(newReservation.price_breakdown.local),
                    }
                );
            } catch (notificationError) {
                console.error('Reservation created, but notification email failed:', notificationError);
            }

            // Proceed to reservation complete
            if (product?.id) clearBookingDraft(String(product.id));
            navigate('/reservation-complete', { state: { reservationId, image: product.mainImages?.[0] || '' }, replace: true });
        } catch (e) {
            console.error('Failed to save reservation', e);
            setIsProcessing(false);

            setFieldError({ field: 'form', msg: '送信に失敗しました。しばらくしてからもう一度お試しください。' });
        }
    };

    // Redirect if no reservation data (quotes don't require dates)
    if (!reservationData || !product || !priceBreakdown || priceBreakdown.total <= 0) {
        return (
            <BookingFallback
                pc={isDesktop}
                text={t('payment.no_reservation')}
                action={{ label: t('payment.return_to_products'), onClick: () => navigate('/products') }}
            />
        );
    }

    // Find the matching pricing tier so the summary can show the per-person
    // price the customer is about to be charged (quotes have no tiers).
    const baseOption = (() => {
        const options = product.pricingOptions;
        if (!Array.isArray(options) || options.length === 0 || !totalPeople) return null;
        const sorted = [...options].sort((a: any, b: any) => a.people - b.people);
        const exact = sorted.find((p: any) => p.people === totalPeople);
        if (exact) return exact;
        if (totalPeople < sorted[0].people) return sorted[0];
        if (totalPeople > sorted[sorted.length - 1].people) return sorted[sorted.length - 1];
        return sorted.filter((p: any) => p.people <= totalPeople).pop() || sorted[0];
    })();

    // PC and mobile get the same state and handlers (step 2 of 3); only the layout differs.
    const stepProps: PaymentStepProps = {
        product,
        isQuote,
        selectedStartDate: selectedStartDate ? new Date(selectedStartDate) : null,
        endDate,
        nights: parsedDuration?.nights ?? 0,
        days: parsedDuration?.days ?? 0,
        totalPeople: totalPeople ?? 0,
        baseOption,
        priceBreakdown,
        selectedAccomId: reservationData.selectedAccomId,
        selectedVehicleId: reservationData.selectedVehicleId,
        customerInfo,
        setCustomerInfo,
        memo,
        setMemo,
        agreeToTerms,
        setAgreeToTerms,
        isProcessing,
        fieldError,
        onFieldEdit: (field) => setFieldError((prev) => (prev?.field === field ? null : prev)),
        onSubmit: handlePayment,
        onBack: () => navigate(-1),
    };

    return (
        <>
            <SEO
                title={`${product?.name || ''} - ${t('payment.title')}`}
                description="お支払いおよび予約確認ページ。詳細を確認して予約を確定させてください。"
            />
            {isDesktop ? <PaymentDesktop {...stepProps} /> : <PaymentMobile {...stepProps} />}
        </>
    );
};
