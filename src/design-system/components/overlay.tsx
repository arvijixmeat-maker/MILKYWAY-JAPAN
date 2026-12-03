import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { BoxButton } from './actions';
import { CloseGlyph } from './icons';
import { cx, flag } from './util';

/**
 * Shared shell for dialogs and sheets: rendered into <body>, dims the page, locks its scroll,
 * closes on Escape (and on the dim area when `onClose` is given), moves focus inside and back.
 * `data-mw-overlay` hides the floating LINE / chat buttons while it is open (index.css).
 */
function OverlayShell({
    kind, onClose, closeOnDim = true, labelledBy, describedBy, role = 'dialog', children,
}: {
    kind: 'dialog' | 'sheet';
    onClose?: () => void;
    closeOnDim?: boolean;
    labelledBy?: string;
    describedBy?: string;
    role?: 'dialog' | 'alertdialog';
    children: ReactNode;
}) {
    const panelRef = useRef<HTMLDivElement>(null);
    const closeRef = useRef(onClose);
    useEffect(() => { closeRef.current = onClose; }, [onClose]);

    useEffect(() => {
        const before = document.activeElement as HTMLElement | null;
        const { overflow } = document.body.style;
        document.body.style.overflow = 'hidden';
        const panel = panelRef.current;
        // The panel itself takes focus (no ring flash on touch); mark a control with data-autofocus to start there.
        const first = panel?.querySelector<HTMLElement>('[data-autofocus]');
        (first ?? panel)?.focus({ preventScroll: true });
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && closeRef.current) { e.stopPropagation(); closeRef.current(); }
            if (e.key === 'Tab' && panel) {
                const items = [...panel.querySelectorAll<HTMLElement>('button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')];
                if (!items.length) return;
                const [head, tail] = [items[0], items[items.length - 1]];
                if (e.shiftKey && document.activeElement === head) { e.preventDefault(); tail.focus(); }
                else if (!e.shiftKey && document.activeElement === tail) { e.preventDefault(); head.focus(); }
            }
        };
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = overflow;
            before?.focus?.({ preventScroll: true });
        };
    }, []);

    return createPortal(
        <div
            className="sd-overlay sd-root"
            data-kind={kind}
            data-mw-overlay=""
            onClick={(e) => { if (closeOnDim && e.target === e.currentTarget) closeRef.current?.(); }}
        >
            <div ref={panelRef} role={role} aria-modal="true" aria-labelledby={labelledBy} aria-describedby={describedBy} tabIndex={-1} style={{ display: 'flex', justifyContent: 'center', width: '100%', outline: 'none' }}>
                {children}
            </div>
        </div>,
        document.body,
    );
}

export interface AlertDialogProps {
    open: boolean;
    title?: ReactNode;
    description?: ReactNode;
    primaryLabel: ReactNode;
    onPrimaryAction: () => void;
    secondaryLabel?: ReactNode;
    onSecondaryAction?: () => void;
    /**
     * neutral: two equal buttons (「キャンセル」/「削除する」).
     * nonpreferred: the second choice becomes a quiet text button under the main one.
     */
    secondaryActionIntent?: 'neutral' | 'nonpreferred';
    /** Escape / dim-area tap. Defaults to the secondary action; without one the dialog only closes by its buttons. */
    onClose?: () => void;
    primaryVariant?: 'primary' | 'danger';
}

/** Centred confirm dialog, max 272px wide, radius 16. */
export function AlertDialog({
    open, title, description, primaryLabel, onPrimaryAction, secondaryLabel, onSecondaryAction,
    secondaryActionIntent = 'neutral', onClose, primaryVariant = 'primary',
}: AlertDialogProps) {
    const titleId = useId();
    const descId = useId();
    if (!open) return null;
    const column = secondaryActionIntent === 'nonpreferred';
    return (
        <OverlayShell
            kind="dialog"
            role="alertdialog"
            onClose={onClose ?? onSecondaryAction}
            closeOnDim={false}
            labelledBy={title ? titleId : undefined}
            describedBy={description ? descId : undefined}
        >
            <div className="sd-dialog">
                <div className="sd-dialog__head">
                    {title ? <h2 id={titleId} className="sd-dialog__title">{title}</h2> : null}
                    {description ? <p id={descId} className="sd-dialog__desc">{description}</p> : null}
                </div>
                <div className="sd-dialog__actions" data-column={flag(column)}>
                    {secondaryLabel && !column ? <BoxButton variant="secondary" onClick={onSecondaryAction}>{secondaryLabel}</BoxButton> : null}
                    <BoxButton variant={primaryVariant} onClick={onPrimaryAction} fullWidth={column}>{primaryLabel}</BoxButton>
                    {secondaryLabel && column ? <button type="button" className="sd-reset-btn sd-dialog__later sd-focus" onClick={onSecondaryAction}>{secondaryLabel}</button> : null}
                </div>
            </div>
        </OverlayShell>
    );
}

export interface BottomSheetProps {
    open: boolean;
    onClose: () => void;
    title?: ReactNode;
    description?: ReactNode;
    headerAlign?: 'start' | 'center';
    /** Close (✕) button in the header. */
    showCloseButton?: boolean;
    closeLabel?: string;
    footer?: ReactNode;
    /** Allow up to 85% of the screen instead of the spec's 375px. */
    tall?: boolean;
    children?: ReactNode;
    className?: string;
}

/** Sheet from the bottom edge (radius 20 on top, max 375px high, scrolls inside). */
export function BottomSheet({
    open, onClose, title, description, headerAlign = 'start', showCloseButton = true, closeLabel = '閉じる',
    footer, tall, children, className,
}: BottomSheetProps) {
    const titleId = useId();
    if (!open) return null;
    return (
        <OverlayShell kind="sheet" onClose={onClose} labelledBy={title ? titleId : undefined}>
            <div className={cx('sd-sheet', className)} data-tall={flag(tall)}>
                {title || description || showCloseButton ? (
                    <div className="sd-sheet__head" data-align={headerAlign}>
                        <div className="sd-sheet__titles">
                            {title ? <h2 id={titleId} className="sd-sheet__title">{title}</h2> : null}
                            {description ? <p className="sd-sheet__desc">{description}</p> : null}
                        </div>
                        {showCloseButton ? (
                            <button type="button" aria-label={closeLabel} className="sd-reset-btn sd-sheet__close sd-focus" onClick={onClose}>
                                <CloseGlyph />
                            </button>
                        ) : null}
                    </div>
                ) : null}
                <div className="sd-sheet__body">{children}</div>
                {footer ? <div className="sd-sheet__foot">{footer}</div> : null}
            </div>
        </OverlayShell>
    );
}

export interface ActionSheetAction {
    label: ReactNode;
    onClick: () => void;
    /** Red text for actions that delete or cancel something. */
    destructive?: boolean;
    disabled?: boolean;
}

export interface ActionSheetProps {
    open: boolean;
    onClose: () => void;
    title?: ReactNode;
    description?: ReactNode;
    actions: ActionSheetAction[];
}

/** List of actions from the bottom edge (共有 / 編集 / 削除 …). Tapping one closes the sheet. */
export function ActionSheet({ open, onClose, title, description, actions }: ActionSheetProps) {
    const titleId = useId();
    if (!open) return null;
    return (
        <OverlayShell kind="sheet" onClose={onClose} labelledBy={title ? titleId : undefined}>
            <div className="sd-action-sheet">
                {title || description ? (
                    <div className="sd-action-sheet__head">
                        {title ? <h2 id={titleId} className="sd-action-sheet__title">{title}</h2> : null}
                        {description ? <p className="sd-action-sheet__desc">{description}</p> : null}
                    </div>
                ) : null}
                <div>
                    {actions.map((action, i) => (
                        <button
                            key={i}
                            type="button"
                            className="sd-reset-btn sd-action-sheet__item sd-focus"
                            data-destructive={flag(action.destructive)}
                            disabled={action.disabled}
                            onClick={() => { onClose(); action.onClick(); }}
                        >
                            {action.label}
                        </button>
                    ))}
                </div>
            </div>
        </OverlayShell>
    );
}
