import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { api } from '../lib/api';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { ReservationCompleteDesktop } from '../components/reservation-desktop/ReservationCompleteDesktop';
import { ReservationCompleteMobile } from '../components/reservation-mobile/ReservationCompleteMobile';
import { BookingFallback } from '../components/reservation-shared/BookingFallback';
import { fmtShort, reservationNoOf, type CompleteStepProps, type PayLinkState } from '../components/reservation-shared/bookingShared';

/** The PayPal invoice is issued in the background after the booking is saved: look for its link a few times. */
const PAY_LINK_RETRIES = [2500, 5000, 8000];

const parseYmd = (v: unknown): Date | null => {
    const m = typeof v === 'string' ? /^(\d{4})-(\d{2})-(\d{2})/.exec(v) : null;
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
};

export const ReservationComplete: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const isDesktop = useIsDesktop();
    const [reservation, setReservation] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [tries, setTries] = useState(0);
    const [loadFailed, setLoadFailed] = useState(false);

    // Each step is a new URL: start it at the top (the router keeps the previous scroll).
    useEffect(() => {
        window.scrollTo(0, 0);
    }, []);

    const reservationId: string | undefined = location.state?.reservationId;
    const image: string = location.state?.image || '';

    useEffect(() => {
        if (!reservationId) {
            navigate('/', { replace: true });
            return;
        }

        // This page only opens after the booking was saved, so a failed read must not look like a
        // failed booking (the customer would book again): try once more, then say it was received.
        const fetchReservation = async () => {
            for (let attempt = 0; attempt < 2; attempt++) {
                try {
                    const data = await api.reservations.get(reservationId);
                    setReservation(data);
                    setLoading(false);
                    return;
                } catch (error) {
                    console.error('Error fetching reservation:', error);
                    if (attempt === 0) await new Promise((r) => window.setTimeout(r, 1500));
                }
            }
            setLoadFailed(true);
            setLoading(false);
        };

        fetchReservation();
    }, [reservationId, navigate]);

    const waitingForLink = !!reservation && !reservation.paypalPayUrl && reservation.depositStatus !== 'paid'
        && Number(reservation.depositAmount ?? reservation.deposit ?? 0) > 0 && tries < PAY_LINK_RETRIES.length;

    useEffect(() => {
        if (!waitingForLink || !reservationId) return;
        const timer = window.setTimeout(async () => {
            try {
                const data = await api.reservations.get(reservationId);
                setReservation(data);
            } catch {
                // Keep what we have; the link is also sent by e-mail.
            }
            setTries((n) => n + 1);
        }, PAY_LINK_RETRIES[tries]);
        return () => window.clearTimeout(timer);
    }, [waitingForLink, tries, reservationId]);

    if (loading) return <BookingFallback pc={isDesktop} />;

    if (loadFailed) {
        return (
            <BookingFallback
                pc={isDesktop}
                text="ご予約を受け付けました。予約内容の表示に時間がかかっています。ご予約の詳細とお支払い方法は、マイページの予約一覧でご確認ください。"
                action={{ label: '予約一覧を見る', onClick: () => navigate('/mypage/reservations') }}
            />
        );
    }

    if (!reservation) return null;

    const priceBreakdown = reservation.priceBreakdown || reservation.price_breakdown || {
        total: reservation.totalPrice || reservation.totalAmount || 0,
        deposit: reservation.depositAmount || reservation.deposit || 0,
        local: reservation.balanceAmount || reservation.balance || 0,
    };
    const start = parseYmd(reservation.startDate || reservation.start_date);
    const end = parseYmd(reservation.endDate || reservation.end_date);
    const period = start ? (end && end > start ? `${fmtShort(start)} 〜 ${fmtShort(end)}` : fmtShort(start)) : String(reservation.duration || '');
    const total = Number(priceBreakdown.total) || 0;
    const deposit = Number(priceBreakdown.deposit) || 0;
    const payUrl: string = reservation.paypalPayUrl || '';
    const payState: PayLinkState = reservation.depositStatus === 'paid' ? 'paid' : payUrl ? 'ready' : waitingForLink ? 'loading' : 'mail';

    const stepProps: CompleteStepProps = {
        productName: reservation.productName || reservation.product_name || '',
        image,
        period,
        people: Number(reservation.travelers || reservation.totalPeople) || 0,
        reservationNo: reservationNoOf(reservation),
        total,
        deposit,
        local: Math.max(0, total - deposit),
        payUrl,
        payState,
    };

    return isDesktop ? <ReservationCompleteDesktop {...stepProps} /> : <ReservationCompleteMobile {...stepProps} />;
};
