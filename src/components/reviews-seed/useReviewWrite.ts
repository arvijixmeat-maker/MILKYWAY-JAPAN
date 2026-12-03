import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import DOMPurify from 'dompurify';
import { api } from '../../lib/api';
import { uploadImage } from '../../utils/upload';
import { isUsableImage } from '../desktop-primitives/mwTokens';
import { parseJsonArray } from '../reviews-desktop/reviewsData';
import { REVIEW_TITLE_MAX, cleanCompanion, cleanHighlights, type ReviewHighlightKey } from '../../constants/reviewTags';

/** The form asks for 20 characters; the API itself accepts 10 and up to 2000. */
export const REVIEW_MIN = 20;
export const REVIEW_MAX = 2000;
export const PHOTO_MAX = 10;
export const RATE_LABELS = ['評価を選んでください', 'いまいちでした', '残念でした', 'ふつうでした', 'よかったです', '最高でした！'];

export type WriteSource = 'reservation' | 'pick';

export interface WriteBooking {
    id: string;
    productId: string;
    productName: string;
    startDate: string;
    endDate: string;
}

export interface WriteTour {
    id: string;
    name: string;
    image: string;
}

interface Draft {
    src: WriteSource;
    reservationId: string;
    productId: string;
    rating: number;
    companion: string;
    highlights: ReviewHighlightKey[];
    images: string[];
    title: string;
    body: string;
}

/** Survives the login bounce and accidental navigation; cleared after posting. */
const DRAFT_KEY = 'review-write-draft';

function loadDraft(): Partial<Draft> {
    try {
        const parsed = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || 'null');
        if (!parsed || typeof parsed !== 'object') return {};
        // Older drafts named the text `content` and the source `reservation` / `free`.
        return {
            src: parsed.src === 'pick' || parsed.mode === 'free' ? 'pick' : 'reservation',
            reservationId: String(parsed.reservationId || parsed.selectedReservationId || ''),
            productId: String(parsed.productId || parsed.selectedProductId || ''),
            rating: Number(parsed.rating) >= 1 && Number(parsed.rating) <= 5 ? Number(parsed.rating) : 0,
            companion: cleanCompanion(parsed.companion),
            highlights: cleanHighlights(parsed.highlights),
            images: parseJsonArray<string>(parsed.images).filter((x) => typeof x === 'string').slice(0, PHOTO_MAX),
            title: String(parsed.title || '').slice(0, REVIEW_TITLE_MAX),
            body: String(parsed.body ?? parsed.content ?? '').slice(0, REVIEW_MAX),
        };
    } catch {
        return {};
    }
}

interface ReservationRow {
    id: string;
    userId?: string; user_id?: string;
    customerEmail?: string; customer_email?: string; email?: string;
    productId?: string; product_id?: string;
    productName?: string; product_name?: string;
    startDate?: string; start_date?: string;
    endDate?: string; end_date?: string;
    status?: string;
}

const todayInJapan = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

/** 「2026.11.13 – 11.19」 */
export function tripRange(start: string, end: string) {
    const s = start.slice(0, 10).split('-');
    const e = end.slice(0, 10).split('-');
    if (s.length < 3) return '';
    const head = `${s[0]}.${s[1]}.${s[2]}`;
    if (e.length < 3 || end.slice(0, 10) === start.slice(0, 10)) return head;
    return `${head} – ${e[0] === s[0] ? '' : `${e[0]}.`}${e[1]}.${e[2]}`;
}

/** State and actions of the review form (Claude Design: ReviewWrite / ReviewWriteMobile). */
export function useReviewWrite() {
    const [params] = useSearchParams();
    const queryClient = useQueryClient();
    const invited = params.get('reservationId') || '';
    const [draft] = useState(loadDraft);

    const [src, setSrc] = useState<WriteSource>(draft.src ?? 'reservation');
    const [reservationId, setReservationId] = useState(invited || draft.reservationId || '');
    const [productId, setProductId] = useState(draft.productId ?? '');
    const [rating, setRating] = useState(draft.rating ?? 0);
    const [companion, setCompanion] = useState(draft.companion ?? '');
    const [highlights, setHighlights] = useState<ReviewHighlightKey[]>(draft.highlights ?? []);
    const [images, setImages] = useState<string[]>(draft.images ?? []);
    const [title, setTitle] = useState(draft.title ?? '');
    const [body, setBody] = useState(draft.body ?? '');
    const [uploading, setUploading] = useState(0);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [done, setDone] = useState(false);
    const [doneId, setDoneId] = useState('');

    const [bookings, setBookings] = useState<WriteBooking[] | null>(null);
    const [tours, setTours] = useState<WriteTour[]>([]);

    useEffect(() => {
        if (done) return;
        const next: Draft = { src, reservationId, productId, rating, companion, highlights, images, title, body };
        try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(next)); } catch { /* private mode */ }
    }, [done, src, reservationId, productId, rating, companion, highlights, images, title, body]);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const me = await api.auth.me();
                const data = me ? await api.reservations.list() : [];
                const today = todayInJapan();
                const rows = (Array.isArray(data) ? (data as ReservationRow[]) : []).filter((r) => {
                    const end = String(r.endDate || r.end_date || '').slice(0, 10);
                    const mine = (r.userId || r.user_id) === me?.id
                        || (!!me?.email && String(r.customerEmail || r.customer_email || r.email || '').toLowerCase() === me.email.toLowerCase());
                    const status = String(r.status || '');
                    return mine && ['confirmed', 'paid', 'completed'].includes(status) && (status === 'completed' || (!!end && end < today));
                });
                const list = rows
                    .map((r) => ({
                        id: r.id,
                        productId: r.productId || r.product_id || '',
                        productName: r.productName || r.product_name || 'モンゴルツアー',
                        startDate: r.startDate || r.start_date || '',
                        endDate: r.endDate || r.end_date || '',
                    }))
                    .sort((a, b) => b.startDate.localeCompare(a.startDate));
                if (cancelled) return;
                setBookings(list);
                if (!list.length) setSrc('pick');
                else if (invited && list.some((b) => b.id === invited)) {
                    setSrc('reservation');
                    setReservationId(invited);
                } else setReservationId((cur) => (list.some((b) => b.id === cur) ? cur : list[0].id));
            } catch (e) {
                console.error('Failed to fetch reservations:', e);
                if (!cancelled) setBookings([]);
            }
        })();
        (async () => {
            try {
                const data = await api.products.list();
                const list = (Array.isArray(data) ? (data as Record<string, unknown>[]) : [])
                    .filter((p) => !p.status || p.status === 'active')
                    .map((p) => ({
                        id: String(p.id),
                        name: String(p.name || '').trim(),
                        image: parseJsonArray<string>(p.mainImages ?? p.main_images).find(isUsableImage) || (isUsableImage(p.thumbnail as string) ? String(p.thumbnail) : ''),
                    }))
                    .filter((t) => t.name);
                if (!cancelled) setTours(list);
            } catch (e) {
                console.error('Failed to fetch products:', e);
            }
        })();
        return () => { cancelled = true; };
    }, [invited]);

    const booking = bookings?.find((b) => b.id === reservationId);
    const pickedTour = tours.find((t) => t.id === productId);
    /** The tour the review will be about, for the side card. */
    const subject = useMemo(() => (src === 'reservation'
        ? booking && { name: booking.productName, image: tours.find((t) => t.id === booking.productId)?.image || '', dates: tripRange(booking.startDate, booking.endDate) }
        : pickedTour && { name: pickedTour.name, image: pickedTour.image, dates: '' }), [src, booking, pickedTour, tours]);

    const bodyLen = body.trim().length;
    const checks = useMemo(() => [
        { label: '参加したツアーを選択', ok: !!subject },
        { label: '評価を選択', ok: rating > 0 },
        { label: `口コミ${REVIEW_MIN}文字以上`, ok: bodyLen >= REVIEW_MIN },
        { label: '写真を追加（任意）', ok: images.length > 0 },
    ], [subject, rating, bodyLen, images.length]);
    const ready = checks.slice(0, 3).every((c) => c.ok) && !uploading && !submitting;

    const addPhotos = async (e: ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files ?? []).slice(0, PHOTO_MAX - images.length);
        e.target.value = '';
        if (!files.length) return;
        setError('');
        setUploading((n) => n + files.length);
        await Promise.all(files.map(async (file) => {
            try {
                const url = await uploadImage(file, 'reviews');
                setImages((cur) => (cur.length < PHOTO_MAX ? [...cur, url] : cur));
            } catch {
                setError('写真をアップロードできませんでした。別の写真でお試しください。');
            } finally {
                setUploading((n) => n - 1);
            }
        }));
    };

    const toggleHighlight = (k: ReviewHighlightKey) => setHighlights((cur) => (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]));

    const submit = async () => {
        if (!ready) return;
        const content = DOMPurify.sanitize(body, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] }).trim();
        const ownTitle = DOMPurify.sanitize(title, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] }).trim().slice(0, REVIEW_TITLE_MAX);
        if (content.length < REVIEW_MIN) {
            setError(`口コミは${REVIEW_MIN}文字以上でご記入ください。`);
            return;
        }
        const product = src === 'reservation' && booking
            ? { id: booking.productId, name: booking.productName }
            : pickedTour && { id: pickedTour.id, name: pickedTour.name };
        if (!product) return;
        setSubmitting(true);
        setError('');
        try {
            const payload = {
                product_id: product.id,
                product_name: product.name,
                rating,
                title: ownTitle || `${product.name} レビュー`,
                content,
                images,
                companion,
                highlights,
            };
            const res = src === 'reservation' && booking
                ? await api.reviews.createForReservation(booking.id, payload)
                : await api.reviews.create(payload);
            try { sessionStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
            void queryClient.invalidateQueries({ queryKey: ['userReviews'] });
            void queryClient.invalidateQueries({ queryKey: ['myPage'] });
            setDoneId(String(res?.id || ''));
            setDone(true);
            window.scrollTo(0, 0);
        } catch (e) {
            const msg = e instanceof Error ? e.message : '';
            setError(/already/i.test(msg) ? 'このご予約の口コミはすでに投稿されています。' : '口コミを投稿できませんでした。時間をおいてもう一度お試しください。');
        } finally {
            setSubmitting(false);
        }
    };

    return {
        src, setSrc, bookings, booking, reservationId, setReservationId, tours, productId, setProductId, subject,
        rating, setRating, companion, setCompanion, highlights, toggleHighlight,
        images, removeImage: (i: number) => setImages((cur) => cur.filter((_, j) => j !== i)), addPhotos, uploading,
        title, setTitle, body, setBody, bodyLen,
        checks, ready, submitting, submit, error, done, doneId,
    };
}

export type ReviewWriteModel = ReturnType<typeof useReviewWrite>;
