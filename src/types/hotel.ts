// Hotel master record — reusable across products and reservations.
// Stored as a snapshot at pick-time (id + denormalized name) in
// product itineraries so historical data survives master edits/deletions.
export interface Hotel {
    id: string;
    code?: string;           // Internal short code (e.g., HS40530)
    name_kr: string;         // 한글 명칭 (필수)
    name_local?: string;     // 현지/영문 명칭
    country?: string;        // 国가 (e.g., 싱가포르)
    city?: string;           // 도시
    region?: string;         // 지역 (e.g., 아시아)
    star_rating?: number;    // 1~5
    address?: string;
    latitude?: number | null;
    longitude?: number | null;
    description?: string;
    website?: string;
    /** 현장 정보(2026-12-11) — 칸은 /api/migrate-db 가 더함 */
    phone?: string;
    check_in?: string;      // 예: 14:00
    check_out?: string;
    map_url?: string;       // 구글 지도 등 링크(없으면 좌표 · 주소로 만듦)
    images?: string[];
    amenities?: string[];    // ["수영장", "사우나", ...]
    is_active?: boolean;
    created_at?: string;
    updated_at?: string;
}

/** 숙소 지도 링크 — 저장한 링크 → 좌표 → 주소(구글 지도 검색) 순. 없으면 빈 값. */
export const hotelMapUrl = (h?: Pick<Hotel, 'map_url' | 'latitude' | 'longitude' | 'address' | 'name_local'> | null): string => {
    if (!h) return '';
    if (h.map_url && /^https?:\/\//i.test(h.map_url)) return h.map_url;
    if (h.latitude != null && h.longitude != null && !Number.isNaN(Number(h.latitude)) && !Number.isNaN(Number(h.longitude))) {
        return `https://www.google.com/maps/search/?api=1&query=${Number(h.latitude)},${Number(h.longitude)}`;
    }
    const q = (h.address || '').trim();
    return q ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}` : '';
};
