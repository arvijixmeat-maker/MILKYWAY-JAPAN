import { useRef, useState, type CSSProperties } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { LINE_URL } from '../common-shell/seed';
import { SIcon } from '../common-shell/ShellIcons';
import { MW_STICKY_TOP } from '../desktop-primitives/mwTokens';
import { MobileShell } from '../mobile/MobileShell';
import { BI } from '../reservation-shared/bookingShared';
import {
    QDateInput, LineMark, QAsk, QCheckRow, QChips, QCrumbs, QField, QFlow, QPeople, QPhoto, QReceipt, QRegionCards, QSection, QSegments, QTip, QTripHead, Req,
} from './QuoteParts';
import {
    CAR_OPTS, CITY_OPTS, EXP_OPTS, FLIGHT_OPTS, FLIGHT_YES, GER_OPTS, Q_PHOTOS, Q_SECTIONS, WHO_OPTS, parseAreas, todayKey, usePrevQuote, useQuoteRequest,
    type QuoteRequest,
} from './quoteSeed';
import { Q_CSS, Q_INPUT, Q_RED, errBorder, scrollToSection, useQGo, useStickyTop } from './quoteUi';
import { BoxButton, SEED } from '../../design-system';

/*
 * /custom-estimate/request — the quote request form (Claude Design Quote / QuoteMobile).
 * Eight sections; the PC keeps a sticky summary on the right, the phone a progress bar at the bottom.
 */

/** Hooks shared by both layouts: form state (areas from ?area=), the earlier quote and sending. */
function useQuoteForm() {
    const [params] = useSearchParams();
    const q = useQuoteRequest(parseAreas(params.get('area')));
    const prev = usePrevQuote();
    const navigate = useNavigate();
    const send = async () => {
        const saved = await q.submit();
        if (!saved) return;
        navigate('/estimate-complete', { state: saved });
        window.scrollTo(0, 0);
    };
    return { q, prev, send };
}

/* ------------------------------------------------------------------ the eight sections */

function QuoteSections({ q, pc }: { q: QuoteRequest; pc: boolean }) {
    const { f } = q;
    const one = (k: 'who' | 'city' | 'ger' | 'airTicket') => ({ isOn: (v: string) => f[k] === v, onPick: (v: string) => q.set(k, f[k] === v ? '' : v) });
    const grid2: CSSProperties = { display: 'grid', gridTemplateColumns: pc ? '1fr 1fr' : '1fr', gap: pc ? '16px 14px' : 14 };
    const gap24 = <div style={{ height: 24 }} />;
    // Phone / mail format errors show once the field has been left, not while typing.
    const [left, setLeft] = useState<{ phone?: boolean; email?: boolean }>({});
    const phoneErr = q.phoneBad && !!left.phone;
    const emailErr = q.emailBad && !!left.email;
    return (
        <>
            <QSection index={0} done={q.done[0]} pc={pc}>
                <QRegionCards q={q} pc={pc} />
                <QCheckRow
                    on={f.delegate}
                    onToggle={q.toggleDelegate}
                    dashed
                    title="エリア選びを旅行会社にまかせる"
                    sub="ご相談のうえ、日程やお好みに合うエリアをご提案します。"
                    style={{ marginTop: 12 }}
                />
            </QSection>

            <QSection index={1} done={q.done[1]} pc={pc}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: pc ? 14 : 10 }}>
                    <QField label="モンゴル入国日" required>
                        <QDateInput value={f.start} min={todayKey()} onChange={(v) => q.set('start', v)} pad={pc ? 16 : 12} compact={!pc} />
                    </QField>
                    <QField label="帰国日" required>
                        <QDateInput value={f.end} min={f.start || todayKey()} onChange={(v) => q.set('end', v)} pad={pc ? 16 : 12} compact={!pc} bad={q.dateBad} />
                    </QField>
                </div>
                {q.dateBad && <p role="alert" style={{ margin: '8px 0 0', fontSize: 12, color: Q_RED }}>帰国日は入国日以降の日付を選んでください。</p>}
                <QTip>日程が決まっていない場合は、おおよその日付をお選びください。ご要望欄に「日程は相談」とお書きいただければ調整します。</QTip>
            </QSection>

            <QSection index={2} done={q.done[2]} pc={pc}>
                <QPeople q={q} pc={pc} />
            </QSection>

            <QSection index={3} done={q.done[3]} pc={pc}>
                <QAsk required>どなたと行きますか？</QAsk>
                <QChips opts={WHO_OPTS} pc={pc} {...one('who')} />
                {gap24}
                <QAsk note="任意 · 複数選択可">どんな体験をしたいですか？</QAsk>
                <QChips opts={EXP_OPTS} pc={pc} isOn={(v) => f.exp.includes(v)} onPick={q.toggleExp} />
            </QSection>

            <QSection index={4} done={q.done[4]} pc={pc}>
                <QAsk required>市内（ウランバートル）の宿</QAsk>
                <QChips opts={CITY_OPTS} pc={pc} {...one('city')} />
                <QTip>ホテルのグレードは、客室の状態や朝食・館内設備を目安にお選びください。</QTip>
                {gap24}
                <QAsk required note="市内以外のエリアはゲル泊のみです">ツアー先のゲルのグレード</QAsk>
                <QChips opts={GER_OPTS} pc={pc} {...one('ger')} />
                <QTip>高級ゲルは専用または改装済みの設備を優先して手配します。各エリアの実際の設備はお見積書でご確認いただけます。</QTip>
                {gap24}
                <QAsk required>車両</QAsk>
                <div role="radiogroup" aria-label="車両" style={{ display: 'grid', gridTemplateColumns: pc ? 'repeat(3, 1fr)' : '1fr 1fr', gap: 8 }}>
                    {CAR_OPTS.map(([label, sub]) => {
                        const on = f.car === label;
                        return (
                            <button key={label} type="button" role="radio" aria-checked={on} onClick={() => q.set('car', label)} style={{ minHeight: 64, padding: '10px 14px', borderRadius: SEED.radius.medium, border: on ? `1.5px solid ${SEED.color.gray900}` : `1px solid ${SEED.color.gray200}`, background: SEED.color.gray00, fontFamily: 'inherit', textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 2 }}>
                                <span style={{ fontSize: pc ? 14 : 13, fontWeight: 700, color: SEED.color.gray900, lineHeight: 1.35 }}>{label.split('（')[0]}</span>
                                <span style={{ fontSize: 12, color: SEED.color.gray600 }}>{sub}</span>
                            </button>
                        );
                    })}
                </div>
                <QTip>{q.carTip}</QTip>
            </QSection>

            <QSection index={5} done={q.done[5]} pc={pc}>
                <p style={{ margin: '-8px 0 14px', fontSize: 13, lineHeight: 1.6, color: SEED.color.gray600 }}>すでに発券済みの場合は、到着・出発の日時をお知らせください。お見積書と送迎のご案内に反映します。</p>
                <QChips opts={FLIGHT_OPTS} pc {...one('airTicket')} />
                {f.airTicket === FLIGHT_YES && (
                    <>
                        <div style={{ ...grid2, marginTop: 16 }}>
                            <QField label="モンゴル到着日時（IN）" required>
                                <QDateInput time value={f.flightIn} onChange={(v) => q.set('flightIn', v)} />
                            </QField>
                            <QField label="モンゴル出発日時（OUT）" required>
                                <QDateInput time value={f.flightOut} min={f.flightIn || undefined} onChange={(v) => q.set('flightOut', v)} bad={q.flightBad} />
                            </QField>
                        </div>
                        {q.flightBad && <p role="alert" style={{ margin: '8px 0 0', fontSize: 12, color: Q_RED }}>出発日時は到着日時より後にしてください。</p>}
                    </>
                )}
            </QSection>

            <QSection index={6} done={q.done[6]} pc={pc}>
                <div style={grid2}>
                    <QField label="お名前" required>
                        <input type="text" autoComplete="name" placeholder="お名前" value={f.name} onChange={(e) => q.set('name', e.target.value)} style={Q_INPUT} />
                    </QField>
                    <QField label="携帯電話番号" required error={phoneErr ? '数字で入力してください（8桁以上）' : undefined}>
                        <input type="tel" inputMode="tel" autoComplete="tel" placeholder="09012345678（数字のみ）" value={f.phone} onChange={(e) => q.set('phone', e.target.value)} onBlur={() => setLeft((p) => ({ ...p, phone: true }))} style={{ ...Q_INPUT, ...errBorder(phoneErr) }} />
                    </QField>
                    <QField label="メールアドレス" required full error={emailErr ? 'メールアドレスの形式をご確認ください' : undefined}>
                        <input type="email" inputMode="email" autoComplete="email" placeholder="example@email.com" value={f.email} onChange={(e) => q.set('email', e.target.value)} onBlur={() => setLeft((p) => ({ ...p, email: true }))} style={{ ...Q_INPUT, ...errBorder(emailErr) }} />
                    </QField>
                    <QField label="LINE ID" optional full>
                        <input type="text" placeholder="LINEでのご相談をご希望の方はご入力ください" value={f.lineId} onChange={(e) => q.set('lineId', e.target.value)} style={Q_INPUT} />
                    </QField>
                </div>
            </QSection>

            <QSection index={7} done={q.done[7]} pc={pc}>
                <QField label="ご要望" optional>
                    <textarea
                        value={f.memo}
                        maxLength={2000}
                        onChange={(e) => q.set('memo', e.target.value)}
                        placeholder={'例）乗馬体験と星空観察はぜひ入れたいです。\n子ども連れなので、移動時間は短めだとうれしいです。'}
                        style={{ ...Q_INPUT, height: 120, padding: '14px 16px', lineHeight: 1.6, resize: 'vertical' }}
                    />
                </QField>
                <QTip>航空券や旅程表などの資料は、お見積書のご案内後にメール・LINEでお送りいただけます。</QTip>
                <QCheckRow
                    on={f.agree}
                    onToggle={() => q.set('agree', !f.agree)}
                    grey
                    required
                    title="個人情報の取得・利用に同意します。"
                    sub="お名前・連絡先・メールアドレスは、お見積もりのご相談にのみ使用します。"
                    style={{ marginTop: 16 }}
                />
            </QSection>
        </>
    );
}

/** 「以前のお見積もりを見る（11月26日依頼）」 for a signed-in customer with an earlier quote. */
function PrevLink({ prev, small }: { prev: { id: string; date: string } | null; small?: boolean }) {
    const go = useQGo();
    if (!prev) return null;
    const to = `/estimate/${prev.id}`;
    return (
        <a href={to} onClick={(e) => { e.preventDefault(); go(to); }} style={{ marginTop: small ? 14 : 18, display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: small ? 12 : 13, color: SEED.color.gray700, textDecoration: 'underline', textUnderlineOffset: 3 }}>
            以前のお見積もりを見る{prev.date && `（${prev.date}依頼）`}
        </a>
    );
}

/* ------------------------------------------------------------------ PC */

export function QuoteFormDesktop() {
    const { q, prev, send } = useQuoteForm();
    const asideRef = useRef<HTMLElement>(null);
    const asideTop = useStickyTop(asideRef, MW_STICKY_TOP + 24);
    return (
        <main lang="ja" style={{ background: SEED.color.gray50, color: SEED.color.gray900, fontFamily: SEED.font }}>
            <style>{Q_CSS}</style>
            <section style={{ background: SEED.color.gray00, borderBottom: `1px solid ${SEED.color.gray200}` }}>
                <div style={{ maxWidth: 1120, margin: '0 auto', padding: '20px 32px 32px', boxSizing: 'border-box' }}>
                    <QCrumbs trail={[{ label: 'ホーム', to: '/' }, { label: 'オーダーメイド見積もり', to: '/custom-estimate' }, { label: 'お見積もり依頼' }]} />
                    <div style={{ marginTop: 20, display: 'flex', alignItems: 'center', gap: 48 }}>
                        <div style={{ flex: '1 1 auto', minWidth: 0 }}>
                            <span style={{ display: 'inline-flex', height: 26, padding: '0 10px', borderRadius: 9999, border: `1px solid ${SEED.color.gray200}`, fontSize: 12, fontWeight: 700, color: SEED.color.gray700, alignItems: 'center' }}>100%プライベートツアー</span>
                            <h1 style={{ margin: '14px 0 10px', fontSize: 36, fontWeight: 700, lineHeight: 1.3, letterSpacing: -0.5, color: SEED.color.gray900 }}>思いのままに、<br />私たちだけのモンゴル旅行</h1>
                            <p style={{ margin: 0, fontSize: 15, lineHeight: 1.7, color: SEED.color.gray600 }}>人数・日程・行きたい場所をお知らせください。<br />日本語スタッフが24時間以内にオーダーメイドのお見積書を作成し、メール・LINEでお知らせします。</p>
                            <QFlow variant="pcRow" />
                            <PrevLink prev={prev} />
                        </div>
                        <div aria-hidden="true" style={{ flex: '0 0 420px', height: 300, position: 'relative' }}>
                            <span style={{ position: 'absolute', left: 0, top: 0, width: 280, height: 300, borderRadius: SEED.radius.medium, overflow: 'hidden' }}>
                                <QPhoto src={Q_PHOTOS.steppeRide} alt="" h="100%" r={20} eager />
                            </span>
                            <span style={{ position: 'absolute', right: 0, bottom: 0, width: 180, height: 200, borderRadius: SEED.radius.medium, overflow: 'hidden', border: `6px solid ${SEED.color.gray00}`, boxShadow: '0 12px 30px rgba(0,0,0,0.15)' }}>
                                <QPhoto src={Q_PHOTOS.camel} alt="" h="100%" r={12} eager />
                            </span>
                            <span style={{ position: 'absolute', right: 20, top: 24, padding: '10px 14px', borderRadius: SEED.radius.medium, background: SEED.color.gray00, boxShadow: '0 8px 24px rgba(0,0,0,0.12)', display: 'flex', flexDirection: 'column', gap: 2 }}>
                                <span style={{ fontSize: 11, color: SEED.color.gray600 }}>お見積書が届くまで</span>
                                <strong style={{ fontSize: 18, color: SEED.color.mint600 }}>24時間以内</strong>
                            </span>
                        </div>
                    </div>
                </div>
            </section>

            <div style={{ maxWidth: 1120, margin: '0 auto', padding: '32px 32px 96px', boxSizing: 'border-box', display: 'flex', gap: 28, alignItems: 'flex-start' }}>
                <div style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <QuoteSections q={q} pc />
                </div>
                <aside ref={asideRef} aria-label="お見積もり内容" style={{ flex: '0 0 340px', position: 'sticky', top: asideTop, display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {q.ready ? (
                        <>
                            <QReceipt q={q} pc />
                            <BoxButton size="large" fullWidth loading={q.sending} onClick={send} style={{ marginTop: 22 }}>無料でお見積もりを依頼する</BoxButton>
                            {q.error && <p role="alert" style={{ margin: 0, fontSize: 12, lineHeight: 1.5, color: Q_RED }}>{q.error}</p>}
                            <button type="button" onClick={() => scrollToSection(Q_SECTIONS[0].id)} style={{ marginTop: 2, padding: 0, border: 'none', background: 'transparent', fontFamily: 'inherit', fontSize: 12, color: SEED.color.gray600, textDecoration: 'underline', textUnderlineOffset: 3, cursor: 'pointer' }}>内容を修正する</button>
                        </>
                    ) : (
                        <>
                            <div style={{ background: SEED.color.gray00, border: `1px solid ${SEED.color.gray200}`, borderRadius: SEED.radius.medium, overflow: 'hidden', boxShadow: '0 8px 24px rgba(0,0,0,0.05)' }}>
                                <QTripHead q={q} pc />
                                <div style={{ padding: '20px 22px 0' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                        <span style={{ fontSize: 12, color: SEED.color.gray600 }}>入力状況</span>
                                        <span style={{ fontSize: 12, color: SEED.color.gray600 }}><strong style={{ color: SEED.color.gray900 }}>{q.doneCount}</strong> / 8</span>
                                    </div>
                                    <QSegments done={q.done} style={{ marginTop: 8 }} />
                                </div>
                                <div style={{ padding: '20px 22px 22px' }}>
                                    <BoxButton size="large" fullWidth disabled>お見積もりを依頼する</BoxButton>
                                    <p style={{ margin: '8px 0 0', textAlign: 'center', fontSize: 12, lineHeight: 1.5, color: SEED.color.gray600 }}>
                                        未入力:{' '}
                                        {q.leftNames.map((n, i) => (
                                            <span key={n}>
                                                {i > 0 && '、'}
                                                <button type="button" onClick={() => scrollToSection(Q_SECTIONS.find((s) => s.name === n)?.id || '')} style={{ padding: 0, border: 'none', background: 'transparent', fontFamily: 'inherit', fontSize: 12, color: SEED.color.gray700, textDecoration: 'underline', textUnderlineOffset: 2, cursor: 'pointer' }}>{n}</button>
                                            </span>
                                        ))}
                                    </p>
                                </div>
                            </div>
                            <div style={{ padding: '16px 18px', border: `1px solid ${SEED.color.gray200}`, borderRadius: SEED.radius.medium, background: SEED.color.gray00, display: 'flex', alignItems: 'center', gap: 12 }}>
                                <span style={{ flex: '1 1 auto', display: 'flex', flexDirection: 'column', gap: 2 }}>
                                    <span style={{ fontSize: 13, fontWeight: 700, color: SEED.color.gray900 }}>無料 · お気軽に</span>
                                    <span style={{ fontSize: 12, color: SEED.color.gray600 }}>24時間以内に日本語スタッフがご返信します</span>
                                </span>
                                <a href={LINE_URL} target="_blank" rel="noopener noreferrer" style={{ flex: 'none', height: 36, padding: '0 12px 0 8px', border: `1px solid ${SEED.color.gray200}`, borderRadius: 9999, display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: SEED.color.gray900, textDecoration: 'none' }}>
                                    <LineMark size={20} />LINE
                                </a>
                            </div>
                        </>
                    )}
                </aside>
            </div>
        </main>
    );
}

/* ------------------------------------------------------------------ mobile */

const SLIDES = [
    { img: Q_PHOTOS.gerRocks, alt: '岩山のふもとのゲルと草をはむ馬', title: <>思いのままに、<br />私たちだけのモンゴル旅行</>, sub: '100%プライベートのオーダーメイド見積もり' },
    { img: Q_PHOTOS.horseHerd, alt: '草原で草をはむ馬の群れ', title: <>お見積書は24時間以内に<br />メール・LINEでお届けします</>, sub: '日本語スタッフが丁寧にお作りします' },
    { img: Q_PHOTOS.gerRiver, alt: '川辺の草原に立つゲル', title: <>人数・日程・行きたい場所を<br />お知らせください</>, sub: '3分で完了' },
];

/** Swipeable photo hero with an n / 3 counter. */
function HeroCarousel() {
    const [idx, setIdx] = useState(0);
    const ref = useRef<HTMLDivElement>(null);
    const onScroll = () => {
        const el = ref.current;
        if (el) setIdx(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
    };
    return (
        <section aria-label="オーダーメイド見積もりのご紹介" aria-roledescription="カルーセル" style={{ position: 'relative' }}>
            <div ref={ref} className="sh-hscroll" onScroll={onScroll} style={{ display: 'flex', overflowX: 'auto', scrollSnapType: 'x mandatory' }}>
                {SLIDES.map((s, i) => (
                    <div key={s.sub} role="group" aria-roledescription="スライド" aria-label={`${i + 1} / ${SLIDES.length}`} style={{ position: 'relative', flex: '0 0 100%', height: 300, scrollSnapAlign: 'start' }}>
                        <QPhoto src={s.img} alt={s.alt} h="100%" r={0} eager={i === 0} sizes="100vw" />
                        <span aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(0,0,0,0) 35%, rgba(0,0,0,0.62) 100%)' }} />
                        <div style={{ position: 'absolute', left: 20, right: 72, bottom: 22, color: SEED.color.gray00 }}>
                            {i === 0 ? (
                                <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, lineHeight: 1.35, letterSpacing: -0.3, color: SEED.color.gray00, textShadow: '0 1px 6px rgba(0,0,0,0.25)' }}>{s.title}</h1>
                            ) : (
                                <p style={{ margin: 0, fontSize: 22, fontWeight: 700, lineHeight: 1.35, letterSpacing: -0.3, color: SEED.color.gray00, textShadow: '0 1px 6px rgba(0,0,0,0.25)' }}>{s.title}</p>
                            )}
                            <p style={{ margin: '6px 0 0', fontSize: 14, color: 'rgba(255,255,255,0.85)' }}>{s.sub}</p>
                        </div>
                    </div>
                ))}
            </div>
            <span aria-hidden="true" style={{ position: 'absolute', right: 16, bottom: 22, height: 24, padding: '0 10px', borderRadius: 9999, background: 'rgba(0,0,0,0.45)', color: SEED.color.gray00, fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4, fontVariantNumeric: 'tabular-nums' }}>
                <strong>{idx + 1}</strong>
                <span style={{ opacity: 0.7 }}>/ {SLIDES.length}</span>
            </span>
        </section>
    );
}

function BottomBarQuote({ q, onSend }: { q: QuoteRequest; onSend: () => void }) {
    const next = q.firstLeft >= 0 ? Q_SECTIONS[q.firstLeft] : null;
    const enabled = q.ready && !q.sending;
    return (
        <div style={{ position: 'sticky', bottom: 0, zIndex: 30, background: SEED.color.gray00, borderTop: `1px solid ${SEED.color.gray200}`, padding: '0 16px calc(12px + env(safe-area-inset-bottom))' }}>
            <QSegments done={q.done} h={3} gap={2} round={false} style={{ margin: '0 -16px' }} />
            <div style={{ height: 40, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                {next ? (
                    <button type="button" onClick={() => scrollToSection(next.id)} style={{ minWidth: 0, padding: 0, border: 'none', background: 'transparent', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, color: SEED.color.gray700, whiteSpace: 'nowrap', cursor: 'pointer' }}>
                        <strong style={{ color: SEED.color.gray900 }}>{next.name}</strong>からご入力ください
                        <SIcon d={BI.next} size={14} width={2} />
                    </button>
                ) : (
                    <span style={{ fontSize: 13, fontWeight: 700, color: SEED.color.gray900 }}>すべての項目を入力しました</span>
                )}
                <span style={{ flex: 'none', fontSize: 12, color: SEED.color.gray500 }}><strong style={{ color: SEED.color.gray900 }}>{q.doneCount}</strong>/8 完了</span>
            </div>
            {q.error && <p role="alert" style={{ margin: '0 0 8px', fontSize: 12, lineHeight: 1.5, color: Q_RED }}>{q.error}</p>}
            <div style={{ display: 'flex', gap: 8 }}>
                <a href={LINE_URL} target="_blank" rel="noopener noreferrer" aria-label="LINEで相談" style={{ flex: 'none', width: 56, height: 56, borderRadius: SEED.radius.medium, border: `1px solid ${SEED.color.gray200}`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <LineMark size={24} />
                </a>
                <BoxButton size="large" disabled={!enabled} loading={q.sending} onClick={onSend} style={{ flex: '1 1 auto', minWidth: 0 }}>
                    {q.ready ? '無料でお見積もりを依頼する' : 'お見積もりを依頼する'}
                </BoxButton>
            </div>
        </div>
    );
}

export function QuoteFormMobile() {
    const { q, prev, send } = useQuoteForm();
    return (
        <MobileShell title="お見積もり依頼" footer={false} bottomBar={<BottomBarQuote q={q} onSend={send} />}>
            <div lang="ja" style={{ background: SEED.color.gray00, color: SEED.color.gray900 }}>
                <HeroCarousel />
                <section style={{ padding: '20px 20px 24px', borderBottom: `8px solid ${SEED.color.gray50}` }}>
                    <QFlow variant="mCards" />
                    <PrevLink prev={prev} small />
                </section>
                <QuoteSections q={q} pc={false} />
                <section aria-label={q.ready ? 'お見積もり依頼フォーム' : '入力状況'} style={{ padding: q.ready ? '24px 20px 40px' : '24px 20px 32px', background: SEED.color.gray50 }}>
                    {q.ready ? (
                        <QReceipt q={q} pc={false} />
                    ) : (
                        <div style={{ background: SEED.color.gray00, border: `1px solid ${SEED.color.gray200}`, borderRadius: SEED.radius.medium, padding: '18px 18px 16px' }}>
                            <QTripHead q={q} pc={false} />
                        </div>
                    )}
                    <p style={{ margin: q.ready ? '24px 0 0' : '14px 0 0', fontSize: 12, lineHeight: 1.6, color: SEED.color.gray600 }}>
                        <Req /> は必須項目です。お見積もりは無料です。
                    </p>
                </section>
            </div>
        </MobileShell>
    );
}
