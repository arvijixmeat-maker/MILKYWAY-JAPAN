/**
 * 견적 후속 관리 — 열람 · 만료 상태, 리마인드 메일 초안, 같은 고객의 중복 요청 묶기.
 * (관리자 견적 목록 · 문의 목록이 같이 씀)
 */
import { mergeQuoteDocSettings, parseDate } from '../trip-doc/tripDocModel';

const DAY = 24 * 60 * 60 * 1000;

/** 관리자 목록의 견적 한 줄 — camelCase · snake_case 가 섞여 있다 */
export type QuoteLike = Record<string, unknown>;
const str = (v: unknown): string | null => (v === null || v === undefined || v === '' ? null : String(v));

/* ── 시각 ─────────────────────────────────────────────── */

/** 서버 시각 → Date. ISO(…Z)는 그대로, D1 의 "YYYY-MM-DD HH:MM:SS"(UTC)는 Z 를 붙여 읽는다. */
export const parseServerTime = (value?: string | null): Date | null => {
    if (!value) return null;
    const s = String(value).trim();
    const iso = /[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : `${s.replace(' ', 'T')}Z`;
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? null : d;
};

const fmtMD = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}`;
const fmtMDHM = (d: Date) => `${fmtMD(d)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
export const fmtJa = (d: Date) => `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;

/* ── 열람 · 만료 ─────────────────────────────────────── */

export interface QuoteTrackingInfo {
    sentAt: string | null;
    sentVia?: string | null;
    sendFailedAt?: string | null;
    sendError?: string | null;
    firstViewedAt: string | null;
    lastViewedAt: string | null;
    viewCount: number;
    merged?: Array<{ id: string; mergedAt: string; createdAt: string | null; name: string; email: string; phone: string; destination: string; headcount: string; period: string; budget: string; request: string }>;
}

const parseDoc = (q: QuoteLike): Record<string, unknown> | null => {
    let dc: unknown = q.documentContent ?? q.document_content;
    for (let i = 0; i < 2 && typeof dc === 'string'; i += 1) {
        try { dc = JSON.parse(dc); } catch { return null; }
    }
    return dc && typeof dc === 'object' ? dc as Record<string, unknown> : null;
};

/**
 * 고객 견적서에 적힌 유효기한과 같은 규칙(`buildTripDoc`):
 * 문서 설정의 유효기한, 없으면 발행일(견적의 마지막 수정일) + 7일 23:59.
 * 날짜는 고객 화면처럼 저장된 글자의 날짜(`parseDate`)로 읽는다 — 시각대를 바꾸면 하루 어긋난다.
 * 견적서 문서를 저장하지 않은 견적은 고객 화면에 유효기한이 나오지 않으므로 null (EstimateDetail 과 같은 조건).
 */
export const quoteValidUntil = (q: QuoteLike): Date | null => {
    const doc = parseDoc(q);
    const settings = doc?.documentSettings && typeof doc.documentSettings === 'object' ? doc.documentSettings as Record<string, unknown> : null;
    const hasDays = Array.isArray(doc?.days) && (doc!.days as unknown[]).length > 0;
    if (!doc || (!settings && !hasDays && !q.itineraryTemplateId && !q.itinerary_template_id)) return null;
    const quoteDoc = mergeQuoteDocSettings(settings?.quoteDoc);
    const fixed = parseDate(quoteDoc.validUntil);
    if (fixed) return new Date(fixed.getFullYear(), fixed.getMonth(), fixed.getDate(), 23, 59, 59);
    const issued = parseDate(str(q.updatedAt ?? q.updated_at ?? q.createdAt ?? q.created_at));
    if (!issued) return null;
    return new Date(issued.getFullYear(), issued.getMonth(), issued.getDate() + 7, 23, 59, 59);
};

export interface FollowUp {
    /** 「발송됨」 상태일 때만 (그 밖의 상태는 배지 없음) */
    active: boolean;
    viewed: boolean;
    viewCount: number;
    viewedLabel: string;
    validUntil: Date | null;
    /** 남은 날 (오늘 만료 = 0, 지났으면 음수) */
    daysLeft: number | null;
    expiryLabel: string;
    /** 열람 기록이 있는지 — 이 기능 전에 보낸 견적은 기록이 없다(미열람으로 보이지 않게) */
    tracked: boolean;
    /** 마지막 메일이 나가지 않은 견적 — 「다시 보내기」 */
    sendFailed: boolean;
    failedLabel: string;
    /** 메일이 아니라 관리자가 링크를 직접 전달했다고 표시한 견적 */
    byHand: boolean;
    /** 미열람 3일 이상 · 만료 2일 전 ~ 만료 후 14일 — 리마인드를 권함 */
    needsReminder: boolean;
}

/** 만료 후 이 날수가 지나면 리마인드 목록에서 뺀다 (오래된 견적이 계속 쌓이지 않게) */
const EXPIRED_REMINDER_DAYS = 14;

/** 견적을 아직 보내고 있는 상태 — 예약으로 넘어간 뒤에는 실패 표시를 보이지 않는다 */
const SENDABLE = new Set(['new', 'pending', 'processing', 'answered']);

/** 메일이 왜 안 나갔는지 — 사이트 메일 연결 문제면 고객 주소를 고쳐도 소용없으므로 나눠서 알린다 */
export const sendErrorReason = (error?: string | null): string =>
    /api key|RESEND_API_KEY|unauthorized|\b40[13]\b/i.test(error || '')
        ? '사이트 메일 연결에 문제가 있어요. 고객 메일 주소와는 상관없어요.'
        : '고객 메일 주소를 확인해 주세요.';

export const quoteFollowUp = (q: QuoteLike, now = new Date()): FollowUp => {
    const t = (q.tracking || null) as QuoteTrackingInfo | null;
    const active = q.status === 'answered';
    const viewCount = Number(t?.viewCount) || 0;
    const last = parseServerTime(t?.lastViewedAt);
    const viewed = viewCount > 0;
    const tracked = !!t?.sentAt || viewed;
    const validUntil = active ? quoteValidUntil(q) : null;
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const daysLeft = validUntil
        ? Math.round((new Date(validUntil.getFullYear(), validUntil.getMonth(), validUntil.getDate()).getTime() - today.getTime()) / DAY)
        : null;
    const sent = parseServerTime(t?.sentAt) || parseServerTime(str(q.updatedAt ?? q.updated_at));
    const sinceSent = sent ? (now.getTime() - sent.getTime()) / DAY : 0;
    const expiryLabel = daysLeft === null ? ''
        : daysLeft < 0 ? `만료 ${fmtMD(validUntil!)}`
            : daysLeft === 0 ? '오늘 만료'
                : `만료 D-${daysLeft}`;
    const failedAt = SENDABLE.has(String(q.status || 'new')) ? parseServerTime(t?.sendFailedAt) : null;
    return {
        active,
        sendFailed: !!failedAt,
        failedLabel: failedAt ? `${active ? '재발송' : '메일 발송'} 실패 · ${fmtMDHM(failedAt)}` : '',
        byHand: active && t?.sentVia === 'manual',
        viewed,
        viewCount,
        tracked,
        viewedLabel: viewed ? `열람 ${viewCount}회${last ? ` · ${fmtMDHM(last)}` : ''}` : tracked ? '미열람' : '열람 기록 없음',
        validUntil,
        daysLeft,
        expiryLabel,
        needsReminder: active && (
            (tracked && !viewed && sinceSent >= 3)
            || (daysLeft !== null && daysLeft <= 2 && daysLeft >= -EXPIRED_REMINDER_DAYS)
        ),
    };
};

/* ── 리마인드 메일 초안 (일본어) ─────────────────────── */

export const ESTIMATE_BASE_URL = 'https://mongolryokou.com/estimate/';

export const reminderDraft = (q: QuoteLike, follow: FollowUp): { subject: string; body: string } => {
    const name = String(q.name || '').trim() || 'お客';
    const url = `${ESTIMATE_BASE_URL}${String(q.id || '')}`;
    const expired = follow.daysLeft !== null && follow.daysLeft < 0;
    const until = follow.validUntil ? fmtJa(follow.validUntil) : '';
    const lines = [
        `${name}様`,
        '',
        'いつもMilkyway Japanをご利用いただき、誠にありがとうございます。',
        '先日お送りしたモンゴル旅行のお見積もりはご覧いただけましたでしょうか。',
        '',
        '▼ お見積もりはこちらからご確認いただけます',
        url,
        '',
        expired
            ? `お見積もりの有効期限（${until}）が過ぎておりますが、ご希望でしたら最新の内容で改めてご案内いたします。`
            : until ? `お見積もりの有効期限は${until}までとなっております。` : '',
        '日程や人数、内容の変更などがございましたら、このメールにご返信ください。',
        'ご不明な点も、どうぞお気軽にお問い合わせください。',
        '',
        'Milkyway Japan（モンゴリア銀河系）',
        'https://mongolryokou.com',
    ].filter((line, i, all) => !(line === '' && all[i - 1] === ''));
    return {
        subject: expired ? '【Milkyway Japan】お見積もりの再案内' : '【Milkyway Japan】お見積もりのご確認のお願い',
        body: lines.join('\n'),
    };
};

/* ── 중복 묶기 ───────────────────────────────────────── */

export const normEmail = (v: unknown) => {
    const s = String(v || '').trim().toLowerCase();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : '';
};
/** 숫자만 — 8자리 미만은 묶지 않음 (빈 값 · 잘못 적은 번호끼리 묶이지 않게). 국가번호 81 → 0 */
export const normPhone = (v: unknown) => {
    let d = String(v || '').replace(/\D/g, '');
    if (d.startsWith('81') && d.length >= 11) d = `0${d.slice(2)}`;
    return d.length >= 8 ? d : '';
};

export const DUPLICATE_WINDOW_DAYS = 14;

/**
 * 같은 메일 또는 같은 전화번호로 14일 안에 들어온 요청끼리 묶는다(이어지면 한 묶음).
 * 돌려주는 값: id → 묶음 번호(1부터, 묶음이 없으면 없음), 묶음 번호 → id 목록(오래된 순).
 */
export function groupDuplicates<T>(
    items: T[],
    get: (item: T) => { id: string; email?: unknown; phone?: unknown; createdAt?: string | null },
    windowDays = DUPLICATE_WINDOW_DAYS,
): { groupOf: Map<string, number>; groups: Map<number, string[]> } {
    const info = items.map(get).map((x) => ({ ...x, time: parseServerTime(x.createdAt)?.getTime() ?? 0 }));
    const parent = new Map<string, string>(info.map((x) => [x.id, x.id]));
    const find = (id: string): string => {
        let root = id;
        while (parent.get(root) !== root) root = parent.get(root)!;
        parent.set(id, root);
        return root;
    };
    const union = (a: string, b: string) => { const ra = find(a); const rb = find(b); if (ra !== rb) parent.set(rb, ra); };

    const buckets = new Map<string, typeof info>();
    for (const x of info) {
        for (const key of [normEmail(x.email) && `e:${normEmail(x.email)}`, normPhone(x.phone) && `p:${normPhone(x.phone)}`]) {
            if (!key) continue;
            if (!buckets.has(key)) buckets.set(key, []);
            buckets.get(key)!.push(x);
        }
    }
    const windowMs = windowDays * DAY;
    for (const list of buckets.values()) {
        list.sort((a, b) => a.time - b.time);
        for (let i = 1; i < list.length; i += 1) {
            if (list[i].time - list[i - 1].time <= windowMs) union(list[i - 1].id, list[i].id);
        }
    }

    const members = new Map<string, typeof info>();
    for (const x of info) {
        const root = find(x.id);
        if (!members.has(root)) members.set(root, []);
        members.get(root)!.push(x);
    }
    const groupOf = new Map<string, number>();
    const groups = new Map<number, string[]>();
    let n = 0;
    for (const list of members.values()) {
        if (list.length < 2) continue;
        n += 1;
        const ids = list.sort((a, b) => a.time - b.time).map((x) => x.id);
        groups.set(n, ids);
        for (const id of ids) groupOf.set(id, n);
    }
    return { groupOf, groups };
}
