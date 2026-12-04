import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUser } from '../../contexts/UserContext';
import { SEED, Spinner } from '../../design-system';

interface AdminGuardProps {
    children: React.ReactNode;
}

export const AdminGuard: React.FC<AdminGuardProps> = ({ children }) => {
    const { user, loading } = useUser();
    const navigate = useNavigate();

    useEffect(() => {
        if (!loading) {
            if (!user || user.role !== 'admin') {
                // Optional: Show alert or just redirect
                // alert('현재 로그인된 계정은 관리자가 아닙니다.\n관리자 계정으로 다시 로그인해주세요.');
                navigate('/admin/login');
            }
        }
    }, [user, loading, navigate]);

    if (loading) {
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
