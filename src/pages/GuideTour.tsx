import React, { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { BottomSheet, BoxButton, BoxButtonLink, Callout, Spinner, TextField, SEED } from '../design-system';
import { LINE_URL, PHONE_HQ, SI } from '../components/common-shell/seed';
import { SIcon } from '../components/common-shell/ShellIcons';
import { SettlementView, type GuideSettlement } from '../components/guide-tour/SettlementView';
import { guideSample, GUIDE_SAMPLE_TOKEN } from './guideSample';
import { ReceiptScreen } from '../components/guide-tour/ReceiptScreen';

/**
 * 가이드 전용 모바일 화면 /guide/:token (2026-12-12 처음, 같은 날 오너 요청으로 다시 디자인).
 * 로그인 없이 링크만으로 열림 — 토큰 · 만료 규칙은 functions/lib/guideLinks.ts, 데이터는 /api/guide-view/:token.
 * 아래 탭 다섯: 今日(오늘 일차 · 픽업 · 오늘 밤 숙소 · 고객 요청) · 日程 · 宿泊 · 残金(잔금 · 영수증 서명) · 精算(숙박 · 경비 계산기).
 * 오른쪽 위 「連絡先」 = 사무실 · 기사 · 오늘 숙소 전화를 시트 한 장에.
 * 숫자(일차 · 시각 · 금액)만 Montserrat, 글은 사이트 글꼴(Pretendard JP). 민트는 오늘 표시 · 주요 버튼에만.
 */

interface Flight { date: string; time: string; flight: string }
interface Stay {
    name: string; altName?: string; roomType?: string; type: string; address: string; phone: string;
    checkIn: string; checkOut: string; mapUrl: string; roomCount: number | null; occupancy: string;
}
interface Day {
    day: number; date: string; title: string; region: string; summary: string;
    move?: string; note?: string;
    activities: { time: string; title: string; description: string }[];
    meals: Record<string, unknown>;
    stay: Stay | null;
}
interface GuideData {
    expiresAt: string | null;
    preview?: boolean;
    sample?: boolean;
    calcKey?: string;
    /** 경비 정산서 — 표가 없으면 null(예전 계산기) */
    settlement?: GuideSettlement | null;
    /** 정산서는 있지만 사무실이 아직 확정하지 않음 */
    settlementPending?: boolean;
    tour: {
        reservationNumber: string; productName: string; leadName: string; travelers: number;
        startDate: string; endDate: string; arrival: Flight | null; departure: Flight | null;
        pickupAt: string; pickupFlight: string; customerNote: string; fieldNote: string; guideName: string;
        vehicle: { type: string; plate: string } | null; driver: { name: string; phone: string } | null;
    };
    days: Day[];
    balance: BalanceInfo;
}
interface BalanceInfo {
    amount: number; depositPaid: boolean; collected: boolean; collectedBy: string;
    collectedRole: string; collectedAt: string; canSave: boolean;
    /** 사무실에서 잔금 처리(balance_status = paid)를 마쳤는지 */
    officeDone?: boolean;
    /** 고객이 서명한 최근 영수증 (없으면 null) */
    receipt?: { signedAt: string; signerName: string; status: string } | null;
    /** 영수증 서명을 받을 수 있는지(표가 준비됨) */
    canSign?: boolean;
}

type Tab = 'today' | 'days' | 'stays' | 'cash' | 'calc';

/* ── 모양 ── */
const NUM = `'Montserrat', ${SEED.font}`;
const C = SEED.color;
const card: React.CSSProperties = { background: C.paperDefault, border: `1px solid ${C.gray200}`, borderRadius: 8 };
const eyebrow: React.CSSProperties = { fontFamily: NUM, fontSize: 11, fontWeight: 700, letterSpacing: '0.12em', color: C.gray500 };
const sectionTitle: React.CSSProperties = { fontSize: 13, fontWeight: 700, color: C.gray600, margin: '0 0 8px' };
const muted: React.CSSProperties = { fontSize: 13, color: C.gray600, lineHeight: 1.6 };

const useMontserrat = () => useEffect(() => {
    if (document.getElementById('mw-font-montserrat')) return;
    const l = document.createElement('link');
    l.id = 'mw-font-montserrat'; l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Montserrat:wght@500;700&display=swap';
    document.head.appendChild(l);
}, []);

/* ── 날짜 ── */
const WEEK = '日月火水木金土';
const ymd = (s: string) => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null; };
const dayDateOf = (start: string, d: Day) => {
    const own = ymd(d.date); if (own) return own;
    const s = ymd(start); if (!s) return null;
    return new Date(s.getFullYear(), s.getMonth(), s.getDate() + d.day - 1);
};
const md = (dt: Date | null) => (dt ? `${dt.getMonth() + 1}/${dt.getDate()}` : '');
const wd = (dt: Date | null) => (dt ? WEEK[dt.getDay()] : '');
/** 몽골 시각 오늘(0시) */
const todayUB = () => { const u = new Date(Date.now() + 8 * 3600000); return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate()); };
const diffDays = (a: Date, b: Date) => Math.round((a.getTime() - b.getTime()) / 86400000);

const yen = (n: number) => `¥${Math.round(n || 0).toLocaleString('ja-JP')}`;
const tugrik = (n: number) => `${Math.round(n || 0).toLocaleString('ja-JP')}₮`;
const telHref = (p: string) => `tel:${p.replace(/[^\d+]/g, '')}`;

const MEALS: [string, string][] = [['breakfast', '朝'], ['lunch', '昼'], ['dinner', '夕']];
const mealText = (v: unknown) => (v == null || v === '' || v === false ? '' : v === true ? 'あり' : String(v));

/** 투어 안 어디쯤인지 — 출발 전 · 진행 중(오늘 일차) · 끝남 */
const tourPhase = (data: GuideData) => {
    const today = todayUB();
    const days = data.days;
    const start = ymd(data.tour.startDate) || (days[0] ? dayDateOf(data.tour.startDate, days[0]) : null);
    const end = ymd(data.tour.endDate) || (days.length ? dayDateOf(data.tour.startDate, days[days.length - 1]) : null);
    if (!start) return { kind: 'unknown' as const, focus: days[0] || null, untilStart: 0 };
    if (today < start) return { kind: 'before' as const, focus: days[0] || null, untilStart: diffDays(start, today) };
    if (end && today > end) return { kind: 'after' as const, focus: days[days.length - 1] || null, untilStart: 0 };
    const hit = days.find((d) => { const dt = dayDateOf(data.tour.startDate, d); return dt && diffDays(dt, today) === 0; });
    return { kind: 'during' as const, focus: hit || days[0] || null, untilStart: 0 };
};

/* ── 작은 조각 ── */
const Icon: React.FC<{ d: string; size?: number; color?: string }> = ({ d, size = 18, color }) => (
    <span style={{ display: 'inline-flex', color }}><SIcon d={d} size={size} width={1.8} /></span>
);
const YEN_PATH = 'M7 4l5 7 5-7M12 11v9M8 13h8M8 16.5h8';
const LIST_PATH = 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01';
const CALC_PATH = 'M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 7h8M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01';

const Row: React.FC<{ k: string; children: React.ReactNode }> = ({ k, children }) => (
    <div style={{ display: 'grid', gridTemplateColumns: '84px 1fr', gap: 8, padding: '10px 0', borderTop: `1px solid ${C.gray100}` }}>
        <div style={{ fontSize: 13, color: C.gray600 }}>{k}</div>
        <div style={{ fontSize: 14, lineHeight: 1.5 }}>{children}</div>
    </div>
);

/** 큰 시각 카드 — 공항 픽업 · 출발편 (화면에서 가장 중요한 숫자) */
const TimeCard: React.FC<{ label: string; time: string; sub: string }> = ({ label, time, sub }) => (
    <div style={{ ...card, padding: 16, display: 'flex', alignItems: 'center', gap: 14, borderColor: C.mint400 }}>
        <div style={{ width: 4, alignSelf: 'stretch', borderRadius: 999, background: C.mint400 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: C.mint700 }}>{label}</div>
            <div style={{ fontFamily: NUM, fontSize: 28, fontWeight: 700, lineHeight: 1.2, fontVariantNumeric: 'tabular-nums' }}>{time || '—'}</div>
            {sub && <div style={{ ...muted, marginTop: 2 }}>{sub}</div>}
        </div>
    </div>
);
const splitDateTime = (s: string) => {
    const v = String(s || '').replace('T', ' ').trim();
    const m = v.match(/^(\d{4}-\d{2}-\d{2})\s*(\d{1,2}:\d{2})?/);
    return m ? { date: m[1], time: m[2] || '' } : { date: '', time: v };
};

/** 하루 — 오늘 탭과 日程 탭이 같이 씀 */
const DayBody: React.FC<{ d: Day }> = ({ d }) => (
    <div style={{ display: 'grid', gap: 14 }}>
        {d.summary && <p style={{ margin: 0, fontSize: 14, lineHeight: 1.75, whiteSpace: 'pre-wrap' }}>{d.summary}</p>}
        {d.activities.length > 0 && (
            <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {d.activities.map((a, i) => (
                    <li key={i} style={{ display: 'grid', gridTemplateColumns: '52px 14px 1fr', gap: 8 }}>
                        <div style={{ fontFamily: NUM, fontSize: 13, fontWeight: 700, paddingTop: 1, fontVariantNumeric: 'tabular-nums', color: a.time ? C.gray900 : C.gray400 }}>{a.time || '—'}</div>
                        <div style={{ position: 'relative', display: 'flex', justifyContent: 'center' }}>
                            <span style={{ width: 7, height: 7, borderRadius: 999, background: C.gray900, marginTop: 7, zIndex: 1 }} />
                            {i < d.activities.length - 1 && <span style={{ position: 'absolute', top: 14, bottom: -6, width: 1, background: C.gray300 }} />}
                        </div>
                        <div style={{ paddingBottom: 14 }}>
                            <div style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.5 }}>{a.title}</div>
                            {a.description && <div style={{ ...muted, whiteSpace: 'pre-wrap' }}>{a.description}</div>}
                        </div>
                    </li>
                ))}
            </ol>
        )}
        {d.note && (
            <div style={{ background: C.gray50, borderRadius: 8, padding: '10px 12px', fontSize: 13, lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>
                <div style={{ fontWeight: 700, marginBottom: 2 }}>ポイント</div>{d.note}
            </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', border: `1px solid ${C.gray200}`, borderRadius: 8 }}>
            {MEALS.map(([k, l], i) => {
                const v = mealText(d.meals?.[k]);
                return (
                    <div key={k} style={{ padding: '8px 10px', borderLeft: i ? `1px solid ${C.gray200}` : 'none', minWidth: 0 }}>
                        <div style={{ fontSize: 11, color: C.gray500 }}>{l}食</div>
                        <div style={{ fontSize: 13, color: v ? C.gray900 : C.gray400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v || 'なし'}</div>
                    </div>
                );
            })}
        </div>
    </div>
);

/** 숙소 카드 — 오늘 밤 · 宿泊 탭 */
const StayCard: React.FC<{ stay: Stay; label: string }> = ({ stay, label }) => (
    <div style={{ ...card, padding: 16, display: 'grid', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: C.gray600 }}><Icon d={SI.bed} size={16} />{label}</div>
        <div>
            <div style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.4 }}>{stay.name}</div>
            {(stay.roomType || stay.roomCount) && (
                <div style={muted}>{[stay.roomType, stay.roomCount ? `${stay.roomCount}室` : ''].filter(Boolean).join(' ・ ')}</div>
            )}
        </div>
        {(stay.checkIn || stay.checkOut) && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', background: C.gray50, borderRadius: 8 }}>
                {[['チェックイン', stay.checkIn], ['チェックアウト', stay.checkOut]].map(([k, v], i) => (
                    <div key={k} style={{ padding: '8px 12px', borderLeft: i ? `1px solid ${C.gray200}` : 'none' }}>
                        <div style={{ fontSize: 11, color: C.gray500 }}>{k}</div>
                        <div style={{ fontFamily: NUM, fontSize: 16, fontWeight: 700 }}>{v || '—'}</div>
                    </div>
                ))}
            </div>
        )}
        {stay.address && <div style={{ ...muted, display: 'flex', gap: 6 }}><Icon d={SI.mapPin} size={15} />{stay.address}</div>}
        {(stay.phone || stay.mapUrl) && (
            <div style={{ display: 'grid', gridTemplateColumns: stay.phone && stay.mapUrl ? '1fr 1fr' : '1fr', gap: 8 }}>
                {stay.phone && <BoxButtonLink size="medium" variant="outlined" fullWidth href={telHref(stay.phone)} prefix={<SIcon d={SI.phone} size={16} />}>電話</BoxButtonLink>}
                {stay.mapUrl && <BoxButtonLink size="medium" variant="outlined" fullWidth href={stay.mapUrl} target="_blank" rel="noopener" prefix={<SIcon d={SI.navigate} size={16} />}>地図</BoxButtonLink>}
            </div>
        )}
    </div>
);

/* ── ツアー前に必ずお読みください ── */
const MUST_RULES = [
    '乗馬・ラクダ体験の前に、お客様から必ず免責同意書をもらってください。',
    '日程の変更や、何か問題が起きたときは、必ず事務所に連絡してください。',
    '車に乗るときは、お客様全員がシートベルトを締めているか確認してください。',
    'お客様と一緒にお酒を飲むこと、夜遅くまでお酒を飲むこと、お客様のそばでたばこを吸うことは禁止です。',
    'お迎えの場所には10分前までに着いてください。遅れそうなときは、すぐに事務所に連絡してください。',
    'お客様の写真や個人情報を、SNSに載せないでください。',
    'お買い物をすすめたり、チップや追加料金を求めたりしないでください。',
    '星空観察やキャンプの夜は、お客様が一人で遠くへ行かないよう気を配ってください。',
    'お客様が水を十分に飲んでいるか、寒くないかを確認してください。体調の悪いお客様がいるときは、まず事務所に連絡してください。',
];
const flightLine = (label: string, f: Flight | null) => {
    if (!f) return '';
    const dt = ymd(f.date);
    return `${label} ${dt ? `${md(dt)}(${wd(dt)}) ` : f.date ? `${f.date} ` : ''}${f.time || ''}${f.flight ? ` ${f.flight}` : ''}`.trim();
};
/** 투어 전에 꼭 읽을 것 — 今日 탭 맨 위(확인 뒤엔 한 줄로 접힘), 확인 전에는 日程 탭 맨 위에도. 확인 = 이 기기에 저장 */
const MustReadCard: React.FC<{ data: GuideData; done: boolean; onDone: () => void }> = ({ data, done, onDone }) => {
    const t = data.tour;
    const [open, setOpen] = useState(!done);
    const flights = [flightLine('到着', t.arrival), flightLine('出発', t.departure)].filter(Boolean);
    const memos = [t.customerNote && 'お客様からのご要望', t.fieldNote && '事務所からのメモ'].filter(Boolean) as string[];
    const num = (n: number) => (
        <span style={{ width: 22, height: 22, flex: 'none', borderRadius: 999, background: C.gray100, color: C.gray700, fontFamily: NUM, fontSize: 12, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>{n}</span>
    );
    const head = (
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
            <Icon d={done ? SI.checkCircle : SI.alertTriangle} size={18} color={done ? C.mint700 : C.gray900} />
            <span style={{ fontSize: 15, fontWeight: 700 }}>ツアー前に必ずお読みください</span>
            {done && <span style={{ fontSize: 12, color: C.mint700, fontWeight: 700, marginLeft: 'auto' }}>確認済み</span>}
        </span>
    );
    if (done && !open) {
        return (
            <button type="button" className="gt-press" onClick={() => setOpen(true)} style={{ ...card, padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 8, width: '100%', textAlign: 'left', cursor: 'pointer', font: 'inherit', color: 'inherit' }}>
                {head}<Icon d={SI.chevronDown} color={C.gray500} />
            </button>
        );
    }
    return (
        <section style={{ ...card, padding: 16, display: 'grid', gap: 14 }}>
            {done
                ? <button type="button" onClick={() => setOpen(false)} style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'none', border: 0, padding: 0, cursor: 'pointer', font: 'inherit', color: 'inherit', textAlign: 'left' }}>{head}<Icon d={SI.chevronUp} color={C.gray500} /></button>
                : head}
            <div style={{ display: 'grid', gap: 12 }}>
                <div style={{ display: 'flex', gap: 10 }}>
                    {num(1)}
                    <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 700 }}>お客様の航空便を確認する</div>
                        <div style={{ fontSize: 13, color: C.gray700, lineHeight: 1.6 }}>{flights.length ? flights.join(' ・ ') : '航空便はまだ登録されていません。事務所に確認してください。'}</div>
                    </div>
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                    {num(2)}
                    <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 700 }}>ご要望とメモを読む</div>
                        <div style={{ fontSize: 13, color: C.gray700, lineHeight: 1.6 }}>{memos.length ? `「今日」タブの${memos.map((m) => `「${m}」`).join('と')}を確認してください。` : 'お客様のご要望・事務所のメモはありません。'}</div>
                    </div>
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                    {num(3)}
                    <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: 14, fontWeight: 700 }}>ツアー中に必ず守ること</div>
                        <ul style={{ margin: '6px 0 0', padding: 0, listStyle: 'none', display: 'grid', gap: 8 }}>
                            {MUST_RULES.map((r) => (
                                <li key={r} style={{ display: 'flex', gap: 8, fontSize: 13, lineHeight: 1.6, color: C.gray900 }}>
                                    <span style={{ flex: 'none', marginTop: 2 }}><Icon d={SI.check} size={15} color={C.gray600} /></span>{r}
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            </div>
            {!done && <BoxButton size="large" fullWidth onClick={() => { onDone(); setOpen(false); }}>確認しました</BoxButton>}
        </section>
    );
};

/* ── 今日 ── */
const TodayView: React.FC<{ data: GuideData; onOpenDay: (day: number) => void; must: React.ReactNode }> = ({ data, onOpenDay, must }) => {
    const t = data.tour;
    const phase = tourPhase(data);
    const d = phase.focus;
    if (!d) return <div style={{ display: 'grid', gap: 12 }}>{must}<Callout>日程はまだ登録されていません。</Callout></div>;
    const idx = data.days.indexOf(d);
    const next = data.days[idx + 1];
    const dt = dayDateOf(t.startDate, d);
    const isFirst = idx === 0; const isLast = idx === data.days.length - 1;
    const pick = splitDateTime(t.pickupAt);
    const head = phase.kind === 'before' ? `出発まであと ${phase.untilStart}日 ・ 初日の予定` : phase.kind === 'after' ? 'ツアーは終了しました ・ 最終日' : phase.kind === 'during' ? '今日の予定' : '初日の予定';

    return (
        <div style={{ display: 'grid', gap: 12 }}>
            {must}
            <section style={{ ...card, padding: 18 }}>
                <div style={{ fontSize: 12, color: phase.kind === 'during' ? C.mint700 : C.gray600, fontWeight: 700 }}>{head}</div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 6 }}>
                    <span style={{ fontFamily: NUM, fontSize: 40, fontWeight: 700, lineHeight: 1 }}>DAY {d.day}</span>
                    <span style={{ fontFamily: NUM, fontSize: 15, fontWeight: 500, color: C.gray600 }}>{md(dt)} ({wd(dt)})</span>
                </div>
                <h2 style={{ fontSize: 19, fontWeight: 700, margin: '10px 0 4px', lineHeight: 1.4 }}>{d.title || `${d.day}日目`}</h2>
                {(d.region || d.move) && <div style={muted}>{[d.region, d.move ? `移動 ${d.move}` : ''].filter(Boolean).join(' ・ ')}</div>}
            </section>

            {isFirst && (t.pickupAt || t.pickupFlight || t.arrival) && (
                <TimeCard label="空港お迎え" time={pick.time || t.arrival?.time || ''} sub={[pick.date || t.arrival?.date, t.pickupFlight || t.arrival?.flight].filter(Boolean).join(' ・ ')} />
            )}
            {isLast && t.departure && <TimeCard label="出発便" time={t.departure.time} sub={[t.departure.date, t.departure.flight].filter(Boolean).join(' ・ ')} />}

            <section style={{ ...card, padding: 18 }}><DayBody d={d} /></section>

            {d.stay?.name && <StayCard stay={d.stay} label="今夜の宿泊" />}

            {t.customerNote && (
                <section style={{ background: C.mint50, border: `1px solid ${C.mint100}`, borderRadius: 8, padding: 16 }}>
                    <div style={{ ...sectionTitle, color: C.mint700 }}>お客様からのご要望</div>
                    <div style={{ fontSize: 14, lineHeight: 1.7, whiteSpace: 'pre-wrap', color: C.gray900 }}>{t.customerNote}</div>
                </section>
            )}
            {t.fieldNote && (
                <section style={{ ...card, padding: 16 }}>
                    <div style={sectionTitle}>事務所からのメモ</div>
                    <div style={{ fontSize: 14, lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>{t.fieldNote}</div>
                </section>
            )}

            {next && (
                <button type="button" className="gt-press" onClick={() => onOpenDay(next.day)} style={{ ...card, padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left', cursor: 'pointer', font: 'inherit', color: 'inherit', width: '100%' }}>
                    <span style={{ ...eyebrow, color: C.gray600 }}>NEXT</span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ fontFamily: NUM, fontWeight: 700 }}>DAY {next.day}</span>
                        <span style={{ marginLeft: 8, fontSize: 14 }}>{next.title}</span>
                    </span>
                    <Icon d={SI.chevronRight} color={C.gray500} />
                </button>
            )}
        </div>
    );
};

/* ── 日程 ── */
/** 고객 항공편 카드 — 日程 탭 맨 위 */
const FlightCard: React.FC<{ label: string; f: Flight }> = ({ label, f }) => {
    const dt = ymd(f.date);
    return (
        <div style={{ ...card, padding: '12px 14px' }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: C.gray600 }}>{label}</div>
            <div style={{ fontFamily: NUM, fontSize: 26, fontWeight: 700, lineHeight: 1.25, fontVariantNumeric: 'tabular-nums' }}>{f.time || '—'}</div>
            <div style={{ fontSize: 13, color: C.gray700 }}>
                {dt ? <span style={{ fontFamily: NUM }}>{md(dt)}</span> : f.date}{dt ? `(${wd(dt)})` : ''}
                {f.flight && <span style={{ fontFamily: NUM, fontWeight: 700, marginLeft: 6 }}>{f.flight}</span>}
            </div>
        </div>
    );
};

/** 처음 여는 가이드에게 보여 주는 환영 화면 — 버튼을 누르면 日程 탭으로 */
const WelcomeView: React.FC<{ data: GuideData; onStart: () => void }> = ({ data, onStart }) => {
    const t = data.tour;
    const start = ymd(t.startDate); const end = ymd(t.endDate);
    const items: [string, string, string][] = [
        [SI.alertTriangle, 'ツアー前に必ず読むこと', '航空便・メモ・ツアー中の注意事項'],
        [LIST_PATH, '日程とお客様の航空便', '到着・出発便と、毎日の予定'],
        [SI.bed, '宿泊先', 'ホテル・キャンプの連絡先と地図'],
        [SI.info, 'ご要望と事務所のメモ', 'お客様のご要望、現地での注意点'],
        [YEN_PATH, '残金', '残金の受け取りと領収書のサイン'],
        [CALC_PATH, 'Тооцоо', '経費の記入と精算書の提出（モンゴル語）'],
    ];
    return (
        <div style={{ maxWidth: 480, margin: '0 auto', minHeight: '100vh', display: 'flex', flexDirection: 'column', padding: '40px 20px calc(24px + env(safe-area-inset-bottom))' }}>
            <div style={eyebrow}>MILKYWAY JAPAN ・ GUIDE</div>
            <h1 style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.35, margin: '20px 0 12px' }}>
                こんにちは、<br />{t.guideName ? <>{t.guideName} <span style={{ fontSize: 20 }}>さん</span></> : 'ガイドの皆さん'}
            </h1>
            <p style={{ ...muted, fontSize: 15, margin: 0 }}>
                ご担当いただくツアーのページです。<br />これから、このツアーの日程・宿泊先・メモをここで確認できます。
            </p>

            <section style={{ ...card, padding: 16, marginTop: 28 }}>
                <div style={{ fontSize: 12, color: C.gray600 }}>担当ツアー</div>
                <div style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.4, marginTop: 4 }}>{t.productName}</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px', marginTop: 8, fontSize: 13, color: C.gray600 }}>
                    {start && <span style={{ fontFamily: NUM, fontWeight: 700, color: C.gray900 }}>{md(start)}({wd(start)}) – {md(end)}({wd(end)})</span>}
                    <span>{t.travelers}名</span>
                    <span>代表 {t.leadName} 様</span>
                </div>
            </section>

            <section style={{ marginTop: 20 }}>
                <h2 style={sectionTitle}>このページでできること</h2>
                <div style={{ ...card, padding: '4px 16px' }}>
                    {items.map(([icon, title, sub], i) => (
                        <div key={title} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', borderTop: i ? `1px solid ${C.gray100}` : 'none' }}>
                            <span style={{ width: 36, height: 36, flex: 'none', borderRadius: 999, background: C.gray100, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: C.gray700 }}>
                                <SIcon d={icon} size={18} width={1.8} />
                            </span>
                            <span style={{ minWidth: 0 }}>
                                <span style={{ display: 'block', fontSize: 14, fontWeight: 700 }}>{title}</span>
                                <span style={{ display: 'block', fontSize: 12, color: C.gray600 }}>{sub}</span>
                            </span>
                        </div>
                    ))}
                </div>
            </section>

            <div style={{ flex: 1, minHeight: 24 }} />
            <BoxButton size="large" fullWidth onClick={onStart}>ツアー日程を見る</BoxButton>
        </div>
    );
};

const DaysView: React.FC<{ data: GuideData; open: number | null; setOpen: (d: number | null) => void; must: React.ReactNode }> = ({ data, open, setOpen, must }) => {
    const t = data.tour;
    const phase = tourPhase(data);
    const today = todayUB();
    return (
        <div style={{ display: 'grid', gap: 12 }}>
            {must}
            {(t.arrival || t.departure) && (
                <section>
                    <h2 style={sectionTitle}>お客様の航空便</h2>
                    <div style={{ display: 'grid', gridTemplateColumns: t.arrival && t.departure ? '1fr 1fr' : '1fr', gap: 8 }}>
                        {t.arrival && <FlightCard label="到着" f={t.arrival} />}
                        {t.departure && <FlightCard label="出発" f={t.departure} />}
                    </div>
                </section>
            )}
            <section style={{ ...card, padding: '6px 16px' }}>
                {(t.pickupAt || t.pickupFlight) && <Row k="お迎え">{[t.pickupAt.replace('T', ' '), t.pickupFlight].filter(Boolean).join(' ・ ')}</Row>}
                {(t.vehicle || t.driver) && <Row k="車両">{[t.vehicle?.type, t.vehicle?.plate].filter(Boolean).join(' ')}{t.driver?.name ? ` ・ ${t.driver.name}` : ''}</Row>}
                <Row k="人数">{t.travelers}名 ・ 代表 {t.leadName} 様</Row>
            </section>
            <h2 style={{ ...sectionTitle, margin: '8px 0 0' }}>日程表</h2>
            <section style={{ ...card, overflow: 'hidden' }}>
                {data.days.map((d, i) => {
                    const dt = dayDateOf(t.startDate, d);
                    const isToday = phase.kind === 'during' && phase.focus === d;
                    const past = !!dt && diffDays(dt, today) < 0;
                    const isOpen = open === d.day;
                    return (
                        <div key={d.day} style={{ borderTop: i ? `1px solid ${C.gray200}` : 'none' }}>
                            <button type="button" aria-expanded={isOpen} className="gt-press" onClick={() => setOpen(isOpen ? null : d.day)}
                                style={{ width: '100%', display: 'grid', gridTemplateColumns: '68px 1fr 20px', gap: 12, alignItems: 'center', padding: '14px 16px', background: 'none', border: 0, font: 'inherit', color: past ? C.gray500 : C.gray900, textAlign: 'left', cursor: 'pointer' }}>
                                <span>
                                    <span style={{ display: 'block', fontFamily: NUM, fontSize: 18, fontWeight: 700, lineHeight: 1.1 }}>{md(dt)}</span>
                                    <span style={{ fontSize: 11, color: C.gray500, whiteSpace: 'nowrap' }}>{wd(dt)} ・ DAY {d.day}</span>
                                </span>
                                <span style={{ minWidth: 0 }}>
                                    {isToday && <span style={{ display: 'inline-block', fontSize: 11, fontWeight: 700, padding: '1px 8px', borderRadius: 999, background: C.mint400, color: C.onPrimary, marginBottom: 3 }}>今日</span>}
                                    <span style={{ display: 'block', fontSize: 15, fontWeight: 700, lineHeight: 1.4 }}>{d.title || `${d.day}日目`}</span>
                                    {d.stay?.name && <span style={{ display: 'block', fontSize: 12, color: C.gray500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>宿泊 {d.stay.name}</span>}
                                </span>
                                <Icon d={isOpen ? SI.chevronUp : SI.chevronDown} color={C.gray500} />
                            </button>
                            {isOpen && (
                                <div style={{ padding: '0 16px 18px' }}>
                                    {(d.region || d.move) && <div style={{ ...muted, marginBottom: 10 }}>{[d.region, d.move ? `移動 ${d.move}` : ''].filter(Boolean).join(' ・ ')}</div>}
                                    <DayBody d={d} />
                                </div>
                            )}
                        </div>
                    );
                })}
            </section>
        </div>
    );
};

/* ── 宿泊 ── */
const StaysView: React.FC<{ data: GuideData }> = ({ data }) => {
    const stays = useMemo(() => {
        const out: { stay: Stay; days: Day[] }[] = [];
        for (const d of data.days) {
            if (!d.stay?.name) continue;
            const last = out[out.length - 1];
            if (last && last.stay.name === d.stay.name && last.days[last.days.length - 1].day === d.day - 1) last.days.push(d);
            else out.push({ stay: d.stay, days: [d] });
        }
        return out;
    }, [data]);
    const nights = stays.reduce((n, s) => n + s.days.length, 0);
    if (!stays.length) return <Callout>宿泊先はまだ登録されていません。</Callout>;
    return (
        <div style={{ display: 'grid', gap: 12 }}>
            <div style={{ ...muted, padding: '0 2px' }}><span style={{ fontFamily: NUM, fontWeight: 700, color: C.gray900 }}>{nights}</span> 泊 ・ <span style={{ fontFamily: NUM, fontWeight: 700, color: C.gray900 }}>{stays.length}</span> か所</div>
            {stays.map(({ stay, days }, i) => {
                const a = dayDateOf(data.tour.startDate, days[0]);
                const b = dayDateOf(data.tour.startDate, days[days.length - 1]);
                const label = `${md(a)}${days.length > 1 ? `〜${md(b)}` : ''} ・ ${days.length}泊 (DAY ${days.map((d) => d.day).join('・')})`;
                return <StayCard key={i} stay={stay} label={label} />;
            })}
        </div>
    );
};

/* ── 残金 탭 ── */
/** 「12月12日 14:05」(몽골 시각) */
const fmtSigned = (iso: string) => {
    const t = Date.parse(iso);
    if (!Number.isFinite(t)) return iso;
    const u = new Date(t + 8 * 3600000);
    return `${u.getUTCMonth() + 1}月${u.getUTCDate()}日 ${String(u.getUTCHours()).padStart(2, '0')}:${String(u.getUTCMinutes()).padStart(2, '0')}`;
};
const BalancePanel: React.FC<{ token: string; data: GuideData; onChange: (b: BalanceInfo) => void }> = ({ token, data, onChange }) => {
    const b = data.balance;
    const [by, setBy] = useState(data.tour.guideName || '');
    const [saving, setSaving] = useState(false);
    const [err, setErr] = useState('');
    const [receiptOpen, setReceiptOpen] = useState(false);
    const send = async (collected: boolean) => {
        if (collected && !window.confirm(`${yen(b.amount)} を受け取ったと記録しますか？`)) return;
        if (!collected && !window.confirm('受け取りの記録を取り消しますか？')) return;
        setSaving(true); setErr('');
        if (data.sample) {
            onChange({ ...b, collected, collectedBy: collected ? by : '', collectedRole: collected ? 'guide' : '', collectedAt: collected ? new Date().toISOString().slice(0, 10) : '' });
            setSaving(false);
            return;
        }
        try {
            const res = await fetch(`/api/guide-view/${encodeURIComponent(token)}/balance`, {
                method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ collected, by }),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(json.error || '保存できませんでした。');
            onChange({ ...b, ...json });
        } catch (e: any) {
            setErr(e.message || '保存できませんでした。');
        } finally {
            setSaving(false);
        }
    };
    return (
        <div style={{ display: 'grid', gap: 12 }}>
            <section style={{ ...card, padding: 18 }}>
                <div style={{ fontSize: 12, color: C.gray600 }}>現地で受け取る残金（現金・円）</div>
                <div style={{ fontFamily: NUM, fontSize: 36, fontWeight: 700, lineHeight: 1.2, marginTop: 4 }}>{yen(b.amount)}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 10, fontSize: 13, color: b.collected ? C.gray900 : C.gray600 }}>
                    <Icon d={b.collected ? SI.checkCircle : SI.alertCircle} size={16} color={b.collected ? C.mint700 : C.gray500} />
                    {b.collected ? `受け取り済み ・ ${b.collectedAt} ・ ${b.collectedBy}${b.collectedRole && b.collectedRole !== 'guide' ? '（事務所で記録）' : ''}` : 'まだ受け取っていません'}
                </div>
                {!b.depositPaid && <div style={{ ...muted, color: C.danger, marginTop: 8 }}>予約金の入金が確認できていません。受け取る前に事務所へ確認してください。</div>}
            </section>
            {b.receipt && (
                <section style={{ ...card, padding: 16, display: 'grid', gap: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 700 }}>
                        <Icon d={SI.pen} size={16} color={C.mint700} />お客様の署名済み領収書
                    </div>
                    <div style={muted}>{b.receipt.signerName} 様 ・ {fmtSigned(b.receipt.signedAt)}</div>
                    <div style={{ fontSize: 13, color: b.officeDone || b.receipt.status === 'processed' ? C.mint700 : C.gray700 }}>
                        {b.officeDone || b.receipt.status === 'processed' ? '事務所で残金の処理が完了しました' : '事務所の確認待ちです'}
                    </div>
                </section>
            )}
            {data.preview ? (
                <Callout variant="info">관리자 미리보기에서는 잔금 · 영수증을 기록하지 않습니다. 수금 체크보드에서 기록하세요.</Callout>
            ) : b.officeDone ? null : (
                <>
                    {(b.canSign || data.sample) && (
                        <BoxButton size="large" fullWidth prefix={<SIcon d={SI.pen} size={18} />} onClick={() => setReceiptOpen(true)}>
                            {b.receipt ? '領収書のサインをもらい直す' : '領収書を表示してサインをもらう'}
                        </BoxButton>
                    )}
                    {!b.canSave ? (
                        <Callout variant="warning">現在ここでは記録できません。受け取ったら事務所に連絡してください。</Callout>
                    ) : b.collected ? (
                        !b.receipt && (b.collectedRole === 'guide' || !b.collectedRole)
                            ? <BoxButton variant="outlined" fullWidth loading={saving} onClick={() => send(false)}>受け取りを取り消す</BoxButton>
                            : null
                    ) : (
                        <section style={{ ...card, padding: 16, display: 'grid', gap: 10 }}>
                            <div style={muted}>お客様のサインなしで受け取りだけを記録する場合</div>
                            <TextField label="受け取った人" value={by} maxLength={40} showCounter={false} onChange={(e) => setBy(e.target.value)} />
                            <BoxButton size="medium" variant="outlined" fullWidth loading={saving} disabled={!by.trim()} onClick={() => send(true)}>サインなしで受け取りを記録</BoxButton>
                        </section>
                    )}
                </>
            )}
            {receiptOpen && (
                <ReceiptScreen
                    token={token}
                    sample={data.sample}
                    info={{
                        amount: b.amount, reservationNumber: data.tour.reservationNumber, productName: data.tour.productName,
                        leadName: data.tour.leadName, travelers: data.tour.travelers, guideName: by || data.tour.guideName,
                        period: `${data.tour.startDate.replace(/-/g, '.')} 〜 ${data.tour.endDate.replace(/-/g, '.')}`,
                    }}
                    onClose={() => setReceiptOpen(false)}
                    onSubmitted={(r) => onChange({ ...b, receipt: r.receipt, collected: r.collected, collectedBy: r.collectedBy, collectedRole: r.collectedRole, collectedAt: r.collectedAt })}
                />
            )}
            {err && <Callout variant="danger">{err}</Callout>}
        </div>
    );
};

/* ── 精算 탭(이 휴대폰에만 저장) ── */
interface CalcRow { id: string; label: string; unit: string; qty: string }
const legacyCalcKey = (token: string) => `mw-guide-calc:${token.slice(0, 12)}`;
const calcStoreKey = (token: string, key?: string) => (key ? `mw-guide-calc:r:${key}` : legacyCalcKey(token));
const parseNum = (s: string) => { const n = Number(String(s || '').replace(/[,\s₮¥]/g, '')); return Number.isFinite(n) ? n : 0; };
const defaultRows = (days: Day[]): CalcRow[] => days
    .filter((d) => d.stay && d.stay.name)
    .map((d) => ({ id: `stay-${d.day}`, label: `${d.day}日目 宿泊 ${d.stay!.name}`, unit: '', qty: String(d.stay!.roomCount || 1) }));

const Calculator: React.FC<{ token: string; storeKey?: string; days: Day[] }> = ({ token, storeKey, days }) => {
    const key = calcStoreKey(token, storeKey);
    const [rows, setRows] = useState<CalcRow[]>(() => {
        for (const k of [key, legacyCalcKey(token)]) {
            try { const saved = JSON.parse(localStorage.getItem(k) || 'null'); if (Array.isArray(saved)) return saved; } catch { /* 다음 */ }
        }
        return defaultRows(days);
    });
    useEffect(() => { try { localStorage.setItem(key, JSON.stringify(rows)); } catch { /* 저장 공간 없음 */ } }, [rows, key]);
    const patch = (id: string, p: Partial<CalcRow>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)));
    const add = (labelText: string) => setRows((rs) => [...rs, { id: `x-${Date.now()}`, label: labelText, unit: '', qty: '1' }]);
    const sum = (rs: CalcRow[]) => rs.reduce((s, r) => s + parseNum(r.unit) * parseNum(r.qty), 0);
    const total = sum(rows);
    const stayTotal = sum(rows.filter((r) => r.id.startsWith('stay-')));
    return (
        <div style={{ display: 'grid', gap: 12 }}>
            <section style={{ ...card, padding: 18 }}>
                <div style={{ fontSize: 12, color: C.gray600 }}>合計</div>
                <div style={{ fontFamily: NUM, fontSize: 32, fontWeight: 700, lineHeight: 1.2, marginTop: 4 }}>{tugrik(total)}</div>
                <div style={{ display: 'flex', gap: 16, marginTop: 8, fontSize: 13, color: C.gray600 }}>
                    <span>宿泊 <b style={{ fontFamily: NUM, color: C.gray900 }}>{tugrik(stayTotal)}</b></span>
                    <span>経費 <b style={{ fontFamily: NUM, color: C.gray900 }}>{tugrik(total - stayTotal)}</b></span>
                </div>
            </section>
            <section style={{ ...card }}>
                {rows.map((r, i) => (
                    <div key={r.id} style={{ padding: 14, borderTop: i ? `1px solid ${C.gray200}` : 'none', display: 'grid', gap: 8 }}>
                        <TextField size="small" label="項目" value={r.label} maxLength={60} showCounter={false} onChange={(e) => patch(r.id, { label: e.target.value })} />
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 80px', gap: 8 }}>
                            <TextField size="small" label="単価(₮)" inputMode="numeric" value={r.unit} onChange={(e) => patch(r.id, { unit: e.target.value })} />
                            <TextField size="small" label={r.id.startsWith('stay-') ? '部屋数' : '数量'} inputMode="numeric" value={r.qty} onChange={(e) => patch(r.id, { qty: e.target.value })} />
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontFamily: NUM, fontWeight: 700 }}>{tugrik(parseNum(r.unit) * parseNum(r.qty))}</span>
                            <BoxButton size="xsmall" variant="ghost" onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))}>削除</BoxButton>
                        </div>
                    </div>
                ))}
                {!rows.length && <div style={{ ...muted, padding: 16 }}>下のボタンで項目を追加してください。</div>}
            </section>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {['食事', '燃料', '入場料', '体験', 'その他'].map((x) => (
                    <BoxButton key={x} size="small" variant="outlined" onClick={() => add(x)}>＋ {x}</BoxButton>
                ))}
            </div>
            <div style={muted}>入力はこの端末にだけ保存されます。</div>
        </div>
    );
};

const PageTitle: React.FC<{ title: string; sub: string }> = ({ title, sub }) => (
    <div style={{ padding: '2px 2px 4px' }}>
        <h2 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>{title}</h2>
        <div style={{ ...muted, marginTop: 2 }}>{sub}</div>
    </div>
);

const BalanceView: React.FC<{ token: string; data: GuideData; setData: (d: GuideData) => void }> = ({ token, data, setData }) => (
    <div style={{ display: 'grid', gap: 12 }}>
        <PageTitle title="残金" sub="現地で受け取る残金と、お客様の領収書サイン" />
        <BalancePanel token={token} data={data} onChange={(balance) => setData({ ...data, balance })} />
    </div>
);

const CalcView: React.FC<{ token: string; data: GuideData }> = ({ token, data }) => (
    <div style={{ display: 'grid', gap: 12 }}>
        {data.settlement ? (
            <>
                <PageTitle title="Тооцоо" sub="Зарцуулсан мөнгөө өдөр бүрээр шалгаад, эцэст нь оффист илгээнэ" />
                <SettlementView token={token} initial={data.settlement} local={!!(data.sample || data.preview)}
                    days={data.days.map((d) => ({ day: d.day, date: md(dayDateOf(data.tour.startDate, d)), title: d.title || '' }))}
                    today={(() => { const p = tourPhase(data); return p.kind === 'during' ? p.focus?.day ?? null : null; })()} />
            </>
        ) : (
            <>
                <PageTitle title="Тооцоо" sub="宿泊費と経費をまとめて計算します" />
                {data.settlementPending && (
                    <Callout variant="info">Оффис зардлын тооцоог бэлтгэж байна. Бэлэн болмогц төлөвлөсөн зардал болон авах бэлэн мөнгө энд харагдана.</Callout>
                )}
                <Calculator token={token} storeKey={data.calcKey} days={data.days} />
            </>
        )}
    </div>
);

/* ── 連絡先 ── */
const ContactRow: React.FC<{ icon: string; title: string; sub: string; href: string; external?: boolean }> = ({ icon, title, sub, href, external }) => (
    <a href={href} target={external ? '_blank' : undefined} rel={external ? 'noopener' : undefined} className="gt-press"
        style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', borderTop: `1px solid ${C.gray100}`, color: C.gray900, textDecoration: 'none' }}>
        <span style={{ width: 40, height: 40, borderRadius: 999, background: C.gray100, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><SIcon d={icon} size={18} width={1.8} /></span>
        <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block', fontSize: 15, fontWeight: 700 }}>{title}</span>
            <span style={{ display: 'block', fontSize: 13, color: C.gray600, fontFamily: NUM }}>{sub}</span>
        </span>
        <Icon d={SI.chevronRight} color={C.gray400} />
    </a>
);

const ContactList: React.FC<{ data?: GuideData | null }> = ({ data }) => {
    const driver = data?.tour.driver;
    const focus = data ? tourPhase(data).focus : null;
    return (
        <div>
            <ContactRow icon={SI.phone} title="事務所に電話" sub={PHONE_HQ} href={telHref(PHONE_HQ)} />
            <ContactRow icon={SI.line} title="事務所にLINE" sub="LINEで連絡する" href={LINE_URL} external />
            {driver?.phone && <ContactRow icon={SI.phone} title={`ドライバー ${driver.name}`} sub={driver.phone} href={telHref(driver.phone)} />}
            {focus?.stay?.phone && <ContactRow icon={SI.bed} title={focus.stay.name} sub={focus.stay.phone} href={telHref(focus.stay.phone)} />}
        </div>
    );
};

const PAGE_CSS = `
.gt-press{-webkit-tap-highlight-color:transparent}
.gt-press:active{background:${C.gray50}}
@media (hover: hover){.gt-press:hover{background:${C.gray50}}}
.gt-tab[aria-selected="true"]{color:${C.gray900}}
.gt-tab[aria-selected="true"] .gt-tab-dot{background:${C.mint400}}
`;

export const GuideTour: React.FC = () => {
    const { token = '' } = useParams();
    const [data, setData] = useState<GuideData | null>(null);
    const [error, setError] = useState('');
    const [tab, setTab] = useState<Tab>('days');
    const [openDay, setOpenDay] = useState<number | null>(null);
    const [contact, setContact] = useState(false);
    const [welcome, setWelcome] = useState(false);
    useMontserrat();

    /**
     * 첫 화면: 이 기기에서 이 링크를 처음 열면 환영 화면 → 「ツアー日程を見る」 → 日程 탭.
     * 두 번째부터는 환영 없이 — 여행 중이면 今日, 출발 전 · 끝난 뒤는 日程.
     * 견본(/guide/sample)과 관리자 미리보기는 매번 환영 화면부터(기록 안 함).
     */
    const welcomeKey = (d: GuideData) => `mw-guide-welcome:${d.calcKey || token.slice(0, 16)}`;
    const openFirst = (d: GuideData) => {
        let seen = false;
        if (!d.sample && !d.preview) {
            try { seen = localStorage.getItem(welcomeKey(d)) === '1'; } catch { /* 저장 불가 = 처음처럼 */ }
        }
        setWelcome(!seen);
        setTab(seen && tourPhase(d).kind === 'during' ? 'today' : 'days');
        setData(d);
    };
    /** 「ツアー前に必ずお読みください」 확인 — 이 기기에 저장(견본도 저장, 관리자 미리보기만 화면에서만). 한 번 확인하면 다시 막지 않음 */
    const [mustDone, setMustDone] = useState(false);
    const mustKey = (d: GuideData) => `mw-guide-mustread:${d.sample ? 'sample' : d.calcKey || token.slice(0, 16)}`;
    useEffect(() => {
        if (!data || data.preview) return;
        try { if (localStorage.getItem(mustKey(data)) === '1') setMustDone(true); } catch { /* 무시 */ }
    }, [data]);
    const confirmMust = () => {
        setMustDone(true);
        if (data && !data.preview) {
            try { localStorage.setItem(mustKey(data), '1'); } catch { /* 무시 */ }
        }
    };
    const startTour = () => {
        if (data && !data.sample && !data.preview) {
            try { localStorage.setItem(welcomeKey(data), '1'); } catch { /* 무시 */ }
        }
        setWelcome(false);
        setTab('days');
        window.scrollTo(0, 0);
    };

    useEffect(() => {
        document.title = 'ガイド用ツアー情報';
        if (token === GUIDE_SAMPLE_TOKEN) { openFirst(guideSample() as GuideData); return; }
        (async () => {
            try {
                const preview = new URLSearchParams(window.location.search).get('preview') === '1';
                const res = await fetch(`/api/guide-view/${encodeURIComponent(token)}${preview ? '?preview=1' : ''}`, { cache: 'no-store' });
                const json = await res.json().catch(() => ({}));
                if (!res.ok) throw new Error(json.error || 'このリンクは無効か、期限が切れています。');
                openFirst(json as GuideData);
            } catch (e: any) {
                setError(e.message || '読み込めませんでした。');
            }
        })();
    }, [token]);

    useEffect(() => { window.scrollTo(0, 0); }, [tab]);

    const shell: React.CSSProperties = { minHeight: '100vh', background: C.gray50, fontFamily: SEED.font, color: C.gray900 };

    if (error) {
        return (
            <div style={{ ...shell, display: 'flex', alignItems: 'center', padding: 24 }}>
                <style>{PAGE_CSS}</style>
                <div style={{ maxWidth: 400, width: '100%', margin: '0 auto' }}>
                    <div style={{ width: 56, height: 56, borderRadius: 999, background: C.gray100, display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.gray700 }}>
                        <SIcon d={SI.alertCircle} size={28} width={1.8} />
                    </div>
                    <h1 style={{ fontSize: 22, fontWeight: 700, margin: '20px 0 8px' }}>このリンクは開けません</h1>
                    <p style={{ ...muted, fontSize: 14, margin: 0 }}>{error}<br />新しいリンクは事務所にお問い合わせください。</p>
                    <div style={{ display: 'grid', gap: 8, marginTop: 28 }}>
                        <BoxButtonLink size="large" fullWidth href={telHref(PHONE_HQ)} prefix={<SIcon d={SI.phone} size={18} />}>事務所に電話する</BoxButtonLink>
                        <BoxButtonLink size="large" variant="outlined" fullWidth href={LINE_URL} target="_blank" rel="noopener" prefix={<SIcon d={SI.line} size={18} />}>LINEで連絡する</BoxButtonLink>
                    </div>
                    <div style={{ ...eyebrow, marginTop: 32, textAlign: 'center' }}>MILKYWAY JAPAN ・ GUIDE</div>
                </div>
            </div>
        );
    }
    if (!data) return <div style={{ ...shell, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Spinner /></div>;

    const t = data.tour;
    const phase = tourPhase(data);
    const start = ymd(t.startDate); const end = ymd(t.endDate);
    const total = data.days.length;
    const curIdx = phase.kind === 'during' && phase.focus ? data.days.indexOf(phase.focus) : phase.kind === 'after' ? total : -1;
    const status = phase.kind === 'before' ? `出発まで ${phase.untilStart}日` : phase.kind === 'after' ? 'ツアー終了' : phase.kind === 'during' ? `${curIdx + 1}日目 / ${total}日` : '';
    const tabs: { value: Tab; label: string; icon: string }[] = [
        { value: 'today', label: '今日', icon: SI.home },
        { value: 'days', label: '日程', icon: LIST_PATH },
        { value: 'stays', label: '宿泊', icon: SI.bed },
        { value: 'cash', label: '残金', icon: YEN_PATH },
        { value: 'calc', label: 'Тооцоо', icon: CALC_PATH },
    ];

    if (welcome) {
        return (
            <div style={shell}>
                <style>{PAGE_CSS}</style>
                {(data.sample || data.preview) && (
                    <div style={{ background: C.gray900, color: C.gray00, padding: '6px 16px', fontSize: 12, textAlign: 'center' }}>
                        {data.sample ? '見本ページです。実際の予約ではありません。' : '관리자 미리보기 — 열람 기록에 남지 않습니다.'}
                    </div>
                )}
                <WelcomeView data={data} onStart={startTour} />
            </div>
        );
    }

    return (
        <div style={shell}>
            <style>{PAGE_CSS}</style>
            <div style={{ maxWidth: 480, margin: '0 auto', paddingBottom: 'calc(88px + env(safe-area-inset-bottom))' }}>
                {(data.sample || data.preview) && (
                    <div style={{ background: C.gray900, color: C.gray00, padding: '6px 16px', fontSize: 12, textAlign: 'center' }}>
                        {data.sample ? '見本ページです。実際の予約ではありません。' : '관리자 미리보기 — 열람 기록에 남지 않습니다.'}
                    </div>
                )}
                <header style={{ background: C.paperDefault, padding: '16px 16px 18px', borderBottom: `1px solid ${C.gray200}` }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={eyebrow}>GUIDE ・ {t.reservationNumber}</span>
                        <span style={{ flex: 1 }} />
                        <BoxButton size="xsmall" variant="tertiary" onClick={() => setContact(true)} prefix={<SIcon d={SI.phone} size={14} width={2} />}>連絡先</BoxButton>
                    </div>
                    <h1 style={{ fontSize: 20, fontWeight: 700, margin: '10px 0 6px', lineHeight: 1.4 }}>{t.productName}</h1>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 12px', fontSize: 13, color: C.gray600 }}>
                        <span style={{ fontFamily: NUM, fontWeight: 500, color: C.gray900 }}>{md(start)}({wd(start)}) – {md(end)}({wd(end)})</span>
                        <span>{t.travelers}名</span>
                        <span>代表 {t.leadName} 様</span>
                    </div>
                    {total > 0 && (
                        <div style={{ marginTop: 14 }}>
                            <div style={{ display: 'flex', gap: 4 }} aria-hidden="true">
                                {data.days.map((d, i) => (
                                    <span key={d.day} style={{ flex: 1, height: 4, borderRadius: 999, background: i < curIdx ? C.gray900 : i === curIdx ? C.mint400 : C.gray200 }} />
                                ))}
                            </div>
                            {status && <div style={{ fontSize: 12, color: C.gray600, marginTop: 6 }}>{status}</div>}
                        </div>
                    )}
                </header>

                <main style={{ padding: 16 }}>
                    {tab === 'today' && <TodayView data={data} must={<MustReadCard data={data} done={mustDone} onDone={confirmMust} />} onOpenDay={(day) => { setOpenDay(day); setTab('days'); }} />}
                    {tab === 'days' && <DaysView data={data} open={openDay} setOpen={setOpenDay} must={mustDone ? null : <MustReadCard data={data} done={false} onDone={confirmMust} />} />}
                    {tab === 'stays' && <StaysView data={data} />}
                    {tab === 'cash' && <BalanceView token={token} data={data} setData={setData} />}
                    {tab === 'calc' && <CalcView token={token} data={data} />}
                    {data.expiresAt && <div style={{ ...muted, fontSize: 12, textAlign: 'center', marginTop: 24 }}>このページはツアー終了後に自動で見られなくなります。</div>}
                </main>
            </div>

            <nav role="tablist" aria-label="表示切り替え" style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 10, background: C.paperDefault, borderTop: `1px solid ${C.gray200}`, paddingBottom: 'env(safe-area-inset-bottom)' }}>
                <div style={{ maxWidth: 480, margin: '0 auto', display: 'grid', gridTemplateColumns: `repeat(${tabs.length}, 1fr)` }}>
                    {tabs.map((x) => (
                        <button key={x.value} type="button" role="tab" aria-selected={tab === x.value} className="gt-tab"
                            onClick={() => { setTab(x.value); window.scrollTo(0, 0); }}
                            style={{ height: 60, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3, background: 'none', border: 0, font: 'inherit', fontSize: 11, fontWeight: 700, color: C.gray500, cursor: 'pointer', position: 'relative' }}>
                            <span className="gt-tab-dot" style={{ position: 'absolute', top: 0, left: '30%', right: '30%', height: 3, borderRadius: 999, background: 'transparent' }} />
                            <SIcon d={x.icon} size={22} width={1.8} />
                            {x.label}
                        </button>
                    ))}
                </div>
            </nav>

            <BottomSheet open={contact} onClose={() => setContact(false)} title="連絡先" showCloseButton>
                <ContactList data={data} />
            </BottomSheet>
        </div>
    );
};

export default GuideTour;
