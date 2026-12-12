/**
 * 예약 한 건의 일차별 일정 — 고객 확정일정표(GET /api/documents/itinerary/:id)와
 * 가이드 전용 링크(GET /api/guide-view/:token)가 같이 쓴다.
 * 순서: 고객별 저장 문서(document_content) → 고른 일정 템플릿 → 예약한 상품의 일정 블록,
 * 숙소는 숙소배정(daily_accommodations)이 있으면 그것을 우선.
 */

const DOC_SETTINGS_MARKER = '\n\n__MILKYWAY_DOCUMENT_SETTINGS__=';

export const parseNestedJson = (value: any, fallback: any = null, maxDepth = 2) => {
    if (!value) return fallback;
    let parsed = value;
    for (let depth = 0; depth < maxDepth && typeof parsed === 'string'; depth += 1) {
        try {
            parsed = JSON.parse(parsed);
        } catch {
            return fallback;
        }
    }
    return parsed;
};

export const decodeTemplateDescription = (raw = '') => {
    const [description, encoded] = String(raw || '').split(DOC_SETTINGS_MARKER);
    if (!encoded) return { description: raw || '', documentSettings: null };
    try {
        return { description, documentSettings: JSON.parse(encoded) };
    } catch {
        return { description, documentSettings: null };
    }
};

// 상품의 일정 블록(dayInfo/timeline) → 문서 DAY 배열.
// 사이트에서 상품을 예약한 고객은 관리자가 문서를 편집하지 않아도 상품 일정·사진으로
// 새 디자인 확정일정표가 바로 나오도록 한다 (편집기 productBlocksToDays 와 같은 규칙).
const productBlocksToDays = (blocks: any[]): any[] => {
    const days: any[] = [];
    let cur: any = null;
    const parse = (v: any) => { if (typeof v !== 'string') return v || {}; try { return JSON.parse(v); } catch { return {}; } };
    for (const block of Array.isArray(blocks) ? blocks : []) {
        if (block?.type === 'dayInfo') {
            const info = parse(block.content);
            cur = {
                day: days.length + 1,
                date: '',
                title: info.title || '',
                region: '',
                summary: info.description || '',
                activities: [],
                meals: info.meals || {},
                accommodation: info.accommodation ? {
                    id: info.accommodationHotelId,
                    name: info.accommodation,
                    location: info.accommodationAddress,
                    images: info.accommodationImages || [],
                    description: info.accommodationDescription,
                } : null,
            };
            days.push(cur);
        } else if (block?.type === 'timeline') {
            if (!cur) { cur = { day: 1, title: '', region: '', summary: '', activities: [], meals: {}, accommodation: null }; days.push(cur); }
            const t = parse(block.content);
            cur.activities.push({ time: '', type: 'sightseeing', title: t.title || '', description: t.description || '', images: t.images || [] });
        }
    }
    return days.filter(d => d.title || d.activities.length);
};

const loadProductDays = async (db: any, productId?: string | null, productName?: string | null): Promise<{ name: string; days: any[] } | null> => {
    try {
        const prod: any = productId
            ? await db.prepare('SELECT name, itinerary_blocks FROM products WHERE id = ? LIMIT 1').bind(productId).first()
            : productName ? await db.prepare('SELECT name, itinerary_blocks FROM products WHERE name = ? LIMIT 1').bind(productName).first() : null;
        if (!prod?.itinerary_blocks) return null;
        const days = productBlocksToDays(parseNestedJson(prod.itinerary_blocks, []));
        return days.length ? { name: prod.name, days } : null;
    } catch {
        return null;
    }
};

export const buildItineraryDays = async (db: any, reservation: any): Promise<{ dailyAccommodations: any[]; assignedGuide: any; template: any; days: any[] }> => {
    // Parse JSON fields
    let dailyAccommodations: any[] = [];
    try {
        dailyAccommodations = reservation.daily_accommodations ? JSON.parse(reservation.daily_accommodations) : [];
    } catch { dailyAccommodations = []; }

    let assignedGuide: any = null;
    try {
        assignedGuide = reservation.assigned_guide ? JSON.parse(reservation.assigned_guide) : null;
    } catch { assignedGuide = null; }

    // Fetch itinerary template (if selected)
    let template: any = null;
    if (reservation.itinerary_template_id) {
        const t: any = await db.prepare(
            'SELECT * FROM itinerary_templates WHERE id = ?'
        ).bind(reservation.itinerary_template_id).first();
        if (t) {
            let days: any[] = [];
            try { days = t.days ? JSON.parse(t.days) : []; } catch { days = []; }
            const decoded = decodeTemplateDescription(t.description || '');
            template = {
                id: t.id,
                name: t.name,
                description: decoded.description,
                documentSettings: decoded.documentSettings,
                days,
            };
        }
    }

    // 고객별로 편집·저장된 문서 내용이 있으면 템플릿보다 우선 사용
    const dc = parseNestedJson(reservation.document_content);
    if (dc && (Array.isArray(dc.days) || dc.documentSettings)) {
        template = {
            id: template?.id || 'custom',
            name: dc.name || template?.name || '',
            description: dc.description || template?.description || '',
            documentSettings: dc.documentSettings || template?.documentSettings || null,
            days: Array.isArray(dc.days) ? dc.days : (template?.days || []),
        };
    }

    // 저장된 문서·템플릿 일정이 없으면 예약한 상품의 일정으로 채운다
    if (!template || !Array.isArray(template.days) || template.days.length === 0) {
        const fromProduct = await loadProductDays(db, reservation.product_id, reservation.product_name);
        if (fromProduct) {
            template = {
                id: template?.id || 'product',
                name: template?.name || fromProduct.name,
                description: template?.description || '',
                documentSettings: template?.documentSettings || null,
                days: fromProduct.days,
            };
        }
    }

    // Compute day-by-day merged view
    const mergedDays = (template?.days || []).map((tday: any, idx: number) => {
        const dayNumber = tday.day || idx + 1;
        const assignedAccommodation = dailyAccommodations.find((d: any) => d.day === dayNumber)?.accommodation || null;
        const templateAccommodation = tday.accommodation
            ? (typeof tday.accommodation === 'string' ? { name: tday.accommodation } : tday.accommodation)
            : null;
        return {
            day: dayNumber,
            date: tday.date || '',
            title: tday.title || '',
            // 편집기에서 DAY 제목으로 고른 관광지 사진 — 고객 화면 일정 카드 · 경로 사진에 쓴다
            titleImage: typeof tday.titleImage === 'string' ? tday.titleImage : '',
            region: tday.region || '',
            // 편집기 「이동 시간」 — 고객 화면 DAY 머리에 「(移動 約4時間)」으로 보인다
            move: tday.move || '',
            summary: tday.summary || '',
            // 편집기 「DAY 포인트」 — 고객 화면 DAY 안 POINT 줄. 이 필드가 빠져 고객에게 안 보였다
            note: tday.note || '',
            activities: Array.isArray(tday.activities) ? tday.activities : [],
            meals: tday.meals || {},
            accommodation: assignedAccommodation || templateAccommodation,
        };
    });

    // If template has fewer days than accommodations, pad with accommodation-only rows
    if (dailyAccommodations.length > mergedDays.length) {
        for (let d = mergedDays.length + 1; d <= dailyAccommodations.length; d++) {
            const accommodation = dailyAccommodations.find((x: any) => x.day === d)?.accommodation || null;
            if (accommodation) mergedDays.push({ day: d, date: dailyAccommodations.find((x: any) => x.day === d)?.date || '', title: '', activities: [], accommodation });
        }
    }


    return { dailyAccommodations, assignedGuide, template, days: mergedDays };
};
