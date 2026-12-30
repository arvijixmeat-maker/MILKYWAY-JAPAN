import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useUser } from '../../../contexts/UserContext';
import { ADMIN_NAV, navCount, type AdminPending } from '../adminNav';
import { BrandMark } from './art';
import { SdIcon, type SdIconName } from './icons';
import { s } from './style';

/** 메뉴 id → 시안의 아이콘 */
const ICONS: Record<string, SdIconName> = {
    dashboard: 'dashboard', reservations: 'ticket', quotes: 'doc', 'accommodation-ops': 'bed', 'settle-rates': 'rates', 'guide-send': 'send',
    settlements: 'calc', calendar: 'calendar', guides: 'people', products: 'luggage', 'day-scenes': 'image', magazines: 'i-news', templates: 'template',
    reviews: 'star', faq: 'help', inquiries: 'inbox', banners: 'home', promotions: 'megaphone', categories: 'tree', hotels: 'hotel',
    'tourist-spots': 'mountain', 'design-spots': 'image', 'guide-intro': 'contact',
};

/** 새 디자인의 왼쪽 메뉴 240px — 목록은 기존 메뉴(ADMIN_NAV) 그대로 */
export const SeedNav: React.FC<{ activePage: string; pending: AdminPending | null }> = ({ activePage, pending }) => {
    const navigate = useNavigate();
    const { user, logout } = useUser();
    const leave = async () => {
        try { await logout(); } catch { /* 로그인 화면으로는 간다 */ }
        navigate('/admin/login');
    };
    return (
        <nav className="sdx-nav" aria-label="관리자 메뉴">
            <a href="/admin" aria-label="Milkyway Japan 관리자 홈" style={s('padding:0 12px;display:flex;align-items:center;gap:12px;color:inherit')}>
                <BrandMark />
                <span>
                    <span className="num" style={s('display:block;font-size:16px;letter-spacing:-0.02em;white-space:nowrap;font-weight:bold')}>Milkyway <span style={s('color:(carrot-700)')}>Japan</span></span>
                    <span style={s('display:block;font-size:12px;line-height:150%;color:(gray-700)')}>관리자 콘솔</span>
                </span>
            </a>
            {ADMIN_NAV.map((group) => (
                <div key={group.key} className="sdx-nav-group">
                    <div className="sdx-nav-label">{group.label}</div>
                    {group.items.map((item) => {
                        const count = navCount(item.id, pending);
                        return (
                            <a key={item.id} href={item.href} aria-current={item.id === activePage ? 'page' : undefined}>
                                <SdIcon name={ICONS[item.id] || 'doc'} size={20} />
                                <span>{item.label}</span>
                                {count > 0 && <b className="num" title={`처리 대기 ${count}건`}>{count}</b>}
                            </a>
                        );
                    })}
                </div>
            ))}
            <div className="sdx-nav-foot">
                <div style={{ minWidth: 0 }}>
                    <div className="num" style={s('font-size:14px;font-weight:bold;overflow:hidden;text-overflow:ellipsis')}>{(user?.name || '').trim() || 'Admin'}</div>
                    <div style={s('font-size:12px;line-height:150%;color:(gray-700)')}>운영 관리자</div>
                </div>
                <button type="button" aria-label="로그아웃" title="로그아웃" onClick={leave}><SdIcon name="logout" size={20} /></button>
            </div>
        </nav>
    );
};
