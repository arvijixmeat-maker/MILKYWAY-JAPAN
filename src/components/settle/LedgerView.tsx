import React from 'react';
import type { Item } from './view';

export const LedgerView: React.FC<{ v: Item }> = ({ v }) => (
    <div className="sl-pg" style={{ position: 'relative', minHeight: '100vh', background: '#f2f3f6', color: '#212124', fontFamily: 'var(--ss-font)', fontSize: '14px', lineHeight: 1.45, letterSpacing: '-0.01em' }}>
        <main className="sl-main" style={{ maxWidth: '1240px', margin: '0 auto', padding: '32px 28px 40px', boxSizing: 'border-box' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: '14px' }}>
                <div style={{ flex: '1 1 320px', minWidth: '0' }}>
                    {!!v.isTour && (
                        <>
                            <button type="button" onClick={v.back} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', minHeight: '44px', marginLeft: '-4px', padding: '0 8px 0 0', border: '0', background: 'transparent', fontSize: '15px', fontWeight: 700, color: '#4d5159' }}>
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
                                <span>{v.t.title}</span>
                            </button>
                        </>
                    )}
                    <h1 style={{ margin: '0', fontSize: '28px', lineHeight: 1.3, letterSpacing: '-0.02em' }}>{v.head}</h1>
                    <p style={{ margin: '4px 0 0', fontSize: '15px', color: '#5b6068' }}>{v.sub}</p>
                </div>
                <div role="group" aria-label="Хэл · 언어" style={{ display: 'inline-flex', padding: '3px', border: '1px solid #dcdee3', borderRadius: '99px', background: '#fff' }}>
                    {(v.langs || []).map((l: Item, lI: number) => (
                        <React.Fragment key={l.key ?? lI}>
                            <button type="button" onClick={l.pick} aria-pressed={l.on} style={{ height: '38px', padding: '0 14px', border: '0', borderRadius: '99px', background: l.bg, color: l.ink, fontSize: '13px', fontWeight: 700 }}>{l.name}</button>
                        </React.Fragment>
                    ))}
                </div>
            </div>
            {!!v.isList && (
                <>
                    <div role="group" aria-label={v.t.view} style={{ display: 'flex', gap: '24px', marginTop: '20px', borderBottom: '1px solid #dcdee3' }}>
                        {(v.tabs || []).map((b: Item, bI: number) => (
                            <React.Fragment key={b.key ?? bI}>
                                <button type="button" onClick={b.pick} aria-pressed={b.on} style={{ minHeight: '48px', marginBottom: '-1px', padding: '0', border: '0', borderBottom: `3px solid ${b.line}`, background: 'transparent', color: b.ink, fontSize: '17px', fontWeight: 700 }}>{b.name}</button>
                            </React.Fragment>
                        ))}
                    </div>
                    {!!v.byTour && (
                        <>
                            <div className="sl-chips" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '16px' }}>
                                {(v.stChips || []).map((c: Item, cI: number) => (
                                    <React.Fragment key={c.key ?? cI}>
                                        <button type="button" onClick={c.pick} aria-pressed={c.on} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', height: '44px', padding: '0 16px', border: `1px solid ${c.line}`, borderRadius: '99px', background: c.bg, color: c.ink, fontSize: '14px', fontWeight: 700, whiteSpace: 'nowrap' }}><span>{c.name}</span><span className="sl-num" style={{ fontSize: '13px' }}>{c.n}</span></button>
                                    </React.Fragment>
                                ))}
                            </div>
                            <section style={{ marginTop: '14px', border: '1px solid #eaebee', borderRadius: '12px', background: '#fff', overflow: 'clip' }}>
                                <div className="sl-tl sl-hd" style={{ padding: '12px 20px', background: '#f7f8fa', fontSize: '13px', color: '#5b6068' }}>
                                    <span>{v.t.tour}</span>
                                    <span className="sl-r">{v.t.plan}</span>
                                    <span className="sl-r">{v.t.actual}</span>
                                    <span className="sl-r">{v.t.diff}</span>
                                    <span className="sl-r">{v.t.ret}</span>
                                    <span />
                                </div>
                                {(v.tours || []).map((x: Item, xI: number) => (
                                    <React.Fragment key={x.key ?? xI}>
                                        <button type="button" className="sl-tl sl-tr" onClick={x.open} style={{ width: '100%', minHeight: '88px', padding: '16px 20px', border: '0', borderTop: '1px solid #eaebee', background: 'transparent', textAlign: 'left', fontSize: '14px' }}>
                                            <span className="sl-c1" style={{ minWidth: '0' }}>
                                                <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 8px' }}>
                                                    <span style={{ padding: '3px 10px', borderRadius: '99px', background: x.stBg, color: x.stInk, fontSize: '13px', fontWeight: 700 }}>{x.st}</span>
                                                    <b style={{ fontSize: '16px' }}>{x.name}</b>
                                                </span>
                                                <span style={{ display: 'block', marginTop: '4px', color: '#5b6068' }}>
                                                    <span className="sl-num">{x.dates}</span>
                                                    {' '}
                                                    {'· '}
                                                    {x.guide}
                                                </span>
                                                {!!x.flag && (
                                                    <>
                                                        <span style={{ display: 'block', marginTop: '4px', fontWeight: 700, color: '#B0303B' }}>{x.flag}</span>
                                                    </>
                                                )}
                                            </span>
                                            <span className="sl-r sl-num"><span className="sl-lb">{v.t.plan}</span>{x.plan}</span>
                                            <span className="sl-r sl-num sl-end" style={{ fontWeight: 700 }}><span className="sl-lb">{v.t.actual}</span>{x.actual}</span>
                                            <span className="sl-r sl-num" style={{ color: x.dInk }}><span className="sl-lb">{v.t.diff}</span>{x.diff}</span>
                                            <span className="sl-r sl-num sl-end" style={{ fontWeight: 700 }}><span className="sl-lb">{v.t.ret}</span>{x.ret}</span>
                                            <svg className="sl-chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6d717a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
                                        </button>
                                    </React.Fragment>
                                ))}
                                {!!v.noTour && (
                                    <>
                                        <p style={{ margin: '0', padding: '36px 20px', borderTop: '1px solid #eaebee', textAlign: 'center', color: '#5b6068' }}>{v.t.none}</p>
                                    </>
                                )}
                            </section>
                        </>
                    )}
                    {!!v.byItem && (
                        <>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '16px' }}>
                                <input aria-label={v.t.search} value={v.q} onChange={v.onQ} placeholder={v.t.search} style={{ flex: '1 1 240px', minWidth: '0', height: '46px', boxSizing: 'border-box', padding: '0 14px', border: '1px solid #d1d3d8', borderRadius: '8px', background: '#fff', fontSize: '15px' }} />
                                <select className="sl-tsel" aria-label={v.t.tour} value={v.fTour} onChange={v.onTour} style={{ flex: '0 1 280px', minWidth: '0', height: '46px', padding: '0 10px', border: '1px solid #d1d3d8', borderRadius: '8px', background: '#fff', fontSize: '15px' }}>
                                    <option value="">{v.t.allTours}</option>
                                    {(v.tourOpts || []).map((o: Item, oI: number) => (
                                        <React.Fragment key={o.key ?? oI}>
                                            <option value={o.id}>{o.name}</option>
                                        </React.Fragment>
                                    ))}
                                </select>
                            </div>
                            <div className="sl-chips" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '10px' }}>
                                {(v.catChips || []).map((c: Item, cI: number) => (
                                    <React.Fragment key={c.key ?? cI}>
                                        <button type="button" onClick={c.pick} aria-pressed={c.on} style={{ height: '40px', padding: '0 14px', border: `1px solid ${c.line}`, borderRadius: '99px', background: c.bg, color: c.ink, fontSize: '14px', fontWeight: 700, whiteSpace: 'nowrap' }}>{c.name}</button>
                                    </React.Fragment>
                                ))}
                            </div>
                            <div className="sl-chips" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '8px' }}>
                                {(v.onlyChips || []).map((c: Item, cI: number) => (
                                    <React.Fragment key={c.key ?? cI}>
                                        <button type="button" onClick={c.pick} aria-pressed={c.on} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', height: '40px', padding: '0 14px', border: `1px solid ${c.line}`, borderRadius: '8px', background: c.bg, color: c.ink, fontSize: '14px', fontWeight: 700, whiteSpace: 'nowrap' }}><span>{c.name}</span><span className="sl-num" style={{ fontSize: '13px' }}>{c.n}</span></button>
                                    </React.Fragment>
                                ))}
                            </div>
                            <section style={{ marginTop: '14px', border: '1px solid #eaebee', borderRadius: '12px', background: '#fff', overflow: 'clip' }}>
                                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: '4px 20px', padding: '18px 20px' }}>
                                    <span style={{ fontSize: '15px' }}>{v.itemCount}</span>
                                    <span style={{ fontSize: '15px' }}>
                                        {v.t.sumActual}
                                        {' '}
                                        <b className="sl-num" style={{ marginLeft: '6px', fontSize: '22px' }}>{v.itemSum}</b>
                                    </span>
                                </div>
                                <div className="sl-ex sl-hd" style={{ padding: '12px 20px', borderTop: '1px solid #eaebee', background: '#f7f8fa', fontSize: '13px', color: '#5b6068' }}>
                                    <span>{v.t.date}</span>
                                    <span>{v.t.item}</span>
                                    <span>{v.t.tour}</span>
                                    <span className="sl-r">{v.t.plan}</span>
                                    <span className="sl-r">{v.t.actual}</span>
                                    <span className="sl-r">{v.t.rc}</span>
                                </div>
                                {(v.items || []).map((x: Item, xI: number) => (
                                    <React.Fragment key={x.key ?? xI}>
                                        <div className="sl-ex" style={{ minHeight: '60px', padding: '10px 20px', boxSizing: 'border-box', borderTop: '1px solid #eaebee' }}>
                                            <span className="sl-c0 sl-num" style={{ color: '#4d5159' }}>{x.date}</span>
                                            <span className="sl-c1" style={{ minWidth: '0' }}>
                                                <b style={{ fontSize: '15px' }}>{x.name}</b>
                                                {' '}
                                                <span style={{ fontSize: '13px', color: '#5b6068' }}>{x.cat}</span>
                                            </span>
                                            <button type="button" className="sl-c2" onClick={x.open} style={{ minWidth: '0', minHeight: '40px', padding: '0', border: '0', background: 'transparent', textAlign: 'left', fontSize: '14px', color: '#4d5159', textDecoration: 'underline', textDecorationColor: '#b0b3ba', textUnderlineOffset: '3px' }}>{x.tour}</button>
                                            <span className="sl-c3 sl-r sl-num" style={{ color: '#4d5159' }}><span className="sl-lb">{v.t.plan}</span>{x.plan}</span>
                                            <b className="sl-c4 sl-r sl-num" style={{ fontSize: '15px', color: x.ink }}><span className="sl-lb">{v.t.actual}</span>{x.actual}</b>
                                            <span className="sl-c5" style={{ justifySelf: 'end' }}>
                                                {!!x.pic && (
                                                    <>
                                                        <button type="button" onClick={x.show} aria-label={x.showL} style={{ display: 'block', width: '40px', height: '44px', padding: '0', border: '1px solid #dcdee3', borderRadius: '6px', background: `#f2f3f6 ${x.bg} center / cover no-repeat` }} />
                                                    </>
                                                )}
                                                {!!x.rcT && (
                                                    <>
                                                        <span style={{ fontSize: '13px', color: x.rcInk, fontWeight: x.rcW }}>{x.rcT}</span>
                                                    </>
                                                )}
                                            </span>
                                        </div>
                                    </React.Fragment>
                                ))}
                                {!!v.noItem && (
                                    <>
                                        <p style={{ margin: '0', padding: '36px 20px', borderTop: '1px solid #eaebee', textAlign: 'center', color: '#5b6068' }}>{v.t.none}</p>
                                    </>
                                )}
                            </section>
                        </>
                    )}
                </>
            )}
            {!!v.isTour && (
                <>
                    {!!v.d.noCash && (
                        <>
                            <div role="alert" style={{ marginTop: '16px', padding: '16px 20px', border: '1px solid #C93B45', borderRadius: '12px', background: '#fff' }}>
                                <b style={{ fontSize: '16px', color: '#B0303B' }}>{v.d.noCashT}</b>
                                <div style={{ marginTop: '2px', color: '#4d5159' }}>{v.d.noCashHint}</div>
                            </div>
                        </>
                    )}
                    <section className="sl-eq" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', marginTop: '16px', padding: '20px', border: '1px solid #eaebee', borderRadius: '12px', background: '#fff' }}>
                        {(v.d.eq || []).map((x: Item, xI: number) => (
                            <React.Fragment key={x.key ?? xI}>
                                <div style={{ padding: x.pad, borderLeft: x.line }}>
                                    <div style={{ color: '#5b6068' }}>{x.k}</div>
                                    <div>
                                        <b className="sl-num" style={{ fontSize: '26px', lineHeight: 1.3, letterSpacing: '-0.02em' }}>{x.v}</b>
                                        <div className="sl-num" style={{ fontSize: '13px', color: '#5b6068' }}>{x.s}</div>
                                        {!!x.fix && (
                                            <button type="button" onClick={x.fix} aria-expanded={!!v.d.fixing} style={{ minHeight: '32px', padding: '0', border: '0', background: 'transparent', fontSize: '13px', fontWeight: 700, color: '#067661' }}>{v.x.fix}</button>
                                        )}
                                    </div>
                                </div>
                            </React.Fragment>
                        ))}
                    </section>
                    {!!v.d.fixing && (
                        <section style={{ marginTop: '14px', padding: '20px', border: '1px solid #212124', borderRadius: '12px', background: '#fff' }}>
                            <label style={{ display: 'grid', gap: '8px', fontSize: '16px', fontWeight: 700 }}>
                                {v.x.fixT}
                                <input className="sl-num" value={v.fixYen} onChange={v.onFixYen} inputMode="numeric" placeholder="¥" style={{ boxSizing: 'border-box', width: '100%', maxWidth: '280px', height: '48px', padding: '0 12px', border: '1px solid #868b94', borderRadius: '8px', fontSize: '18px', fontWeight: 700 }} />
                            </label>
                            <p style={{ margin: '8px 0 0', color: '#5b6068' }}>{v.d.fixHint}</p>
                            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '8px', marginTop: '12px' }}>
                                {!!v.d.canClear && (
                                    <button type="button" onClick={v.fixClear} disabled={v.busy} style={{ height: '46px', marginRight: 'auto', padding: '0', border: '0', background: 'transparent', color: '#9D2E34', fontSize: '15px', fontWeight: 700 }}>{v.x.fixClear}</button>
                                )}
                                <button type="button" onClick={v.fixNo} style={{ height: '46px', padding: '0 18px', border: '1px solid #dcdee3', borderRadius: '8px', background: '#fff', fontSize: '15px', fontWeight: 700 }}>{v.t.cancel}</button>
                                <button type="button" onClick={v.fixYes} disabled={v.busy} style={{ height: '46px', padding: '0 22px', border: '0', borderRadius: '8px', background: '#212124', color: '#fff', fontSize: '15px', fontWeight: 700 }}>{v.x.fixGo}</button>
                            </div>
                        </section>
                    )}
                    {!!v.d.checks && (
                        <>
                            <section style={{ marginTop: '14px', padding: '18px 20px 8px', border: '1px solid #eaebee', borderRadius: '12px', background: '#fff' }}>
                                <h2 style={{ margin: '0 0 6px', fontSize: '17px' }}>{v.t.toCheck}</h2>
                                {(v.d.checkL || []).map((c: Item, cI: number) => (
                                    <React.Fragment key={c.key ?? cI}>
                                        <button type="button" onClick={c.pick} aria-pressed={c.on} style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', minHeight: '52px', padding: '6px 0', border: '0', borderTop: '1px solid #eaebee', background: 'transparent', textAlign: 'left' }}>
                                            <b className="sl-num" style={{ display: 'grid', placeItems: 'center', flex: 'none', minWidth: '28px', height: '28px', borderRadius: '99px', background: '#212124', color: '#fff', fontSize: '13px' }}>{c.n}</b>
                                            <span style={{ flex: 1, minWidth: '0', fontSize: '15px' }}><b>{c.name}</b>{' '}<span style={{ color: '#5b6068' }}>{c.what}</span></span>
                                            <span style={{ flex: 'none', fontWeight: 700, color: '#067661' }}>{c.act}</span>
                                        </button>
                                    </React.Fragment>
                                ))}
                            </section>
                        </>
                    )}
                    {!!v.d.note && (
                        <>
                            <section style={{ marginTop: '14px', padding: '16px 20px', borderRadius: '12px', background: '#ECFDF7' }}><b>{v.t.gNote}</b><div style={{ marginTop: '4px', fontSize: '15px' }}>{v.d.note}</div></section>
                        </>
                    )}
                    {!!v.d.askText && (
                        <section style={{ marginTop: '14px', padding: '16px 20px', border: '1px solid #eaebee', borderRadius: '12px', background: '#fff' }}>
                            <b>{v.x.asked}</b>
                            <div style={{ marginTop: '4px', fontSize: '15px', whiteSpace: 'pre-wrap' }}>{v.d.askText}</div>
                        </section>
                    )}
                    {!!v.d.loose && (
                        <section style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px', marginTop: '14px', padding: '16px 20px', border: '1px solid #eaebee', borderRadius: '12px', background: '#fff' }}>
                            <b style={{ marginRight: '6px' }}>{v.x.loose}</b>
                            {(v.d.looseL || []).map((x: Item) => (
                                <button key={x.key} type="button" onClick={x.show} aria-label={v.t.rc} style={{ width: '40px', height: '44px', padding: '0', border: '1px solid #dcdee3', borderRadius: '6px', background: `#f2f3f6 ${x.bg} center / cover no-repeat` }} />
                            ))}
                        </section>
                    )}
                    <section style={{ marginTop: '14px', border: '1px solid #eaebee', borderRadius: '12px', background: '#fff', overflow: 'clip' }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '6px 16px', padding: '16px 20px' }}>
                            <h2 style={{ margin: '0', fontSize: '17px' }}>{v.d.listT}</h2>
                            {!!v.d.filtered && (
                                <>
                                    <button type="button" onClick={v.d.showAll} style={{ minHeight: '40px', padding: '0 14px', border: '1px solid #212124', borderRadius: '99px', background: '#fff', fontWeight: 700 }}>{v.t.showAll}</button>
                                </>
                            )}
                        </div>
                        <div className="sl-dt sl-hd" style={{ padding: '12px 20px', borderTop: '1px solid #eaebee', background: '#f7f8fa', fontSize: '13px', color: '#5b6068' }}>
                            <span>{v.t.item}</span>
                            <span className="sl-r">{v.t.plan}</span>
                            <span className="sl-r">{v.t.actual}</span>
                            <span className="sl-r">{v.t.diff}</span>
                            <span className="sl-r">{v.t.rc}</span>
                        </div>
                        {(v.d.days || []).map((g: Item, gI: number) => (
                            <React.Fragment key={g.key ?? gI}>
                                <div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px', padding: '12px 20px', borderTop: '1px solid #dcdee3', background: '#f7f8fa' }}>
                                        <span>
                                            <b style={{ fontSize: '15px' }}>{g.name}</b>
                                            {' '}
                                            <span className="sl-num" style={{ marginLeft: '6px', fontSize: '13px', color: '#5b6068' }}>{g.date}</span>
                                        </span>
                                        <b className="sl-num">{g.sum}</b>
                                    </div>
                                    {(g.rows || []).map((x: Item, xI: number) => (
                                        <React.Fragment key={x.key ?? xI}>
                                            <div className="sl-dt" style={{ minHeight: '60px', padding: '10px 20px', boxSizing: 'border-box', borderTop: '1px solid #f2f3f6' }}>
                                                <span className="sl-c1" style={{ minWidth: '0' }}>
                                                    <b style={{ fontSize: '15px' }}>{x.name}</b>
                                                    {' '}
                                                    <span style={{ fontSize: '13px', color: '#5b6068' }}>{x.cat}</span>
                                                    {!!x.extra && (
                                                        <>
                                                            <span style={{ marginLeft: '8px', padding: '2px 8px', borderRadius: '99px', background: '#f2f3f6', fontSize: '13px', fontWeight: 700 }}>{v.t.extra}</span>
                                                        </>
                                                    )}
                                                </span>
                                                <span className="sl-r sl-num" style={{ color: '#4d5159' }}><span className="sl-lb">{v.t.plan}</span>{x.plan}</span>
                                                <b className="sl-r sl-num sl-end" style={{ fontSize: '15px' }}><span className="sl-lb">{v.t.actual}</span>{x.actual}</b>
                                                <span className="sl-r sl-num" style={{ color: x.ink }}><span className="sl-lb">{v.t.diff}</span>{x.diff}</span>
                                                <span className="sl-end" style={{ justifySelf: 'end' }}>
                                                    {!!x.pic && (
                                                        <>
                                                            <button type="button" onClick={x.show} aria-label={x.showL} style={{ display: 'block', width: '40px', height: '44px', padding: '0', border: '1px solid #dcdee3', borderRadius: '6px', background: `#f2f3f6 ${x.bg} center / cover no-repeat` }} />
                                                        </>
                                                    )}
                                                    {!!x.rcT && (
                                                        <>
                                                            <span style={{ fontSize: '13px', color: x.rcInk, fontWeight: x.rcW }}>{x.rcT}</span>
                                                        </>
                                                    )}
                                                </span>
                                            </div>
                                        </React.Fragment>
                                    ))}
                                </div>
                            </React.Fragment>
                        ))}
                    </section>
                    {!!v.d.asking && (
                        <>
                            <section style={{ marginTop: '14px', padding: '20px', border: '1px solid #212124', borderRadius: '12px', background: '#fff' }}>
                                <label style={{ display: 'grid', gap: '8px', fontSize: '16px', fontWeight: 700 }}>
                                    {v.t.askT}
                                    <textarea rows={3} value={v.ask} onChange={v.onAsk} style={{ boxSizing: 'border-box', width: '100%', padding: '12px', border: '1px solid #868b94', borderRadius: '8px', fontSize: '15px', lineHeight: 1.6, resize: 'vertical' }} />
                                </label>
                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '12px' }}>
                                    <button type="button" onClick={v.askNo} style={{ height: '46px', padding: '0 18px', border: '1px solid #dcdee3', borderRadius: '8px', background: '#fff', fontSize: '15px', fontWeight: 700 }}>{v.t.cancel}</button>
                                    <button type="button" onClick={v.askYes} disabled={v.busy} style={{ height: '46px', padding: '0 22px', border: '0', borderRadius: '8px', background: '#212124', color: '#fff', fontSize: '15px', fontWeight: 700 }}>{v.t.askGo}</button>
                                </div>
                            </section>
                        </>
                    )}
                    <div className="sl-act" role="status" style={{ position: 'sticky', bottom: 'var(--ss-bottom)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px', marginTop: '16px', padding: '14px 14px 14px 20px', borderRadius: '12px', background: '#212124', color: '#fff', boxShadow: '0 8px 24px rgba(0,0,0,.18)' }}>
                        <span style={{ flex: '1 1 240px', minWidth: '0', fontSize: '15px' }}>{v.d.msg}</span>
                        {!!v.d.canLink && (
                            <button type="button" onClick={v.copyLink} disabled={v.busy} style={{ minHeight: '50px', padding: '0 20px', border: '1px solid #868b94', borderRadius: '10px', background: 'transparent', color: '#fff', fontSize: '15px', fontWeight: 700 }}>{v.linkText}</button>
                        )}
                        {!!v.d.canAct && (
                            <>
                                <button type="button" onClick={v.askOpen} style={{ minHeight: '50px', padding: '0 20px', border: '1px solid #868b94', borderRadius: '10px', background: 'transparent', color: '#fff', fontSize: '15px', fontWeight: 700 }}>{v.t.sendBack}</button>
                                <button type="button" onClick={v.approve} disabled={v.busy} style={{ minHeight: '50px', padding: '0 28px', border: '0', borderRadius: '10px', background: '#36D1A7', color: '#032B25', fontSize: '16px', fontWeight: 700 }}>{v.t.approve}</button>
                            </>
                        )}
                        {!!v.d.canUndo && (
                            <>
                                <button type="button" onClick={v.unapprove} disabled={v.busy} style={{ minHeight: '50px', padding: '0 20px', border: '1px solid #868b94', borderRadius: '10px', background: 'transparent', color: '#fff', fontSize: '15px', fontWeight: 700 }}>{v.t.unapprove}</button>
                            </>
                        )}
                    </div>
                </>
            )}
        </main>
    </div>
);

/** 영수증 크게 보기 — 여러 장이면 넘겨 봄(본문 틀 밖에 그려야 화면 전체를 덮는다) */
export const ReceiptViewer: React.FC<{ v: Item }> = ({ v }) => (
    <div role="dialog" aria-modal="true" aria-label={v.t.rc} className="sl-pg" style={{ position: 'fixed', inset: '0', zIndex: 70, containerType: 'normal', display: 'flex', flexDirection: 'column', background: 'rgba(0,0,0,.88)', color: '#fff', fontFamily: 'var(--ss-font)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 20px' }}>
            <span style={{ flex: 1, minWidth: '0', fontSize: '16px' }}><b>{v.big.name}</b>{' '}<span className="sl-num">{v.big.amount}</span></span>
            {!!v.big.next && (
                <button type="button" onClick={v.big.next} style={{ minHeight: '44px', padding: '0 16px', border: '1px solid #868b94', borderRadius: '8px', background: 'transparent', fontSize: '15px', fontWeight: 700 }}>{v.big.pos} ›</button>
            )}
            <button type="button" onClick={v.bigClose} style={{ minHeight: '44px', padding: '0 16px', border: '1px solid #868b94', borderRadius: '8px', background: 'transparent', fontSize: '15px', fontWeight: 700 }}>{v.t.close}</button>
        </div>
        <div role="img" aria-label={v.t.rc} style={{ flex: 1, minHeight: '0', margin: '0 20px 24px', background: `${v.big.bg} center / contain no-repeat` }} />
    </div>
);
