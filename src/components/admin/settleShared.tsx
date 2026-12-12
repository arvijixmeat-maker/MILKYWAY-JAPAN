import React, { useEffect } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { SettleLang } from './settleLang';

/**
 * 정산 화면 공용 조각(2026-12-12) — 정산 단가표 · 가이드 정산 목록 · 투어별 정산 상세가 같이 씀.
 * 숫자는 Montserrat(가이드 링크와 같은 글꼴, 이 화면에서만 Google Fonts 링크를 붙임) + 글은 Pretendard.
 * 수익 = 판매가(예약 합계 ¥) − 원가(정산서 줄: 실제가 있으면 실제, 없으면 예정 ₮ ÷ 환율).
 */

export const useMontserrat = () => useEffect(() => {
    if (document.getElementById('mw-font-montserrat')) return;
    const l = document.createElement('link');
    l.id = 'mw-font-montserrat'; l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Montserrat:wght@500;700&display=swap';
    document.head.appendChild(l);
}, []);

const fmt = (n: number) => Math.round(Math.abs(n || 0)).toLocaleString('ja-JP');
export const tugOf = (n: number) => `${n < 0 ? '−' : ''}₮${fmt(n)}`;
export const yenOf = (n: number) => `${n < 0 ? '−' : ''}¥${fmt(n)}`;
export const pctOf = (n: number | null) => (n === null ? '—' : `${(Math.round(n * 1000) / 10).toFixed(1)}%`);

/** 정산서 줄의 원가(₮) — 실제가 있으면 실제, 없으면 예정 */
export const costOfRow = (r: { qty: number; unit: number; actual: number | null }) => (r.actual ?? Math.round((r.qty || 0) * (r.unit || 0)));

export interface Profit { sales: number; costTug: number; rate: number; costYen: number | null; profit: number | null; margin: number | null }
/** 판매가 ¥ · 원가 ₮ · 환율(¥1 = ₮) → 원가 ¥ · 수익 ¥ · 마진율. 환율이 없으면 ¥ 계산 없음 */
export const profitOf = (sales: number, costTug: number, rate: number): Profit => {
    if (!rate) return { sales, costTug, rate, costYen: null, profit: null, margin: null };
    const costYen = Math.round(costTug / rate);
    const profit = sales - costYen;
    return { sales, costTug, rate, costYen, profit, margin: sales > 0 ? profit / sales : null };
};

/** 마진 판단 — 손실 · 낮음(15% 미만) · 보통 */
export type MarginTone = 'loss' | 'low' | 'ok' | 'none';
export const LOW_MARGIN = 0.15;
export const marginTone = (p: Profit): MarginTone =>
    (p.profit === null ? 'none' : p.profit < 0 ? 'loss' : (p.margin ?? 0) < LOW_MARGIN ? 'low' : 'ok');
export const TONE_STYLE: Record<MarginTone, React.CSSProperties> = {
    loss: { background: 'var(--mw-error-soft)', color: 'var(--mw-error-text)' },
    low: { background: 'var(--mw-warn-soft)', color: 'var(--mw-warn-ink)' },
    ok: { background: 'var(--mw-green-50)', color: 'var(--mw-green-700)' },
    none: { background: 'var(--mw-gray-100)', color: 'var(--mw-muted)' },
};

export const MarginChip: React.FC<{ p: Profit; L: (s: string) => string }> = ({ p, L }) => {
    const tone = marginTone(p);
    const text = tone === 'none' ? L('환율 없음') : tone === 'loss' ? `${L('손실')} ${pctOf(p.margin)}` : pctOf(p.margin);
    return (
        <span className="st-num" style={{ ...TONE_STYLE[tone], display: 'inline-flex', alignItems: 'center', height: 24, padding: '0 8px', borderRadius: 999, fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap' }}>
            {text}
        </span>
    );
};

/** − 숫자 + 버튼 */
export const Stepper: React.FC<{ value: number; onChange: (n: number) => void; min?: number; max?: number; label: string; unit?: string }> = ({ value, onChange, min = 0, max = 99, label, unit }) => {
    const btn: React.CSSProperties = {
        width: 40, height: 40, borderRadius: 8, border: '1px solid var(--mw-line)', background: 'var(--mw-surface)', color: 'var(--mw-ink)',
        display: 'grid', placeItems: 'center', cursor: 'pointer', padding: 0,
    };
    return (
        <div style={{ display: 'grid', gap: 6 }}>
            <span style={{ fontSize: 12, color: 'var(--mw-muted)' }}>{label}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button type="button" style={{ ...btn, opacity: value <= min ? 0.4 : 1 }} disabled={value <= min} aria-label={`${label} −1`} onClick={() => onChange(Math.max(min, value - 1))}>
                    <Minus size={16} strokeWidth={1.5} />
                </button>
                <span className="st-num" style={{ minWidth: 44, textAlign: 'center', fontSize: 22, fontWeight: 700 }}>
                    {value}{unit && <span style={{ fontSize: 13, fontWeight: 400, color: 'var(--mw-muted)', marginLeft: 2, fontFamily: 'var(--font-sans)' }}>{unit}</span>}
                </span>
                <button type="button" style={{ ...btn, opacity: value >= max ? 0.4 : 1 }} disabled={value >= max} aria-label={`${label} +1`} onClick={() => onChange(Math.min(max, value + 1))}>
                    <Plus size={16} strokeWidth={1.5} />
                </button>
            </div>
        </div>
    );
};

/** 몽골어 / 한국어 두 칸 스위치 */
export const LangSwitch: React.FC<{ lang: SettleLang; setLang: (l: SettleLang) => void }> = ({ lang, setLang }) => (
    <div role="radiogroup" aria-label="언어 · Хэл" style={{ display: 'inline-flex', border: '1px solid var(--mw-line)', borderRadius: 999, padding: 2, background: 'var(--mw-surface)' }}>
        {([['mn', 'MN'], ['ko', 'KO']] as const).map(([v, t]) => (
            <button key={v} type="button" role="radio" aria-checked={lang === v} onClick={() => setLang(v)}
                style={{
                    height: 28, padding: '0 12px', borderRadius: 999, border: 0, font: 'inherit', fontSize: 12, cursor: 'pointer',
                    fontWeight: lang === v ? 700 : 400, background: lang === v ? 'var(--mw-accent)' : 'transparent', color: lang === v ? 'var(--mw-on-dark)' : 'var(--mw-muted)',
                }}>{t}</button>
        ))}
    </div>
);

/** 얇은 비율 막대(회색) */
export const Bar: React.FC<{ ratio: number; strong?: boolean }> = ({ ratio, strong }) => (
    <div style={{ height: 4, borderRadius: 999, background: 'var(--mw-gray-100)', overflow: 'hidden' }}>
        <div style={{ width: `${Math.max(0, Math.min(1, ratio)) * 100}%`, height: '100%', background: strong ? 'var(--mw-primary)' : 'var(--mw-gray-300)' }} />
    </div>
);

export const panel: React.CSSProperties = { border: '1px solid var(--mw-line)', borderRadius: 8, background: 'var(--mw-surface)' };
export const eyebrow: React.CSSProperties = { fontSize: 12, fontWeight: 700, color: 'var(--mw-muted)', letterSpacing: '0.02em' };
