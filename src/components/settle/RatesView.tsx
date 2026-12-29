import React from 'react';
import type { Item } from './view';

/** 단가 칸 — 비어 있으면 노란 칸 */
const PriceBox: React.FC<{ v: Item; miss: boolean; post: string; inputProps: React.InputHTMLAttributes<HTMLInputElement> }> = ({ v, miss, post, inputProps }) => (
    <span className={miss ? 'sr-bx sr-miss' : 'sr-bx'}>
        <input className="sr-num" data-price="1" onFocus={v.selAll} onKeyDown={v.next} {...inputProps} />
        <span className="sr-num" style={{ marginLeft: '3px', color: '#5b6068' }}>{post}</span>
    </span>
);

/** 정산 단가표 모양 — 오너 디자인(2026-12-29 17:44판) 그대로. 줄마다 삭제 버튼만 오너 요청으로 더했다 */
export const RatesView: React.FC<{ v: Item }> = ({ v }) => (
    <div className="sr-pg" style={{ minHeight: '100%', background: '#f2f3f6', color: '#212124', fontFamily: 'var(--ss-font)', fontSize: '14px', lineHeight: 1.45, letterSpacing: '-0.01em' }}>
        <main className="sr-main" style={{ maxWidth: '1176px', margin: '0 auto', padding: '32px 28px 40px', boxSizing: 'border-box' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: '16px' }}>
                <div style={{ flex: '1 1 320px', minWidth: '0' }}>
                    <h1 style={{ margin: '0', fontSize: '28px', lineHeight: 1.3, letterSpacing: '-0.02em' }}>{v.t.title}</h1>
                    <p style={{ margin: '4px 0 0', fontSize: '15px', color: '#5b6068' }}>{v.t.desc}</p>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}>
                    <button type="button" onClick={v.togglePaste} aria-expanded={v.pasteOpen} style={{ height: '44px', padding: '0 12px', border: '0', background: 'transparent', color: '#067661', fontSize: '14px', fontWeight: 700, cursor: 'pointer' }}>{v.t.paste}</button>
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
                <div className="sr-cols">
                    {v.cols.map((col: Item, cI: number) => (
                        <div className="sr-col" key={cI}>
                            {col.groups.map((g: Item) => (
                                <section key={g.key} style={{ border: '1px solid #eaebee', borderRadius: '14px', background: '#fff', padding: '18px 0 8px' }}>
                                    <h2 className="sr-gh" style={{ margin: '0', padding: '0 24px 6px', fontSize: '18px', letterSpacing: '-0.02em' }}>{g.name}</h2>
                                    {g.isFuel && (
                                        <label className="sr-ln">
                                            <span style={{ fontSize: '15px', fontWeight: 700 }}>{v.t.fuelL}</span>
                                            <PriceBox v={v} miss={!v.fuelText} post="₮" inputProps={{ inputMode: 'numeric', value: v.fuelText, onChange: v.onFuel, placeholder: v.t.noPrice }} />
                                        </label>
                                    )}
                                    {g.rows.map((r: Item) => (
                                        <div key={r.key}>
                                            <div className="sr-ln" data-gone={r.gone || undefined}>
                                                <button type="button" className="sr-nm" onClick={r.toggle} disabled={r.gone} aria-expanded={r.open} title={r.name} style={{ opacity: r.op }}>
                                                    <span className="sr-t" style={{ textDecoration: r.gone ? 'line-through' : 'none' }}>{r.name}</span>
                                                    <span className="sr-un">
                                                        <span>{r.unit}</span>
                                                        {!r.gone && <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: `rotate(${r.rot})` }}><path d="M6 9l6 6 6-6" /></svg>}
                                                    </span>
                                                </button>
                                                {r.gone ? (
                                                    <button key="back" type="button" className="sr-back" autoFocus onClick={r.back} aria-label={r.backL}>{v.t.revert}</button>
                                                ) : (
                                                    <span key="price" style={{ opacity: r.op, minWidth: '0' }}><PriceBox v={v} miss={r.miss} post={r.post} inputProps={{ 'aria-label': r.aria, inputMode: 'numeric', value: r.text, onChange: r.onPrice, placeholder: v.t.noPrice, id: `sr-${r.key}` }} /></span>
                                                )}
                                                {!r.gone && (
                                                    <button type="button" className="sr-del" onClick={r.del} aria-label={r.delL} title={v.t.del}>
                                                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>
                                                    </button>
                                                )}
                                            </div>
                                            {r.open && (
                                                <div className="sr-set" style={{ display: 'grid', gap: '14px', margin: '4px 0 10px', padding: '18px 24px', background: '#f7f8fa' }}>
                                                    <label style={{ display: 'grid', gap: '6px', fontSize: '13px', fontWeight: 700 }}>
                                                        {v.t.hName}
                                                        <input className="sr-in" value={r.name} onChange={r.onName} style={{ borderColor: r.bad && r.sameLabel ? '#DB3743' : '#d1d3d8' }} />
                                                        {r.bad && r.sameLabel && <span style={{ fontWeight: 400, color: '#9D2E34' }}>{v.t.guideHint}</span>}
                                                    </label>
                                                    {r.opts.length > 0 && (
                                                        <div style={{ display: 'grid', gap: '6px' }}>
                                                            <b style={{ fontSize: '13px' }}>{v.t.hCalc}</b>
                                                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                                                {r.opts.map((o: Item) => (
                                                                    <button key={o.name} type="button" onClick={o.pick} aria-pressed={o.on} style={{ minHeight: '44px', padding: '0 14px', border: `1px solid ${o.line}`, borderRadius: '8px', background: o.bg, color: o.ink, fontSize: '14px', fontWeight: 700, cursor: 'pointer' }}>{o.name}</button>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}
                                                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '6px 16px' }}>
                                                        <label className="sr-ck"><input type="checkbox" checked={r.rc} onChange={r.onRc} />{v.t.needRc}</label>
                                                        <button type="button" onClick={r.toggleMore} aria-expanded={r.more} style={{ height: '44px', padding: '0', border: '0', background: 'transparent', color: '#4d5159', fontSize: '14px', fontWeight: 700, cursor: 'pointer' }}>{r.more ? v.t.less : v.t.more}</button>
                                                    </div>
                                                    {r.more && (
                                                        <>
                                                            <label style={{ display: 'grid', gap: '6px', fontSize: '13px', fontWeight: 700 }}>
                                                                {v.t.guideName}
                                                                <input className="sr-in" value={r.label} onChange={r.onLabel} style={{ borderColor: r.bad ? '#DB3743' : '#d1d3d8' }} />
                                                                <span style={{ fontWeight: 400, color: r.bad ? '#9D2E34' : '#5b6068' }}>{v.t.guideHint}</span>
                                                            </label>
                                                            {r.hasKw && (
                                                                <label style={{ display: 'grid', gap: '6px', fontSize: '13px', fontWeight: 700 }}>
                                                                    {v.t.kw}
                                                                    <input className="sr-in" value={r.kw} onChange={r.onKw} placeholder={v.t.kwPh} />
                                                                    <span style={{ fontWeight: 400, color: '#5b6068' }}>{v.t.kwHint}</span>
                                                                </label>
                                                            )}
                                                            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 22px' }}>
                                                                <label className="sr-ck"><input type="checkbox" checked={r.active} onChange={r.onActive} />{v.t.active}</label>
                                                                {r.hasAuto && <label className="sr-ck"><input type="checkbox" checked={r.auto} onChange={r.onAuto} />{v.x.auto}</label>}
                                                                {r.hasMin && <label className="sr-ck">{v.t.minDays}<input inputMode="numeric" value={r.minDays} onChange={r.onMin} placeholder="–" className="sr-in sr-num" style={{ width: '56px', padding: '0', textAlign: 'center' }} /></label>}
                                                            </div>
                                                        </>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                    {g.stayEmpty && (
                                        <div className="sr-ln"><button type="button" onClick={v.addStays} style={{ gridColumn: '1 / -1', justifySelf: 'start', height: '44px', padding: '0', border: '0', background: 'transparent', color: '#067661', fontSize: '15px', fontWeight: 700, cursor: 'pointer' }}>{v.t.addStays}</button></div>
                                    )}
                                    <div className="sr-ln">
                                        <input className="sr-add" aria-label={`${g.name} ${g.addPh}`} value={g.newName} onChange={g.onNewName} onKeyDown={g.enter} placeholder={g.addPh} style={{ boxSizing: 'border-box', width: '100%', height: '44px', padding: '0', border: '0', background: 'transparent', fontSize: '15px' }} />
                                        {g.typing && <button type="button" onClick={g.add} style={{ height: '44px', border: '0', borderRadius: '8px', background: '#212124', color: '#fff', fontSize: '14px', fontWeight: 700, cursor: 'pointer' }}>{v.t.add}</button>}
                                    </div>
                                </section>
                            ))}
                            {col.rate && (
                                <section className="sr-yen" style={{ border: '1px solid #eaebee', borderRadius: '14px', background: '#fff', padding: '8px 0' }}>
                                    <label className="sr-ln">
                                        <span style={{ fontSize: '15px', fontWeight: 700 }}>{v.t.yenL}</span>
                                        <PriceBox v={v} miss={v.yenMiss} post="₮" inputProps={{ inputMode: 'decimal', value: v.yenText, onChange: v.onYen, placeholder: '0' }} />
                                    </label>
                                </section>
                            )}
                        </div>
                    ))}
                </div>
            </div>
            {!!v.dirty && (
                <div role="status" style={{ position: 'sticky', bottom: 'var(--ss-bottom)', zIndex: 5, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px 14px', marginTop: '16px', padding: '12px 12px 12px 20px', borderRadius: '12px', background: '#212124', color: '#fff', boxShadow: '0 8px 24px rgba(0,0,0,.2)' }}>
                    <div style={{ flex: '1 1 240px', minWidth: '0' }}>
                        <b>{v.dirtyText}</b>
                        <div style={{ fontSize: '13px', color: '#d1d3d8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v.dirtyList}</div>
                    </div>
                    <button type="button" onClick={v.revert} style={{ height: '44px', padding: '0 14px', border: '0', borderRadius: '8px', background: 'transparent', color: '#fff', fontSize: '14px', cursor: 'pointer' }}>{v.t.revert}</button>
                    <button type="button" onClick={v.save} disabled={v.badLabel} style={{ height: '44px', padding: '0 24px', border: '0', borderRadius: '8px', background: '#36D1A7', color: '#032B25', fontSize: '15px', fontWeight: 700, cursor: 'pointer', opacity: v.badLabel ? 0.5 : 1 }}>{v.t.save}</button>
                </div>
            )}
            {!!v.savedMsg && <div role="status" style={{ position: 'sticky', bottom: 'var(--ss-bottom)', width: 'fit-content', margin: '16px auto 0', padding: '12px 20px', borderRadius: '99px', background: '#075E4E', color: '#fff', fontWeight: 700 }}>{v.t.saved}</div>}
        </main>
    </div>
);
