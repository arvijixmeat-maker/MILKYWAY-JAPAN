import { SEED } from '../../design-system';
import { timeAgo } from './matesData';
import type { JoinRequester } from './joinRequest';

/** Who asked to join — a block inside the dark "THIS TRIP" panel, shown to the host (and admins). */
export function JoinRequesterList({ count, requesters }: { count: number; requesters: JoinRequester[] }) {
    return (
        <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 10, padding: '14px 16px', borderRadius: 8, background: 'rgba(255,255,255,0.1)' }}>
            <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, fontSize: 13, fontWeight: 700, color: SEED.color.gray00 }}>
                参加リクエスト
                <span style={{ color: SEED.color.mint200, whiteSpace: 'nowrap' }}>
                    <span style={{ fontSize: 14, fontWeight: 700 }}>{count}</span>件
                </span>
            </span>
            {requesters.length > 0 ? (
                <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {requesters.map((r) => (
                        <li key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                            <span aria-hidden="true" style={{ width: 28, height: 28, borderRadius: '50%', background: SEED.color.mint100, color: SEED.color.gray900, fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                {r.name.charAt(0).toUpperCase()}
                            </span>
                            <span style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 700, color: SEED.color.gray00, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.name}</span>
                            <span style={{ flexShrink: 0, fontSize: 11, color: SEED.color.mint100 }}>{timeAgo(r.at)}</span>
                        </li>
                    ))}
                </ul>
            ) : (
                <span style={{ fontSize: 12, lineHeight: 1.6, color: SEED.color.mint100 }}>まだ参加リクエストはありません。</span>
            )}
        </div>
    );
}
