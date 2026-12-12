import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ExternalLink, Link2, Mail, MailOpen, RefreshCw, Send, Unlink } from 'lucide-react';
import { AdminLayout } from '../components/admin/AdminLayout';
import { Button, ChipFilter, EmptyState, Notice } from '../components/admin/ui';
import { fmtAdminDateTime } from '../components/admin/ui/date';
import { api } from '../lib/api';

/**
 * 메일함 (2026-12-12, 어드민 남은 개발 4번) — 고객이 보낸 답장 · 여기서 보낸 답장 (functions/lib/mailInbox.ts)
 * - 받은 답장은 보낸 주소 · 제목의 MN 번호로 문의 · 맞춤견적 · 예약에 자동으로 붙는다. 못 붙은 메일은 여기서 직접 연결.
 * - 답장 쓰기는 각 상세 화면의 「고객 메일」 칸에서(받는 사람이 그 기록의 고객으로 고정되도록).
 */

type Kind = 'inquiry' | 'quote' | 'reservation';
interface MailItem {
    id: string;
    direction: 'in' | 'out';
    from?: string;
    to?: string;
    subject?: string;
    body?: string;
    linkedKind?: Kind | null;
    linkedId?: string | null;
    linkSource?: string | null;
    readAt?: string | null;
    createdAt?: string;
}
interface Candidate { kind: Kind; id: string; label: string; createdAt?: string }
interface MailStatus { ready?: boolean; inbound?: string; webhook?: boolean; sending?: boolean; unread?: number }
type Filter = 'unread' | 'unlinked' | 'all';

const KIND_LABEL: Record<Kind, string> = { inquiry: '문의', quote: '맞춤견적', reservation: '예약' };
const hrefOf = (kind: Kind, id: string) =>
    kind === 'reservation' ? `/admin/reservations?open=${encodeURIComponent(id)}` : kind === 'quote' ? '/admin/quotes' : '/admin/inquiries';
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const muted: React.CSSProperties = { fontSize: 12, color: 'var(--mw-muted)', lineHeight: 1.5 };
const card: React.CSSProperties = { border: '1px solid var(--mw-line)', borderRadius: 8, background: 'var(--mw-surface)' };

const LinkBox: React.FC<{ item: MailItem; onChanged: (m: MailItem) => void }> = ({ item, onChanged }) => {
    const [cands, setCands] = useState<Candidate[] | null>(null);
    const [no, setNo] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        let alive = true;
        api.mailMessages.candidates(item.id)
            .then((r: { items?: Candidate[] }) => { if (alive) setCands(r?.items || []); })
            .catch((e: unknown) => { if (alive) { setCands([]); setError(errText(e)); } });
        return () => { alive = false; };
    }, [item.id]);

    const apply = async (patch: Record<string, unknown>) => {
        setBusy(true);
        setError('');
        try {
            const res = await api.mailMessages.update(item.id, patch) as { item?: MailItem };
            if (res?.item) onChanged(res.item);
        } catch (e) {
            setError(errText(e));
        } finally {
            setBusy(false);
        }
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 10, borderTop: '1px solid var(--mw-line)' }}>
            <div style={{ fontSize: 13, fontWeight: 700 }}>어디에 연결할까요?</div>
            {cands === null && <div style={muted}>같은 주소의 기록을 찾는 중…</div>}
            {cands && cands.length === 0 && <div style={muted}>같은 이메일의 문의 · 견적 · 예약이 없어요. MN 번호로 연결해 주세요.</div>}
            {cands && cands.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {cands.map((c) => (
                        <Button key={`${c.kind}:${c.id}`} size="sm" disabled={busy} onClick={() => void apply({ linkedKind: c.kind, linkedId: c.id })}>
                            {KIND_LABEL[c.kind]} · {c.label || c.id.slice(0, 8)}
                        </Button>
                    ))}
                </div>
            )}
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <input className="inp" style={{ height: 34, width: 160 }} placeholder="MN 번호 (예: MN005)" value={no} onChange={(e) => setNo(e.target.value)} />
                <Button size="sm" icon={<Link2 />} disabled={busy || !no.trim()} onClick={() => void apply({ recordNo: no.trim() })}>번호로 연결</Button>
            </div>
            {error && <div style={{ ...muted, color: 'var(--mw-error-text)' }}>{error}</div>}
        </div>
    );
};

export const AdminMailInbox: React.FC = () => {
    const [filter, setFilter] = useState<Filter>('unread');
    const [items, setItems] = useState<MailItem[]>([]);
    const [status, setStatus] = useState<MailStatus>({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [openId, setOpenId] = useState<string | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const [st, res] = await Promise.all([
                api.mailMessages.status() as Promise<MailStatus>,
                api.mailMessages.list(filter) as Promise<{ items?: MailItem[] }>,
            ]);
            setStatus(st || {});
            setItems(res?.items || []);
        } catch (e) {
            setError(errText(e));
        } finally {
            setLoading(false);
        }
    }, [filter]);

    useEffect(() => { void load(); }, [load]);

    const patch = (m: MailItem) => setItems((list) => list.map((x) => (x.id === m.id ? { ...x, ...m } : x)));

    const toggle = (m: MailItem) => {
        const next = openId === m.id ? null : m.id;
        setOpenId(next);
        if (next && m.direction === 'in' && !m.readAt) {
            const at = new Date().toISOString();
            patch({ ...m, readAt: at });
            void api.mailMessages.update(m.id, { read: true }).catch(() => undefined);
        }
    };

    const unlink = async (m: MailItem) => {
        try {
            const res = await api.mailMessages.update(m.id, { unlink: true }) as { item?: MailItem };
            if (res?.item) patch(res.item);
        } catch (e) {
            setError(errText(e));
        }
    };

    return (
        <AdminLayout
            activePage="mail"
            title="메일함"
            description="고객이 보낸 답장과 여기서 보낸 답장"
            actions={<Button icon={<RefreshCw />} onClick={() => void load()}>새로고침</Button>}
        >
            <div className="route-anim" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {!loading && status.ready === false && (
                    <Notice icon={<AlertTriangle size={18} />}>메일 기록 표가 아직 없습니다. /api/migrate-db 를 한 번 열어 주세요.</Notice>
                )}
                {!loading && status.ready !== false && (!status.inbound || !status.webhook) && (
                    <Notice icon={<AlertTriangle size={18} />}>
                        답장 받기 설정이 아직 끝나지 않았습니다
                        ({[!status.inbound && '수신 주소 MAIL_INBOUND_ADDRESS', !status.webhook && '웹훅 비밀값 RESEND_WEBHOOK_SECRET'].filter(Boolean).join(' · ')} 없음).
                        설정 전에는 고객 답장이 여기로 들어오지 않습니다.
                    </Notice>
                )}
                {error && <Notice error>불러오지 못했습니다: {error}</Notice>}

                <div className="filterbar">
                    <ChipFilter<Filter>
                        label="보기"
                        value={filter}
                        onChange={(v) => { setFilter(v); setOpenId(null); }}
                        options={[
                            { value: 'unread', label: `안 읽은 답장${status.unread ? ` ${status.unread}` : ''}` },
                            { value: 'unlinked', label: '연결 안 된 답장' },
                            { value: 'all', label: '전체' },
                        ]}
                    />
                </div>

                {!loading && items.length === 0 && (
                    <EmptyState icon={<Mail size={28} strokeWidth={1.5} />}>
                        {filter === 'unread' ? '안 읽은 답장이 없습니다.' : filter === 'unlinked' ? '연결 안 된 답장이 없습니다.' : '메일이 아직 없습니다.'}
                    </EmptyState>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {items.map((m) => {
                        const open = openId === m.id;
                        const unread = m.direction === 'in' && !m.readAt;
                        return (
                            <div key={m.id} style={{ ...card, padding: 0 }}>
                                <button type="button" onClick={() => toggle(m)}
                                    style={{ width: '100%', textAlign: 'left', display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', border: 0, background: 'transparent', cursor: 'pointer', color: 'var(--mw-ink)', font: 'inherit' }}>
                                    {m.direction === 'in' ? (unread ? <Mail size={16} /> : <MailOpen size={16} />) : <Send size={16} />}
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                                            <span style={{ fontSize: 14, fontWeight: unread ? 800 : 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>{m.subject || '(제목 없음)'}</span>
                                            {m.linkedKind
                                                ? <span className="badge b-blue">{KIND_LABEL[m.linkedKind]}{m.linkSource === 'auto' ? ' · 자동' : ''}</span>
                                                : m.direction === 'in' && <span className="badge b-wait">연결 안 됨</span>}
                                        </div>
                                        <div style={{ ...muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {m.direction === 'in' ? `보낸 사람 ${m.from || '-'}` : `받는 사람 ${m.to || '-'}`}
                                        </div>
                                    </div>
                                    <span style={{ ...muted, whiteSpace: 'nowrap' }}>{fmtAdminDateTime(m.createdAt)}</span>
                                </button>
                                {open && (
                                    <div style={{ padding: '0 14px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                                        <div style={{ fontSize: 13, lineHeight: 1.75, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', maxHeight: 420, overflowY: 'auto' }}>{m.body || ''}</div>
                                        {m.linkedKind && m.linkedId ? (
                                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                                <a className="btn btn-sm btn-ghost" href={hrefOf(m.linkedKind, m.linkedId)} style={{ textDecoration: 'none' }}>
                                                    <ExternalLink size={14} />{KIND_LABEL[m.linkedKind]} 열기 · 답장 쓰기
                                                </a>
                                                {m.direction === 'in' && (
                                                    <Button size="sm" icon={<Unlink />} onClick={() => void unlink(m)}>연결 끊기</Button>
                                                )}
                                            </div>
                                        ) : m.direction === 'in' && <LinkBox item={m} onChanged={patch} />}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        </AdminLayout>
    );
};
