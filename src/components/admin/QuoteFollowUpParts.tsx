import React, { useMemo, useState } from 'react';
import { Copy, Mail, Merge } from 'lucide-react';
import { Badge, Button, Input, Modal, Notice, Textarea } from './ui';
import { normEmail, reminderDraft, type FollowUp, type QuoteLike } from './quoteFollowUp';

/* ── 열람 · 만료 배지 (견적 목록 상태 칸 아래) ───────── */

export const FollowUpBadges: React.FC<{ follow: FollowUp }> = ({ follow }) => {
    if (!follow.active && !follow.sendFailed) return null;
    const expiryTone = follow.daysLeft === null ? 'new' : follow.daysLeft < 0 ? 'cancel' : follow.daysLeft <= 2 ? 'wait' : 'new';
    return (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
            {follow.sendFailed && <Badge small tone="cancel" title="고객에게 메일이 나가지 않았습니다">{follow.failedLabel}</Badge>}
            {follow.byHand && <Badge small title="사이트 메일이 아니라 견적 링크를 직접 전달한 견적">직접 전달</Badge>}
            {follow.active && (
                <Badge small tone={follow.viewed ? 'sent' : 'new'} title={follow.viewed ? '고객이 견적 페이지를 연 횟수 · 마지막으로 연 시각' : '고객이 아직 견적 페이지를 열지 않았습니다'}>
                    {follow.viewedLabel}
                </Badge>
            )}
            {follow.expiryLabel && (
                <Badge small tone={expiryTone} title="고객 견적서에 적힌 유효기한">{follow.expiryLabel}</Badge>
            )}
        </div>
    );
};

/* ── 리마인드 메일 초안 ──────────────────────────────── */

const copyText = async (text: string) => {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        return false;
    }
};

export const ReminderModal: React.FC<{ quote: QuoteLike; follow: FollowUp; onClose: () => void }> = ({ quote, follow, onClose }) => {
    const draft = useMemo(() => reminderDraft(quote, follow), [quote, follow]);
    const [subject, setSubject] = useState(draft.subject);
    const [body, setBody] = useState(draft.body);
    const [copied, setCopied] = useState('');
    const email = normEmail(quote.email);
    const mailto = email ? `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}` : '';

    const copy = async (isHeading: boolean) => {
        const ok = await copyText(isHeading ? subject : body);
        setCopied(!ok ? 'fail' : isHeading ? 'heading' : 'text');
    };

    return (
        <Modal
            open
            onClose={onClose}
            title="리마인드 메일 초안"
            description={`${String(quote.name || '고객')} 님 · ${follow.viewedLabel}${follow.expiryLabel ? ` · ${follow.expiryLabel}` : ''}`}
            footer={(
                <>
                    <Button variant="outline" icon={<Copy size={16} strokeWidth={1.5} />} onClick={() => void copy(false)}>본문 복사</Button>
                    {mailto && (
                        <Button variant="primary" href={mailto} icon={<Mail size={16} strokeWidth={1.5} />}>메일 앱으로 열기</Button>
                    )}
                </>
            )}
        >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <Notice>
                    고객에게 그대로 보낼 일본어 초안입니다. 고쳐 쓴 뒤 「메일 앱으로 열기」 또는 복사해서 LINE · 인스타 등으로 보내 주세요. 이 화면은 메일을 직접 보내지 않습니다.
                    {!email && ' (이 견적에는 메일 주소가 없어 복사만 할 수 있습니다.)'}
                </Notice>
                <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
                    <div style={{ flex: 1 }}><Input label="제목" value={subject} onChange={(e) => setSubject(e.target.value)} /></div>
                    <Button variant="outline" onClick={() => void copy(true)}>제목 복사</Button>
                </div>
                <Textarea label="본문" value={body} onChange={(e) => setBody(e.target.value)} rows={16} style={{ minHeight: 320, lineHeight: 1.7 }} />
                {copied && (
                    <span className="cell-muted" style={{ fontSize: 13 }} role="status">
                        {copied === 'fail' ? '복사하지 못했습니다. 글을 직접 선택해 복사해 주세요.' : copied === 'heading' ? '제목을 복사했습니다.' : '본문을 복사했습니다.'}
                    </span>
                )}
            </div>
        </Modal>
    );
};

/* ── 중복 요청 합치기 ───────────────────────────────── */

export interface MergeItem {
    id: string;
    /** 한 줄 제목 (이름 · 여행지 등) */
    title: string;
    /** 메일 · 전화 · 접수 시각 */
    meta: string;
    /** 요청 내용 앞부분 */
    excerpt?: string;
    statusLabel: string;
    /** 지워도 되는지 — 고객에게 이미 보낸 견적은 고객 링크가 죽으므로 지울 수 없다 */
    removable: boolean;
}

export const MergeModal: React.FC<{
    noun: string;
    items: MergeItem[];
    /** 합칠 때 지우는 건의 내용이 어디에 남는지 */
    keepNote: string;
    onClose: () => void;
    onMerge: (keepId: string, removeIds: string[]) => Promise<boolean>;
}> = ({ noun, items, keepNote, onClose, onMerge }) => {
    const defaultKeep = (items.find((x) => !x.removable) || items[items.length - 1])?.id || '';
    const [keepId, setKeepId] = useState(defaultKeep);
    const [picked, setPicked] = useState<Set<string>>(() => new Set(items.filter((x) => x.removable && x.id !== defaultKeep).map((x) => x.id)));
    const [busy, setBusy] = useState(false);

    const chooseKeep = (id: string) => {
        setKeepId(id);
        setPicked((prev) => { const next = new Set(prev); next.delete(id); return next; });
    };
    const toggle = (id: string) => setPicked((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id); else next.add(id);
        return next;
    });

    const removeIds = items.filter((x) => x.id !== keepId && picked.has(x.id) && x.removable).map((x) => x.id);
    const removing = items.filter((x) => removeIds.includes(x.id));
    const keep = items.find((x) => x.id === keepId);

    const run = async () => {
        if (!removeIds.length) return;
        setBusy(true);
        const ok = await onMerge(keepId, removeIds);
        setBusy(false);
        if (ok) onClose();
    };

    return (
        <Modal
            open
            size="lg"
            onClose={onClose}
            lockBackdrop={busy}
            title={`같은 고객의 ${noun} ${items.length}건`}
            description={`같은 연락처로 14일 안에 들어온 ${noun}입니다. 남길 건 하나를 고르고, 합칠 건을 체크하세요.`}
            footer={(
                <>
                    <Button variant="outline" onClick={onClose} disabled={busy}>닫기</Button>
                    <Button variant="danger" icon={<Merge size={16} strokeWidth={1.5} />} onClick={() => void run()} disabled={busy || !removeIds.length}>
                        {busy ? '합치는 중…' : `${removeIds.length}건 합치기`}
                    </Button>
                </>
            )}
        >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {items.map((x) => {
                    const isKeep = x.id === keepId;
                    return (
                        <div
                            key={x.id}
                            style={{
                                display: 'grid', gridTemplateColumns: 'auto 1fr auto', gap: 12, alignItems: 'start', padding: '12px 14px',
                                border: `1px solid ${isKeep ? 'var(--mw-green-700)' : 'var(--mw-line)'}`, borderRadius: 8,
                                background: isKeep ? 'var(--mw-green-50)' : 'var(--mw-surface)',
                            }}
                        >
                            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, whiteSpace: 'nowrap', paddingTop: 2 }}>
                                <input type="radio" name="merge-keep" checked={isKeep} onChange={() => chooseKeep(x.id)} />
                                남기기
                            </label>
                            <div style={{ minWidth: 0 }}>
                                <div className="cell-strong" style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                                    <span className="cell-mono">#{x.id.slice(0, 6)}</span>{x.title}
                                    <Badge small tone={x.removable ? 'new' : 'sent'}>{x.statusLabel}</Badge>
                                </div>
                                <div className="cell-muted" style={{ fontSize: 12.5, marginTop: 2 }}>{x.meta}</div>
                                {x.excerpt && (
                                    <div style={{ fontSize: 13, marginTop: 6, color: 'var(--mw-gray-800)', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{x.excerpt}</div>
                                )}
                            </div>
                            {isKeep ? (
                                <span className="cell-muted" style={{ fontSize: 13, whiteSpace: 'nowrap' }}>남김</span>
                            ) : x.removable ? (
                                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, whiteSpace: 'nowrap' }}>
                                    <input type="checkbox" checked={picked.has(x.id)} onChange={() => toggle(x.id)} />
                                    합치기
                                </label>
                            ) : (
                                <span className="cell-muted" style={{ fontSize: 12.5, whiteSpace: 'nowrap' }} title="고객에게 보낸 견적은 지우면 고객 링크가 열리지 않습니다">보낸 견적 · 합칠 수 없음</span>
                            )}
                        </div>
                    );
                })}
                {removing.length > 0 && keep && (
                    <Notice error>
                        {`#${keep.id.slice(0, 6)} 하나만 남고, 아래 ${removing.length}건은 삭제됩니다(되돌릴 수 없음): `}
                        {removing.map((x) => `#${x.id.slice(0, 6)} ${x.title}`).join(', ')}
                        {`. ${keepNote}`}
                    </Notice>
                )}
            </div>
        </Modal>
    );
};
