import type { Promotion } from '../components/promotions/promotionTypes';
import { INQUIRY_REQUEST_FAILED, type InquiryInput, type InquiryRecord, type InquiryStatus } from '../types/inquiry';

const API_BASE = '/api';

/** Body of a promotion create / update; the server assigns id and timestamps (and sort_order when omitted). */
type PromotionInput = Partial<Omit<Promotion, 'id' | 'created_at' | 'updated_at'>>;

/** GET /api/travel-mates/:id/requests. `requesters` is only sent to the post's host or an admin. */
export interface MateJoinRequests {
    count: number;
    mine: boolean;
    requesters?: Array<{ user_id: string; user_name?: string | null; created_at?: string }>;
}

async function request(url: string, options?: RequestInit) {
    // credentials: 'include' guarantees the session cookie is sent even if the
    // API is ever served from a different origin (previews, custom domains).
    // Same-origin requests are unaffected.
    const res = await fetch(url, { credentials: 'include', ...options });
    if (!res.ok) {
        const text = await res.text().catch(() => '');
        let msg = '';
        try { msg = JSON.parse(text)?.error || ''; } catch { /* JSON 이 아닌 응답 (Cloudflare 오류 화면 등) */ }
        if (!msg) {
            const plain = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
            msg = `요청 실패 (HTTP ${res.status})${plain ? ` — ${plain}` : ''}`;
        }
        throw new Error(msg);
    }
    return res.json();
}

/** Someone the signed-in member may start a chat with (GET /api/chats/partners). */
export interface ChatPartner {
    partner_id: string;
    partner_name: string;
    /** true = the partner hosts the post; false = the partner asked to join my post. */
    partner_is_host: boolean;
    mate_id: string;
    mate_title: string;
    created_at: string;
}

export const api = {
    auth: {
        me: async () => {
            try {
                // credentials: 'include' — always send the session cookie.
                // cache: 'no-store' — never reuse a stale pre-login { user: null }
                // response, which would keep the app "logged out" right after a
                // successful login (an infinite login loop).
                const res = await fetch(`${API_BASE}/auth/me`, {
                    credentials: 'include',
                    cache: 'no-store',
                });
                if (!res.ok) return null;
                const data = await res.json();
                if (data.error) return null;
                // Backend returns { user: {...} } — unwrap so callers can use me.id directly.
                // Falls back to data itself if not wrapped (defensive).
                return data.user ?? (data.id ? data : null);
            } catch (e) {
                return null;
            }
        },
        login: async (email: string, password: string) => {
            return request(`${API_BASE}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password }),
            });
        },
        logout: async () => {
            return request(`${API_BASE}/auth/logout`, { method: 'POST' });
        }
    },
    products: {
        list: async () => request(`${API_BASE}/products`),
        get: async (id: string) => request(`${API_BASE}/products/${id}`),
        create: async (data: any) => request(`${API_BASE}/products`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        update: async (id: string, data: any) => request(`${API_BASE}/products/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        reorder: async (items: { id: string, sortOrder: number }[]) => request(`${API_BASE}/products/reorder`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ items })
        }),
        delete: async (id: string) => request(`${API_BASE}/products/${id}`, { method: 'DELETE' }),
    },
    reservations: {
        list: async () => request(`${API_BASE}/reservations`),
        get: async (id: string) => request(`${API_BASE}/reservations/${id}`),
        create: async (data: any) => request(`${API_BASE}/reservations`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        /** 고객 메일 (관리자) — 확정 안내 · 계약서 작성 요청 · 접수 메일. 눌렀을 때만 나가고 결과는 처리 이력에 남는다 */
        customerMail: async (id: string, kind: string) => request(`${API_BASE}/reservations/${id}/customer-mail`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ kind }),
        }),
        /** 예약금 PayPal 결제 링크 (관리자) — 있으면 그대로, 없으면 청구서를 만든다 */
        paypalInvoice: async (id: string) => request(`${API_BASE}/reservations/${id}/paypal-invoice`, { method: 'POST' }),
        update: async (id: string, data: any) => request(`${API_BASE}/reservations/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        delete: async (id: string) => request(`${API_BASE}/reservations/${id}`, { method: 'DELETE' }),
    },
    quotes: {
        list: async () => request(`${API_BASE}/quotes`),
        get: async (id: string) => request(`${API_BASE}/quotes/${id}`),
        /** AI 견적 초안 (관리자 전용) — 저장하지 않고 편집기에 넣을 일정 초안을 돌려준다 */
        /** 고객 요청을 한국어로 옮기고 정리 (관리자 — 견적 편집기 일정표 위 카드) */
        requestSummary: async (id: string) => request(`${API_BASE}/quotes/${id}/request-summary`, { method: 'POST' }),
        aiDraft: async (id: string, body: { people?: number; startDate?: string; endDate?: string; revise?: { instruction: string; current: { title: string; days: unknown[]; included: string[]; excluded: string[] } } }) => request(`${API_BASE}/quotes/${id}/ai-draft`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        }),
        /** 고객이 견적 페이지를 열었음 (로그인 불필요 — 관리자 · 보내기 전 열람은 서버가 세지 않음) */
        recordView: async (id: string) => request(`${API_BASE}/quotes/${encodeURIComponent(id)}/view`, { method: 'POST' }),
        /** 같은 고객의 중복 견적(ids)을 이 견적(id) 하나로 합친다 — 보내지 않은 견적만 (관리자) */
        merge: async (id: string, ids: string[]) => request(`${API_BASE}/quotes/${encodeURIComponent(id)}/merge`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ids }),
        }),
        /** 고객이 견적서에서 확정 요청 (로그인 불필요, 견적 링크 기준) */
        requestBooking: async (id: string, message?: string) => request(`${API_BASE}/quotes/${id}/request-booking`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: message || '' }),
        }),
        create: async (data: any) => request(`${API_BASE}/quotes`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        update: async (id: string, data: any) => request(`${API_BASE}/quotes/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        delete: async (id: string) => request(`${API_BASE}/quotes/${id}`, { method: 'DELETE' }),
    },
    banners: {
        get: async () => request(`${API_BASE}/banners`),
        save: async (data: any) => request(`${API_BASE}/banners`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
    },
    settings: {
        get: async (key?: string) => request(`${API_BASE}/settings${key ? `?key=${key}` : ''}`),
        /** 설정 하나를 저장한다 */
        save: async (key: string, value: any) => request(`${API_BASE}/settings`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ [key]: value })
        }),
        /** 여러 설정을 한 번에 저장한다 */
        saveMany: async (data: Record<string, string>) => request(`${API_BASE}/settings`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
    },
    faqs: {
        list: async () => request(`${API_BASE}/faqs`),
        create: async (data: any) => request(`${API_BASE}/faqs`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        update: async (id: string, data: any) => request(`${API_BASE}/faqs/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        delete: async (id: string) => request(`${API_BASE}/faqs/${id}`, { method: 'DELETE' }),
        bulkSave: async (faqs: any[]) => request(`${API_BASE}/faqs/bulk`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ faqs })
        }),
    },
    // Tour-common FAQ — single global list shown at the bottom of every
    // product detail page (PC + mobile). Per-product `product.faqs` still
    // overrides when set.
    tourFaqs: {
        list: async (): Promise<Array<{ id: string; question: string; answer: string; sort_order: number }>> =>
            request(`${API_BASE}/tour-faqs`),
        saveBulk: async (faqs: Array<{ id?: string; question: string; answer: string }>) =>
            request(`${API_BASE}/tour-faqs`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ faqs }),
            }),
    },
    faqCategories: {
        list: async () => request(`${API_BASE}/faq-categories`),
        create: async (data: any) => request(`${API_BASE}/faq-categories`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        update: async (id: string, data: any) => request(`${API_BASE}/faq-categories/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        delete: async (id: string) => request(`${API_BASE}/faq-categories/${id}`, { method: 'DELETE' }),
    },
    reviews: {
        list: async () => request(`${API_BASE}/reviews`),
        listForProduct: async (productId: string, approvedOnly: boolean = true) => {
            const params = new URLSearchParams({ product_id: productId });
            if (approvedOnly) params.set('approved', '1');
            return request(`${API_BASE}/reviews?${params.toString()}`);
        },
        get: async (id: string) => request(`${API_BASE}/reviews/${id}`),
        getHelpfulStatus: async (id: string) => request(`${API_BASE}/reviews/${encodeURIComponent(id)}/helpful`),
        /** Ids of the reviews the signed-in member marked helpful. */
        myHelpful: async (): Promise<{ ids?: string[] }> => request(`${API_BASE}/reviews/helpful/mine`),
        toggleHelpful: async (id: string) => request(`${API_BASE}/reviews/${encodeURIComponent(id)}/helpful`, {
            method: 'POST'
        }),
        create: async (data: any) => request(`${API_BASE}/reviews`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        createForReservation: async (reservationId: string, data: Record<string, unknown>) => request(`${API_BASE}/reviews/reservation/${encodeURIComponent(reservationId)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        update: async (id: string, data: any) => request(`${API_BASE}/reviews/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        delete: async (id: string) => request(`${API_BASE}/reviews/${id}`, { method: 'DELETE' }),
    },
    itineraryTemplates: {
        list: async () => request(`${API_BASE}/itinerary-templates`),
        create: async (data: any) => request(`${API_BASE}/itinerary-templates`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        update: async (id: string, data: any) => request(`${API_BASE}/itinerary-templates/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        delete: async (id: string) => request(`${API_BASE}/itinerary-templates/${id}`, { method: 'DELETE' }),
    },
    documents: {
        itinerary: {
            get: async (reservationId: string) => request(`${API_BASE}/documents/itinerary/${reservationId}`),
        },
        contract: {
            get: async (reservationId: string) => request(`${API_BASE}/documents/contract/${reservationId}`),
            saveCustomer: async (reservationId: string, data: any) => request(`${API_BASE}/documents/contract/${reservationId}/customer`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data),
            }),
        },
    },
    /** 간이 마진 계산기 (관리자 전용 — 고객 화면에 나가지 않음) — functions/lib/marginSheets.ts */
    margins: {
        get: async (kind: 'quote' | 'reservation', id: string) => request(`${API_BASE}/margins/${kind}/${id}`),
        save: async (kind: 'quote' | 'reservation', id: string, sheet: unknown) => request(`${API_BASE}/margins/${kind}/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(sheet),
        }),
    },
    /** 예약별 현장 배정 · 잔금 수금 기록 (관리자) — functions/lib/tourOps.ts */
    tourOps: {
        list: async () => request(`${API_BASE}/tour-ops`),
        save: async (reservationId: string, patch: Record<string, string>) => request(`${API_BASE}/tour-ops/${reservationId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(patch),
        }),
    },
    /** 고객이 서명한 잔금 영수증 (관리자) — functions/lib/balanceReceipts.ts */
    balanceReceipts: {
        /** { ready, receipts: { [예약 ID]: 최신 영수증 } } */
        list: async () => request(`${API_BASE}/balance-receipts`),
        imageUrl: (id: string) => `${API_BASE}/balance-receipts/${id}/image`,
        process: async (id: string) => request(`${API_BASE}/balance-receipts/${id}/process`, { method: 'POST' }),
    },
    /** 가이드 경비 정산서 (관리자) — functions/lib/tourSettlements.ts */
    settlements: {
        list: async () => request(`${API_BASE}/settlements`),
        get: async (reservationId: string) => request(`${API_BASE}/settlements/${reservationId}`),
        save: async (reservationId: string, body: unknown) => request(`${API_BASE}/settlements/${reservationId}`, {
            method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
        }),
        approve: async (reservationId: string, undo = false) => request(`${API_BASE}/settlements/${reservationId}/approve`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ undo }),
        }),
        reopen: async (reservationId: string) => request(`${API_BASE}/settlements/${reservationId}/reopen`, { method: 'POST' }),
        confirm: async (reservationId: string, undo = false) => request(`${API_BASE}/settlements/${reservationId}/confirm`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ undo }),
        }),
        /** 이 투어의 환율 ¥1 = ₮ (0 = 단가표 기본값) */
        setFx: async (reservationId: string, rate: number) => request(`${API_BASE}/settlements/${reservationId}/fx`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rate }),
        }),
        /** 지출 관리 — 투어마다 받은 돈 · 지출 줄 · 영수증 */
        ledger: async () => request(`${API_BASE}/settlements/ledger`),
        /** 가이드 링크 주기 — 고를 예약 · 한 예약의 일정과 경비 · 확정하고 링크 받기 */
        bookings: async () => request(`${API_BASE}/settlements/bookings`),
        itineraryKo: async (reservationId: string) => request(`${API_BASE}/settlements/${reservationId}/ko`),
        sendView: async (reservationId: string) => request(`${API_BASE}/settlements/${reservationId}/send`),
        send: async (reservationId: string, body: unknown) => request(`${API_BASE}/settlements/${reservationId}/send`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
        }),
        /** 가이드에게 돌려보내기(가이드 화면에 text 가 보임) */
        sendBack: async (reservationId: string, text: string) => request(`${API_BASE}/settlements/${reservationId}/return`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }),
        }),
        /** 가이드 링크(끝났으면 7일 다시 엶) */
        openLink: async (reservationId: string) => request(`${API_BASE}/settlements/${reservationId}/link`, { method: 'POST' }),
        /** 잘못된 잔금 기록 고치기 */
        fixCash: async (reservationId: string, body: { action: 'cleared' | 'set'; yen?: number }) => request(`${API_BASE}/settlements/${reservationId}/cash`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
        }),
        addRate: async (body: { name: string; price: number }) => request(`${API_BASE}/settlements/rates/items`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
        }),
        rates: async () => request(`${API_BASE}/settlements/rates`),
        saveRates: async (body: unknown) => request(`${API_BASE}/settlements/rates`, {
            method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
        }),
        photoUrl: (reservationId: string, photoId: string) => `${API_BASE}/settlements/${reservationId}/photos/${photoId}`,
    },
    /** 가이드 전용 링크 발급 · 끊기 (관리자) — functions/lib/guideLinks.ts */
    guideLinks: {
        /** 배정표 — 예약마다 살아 있는 최신 링크 { ready, links: { [예약 ID]: link } } */
        list: async () => request(`${API_BASE}/guide-links`),
        get: async (reservationId: string) => request(`${API_BASE}/guide-links/${reservationId}`),
        issue: async (reservationId: string) => request(`${API_BASE}/guide-links/${reservationId}`, { method: 'POST' }),
        revoke: async (reservationId: string) => request(`${API_BASE}/guide-links/${reservationId}`, { method: 'DELETE' }),
    },
    tourGuides: {
        list: async () => request(`${API_BASE}/tour-guides`),
        create: async (data: any) => request(`${API_BASE}/tour-guides`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        update: async (id: string, data: any) => request(`${API_BASE}/tour-guides/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        delete: async (id: string) => request(`${API_BASE}/tour-guides/${id}`, { method: 'DELETE' }),
        /** 승인 대기 → 활동중(1클릭 승인) 등 상태만 바꿈 */
        setStatus: async (id: string, status: 'active' | 'pending' | 'inactive') => request(`${API_BASE}/tour-guides/${id}/status`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status })
        }),
        /** 가이드 등록 초대 링크 토큰(한 번 · 14일) — functions/lib/guideInvites.ts */
        createInvite: async (): Promise<{ token: string; expiresAt: string }> => request(`${API_BASE}/tour-guides/invites`, { method: 'POST' }),
    },
    guides: {
        list: async () => request(`${API_BASE}/guides`),
        get: async (id: string) => request(`${API_BASE}/guides/${id}`),
        create: async (data: any) => request(`${API_BASE}/guides`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        update: async (id: string, data: any) => request(`${API_BASE}/guides/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        delete: async (id: string) => request(`${API_BASE}/guides/${id}`, { method: 'DELETE' }),
        save: async (data: any[]) => request(`${API_BASE}/guides/bulk`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ guides: data })
        }),
    },
    magazines: {
        /** `summary` leaves out each article's body (list screens only). */
        list: async (summary?: boolean) => request(`${API_BASE}/magazines${summary ? '?summary=1' : ''}`),
        get: async (id: string) => request(`${API_BASE}/magazines/${id}`),
        create: async (data: any) => request(`${API_BASE}/magazines`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        update: async (id: string, data: any) => request(`${API_BASE}/magazines/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        delete: async (id: string) => request(`${API_BASE}/magazines/${id}`, { method: 'DELETE' }),
    },
    touristSpots: {
        // Reusable master library — admin picks from this when filling out
        // a timeline event in the itinerary editor.
        list: async (params?: { q?: string; active?: boolean }) => {
            const qs = new URLSearchParams();
            if (params?.q) qs.set('q', params.q);
            if (params?.active === false) qs.set('active', '0');
            const tail = qs.toString();
            return request(`${API_BASE}/tourist-spots${tail ? '?' + tail : ''}`);
        },
        get: async (id: string) => request(`${API_BASE}/tourist-spots/${id}`),
        create: async (data: any) => request(`${API_BASE}/tourist-spots`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
        }),
        update: async (id: string, data: any) => request(`${API_BASE}/tourist-spots/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
        }),
        delete: async (id: string) => request(`${API_BASE}/tourist-spots/${id}`, { method: 'DELETE' }),
        /** 상품 일정의 우리 사진·설명으로 관광지 마스터 자동 채우기 (productId 가 있으면 그 상품만) */
        autoFill: async (body: { productId?: string; dryRun?: boolean } = {}) => request(`${API_BASE}/tourist-spots/auto-fill`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        }),
    },
    hotels: {
        // Reusable master library — admin picks from this when filling out
        // a day's accommodation slot in the itinerary editor.
        // Optional query params: { q, country, city, active }
        list: async (params?: { q?: string; country?: string; city?: string; active?: boolean }) => {
            const qs = new URLSearchParams();
            if (params?.q) qs.set('q', params.q);
            if (params?.country) qs.set('country', params.country);
            if (params?.city) qs.set('city', params.city);
            if (params?.active === false) qs.set('active', '0');
            const tail = qs.toString();
            return request(`${API_BASE}/hotels${tail ? '?' + tail : ''}`);
        },
        get: async (id: string) => request(`${API_BASE}/hotels/${id}`),
        create: async (data: any) => request(`${API_BASE}/hotels`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
        }),
        update: async (id: string, data: any) => request(`${API_BASE}/hotels/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
        }),
        delete: async (id: string) => request(`${API_BASE}/hotels/${id}`, { method: 'DELETE' }),
    },
    accommodations: {
        list: async () => request(`${API_BASE}/accommodations`),
        get: async (id: string) => request(`${API_BASE}/accommodations/${id}`),
        create: async (data: any) => request(`${API_BASE}/accommodations`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        update: async (id: string, data: any) => request(`${API_BASE}/accommodations/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        delete: async (id: string) => request(`${API_BASE}/accommodations/${id}`, { method: 'DELETE' }),
        save: async (data: any[]) => request(`${API_BASE}/accommodations/bulk`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ accommodations: data })
        }),
    },
    categories: {
        list: async (type?: string) => request(`${API_BASE}/categories${type ? `?type=${type}` : ''}`),
        get: async (slug: string) => request(`${API_BASE}/categories/${slug}`),
        create: async (data: any) => request(`${API_BASE}/categories`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        update: async (id: string, data: any) => request(`${API_BASE}/categories/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        rename: async (oldId: string, newId: string) => request(`${API_BASE}/categories/${oldId}/rename`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ new_id: newId })
        }),
        delete: async (id: string) => request(`${API_BASE}/categories/${id}`, { method: 'DELETE' }),
        bulkSave: async (categories: any[]) => request(`${API_BASE}/categories/bulk`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ categories })
        }),
    },
    notifications: {
        sendEmail: async (to: string, type: string, data: any) => {
            return request('/api/notifications/email', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ to, type, data })
            });
        },
        list: async () => request(`${API_BASE}/notifications`),
        update: async (id: string, data: any) => request(`${API_BASE}/notifications/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        markAllRead: async () => request(`${API_BASE}/notifications/mark-all-read`, {
            method: 'PUT',
        }),
    },
    travelMates: {
        list: async () => request(`${API_BASE}/travel-mates`),
        get: async (id: string) => request(`${API_BASE}/travel-mates/${id}`),
        create: async (data: any) => request(`${API_BASE}/travel-mates`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        update: async (id: string, data: any) => request(`${API_BASE}/travel-mates/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        delete: async (id: string) => request(`${API_BASE}/travel-mates/${id}`, { method: 'DELETE' }),
        // Public view counter (editing the post itself is author/admin-only).
        view: async (id: string) => request(`${API_BASE}/travel-mates/${id}/view`, { method: 'POST' }),
        // 参加リクエスト — tells the host someone wants to join; it never changes the member count.
        /** Request count and whether the caller asked; the host / an admin also gets `requesters`. */
        requests: async (id: string): Promise<MateJoinRequests> => request(`${API_BASE}/travel-mates/${encodeURIComponent(id)}/requests`),
        /** Signed-in members other than the host, while the post is open. Asking twice is harmless. */
        requestJoin: async (id: string): Promise<{ success: boolean; requested: boolean; count: number }> =>
            request(`${API_BASE}/travel-mates/${encodeURIComponent(id)}/requests`, { method: 'POST' }),
        cancelJoin: async (id: string): Promise<{ success: boolean; requested: boolean; count: number }> =>
            request(`${API_BASE}/travel-mates/${encodeURIComponent(id)}/requests`, { method: 'DELETE' }),
    },
    chats: {
        list: async () => request(`${API_BASE}/chats`),
        get: async (id: string) => request(`${API_BASE}/chats/${id}`),
        /** People the signed-in member may message: hosts of posts they asked to join, and members who asked to join theirs. */
        partners: async (): Promise<ChatPartner[]> => request(`${API_BASE}/chats/partners`),
        /** Opens (or finds) the room with `partner_id`; the server checks the 参加リクエスト link on `mate_id`. */
        create: async (data: { partner_id: string; mate_id?: string }) => request(`${API_BASE}/chats`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
    },
    messages: {
        list: async (roomId: string) => request(`${API_BASE}/messages?room_id=${roomId}`),
        create: async (data: any) => request(`${API_BASE}/messages`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
    },
    quickLinks: {
        list: async () => request(`${API_BASE}/quick-links`),
    },
    eventBanners: {
        list: async () => request(`${API_BASE}/event-banners`),
    },
    // 旅行企画展 — the /promotions cards, curated at /admin/promotions.
    promotions: {
        /** Active promotions in display order (public). */
        list: async (): Promise<Promotion[]> => request(`${API_BASE}/promotions`),
        /** Every promotion, hidden ones included (admin only). */
        listAll: async (): Promise<Promotion[]> => request(`${API_BASE}/promotions?all=1`),
        get: async (id: string): Promise<Promotion> => request(`${API_BASE}/promotions/${encodeURIComponent(id)}`),
        create: async (data: PromotionInput): Promise<{ success: boolean; id: string }> => request(`${API_BASE}/promotions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        /** Only the fields passed are changed. */
        update: async (id: string, data: Partial<PromotionInput>): Promise<{ success: boolean }> => request(`${API_BASE}/promotions/${encodeURIComponent(id)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        reorder: async (items: { id: string; sort_order: number }[]): Promise<{ success: boolean }> => request(`${API_BASE}/promotions/reorder`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ items })
        }),
        delete: async (id: string): Promise<{ success: boolean }> => request(`${API_BASE}/promotions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    },
    // お問い合わせ — the /contact form; read and managed at /admin/inquiries.
    inquiries: {
        /** Public. A rejection throws an Error whose message is the server's error code (see INQUIRY_REQUEST_FAILED). */
        create: async (data: InquiryInput): Promise<{ success: boolean; id: string }> => {
            const res = await fetch(`${API_BASE}/inquiries`, {
                method: 'POST',
                credentials: 'include',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                throw new Error(typeof err?.code === 'string' && err.code ? err.code : INQUIRY_REQUEST_FAILED);
            }
            return res.json();
        },
        /** Newest first (admin only). */
        list: async (status?: InquiryStatus): Promise<InquiryRecord[]> =>
            request(`${API_BASE}/inquiries${status ? `?status=${encodeURIComponent(status)}` : ''}`),
        /** Only the fields passed are changed (admin only). */
        update: async (id: string, data: { status?: InquiryStatus; admin_note?: string }): Promise<{ success: boolean }> => request(`${API_BASE}/inquiries/${encodeURIComponent(id)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        delete: async (id: string): Promise<{ success: boolean }> => request(`${API_BASE}/inquiries/${encodeURIComponent(id)}`, { method: 'DELETE' }),
        /** 같은 사람의 중복 문의(ids)를 이 문의(id) 하나로 — 지우는 문의 내용은 관리자 메모에 덧붙음 (admin only). */
        merge: async (id: string, ids: string[]): Promise<{ success: boolean; merged: number }> => request(`${API_BASE}/inquiries/${encodeURIComponent(id)}/merge`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ids })
        }),
    },
    recentlyViewed: {
        list: async () => request(`${API_BASE}/recently-viewed`),
        upsert: async (data: any) => request(`${API_BASE}/recently-viewed`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        /** Removes one history entry (the row id from `list`, not the product id). */
        remove: async (id: string): Promise<{ success: boolean }> => request(`${API_BASE}/recently-viewed/${encodeURIComponent(id)}`, { method: 'DELETE' }),
        /** Removes the caller's whole history. */
        clear: async (): Promise<{ success: boolean }> => request(`${API_BASE}/recently-viewed`, { method: 'DELETE' }),
    },
    wishlist: {
        list: async () => request(`${API_BASE}/wishlist`),
        add: async (data: any) => request(`${API_BASE}/wishlist`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        }),
        remove: async (id: string) => request(`${API_BASE}/wishlist/${id}`, { method: 'DELETE' }),
    },
    storage: {
        upload: async (file: File, bucket: string = 'milkyway-assets', folder: string = 'uploads') => {
            // TODO: Implement R2 upload
            console.log('Upload not implemented yet');
            return 'https://placehold.co/600x400';
        }
    },
};
