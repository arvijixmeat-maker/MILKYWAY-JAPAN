/**
 * 가이드 등록 초대 링크(/guide-register?invite={토큰}) — 2026-12-12.
 *
 * - 관리자 「가이드 관리」의 「가이드 등록 링크 복사」가 하나씩 만든다(가이드 한 사람에게 카톡 · 라인으로 보냄).
 * - 토큰: 32바이트 난수(base64url 43자) — guideLinks.ts 와 같은 방식, 추측할 수 없음.
 * - 한 번만 쓰임: 이 토큰으로 등록하면 그 가이드는 승인 없이 바로 'active'(배정 목록에 나옴), 토큰은 used_at 이 찍혀 끝.
 * - 만료: 만든 뒤 INVITE_DAYS 일. 만료 · 사용된 토큰으로 등록하면 보통 신청처럼 'pending'(승인 대기)으로 저장.
 * - 토큰 없는 공개 링크(/guide-register)로 등록해도 'pending'.
 * - 이 표가 없으면(마이그레이션 전) 초대 링크를 만들 수 없다 — 관리자 화면에 /api/migrate-db 안내.
 */
import { looksLikeToken, newGuideToken } from './guideLinks';

export const GUIDE_INVITES_TABLE_SQL = `
    CREATE TABLE IF NOT EXISTS guide_invites (
        token TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        used_at TEXT,
        guide_id TEXT
    )
`;

/** 초대 링크 유효 일수 */
export const INVITE_DAYS = 14;

export const newInviteToken = newGuideToken;
export const looksLikeInvite = looksLikeToken;

export const inviteExpiresAt = (now = Date.now()) => new Date(now + INVITE_DAYS * 86400000).toISOString();

export type InviteState = 'valid' | 'used' | 'expired' | 'unknown';

export const inviteState = (row: { expires_at?: string | null; used_at?: string | null } | null | undefined, now = Date.now()): InviteState => {
    if (!row) return 'unknown';
    if (row.used_at) return 'used';
    const exp = Date.parse(String(row.expires_at || ''));
    if (Number.isNaN(exp) || exp <= now) return 'expired';
    return 'valid';
};
