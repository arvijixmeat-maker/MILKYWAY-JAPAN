import React from 'react';
import type { Item } from './view';

export const RatesView: React.FC<{ v: Item }> = ({ v }) => (
    <div className="sr-pg" style={{ minHeight: '100%', background: '#f2f3f6', color: '#212124', fontFamily: 'var(--ss-font)', fontSize: '14px', lineHeight: 1.45, letterSpacing: '-0.01em' }}>
        <main className="sr-main" style={{ maxWidth: '1176px', margin: '0 auto', padding: '32px 28px 40px', boxSizing: 'border-box' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: '16px' }}>
                <div style={{ flex: '1 1 320px', minWidth: '0' }}>
                    <h1 style={{ margin: '0', fontSize: '28px', lineHeight: 1.3, letterSpacing: '-0.02em' }}>{v.t.title}</h1>
                    <p style={{ margin: '4px 0 0', fontSize: '15px', color: '#5b6068' }}>{v.t.desc}</p>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}>
                    <button type="button" onClick={v.toggleMissing} aria-pressed={v.onlyMissing} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', height: '44px', padding: '0 16px', border: `1px solid ${v.missLine}`, borderRadius: '8px', background: v.missBg, fontSize: '14px', fontWeight: 700, whiteSpace: 'nowrap', cursor: 'pointer' }}>
                        <span aria-hidden="true" style={{ width: '8px', height: '8px', borderRadius: '50%', background: v.missDot }} />
                        {v.missText}
                    </button>
                    <button type="button" onClick={v.togglePaste} aria-expanded={v.pasteOpen} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', height: '44px', padding: '0 16px', border: '1px solid #dcdee3', borderRadius: '8px', background: '#fff', fontSize: '14px', fontWeight: 700, cursor: 'pointer' }}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="5" y="4" width="14" height="17" rx="2" />
                            <path d="M9 4V2.500h6V4M9 11h6M9 15h6" />
                        </svg>
                        {v.t.paste}
                    </button>
                    <div role="group" aria-label="Хэл · 언어" style={{ display: 'inline-flex', padding: '3px', border: '1px solid #dcdee3', borderRadius: '99px', background: '#fff' }}>
                        <button type="button" onClick={v.toMn} aria-pressed={v.isMn} style={{ height: '36px', padding: '0 14px', border: '0', borderRadius: '99px', background: v.mnBg, color: v.mnInk, fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>MN</button>
                        <button type="button" onClick={v.toKo} aria-pressed={v.isKo} style={{ height: '36px', padding: '0 14px', border: '0', borderRadius: '99px', background: v.koBg, color: v.koInk, fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>KO</button>
                    </div>
                </div>
            </div>
            <div style={{ marginTop: '24px', minWidth: '0', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '16px' }}>
                {!!v.pasteOpen && (
                    <>
                        <section style={{ padding: '20px', border: '1px solid #212124', borderRadius: '12px', background: '#fff' }}>
                            <h2 style={{ margin: '0', fontSize: '17px' }}>{v.t.pasteTitle}</h2>
                            <p style={{ margin: '4px 0 14px', color: '#5b6068' }}>{v.t.pasteHelp}</p>
                            <div className="sr-two" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '16px' }}>
                                <textarea aria-label={v.t.pasteTitle} value={v.pasteText} onChange={v.onPaste} placeholder={v.t.pastePh} style={{ boxSizing: 'border-box', width: '100%', height: '168px', padding: '12px', border: '1px solid #d1d3d8', borderRadius: '8px', fontSize: '15px', lineHeight: 1.6, resize: 'vertical' }} />
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: '0' }}>
                                    <div style={{ flex: 1, display: 'grid', alignContent: 'start', gap: '6px' }}>
                                        {(v.pasteRows || []).map((p: Item, pI: number) => (
                                            <React.Fragment key={p.key ?? pI}>
                                                <div style={{ display: 'flex', gap: '10px', alignItems: 'baseline' }}>
                                                    <span style={{ flex: 'none', minWidth: '52px', fontSize: '12px', fontWeight: 700, color: p.ink }}>{p.kind}</span>
                                                    <span style={{ flex: 1, minWidth: '0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
                                                    <span className="sr-num" style={{ fontWeight: 700 }}>{p.price}</span>
                                                </div>
                                            </React.Fragment>
                                        ))}
                                    </div>
                                    <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', color: '#5b6068' }}>
                                        {v.t.pasteCat}
                                        <select value={v.pasteCat} onChange={v.onPasteCat} style={{ flex: 1, height: '44px', padding: '0 10px', border: '1px solid #d1d3d8', borderRadius: '8px', background: '#fff', fontSize: '14px' }}>
                                            {(v.catOptions || []).map((o: Item, oI: number) => (
                                                <React.Fragment key={o.key ?? oI}>
                                                    <option value={o.id}>{o.name}</option>
                                                </React.Fragment>
                                            ))}
                                        </select>
                                    </label>
                                    <div style={{ display: 'flex', gap: '8px' }}>
                                        <button type="button" onClick={v.togglePaste} style={{ height: '44px', padding: '0 16px', border: '1px solid #dcdee3', borderRadius: '8px', background: '#fff', fontWeight: 700, cursor: 'pointer' }}>{v.t.cancel}</button>
                                        <button type="button" onClick={v.applyPaste} disabled={v.pasteNone} style={{ flex: 1, height: '44px', border: '0', borderRadius: '8px', background: '#212124', color: '#fff', fontWeight: 700, cursor: 'pointer', opacity: v.pasteOp }}>{v.pasteBtn}</button>
                                    </div>
                                </div>
                            </div>
                        </section>
                    </>
                )}
                <section className="sr-two" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '12px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '14px 14px 14px 20px', border: '1px solid #eaebee', borderRadius: '12px', background: '#fff' }}>
                        <span style={{ flex: 1, minWidth: '0' }}>
                            <b style={{ display: 'block', fontSize: '15px' }}>{v.t.fuelL}</b>
                            <span style={{ fontSize: '13px', color: '#5b6068' }}>{v.t.fuelHint}</span>
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', width: '132px', height: '48px', boxSizing: 'border-box', padding: '0 12px', border: `1px solid ${v.fuelLine}`, borderRadius: '8px', background: v.fuelBg }}>
                            <input className="sr-num" data-price="1" inputMode="numeric" value={v.fuelText} onChange={v.onFuel} onFocus={v.selAll} onKeyDown={v.next} placeholder="0" style={{ flex: 1, width: '100%', minWidth: '0', border: '0', background: 'transparent', outline: '0', textAlign: 'right', fontSize: '18px', fontWeight: 700 }} />
                            <span className="sr-num" style={{ marginLeft: '4px', color: '#5b6068' }}>₮</span>
                        </span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '14px 14px 14px 20px', border: '1px solid #eaebee', borderRadius: '12px', background: '#fff' }}>
                        <span style={{ flex: 1, minWidth: '0' }}>
                            <b style={{ display: 'block', fontSize: '15px' }}>{v.t.yenL}</b>
                            <span style={{ fontSize: '13px', color: '#5b6068' }}>{v.t.yenHint}</span>
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', width: '132px', height: '48px', boxSizing: 'border-box', padding: '0 12px', border: `1px solid ${v.yenLine}`, borderRadius: '8px', background: v.yenBg }}>
                            <input className="sr-num" data-price="1" inputMode="decimal" value={v.yenText} onChange={v.onYen} onFocus={v.selAll} onKeyDown={v.next} placeholder="0" style={{ flex: 1, width: '100%', minWidth: '0', border: '0', background: 'transparent', outline: '0', textAlign: 'right', fontSize: '18px', fontWeight: 700 }} />
                            <span className="sr-num" style={{ marginLeft: '4px', color: '#5b6068' }}>₮</span>
                        </span>
                    </label>
                </section>
                <section style={{ border: '1px solid #eaebee', borderRadius: '12px', background: '#fff', overflow: 'clip' }}>
                    <div className="sr-chips" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', padding: '16px' }}>
                        {(v.chips || []).map((c: Item, cI: number) => (
                            <React.Fragment key={c.key ?? cI}>
                                <button type="button" onClick={c.pick} aria-pressed={c.on} style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', height: '40px', padding: '0 14px', border: `1px solid ${c.line}`, borderRadius: '99px', background: c.bg, color: c.ink, fontSize: '14px', fontWeight: c.w, whiteSpace: 'nowrap', cursor: 'pointer' }}>{c.name}<span className="sr-num" style={{ fontSize: '12px' }}>{c.n}</span></button>
                            </React.Fragment>
                        ))}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'auto' }}>
                            <span style={{ fontSize: '13px', color: '#5b6068' }}>{v.t.egL}</span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', border: '1px solid #dcdee3', borderRadius: '8px' }}>
                                <button type="button" onClick={v.gDec} aria-label={`${v.t.egL} −`} style={{ width: '38px', height: '38px', border: '0', background: 'transparent', fontSize: '17px', cursor: 'pointer' }}>−</button>
                                <b className="sr-num" style={{ minWidth: '22px', textAlign: 'center' }}>{v.guests}</b>
                                <button type="button" onClick={v.gInc} aria-label={`${v.t.egL} +`} style={{ width: '38px', height: '38px', border: '0', background: 'transparent', fontSize: '17px', cursor: 'pointer' }}>+</button>
                            </span>
                        </div>
                    </div>
                    <div className="sr-row sr-head" style={{ padding: '10px 12px 10px 20px', borderTop: '1px solid #eaebee', background: '#f7f8fa', fontSize: '13px', color: '#5b6068' }}>
                        <span style={{ paddingLeft: '9px' }}>{v.t.hName}</span>
                        <span>{v.t.hCalc}</span>
                        <span style={{ textAlign: 'right', paddingRight: '12px' }}>{v.t.hPrice}</span>
                        <span>{v.t.hRc}</span>
                        <span />
                        <span />
                    </div>
                    {(v.groups || []).map((g: Item, gI: number) => (
                        <React.Fragment key={g.key ?? gI}>
                            <div style={{ borderTop: '1px solid #dcdee3' }}>
                                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '4px 12px', padding: '18px 20px 6px 29px' }} className="sr-gh">
                                    <h2 style={{ margin: '0', fontSize: '17px', letterSpacing: '-0.02em' }}>{g.name}</h2>
                                    <span style={{ fontSize: '13px', color: '#5b6068' }}>{g.rule}</span>
                                </div>
                                {(g.rows || []).map((r: Item, rI: number) => (
                                    <React.Fragment key={r.key ?? rI}>
                                        <div className="sr-rw" style={{ borderBottom: '1px solid #f2f3f6', background: r.bg }}>
                                            <div className="sr-row sr-item" data-gone={r.gone || undefined}>
                                                <div className="sr-c-name" inert={r.gone} style={{ minWidth: '0', opacity: r.op }}>
                                                    <input className="sr-ghost" aria-label={v.t.hName} value={r.name} onChange={r.onName} style={{ boxSizing: 'border-box', width: '100%', height: '30px', padding: '0 8px', border: '1px solid transparent', borderRadius: '6px', background: 'transparent', fontSize: '15px', fontWeight: 700, textOverflow: 'ellipsis', textDecoration: r.gone ? 'line-through' : 'none' }} />
                                                    {!!r.sub && (
                                                        <>
                                                            <div style={{ padding: '0 9px', fontSize: '13px', color: '#5b6068', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.sub}</div>
                                                        </>
                                                    )}
                                                </div>
                                                <div className={r.calcCls} inert={r.gone} style={{ opacity: r.op, fontSize: '14px', color: '#393A40' }}>
                                                    {!!r.isOther && (
                                                        <>
                                                            <select aria-label={v.t.hCalc} value={r.basis} onChange={r.onBasis} style={{ width: '100%', height: '44px', padding: '0 8px', border: '1px solid #dcdee3', borderRadius: '8px', background: '#fff', fontSize: '14px' }}>
                                                                <option value="once">{v.t.b_once}</option>
                                                                <option value="person">{v.t.w_g}</option>
                                                                <option value="personS">{v.t.w_gs}</option>
                                                                <option value="day">{v.t.b_day}</option>
                                                                <option value="personDay">{v.t.b_personDay}</option>
                                                                <option value="night">{v.t.b_night}</option>
                                                            </select>
                                                        </>
                                                    )}
                                                    {!!r.isFuel && (
                                                        <>
                                                            <select aria-label={v.t.hCalc} value={r.mode} onChange={r.onMode} style={{ width: '100%', height: '44px', padding: '0 8px', border: '1px solid #dcdee3', borderRadius: '8px', background: '#fff', fontSize: '14px' }}><option value="liter">{v.t.byLiter}</option><option value="fixed">{v.t.byFixed}</option></select>
                                                        </>
                                                    )}
                                                    {!!r.isWho && (
                                                        <>
                                                            <select aria-label={v.t.hCalc} value={r.who} onChange={r.onWho} style={{ width: '100%', height: '44px', padding: '0 8px', border: '1px solid #dcdee3', borderRadius: '8px', background: '#fff', fontSize: '14px' }}><option value="g">{v.t.w_g}</option><option value="gs">{v.t.w_gs}</option></select>
                                                        </>
                                                    )}
                                                    {!!r.isStay && (
                                                        <>
                                                            <select aria-label={v.t.hCalc} value={r.per} onChange={r.onPer} style={{ width: '100%', height: '44px', padding: '0 8px', border: '1px solid #dcdee3', borderRadius: '8px', background: '#fff', fontSize: '14px' }}><option value="team">{v.t.p_team}</option><option value="rooms">{v.t.p_room}</option></select>
                                                        </>
                                                    )}
                                                    {!!r.isPlain && (
                                                        <>
                                                            {r.unit}
                                                        </>
                                                    )}
                                                </div>
                                                <div className="sr-c-price" inert={r.gone} style={{ opacity: r.op }}>
                                                    <span style={{ display: 'flex', alignItems: 'center', height: '44px', boxSizing: 'border-box', padding: '0 12px', border: `1px solid ${r.line}`, borderRadius: '8px', background: r.pbg }}>
                                                        <span className="sr-num" style={{ color: '#5b6068' }}>{r.pre}</span>
                                                        <input className="sr-num" data-price="1" aria-label={r.aria} inputMode="numeric" value={r.text} onChange={r.onPrice} onFocus={v.selAll} onKeyDown={v.next} placeholder={v.t.noPrice} style={{ flex: 1, width: '100%', minWidth: '0', border: '0', background: 'transparent', outline: '0', textAlign: 'right', fontSize: '17px', fontWeight: 700 }} />
                                                        <span style={{ color: '#5b6068' }}>{r.post}</span>
                                                    </span>
                                                    {!!(r.eg || r.was) && <div className="sr-num sr-eg">{!!r.was && <s>{r.was}</s>}{r.eg}</div>}
                                                </div>
                                                <div className="sr-c-rc" style={{ opacity: r.gone ? 1 : r.op }}>
                                                    {r.gone ? (
                                                        <button key="back" type="button" autoFocus onClick={r.back} aria-label={r.backL} style={{ width: '100%', height: '44px', padding: '0', border: '1px solid #212124', borderRadius: '8px', background: '#fff', color: '#212124', fontSize: '13px', fontWeight: 700, whiteSpace: 'nowrap', cursor: 'pointer' }}>{v.t.revert}</button>
                                                    ) : (
                                                    <button key="rc" type="button" role="switch checkbox" onClick={r.onRc} aria-checked={r.rc} aria-label={r.rcL} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', width: '100%', height: '44px', padding: '0 4px', border: `1px solid ${r.rcLine}`, borderRadius: '8px', background: r.rcBg, color: r.rcInk, fontSize: '13px', fontWeight: 700, whiteSpace: 'nowrap', cursor: 'pointer' }}>
                                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={r.rcIcon} /></svg>
                                                        {r.rcT}
                                                    </button>
                                                    )}
                                                </div>
                                                {!r.gone && (
                                                    <button type="button" className="sr-c-del" onClick={r.del} aria-label={r.delL} title={v.t.del} style={{ display: 'grid', placeItems: 'center', width: '44px', height: '44px', border: '0', borderRadius: '8px', background: 'transparent', color: '#4d5159', cursor: 'pointer' }}>
                                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>
                                                    </button>
                                                )}
                                                {!r.gone && <button type="button" className="sr-c-open" onClick={r.toggle} aria-expanded={r.open} aria-label={v.t.detail} style={{ display: 'grid', placeItems: 'center', width: '44px', height: '44px', border: '0', borderRadius: '8px', background: 'transparent', cursor: 'pointer' }}>
                                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#4d5159" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: `rotate(${r.rot})` }}><path d="M6 9l6 6 6-6" /></svg>
                                                </button>}
                                            </div>
                                            {!!r.open && (
                                                <>
                                                    <div style={{ margin: '0 12px 14px 20px', padding: '18px', borderRadius: '10px', background: '#f2f3f6', display: 'grid', gap: '14px' }}>
                                                        <div className="sr-two" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '14px' }}>
                                                            <label style={{ display: 'grid', gap: '6px', fontSize: '13px', fontWeight: 700 }}>
                                                                {v.t.guideName}
                                                                <input value={r.label} onChange={r.onLabel} style={{ boxSizing: 'border-box', width: '100%', height: '44px', padding: '0 12px', border: `1px solid ${r.labelLine}`, borderRadius: '8px', background: '#fff', fontSize: '15px', fontWeight: 400 }} />
                                                                <span style={{ fontWeight: 400, color: r.labelInk }}>{v.t.guideHint}</span>
                                                            </label>
                                                            {!!r.hasKw && (
                                                                <>
                                                                    <label style={{ display: 'grid', gap: '6px', fontSize: '13px', fontWeight: 700, alignContent: 'start' }}>
                                                                        {v.t.kw}
                                                                        <input value={r.kw} onChange={r.onKw} placeholder={v.t.kwPh} style={{ boxSizing: 'border-box', width: '100%', height: '44px', padding: '0 12px', border: '1px solid #d1d3d8', borderRadius: '8px', background: '#fff', fontSize: '15px', fontWeight: 400 }} />
                                                                        <span style={{ fontWeight: 400, color: '#5b6068' }}>{v.t.kwHint}</span>
                                                                    </label>
                                                                </>
                                                            )}
                                                        </div>
                                                        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px 22px' }}>
                                                            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', minHeight: '44px', cursor: 'pointer' }}>
                                                                <input type="checkbox" checked={r.active} onChange={r.onActive} style={{ width: '20px', height: '20px', accentColor: '#067661' }} />
                                                                {v.t.active}
                                                            </label>
                                                            {!!r.hasAuto && (
                                                                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', minHeight: '44px', cursor: 'pointer' }}>
                                                                    <input type="checkbox" checked={r.auto} onChange={r.onAuto} style={{ width: '20px', height: '20px', accentColor: '#067661' }} />
                                                                    {v.x.auto}
                                                                </label>
                                                            )}
                                                            {!!r.isOther && (
                                                                <>
                                                                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                                                                        {v.t.minDays}
                                                                        <input inputMode="numeric" value={r.minDays} onChange={r.onMin} placeholder="–" style={{ width: '56px', height: '44px', boxSizing: 'border-box', border: '1px solid #d1d3d8', borderRadius: '8px', background: '#fff', textAlign: 'center', fontSize: '15px' }} />
                                                                    </label>
                                                                </>
                                                            )}
                                                            <button type="button" onClick={r.del} style={{ marginLeft: 'auto', height: '44px', padding: '0 14px', border: '0', borderRadius: '8px', background: 'transparent', color: '#9D2E34', fontSize: '14px', fontWeight: 700, cursor: 'pointer' }}>{v.t.del}</button>
                                                        </div>
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    </React.Fragment>
                                ))}
                                {!!g.stayEmpty && (
                                    <>
                                        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px 14px', padding: '8px 20px 10px 29px', color: '#5b6068' }}>
                                            <span>{v.t.stayEmpty}</span>
                                            <button type="button" onClick={v.addStays} style={{ height: '40px', padding: '0 14px', border: '1px solid #212124', borderRadius: '8px', background: '#fff', color: '#212124', fontSize: '14px', fontWeight: 700, cursor: 'pointer' }}>{v.t.addStays}</button>
                                        </div>
                                    </>
                                )}
                                {!!g.canAdd && (
                                    <>
                                        <div className="sr-addrow" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 190px 236px', gap: '16px', alignItems: 'center', padding: '6px 12px 12px 20px' }}>
                                            <input className="sr-add" aria-label={g.addPh} value={g.newName} onChange={g.onNewName} onKeyDown={g.enter} placeholder={g.addPh} style={{ boxSizing: 'border-box', width: '100%', height: '44px', padding: '0 9px', border: `1px solid ${g.addLine}`, borderRadius: '8px', background: 'transparent', fontSize: '14px' }} />
                                            {!!g.typing && (
                                                <>
                                                    <input className="sr-num" aria-label={v.t.hPrice} value={g.newPrice} onChange={g.onNewPrice} onKeyDown={g.enter} inputMode="numeric" placeholder="0₮" style={{ boxSizing: 'border-box', width: '100%', height: '44px', padding: '0 12px', border: '1px solid #212124', borderRadius: '8px', background: '#fff', textAlign: 'right', fontSize: '17px', fontWeight: 700 }} />
                                                    <button type="button" onClick={g.add} style={{ justifySelf: 'start', height: '44px', padding: '0 18px', border: '0', borderRadius: '8px', background: '#212124', color: '#fff', fontSize: '14px', fontWeight: 700, cursor: 'pointer' }}>{v.t.add}</button>
                                                </>
                                            )}
                                        </div>
                                    </>
                                )}
                            </div>
                        </React.Fragment>
                    ))}
                    {!!v.nothing && (
                        <>
                            <div style={{ padding: '40px 20px', borderTop: '1px solid #eaebee', textAlign: 'center', fontSize: '15px' }}>{v.t.allDone}</div>
                        </>
                    )}
                </section>
            </div>
            {!!v.dirty && (
                <>
                    <div role="status" style={{ position: 'sticky', bottom: 'var(--ss-bottom)', zIndex: 5, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px 14px', marginTop: '16px', padding: '12px 12px 12px 20px', borderRadius: '12px', background: '#212124', color: '#fff', boxShadow: '0 8px 24px rgba(0,0,0,.2)' }}>
                        <div style={{ flex: '1 1 240px', minWidth: '0' }}>
                            <b>{v.dirtyText}</b>
                            <div style={{ fontSize: '13px', color: '#d1d3d8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v.dirtyList}</div>
                        </div>
                        <button type="button" onClick={v.revert} style={{ height: '44px', padding: '0 14px', border: '0', borderRadius: '8px', background: 'transparent', color: '#fff', fontSize: '14px', cursor: 'pointer' }}>{v.t.revert}</button>
                        <button type="button" onClick={v.save} disabled={v.badLabel} style={{ opacity: v.badLabel ? 0.5 : 1, height: '44px', padding: '0 24px', border: '0', borderRadius: '8px', background: '#36D1A7', color: '#032B25', fontSize: '15px', fontWeight: 700, cursor: 'pointer' }}>{v.t.save}</button>
                    </div>
                </>
            )}
            {!!v.savedMsg && (
                <>
                    <div role="status" style={{ position: 'sticky', bottom: 'var(--ss-bottom)', width: 'fit-content', margin: '16px auto 0', padding: '12px 20px', borderRadius: '99px', background: '#075E4E', color: '#fff', fontWeight: 700 }}>{v.t.saved}</div>
                </>
            )}
        </main>
    </div>
);
