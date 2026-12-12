import React, { useState } from 'react';
import { Copy, Link2, RefreshCw, Smartphone, Unlink } from 'lucide-react';
import { Button, Modal, Notice } from './ui';
import { api } from '../../lib/api';
import { fmtAdminDateTime } from './ui/date';

/**
 * 예약 상세의 「가이드 링크」 — 가이드가 로그인 없이 휴대폰으로 여는 투어 전용 주소(/guide/{토큰})를
 * 만들고 · 복사하고 · 끊는다. 규칙은 functions/lib/guideLinks.ts (2026-12-12, 어드민 남은 작업 1번).
 */
interface LinkView {
    token: string;
    createdAt: string;
    lastOpenedAt: string;
    active: boolean;
    expiresAt: string | null;
    reason: '' | 'revoked' | 'expired' | 'cancelled' | 'no-date';
}

const REASON: Record<string, string> = {
    expired: '투어가 끝나 만료됐습니다.',
    cancelled: '취소 · 환불된 예약이라 열리지 않습니다.',
    'no-date': '예약에 귀국일이 없어 열리지 않습니다. 날짜를 먼저 넣어 주세요.',
    revoked: '끊긴 링크입니다.',
};

export const GuideLinkButton: React.FC<{ reservationId: string }> = ({ reservationId }) => {
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [ready, setReady] = useState(true);
    const [link, setLink] = useState<LinkView | null>(null);
    const [error, setError] = useState('');
    const [copied, setCopied] = useState(false);

    const url = link ? `${window.location.origin}/guide/${link.token}` : '';

    const run = async (fn: () => Promise<any>) => {
        setLoading(true); setError('');
        try {
            const res = await fn();
            setReady(res?.ready !== false);
            setLink(res?.link || null);
        } catch (e: any) {
            setError(e?.message || '처리하지 못했습니다.');
        } finally {
            setLoading(false);
        }
    };

    const show = () => { setOpen(true); setCopied(false); run(() => api.guideLinks.get(reservationId)); };
    const issue = () => {
        if (link?.active && !window.confirm('새 링크를 만들면 지금 링크는 바로 열리지 않습니다. 계속할까요?')) return;
        run(() => api.guideLinks.issue(reservationId));
    };
    const revoke = () => {
        if (!window.confirm('이 링크를 끊을까요? 가이드는 더 이상 열 수 없습니다.')) return;
        run(() => api.guideLinks.revoke(reservationId));
    };
    const copy = async () => {
        try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* 직접 선택 */ }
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
                    {ready && !link && !loading && <p style={{ margin: 0, color: 'var(--mw-muted)' }}>아직 만든 링크가 없습니다.</p>}
                    {link && (
                        <>
                            <div style={{ display: 'flex', gap: 8 }}>
                                <input className="inp" readOnly value={url} onFocus={(e) => e.currentTarget.select()} style={{ flex: 1, minWidth: 0, opacity: link.active ? 1 : 0.5 }} aria-label="가이드 링크 주소" />
                                <Button icon={<Copy size={14} />} onClick={copy} disabled={!link.active}>{copied ? '복사됨' : '복사'}</Button>
                            </div>
                            <div style={{ fontSize: 13, color: 'var(--mw-muted)', lineHeight: 1.7 }}>
                                만든 시각 {fmtAdminDateTime(link.createdAt)}<br />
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
