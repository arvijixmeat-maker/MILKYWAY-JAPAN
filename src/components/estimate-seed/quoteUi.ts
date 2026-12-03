import { useCallback, useEffect, useState, type CSSProperties, type RefObject } from 'react';
import { useNavigate } from 'react-router-dom';
import { SEED } from '../../design-system';

/* Style constants and helpers of the custom-quote pages (kept out of the component files for fast refresh). */

export const Q_CHECK = 'M5 12.5l4.5 4.5L19 7.5';
export const Q_RED = SEED.color.danger;

export const Q_INPUT: CSSProperties = {
    width: '100%', height: 50, boxSizing: 'border-box', padding: '0 16px', border: `1px solid ${SEED.color.gray200}`, borderRadius: SEED.radius.medium,
    fontFamily: 'inherit', fontSize: 15, color: SEED.color.gray900, background: SEED.color.gray00, outline: 'none',
};

export const errBorder = (bad: boolean): CSSProperties => (bad ? { borderColor: Q_RED } : {});

/** Scrolls to a form section; the sections carry scroll-margin for the sticky header. */
export const scrollToSection = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

/** Navigate and start the new page at the top (the app has no global scroll reset). */
export function useQGo() {
    const navigate = useNavigate();
    return useCallback((to: string) => {
        navigate(to);
        window.scrollTo(0, 0);
    }, [navigate]);
}

/** The PC flow row turns into a list when its column is narrow (1024px window). */
export const Q_CSS = '.q-flowwrap{container-type:inline-size}@container (max-width:540px){.q-flow{flex-direction:column;gap:10px!important}.q-flow .q-flow-arrow{display:none!important}}';

/**
 * Sticky offset for a side column: `top` while it fits the window, otherwise pinned by its
 * bottom edge so the button at its end stays on screen.
 */
export function useStickyTop(ref: RefObject<HTMLElement | null>, top: number) {
    const [value, setValue] = useState(top);
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const update = () => setValue(Math.min(top, window.innerHeight - el.offsetHeight - 16));
        update();
        const ro = new ResizeObserver(update);
        ro.observe(el);
        window.addEventListener('resize', update);
        return () => {
            ro.disconnect();
            window.removeEventListener('resize', update);
        };
    }, [ref, top]);
    return value;
}

const JP_WEEK = ['日', '月', '火', '水', '木', '金', '土'];

/**
 * 「2027年8月1日（日）」 / 「2027年8月1日 14:30」 for a date or datetime-local value.
 * The browser draws its own field text in the visitor's OS language, so the quote form shows this instead.
 */
export function jpDateText(value: string, time: boolean, week = true): string {
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(value);
    if (!m) return '';
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    const day = `${y}年${mo}月${d}日`;
    if (time) return m[4] ? `${day} ${m[4]}:${m[5]}` : day;
    if (!week) return day;
    return `${day}（${JP_WEEK[new Date(y, mo - 1, d).getDay()]}）`;
}
