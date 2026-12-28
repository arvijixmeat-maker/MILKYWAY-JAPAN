/**
 * 관리자 화면 날짜 표시 — 화면마다 「2026. 12. 11.」 「12/11」 「2026/12/11」 처럼 제각각이던 것을 한 형식으로.
 *   날짜      2026.12.11
 *   날짜+시각 2026.12.11 16:17
 *   짧게      12.11 16:17
 * 값이 없거나 읽을 수 없으면 「Invalid Date」 대신 fallback(기본 「-」).
 *
 * 서버 값의 모양:
 *   「YYYY-MM-DD」             — 여행 날짜. 그 날짜 그대로(시간대 변환 없음).
 *   「YYYY-MM-DD HH:MM:SS」     — D1 CURRENT_TIMESTAMP(UTC, 시간대 표기 없음). Safari 는 이 모양을 못 읽어
 *                                 Invalid Date 가 나왔음 → UTC 로 읽어 브라우저 시간으로 보여 준다.
 *   ISO(…Z / +09:00), 숫자 ms — 그대로.
 */
export type DateInput = string | number | Date | null | undefined;

const pad = (n: number) => String(n).padStart(2, '0');

export const parseAdminDate = (raw: DateInput): Date | null => {
    if (raw === null || raw === undefined || raw === '') return null;
    if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? null : raw;
    if (typeof raw === 'number') {
        const d = new Date(raw);
        return Number.isNaN(d.getTime()) ? null : d;
    }
    const s = String(raw).trim();
    if (!s) return null;
    const dateOnly = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (dateOnly) return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
    const iso = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(s) ? `${s.replace(' ', 'T')}Z` : s;
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? null : d;
};

/** 브라우저 시간으로 「YYYY-MM-DD」 — toISOString() 은 UTC 라 한국 · 몽골에서는 하루 전 날짜가 나온다 */
export const toDateKey = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** 「YYYY-MM-DD」 + n일 → 「YYYY-MM-DD」 (읽을 수 없으면 빈 칸) */
export const addDaysKey = (date: string, offset: number): string => {
    const m = String(date || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return '';
    return toDateKey(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + offset));
};

/** 2026.12.11 */
export const fmtAdminDate = (raw: DateInput, fallback = '-'): string => {
    const d = parseAdminDate(raw);
    return d ? `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}` : fallback;
};

/** 2026.12.11 16:17 */
export const fmtAdminDateTime = (raw: DateInput, fallback = '-'): string => {
    const d = parseAdminDate(raw);
    return d ? `${fmtAdminDate(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}` : fallback;
};

/** 12.11 16:17 — 좁은 칸 · 이력 줄 */
export const fmtAdminShortDateTime = (raw: DateInput, fallback = '-'): string => {
    const d = parseAdminDate(raw);
    return d ? `${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}` : fallback;
};
