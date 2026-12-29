import React from 'react';
import type { Item } from './view';

export const GuideView: React.FC<{ v: Item; rootRef: React.Ref<HTMLDivElement> }> = ({ v, rootRef }) => (
    <div className="sg-gd" ref={rootRef} lang={v.lang} style={{ position: 'relative', display: 'flex', flexDirection: 'column', height: '100dvh', maxWidth: '480px', margin: '0 auto', background: '#fff', color: '#212124', fontFamily: 'var(--ss-font)', fontSize: '15px', lineHeight: 1.5, letterSpacing: '-0.01em', overflow: 'hidden' }}>
        {!!v.notice && <div style={{ flex: 'none', padding: '6px 20px', background: '#212124', color: '#fff', fontSize: '13px' }}>{v.notice}</div>}
        {!!v.isStart && (
            <>
                <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: '0' }}>
                    <div style={{ flex: 1, minHeight: '0', padding: '24px 20px', overflowY: 'auto' }}>
                        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                            <button type="button" onClick={v.swapLang} style={{ minWidth: '44px', height: '40px', padding: '0 14px', border: '1px solid #dcdee3', borderRadius: '99px', background: '#fff', fontSize: '13px', fontWeight: 700 }}>{v.otherLang}</button>
                        </div>
                        <h1 style={{ margin: '12px 0 0', fontSize: '30px', lineHeight: 1.3, letterSpacing: '-0.02em' }}>
                            {v.t.hello}
                            <br />
                            {v.guideName}
                            {v.t.san}
                        </h1>
                        <div style={{ marginTop: '22px', padding: '18px 0', borderTop: '2px solid #212124', borderBottom: '1px solid #eaebee' }}>
                            <b lang="ja" style={{ fontSize: '18px' }}>{v.tourName}</b>
                            <div className="sg-num" style={{ marginTop: '4px', fontSize: '16px', fontWeight: 700 }}>{v.span}</div>
                            <div style={{ color: '#4d5159' }}>{v.t.lead}{' · '}{v.t.pax}</div>
                        </div>
                        <h2 style={{ margin: '26px 0 4px', fontSize: '18px' }}>{v.t.before}</h2>
                        {(v.checks || []).map((c: Item, cI: number) => (
                            <React.Fragment key={c.key ?? cI}>
                                <div style={{ borderBottom: '1px solid #eaebee' }}>
                                    <button type="button" onClick={c.toggle} aria-expanded={c.open} style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', minHeight: '64px', padding: '8px 0', border: '0', background: 'transparent', textAlign: 'left' }}>
                                        <span aria-hidden="true" className="sg-num" style={{ display: 'grid', placeItems: 'center', flex: 'none', width: '28px', height: '28px', borderRadius: '50%', background: c.bg, color: c.ink, fontSize: '13px', fontWeight: 700 }}>{c.mark}</span>
                                        <b style={{ flex: 1, fontSize: '16px' }}>{c.name}</b>
                                        <span style={{ fontSize: '13px', color: '#5b6068' }}>{c.state}</span>
                                    </button>
                                    {!!c.open && (
                                        <>
                                            <div lang="ja" style={{ padding: '0 0 16px 40px' }}>
                                                {(c.lines || []).map((l: Item, lI: number) => (
                                                    <React.Fragment key={l.key ?? lI}>
                                                        <p style={{ margin: '0 0 8px', fontSize: '14px', color: '#393a40' }}>{l}</p>
                                                    </React.Fragment>
                                                ))}
                                            </div>
                                        </>
                                    )}
                                </div>
                            </React.Fragment>
                        ))}
                    </div>
                    <div style={{ flex: 'none', display: 'grid', padding: '12px 20px 20px', borderTop: '1px solid #eaebee' }}>
                        <button type="button" onClick={v.start} aria-disabled={v.startOff} style={{ height: '56px', border: '0', borderRadius: '12px', background: v.startBg, color: v.startInk, fontSize: '17px', fontWeight: 700 }}>{v.startText}</button>
                    </div>
                </div>
            </>
        )}
        {!!v.isApp && (
            <>
                <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: '0' }}>
                    <header style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: '8px', minHeight: '60px', padding: '4px 12px 4px 20px' }}>
                        <div style={{ flex: 1, minWidth: '0' }}>
                            <b lang="ja" style={{ display: 'block', fontSize: '15px', lineHeight: 1.35 }}>{v.tourName}</b>
                            <span style={{ fontSize: '13px', color: '#5b6068' }}>{v.t.lead}{' · '}{v.t.pax}</span>
                        </div>
                        <button type="button" onClick={v.swapLang} style={{ minWidth: '44px', height: '44px', padding: '0 12px', border: '0', borderRadius: '10px', background: 'transparent', fontSize: '13px', fontWeight: 700, color: '#4d5159' }}>{v.otherLang}</button>
                        <button type="button" onClick={v.openCall} aria-label={v.t.call} style={{ display: 'grid', placeItems: 'center', width: '44px', height: '44px', border: '0', borderRadius: '50%', background: '#f2f3f6' }}>
                            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M5 3h4l2 5-2.500 1.500a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z" />
                            </svg>
                        </button>
                    </header>
                    {!!v.isDay && (
                        <>
                            <main style={{ flex: 1, minHeight: '0', padding: '20px 16px 28px', borderTop: '1px solid #eaebee', background: '#F7F8FA', overflowY: 'auto' }}>
                                <h2 style={{ margin: '0 0 8px', fontSize: '15px', color: '#4d5159' }}>{v.t.flight}</h2>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                                    {(v.flights || []).map((x: Item, xI: number) => (
                                        <React.Fragment key={x.key ?? xI}>
                                            <div style={{ padding: '14px 16px', border: '1px solid #eaebee', borderRadius: '12px', background: '#fff' }}>
                                                <div style={{ fontSize: '13px', fontWeight: 700, color: '#5b6068' }}>{x.k}</div>
                                                <b className="sg-num" style={{ display: 'block', fontSize: '28px', lineHeight: 1.25 }}>{x.time}</b>
                                                <span className="sg-num" style={{ fontSize: '14px' }}>{x.sub}</span>
                                            </div>
                                        </React.Fragment>
                                    ))}
                                </div>
                                <div style={{ marginTop: '10px', padding: '4px 16px', border: '1px solid #eaebee', borderRadius: '12px', background: '#fff' }}>
                                    {(v.facts || []).map((x: Item, xI: number) => (
                                        <React.Fragment key={x.key ?? xI}>
                                            <div style={{ display: 'grid', gridTemplateColumns: '84px minmax(0, 1fr)', gap: '12px', alignItems: 'center', minHeight: '48px', borderTop: x.line }}>
                                                <span style={{ fontSize: '14px', color: '#5b6068' }}>{x.k}</span>
                                                <span lang="ja" style={{ fontSize: '15px' }}>{x.v}</span>
                                            </div>
                                        </React.Fragment>
                                    ))}
                                </div>
                                <h2 style={{ margin: '26px 0 8px', fontSize: '15px', color: '#4d5159' }}>{v.t.plan}</h2>
                                <div style={{ border: '1px solid #eaebee', borderRadius: '12px', background: '#fff', overflow: 'clip' }}>
                                    {(v.daysL || []).map((d: Item, dI: number) => (
                                        <React.Fragment key={d.key ?? dI}>
                                            <section style={{ borderTop: d.top }}>
                                                <button type="button" onClick={d.toggle} aria-expanded={d.open} style={{ display: 'grid', gridTemplateColumns: '76px minmax(0, 1fr) 20px', gap: '12px', alignItems: 'center', width: '100%', minHeight: '80px', padding: '12px 16px', border: '0', background: 'transparent', textAlign: 'left', color: d.ink }}>
                                                    <span>
                                                        <b className="sg-num" style={{ display: 'block', fontSize: '21px', lineHeight: 1.2 }}>{d.date}</b>
                                                        <span style={{ fontSize: '13px', color: '#5b6068', whiteSpace: 'nowrap' }}>{d.wk}</span>
                                                    </span>
                                                    <span style={{ minWidth: '0' }}>
                                                        {!!d.today && (
                                                            <>
                                                                <span style={{ display: 'inline-block', marginBottom: '4px', padding: '2px 10px', borderRadius: '99px', background: '#36D1A7', color: '#032B25', fontSize: '13px', fontWeight: 700 }}>{v.t.today}</span>
                                                                <br />
                                                            </>
                                                        )}
                                                        <b lang="ja" style={{ fontSize: '17px', lineHeight: 1.35 }}>{d.title}</b>
                                                        {!!d.stay && (
                                                            <>
                                                                <span style={{ display: 'block', marginTop: '2px', fontSize: '14px', color: '#5b6068' }}>{v.t.stay1}{' '}{d.stay}</span>
                                                            </>
                                                        )}
                                                    </span>
                                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6d717a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: d.turn }}><path d="M6 9l6 6 6-6" /></svg>
                                                </button>
                                                {!!d.open && (
                                                    <>
                                                        <div style={{ padding: '6px 16px 0', borderTop: '1px solid #eaebee' }}>
                                                            <div style={{ paddingTop: '14px' }}>
                                                                {(d.line || []).map((s: Item, sI: number) => (
                                                                    <React.Fragment key={s.key ?? sI}>
                                                                        <div style={{ display: 'grid', gridTemplateColumns: '50px 16px minmax(0, 1fr)', gap: '10px' }}>
                                                                            <b className="sg-num" style={{ paddingTop: '2px', fontSize: '15px', color: s.ink }}>{s.time}</b>
                                                                            <span aria-hidden="true" style={{ position: 'relative', display: 'block' }}>
                                                                                <span style={{ position: 'absolute', top: '12px', bottom: '-8px', left: '7px', width: '2px', background: s.rail }} />
                                                                                <span style={{ position: 'absolute', top: '4px', left: '2px', boxSizing: 'border-box', width: '12px', height: '12px', border: `2px solid ${s.ring}`, borderRadius: '50%', background: s.fill }} />
                                                                            </span>
                                                                            <div style={{ minWidth: '0', paddingBottom: '28px' }}>
                                                                                <div lang="ja" style={{ fontSize: '17px', fontWeight: 700, lineHeight: 1.4, color: s.ink }}>{s.title}</div>
                                                                                {!!s.now && (
                                                                                    <>
                                                                                        <div style={{ marginTop: '2px', fontSize: '13px', fontWeight: 700, color: '#067661' }}>{v.t.nextUp}</div>
                                                                                    </>
                                                                                )}
                                                                                {!!s.rule && (
                                                                                    <>
                                                                                        <div lang="ja" style={{ fontSize: '13px', color: '#4d5159' }}>{s.rule}</div>
                                                                                    </>
                                                                                )}
                                                                                {!!s.stay && (
                                                                                    <>
                                                                                        <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                                                                                            <button type="button" onClick={s.call} style={{ minHeight: '44px', padding: '0 18px', border: '1px solid #dcdee3', borderRadius: '10px', background: '#fff', fontSize: '14px', fontWeight: 700 }}>{v.t.phone}</button>
                                                                                            <a href={s.map} target="_blank" rel="noopener" style={{ display: 'grid', placeItems: 'center', minHeight: '42px', padding: '0 18px', border: '1px solid #dcdee3', borderRadius: '10px', color: '#212124', fontSize: '14px', fontWeight: 700, textDecoration: 'none' }}>{v.t.map}</a>
                                                                                        </div>
                                                                                    </>
                                                                                )}
                                                                            </div>
                                                                        </div>
                                                                    </React.Fragment>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    </>
                                                )}
                                            </section>
                                        </React.Fragment>
                                    ))}
                                </div>
                            </main>
                        </>
                    )}
                    {!!v.isPay && !!v.noDue && (
                        <main style={{ flex: 1, minHeight: '0', padding: '32px 20px', borderTop: '1px solid #eaebee', overflowY: 'auto' }}>
                            <h1 style={{ margin: '0', fontSize: '22px', lineHeight: 1.35 }}>{v.x.noDueH}</h1>
                            <p style={{ margin: '8px 0 0', color: '#4d5159' }}>{v.x.noDueD}</p>
                        </main>
                    )}
                    {!!v.isPay && !v.noDue && (
                        <>
                            <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: '0' }}>
                                <main style={{ flex: 1, minHeight: '0', padding: '14px 20px 24px', overflowY: 'auto' }}>
                                    {!!v.notGot && (
                                        <>
                                            <h1 style={{ margin: '0', fontSize: '22px', lineHeight: 1.35 }}>{v.t.payH}</h1>
                                            <div className="sg-num" style={{ marginTop: '14px', fontSize: '52px', fontWeight: 700, lineHeight: 1.15, letterSpacing: '-0.03em' }}>{v.payAmt}</div>
                                            <div style={{ marginTop: '4px', color: '#4d5159' }}>
                                                {v.t.lead}
                                                {' · '}
                                                {v.t.pax}
                                                {' · '}
                                                {v.t.cashYen}
                                            </div>
                                            {!!v.partT && <div style={{ marginTop: '4px', color: '#B0303B', fontWeight: 700 }}>{v.partT}</div>}
                                            <ol style={{ margin: '28px 0 0', padding: '0', borderTop: '2px solid #212124', listStyle: 'none' }}>
                                                {(v.how || []).map((x: Item, xI: number) => (
                                                    <React.Fragment key={x.key ?? xI}>
                                                        <li style={{ display: 'flex', alignItems: 'center', gap: '14px', minHeight: '64px', borderBottom: '1px solid #eaebee' }}>
                                                            <span className="sg-num" aria-hidden="true" style={{ display: 'grid', placeItems: 'center', flex: 'none', width: '30px', height: '30px', borderRadius: '50%', background: '#212124', color: '#fff', fontSize: '14px', fontWeight: 700 }}>{x.n}</span>
                                                            <span style={{ fontSize: '16px' }}>{x.text}</span>
                                                        </li>
                                                    </React.Fragment>
                                                ))}
                                            </ol>
                                        </>
                                    )}
                                    {!!v.got && (
                                        <>
                                            <div style={{ display: 'grid', placeItems: 'center', width: '56px', height: '56px', marginTop: '6px', borderRadius: '50%', background: '#36D1A7', color: '#032B25' }}>
                                                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500" /></svg>
                                            </div>
                                            <h1 style={{ margin: '16px 0 0', fontSize: '22px', lineHeight: 1.35 }}>{v.t.gotH}</h1>
                                            <div className="sg-num" style={{ marginTop: '6px', fontSize: '44px', fontWeight: 700, lineHeight: 1.15, letterSpacing: '-0.03em' }}>{v.gotAmt}</div>
                                            <div style={{ marginTop: '24px', borderTop: '2px solid #212124' }}>
                                                {(v.gotRows || []).map((x: Item, xI: number) => (
                                                    <React.Fragment key={x.key ?? xI}>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', minHeight: '52px', borderBottom: '1px solid #eaebee' }}>
                                                            <span style={{ color: '#4d5159' }}>{x.k}</span>
                                                            <b className="sg-num" style={{ fontSize: '16px', textAlign: 'right' }}>{x.v}</b>
                                                        </div>
                                                    </React.Fragment>
                                                ))}
                                            </div>
                                            {!!v.hasSig && (
                                                <>
                                                    <div role="img" aria-label={v.t.sigL} style={{ height: '110px', marginTop: '16px', border: '1px solid #dcdee3', borderRadius: '12px', background: `${v.sigBg} center / contain no-repeat` }} />
                                                </>
                                            )}
                                            {!!v.unsigned && (
                                                <>
                                                    <button type="button" onClick={v.openSign} style={{ width: '100%', minHeight: '52px', marginTop: '16px', border: '1px solid #212124', borderRadius: '12px', background: '#fff', fontSize: '16px', fontWeight: 700 }}>{v.t.signLater}</button>
                                                </>
                                            )}
                                            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0 12px', marginTop: '16px', padding: '14px 16px 6px', borderRadius: '12px', background: '#f2f3f6' }}>
                                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none' }}><path d="M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4" /></svg>
                                                <span style={{ flex: 1, minWidth: '0', fontSize: '14px', lineHeight: 1.45 }}>{v.t.locked}</span>
                                                <button type="button" onClick={v.openCall} style={{ flex: '1 0 100%', minHeight: '44px', padding: '0 0 0 32px', border: '0', background: 'transparent', color: '#067661', fontSize: '15px', fontWeight: 700, textAlign: 'left' }}>{v.t.office}</button>
                                            </div>
                                        </>
                                    )}
                                </main>
                                {!!v.notGot && (
                                    <>
                                        <div style={{ flex: 'none', display: 'grid', gap: '4px', padding: '12px 20px 10px', borderTop: '1px solid #eaebee' }}>
                                            <button type="button" onClick={v.openSign} style={{ minHeight: '58px', border: '0', borderRadius: '12px', background: '#36D1A7', color: '#032B25', fontSize: '18px', fontWeight: 700 }}>{v.t.getSign}</button>
                                            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0 20px' }}>
                                                <button type="button" onClick={v.noSign} style={{ minHeight: '44px', border: '0', background: 'transparent', fontSize: '14px', fontWeight: 700, color: '#4d5159', textDecoration: 'underline', textUnderlineOffset: '3px' }}>{v.t.noSign}</button>
                                                <button type="button" onClick={v.otherYen} style={{ minHeight: '44px', border: '0', background: 'transparent', fontSize: '14px', fontWeight: 700, color: '#4d5159', textDecoration: 'underline', textUnderlineOffset: '3px' }}>{v.x.otherYen}</button>
                                            </div>
                                        </div>
                                    </>
                                )}
                            </div>
                        </>
                    )}
                    {!!v.preparing && (v.isAsk || v.isAll) && (
                        <main style={{ flex: 1, minHeight: '0', padding: '32px 20px', borderTop: '1px solid #eaebee', overflowY: 'auto' }}>
                            <h1 style={{ margin: '0', fontSize: '22px', lineHeight: 1.35 }}>{v.x.prepH}</h1>
                            <p style={{ margin: '8px 0 0', color: '#4d5159' }}>{v.x.prepD}</p>
                        </main>
                    )}
                    {!!v.isAsk && !v.preparing && (
                        <>
                            <main style={{ flex: 1, minHeight: '0', padding: '10px 20px 28px', overflowY: 'auto' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minHeight: '48px' }}>
                                    <div style={{ flex: 1, minWidth: '0' }}>
                                        {!!v.ready && (
                                            <>
                                                <span style={{ fontSize: '14px', color: '#4d5159' }}>{v.leftL}</span>
                                                <b className="sg-num" style={{ display: 'block', fontSize: '22px', lineHeight: 1.25, color: v.leftInk }}>{v.left}</b>
                                            </>
                                        )}
                                    </div>
                                    <button type="button" onClick={v.openAll} style={{ flex: 'none', minHeight: '44px', padding: '0 16px', border: '1px solid #dcdee3', borderRadius: '99px', background: '#fff', fontSize: '14px', fontWeight: 700 }}>{v.t.seeAll}</button>
                                </div>
                                {!!v.askText && (
                                    <section role="alert" style={{ marginTop: '12px', padding: '14px 16px', border: '1px solid #C93B45', borderRadius: '12px' }}>
                                        <b style={{ color: '#B0303B' }}>{v.x.askH}</b>
                                        <div style={{ marginTop: '4px', whiteSpace: 'pre-wrap' }}>{v.askText}</div>
                                    </section>
                                )}
                                {!!v.notGot && (
                                    <>
                                        <button type="button" onClick={v.goPay} style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', minHeight: '60px', marginTop: '12px', padding: '10px 16px', border: '1px solid #C93B45', borderRadius: '12px', background: '#fff', textAlign: 'left' }}>
                                            <span style={{ flex: 1, minWidth: '0', fontSize: '15px', fontWeight: 700 }}>{v.t.notYet}</span>
                                            <span style={{ flex: 'none', fontSize: '15px', fontWeight: 700, color: '#067661' }}>{v.t.goTake}</span>
                                        </button>
                                    </>
                                )}
                                <input className="sg-cam" type="file" accept="image/*" capture="environment" tabIndex={-1} aria-hidden="true" onChange={v.camGot} style={{ position: 'absolute', width: '1px', height: '1px', opacity: 0, pointerEvents: 'none' }} />
                                {!!v.hasRc && (
                                    <>
                                        <section aria-live="polite" style={{ marginTop: '22px', padding: '20px', border: '2px solid #212124', borderRadius: '18px' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px' }}>
                                                <span aria-hidden="true" style={{ color: '#067661', fontWeight: 700 }}>✓</span>
                                                <span style={{ flex: 1, minWidth: '0' }}>{v.rc.name}</span>
                                                <b className="sg-num">{v.rc.amount}</b>
                                            </div>
                                            <h1 style={{ margin: '18px 0 0', fontSize: '24px', lineHeight: 1.3 }}>{v.t.rcAsk}</h1>
                                            <button type="button" onClick={v.rc.shoot} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', width: '100%', minHeight: '64px', marginTop: '18px', border: '0', borderRadius: '12px', background: '#36D1A7', color: '#032B25', fontSize: '19px', fontWeight: 700 }}>
                                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                    <path d="M4 8h3l2-3h6l2 3h3v11H4zM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z" />
                                                </svg>
                                                <span>{v.t.shoot}</span>
                                            </button>
                                            <button type="button" onClick={v.rc.none} style={{ width: '100%', minHeight: '54px', marginTop: '8px', border: '1px solid #b0b3ba', borderRadius: '12px', background: '#fff', fontSize: '16px', fontWeight: 700 }}>{v.t.noRc}</button>
                                        </section>
                                    </>
                                )}
                                {!!v.hasQ && (
                                    <>
                                        <h1 style={{ margin: '22px 0 12px', fontSize: '20px' }}>{v.qLeft}</h1>
                                        <section aria-live="polite" style={{ padding: '20px', border: '2px solid #212124', borderRadius: '18px' }}>
                                            <div className="sg-num" style={{ fontSize: '14px', color: '#4d5159' }}>{v.q.when}</div>
                                            <div style={{ marginTop: '8px', fontSize: '22px', fontWeight: 700, lineHeight: 1.3 }}>{v.q.name}</div>
                                            <div className="sg-num" style={{ marginTop: '4px', fontSize: '42px', fontWeight: 700, lineHeight: 1.2, letterSpacing: '-0.02em' }}>{v.q.amount}</div>
                                            <div style={{ marginTop: '2px', fontSize: '18px' }}>{v.t.ask}</div>
                                            <button type="button" onClick={v.q.yes} style={{ width: '100%', minHeight: '60px', marginTop: '18px', border: '0', borderRadius: '12px', background: '#36D1A7', color: '#032B25', fontSize: '19px', fontWeight: 700 }}>
                                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
                                                    {!!v.q.cam && (
                                                        <>
                                                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                                <path d="M4 8h3l2-3h6l2 3h3v11H4zM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z" />
                                                            </svg>
                                                        </>
                                                    )}
                                                    <span>{v.t.yes}</span>
                                                </span>
                                            </button>
                                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '8px' }}>
                                                <button type="button" onClick={v.q.other} style={{ minHeight: '52px', padding: '4px 8px', border: '1px solid #b0b3ba', borderRadius: '12px', background: '#fff', fontSize: '15px', fontWeight: 700, lineHeight: 1.25 }}>{v.t.otherAmt}</button>
                                                <button type="button" onClick={v.q.none} style={{ minHeight: '52px', padding: '4px 8px', border: '1px solid #b0b3ba', borderRadius: '12px', background: '#fff', fontSize: '15px', fontWeight: 700, lineHeight: 1.25 }}>{v.t.zero}</button>
                                            </div>
                                        </section>
                                        {!!v.canSkip && (
                                            <>
                                                <button type="button" onClick={v.q.later} style={{ display: 'block', minHeight: '48px', margin: '6px auto 0', padding: '0 16px', border: '0', background: 'transparent', fontSize: '15px', fontWeight: 700, color: '#4d5159', textDecoration: 'underline', textUnderlineOffset: '3px' }}>{v.t.later}</button>
                                            </>
                                        )}
                                    </>
                                )}
                                {!!v.noQ && (
                                    <>
                                        <div style={{ marginTop: '20px', padding: '26px 20px', borderRadius: '18px', background: '#ECFDF7' }}>
                                            <div style={{ display: 'grid', placeItems: 'center', width: '52px', height: '52px', borderRadius: '50%', background: '#36D1A7', color: '#032B25' }}>
                                                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500" /></svg>
                                            </div>
                                            <h1 style={{ margin: '14px 0 0', fontSize: '23px', lineHeight: 1.3 }}>{v.endT}</h1>
                                            <div style={{ marginTop: '10px', color: '#4d5159' }}>{v.endK}</div>
                                            <div className="sg-num" style={{ fontSize: '34px', fontWeight: 700, lineHeight: 1.2, letterSpacing: '-0.02em' }}>{v.endV}</div>
                                        </div>
                                        {!!v.canSend && (
                                            <>
                                                <button type="button" onClick={v.toReview} style={{ width: '100%', minHeight: '60px', marginTop: '14px', border: '0', borderRadius: '12px', background: v.subBg, color: v.subInk, fontSize: '18px', fontWeight: 700 }}>{v.subText}</button>
                                            </>
                                        )}
                                    </>
                                )}
                                {!!v.hasDone && (
                                    <>
                                        <h2 style={{ margin: '26px 0 4px', fontSize: '15px', color: '#4d5159' }}>{v.t.doneToday}</h2>
                                        {(v.doneL || []).map((r: Item, rI: number) => (
                                            <React.Fragment key={r.key ?? rI}>
                                                <button type="button" onClick={r.edit} style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%', minHeight: '54px', padding: '6px 0', border: '0', borderBottom: '1px solid #eaebee', background: 'transparent', textAlign: 'left' }}>
                                                    <span aria-hidden="true" style={{ color: '#067661', fontWeight: 700 }}>✓</span>
                                                    <span style={{ flex: 1, minWidth: '0', fontSize: '15px' }}>{r.name}</span>
                                                    {!!r.pics && (
                                                        <>
                                                            <span role="img" aria-label={r.picsL} style={{ display: 'flex', color: '#067661' }}>
                                                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                                    <path d="M4 8h3l2-3h6l2 3h3v11H4zM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z" />
                                                                </svg>
                                                            </span>
                                                        </>
                                                    )}
                                                    {!!r.noRc && (
                                                        <>
                                                            <span style={{ fontSize: '13px', color: '#5b6068' }}>{v.t.noRcS}</span>
                                                        </>
                                                    )}
                                                    <b className="sg-num" style={{ fontSize: '15px' }}>{r.amount}</b>
                                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6d717a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
                                                </button>
                                            </React.Fragment>
                                        ))}
                                    </>
                                )}
                                {!v.sent && <button type="button" onClick={v.openAdd} style={{ width: '100%', minHeight: '52px', marginTop: '20px', border: '1px solid #212124', borderRadius: '12px', background: '#fff', fontSize: '16px', fontWeight: 700 }}>{'+ '}{v.t.addCost}</button>}
                            </main>
                        </>
                    )}
                    {!!v.isAll && !v.preparing && (
                        <>
                            <main style={{ flex: 1, minHeight: '0', padding: '6px 20px 28px', overflowY: 'auto' }}>
                                <button type="button" onClick={v.closeAll} style={{ display: 'flex', alignItems: 'center', gap: '6px', minHeight: '48px', padding: '0 12px 0 0', border: '0', background: 'transparent', fontSize: '17px', fontWeight: 700 }}>
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
                                    <span>{v.t.allCosts}</span>
                                </button>
                                {!!v.askText && (
                                    <section role="alert" style={{ marginTop: '12px', padding: '14px 16px', border: '1px solid #C93B45', borderRadius: '12px' }}>
                                        <b style={{ color: '#B0303B' }}>{v.x.askH}</b>
                                        <div style={{ marginTop: '4px', whiteSpace: 'pre-wrap' }}>{v.askText}</div>
                                    </section>
                                )}
                                {!!v.ready && (
                                    <>
                                        <div style={{ display: 'grid', gap: '8px', marginTop: '8px' }}>
                                            <div>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px' }}><span>{v.t.got}</span><b className="sg-num" style={{ fontSize: '18px' }}>{v.cash}</b></div>
                                                {!!v.cashCalc && (
                                                    <>
                                                        <div className="sg-num" style={{ textAlign: 'right', fontSize: '13px', color: '#5b6068' }}>{v.cashCalc}</div>
                                                    </>
                                                )}
                                            </div>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px' }}>
                                                <span>{v.t.spent}</span>
                                                <b className="sg-num" style={{ fontSize: '18px' }}>{'− '}{v.used}</b>
                                            </div>
                                            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: '0 12px', marginTop: '4px', paddingTop: '12px', borderTop: '1px solid #dcdee3' }}>
                                                <b style={{ fontSize: '16px' }}>{v.leftL}</b>
                                                <b className="sg-num" style={{ fontSize: '32px', lineHeight: 1.2, letterSpacing: '-0.02em', color: v.leftInk }}>{v.left}</b>
                                            </div>
                                        </div>
                                    </>
                                )}
                                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '12px', marginTop: '30px', paddingBottom: '10px', borderBottom: '2px solid #212124' }}>
                                    <h2 style={{ margin: '0', fontSize: '18px' }}>{v.t.costs}</h2>
                                    <span style={{ fontSize: '13px', color: '#4d5159' }}>{v.t.planTotal}{' '}<b className="sg-num" style={{ whiteSpace: 'nowrap' }}>{v.plan}</b></span>
                                </div>
                                {(v.groups || []).map((g: Item, gI: number) => (
                                    <React.Fragment key={g.key ?? gI}>
                                        <div style={{ borderBottom: '1px solid #dcdee3' }}>
                                            <button type="button" onClick={g.toggle} aria-expanded={g.open} style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%', minHeight: '64px', padding: '8px 0', border: '0', background: 'transparent', textAlign: 'left' }}>
                                                <span style={{ flex: 1, minWidth: '0' }}>
                                                    <b style={{ fontSize: '16px' }}>{g.name}</b>
                                                    {!!g.today && (
                                                        <>
                                                            <span style={{ marginLeft: '8px', fontSize: '13px', fontWeight: 700, color: '#067661' }}>{v.t.today}</span>
                                                        </>
                                                    )}
                                                    <br />
                                                    <span lang={g.lang} style={{ fontSize: '13px', color: '#5b6068' }}>{g.sub}</span>
                                                </span>
                                                <b className="sg-num" style={{ fontSize: '14px', color: g.ink, whiteSpace: 'nowrap' }}>{g.count}</b>
                                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6d717a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: g.turn }}><path d="M6 9l6 6 6-6" /></svg>
                                            </button>
                                            {(g.rows || []).map((r: Item, rI: number) => (
                                                <React.Fragment key={r.key ?? rI}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minHeight: '62px', borderTop: '1px solid #f2f3f6' }}>
                                                        <button type="button" onClick={r.edit} style={{ flex: 1, minWidth: '0', minHeight: '62px', padding: '8px 0', border: '0', background: 'transparent', textAlign: 'left' }}>
                                                            <b style={{ display: 'block', fontSize: '15px' }}>{r.name}</b>
                                                            <span style={{ fontSize: '13px', color: '#5b6068' }}>
                                                                <b className="sg-num" style={{ fontSize: '15px', color: r.ink, whiteSpace: 'nowrap' }}>{r.amount}</b>
                                                                {' '}
                                                                {r.st}
                                                                {!!r.pics && (
                                                                    <>
                                                                        <span className="sg-num" aria-label={r.picsL} style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', marginLeft: '6px', fontSize: '13px', color: '#067661', verticalAlign: 'middle' }}>
                                                                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                                                <path d="M4 8h3l2-3h6l2 3h3v11H4zM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z" />
                                                                            </svg>
                                                                            {r.pics}
                                                                        </span>
                                                                    </>
                                                                )}
                                                            </span>
                                                        </button>
                                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6d717a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
                                                    </div>
                                                </React.Fragment>
                                            ))}
                                        </div>
                                    </React.Fragment>
                                ))}
                                {!v.sent && <button type="button" onClick={v.openAdd} style={{ width: '100%', minHeight: '52px', marginTop: '20px', border: '1px solid #212124', borderRadius: '12px', background: '#fff', fontSize: '16px', fontWeight: 700 }}>{'+ '}{v.t.addCost}</button>}
                            </main>
                        </>
                    )}
                    {!!v.isInfo && (
                        <>
                            <main style={{ flex: 1, minHeight: '0', padding: '14px 20px 28px', overflowY: 'auto' }}>
                                <h2 style={{ margin: '0', fontSize: '18px' }}>{v.t.wish}</h2>
                                <p lang="ja" style={{ margin: '8px 0 0', padding: '16px', borderRadius: '12px', background: '#ECFDF7', fontSize: '16px' }}>{v.wish}</p>
                                <h2 style={{ margin: '28px 0 0', fontSize: '18px' }}>{v.t.memo}</h2>
                                <p lang="ja" style={{ margin: '6px 0 0', fontSize: '16px' }}>{v.memo}</p>
                                <h2 style={{ margin: '28px 0 8px', fontSize: '18px' }}>{v.t.stays}</h2>
                                <div style={{ borderTop: '2px solid #212124' }}>
                                    {(v.stays || []).map((x: Item, xI: number) => (
                                        <React.Fragment key={x.key ?? xI}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minHeight: '68px', borderBottom: '1px solid #eaebee' }}>
                                                <div style={{ flex: 1, minWidth: '0' }}>
                                                    <b style={{ display: 'block', fontSize: '16px' }}>{x.name}</b>
                                                    <span className="sg-num" style={{ fontSize: '13px', color: '#5b6068' }}>{x.date}</span>
                                                </div>
                                                <button type="button" onClick={x.call} aria-label={x.callL} style={{ minHeight: '44px', padding: '0 14px', border: '1px solid #dcdee3', borderRadius: '10px', background: '#fff', fontSize: '14px', fontWeight: 700 }}>{v.t.phone}</button>
                                                <a href={x.map} target="_blank" rel="noopener" aria-label={x.mapL} style={{ display: 'grid', placeItems: 'center', minHeight: '42px', padding: '0 14px', border: '1px solid #dcdee3', borderRadius: '10px', color: '#212124', fontSize: '14px', fontWeight: 700, textDecoration: 'none' }}>{v.t.map}</a>
                                            </div>
                                        </React.Fragment>
                                    ))}
                                </div>
                                <h2 style={{ margin: '28px 0 8px', fontSize: '18px' }}>{v.t.rules}</h2>
                                <div style={{ borderTop: '2px solid #212124' }}>
                                    {(v.rules || []).map((x: Item, xI: number) => (
                                        <React.Fragment key={x.key ?? xI}>
                                            <div style={{ borderBottom: '1px solid #eaebee' }}>
                                                <button type="button" onClick={x.toggle} aria-expanded={x.open} style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%', minHeight: '56px', padding: '0', border: '0', background: 'transparent', textAlign: 'left' }}>
                                                    <b lang="ja" style={{ flex: 1, fontSize: '16px' }}>{x.name}</b>
                                                    <span className="sg-num" style={{ fontSize: '14px', color: '#5b6068' }}>{x.n}</span>
                                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6d717a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: x.turn }}><path d="M6 9l6 6 6-6" /></svg>
                                                </button>
                                                {!!x.open && (
                                                    <>
                                                        <ul lang="ja" style={{ margin: '0', padding: '0 0 14px 18px' }}>
                                                            {(x.lines || []).map((l: Item, lI: number) => (
                                                                <React.Fragment key={l.key ?? lI}>
                                                                    <li style={{ marginBottom: '8px', fontSize: '14px' }}>{l}</li>
                                                                </React.Fragment>
                                                            ))}
                                                        </ul>
                                                    </>
                                                )}
                                            </div>
                                        </React.Fragment>
                                    ))}
                                </div>
                            </main>
                        </>
                    )}
                    {!!v.strip && (
                        <div role="alert" style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: '12px', minHeight: '52px', padding: '6px 8px 6px 20px', background: v.strip.bg, color: v.strip.ink }}>
                            <span style={{ flex: 1, minWidth: '0', fontSize: '14px' }}>{v.strip.text}</span>
                            {!!v.strip.btn && <button type="button" onClick={v.strip.go} style={{ flex: 'none', minHeight: '44px', padding: '0 12px', border: '0', background: 'transparent', color: 'inherit', fontSize: '15px', fontWeight: 700 }}>{v.strip.btn}</button>}
                        </div>
                    )}
                    {!!v.undo && (
                        <>
                            <div role="status" style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: '12px', minHeight: '52px', padding: '0 8px 0 20px', background: '#ECFDF7' }}>
                                <span style={{ flex: 1, minWidth: '0', fontSize: '14px' }}>{'✓ '}{v.undoT}</span>
                                <button type="button" onClick={v.undoDo} style={{ flex: 'none', minHeight: '44px', padding: '0 12px', border: '0', background: 'transparent', color: '#067661', fontSize: '15px', fontWeight: 700 }}>{v.t.undo}</button>
                            </div>
                        </>
                    )}
                    <nav aria-label={v.t.menu} style={{ flex: 'none', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', height: '64px', borderTop: '1px solid #eaebee', background: '#fff' }}>
                        {(v.tabs || []).map((b: Item, bI: number) => (
                            <React.Fragment key={b.key ?? bI}>
                                <button type="button" onClick={b.go} aria-current={b.cur} style={{ position: 'relative', display: 'grid', placeContent: 'center', justifyItems: 'center', gap: '3px', padding: '0', border: '0', background: 'transparent', color: b.ink, fontSize: '13px', fontWeight: 700 }}>
                                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={b.d} /></svg>
                                    <span>{b.name}</span>
                                    {!!b.dot && (
                                        <>
                                            <span role="img" aria-label={v.t.takeYen} style={{ position: 'absolute', top: '9px', left: '50%', boxSizing: 'border-box', width: '12px', height: '12px', marginLeft: '9px', border: '2px solid #fff', borderRadius: '50%', background: '#C93B45' }} />
                                        </>
                                    )}
                                </button>
                            </React.Fragment>
                        ))}
                    </nav>
                </div>
            </>
        )}
        {!!v.sheet && (
            <>
                <div style={{ position: 'absolute', inset: '0', zIndex: 2, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', background: 'rgba(0,0,0,.5)' }}>
                    <button type="button" onClick={v.close} aria-label={v.t.close} style={{ flex: 1, minHeight: '40px', border: '0', background: 'transparent' }} />
                    <div role="dialog" aria-modal="true" aria-label={v.shTitle} style={{ display: 'flex', flexDirection: 'column', minHeight: '0', maxHeight: '90%', borderRadius: '20px 20px 0 0', background: '#fff' }}>
                        <div style={{ flex: 'none', padding: '24px 20px 14px' }}>
                            <h2 style={{ margin: '0', fontSize: '22px', lineHeight: 1.3 }}>{v.shTitle}</h2>
                            {!!v.shDesc && (
                                <>
                                    <p style={{ margin: '2px 0 0', color: '#5b6068' }}>{v.shDesc}</p>
                                </>
                            )}
                        </div>
                        <div style={{ display: 'grid', gap: '16px', minHeight: '0', padding: '2px 20px 18px', overflowY: 'auto' }}>
                            {!!v.isCall && (
                                <>
                                    <div style={{ borderTop: '2px solid #212124' }}>
                                        {(v.contacts || []).map((x: Item, xI: number) => (
                                            <React.Fragment key={x.key ?? xI}>
                                                <a href={x.href} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', minHeight: '64px', borderBottom: '1px solid #eaebee', color: '#212124', textDecoration: 'none' }}>
                                                    <b style={{ fontSize: '16px' }}>{x.name}</b>
                                                    <span className="sg-num" style={{ color: '#4d5159' }}>{x.sub}</span>
                                                </a>
                                            </React.Fragment>
                                        ))}
                                    </div>
                                </>
                            )}
                            {!!v.isRow && (
                                <>
                                    {!!v.hasPlan && (
                                        <>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px', padding: '14px 0', borderTop: '2px solid #212124', borderBottom: '1px solid #eaebee' }}>
                                                <span>
                                                    {v.t.planned}
                                                    {' '}
                                                    <span className="sg-num" style={{ color: '#4d5159', whiteSpace: 'nowrap' }}>{v.calc}</span>
                                                </span>
                                                <b className="sg-num" style={{ fontSize: '20px' }}>{v.rowPlan}</b>
                                            </div>
                                        </>
                                    )}
                                    <label style={{ display: 'grid', gap: '6px', fontSize: '14px', fontWeight: 700 }}>
                                        <span>{v.t.spent}{' (₮)'}</span>
                                        <input className="sg-num" value={v.amt} onChange={v.onAmt} onFocus={v.selAll} inputMode="numeric" placeholder="0" style={{ boxSizing: 'border-box', width: '100%', height: '64px', padding: '0 16px', border: '1px solid #868b94', borderRadius: '12px', fontSize: '28px', fontWeight: 700 }} />
                                    </label>
                                    {!!v.diffT && (
                                        <>
                                            <div role="status" style={{ color: v.diffInk }}>{v.diffT}</div>
                                        </>
                                    )}
                                    <div>
                                        <div style={{ marginBottom: '8px', fontSize: '14px', fontWeight: 700 }}>{v.t.receipt}</div>
                                        {!!v.noPics && (
                                            <>
                                                <label className="sg-up" style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', minHeight: '56px', border: '1px solid #212124', borderRadius: '12px', fontSize: '16px', fontWeight: 700, cursor: 'pointer' }}>
                                                    <input className="sg-file" type="file" accept="image/*" capture="environment" onChange={v.onPhoto} />
                                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                        <path d="M4 8h3l2-3h6l2 3h3v11H4zM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z" />
                                                    </svg>
                                                    {v.t.photo}
                                                </label>
                                            </>
                                        )}
                                        {!!v.hasPics && (
                                            <>
                                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px' }}>
                                                    {(v.pics || []).map((p: Item, pI: number) => (
                                                        <React.Fragment key={p.key ?? pI}>
                                                            <div style={{ position: 'relative', width: '92px', height: '112px' }}>
                                                                <button type="button" onClick={p.show} aria-label={p.showL} style={{ display: 'block', width: '92px', height: '112px', padding: '0', border: '1px solid #dcdee3', borderRadius: '12px', background: `#f2f3f6 ${p.bg} center / cover no-repeat` }} />
                                                                <button type="button" onClick={p.del} aria-label={p.delL} style={{ position: 'absolute', top: '-12px', right: '-14px', display: 'grid', placeItems: 'center', width: '44px', height: '44px', padding: '0', border: '0', background: 'transparent' }}>
                                                                    <span aria-hidden="true" style={{ display: 'grid', placeItems: 'center', width: '28px', height: '28px', borderRadius: '50%', background: '#212124', color: '#fff' }}>
                                                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
                                                                    </span>
                                                                </button>
                                                            </div>
                                                        </React.Fragment>
                                                    ))}
                                                    <label className="sg-up" aria-label={v.t.more1} style={{ position: 'relative', display: 'grid', placeItems: 'center', alignContent: 'center', gap: '4px', boxSizing: 'border-box', width: '92px', height: '112px', border: '1px dashed #868b94', borderRadius: '12px', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>
                                                        <input className="sg-file" type="file" accept="image/*" capture="environment" onChange={v.onPhoto} />
                                                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                            <path d="M4 8h3l2-3h6l2 3h3v11H4zM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z" />
                                                        </svg>
                                                        {v.t.more1}
                                                    </label>
                                                </div>
                                            </>
                                        )}
                                    </div>
                                    {!!v.quiet && (
                                        <>
                                            <button type="button" onClick={v.quietDo} style={{ justifySelf: 'center', minHeight: '44px', padding: '0 12px', border: '0', background: 'transparent', fontSize: '15px', fontWeight: 700, color: '#4d5159', textDecoration: 'underline', textUnderlineOffset: '3px' }}>{v.quietT}</button>
                                        </>
                                    )}
                                </>
                            )}
                            {!!v.isYen && (
                                <label style={{ display: 'grid', gap: '6px', fontSize: '14px', fontWeight: 700 }}>
                                    <span>{v.x.yenL}</span>
                                    <input className="sg-num" value={v.amt} onChange={v.onAmt} onFocus={v.selAll} inputMode="numeric" placeholder="0" style={{ boxSizing: 'border-box', width: '100%', height: '64px', padding: '0 16px', border: '1px solid #868b94', borderRadius: '12px', fontSize: '28px', fontWeight: 700 }} />
                                </label>
                            )}
                            {!!v.isAdd && (
                                <>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                                        {(v.cats || []).map((k: Item, kI: number) => (
                                            <React.Fragment key={k.key ?? kI}>
                                                <button type="button" onClick={k.pick} aria-pressed={k.on} style={{ minHeight: '54px', padding: '4px', border: `1px solid ${k.line}`, borderRadius: '10px', background: k.bg, color: k.ink, fontSize: '14px', fontWeight: 700, lineHeight: 1.25 }}>{k.name}</button>
                                            </React.Fragment>
                                        ))}
                                    </div>
                                    <label style={{ display: 'grid', gap: '6px', fontSize: '14px', fontWeight: 700 }}>
                                        {v.t.when}
                                        <select value={v.aDay} onChange={v.onADay} style={{ height: '52px', padding: '0 12px', border: '1px solid #868b94', borderRadius: '12px', background: '#fff', fontSize: '16px' }}>
                                            {(v.dayOpts || []).map((o: Item, oI: number) => (
                                                <React.Fragment key={o.key ?? oI}>
                                                    <option value={o.v}>{o.t}</option>
                                                </React.Fragment>
                                            ))}
                                        </select>
                                    </label>
                                    <label style={{ display: 'grid', gap: '6px', fontSize: '14px', fontWeight: 700 }}>
                                        <span>{v.t.spent}{' (₮)'}</span>
                                        <input className="sg-num" value={v.amt} onChange={v.onAmt} onFocus={v.selAll} inputMode="numeric" placeholder="0" style={{ boxSizing: 'border-box', width: '100%', height: '64px', padding: '0 16px', border: '1px solid #868b94', borderRadius: '12px', fontSize: '28px', fontWeight: 700 }} />
                                    </label>
                                    <div>
                                        <div style={{ marginBottom: '8px', fontSize: '14px', fontWeight: 700 }}>{v.t.receipt}</div>
                                        {!!v.noPics && (
                                            <>
                                                <label className="sg-up" style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', minHeight: '56px', border: '1px solid #212124', borderRadius: '12px', fontSize: '16px', fontWeight: 700, cursor: 'pointer' }}>
                                                    <input className="sg-file" type="file" accept="image/*" capture="environment" onChange={v.onPhoto} />
                                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                        <path d="M4 8h3l2-3h6l2 3h3v11H4zM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z" />
                                                    </svg>
                                                    {v.t.photo}
                                                </label>
                                            </>
                                        )}
                                        {!!v.hasPics && (
                                            <>
                                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px' }}>
                                                    {(v.pics || []).map((p: Item, pI: number) => (
                                                        <React.Fragment key={p.key ?? pI}>
                                                            <div style={{ position: 'relative', width: '92px', height: '112px' }}>
                                                                <button type="button" onClick={p.show} aria-label={p.showL} style={{ display: 'block', width: '92px', height: '112px', padding: '0', border: '1px solid #dcdee3', borderRadius: '12px', background: `#f2f3f6 ${p.bg} center / cover no-repeat` }} />
                                                                <button type="button" onClick={p.del} aria-label={p.delL} style={{ position: 'absolute', top: '-12px', right: '-14px', display: 'grid', placeItems: 'center', width: '44px', height: '44px', padding: '0', border: '0', background: 'transparent' }}>
                                                                    <span aria-hidden="true" style={{ display: 'grid', placeItems: 'center', width: '28px', height: '28px', borderRadius: '50%', background: '#212124', color: '#fff' }}>
                                                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
                                                                    </span>
                                                                </button>
                                                            </div>
                                                        </React.Fragment>
                                                    ))}
                                                    <label className="sg-up" aria-label={v.t.more1} style={{ position: 'relative', display: 'grid', placeItems: 'center', alignContent: 'center', gap: '4px', boxSizing: 'border-box', width: '92px', height: '112px', border: '1px dashed #868b94', borderRadius: '12px', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>
                                                        <input className="sg-file" type="file" accept="image/*" capture="environment" onChange={v.onPhoto} />
                                                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                            <path d="M4 8h3l2-3h6l2 3h3v11H4zM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z" />
                                                        </svg>
                                                        {v.t.more1}
                                                    </label>
                                                </div>
                                            </>
                                        )}
                                    </div>
                                </>
                            )}
                            {!!v.isReview && (
                                <>
                                    <div>
                                        <div style={{ fontSize: '16px', fontWeight: 700 }}>{v.backT}</div>
                                        <div className="sg-num" style={{ fontSize: '38px', fontWeight: 700, lineHeight: 1.25, letterSpacing: '-0.02em' }}>{v.left}</div>
                                    </div>
                                    <div style={{ borderTop: '2px solid #212124' }}>
                                        {(v.sum || []).map((x: Item, xI: number) => (
                                            <React.Fragment key={x.key ?? xI}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', minHeight: '46px', borderBottom: '1px solid #eaebee' }}><span>{x.k}</span><b className="sg-num" style={{ fontSize: '16px' }}>{x.v}</b></div>
                                            </React.Fragment>
                                        ))}
                                    </div>
                                    <label style={{ display: 'grid', gap: '6px', fontSize: '14px', fontWeight: 700 }}>
                                        {v.t.note}
                                        <textarea rows={2} value={v.note} onChange={v.onNote} style={{ boxSizing: 'border-box', width: '100%', padding: '12px', border: '1px solid #868b94', borderRadius: '12px', fontSize: '16px', resize: 'vertical' }} />
                                    </label>
                                </>
                            )}
                        </div>
                        {!!v.hasOk && (
                            <>
                                <div style={{ flex: 'none', display: 'grid', padding: '12px 20px 20px', borderTop: '1px solid #eaebee' }}>
                                    <button type="button" onClick={v.ok} aria-disabled={v.okOff} style={{ minHeight: '56px', border: '0', borderRadius: '12px', background: v.okBg, color: v.okInk, fontSize: '17px', fontWeight: 700 }}>{v.okText}</button>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </>
        )}
        {!!v.big && (
            <>
                <div role="dialog" aria-modal="true" aria-label={v.t.receipt} style={{ position: 'absolute', inset: '0', zIndex: 4, display: 'flex', flexDirection: 'column', background: '#212124', color: '#fff' }}>
                    <div style={{ flex: 'none', display: 'flex', justifyContent: 'flex-end', padding: '8px' }}>
                        <button type="button" onClick={v.bigClose} style={{ minHeight: '44px', padding: '0 14px', border: '0', background: 'transparent', fontSize: '16px', fontWeight: 700 }}>{v.t.close}</button>
                    </div>
                    <div role="img" aria-label={v.t.receipt} style={{ flex: 1, minHeight: '0', margin: '0 20px', background: `${v.bigBg} center / contain no-repeat` }} />
                    <div style={{ flex: 'none', display: 'grid', padding: '16px 20px 24px' }}>
                        <button type="button" onClick={v.bigDel} style={{ minHeight: '52px', border: '1px solid #868b94', borderRadius: '12px', background: 'transparent', fontSize: '16px', fontWeight: 700 }}>{v.t.del}</button>
                    </div>
                </div>
            </>
        )}
        {!!v.isSign && (
            <>
                <div role="dialog" aria-modal="true" aria-label="領収書" lang="ja" style={{ position: 'absolute', inset: '0', zIndex: 3, display: 'flex', flexDirection: 'column', background: '#fff' }}>
                    <div style={{ flex: 'none', display: 'flex', justifyContent: 'flex-end', padding: '8px 12px 0' }}>
                        <button type="button" onClick={v.closeSign} style={{ minHeight: '44px', padding: '0 12px', border: '0', background: 'transparent', fontSize: '15px', fontWeight: 700, color: '#4d5159' }}>閉じる</button>
                    </div>
                    <div style={{ flex: 1, minHeight: '0', padding: '0 20px 20px', overflowY: 'auto' }}>
                        <h1 style={{ margin: '0', fontSize: '24px' }}>残金の領収書</h1>
                        <div style={{ marginTop: '18px', fontSize: '17px', fontWeight: 700 }}>{v.leadName}</div>
                        <div className="sg-num" style={{ marginTop: '6px', fontSize: '44px', fontWeight: 700, lineHeight: 1.2, letterSpacing: '-0.02em' }}>{v.signAmt}</div>
                        <p style={{ margin: '8px 0 18px', color: '#393a40' }}>ツアー代金の残金として、上記の金額を現金で受領いたしました。</p>
                        <div style={{ borderTop: '2px solid #212124' }}>
                            {(v.rcpt || []).map((x: Item, xI: number) => (
                                <React.Fragment key={x.key ?? xI}>
                                    <div style={{ display: 'grid', gridTemplateColumns: '84px minmax(0, 1fr)', gap: '12px', padding: '10px 0', borderBottom: '1px solid #eaebee', fontSize: '14px' }}><span style={{ color: '#5b6068' }}>{x.k}</span><span>{x.v}</span></div>
                                </React.Fragment>
                            ))}
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '18px' }}>
                            <b style={{ fontSize: '16px' }}>お客様のご署名</b>
                            <button type="button" onClick={v.wipe} style={{ minHeight: '44px', padding: '0 4px', border: '0', background: 'transparent', fontSize: '14px', fontWeight: 700, color: '#4d5159' }}>書き直す</button>
                        </div>
                        <div style={{ position: 'relative' }}>
                            <canvas className="sg-pad" aria-label="ご署名欄" width="700" height="320" onPointerDown={v.penDown} onPointerMove={v.penMove} onPointerUp={v.penUp} onPointerCancel={v.penUp} style={{ display: 'block', boxSizing: 'border-box', width: '100%', height: '160px', border: '1px solid #868b94', borderRadius: '12px', touchAction: 'none' }} />
                            {!!v.noInk && (
                                <>
                                    <span style={{ position: 'absolute', inset: '0', display: 'grid', placeItems: 'center', color: '#6d717a', pointerEvents: 'none' }}>ここに指でご署名ください</span>
                                </>
                            )}
                        </div>
                    </div>
                    <div style={{ flex: 'none', display: 'grid', padding: '12px 20px 20px', borderTop: '1px solid #eaebee' }}>
                        <button type="button" onClick={v.signOk} aria-disabled={v.noInk} style={{ minHeight: '56px', border: '0', borderRadius: '12px', background: v.signBg, color: v.signInk, fontSize: '17px', fontWeight: 700 }}>{v.signText}</button>
                        <p style={{ margin: '8px 0 0', fontSize: '13px', textAlign: 'center', color: '#5b6068' }}>{v.signErr || '提出すると、領収書とご署名が事務所に送られます。'}</p>
                    </div>
                </div>
            </>
        )}
    </div>
);
