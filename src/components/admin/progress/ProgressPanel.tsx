import React from 'react';
import { Badge, Button, Card } from '../ui';
import { Mark } from './BookingBoard';
import {
    DOC_LABEL, PREP_DAYS, VIA_LABEL, addDays, md,
    type DocKind, type PrepKey, type Progress, type ProgressInput, type StepKey, type StepView,
} from './progressModel';
import './progress.css';

export interface DocControl { ready: boolean; hasContent: boolean; copied: boolean; sending: boolean; view: () => void; edit: () => void; copy: () => void; resend: () => void }

const TITLE: Record<StepKey, string> = { deposit: '예약금', papers: '서류 보내기', info: '여행자 정보', prep: '현장 준비', rest: '잔금' };
const yen = (n: number) => `¥${Math.round(n || 0).toLocaleString('ja-JP')}`;
const longDay = (day: string) => (day ? `${Number(day.slice(5, 7))}월 ${Number(day.slice(8, 10))}일` : '');

const Link: React.FC<{ onClick: () => void; disabled?: boolean; children: React.ReactNode }> = ({ onClick, disabled, children }) => (
    <button type="button" className="bp-link" disabled={disabled} onClick={onClick}>{children}</button>
);

/** 예약 상세 「진행」 — 다섯 단계를 위에서 아래로. 지금 할 단계에만 민트 버튼 */
export const ProgressPanel: React.FC<{
    p: ProgressInput; v: Progress; busy: boolean;
    amounts: { deposit: number; balance: number }; email: string;
    docs: Record<DocKind, DocControl>;
    /** 일정표가 아직 없을 때 템플릿 고르기 */
    templatePicker?: React.ReactNode;
    traveler: { count: number; arrival: string; departure: string };
    summary: { label: string; value: string }[]; log: { text: string; at: string }[];
    paypal: { busy: boolean; copy: () => void };
    askCopied: boolean; noticeCopied: boolean; onCopyNotice: () => void;
    onDeposit: () => void; onBalance: () => void; onComplete?: () => void;
    onSendDocs: () => void; onMarkDocs: () => void; onUndoDoc: (doc: DocKind) => void;
    onAskInfo: () => void; onCheckInfo: () => void; onShowInfo: () => void; onPrep: (key: PrepKey) => void; onAllLog: () => void;
}> = (x) => {
    const { p, v, busy } = x;
    const step = (key: StepKey) => v.steps.find((s) => s.key === key)!;
    const prime = (kinds: string[]) => (v.next && kinds.includes(v.next.kind) ? 'primary' as const : 'outline' as const);
    const sendable = v.docsLeft.filter((d) => x.docs[d].ready);
    const total = p.prep.length;
    const alertDay = v.left !== null && v.left > PREP_DAYS && v.missing.length ? addDays(p.start, -PREP_DAYS) : '';

    const head = (s: StepView, text: string) => (
        <div className="bp-step-head"><Mark state={s.state} big /><b>{TITLE[s.key]}</b><span>{text}</span></div>
    );
    const box = (key: StepKey, text: string, children?: React.ReactNode) => <div key={key} className={`bp-step ${step(key).state}`}>{head(step(key), text)}{children}</div>;

    return (
        <div className="bp-dbody">
            <section className="card bp-steps" aria-label="진행 단계">
                {box('deposit', p.depositPaid ? `${yen(x.amounts.deposit)}${p.depositDay ? ` · ${longDay(p.depositDay)} 입금` : ' · 받음'}` : `${yen(x.amounts.deposit)} · 아직 입금 전`,
                    !p.depositPaid && !v.ended && <div className="bp-acts">
                        <Button variant={prime(['deposit'])} disabled={busy} onClick={x.onDeposit}>입금 확인</Button>
                        <Button disabled={x.paypal.busy} onClick={x.paypal.copy}>{x.paypal.busy ? '준비 중' : 'PayPal 링크 복사'}</Button>
                    </div>)}

                {box('papers', v.docsLeft.length === 0 ? '모두 보냈어요' : v.docsLeft.length === 2 ? '보낸 기록이 없어요' : `${DOC_LABEL[v.docsLeft[0]]}가 남았어요`, <>
                    <div className="bp-items">
                        {(['itinerary', 'contract'] as DocKind[]).map((d) => {
                            const s = p.docs[d]; const c = x.docs[d];
                            return (
                                <div key={d} className="bp-item doc">
                                    <span className="bp-item-l">{DOC_LABEL[d]}</span>
                                    <span className={`bp-item-t${s.sent || c.ready ? '' : ' unset'}`}>
                                        {s.sent ? (s.manual ? `${VIA_LABEL[s.manual]} ${md(s.day)}` : s.day ? `메일 ${md(s.day)}` : '고객이 작성함') : c.ready ? '보낼 수 있어요' : d === 'itinerary' ? '아직 만들지 않았어요' : '고객 메일 주소가 없어요'}
                                        {s.manual && <Badge small>직접 표시</Badge>}
                                    </span>
                                    <span className="bp-item-a">
                                        {s.manual && <Link disabled={busy} onClick={() => x.onUndoDoc(d)}>되돌리기</Link>}
                                        <Link disabled={d === 'itinerary' && !c.ready} onClick={c.view}>보기</Link>
                                        <Link onClick={c.edit}>{c.hasContent ? '편집' : '만들기'}</Link>
                                        <Link disabled={d === 'itinerary' && !c.ready} onClick={c.copy}>{c.copied ? '복사됨' : '링크 복사'}</Link>
                                        {s.sent && !s.manual && !!x.email && <Link disabled={c.sending} onClick={c.resend}>{c.sending ? '보내는 중' : '다시 보내기'}</Link>}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                    {v.docsLeft.includes('itinerary') && x.templatePicker && <div className="bp-acts">{x.templatePicker}</div>}
                    <div className="bp-acts">{v.docsLeft.length > 0 && !v.ended && <>
                        <Button variant={prime(['papers'])} disabled={busy || !x.email || sendable.length === 0 || x.docs.itinerary.sending || x.docs.contract.sending} onClick={x.onSendDocs}>
                            {x.docs.itinerary.sending || x.docs.contract.sending ? '보내는 중' : sendable.length === 2 ? '메일로 둘 다 보내기' : sendable.length === 1 ? `${DOC_LABEL[sendable[0]]} 메일로 보내기` : '메일로 보내기'}
                        </Button>
                        <Button disabled={busy} onClick={x.onMarkDocs}>직접 보냈어요</Button></>}
                        <Link onClick={x.onCopyNotice}>{x.noticeCopied ? '복사됐어요' : '안내문 복사'}</Link>
                    </div>
                </>)}

                {box('info', v.infoToCheck ? '고객이 새로 작성했어요' : p.infoDone ? (p.submittedAt ? `${step('info').text} 작성` : '작성했어요') : !p.docs.contract.sent ? '서류를 보내면 고객이 작성해요' : v.infoDays ? `계약서를 보낸 지 ${v.infoDays}일, 작성 전이에요` : '고객 작성을 기다려요', <>
                    {p.infoDone && <div className="bp-items">
                        <div className="bp-item"><span className="bp-item-l">여행자</span><span className="bp-item-t">{x.traveler.count}명</span><span className="bp-item-a"><Link onClick={x.onShowInfo}>내용 보기</Link></span></div>
                        <div className="bp-item"><span className="bp-item-l">도착편</span><span className={`bp-item-t${x.traveler.arrival === '미입력' ? ' unset' : ''}`}>{x.traveler.arrival}</span></div>
                        <div className="bp-item"><span className="bp-item-l">출발편</span><span className={`bp-item-t${x.traveler.departure === '미입력' ? ' unset' : ''}`}>{x.traveler.departure}</span></div>
                    </div>}
                    {v.infoToCheck && <div className="bp-acts"><Button variant={prime(['info-check'])} disabled={busy} onClick={x.onCheckInfo}>확인했어요</Button></div>}
                    {!p.infoDone && p.docs.contract.sent && !v.ended && <div className="bp-acts"><Button variant={prime(['info'])} onClick={x.onAskInfo}>{x.askCopied ? '복사됐어요' : '부탁 문구 복사'}</Button></div>}
                </>)}

                {box('prep', v.missing.length === 0 ? '모두 정했어요' : `${total - v.missing.length}/${total}${alertDay ? ` · ${longDay(alertDay)}부터 알려 드려요` : ''}`,
                    <div className="bp-items two">
                        {p.prep.map((it) => (
                            <div key={it.key} className="bp-item">
                                <span className="bp-item-l">{it.label}</span><span className={`bp-item-t${it.value ? '' : ' unset'}`}><span className="bp-cut">{it.value || '미정'}</span></span>
                                <span className="bp-item-a"><Link onClick={() => x.onPrep(it.key)}>{it.value ? '바꾸기' : '정하기'}</Link></span>
                            </div>
                        ))}
                    </div>)}

                {box('rest', p.balancePaid ? `${yen(x.amounts.balance)}${p.balanceDay ? ` · ${longDay(p.balanceDay)} 받음` : ' · 받음'}` : `${yen(x.amounts.balance)} · ${v.ended ? '아직 받은 기록이 없어요' : '현지에서 현금으로'}`,
                    v.ended && (!p.balancePaid || x.onComplete) && <div className="bp-acts">
                        {!p.balancePaid && <Button variant={prime(['rest'])} disabled={busy} onClick={x.onBalance}>잔금 받음</Button>}
                        {x.onComplete && <Button disabled={busy} onClick={x.onComplete}>여행 완료로 바꾸기</Button>}
                    </div>)}
            </section>

            <div className="bp-side">
                <Card title="여행 요약"><div className="bp-info">{x.summary.map((s) => <div key={s.label}><span>{s.label}</span><b>{s.value}</b></div>)}</div></Card>
                <Card title="최근 기록" action={x.log.length > 0 ? <Link onClick={x.onAllLog}>모두 보기</Link> : undefined}>
                    <div className="bp-log">{x.log.length === 0 ? <div><span>아직 기록이 없어요</span></div> : x.log.map((l, i) => <div key={i}><b>{l.text}</b><span>{l.at}</span></div>)}</div>
                </Card>
            </div>
        </div>
    );
};
