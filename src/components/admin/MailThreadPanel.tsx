import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, Mail, MailOpen, Send } from 'lucide-react';
import { api } from '../../lib/api';
import { fmtAdminDateTime } from './ui/date';

/**
 * 고객 메일 칸 (관리자 전용, 2026-12-12 어드민 남은 개발 4번) — 문의 · 맞춤견적 · 예약 상세에 붙는다.
 * - 이 기록에 연결된 메일(고객이 보낸 답장 · 여기서 보낸 답장)을 오래된 순으로 보여 준다. 펼치면 안 읽은 답장은 읽음 처리.
 * - 여기서 보내는 답장은 이 기록의 고객 이메일로만 나가고(서버가 확인), reply_to = 수신 주소라 고객이 다시 답하면 이 칸으로 돌아온다.
 * - 수신 설정 전(MAIL_INBOUND_ADDRESS 없음)에도 보내기는 되지만, 고객의 답장은 noreply 로 가서 돌아오지 않는다 → 안내 문구.
 */

export type MailOwnerKind = 'inquiry' | 'quote' | 'reservation';

interface MailItem {
    id: string;
    direction: 'in' | 'out';
    from?: string;
    to?: string;
    subject?: string;
    body?: string;
    readAt?: string | null;
    createdAt?: string;
}
interface MailStatus { ready?: boolean; inbound?: string; webhook?: boolean; sending?: boolean }

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const box: React.CSSProperties = { border: '1px solid var(--mw-line)', borderRadius: 8, background: 'var(--mw-surface)' };
const field: React.CSSProperties = {
    width: '100%', boxSizing: 'border-box', border: '1px solid var(--mw-field-line)', borderRadius: 8, padding: '8px 10px',
    font: 'inherit', fontSize: 13, background: 'var(--mw-surface)', color: 'var(--mw-ink)',
};
const btn: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: 6, height: 34, padding: '0 12px', borderRadius: 8, border: '1px solid var(--mw-line)',
    background: 'var(--mw-surface)', color: 'var(--mw-ink)', fontSize: 13, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap',
};
const muted: React.CSSProperties = { fontSize: 12, color: 'var(--mw-muted)', lineHeight: 1.5 };

const reSubject = (s: string) => (/^re:/i.test(s.trim()) ? s.trim() : `Re: ${s.trim()}`);

export const MailThreadPanel: React.FC<{
    kind: MailOwnerKind;
    ownerId: string;
    /** 이 기록의 고객 이메일 — 답장은 이 주소로만 */
    customerEmail?: string | null;
    /** MN 번호(있으면 새 메일 제목에 넣어 답장이 자동으로 이 기록에 붙게) */
    recordNo?: string | null;
    defaultOpen?: boolean;
}> = ({ kind, ownerId, customerEmail, recordNo, defaultOpen = false }) => {
    const [open, setOpen] = useState(defaultOpen);
    const [items, setItems] = useState<MailItem[]>([]);
    const [status, setStatus] = useState<MailStatus>({});
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [subject, setSubject] = useState('');
    const [body, setBody] = useState('');
    const [sending, setSending] = useState(false);
    const [notice, setNotice] = useState('');
    const loadedFor = useRef('');

    const email = String(customerEmail || '').trim();
    const defaultSubject = recordNo ? `【${recordNo}】Milkyway Japan` : 'Milkyway Japan';

    const load = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const [st, res] = await Promise.all([
                api.mailMessages.status() as Promise<MailStatus>,
                api.mailMessages.forRecord(kind, ownerId) as Promise<{ ready?: boolean; items?: MailItem[] }>,
            ]);
            setStatus(st || {});
            const list = res?.items || [];
            setItems(list);
            const lastIn = [...list].reverse().find((m) => m.direction === 'in');
            setSubject((prev) => prev || (lastIn?.subject ? reSubject(lastIn.subject) : defaultSubject));
            // 펼쳐서 본 답장은 읽음으로
            for (const m of list) {
                if (m.direction === 'in' && !m.readAt) void api.mailMessages.update(m.id, { read: true }).catch(() => undefined);
            }
        } catch (e) {
            setError(errText(e));
        } finally {
            setLoading(false);
        }
    }, [kind, ownerId, defaultSubject]);

    useEffect(() => {
        if (!open || !ownerId || loadedFor.current === `${kind}:${ownerId}`) return;
        loadedFor.current = `${kind}:${ownerId}`;
        void load();
    }, [open, kind, ownerId, load]);

    const send = async () => {
        if (!email) return;
        if (!subject.trim() || !body.trim()) { setError('제목과 내용을 적어 주세요.'); return; }
        if (!confirm(`${email} 로 이 메일을 보냅니다.\n보내면 되돌릴 수 없습니다. 보낼까요?`)) return;
        setSending(true);
        setError('');
        setNotice('');
        try {
            const res = await api.mailMessages.send({ kind, id: ownerId, to: email, subject: subject.trim(), body: body.trim() }) as { logged?: boolean; error?: string };
            setBody('');
            setNotice(res?.logged === false ? `보냈어요. 다만 기록은 남기지 못했어요: ${res.error || ''}` : '보냈어요.');
            loadedFor.current = '';
            await load();
        } catch (e) {
            setError(errText(e));
        } finally {
            setSending(false);
        }
    };

    const unread = items.filter((m) => m.direction === 'in' && !m.readAt).length;

    return (
        <div style={{ ...box, padding: 0 }}>
            <button type="button" onClick={() => setOpen((v) => !v)}
                style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '12px 14px', border: 0, background: 'transparent', cursor: 'pointer', color: 'var(--mw-ink)', font: 'inherit' }}>
                <Mail size={16} />
                <span style={{ fontSize: 14, fontWeight: 700 }}>고객 메일</span>
                {open && items.length > 0 && <span style={muted}>{items.length}통</span>}
                {unread > 0 && <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 8, background: 'var(--mw-green-50)', color: 'var(--mw-green-700)' }}>새 답장 {unread}</span>}
                <span style={{ flex: 1 }} />
                <ChevronDown size={16} style={{ transform: open ? 'rotate(180deg)' : undefined }} />
            </button>
            {open && (
                <div style={{ padding: '0 14px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {status.ready === false && (
                        <div style={muted}>메일 기록 표가 아직 없어요. /api/migrate-db 를 한 번 열어 주세요.</div>
                    )}
                    {status.ready !== false && !status.inbound && (
                        <div style={muted}>답장 받기가 아직 설정되지 않았어요. 여기서 보내기는 되지만, 고객이 다시 답하면 이 칸으로 돌아오지 않아요.</div>
                    )}
                    {loading && <div style={muted}>불러오는 중…</div>}
                    {!loading && items.length === 0 && status.ready !== false && <div style={muted}>주고받은 메일이 아직 없어요.</div>}
                    {items.map((m) => (
                        <div key={m.id} style={{
                            ...box, padding: '10px 12px',
                            background: m.direction === 'in' ? 'var(--mw-surface)' : 'var(--mw-green-50)',
                            marginLeft: m.direction === 'out' ? 24 : 0, marginRight: m.direction === 'in' ? 24 : 0,
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                                {m.direction === 'in' ? <MailOpen size={14} /> : <Send size={14} />}
                                <span style={{ fontSize: 12, fontWeight: 700 }}>{m.direction === 'in' ? '고객 답장' : '보낸 메일'}</span>
                                <span style={{ ...muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>{m.direction === 'in' ? m.from : m.to}</span>
                                <span style={muted}>{fmtAdminDateTime(m.createdAt)}</span>
                            </div>
                            {m.subject && <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 4, overflowWrap: 'anywhere' }}>{m.subject}</div>}
                            <div style={{ fontSize: 13, lineHeight: 1.7, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', maxHeight: 320, overflowY: 'auto' }}>{m.body || ''}</div>
                        </div>
                    ))}

                    <div style={{ borderTop: '1px solid var(--mw-line)', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <div style={{ fontSize: 13, fontWeight: 700 }}>답장 쓰기 <span style={{ ...muted, fontWeight: 400 }}>· 일본어로 · 받는 사람 {email || '(이메일 없음)'}</span></div>
                        <input style={{ ...field, height: 36 }} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="제목" maxLength={200} disabled={!email} />
                        <textarea style={{ ...field, minHeight: 120, resize: 'vertical' }} value={body} onChange={(e) => setBody(e.target.value)} placeholder="내용 (고객에게 보낼 일본어)" disabled={!email} />
                        {error && <div style={{ ...muted, color: 'var(--mw-error-text)' }}>{error}</div>}
                        {notice && <div style={{ ...muted, color: 'var(--mw-green-700)' }}>{notice}</div>}
                        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                            <button type="button" style={{ ...btn, background: 'var(--mw-ink)', color: 'var(--mw-surface)', borderColor: 'var(--mw-ink)', opacity: sending || !email ? 0.5 : 1 }}
                                onClick={() => void send()} disabled={sending || !email || status.sending === false}>
                                <Send size={14} />{sending ? '보내는 중…' : '보내기'}
                            </button>
                        </div>
                        {status.sending === false && <div style={muted}>메일 키가 설정되어 있지 않아 보낼 수 없어요.</div>}
                    </div>
                </div>
            )}
        </div>
    );
};
