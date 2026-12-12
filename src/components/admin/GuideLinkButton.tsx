import React, { useState } from 'react';
import { Copy, ExternalLink, Link2, FileText, RefreshCw, Smartphone, Unlink } from 'lucide-react';
import { Badge, Button, Modal, Notice } from './ui';
import { api } from '../../lib/api';
import { fmtAdminDateTime, fmtAdminShortDateTime } from './ui/date';

/**
 * 예약 상세의 「가이드 링크」 — 가이드가 로그인 없이 휴대폰으로 여는 투어 전용 주소(/guide/{토큰})를
 * 만들고 · 복사하고 · 끊는다. 규칙은 functions/lib/guideLinks.ts (2026-12-12, 어드민 남은 작업 1번).
 * 담당 가이드를 배정하면 서버가 저절로 만든다(배정 변경 = 새 링크, 배정 해제 = 끊김).
 * 배정표(숙소배정 › 날짜별 배정)에는 같은 동작을 한 줄로 줄인 GuideLinkChip 을 쓴다.
 */
export interface GuideLinkView {
    token: string;
    createdAt: string;
    lastOpenedAt: string;
    createdBy?: '' | 'admin' | 'auto';
    active: boolean;
    expiresAt: string | null;
    reason: '' | 'revoked' | 'expired' | 'cancelled' | 'no-date';
}

/** 발급 · 재발급 · 끊김 기록 — 예약 상세 「처리 이력」에 섞어 보여 준다 */
export interface GuideLinkEvent {
    at: string;
    kind: 'issued' | 'reissued' | 'revoked';
    by: '' | 'admin' | 'auto';
    reason: '' | 'reissued' | 'guide-changed' | 'guide-removed' | 'manual';
    guideName: string;
}

/** 처리 이력 한 줄로 */
export const guideLinkEventText = (e: GuideLinkEvent): { description: string; detail: string } => {
    const who = e.guideName ? `${e.guideName} 가이드` : '';
    if (e.kind === 'revoked') {
        const why = e.reason === 'guide-removed' ? '담당 가이드 배정 해제로' : e.reason === 'manual' ? '담당자가' : '';
        return { description: `가이드 링크 끊김${why ? ` (${why})` : ''}`, detail: who };
    }
    const auto = e.by === 'auto' ? '가이드 배정으로 자동 ' : '';
    return {
        description: e.kind === 'reissued' ? `가이드 링크 ${auto}재발급 (예전 링크는 끊김)` : `가이드 링크 ${auto}발급`,
        detail: who,
    };
};

const REASON: Record<string, string> = {
    expired: '투어가 끝나 만료됐습니다.',
    cancelled: '취소 · 환불된 예약이라 열리지 않습니다.',
    'no-date': '예약에 귀국일이 없어 열리지 않습니다. 날짜를 먼저 넣어 주세요.',
    revoked: '끊긴 링크입니다.',
};

/** 가이드에게 보내는 짧은 안내문(가이드 화면이 일본어라 일본어) */
export interface GuideNoticeInfo {
    productName?: string;
    startDate?: string;
    endDate?: string;
    customerName?: string;
    travelers?: number | string;
}
const ymd = (v?: string) => String(v || '').slice(0, 10);
export const guideNoticeText = (url: string, info?: GuideNoticeInfo) => {
    const lines = ['【ガイド用ツアーページ】'];
    if (info?.productName) lines.push(info.productName);
    const period = [ymd(info?.startDate), ymd(info?.endDate)].filter(Boolean).join(' 〜 ');
    if (period) lines.push(period);
    if (info?.customerName) lines.push(`代表者 ${info.customerName} 様${info.travelers ? ` ・ ${String(info.travelers).replace(/名$/, '')}名` : ''}`);
    lines.push('', '日程・ホテル・精算・残金はこちらから確認してください。', url, '', '※ログイン不要です。ツアー終了後は自動で見られなくなります。');
    return lines.join('\n');
};

const linkUrl = (link: GuideLinkView | null) => (link ? `${window.location.origin}/guide/${link.token}` : '');

const copyText = async (text: string) => {
    try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
};

export const GuideLinkButton: React.FC<{
    reservationId: string;
    notice?: GuideNoticeInfo;
    /** 발급 · 끊기 뒤 최신 기록(처리 이력 다시 그리기) */
    onEvents?: (events: GuideLinkEvent[]) => void;
}> = ({ reservationId, notice, onEvents }) => {
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [ready, setReady] = useState(true);
    const [link, setLink] = useState<GuideLinkView | null>(null);
    const [error, setError] = useState('');
    const [copied, setCopied] = useState<'' | 'url' | 'notice'>('');

    const url = linkUrl(link);

    const run = async (fn: () => Promise<any>) => {
        setLoading(true); setError('');
        try {
            const res = await fn();
            setReady(res?.ready !== false);
            setLink(res?.link || null);
            if (Array.isArray(res?.events)) onEvents?.(res.events);
        } catch (e: any) {
            setError(e?.message || '처리하지 못했습니다.');
        } finally {
            setLoading(false);
        }
    };

    const show = () => { setOpen(true); setCopied(''); run(() => api.guideLinks.get(reservationId)); };
    const issue = () => {
        if (link?.active && !window.confirm('새 링크를 만들면 지금 링크는 바로 열리지 않습니다. 계속할까요?')) return;
        run(() => api.guideLinks.issue(reservationId));
    };
    const revoke = () => {
        if (!window.confirm('이 링크를 끊을까요? 가이드는 더 이상 열 수 없습니다.')) return;
        run(() => api.guideLinks.revoke(reservationId));
    };
    const copy = async (what: 'url' | 'notice') => {
        if (await copyText(what === 'url' ? url : guideNoticeText(url, notice))) { setCopied(what); setTimeout(() => setCopied(''), 1500); }
    };

    return (
        <>
            <button type="button" className="btn btn-sm btn-ink" style={{ flex: 'none' }} onClick={show} title="가이드가 로그인 없이 휴대폰으로 보는 투어 전용 링크">
                <Smartphone size={14} strokeWidth={1.5} />가이드 링크
            </button>
            <Modal
                open={open}
                onClose={() => setOpen(false)}
                title="가이드 전용 링크"
                description="일정 · 호텔(전화 · 체크인/아웃 · 지도) · 현장 경비 계산 · 잔금 받음 체크를 휴대폰으로 봅니다. 고객 메일 · 전화 · 여권 정보는 나오지 않습니다."
                size="sm"
                footer={<Button onClick={() => setOpen(false)}>닫기</Button>}
            >
                <div style={{ display: 'grid', gap: 12 }}>
                    {!ready && <Notice error>가이드 링크 표가 아직 없습니다. 관리자로 로그인한 상태에서 /api/migrate-db 를 한 번 열어 주세요.</Notice>}
                    {error && <Notice error>{error}</Notice>}
                    {ready && !link && !loading && <p style={{ margin: 0, color: 'var(--mw-muted)' }}>아직 만든 링크가 없습니다. 담당 가이드를 배정하면 저절로 만들어집니다.</p>}
                    {link && (
                        <>
                            <div style={{ display: 'flex', gap: 8 }}>
                                <input className="inp" readOnly value={url} onFocus={(e) => e.currentTarget.select()} style={{ flex: 1, minWidth: 0, opacity: link.active ? 1 : 0.5 }} aria-label="가이드 링크 주소" />
                                <Button icon={<Copy size={14} />} onClick={() => copy('url')} disabled={!link.active}>{copied === 'url' ? '복사됨' : '복사'}</Button>
                            </div>
                            {link.active && (
                                <Button icon={<FileText size={14} />} onClick={() => copy('notice')}>
                                    {copied === 'notice' ? '안내문 복사됨' : '가이드 안내문 복사(일본어 · 링크 포함)'}
                                </Button>
                            )}
                            {link.active && (
                                <Button icon={<ExternalLink size={14} />} onClick={() => window.open(`${url}?preview=1`, '_blank', 'noopener')}>
                                    가이드 화면 미리보기(열람 기록 안 남음)
                                </Button>
                            )}
                            <div style={{ fontSize: 13, color: 'var(--mw-muted)', lineHeight: 1.7 }}>
                                만든 시각 {fmtAdminDateTime(link.createdAt)}{link.createdBy === 'auto' ? ' (가이드 배정으로 자동)' : ''}<br />
                                {link.expiresAt ? <>자동 만료 {fmtAdminDateTime(link.expiresAt)} (귀국 다음 날 몽골 시각 자정)<br /></> : null}
                                마지막 열람 {link.lastOpenedAt ? fmtAdminDateTime(link.lastOpenedAt) : '아직 없음'}
                            </div>
                            {!link.active && <Notice error>{REASON[link.reason] || '지금은 열리지 않습니다.'}</Notice>}
                        </>
                    )}
                    {ready && (
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            <Button variant="primary" icon={link ? <RefreshCw size={14} /> : <Link2 size={14} />} onClick={issue} disabled={loading}>
                                {link ? '새 링크 만들기' : '링크 만들기'}
                            </Button>
                            {link?.active && <Button variant="danger" icon={<Unlink size={14} />} onClick={revoke} disabled={loading}>링크 끊기</Button>}
                        </div>
                    )}
                </div>
            </Modal>
        </>
    );
};

/**
 * 배정표 카드의 가이드 링크 한 줄 — 상태(발급됨 · 없음 · 마지막 열람)와 발급 · 복사 버튼.
 * 링크 목록은 배정표가 한 번에 읽어(GET /api/guide-links) 넘겨 준다.
 */
export const GuideLinkChip: React.FC<{
    reservationId: string;
    link: GuideLinkView | null | undefined;
    ready: boolean;
    notice?: GuideNoticeInfo;
    onLink: (link: GuideLinkView | null) => void;
}> = ({ reservationId, link, ready, notice, onLink }) => {
    const [busy, setBusy] = useState(false);
    const [copied, setCopied] = useState<'' | 'url' | 'notice'>('');
    if (!ready) return null;
    const url = linkUrl(link || null);
    const active = !!link?.active;

    const issue = async () => {
        if (active && !window.confirm('새 링크를 만들면 지금 링크는 바로 열리지 않습니다. 계속할까요?')) return;
        setBusy(true);
        try {
            const res: any = await api.guideLinks.issue(reservationId);
            onLink(res?.link || null);
        } catch (e: any) {
            alert('가이드 링크를 만들지 못했습니다: ' + (e?.message || e));
        } finally {
            setBusy(false);
        }
    };
    const copy = async (what: 'url' | 'notice') => {
        if (await copyText(what === 'url' ? url : guideNoticeText(url, notice))) { setCopied(what); setTimeout(() => setCopied(''), 1500); }
    };

    return (
        <div className="ops-link" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 6 }}>
            <Smartphone size={14} strokeWidth={1.5} aria-hidden="true" />
            {active ? (
                <>
                    <Badge tone="confirmed" small>링크 발급됨</Badge>
                    <span className="cell-muted" style={{ fontSize: 12 }}>
                        {link!.lastOpenedAt ? `열람 ${fmtAdminShortDateTime(link!.lastOpenedAt, '')}` : '아직 안 열어 봄'}
                    </span>
                    <button type="button" className="link-action" onClick={() => copy('url')}><Copy size={13} strokeWidth={1.5} />{copied === 'url' ? '복사됨' : '링크 복사'}</button>
                    <button type="button" className="link-action" onClick={() => copy('notice')}><FileText size={13} strokeWidth={1.5} />{copied === 'notice' ? '복사됨' : '안내문 복사'}</button>
                </>
            ) : (
                <>
                    <Badge tone={link ? 'cancel' : 'new'} small>{link ? '링크 만료' : '링크 없음'}</Badge>
                    <button type="button" className="link-action" disabled={busy} onClick={issue}><Link2 size={13} strokeWidth={1.5} />{busy ? '만드는 중…' : '링크 만들기'}</button>
                </>
            )}
        </div>
    );
};
