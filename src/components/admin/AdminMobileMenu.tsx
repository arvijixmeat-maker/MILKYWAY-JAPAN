import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExternalLink, LogOut, Search, X } from 'lucide-react';
import { useUser } from '../../contexts/UserContext';
import { ADMIN_NAV, navCount, type AdminPending } from './adminNav';
import { CountBadge } from './ui';

interface AdminMobileMenuProps {
    activePage: string;
    pending: AdminPending | null;
    onClose: () => void;
    onSearch: () => void;
}

/**
 * 휴대폰 「메뉴」 — 아래에서 올라오는 전체 메뉴 시트.
 * 분류(운영 · 콘텐츠 · 사이트 설정)마다 3칸 타일로 보여 주고, 처리할 건수는 타일 위에 숫자로 붙인다.
 * 열려 있는 동안 뒤 화면은 스크롤되지 않고, 휴대폰 「뒤로」 버튼은 페이지를 떠나지 않고 시트만 닫는다.
 */
export const AdminMobileMenu: React.FC<AdminMobileMenuProps> = ({ activePage, pending, onClose, onSearch }) => {
    const navigate = useNavigate();
    const sheetRef = useRef<HTMLDivElement>(null);
    let user: { name?: string } | null | undefined;
    let logout: undefined | (() => void | Promise<void>);
    try {
        const ctx = useUser() as unknown as { logout?: () => void | Promise<void>; user?: { name?: string } | null };
        logout = ctx.logout;
        user = ctx.user;
    } catch { logout = undefined; }
    const who = (user?.name || '').trim() || '관리자';

    // 뒤 화면 스크롤 잠금 + 「뒤로」로 닫기 + Esc 로 닫기
    const closeRef = useRef(onClose);
    closeRef.current = onClose;
    useEffect(() => {
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        let closedByBack = false;
        try { window.history.pushState({ mwAdminMenu: true }, ''); } catch { /* 무시 */ }
        const onPop = () => { closedByBack = true; closeRef.current(); };
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeRef.current(); };
        window.addEventListener('popstate', onPop);
        window.addEventListener('keydown', onKey);
        sheetRef.current?.focus();
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('popstate', onPop);
            window.removeEventListener('keydown', onKey);
            // 버튼으로 닫았으면 넣어 둔 기록 한 칸을 되돌린다
            if (!closedByBack && (window.history.state as { mwAdminMenu?: boolean } | null)?.mwAdminMenu) {
                try { window.history.back(); } catch { /* 무시 */ }
            }
        };
    }, []);

    const handleLogout = async () => {
        try { await logout?.(); } catch { /* ignore */ }
        onClose();
        navigate('/admin/login');
    };

    return (
        <div className="mmenu-scrim" onClick={onClose}>
            <div
                ref={sheetRef} className="mmenu" role="dialog" aria-modal="true" aria-label="전체 메뉴" tabIndex={-1}
                onClick={(e) => e.stopPropagation()}
            >
                <div className="mmenu-grab" aria-hidden="true" />
                <div className="mmenu-head">
                    <b>전체 메뉴</b>
                    <button type="button" className="mmenu-x" aria-label="메뉴 닫기" onClick={onClose}>
                        <X size={22} strokeWidth={1.5} />
                    </button>
                </div>

                <button type="button" className="mmenu-search" onClick={onSearch}>
                    <Search size={18} strokeWidth={1.5} aria-hidden="true" />
                    <span>예약번호 · 고객명 검색</span>
                </button>

                <div className="mmenu-body">
                    {ADMIN_NAV.map((group) => (
                        <section key={group.key} className="mmenu-group" aria-label={group.label}>
                            <h2 className="mmenu-label">{group.label}</h2>
                            <div className="mmenu-grid">
                                {group.items.map((item) => {
                                    const active = item.id === activePage;
                                    const count = navCount(item.id, pending);
                                    const Glyph = item.icon;
                                    return (
                                        <a
                                            key={item.id} href={item.href} className={`mmenu-tile${active ? ' active' : ''}`}
                                            aria-current={active ? 'page' : undefined}
                                        >
                                            <span className="mmenu-ico"><Glyph size={22} strokeWidth={1.5} aria-hidden="true" /></span>
                                            <span className="mmenu-name">{item.label}</span>
                                            <CountBadge count={count} label={`처리 대기 ${count}건`} className="mmenu-count" />
                                        </a>
                                    );
                                })}
                            </div>
                        </section>
                    ))}
                </div>

                <div className="mmenu-foot">
                    <span className="mmenu-who"><span className="av">{who.slice(0, 1)}</span><b>{who}</b></span>
                    <a className="mmenu-link" href="/" target="_blank" rel="noopener noreferrer">
                        사이트 보기 <ExternalLink size={16} strokeWidth={1.5} aria-hidden="true" />
                    </a>
                    <button type="button" className="mmenu-link" onClick={handleLogout}>
                        로그아웃 <LogOut size={16} strokeWidth={1.5} aria-hidden="true" />
                    </button>
                </div>
            </div>
        </div>
    );
};
