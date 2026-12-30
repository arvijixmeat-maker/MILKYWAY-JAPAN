import React from 'react';
import { SdIcon, type SdIconName } from '../seed/icons';
import { CONFIRMED, MAILED, NOT_SENT, REPLIED } from './stayData';

/** 수배 상태 알약 — 동그란 아이콘 + 글자 */
const PILLS: Record<string, { icon: SdIconName; tone: string; label: string }> = {
    '수배 확정': { icon: 'check', tone: 'mint', label: '수배 확정' },
    '수배 중': { icon: 'clock', tone: 'red', label: '수배 중' },
    미배정: { icon: 'bed', tone: '', label: '미배정' },
    [CONFIRMED]: { icon: 'check', tone: 'mint', label: '수배 확정' },
    [NOT_SENT]: { icon: 'send', tone: '', label: '수배 미발송' },
    [MAILED]: { icon: 'mail', tone: '', label: '메일 발송됨' },
    [REPLIED]: { icon: 'inbox', tone: '', label: '회신 수신' },
};
export const StayPill: React.FC<{ state?: string }> = ({ state }) => {
    const p = PILLS[state || NOT_SENT] || { icon: 'clock' as const, tone: '', label: state || '' };
    return <span className={`sdx-stay-pill ${p.tone}`}><i><SdIcon name={p.icon} size={12} /></i>{p.label}</span>;
};

/** 일차마다 한 칸 — on 이 참이면 민트 */
export const Segments: React.FC<{ on: boolean[]; height?: number }> = ({ on, height = 8 }) => (
    <div className="sdx-segs" aria-hidden="true">{on.map((v, i) => <span key={i} className={v ? 'on' : undefined} style={{ height }} />)}</div>
);

/** 숙소 사진 48px — 사진이 없으면 침대 아이콘, 숙소가 없으면 점선 */
export const StayThumb: React.FC<{ src?: string; empty?: boolean }> = ({ src, empty }) => (
    src ? <img className="sdx-stay-thumb" src={src} alt="" loading="lazy" /> : <span className={`sdx-stay-thumb${empty ? ' is-blank' : ''}`}><SdIcon name="bed" size={22} /></span>
);

export const Chip: React.FC<{ on: boolean; onClick: () => void; children: React.ReactNode }> = ({ on, onClick, children }) => (
    <button type="button" className="sdx-region" aria-pressed={on} onClick={onClick}>{children}</button>
);
