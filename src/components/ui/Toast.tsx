import React, { createContext, useContext, useState, useCallback, type ReactNode } from 'react';
import { SI } from '../common-shell/seed';
import { SIcon } from '../common-shell/ShellIcons';
import { AlertDialog, SEED } from '../../design-system';

// Toast Types
interface Toast {
    id: string;
    type: 'success' | 'error' | 'warning' | 'info';
    message: string;
    duration?: number;
}

// Confirm Dialog Types
interface ConfirmOptions {
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    type?: 'danger' | 'warning' | 'info';
}

interface ToastContextType {
    showToast: (type: Toast['type'], message: string, duration?: number) => void;
    showConfirm: (options: ConfirmOptions) => Promise<boolean>;
}

const ToastContext = createContext<ToastContextType | null>(null);

export const useToast = () => {
    const context = useContext(ToastContext);
    if (!context) throw new Error('useToast must be used within ToastProvider');
    return context;
};

// Seed snackbar: one dark bar, the type shows only in the icon colour.
const ICONS: Record<Toast['type'], { d: string; color: string }> = {
    success: { d: SI.checkCircle, color: 'var(--seed-scale-color-carrot-300)' },
    error: { d: SI.alertCircle, color: 'var(--seed-scale-color-red-300)' },
    warning: { d: SI.alertTriangle, color: 'var(--seed-scale-color-yellow-400)' },
    info: { d: SI.info, color: SEED.color.gray00 },
};

const TOAST_CSS = `
@keyframes mw-toast-in { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: none; } }
.mw-toast-close { width: 28px; height: 28px; margin-left: auto; border: none; border-radius: 9999px; background: transparent;
  color: inherit; display: flex; align-items: center; justify-content: center; cursor: pointer; padding: 0; flex: none; }
@media (hover: hover) { .mw-toast-close:hover { background: rgba(255,255,255,0.18); } }
`;

const ToastItem: React.FC<{ toast: Toast; onClose: () => void }> = ({ toast, onClose }) => {
    React.useEffect(() => {
        const timer = setTimeout(onClose, toast.duration || 3000);
        return () => clearTimeout(timer);
    }, [toast.duration, onClose]);

    const icon = ICONS[toast.type];
    return (
        <div
            role={toast.type === 'error' ? 'alert' : 'status'}
            style={{
                display: 'flex', alignItems: 'center', gap: 10, minWidth: 240, maxWidth: 'min(420px, calc(100vw - 32px))',
                padding: '10px 10px 10px 14px', borderRadius: SEED.radius.medium, background: SEED.color.gray900, color: SEED.color.gray00,
                fontFamily: SEED.font, boxShadow: '0 8px 24px rgba(0,0,0,0.2)', animation: 'mw-toast-in .25s ease-out',
            }}
        >
            <SIcon d={icon.d} size={20} width={1.8} style={{ color: icon.color, flex: 'none' }} />
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>{toast.message}</p>
            <button type="button" onClick={onClose} className="mw-toast-close" aria-label="閉じる">
                <SIcon d={SI.close} size={16} width={1.8} />
            </button>
        </div>
    );
};

// Provider Component
export const ToastProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [toasts, setToasts] = useState<Toast[]>([]);
    const [confirmState, setConfirmState] = useState<{
        options: ConfirmOptions;
        resolve: (value: boolean) => void;
    } | null>(null);

    const showToast = useCallback((type: Toast['type'], message: string, duration = 3000) => {
        const id = Math.random().toString(36).slice(2, 11);
        setToasts(prev => [...prev, { id, type, message, duration }]);
    }, []);

    const removeToast = useCallback((id: string) => {
        setToasts(prev => prev.filter(t => t.id !== id));
    }, []);

    const showConfirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
        return new Promise(resolve => {
            setConfirmState({ options, resolve });
        });
    }, []);

    const handleConfirm = () => {
        confirmState?.resolve(true);
        setConfirmState(null);
    };

    const handleCancel = () => {
        confirmState?.resolve(false);
        setConfirmState(null);
    };

    const opts = confirmState?.options;

    return (
        <ToastContext.Provider value={{ showToast, showConfirm }}>
            {children}

            {/* Toast Container */}
            <style>{TOAST_CSS}</style>
            <div style={{ position: 'fixed', top: 16, right: 16, zIndex: 300, display: 'flex', flexDirection: 'column', gap: 8, pointerEvents: 'none' }}>
                {toasts.map(toast => (
                    <div key={toast.id} style={{ pointerEvents: 'auto' }}>
                        <ToastItem toast={toast} onClose={() => removeToast(toast.id)} />
                    </div>
                ))}
            </div>

            {/* Confirm dialog (Seed AlertDialog) */}
            <AlertDialog
                open={!!opts}
                title={opts?.title}
                description={opts?.message ? <span style={{ whiteSpace: 'pre-line' }}>{opts.message}</span> : undefined}
                primaryLabel={opts?.confirmText || '確認'}
                onPrimaryAction={handleConfirm}
                secondaryLabel={opts?.cancelText || 'キャンセル'}
                onSecondaryAction={handleCancel}
                primaryVariant={opts?.type === 'danger' ? 'danger' : 'primary'}
            />
        </ToastContext.Provider>
    );
};
