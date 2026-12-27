import { periodDates } from '../../../constants/quoteOptions';
import type { InquiryRecord } from '../../../types/inquiry';
import {
    DOC_LABEL, INFO_REMIND_DAYS, CHECK_DAYS, URGENT_DAYS, addDays, dayKey, diffDays, docsKey, infoKey, infoSig, progressOf,
    type Progress, type ProgressInput,
} from '../progress/progressModel';
import { normEmail, normPhone, parseServerTime, quoteFollowUp, type QuoteLike } from '../quoteFollowUp';

/**
 * 대시보드 「오늘 할 일」 규칙 — 고객마다 한 줄, 급한 순서.
 *  ① fix     메일 발송 실패 · 출발 7일 안인데 남은 준비가 있는 예약
 *  ② waiting 고객이 답을 기다리는 일(문의 · 보내지 않은 견적 · 예약 요청 · 예약 서류 · 새로 낸 여행자 정보) — 오래 기다린 순
 *  ③ prep    출발 준비(60일 전부터 가이드 · 차량 · 기사 · 숙소, 30일 전부터 여행자 정보 · 편명 · 샌딩까지) — 출발이 가까운 순
 *  ④ follow  다시 연락할 일(보낸 견적 · 예약금 미입금 · 작성 전인 계약서) — 여행이 가까운 순
 * 예약 단계 규칙은 progress/progressModel.ts 하나.
 * 여행 날짜가 지난 견적은 넣지 않고 따로 모아 「종료」하게 한다.
 * 처리 표시(직접 연락함 등)는 functions/lib/adminTodo.ts.
 */
export type TodoGroup = 'fix' | 'waiting' | 'prep' | 'follow';
export type TodoMarkKind = 'contacted' | 'later' | 'done' | 'closed';
export interface TodoMark { kind: TodoMarkKind; sig: string; until?: string | null; text: string; at: string }
export type TodoMarks = Record<string, TodoMark>;
export type TodoMarkInput = Omit<TodoMark, 'at'>;

export interface TodoItem {
    /** 「q:<견적 ID>」 「i:<문의 ID>」 「r:<예약 ID>」 */
    key: string;
    sig: string;
    group: TodoGroup;
    num: string; unit?: string; numLabel: string;
    name: string; trip: string;
    action: string; reason: string; note?: string;
    button: string; href: string;
    urgent?: boolean;
    /** 이 줄을 처리하면 같이 처리되는 항목 (같은 고객 · 같은 여행) */
    also: { key: string; sig: string }[];
    /** 같은 고객의 다른 할 일 수 */
    extra: number;
}
export interface TourRow { id: string; dday: string; name: string; range: string; missing: string; href: string }
export interface OldQuote { key: string; sig: string; name: string; range: string; status: string }
export interface DoneRow { id: string; text: string; keys: string[]; at: number }

export interface TodoReservation {
    id: string; status?: string; createdAt?: string; customerName: string; email: string; phone: string;
    headcount: string; startDate: string; endDate: string; total: number; depositPaid: boolean;
    progress: ProgressInput;
}
export interface TodoInput {
    quotes: QuoteLike[]; reservations: TodoReservation[]; inquiries: InquiryRecord[];
    marks: TodoMarks; now: Date;
}
export interface TodoResult {
    items: TodoItem[]; tours: TourRow[]; overlap: string; old: OldQuote[]; done: DoneRow[]; next: string;
    month: { quotes: number; reservations: number; sales: number };
}

export const CONTACT_AGAIN_DAYS = 3;
/** 견적을 보내고 이만큼 지나면 다시 연락할 일로 올린다 */
const FOLLOW_AFTER_DAYS = 3;

const md = (day: string) => `${Number(day.slice(5, 7))}/${Number(day.slice(8, 10))}`;
const rangeOf = (start: string, end: string) => (!start ? '날짜 미정' : end && end !== start ? `${md(start)} – ${md(end)}` : md(start));
const str = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim());

/** 「大人 4名, 子供 1名」 · 「4명」 · 4 → 「5명」 */
export const headcountKo = (v: unknown): string => {
    const nums = str(v).match(/\d+/g);
    const n = (nums || []).reduce((sum, x) => sum + Number(x), 0);
    return n > 0 ? `${n}명` : '인원 미정';
};

/**
 * 견적의 여행 날짜 — 확정 날짜, 없으면 고객이 적은 희망 일정.
 * 확정 날짜는 지났는데 희망 일정은 앞으로면 희망 일정을 쓴다: 예전 편집기가 확정 날짜 칸에 저장한 날을 넣어 둔 견적이 있다.
 */
export const quoteTrip = (q: QuoteLike, today = dayKey(new Date())): { start: string; end: string } => {
    const fixed = periodDates(`${str(q.confirmedStartDate ?? q.confirmed_start_date)} ~ ${str(q.confirmedEndDate ?? q.confirmed_end_date)}`);
    const wish = periodDates(q.period);
    return !fixed.start || (fixed.start < today && wish.start >= today) ? wish : fixed;
};
const UNSENT = new Set(['new', 'pending', 'processing', '']);
const SENT = new Set(['answered', 'reservation_requested', 'converted', 'completed']);
/** 며칠 차이는 같은 여행으로 본다 (희망 일정과 확정 날짜) */
const near = (a: string, b: string) => a === b || (!!a && !!b && Math.abs(diffDays(a, b)) <= 3);
/** 여행이 이미 시작했거나 지난 견적 */
export const isPastQuote = (q: QuoteLike, today: string) => { const { start } = quoteTrip(q, today); return !!start && start < today; };

interface Draft extends Omit<TodoItem, 'also' | 'extra' | 'num' | 'numLabel'> {
    num?: string; numLabel?: string;
    email: string; phone: string; start: string; order: number;
    /** 보낸 시각(ms) — 같은 여행의 견적이 여럿이면 마지막에 보낸 것을 보여 준다 */
    sent?: number;
}

/** 같은 메일 또는 전화면 같은 고객 */
const customerIndex = (list: { email: string; phone: string }[]) => {
    const parent = list.map((_, i) => i);
    const find = (i: number): number => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
    const seen = new Map<string, number>();
    list.forEach((x, i) => {
        for (const k of [x.email && `e:${x.email}`, x.phone && `p:${x.phone}`]) {
            if (!k) continue;
            const j = seen.get(k);
            if (j === undefined) seen.set(k, i); else parent[find(i)] = find(j);
        }
    });
    return (i: number) => find(i);
};

const GROUP_RANK: Record<TodoGroup, number> = { fix: 0, waiting: 1, prep: 2, follow: 3 };

export const buildTodo = ({ quotes, reservations, inquiries, marks, now }: TodoInput): TodoResult => {
    const today = dayKey(now);
    const localDay = (v: unknown) => { const d = parseServerTime(str(v) || null); return d ? dayKey(d) : today; };
    const drafts: Draft[] = [];
    const old: OldQuote[] = [];
    const nextDays: string[] = [];

    /* ── 견적 ── */
    const qs = quotes.map((q) => ({
        q, id: str(q.id), status: str(q.status), trip: quoteTrip(q, today),
        email: normEmail(q.email), phone: normPhone(q.phone),
        created: parseServerTime(str(q.createdAt ?? q.created_at) || null)?.getTime() ?? 0,
        sent: parseServerTime(str((q.tracking as { sentAt?: string } | null)?.sentAt ?? q.updatedAt ?? q.updated_at) || null)?.getTime() ?? 0,
    }));
    const people = customerIndex([...qs, ...reservations.map((r) => ({ email: normEmail(r.email), phone: normPhone(r.phone) }))]);
    const activeRes = reservations.map((r, i) => ({ r, who: people(qs.length + i) })).filter(({ r }) => !['cancelled', 'canceled', 'refunded'].includes(r.status || ''));

    qs.forEach((x, i) => {
        const { q, status, trip } = x;
        if (['converted', 'completed', 'cancelled', 'canceled'].includes(status)) return;
        const key = `q:${x.id}`;
        const requested = status === 'reservation_requested';
        const closed = marks[key]?.kind === 'closed' && !requested;
        const name = str(q.name) || '이름 없음';
        if (trip.start && trip.start < today) {
            if (marks[key]?.kind !== 'closed') old.push({ key, sig: status, name, range: `${trip.start.slice(0, 4)}. ${rangeOf(trip.start, trip.end)}`, status: requested ? '예약 요청' : status === 'answered' ? '발송됨' : status === 'processing' ? '작성중' : '신규' });
            return;
        }
        if (closed) return;
        const who = people(i);
        // 같은 여행이 이미 예약이 됐으면 견적 쪽 할 일은 없다
        if (!requested && activeRes.some(({ r, who: w }) => w === who && !!r.startDate && near(r.startDate, trip.start))) return;

        const follow = quoteFollowUp(q, now);
        const base = {
            key, name, email: x.email, phone: x.phone, start: trip.start, href: `/admin/quotes?open=${encodeURIComponent(x.id)}`,
            trip: `${headcountKo(q.headcount)} · ${rangeOf(trip.start, trip.end)}`,
        };
        const waited = Math.max(0, diffDays(localDay(q.createdAt ?? q.created_at), today));
        const note = str(q.additionalRequest ?? q.additional_request);

        if (follow.sendFailed) {
            const failedAt = str((q.tracking as { sendFailedAt?: string }).sendFailedAt);
            const ago = Math.max(0, diffDays(localDay(failedAt), today));
            drafts.push({
                ...base, sig: `fail:${failedAt}`, group: 'fix', urgent: true, order: 1000 - ago,
                num: ago === 0 ? '오늘' : ago === 1 ? '어제' : `${ago}`, unit: ago > 1 ? '일 전' : undefined, numLabel: '발송 실패',
                action: '견적 다시 보내기', reason: '메일이 고객에게 나가지 않았어요', button: '견적 열기',
            });
            return;
        }
        if (requested) {
            const since = Math.max(0, diffDays(localDay(q.updatedAt ?? q.updated_at), today));
            drafts.push({ ...base, sig: 'request', group: 'waiting', order: -since, ...waitNum(since), numLabel: '요청 후', action: '예약 요청 확인하기', reason: '견적을 보고 예약을 요청했어요', button: '견적 열기' });
            return;
        }
        if (UNSENT.has(status)) {
            // 같은 고객에게 같은 여행의 견적을 그 뒤에 보냈으면 중복 요청 — 할 일이 아니다
            const answered = qs.some((o, j) => j !== i && people(j) === who && SENT.has(o.status) && o.sent > x.created && (!trip.start || near(o.trip.start, trip.start)));
            if (answered) return;
            drafts.push({
                ...base, sig: 'write', group: 'waiting', order: -waited, ...waitNum(waited), numLabel: '요청 후', action: '견적 보내기', note,
                reason: status === 'processing' ? '작성하던 견적이 있어요' : '아직 쓰지 않았어요', button: status === 'processing' ? '이어 쓰기' : '견적 쓰기',
            });
            return;
        }
        if (status !== 'answered') return;
        const sentDay = x.sent ? dayKey(new Date(x.sent)) : today;
        const sentAgo = Math.max(0, diffDays(sentDay, today));
        const left = follow.daysLeft;
        if (sentAgo < FOLLOW_AFTER_DAYS && !(left !== null && left <= 2)) { nextDays.push(addDays(sentDay, FOLLOW_AFTER_DAYS)); return; }
        const expired = left !== null && left < 0;
        const seen = follow.viewed ? `견적을 ${follow.viewCount}번 열어 봤어요` : follow.tracked ? `보낸 지 ${sentAgo}일, 아직 안 열었어요` : `보낸 지 ${sentAgo}일, 열람 기록은 없어요`;
        const limit = left === null || expired ? '' : left === 0 ? ', 기한은 오늘까지' : `, 기한은 ${left}일 남음`;
        drafts.push({
            ...base, sent: x.sent, sig: 'answered', group: 'follow', order: trip.start ? diffDays(today, trip.start) : 1e6,
            action: expired ? '기한을 늘려 다시 안내' : follow.viewed ? '결정했는지 물어보기' : '받았는지 확인하기', reason: seen + limit, button: '견적 열기',
        });
    });

    /* ── 문의 ── */
    for (const x of inquiries) {
        if (x.status !== 'new') continue;
        const waited = Math.max(0, diffDays(localDay(x.created_at), today));
        drafts.push({
            key: `i:${x.id}`, sig: 'new', group: 'waiting', order: -waited - 0.5, ...waitNum(waited), numLabel: '문의 후',
            name: str(x.name) || '이름 없음', trip: `${KIND_KO[x.kind] || '문의'}${x.reservation_number ? ` · ${x.reservation_number}` : ''}`, email: normEmail(x.email), phone: '', start: '',
            action: '문의에 답장하기', reason: '아직 답장을 보내지 않았어요', note: str(x.message), button: '문의 열기', href: `/admin/inquiries?open=${encodeURIComponent(x.id)}`,
        });
    }

    /* ── 예약 ── */
    const booked: { r: TodoReservation; missing: string[] }[] = [];
    for (const r of reservations) {
        const past = !!r.startDate && r.startDate < today;
        if (past) continue;
        const base = {
            key: `r:${r.id}`, name: r.customerName, phone: normPhone(r.phone), start: r.startDate,
            // 메일 · 전화가 없는 예약도 할 일이 여럿이면 한 줄로 모이게
            email: normEmail(r.email) || (normPhone(r.phone) ? '' : `r:${r.id}`),
            trip: `${headcountKo(r.headcount)} · ${rangeOf(r.startDate, r.endDate)}`, href: openHref(r.id),
        };
        const since = Math.max(0, diffDays(localDay(r.createdAt), today));
        if (r.status === 'reservation_requested') {
            drafts.push({ ...base, sig: 'request', group: 'waiting', order: -since, ...waitNum(since), numLabel: '요청 후', action: '예약 요청 확인하기', reason: '예약 요청이 들어왔어요', button: '예약 열기' });
        } else if (r.status === 'pending_payment') {
            const text = since === 0 ? '오늘 예약했어요' : `예약한 지 ${since}일`;
            drafts.push({
                ...base, sig: 'deposit', group: 'follow', order: r.startDate ? diffDays(today, r.startDate) : 1e6, button: '예약 열기',
                action: r.depositPaid ? '예약 확정하기' : '예약금 입금 확인', reason: r.depositPaid ? `${text}, 예약금은 받았어요` : `${text}, 입금 기록이 없어요`,
            });
        } else if ((r.status === 'confirmed' || r.status === 'paid') && r.startDate) {
            const p = progressOf(r.progress, today, marks[infoKey(r.id)]?.kind === 'done' && marks[infoKey(r.id)]?.sig === infoSig(r.progress));
            const sides = r.progress.prep.filter((x) => !x.value && x.key !== 'flightNo' && x.key !== 'dropoff');
            booked.push({ r, missing: sides.map((x) => (x.key === 'lodging' ? '숙소' : x.label)) });
            drafts.push(...bookingTodos(p, r, base, today));
            if (p.nextAlert) nextDays.push(p.nextAlert);
        }
    }

    /* ── 처리 표시 반영 ── */
    const open = drafts.filter((d) => {
        const m = marks[d.key];
        if (!m || m.kind === 'closed' || m.sig !== d.sig) return true;
        if (m.kind === 'done') return false;
        if (m.until && m.until > today) { nextDays.push(m.until); return false; }
        return true;
    });

    /* ── 고객마다 한 줄 ── */
    open.sort((a, b) => GROUP_RANK[a.group] - GROUP_RANK[b.group] || a.order - b.order);
    const who = customerIndex(open);
    const rows = new Map<number, { first: Draft; rest: Draft[] }>();
    open.forEach((d, i) => { const w = who(i); const row = rows.get(w); if (row) row.rest.push(d); else rows.set(w, { first: d, rest: [] }); });
    const items: TodoItem[] = [...rows.values()].map(({ first: top, rest: others }) => {
        const alike = (o: Draft) => o.key[0] === top.key[0] && o.sig === top.sig && near(o.start, top.start);
        const best = [top, ...others.filter(alike)].reduce((a, b) => ((b.sent ?? 0) > (a.sent ?? 0) ? b : a));
        const rest = [top, ...others].filter((o) => o !== best);
        const same = rest.filter(alike);
        const { key, sig, group, name, trip, action, reason, note, button, href, urgent, unit, start } = best;
        const d = { key, sig, group, name, trip, action, reason, note, button, href, urgent, unit, num: best.num, numLabel: best.numLabel };
        const left = start ? diffDays(today, start) : null;
        return { order: best.order, item: {
            ...d,
            num: d.num ?? (left === null ? '미정' : left === 0 ? '오늘' : `D-${left}`),
            numLabel: d.numLabel ?? (left === null ? '여행 날짜' : '여행까지'),
            also: same.map((o) => ({ key: o.key, sig: o.sig })), extra: rest.length,
        } };
    }).sort((a, b) => GROUP_RANK[a.item.group] - GROUP_RANK[b.item.group] || a.order - b.order).map((x) => x.item);

    /* ── 다가오는 투어 ── */
    booked.sort((a, b) => a.r.startDate.localeCompare(b.r.startDate));
    const tours = booked.slice(0, 4).map(({ r, missing }) => {
        const left = diffDays(today, r.startDate);
        return {
            id: r.id, dday: left === 0 ? '오늘' : `D-${left}`, name: r.customerName, range: `${rangeOf(r.startDate, r.endDate)} · ${headcountKo(r.headcount)}`,
            missing: missing.length ? `${missing.join(', ')} 미정` : '준비 완료', href: `/admin/reservations?open=${encodeURIComponent(r.id)}`,
        };
    });
    let overlap = '';
    for (let i = 1; i < booked.length && !overlap; i += 1) {
        const start = booked[i].r.startDate;
        const before = booked.slice(0, i).filter(({ r }) => (r.endDate || r.startDate) >= start);
        if (before.length === 0) continue;
        const end = [booked[i].r.endDate || start, ...before.map(({ r }) => r.endDate || r.startDate)].sort()[0];
        overlap = `${rangeOf(start, end)} ${before.length === 1 ? '두 팀이' : `${before.length + 1}팀이`} 겹쳐요`;
    }

    /* ── 오늘 처리한 일 ── */
    const done = new Map<string, DoneRow>();
    for (const [key, m] of Object.entries(marks)) {
        const at = parseServerTime(m?.at);
        if (!at || dayKey(at) !== today) continue;
        const id = `${m.at}|${m.kind}`; // 한 번에 누른 것은 한 줄
        const row = done.get(id);
        if (row) row.keys.push(key); else done.set(id, { id, text: m.text, keys: [key], at: at.getTime() });
    }
    for (const row of done.values()) if (row.id.endsWith('|closed') && row.keys.length > 1) row.text = `견적 ${row.keys.length}건 종료함`;
    for (const x of qs) {
        const sentAt = parseServerTime((x.q.tracking as { sentAt?: string } | null)?.sentAt);
        if (x.status === 'answered' && sentAt && dayKey(sentAt) === today) done.set(`sent:${x.id}`, { id: `sent:${x.id}`, text: `${str(x.q.name)} 님 견적 보냄`, keys: [], at: sentAt.getTime() });
    }

    const month = today.slice(0, 7);
    const newRes = activeRes.filter(({ r }) => localDay(r.createdAt).slice(0, 7) === month);
    const next = nextDays.filter((d) => d > today).sort()[0];
    return {
        items, tours, overlap, old,
        done: [...done.values()].sort((a, b) => b.at - a.at),
        next: next ? `다음 할 일은 ${Number(next.slice(5, 7))}월 ${Number(next.slice(8, 10))}일에 나와요` : '새 일이 생기면 여기에 나와요',
        month: {
            quotes: quotes.filter((q) => localDay(q.createdAt ?? q.created_at).slice(0, 7) === month).length,
            reservations: newRes.length,
            sales: newRes.filter(({ r }) => ['confirmed', 'paid', 'completed'].includes(r.status || '')).reduce((sum, { r }) => sum + r.total, 0),
        },
    };
};

/** 확정된 예약 하나의 할 일 — 출발 준비는 빠진 것이 여럿이어도 한 줄로 모은다 */
const bookingTodos = (p: Progress, r: TodoReservation, base: Omit<Draft, 'sig' | 'group' | 'order' | 'action' | 'reason' | 'button'>, today: string): Draft[] => {
    const out: Draft[] = [];
    const left = p.left ?? 1e6;
    const infoLate = !r.progress.infoDone;
    const docsOpen = r.progress.depositPaid && p.docsLeft.length > 0;
    const assignHref = `${openHref(r.id)}&tab=assign`;
    const prepAct = (list: Progress['missing']) => ({ action: `${list.map((x) => x.short).join(' · ')} 정하기`, button: `${list[0].short} 정하기`, href: assignHref });

    if (left <= URGENT_DAYS) {
        const rest = [docsOpen && '서류', infoLate && '여행자 정보'].filter(Boolean) as string[];
        if (p.missing.length || rest.length) {
            const act = p.missing.length ? prepAct(p.missing) : docsOpen ? { action: '서류 보내기', button: '서류 보내기' } : { action: '여행자 정보 부탁하기', button: '작성 부탁' };
            const also = p.missing.length ? rest : rest.slice(1);
            out.push({
                ...base, ...act, sig: `assign:7:${[...p.missing.map((x) => x.key), ...rest].join(',')}`, group: 'fix', urgent: true, order: left, numLabel: '출발까지',
                reason: `출발이 7일 안인데 아직 정해지지 않았어요${also.length ? `. ${also.join(', ')}도 남았어요` : ''}`,
            });
        }
    } else {
        if (docsOpen) {
            const since = r.progress.depositDay ? Math.max(0, diffDays(r.progress.depositDay, today)) : null;
            out.push({
                ...base, key: docsKey(r.id), sig: 'papers', group: 'waiting', order: -(since ?? 0), ...(since === null ? { num: '예약' } : waitNum(since)), numLabel: since === null ? '확정' : '입금 후',
                action: p.docsLeft.length === 2 ? '서류 보내기' : `${DOC_LABEL[p.docsLeft[0]]} 보내기`, reason: `${p.docsLeft.map((d) => DOC_LABEL[d]).join('와 ')}를 보낸 기록이 없어요`, button: '서류 보내기',
            });
        }
        const askInfo = left <= CHECK_DAYS && infoLate && !docsOpen;
        if (p.prepAlert.length || askInfo) {
            const act = p.prepAlert.length ? prepAct(p.prepAlert) : { action: '여행자 정보 부탁하기', button: '작성 부탁' };
            out.push({
                ...base, ...act, sig: `assign:${left <= CHECK_DAYS ? 30 : 60}:${p.prepAlert.map((x) => x.key).join(',')}${askInfo ? ',info' : ''}`, group: 'prep', order: left, numLabel: '출발까지',
                reason: left <= CHECK_DAYS ? `30일 안에 출발해요${p.prepAlert.length && askInfo ? '. 여행자 정보도 아직이에요' : ''}` : '60일 안에 출발해서 미리 알려 드려요',
            });
        }
        if (infoLate && !askInfo && !docsOpen && p.infoDays !== null && p.infoDays >= INFO_REMIND_DAYS) {
            out.push({ ...base, key: infoKey(r.id), sig: 'info', group: 'follow', order: left, action: '여행자 정보 부탁하기', reason: `계약서를 보낸 지 ${p.infoDays}일, 아직 작성 전이에요`, button: '작성 부탁' });
        }
    }
    if (p.infoToCheck) {
        const at = parseServerTime(r.progress.submittedAt);
        const since = at ? Math.max(0, diffDays(dayKey(at), today)) : 0;
        out.push({ ...base, key: infoKey(r.id), sig: infoSig(r.progress), group: 'waiting', order: -since, ...waitNum(since), numLabel: '작성 후', action: '여행자 정보 확인하기', reason: '고객이 계약서를 작성했어요', button: '내용 확인' });
    }
    return out;
};
const openHref = (id: string) => `/admin/reservations?open=${encodeURIComponent(id)}`;

const waitNum = (days: number): { num: string; unit?: string } => (days === 0 ? { num: '오늘' } : { num: String(days), unit: '일째' });
const KIND_KO: Record<string, string> = { 'ご予約': '예약 문의', 'お支払い': '결제 문의', 'ツアー内容': '투어 문의', 'その他': '기타 문의' };

/* ── 누른 뒤 저장할 표시 ── */

/** 문의는 연락하면 끝난 일(답변 완료), 출발 준비 · 여행자 정보 확인도 누르면 끝, 나머지는 3일 뒤 다시. 서류는 예약 상세에서 「직접 보냈어요」로 남기므로 단추가 없다('') */
export const doneLabel = (t: TodoItem) => (t.sig.startsWith('assign') ? '처리했어요' : t.sig.startsWith('submitted') ? '확인했어요' : t.sig === 'papers' ? '' : '직접 연락했어요');
export const markFor = (t: TodoItem, kind: 'contacted' | 'later' | 'closed', now = new Date()): Record<string, TodoMarkInput> => {
    const today = dayKey(now);
    const finished = kind === 'contacted' && (t.key.startsWith('i:') || t.sig.startsWith('assign') || t.sig.startsWith('submitted'));
    const until = kind === 'later' ? addDays(today, 1) : kind === 'contacted' && !finished ? addDays(today, CONTACT_AGAIN_DAYS) : undefined;
    const text = kind === 'closed' ? `${t.name} 님 견적 종료함`
        : kind === 'later' ? `${t.name} 님 내일 다시 보기`
            : finished ? `${t.name} 님 ${t.key.startsWith('i:') ? '문의 답장함' : t.sig.startsWith('submitted') ? '여행자 정보 확인함' : '출발 준비 처리함'}`
                : `${t.name} 님 직접 연락함, ${Number(until!.slice(5, 7))}월 ${Number(until!.slice(8, 10))}일에 다시 확인`;
    const mark = { kind: finished ? 'done' as const : kind, until, text };
    return Object.fromEntries([{ key: t.key, sig: t.sig }, ...t.also].map((x) => [x.key, { ...mark, sig: x.sig }]));
};
