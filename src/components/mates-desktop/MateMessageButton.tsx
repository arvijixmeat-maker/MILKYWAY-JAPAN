import { SEED } from '../../design-system';

const CHAT = 'M4 5h16v11H9l-5 4z';

/**
 * 「主催者にメッセージ」 inside the dark "THIS TRIP" panel — shown to a member who sent a
 * 参加リクエスト, so they can talk with the host one-to-one (/chats).
 */
export function HostMessageButton({ onClick, busy }: { onClick: () => void; busy: boolean }) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={busy}
            aria-busy={busy || undefined}
            style={{
                position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48,
                border: 0, borderRadius: 8, background: SEED.color.gray00, fontFamily: 'inherit', fontSize: 14, fontWeight: 700,
                color: SEED.color.gray900, cursor: busy ? 'default' : 'pointer', opacity: busy ? 0.7 : 1, whiteSpace: 'nowrap',
            }}
        >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={CHAT} /></svg>
            {busy ? '開いています…' : '主催者にメッセージ'}
        </button>
    );
}
