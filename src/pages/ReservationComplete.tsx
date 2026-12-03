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

        const fetchReservation = async () => {
            try {
                const data = await api.reservations.get(reservationId);
                setReservation(data);
            } catch (error) {
                console.error('Error fetching reservation:', error);
                alert('予約情報の読み込みに失敗しました。');
                navigate('/', { replace: true });
            } finally {
                setLoading(false);
            }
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
