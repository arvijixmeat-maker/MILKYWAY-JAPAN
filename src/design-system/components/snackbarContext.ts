import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';

export interface SnackbarOptions {
    message: ReactNode;
    type?: 'default' | 'success' | 'warning';
    icon?: ReactNode;
    actionLabel?: string;
    onAction?: () => void;
    /** Milliseconds before it goes away (default 3000; 5000 when there is an action). */
    duration?: number;
}

export const SnackbarContext = createContext<((options: SnackbarOptions) => void) | null>(null);

/** `const show = useSnackbar(); show({ message: '保存しました' })` — needs <SnackbarProvider> above. */
export function useSnackbar() {
    const show = useContext(SnackbarContext);
    if (!show) throw new Error('useSnackbar needs <SnackbarProvider> above it');
    return show;
}
