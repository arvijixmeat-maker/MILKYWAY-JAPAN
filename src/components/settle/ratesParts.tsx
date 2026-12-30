import React from 'react';
import { SdIcon } from '../admin/seed/icons';
import { s } from '../admin/seed/style';
import { OLD, REGIONS, T, WAYS, type Way } from './ratesText';

/** 정산 단가표의 줄 부품 — 오너 디자인(2026-12-30 「정산 단가표」) 값 그대로 */

const Tick: React.FC<{ on: boolean }> = ({ on }) => <span style={{ display: 'flex', visibility: on ? 'visible' : 'hidden' }}><SdIcon name="check" size={18} /></span>;

export const WayMenu: React.FC<{ way: Way | ''; was?: Way | ''; rc: boolean; open: boolean; toggle: () => void; onWay: (w: Way) => void; onRc: () => void }> = ({ way, was, rc, open, toggle, onWay, onRc }) => {
    const label = [...WAYS, ...OLD].find((w) => w[0] === way)?.[1] || T.way;
    const list = [...OLD.filter((w) => w[0] === was || w[0] === way), ...WAYS];
    return (
        <div className="rt-pop">
            <button type="button" className="rt-way" onClick={toggle} aria-haspopup="menu" aria-expanded={open} aria-label={`${T.way}: ${label}${rc ? `, ${T.receipt}` : ''}`}>
                {label}
                {rc && <span title={T.receipt} style={{ display: 'flex' }}><SdIcon name="slip" size={15} /></span>}
                <SdIcon name="down" size={14} />
            </button>
            {open && (
                <div role="menu" className="rt-menu" style={s('top:42px;width:250px')}>
                    {list.map(([k, t, sub]) => (
                        <button key={k} type="button" role="menuitemradio" aria-checked={way === k} onClick={() => onWay(k)} className="rt-opt" style={s('min-height:52px;padding:7px 10px')}>
                            <span>
                                <b style={s('display:block;font-size:14px;line-height:135%')}>{t}</b>
                                <span style={s('display:block;font-size:13px;line-height:150%;color:(gray-700)')}>{sub}</span>
                            </span>
                            <Tick on={way === k} />
                        </button>
                    ))}
                    <div style={s('margin:6px 0 0;padding:6px 0 0;border-top:1px solid (gray-200)')}>
                        <button type="button" role="menuitemcheckbox" aria-checked={rc} onClick={onRc} className="rt-opt" style={s('height:44px;font-weight:bold')}>
                            <SdIcon name="slip" size={18} />
                            <span style={{ flex: 1 }}>{T.receipt}</span>
                            <Tick on={rc} />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export const RegionMenu: React.FC<{ region: string; open: boolean; toggle: () => void; onPick: (r: string) => void }> = ({ region, open, toggle, onPick }) => {
    const label = REGIONS.find((r) => r[0] === region)?.[1] || T.pickRegion;
    return (
        <div className="rt-pop" style={{ marginLeft: -8 }}>
            <button type="button" className={`rt-way rt-reg${region ? '' : ' none'}`} onClick={toggle} aria-haspopup="menu" aria-expanded={open} aria-label={`${T.region}: ${label}`}>
                <SdIcon name="map" size={14} />{label}<SdIcon name="down" size={14} />
            </button>
            {open && (
                <div role="menu" className="rt-menu" style={s('top:32px;width:210px')}>
                    {REGIONS.map(([k, t]) => (
                        <button key={k} type="button" role="menuitemradio" aria-checked={region === k} onClick={() => onPick(k)} className="rt-opt" style={s('min-height:40px')}>{t}<Tick on={region === k} /></button>
                    ))}
                </div>
            )}
        </div>
    );
};

/** 금액 칸 — 비었거나 1₮ 이면 노란 칸 */
export const MoneyBox: React.FC<React.InputHTMLAttributes<HTMLInputElement> & { low?: boolean; post?: string; k: string }> = ({ low, post = '₮', k, ...rest }) => (
    <div className={`rt-price${low ? ' low' : ''}`}>
        <input className="num" data-k={k} autoComplete="off" {...rest} />
        <span>{post}</span>
    </div>
);
