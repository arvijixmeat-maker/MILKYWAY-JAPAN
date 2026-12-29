import React from 'react';
import type { Item } from './view';

export const SendView: React.FC<{ v: Item }> = ({ v }) => (
    <div className="ss-pg" style={{ minHeight: '100%', background: '#f2f3f6', color: '#212124', fontFamily: 'var(--ss-font)', fontSize: '14px', lineHeight: 1.45, letterSpacing: '-0.01em' }}>
        <main className="ss-main" style={{ maxWidth: '1440px', margin: '0 auto', padding: '32px 28px 28px', boxSizing: 'border-box' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: '14px' }}>
                <div style={{ flex: '1 1 320px', minWidth: '0' }}>
                    <h1 style={{ margin: '0', fontSize: '28px', lineHeight: 1.3, letterSpacing: '-0.02em' }}>{v.t.title}</h1>
                </div>
                <div role="group" aria-label="Хэл · 언어" style={{ display: 'inline-flex', padding: '3px', border: '1px solid #dcdee3', borderRadius: '99px', background: '#fff' }}>
                    <button type="button" onClick={v.toMn} aria-pressed={v.isMn} style={{ height: '36px', padding: '0 14px', border: '0', borderRadius: '99px', background: v.mnBg, color: v.mnInk, fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>MN</button>
                    <button type="button" onClick={v.toKo} aria-pressed={v.isKo} style={{ height: '36px', padding: '0 14px', border: '0', borderRadius: '99px', background: v.koBg, color: v.koInk, fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>KO</button>
                </div>
            </div>
            <section style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '14px 36px', marginTop: '20px', padding: '18px 20px', border: '1px solid #eaebee', borderRadius: '12px', background: '#fff' }}>
                <label style={{ flex: '1 1 300px', minWidth: '0' }}>
                    <span style={{ display: 'block', marginBottom: '6px', fontSize: '13px', color: '#5b6068' }}>{v.t.booking}</span>
                    <select value={v.tourId} onChange={v.onTour} style={{ width: '100%', height: '48px', boxSizing: 'border-box', padding: '0 12px', border: '1px solid #d1d3d8', borderRadius: '8px', background: '#fff', color: '#212124', fontFamily: 'inherit', fontSize: '16px', fontWeight: 700 }}>
                        {(v.tours || []).map((o: Item, oI: number) => (
                            <React.Fragment key={o.key ?? oI}>
                                <option value={o.id}>{o.name}</option>
                            </React.Fragment>
                        ))}
                    </select>
                </label>
                {(v.facts || []).map((x: Item, xI: number) => (
                    <React.Fragment key={x.key ?? xI}>
                        <div>
                            <div style={{ fontSize: '13px', color: '#5b6068' }}>{x.k}</div>
                            <div style={{ marginTop: '4px', fontSize: '16px', fontWeight: 700 }}>{x.v}</div>
                        </div>
                    </React.Fragment>
                ))}
            </section>
            <div className="ss-split" style={{ marginTop: '16px' }}>
                <button type="button" className="ss-mob" onClick={v.togglePicker} aria-expanded={v.pickerOpen} style={{ alignItems: 'center', justifyContent: 'center', height: '52px', border: '1px solid #212124', borderRadius: '10px', background: '#fff', fontSize: '16px', fontWeight: 700, cursor: 'pointer' }}>{v.pickerBtn}</button>
                <section className="ss-picker" data-open={v.pickerFlag} style={{ position: 'sticky', top: 'var(--ss-top)', display: 'flex', flexDirection: 'column', minWidth: '0', border: '1px solid #eaebee', borderRadius: '12px', background: '#fff', overflow: 'clip' }}>
                    <div style={{ padding: '18px 18px 14px', borderBottom: '1px solid #eaebee' }}>
                        <h2 style={{ margin: '0', fontSize: '17px' }}>{v.t.rates}</h2>
                        <div style={{ margin: '12px 0 7px', fontSize: '13px', color: '#5b6068' }}>{v.t.whichDay}</div>
                        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${v.dayCols}, minmax(0, 1fr))`, gap: '5px' }}>
                            {(v.dayChips || []).map((d: Item, dI: number) => (
                                <React.Fragment key={d.key ?? dI}>
                                    <button type="button" onClick={d.pick} aria-pressed={d.on} aria-label={d.aria} className="ss-num" style={{ height: '44px', padding: '0', border: `1px solid ${d.line}`, borderRadius: '8px', background: d.bg, color: d.ink, fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>{d.text}</button>
                                </React.Fragment>
                            ))}
                        </div>
                        <div style={{ marginTop: '10px', fontSize: '14px' }}><b>{v.nowTitle}</b><div style={{ color: '#5b6068' }}>{v.nowPlan}</div></div>
                        <input aria-label={v.t.search} value={v.q} onChange={v.onQ} placeholder={v.t.search} style={{ boxSizing: 'border-box', width: '100%', height: '44px', marginTop: '12px', padding: '0 12px', border: '1px solid #d1d3d8', borderRadius: '8px', fontSize: '15px' }} />
                    </div>
                    <div style={{ padding: '4px 8px 10px' }}>
                        {(v.shelf || []).map((g: Item, gI: number) => (
                            <React.Fragment key={g.key ?? gI}>
                                <div>
                                    <h3 style={{ margin: '0', padding: '12px 10px 4px', fontSize: '13px', fontWeight: 700, color: '#5b6068' }}>{g.name}</h3>
                                    {(g.items || []).map((i: Item, iI: number) => (
                                        <React.Fragment key={i.key ?? iI}>
                                            <button type="button" className="ss-it" onClick={i.add} aria-pressed={i.has} style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%', minHeight: '48px', padding: '6px 10px', border: '0', borderRadius: '8px', background: i.bg, textAlign: 'left', cursor: 'pointer' }}>
                                                <span style={{ flex: 1, minWidth: '0', fontSize: '15px', fontWeight: 600 }}>{i.name}</span>
                                                <span className="ss-num" style={{ fontSize: '14px', color: '#4d5159' }}>{i.price}</span>
                                                <span aria-hidden="true" style={{ display: 'grid', placeItems: 'center', flex: 'none', width: '28px', height: '28px', borderRadius: '50%', background: i.mark, color: i.markInk }}>
                                                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.600" strokeLinecap="round" strokeLinejoin="round"><path d={i.icon} /></svg>
                                                </span>
                                            </button>
                                        </React.Fragment>
                                    ))}
                                </div>
                            </React.Fragment>
                        ))}
                        {!!v.noHit && (
                            <>
                                <p style={{ margin: '0', padding: '18px 10px', color: '#5b6068' }}>{v.t.noHit}</p>
                            </>
                        )}
                    </div>
                    <div style={{ padding: '14px 18px 18px', borderTop: '1px solid #eaebee', background: '#f7f8fa' }}>
                        <div style={{ fontSize: '13px', fontWeight: 700 }}>{v.t.other}</div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 104px 44px', gap: '8px', marginTop: '8px' }}>
                            <input aria-label={v.t.name} value={v.nName} onChange={v.onNName} onKeyDown={v.nEnter} placeholder={v.t.name} style={{ boxSizing: 'border-box', width: '100%', height: '44px', padding: '0 10px', border: '1px solid #d1d3d8', borderRadius: '8px', background: '#fff', fontSize: '14px' }} />
                            <input className="ss-num" aria-label={v.t.price} value={v.nPrice} onChange={v.onNPrice} onKeyDown={v.nEnter} inputMode="numeric" placeholder="0₮" style={{ boxSizing: 'border-box', width: '100%', height: '44px', padding: '0 10px', border: '1px solid #d1d3d8', borderRadius: '8px', background: '#fff', textAlign: 'right', fontSize: '14px' }} />
                            <button type="button" onClick={v.nAdd} aria-label={v.t.add} style={{ height: '44px', border: '0', borderRadius: '8px', background: '#212124', color: '#fff', fontSize: '20px', cursor: 'pointer' }}>+</button>
                        </div>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', minHeight: '44px', marginBottom: '-10px', fontSize: '14px', cursor: 'pointer' }}>
                            <input type="checkbox" checked={v.nSave} onChange={v.onNSave} style={{ width: '20px', height: '20px', accentColor: '#067661' }} />
                            {v.t.saveToo}
                        </label>
                    </div>
                </section>
                <div style={{ minWidth: '0', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '16px' }}>
                    <section style={{ border: '1px solid #eaebee', borderRadius: '12px', background: '#fff', overflow: 'clip' }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 14px', padding: '18px 20px' }}>
                            <h2 style={{ margin: '0', fontSize: '17px' }}>{v.t.sheet}</h2>
                            <span style={{ fontSize: '13px', color: '#5b6068' }}>{v.t.auto}</span>
                        </div>
                        {(v.days || []).map((d: Item, dI: number) => (
                            <React.Fragment key={d.key ?? dI}>
                                <div style={{ borderTop: '1px solid #dcdee3', background: d.bg }}>
                                    <div className="ss-dayh">
                                        <div className="ss-dh-date">
                                            <b style={{ fontSize: '16px', lineHeight: 1.3 }}>{d.name}</b>
                                            <span style={{ fontSize: '13px', color: '#5b6068' }}>{d.week}</span>
                                        </div>
                                        <div className="ss-dh-plan">
                                            <div style={{ fontSize: '16px', fontWeight: 700 }}>{d.title}</div>
                                            {!!d.hasActs && (
                                                <>
                                                    <div style={{ marginTop: '2px', fontSize: '14px', color: '#4d5159' }}>{d.acts}</div>
                                                </>
                                            )}
                                            {!!d.hasStay && (
                                                <>
                                                    <div style={{ marginTop: '2px', fontSize: '14px', color: '#4d5159' }}>{v.t.stay}{' '}<b style={{ color: '#212124' }}>{d.stay}</b></div>
                                                </>
                                            )}
                                        </div>
                                        <div className="ss-dh-end">
                                            <span className="ss-num" style={{ fontSize: '15px', fontWeight: 700 }}>{d.sum}</span>
                                            <span style={{ fontSize: '13px', color: '#5b6068' }}>{d.sub}</span>
                                            <button type="button" onClick={d.pick} style={{ height: '40px', padding: '0 14px', border: `1px solid ${d.btnLine}`, borderRadius: '99px', background: d.btnBg, color: d.btnInk, fontSize: '13px', fontWeight: 700, whiteSpace: 'nowrap', cursor: 'pointer' }}>{d.btn}</button>
                                        </div>
                                    </div>
                                    {(d.rows || []).map((r: Item, rI: number) => (
                                        <React.Fragment key={r.key ?? rI}>
                                            <div className="ss-line" style={{ minHeight: '56px', padding: '6px 12px 6px 20px', borderTop: '1px solid #f2f3f6', background: '#fff' }}>
                                                <div className="ss-l-name" style={{ minWidth: '0', fontSize: '15px', fontWeight: 600 }}>
                                                    {r.name}
                                                    {!!r.isNew && (
                                                        <>
                                                            <span style={{ marginLeft: '8px', padding: '2px 8px', borderRadius: '99px', background: '#ECFDF7', color: '#075E4E', fontSize: '12px', fontWeight: 700 }}>{v.t.isNew}</span>
                                                        </>
                                                    )}
                                                </div>
                                                <div className="ss-l-qty" style={{ display: 'flex', alignItems: 'center', border: '1px solid #dcdee3', borderRadius: '8px' }}>
                                                    <button type="button" onClick={r.dec} aria-label={r.decL} style={{ width: '38px', height: '42px', border: '0', background: 'transparent', fontSize: '18px', cursor: 'pointer' }}>−</button>
                                                    <input className="ss-num" aria-label={r.qtyL} value={r.qty} onChange={r.onQty} inputMode="decimal" style={{ width: '44px', height: '42px', boxSizing: 'border-box', padding: '0', border: '0', background: 'transparent', textAlign: 'center', fontSize: '15px', fontWeight: 700 }} />
                                                    <button type="button" onClick={r.inc} aria-label={r.incL} style={{ width: '38px', height: '42px', border: '0', background: 'transparent', fontSize: '18px', cursor: 'pointer' }}>+</button>
                                                </div>
                                                <div className="ss-l-unit ss-num" style={{ textAlign: 'right', color: '#5b6068' }}>{'× '}{r.unit}</div>
                                                <div className="ss-l-sum ss-num" style={{ textAlign: 'right', fontSize: '15px', fontWeight: 700 }}>{r.sum}</div>
                                                <button type="button" className="ss-l-del" onClick={r.del} aria-label={r.delL} style={{ display: 'grid', placeItems: 'center', width: '40px', height: '40px', border: '0', borderRadius: '8px', background: 'transparent', cursor: 'pointer' }}>
                                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6d717a" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                                                </button>
                                            </div>
                                        </React.Fragment>
                                    ))}
                                </div>
                            </React.Fragment>
                        ))}
                    </section>
                    <section style={{ padding: '20px', border: '1px solid #eaebee', borderRadius: '12px', background: '#fff' }}>
                        <h2 style={{ margin: '0', fontSize: '17px' }}>{v.t.cash}</h2>
                        <p style={{ margin: '3px 0 0', fontSize: '13px', color: '#5b6068' }}>{v.t.cashHint}</p>
                        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px 14px', marginTop: '14px' }}>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                {v.t.balance}
                                <input className="ss-num" value={v.yen} onChange={v.onYen} inputMode="numeric" style={{ width: '130px', height: '44px', boxSizing: 'border-box', padding: '0 12px', border: '1px solid #d1d3d8', borderRadius: '8px', textAlign: 'right', fontSize: '16px', fontWeight: 700 }} />
                            </label>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <span aria-hidden="true">×</span>
                                {v.t.rate}
                                <input className="ss-num" value={v.rate} onChange={v.onRate} inputMode="decimal" style={{ width: '84px', height: '44px', boxSizing: 'border-box', padding: '0 12px', border: '1px solid #d1d3d8', borderRadius: '8px', textAlign: 'right', fontSize: '16px', fontWeight: 700 }} />
                            </label>
                            <span className="ss-num" style={{ marginLeft: 'auto', fontSize: '18px', fontWeight: 700 }}>{v.cash}</span>
                        </div>
                    </section>
                    <button type="button" className="ss-gbtn" onClick={v.toggleGuide} aria-expanded={v.gOpen} style={{ alignItems: 'center', justifyContent: 'center', height: '48px', border: '1px solid #212124', borderRadius: '10px', background: '#fff', fontSize: '15px', fontWeight: 700, cursor: 'pointer' }}>{v.gBtn}</button>
                    <section className="ss-foot" style={{ position: 'sticky', bottom: 'var(--ss-bottom)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '14px 32px', padding: '16px 16px 16px 22px', borderRadius: '12px', background: '#212124', color: '#fff', boxShadow: '0 8px 24px rgba(0,0,0,.18)' }}>
                        {!!v.sent && (
                            <>
                                <div role="status" style={{ flex: '1 1 100%', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', paddingBottom: '14px', borderBottom: '1px solid #4d5159' }}>
                                    <div style={{ flex: '1 1 260px', minWidth: '0' }}>
                                        <b style={{ fontSize: '16px' }}>{v.t.ready}</b>
                                        <div style={{ fontSize: '13px', color: '#d1d3d8' }}>{v.t.readyHint}</div>
                                    </div>
                                    <input readOnly={true} aria-label={v.t.link} value={v.linkText} style={{ flex: '1 1 200px', minWidth: '0', height: '48px', boxSizing: 'border-box', padding: '0 14px', border: '0', borderRadius: '8px', background: '#393A40', color: '#fff', fontSize: '15px' }} />
                                    <button type="button" onClick={v.copy} style={{ height: '48px', padding: '0 20px', border: '0', borderRadius: '8px', background: '#fff', color: '#212124', fontSize: '15px', fontWeight: 700, cursor: 'pointer' }}>{v.copyText}</button>
                                </div>
                            </>
                        )}
                        <div>
                            <div style={{ fontSize: '13px', color: '#d1d3d8' }}>{v.t.total}</div>
                            <div className="ss-num" style={{ fontSize: '22px', fontWeight: 700 }}>{v.total}</div>
                        </div>
                        <div>
                            <div style={{ fontSize: '13px', color: '#d1d3d8' }}>{v.leftL}</div>
                            <div className="ss-num" style={{ fontSize: '22px', fontWeight: 700 }}>{v.left}</div>
                        </div>
                        <button type="button" onClick={v.send} disabled={v.busy} style={{ opacity: v.busy ? 0.6 : 1, marginLeft: 'auto', height: '52px', padding: '0 26px', border: '0', borderRadius: '10px', background: '#36D1A7', color: '#032B25', fontSize: '16px', fontWeight: 700, cursor: 'pointer' }}>{v.sendText}</button>
                    </section>
                </div>
                <section className="ss-guide" data-open={v.gFlag} style={{ minWidth: '0', border: '1px solid #dcdee3', borderRadius: '12px', background: '#F7F8FA' }}>
                    <div style={{ padding: '16px 16px 14px', borderBottom: '1px solid #eaebee', background: '#fff', borderRadius: '12px 12px 0 0' }}>
                        <h2 style={{ margin: '0', fontSize: '17px' }}>{v.t.gHead}</h2>
                        <p style={{ margin: '3px 0 0', fontSize: '13px', color: '#5b6068' }}>{v.gState}</p>
                    </div>
                    <div lang="mn" style={{ padding: '18px 16px', borderRadius: '0 0 12px 12px', background: '#fff' }}>
                        <div style={{ display: 'grid', gap: '8px' }}>
                            <div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '10px' }}><span>Авсан мөнгө</span><b className="ss-num" style={{ fontSize: '17px' }}>{v.cash}</b></div>
                                <div className="ss-num" style={{ textAlign: 'right', fontSize: '13px', color: '#5b6068' }}>{v.gCalc}</div>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '10px' }}><span>Зарцуулсан мөнгө</span><b className="ss-num" style={{ fontSize: '17px' }}>− 0₮</b></div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '10px', paddingTop: '10px', borderTop: '1px solid #dcdee3' }}>
                                <b>Үлдсэн мөнгө</b>
                                <b className="ss-num" style={{ fontSize: '26px', lineHeight: 1.2, letterSpacing: '-0.02em' }}>{v.cash}</b>
                            </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginTop: '22px', paddingBottom: '8px', borderBottom: '2px solid #212124' }}>
                            <b style={{ fontSize: '17px' }}>Зардал</b>
                            <span style={{ fontSize: '13px', color: '#4d5159' }}>Төлөвлөсөн{' '}<b className="ss-num">{v.total}</b></span>
                        </div>
                        {(v.gDays || []).map((d: Item, dI: number) => (
                            <React.Fragment key={d.key ?? dI}>
                                <div style={{ borderBottom: '1px solid #dcdee3' }}>
                                    <button type="button" onClick={d.pick} aria-expanded={d.open} style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '100%', minHeight: '62px', padding: '8px 0', border: '0', background: 'transparent', textAlign: 'left', cursor: 'pointer' }}>
                                        <span style={{ flex: 1, minWidth: '0' }}>
                                            <b style={{ display: 'block', fontSize: '15px' }}>{d.name}</b>
                                            <span style={{ fontSize: '12px', color: '#5b6068' }}>{d.sub}</span>
                                        </span>
                                        <span className="ss-num" style={{ fontSize: '13px', fontWeight: 700, color: '#5b6068' }}>{d.count}</span>
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6d717a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: d.turn }}><path d="M6 9l6 6 6-6" /></svg>
                                    </button>
                                    {(d.rows || []).map((r: Item, rI: number) => (
                                        <React.Fragment key={r.key ?? rI}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minHeight: '60px', borderTop: '1px solid #f2f3f6' }}>
                                                <span style={{ flex: 1, minWidth: '0' }}>
                                                    <b style={{ display: 'block', fontSize: '15px' }}>{r.name}</b>
                                                    <span style={{ fontSize: '13px', color: '#5b6068' }}>
                                                        <b className="ss-num" style={{ fontSize: '15px', color: '#212124', whiteSpace: 'nowrap' }}>{r.sum}</b>
                                                    </span>
                                                </span>
                                            </div>
                                        </React.Fragment>
                                    ))}
                                </div>
                            </React.Fragment>
                        ))}
                    </div>
                </section>
            </div>
        </main>
    </div>
);
