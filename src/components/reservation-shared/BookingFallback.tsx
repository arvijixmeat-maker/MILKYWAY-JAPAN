import { S, S_FONT } from '../common-shell/seed';
import { DesktopLayout } from '../layout-desktop/DesktopLayout';
import { MobileShell } from '../mobile/MobileShell';
import { BkButton } from './BookingParts';

interface BookingFallbackProps {
    pc: boolean;
    /** Message for the empty state; omit while loading. */
    text?: string;
    action?: { label: string; onClick: () => void };
}

/** Loading / "nothing to book" state of the booking pages, in the same chrome as the steps. */
export function BookingFallback({ pc, text, action }: BookingFallbackProps) {
    const body = (
        <div lang="ja" style={{ minHeight: pc ? '50vh' : '60vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 18, padding: 24, background: pc ? S.g50 : S.white, color: S.g900, fontFamily: S_FONT, textAlign: 'center' }}>
            {text ? (
                <span style={{ fontSize: 15, lineHeight: 1.7, color: S.g600 }}>{text}</span>
            ) : (
                <span role="status" aria-label="読み込み中" style={{ width: 28, height: 28, borderRadius: 9999, border: `3px solid ${S.g200}`, borderTopColor: S.g900, animation: 'bkSpin 0.8s linear infinite' }} />
            )}
            {action && <BkButton onClick={action.onClick} style={{ width: 'auto', padding: '0 24px' }}>{action.label}</BkButton>}
            <style>{'@keyframes bkSpin{to{transform:rotate(360deg)}}'}</style>
        </div>
    );
    if (!pc) return <MobileShell title="予約する" footer={false}>{body}</MobileShell>;
    return <DesktopLayout>{body}</DesktopLayout>;
}
