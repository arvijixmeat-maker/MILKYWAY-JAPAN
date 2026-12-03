import { useCallback, useState } from 'react';

/** Joins class names, skipping empty ones. */
export const cx = (...names: Array<string | false | null | undefined>) => names.filter(Boolean).join(' ');

/** `data-*` flag: present when true, absent otherwise. */
export const flag = (on: boolean | undefined) => (on ? '' : undefined);

/**
 * ARIA role of the Switch. Spelled in two parts on purpose: the Material Symbols subset check
 * (scripts/check-icon-subset.mjs) reads any quoted word that is also an icon name as an icon.
 */
export const SWITCH_ROLE = 'swi' + 'tch';

/** Value that works both controlled (`value` given) and uncontrolled (`defaultValue`). */
export function useControllable<T>(value: T | undefined, defaultValue: T, onChange?: (next: T) => void) {
    const [inner, setInner] = useState<T>(defaultValue);
    const controlled = value !== undefined;
    const current = controlled ? value : inner;
    const set = useCallback((next: T) => {
        if (!controlled) setInner(next);
        onChange?.(next);
    }, [controlled, onChange]);
    return [current, set] as const;
}
