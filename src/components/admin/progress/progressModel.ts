import { toTourDateKey } from '../../../utils/formatDate';
import { guideProfileOf } from '../../../lib/guideProfile';
import { parseServerTime } from '../quoteFollowUp';

/**
 * 예약 진행 단계 규칙 (관리자 개선 3단계, 2026-12-27) — 「예약 진행」 목록 · 예약 상세 「진행」 탭 · 대시보드 「오늘 할 일」이 같이 쓴다.
 *  예약금 → 서류(확정 일정표 · 계약서) → 여행자 정보 → 현장 준비 → 잔금
 * 배정 알림: 출발 60일 전부터 가이드 · 차량 · 기사 · 숙소, 30일 전부터 여행자 정보 · 편명 · 샌딩까지, 7일 안은 빨강.
 */
/** done 끝남 · now 지금 챙길 일 · late 출발 7일 안인데 남은 일 · later 아직 때가 아님 */
export type StepState = 'done' | 'now' | 'late' | 'later';
export type StepKey = 'deposit' | 'papers' | 'info' | 'prep' | 'rest';
export type DocKind = 'itinerary' | 'contract';
export type DocVia = 'line' | 'gmail' | 'other';
export type PrepKey = 'guide' | 'vehicle' | 'driver' | 'lodging' | 'flightNo' | 'dropoff';

export const PREP_DAYS = 60;
export const CHECK_DAYS = 30;
export const URGENT_DAYS = 7;
/** 계약서를 보내고 이만큼 지나도 작성 전이면 다시 부탁한다 */
export const INFO_REMIND_DAYS = 14;

export const STEP_LABEL: Record<StepKey, string> = { deposit: '예약금', papers: '서류', info: '여행자 정보', prep: '현장 준비', rest: '잔금' };
export const DOC_LABEL: Record<DocKind, string> = { itinerary: '확정 일정표', contract: '여행 계약서' };
export const VIA_LABEL: Record<DocVia, string> = { line: 'LINE', gmail: 'Gmail', other: '기타' };
const PREP_LABEL: Record<PrepKey, string> = { guide: '가이드', vehicle: '차량', driver: '기사', lodging: '숙소', flightNo: '편명', dropoff: '샌딩' };

/* ── 직접 보낸 서류 표시 ──
   예약 history 에 관리자 전용 항목(type doc_sent)으로 남긴다 — 마이그레이션 없음.
   고객 API 가 이 type 을 걸러 내고(utils/reservationHistory.ts), 고객 마이페이지의 문서 칸도 바꾸지 않는다. */
export const DOC_SENT_TYPE = 'doc_sent';
export interface DocSentEntry { timestamp: string; type: string; description: string; doc: DocKind; via: DocVia; sentOn: string }
export const docSentEntries = (docs: DocKind[], via: DocVia, sentOn: string, now = new Date()): DocSentEntry[] => docs.map((doc) => ({
    timestamp: now.toISOString(), type: DOC_SENT_TYPE, description: `${DOC_LABEL[doc]}를 ${via === 'other' ? '직접' : `${VIA_LABEL[via]}로`} 보냄 (직접 표시)`, doc, via, sentOn,
}));

export interface DocState { sent: boolean; day: string; /** 직접 표시면 어디로 보냈는지 */ manual?: DocVia; manualAt?: string }
export interface OpsLike { vehicleId?: string; driverId?: string; flightNo?: string; dropoff?: string; balanceAt?: string }
export interface OpsState { ready: boolean; /** tour_ops.dropoff 칸이 있는지 — 없으면(마이그레이션 전) 샌딩은 세지 않는다 */ dropoffReady?: boolean; byId: Map<string, OpsLike> }

export interface ProgressInput {
    id: string; status: string; start: string; end: string;
    depositPaid: boolean; depositDay: string; balancePaid: boolean; balanceDay: string;
    docs: Record<DocKind, DocState>;
    infoDone: boolean; submittedAt: string;
    prep: { key: PrepKey; label: string; value: string }[];
}

const str = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim());
const json = (raw: unknown): any => { if (typeof raw !== 'string') return raw; try { return JSON.parse(raw); } catch { return null; } };
const DAY = 86400000;
const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const ms = (day: string) => { const [y, m, d] = day.split('-').map(Number); return Date.UTC(y, m - 1, d); };
export const diffDays = (from: string, to: string) => Math.round((ms(to) - ms(from)) / DAY);
export const addDays = (day: string, n: number) => new Date(ms(day) + n * DAY).toISOString().slice(0, 10);
export const md = (day: string) => (day ? `${Number(day.slice(5, 7))}/${Number(day.slice(8, 10))}` : '');
const localDay = (v: unknown) => { const d = parseServerTime(str(v) || null); return d ? dayKey(d) : ''; };

/** 박수만큼 숙소 이름이 정해졌는지 — 숙소배정 화면과 같은 기준 */
const lodgingOf = (raw: unknown, start: string, end: string) => {
    const days = json(raw);
    const named = (Array.isArray(days) ? days : []).filter((d: any) => str(d?.accommodation?.name)).length;
    const nights = Math.max(start && end ? diffDays(start, end) : 0, 1);
    return { nights, named, value: named >= nights ? `${nights}박 모두 정함` : '' };
};

/** 예약 API 한 줄 + 현장 배정 → 단계 계산에 쓰는 값. guides 는 「가이드 겸 기사」를 알아보는 데 쓴다. */
export const toProgressInput = (r: any, ops: OpsState, guides: any[] = []): ProgressInput => {
    const id = str(r.id);
    const start = toTourDateKey(r.startDate || r.start_date);
    const end = toTourDateKey(r.endDate || r.end_date) || start;
    const list = json(r.history);
    const history: any[] = Array.isArray(list) ? list.filter(Boolean) : [];
    const contract = json(r.contractData ?? r.contract_data) || {};
    const guide = json(r.assignedGuide ?? r.assigned_guide);
    const o = ops.byId.get(id);
    const infoDone = !!str(contract.customerSubmittedAt) || !!str(contract.travelers?.[0]?.name);

    const docOf = (doc: DocKind, word: string): DocState => {
        const last = [...history].reverse();
        const hand = last.find((h) => h.type === DOC_SENT_TYPE && h.doc === doc);
        const mail = last.find((h) => h.type === 'email' && (str(h.detail).endsWith(`/documents/${doc}/${id}`) || str(h.description).includes(word)));
        if (hand && (!mail || str(hand.timestamp) > str(mail.timestamp))) return { sent: true, day: str(hand.sentOn) || localDay(hand.timestamp), manual: hand.via in VIA_LABEL ? hand.via : 'other', manualAt: str(hand.timestamp) };
        return mail ? { sent: true, day: localDay(mail.timestamp) } : { sent: false, day: '' };
    };
    const docs = { itinerary: docOf('itinerary', '日程'), contract: docOf('contract', '契約') };
    // 고객이 계약서를 이미 작성했으면 계약서는 받은 것이다
    if (!docs.contract.sent && str(contract.customerSubmittedAt)) docs.contract = { sent: true, day: '' };

    const role = guide?.id ? guideProfileOf(guides.find((g) => g?.id === guide.id)) : null;
    const guideDrives = role?.guideRole === 'guide_driver';
    const car = contract.vehicle || {};
    const lodging = lodgingOf(r.dailyAccommodations ?? r.daily_accommodations, start, end);
    const prep: ProgressInput['prep'] = [{ key: 'guide', label: '가이드', value: str(guide?.name) }];
    // 배정 표를 못 읽으면 차량 · 기사는 빠졌다고 말하지 않는다
    if (ops.ready) prep.push(
        { key: 'vehicle', label: '차량', value: o?.vehicleId ? str(car.type) || '정함' : str(car.type) || (guideDrives ? '가이드 차량' : '') },
        { key: 'driver', label: '기사', value: o?.driverId ? str(car.driver) || '정함' : str(car.driver) || str(car.phone) || (guideDrives ? '가이드가 운전' : '') },
    );
    prep.push({ key: 'lodging', label: `숙소 ${lodging.nights}박`, value: lodging.value });
    prep.push({ key: 'flightNo', label: '도착 편명', value: str(o?.flightNo) || str(contract.arrival?.flight) });
    if (ops.ready && ops.dropoffReady) prep.push({ key: 'dropoff', label: '샌딩 장소', value: str(o?.dropoff) });

    const paid = history.find((h) => h.type === 'payment_confirmed') || history.find((h) => h.type === 'status_change' && /->\s*(confirmed|paid)$/.test(str(h.detail)));
    return {
        id, status: str(r.status), start, end,
        depositPaid: (r.depositStatus || r.deposit_status) === 'paid', depositDay: localDay(paid?.timestamp),
        balancePaid: (r.balanceStatus || r.balance_status) === 'paid', balanceDay: str(o?.balanceAt).slice(0, 10),
        docs, infoDone, submittedAt: str(contract.customerSubmittedAt), prep,
    };
};

export interface StepView { key: StepKey; state: StepState; text: string; sub?: string }
export type NextKind = 'deposit' | 'papers' | 'info-check' | 'info' | 'prep' | 'rest' | 'complete';
export interface Progress {
    /** 출발까지 남은 날. 날짜가 없으면 null, 여행 중 · 다녀온 뒤는 음수 */
    left: number | null;
    dday: string; urgent: boolean;
    ended: boolean; finished: boolean;
    steps: StepView[];
    missing: { key: PrepKey; short: string }[];
    /** 지금 알릴 현장 준비 (60일 · 30일 · 7일 규칙을 거친 것) */
    prepAlert: { key: PrepKey; short: string }[];
    /** 새로 들어온 여행자 정보를 아직 확인하지 않음 */
    infoToCheck: boolean;
    docsLeft: DocKind[];
    /** 계약서를 보내고 지난 날 */
    infoDays: number | null;
    next: { kind: NextKind; label: string; button: string } | null;
    /** 다음에 알림이 바뀌는 날 */
    nextAlert: string;
}

/** 「확인했어요」 표시(admin-todo)의 키와 값 — 고객이 다시 제출하면 다시 확인할 일이 된다 */
export const infoKey = (id: string) => `r:${id}__info`;
export const docsKey = (id: string) => `r:${id}__docs`;
export const infoSig = (p: Pick<ProgressInput, 'submittedAt'>) => `submitted:${p.submittedAt}`;

const names = (list: { short: string }[], sep = ', ') => (list.length <= 3 ? list.map((x) => x.short).join(sep) : `${list[0].short} 등 ${list.length}개`);

export const progressOf = (p: ProgressInput, today: string, infoChecked: boolean): Progress => {
    const left = p.start ? diffDays(today, p.start) : null;
    const started = left !== null && left < 0;
    const ended = !!p.end && p.end < today;
    const late = left !== null && left >= 0 && left <= URGENT_DAYS;
    const within = (n: number) => left !== null && left >= 0 && left <= n;
    const open = (now: boolean): StepState => (started ? 'later' : late ? 'late' : now ? 'now' : 'later');

    const finished = p.status === 'completed' || (ended && p.balancePaid && ['confirmed', 'paid'].includes(p.status));
    const docsLeft = (['itinerary', 'contract'] as DocKind[]).filter((d) => !p.docs[d].sent);
    const missing = p.prep.filter((x) => !x.value).map((x) => ({ key: x.key, short: PREP_LABEL[x.key] }));
    const early = missing.filter((x) => x.key !== 'flightNo' && x.key !== 'dropoff');
    const prepAlert = within(CHECK_DAYS) ? missing : within(PREP_DAYS) ? early : [];
    const contractDay = p.docs.contract.day;
    const infoDays = p.docs.contract.sent && contractDay ? Math.max(0, diffDays(contractDay, today)) : null;
    const infoToCheck = !!p.submittedAt && !infoChecked && !started;

    const deposit: StepView = p.depositPaid
        ? { key: 'deposit', state: 'done', text: md(p.depositDay) || '받음' }
        : { key: 'deposit', state: open(true), text: '입금 전' };

    const sentDay = [p.docs.itinerary.day, p.docs.contract.day].filter(Boolean).sort().pop() || '';
    const via = p.docs.itinerary.manual || p.docs.contract.manual;
    const afterDeposit = p.depositDay ? diffDays(p.depositDay, today) : null;
    const docs: StepView = docsLeft.length === 0
        ? { key: 'papers', state: 'done', text: md(sentDay) || '보냄', sub: via ? `${VIA_LABEL[via]}, 직접 표시` : '메일' }
        : !p.depositPaid ? { key: 'papers', state: started ? 'later' : late ? 'late' : 'later', text: '입금 다음' }
            : { key: 'papers', state: open(true), text: docsLeft.length === 2 ? '기록 없음' : `${docsLeft[0] === 'contract' ? '계약서' : '일정표'} 남음`, sub: started || afterDeposit === null ? undefined : afterDeposit === 0 ? '오늘 입금' : `입금 후 ${afterDeposit}일` };

    const info: StepView = p.infoDone
        ? infoToCheck
            ? { key: 'info', state: open(true), text: '새로 작성', sub: '확인해 주세요' }
            : { key: 'info', state: 'done', text: md(localDay(p.submittedAt)) || '작성함' }
        : !p.docs.contract.sent
            ? { key: 'info', state: open(false), text: '서류 다음' }
            : { key: 'info', state: open(within(CHECK_DAYS) || (infoDays !== null && infoDays >= INFO_REMIND_DAYS)), text: '작성 전', sub: infoDays === null || started ? undefined : infoDays === 0 ? '오늘 보냄' : `${infoDays}일째` };

    const all = p.prep.length;
    const alertFrom = left === null || started ? '' : early.length > 0 ? addDays(p.start, -PREP_DAYS) : addDays(p.start, -CHECK_DAYS);
    const prep: StepView = missing.length === 0
        ? { key: 'prep', state: 'done', text: `${all}/${all}` }
        : { key: 'prep', state: open(prepAlert.length > 0), text: `${all - missing.length}/${all}`, sub: prepAlert.length > 0 ? `${names(prepAlert)} 미정` : alertFrom > today ? `${md(alertFrom)}부터 알림` : undefined };

    const balance: StepView = p.balancePaid
        ? { key: 'rest', state: 'done', text: md(p.balanceDay) || '받음' }
        : ended ? { key: 'rest', state: 'now', text: '받기 전' } : { key: 'rest', state: 'later', text: '현지에서' };

    const isOpen = (s: StepView) => s.state === 'now' || s.state === 'late';
    let next: Progress['next'] = null;
    if (finished) next = null;
    else if (isOpen(deposit)) next = p.status === 'reservation_requested' ? { kind: 'deposit', label: '예약 요청 확인하기', button: '예약 확인' } : { kind: 'deposit', label: '예약금 입금 확인하기', button: '입금 확인' };
    else if (isOpen(docs)) next = { kind: 'papers', label: docsLeft.length === 2 ? '서류 보내기' : `${DOC_LABEL[docsLeft[0]]} 보내기`, button: '서류 보내기' };
    else if (infoToCheck) next = { kind: 'info-check', label: '새로 작성한 여행자 정보 확인하기', button: '내용 확인' };
    else if (isOpen(info) && !late) next = { kind: 'info', label: prepAlert.length ? `여행자 정보 부탁하고 ${names(prepAlert)} 정하기` : '여행자 정보 작성 부탁하기', button: '작성 부탁' };
    else if (isOpen(prep)) next = { kind: 'prep', label: `${names(prepAlert.length ? prepAlert : missing)} 정하기`, button: `${missing[0].short} 정하기` };
    else if (isOpen(info)) next = { kind: 'info', label: '여행자 정보 작성 부탁하기', button: '작성 부탁' };
    else if (isOpen(balance)) next = { kind: 'rest', label: '잔금 받았는지 확인하기', button: '잔금 확인' };

    const nextAlert = left === null || started || missing.length === 0 && p.infoDone ? '' : [PREP_DAYS, CHECK_DAYS, URGENT_DAYS].map((n) => addDays(p.start, -n)).find((d) => d > today) || '';
    return {
        left, dday: left === null ? '미정' : ended ? '다녀옴' : started ? '여행 중' : left === 0 ? '오늘' : `D-${left}`, urgent: late && [deposit, docs, info, prep].some(isOpen),
        ended, finished, steps: [deposit, docs, info, prep, balance], missing, prepAlert, infoToCheck, docsLeft, infoDays, next, nextAlert,
    };
};

/* ── 목록 ── */
export interface BoardRow { id: string; name: string; people: number; p: ProgressInput; v: Progress }
/** 아직 끝나지 않은 예약 — 출발이 가까운 순, 날짜 없는 예약은 맨 뒤 */
export const activeRows = (rows: BoardRow[]) => rows.filter((r) => !r.v.finished).sort((a, b) => (a.p.start || '9999').localeCompare(b.p.start || '9999'));

/** 앞서 출발하는 확정 팀과 날짜가 겹치면 그 이름 */
export const overlapOf = (list: BoardRow[], i: number): string => {
    const me = list[i].p;
    const booked = (r: BoardRow) => ['confirmed', 'paid'].includes(r.p.status) && !!r.p.start;
    if (!booked(list[i]) || list[i].v.ended) return '';
    const other = list.slice(0, i).filter((r) => booked(r) && !r.v.ended && r.p.start <= me.end && r.p.end >= me.start);
    if (other.length === 0) return '';
    return other.length === 1 ? `${other[0].name} 님 팀과 겹쳐요` : `${other[0].name} 님 등 ${other.length}팀과 겹쳐요`;
};
