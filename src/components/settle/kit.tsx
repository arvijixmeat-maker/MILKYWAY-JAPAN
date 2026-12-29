import React, { useEffect } from 'react';

/** 정산 화면 넷이 같이 쓰는 숫자 · 글 도우미 */
export const INK = '#212124';
export const HANGUL = /[ᄀ-ᇿ㄰-㆏가-힯]/;
export const num = (v: unknown): number => { const n = Number(String(v ?? '').replace(/[^\d.]/g, '')); return Number.isFinite(n) ? n : 0; };
export const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
export const tug = (n: number) => `${fmt(n)}₮`;
export const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
export const newId = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** 'YYYY-MM-DD' → 8/13 */
export const md = (d: string) => (/^\d{4}-\d{2}-\d{2}/.test(d) ? `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}` : '');
export const weekday = (d: string) => (/^\d{4}-\d{2}-\d{2}/.test(d) ? new Date(`${d.slice(0, 10)}T00:00:00Z`).getUTCDay() : -1);
export const addDays = (d: string, n: number) => {
    if (!/^\d{4}-\d{2}-\d{2}/.test(d)) return '';
    const x = new Date(`${d.slice(0, 10)}T00:00:00Z`);
    x.setUTCDate(x.getUTCDate() + n);
    return x.toISOString().slice(0, 10);
};

/** 몽골어 · 한국어 전환 단추(디자인의 알약 모양) 값 */
export const langPills = (lang: string, set: (l: 'mn' | 'ko') => void) => ({
    isMn: lang === 'mn', isKo: lang === 'ko', toMn: () => set('mn'), toKo: () => set('ko'),
    mnBg: lang === 'mn' ? INK : 'transparent', mnInk: lang === 'mn' ? '#fff' : '#5b6068',
    koBg: lang === 'ko' ? INK : 'transparent', koInk: lang === 'ko' ? '#fff' : '#5b6068',
});

/** 저장하지 못한 이유 · 짧은 알림 — 누르거나 잠시 뒤 사라짐 */
export const Toast: React.FC<{ text: string; tone?: 'ok' | 'bad'; onClose: () => void }> = ({ text, tone = 'bad', onClose }) => {
    useEffect(() => {
        if (!text) return;
        const id = window.setTimeout(onClose, tone === 'ok' ? 3500 : 9000);
        return () => window.clearTimeout(id);
    }, [text, tone, onClose]);
    if (!text) return null;
    return <button type="button" className="ss-toast" data-tone={tone} role={tone === 'ok' ? 'status' : 'alert'} onClick={onClose}>{text}</button>;
};

/** 복사 — 막힌 브라우저에서는 예전 방식으로 */
export const copyText = async (text: string): Promise<boolean> => {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* 아래로 */ }
    try {
        const el = document.createElement('textarea');
        el.value = text;
        el.style.cssText = 'position:fixed;opacity:0';
        document.body.appendChild(el);
        el.select();
        const ok = document.execCommand('copy');
        el.remove();
        return ok;
    } catch { return false; }
};
