import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUser } from '../../contexts/UserContext';
import { SEED, Spinner } from '../../design-system';

/**
 * 이 탭에서 이미 관리자로 확인됐는지 — 확인됐으면 다음부터는 /api/auth/me 를 기다리지 않고 화면을 먼저 그린다
 * (「권한 확인 중」 이 매번 오래 남던 문제). 데이터는 서버가 관리자에게만 주므로(requireAdmin) 화면만 먼저 보이는 것.
 * 확인 결과 관리자가 아니면 표시를 지우고 로그인 화면으로 보낸다.
 */
export const ADMIN_OK_KEY = 'mw-admin-ok';
const rememberedAdmin = (): boolean => {
    try { return sessionStorage.getItem(ADMIN_OK_KEY) === '1'; } catch { return false; }
};

interface AdminGuardProps {
    children: React.ReactNode;
}

export const AdminGuard: React.FC<AdminGuardProps> = ({ children }) => {
    const { user, loading } = useUser();
    const navigate = useNavigate();

    useEffect(() => {
        if (loading) return;
        const isAdmin = user?.role === 'admin';
        try {
            if (isAdmin) sessionStorage.setItem(ADMIN_OK_KEY, '1');
            else sessionStorage.removeItem(ADMIN_OK_KEY);
        } catch { /* 저장소를 못 쓰면 매번 기다림 */ }
        if (!isAdmin) navigate('/admin/login');
    }, [user, loading, navigate]);

    if (loading) {
        if (rememberedAdmin()) return <>{children}</>;
        return (
            <div className="min-h-screen flex items-center justify-center" style={{ background: SEED.color.gray50, fontFamily: SEED.font }}>
                <div className="flex flex-col items-center gap-3">
                    <Spinner label="권한 확인 중" />
                    <p style={{ margin: 0, fontSize: 14, color: SEED.color.gray600 }}>권한 확인 중...</p>
                </div>
            </div>
        );
    }

    if (!user || user.role !== 'admin') {
        return null; // Will redirect via useEffect
    }

    return <>{children}</>;
};
