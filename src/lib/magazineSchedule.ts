/**
 * 매거진 예약 발행 (2026-12-12, 어드민 남은 개발 5번).
 *
 * `magazines.publish_at` = 공개 시각(ISO, UTC). 비어 있으면 예전처럼 「발행 상태」만 본다.
 * 발행 상태가 켜져 있어도 publish_at 이 아직 오지 않았으면 고객 목록 · 상세 · 사이트맵 · 미리 그린 HTML 에서 빠진다(임시저장과 같음).
 * 그 시각이 지나면 따로 할 일 없이 다음 요청부터 보인다(크론 없음).
 * 고객 화면의 글 날짜(created_at)는 예약 발행한 글이면 publish_at 으로 바꿔 내보낸다(`publicMagazineRow`).
 * 관리자 화면 시각은 한국 시간(KST, UTC+9) — 입력칸 「YYYY-MM-DDTHH:MM」 ↔ ISO 는 아래 두 함수로.
 */

const KST_MS = 9 * 3600_000;

type Row = Record<string, unknown>;

/** 예약 발행 시각(밀리초). 없거나 읽을 수 없으면 null */
export const publishAtMs = (row: Row): number | null => {
    const v = row.publish_at;
    if (typeof v !== 'string' || !v.trim()) return null;
    const t = Date.parse(v);
    return Number.isFinite(t) ? t : null;
};

/** 발행 상태(is_published · 예전 is_active, 값이 없으면 발행) */
export const isPublishedFlag = (row: Row): boolean => {
    const v = row.is_published ?? row.is_active ?? 1;
    return v === true || Number(v) === 1;
};

/** 고객에게 보여도 되는 글 — 발행 상태 + 예약 시각이 지났거나 없음 */
export const isLiveMagazine = (row: Row, now = Date.now()): boolean => {
    if (!isPublishedFlag(row)) return false;
    const at = publishAtMs(row);
    return at === null || at <= now;
};

/** 발행 상태는 켜져 있고 아직 시각이 안 온 글 */
export const isScheduledMagazine = (row: Row, now = Date.now()): boolean => {
    const at = publishAtMs(row);
    return isPublishedFlag(row) && at !== null && at > now;
};

/** ISO → DB 시각 글자(「YYYY-MM-DD HH:MM:SS」, UTC) — created_at 과 같은 모양 */
const toDbTime = (ms: number) => new Date(ms).toISOString().replace('T', ' ').slice(0, 19);

/** 고객에게 내보낼 글 — 예약 발행한 글은 글 날짜를 공개 시각으로 */
export const publicMagazineRow = <T extends Row>(row: T): T => {
    const at = publishAtMs(row);
    return at === null ? row : { ...row, created_at: toDbTime(at) };
};

/** 정렬용 글 날짜(밀리초) — 예약 발행 시각, 없으면 created_at */
export const magazineDateMs = (row: Row): number => {
    const at = publishAtMs(row);
    if (at !== null) return at;
    const raw = typeof row.created_at === 'string' ? row.created_at : '';
    const t = Date.parse(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(raw) ? `${raw.replace(' ', 'T')}Z` : raw);
    return Number.isFinite(t) ? t : 0;
};

/** 저장할 값 — 빈 값이면 null(예약 없음), 읽을 수 없으면 undefined(잘못된 값) */
export const normalizePublishAt = (v: unknown): string | null | undefined => {
    if (v === null || v === undefined || v === '') return null;
    const t = Date.parse(String(v));
    return Number.isFinite(t) ? new Date(t).toISOString() : undefined;
};

/** 관리자 입력칸(KST 「YYYY-MM-DDTHH:MM」) → ISO */
export const kstInputToIso = (value: string): string => {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
    if (!m) return '';
    const ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) - KST_MS;
    return new Date(ms).toISOString();
};

/** ISO → 관리자 입력칸(KST 「YYYY-MM-DDTHH:MM」) */
export const isoToKstInput = (iso?: string | null): string => {
    const t = iso ? Date.parse(iso) : NaN;
    if (!Number.isFinite(t)) return '';
    return new Date(t + KST_MS).toISOString().slice(0, 16);
};

/** ISO → 「MM.DD HH:mm」(KST) */
export const kstLabel = (iso?: string | null): string => {
    const v = isoToKstInput(iso);
    return v ? `${v.slice(5, 7)}.${v.slice(8, 10)} ${v.slice(11, 16)}` : '';
};

/** 하루 세 번(오전 9시 · 낮 12시 · 오후 3시, KST) 중 아직 비어 있는 다음 시각 — 「다음 빈 시간」 버튼 */
export const DEFAULT_SLOTS_KST = [9, 12, 15];
export const nextFreeSlot = (taken: Array<string | null | undefined>, now = Date.now(), slots = DEFAULT_SLOTS_KST): string => {
    const used = new Set(taken.map((t) => (t ? Date.parse(t) : NaN)).filter(Number.isFinite));
    const kstNow = new Date(now + KST_MS);
    for (let day = 0; day < 60; day += 1) {
        for (const h of slots) {
            const ms = Date.UTC(kstNow.getUTCFullYear(), kstNow.getUTCMonth(), kstNow.getUTCDate() + day, h, 0) - KST_MS;
            if (ms > now && !used.has(ms)) return new Date(ms).toISOString();
        }
    }
    return '';
};

/** 미래 시각(ISO)인지 — 예약 상태 표시용 */
export function isFutureIso(iso: string | null | undefined, now: number = Date.now()): boolean {
    const ms = iso ? Date.parse(iso) : NaN;
    return Number.isFinite(ms) && ms > now;
}

/**
 * DB 시각(UTC) → 시간대가 붙은 ISO 8601(JSON-LD datePublished · dateModified 용).
 * 「YYYY-MM-DD HH:MM:SS」 나 시간대 없는 「YYYY-MM-DDTHH:MM:SS」 는 UTC 라 Z 를 붙인다(시각은 그대로).
 * 이미 Z · +09:00 같은 시간대가 있으면 그대로. 리치 결과 테스트 「시간대 누락」 경고(2026-12-21).
 */
export const dbTimeIso = (v: unknown): string | undefined => {
    if (typeof v !== 'string' || !v.trim()) return undefined;
    const t = v.trim();
    const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)$/.exec(t);
    if (m) return `${m[1]}T${m[2]}Z`;
    return t;
};
