import React, { useEffect, useRef, useState } from 'react';
import { ChevronRight, Ellipsis, ExternalLink, Search } from 'lucide-react';
import { AdminSidebar } from './AdminSidebar';
import { AdminAlerts } from './AdminAlerts';
import { AdminSearch } from './AdminSearch';
import { AdminMobileMenu } from './AdminMobileMenu';
import { MOBILE_TABS, navCount, navGroupLabel, useAdminPending } from './adminNav';
import { CountBadge } from './ui';
import { SeedNav } from './seed/SeedNav';
import { SdIcon } from './seed/icons';
import '../../styles/admin-console.css';
// 휴대폰 전용 화면(768px 이하) — admin-console.css 뒤에 와야 덮어쓴다
import '../../styles/admin-mobile.css';
import './seed/seed.css';

interface AdminLayoutProps {
    activePage: string;
    title: string;
    description?: string;
    /** 상단 바의 분류 이름; 없으면 메뉴 분류에서 가져온다 */
    eyebrow?: string;
    /** kept for backward-compat — 검색은 상단 바(Ctrl/⌘+K)에 있다 */
    showSearch?: boolean;
    /** kept for backward-compat with existing call sites; redesign is light-only */
    isDarkMode?: boolean;
    toggleTheme?: () => void;
    actions?: React.ReactNode;
    /** 제목 · 여백을 화면이 직접 그림(정산 화면 넷) — 본문이 메뉴 옆 전체 폭을 씀 */
    bare?: boolean;
    /** 상단 바에 두는 이어지는 화면 링크 */
    links?: { label: string; href: string }[];
    /** 대시보드 · 통합 예약 관리의 새 디자인 틀 — 제목 · 버튼은 화면이 직접 그린다 */
    seed?: boolean;
    /** seed 틀의 위치 표시에서 제목 뒤에 붙는 것 (예: 예약번호). 있으면 제목을 눌러 돌아간다 */
    crumb?: string;
    /** seed 틀: 분류 이름(운영)도 위치에 보이고 본문 바탕을 회색으로 — 정산 단가표 시안 */
    soft?: boolean;
    onCrumbBack?: () => void;
    children: React.ReactNode;
}

/** 숫자(금액 · 건수 · 날짜)에 쓰는 Montserrat — 관리자 화면에서 한 번만 불러온다 */
const MONTSERRAT_HREF = 'https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700&display=swap';
const useMontserrat = () => {
    useEffect(() => {
        if (document.querySelector('link[data-mw-montserrat]')) return;
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = MONTSERRAT_HREF;
        link.setAttribute('data-mw-montserrat', '');
        document.head.appendChild(link);
    }, []);
};

/**
 * 휴대폰에서 표를 카드로 바꿔 보일 때 쓰는 칸 이름표.
 * `.m-cards` 안의 표마다 머리글(th) 글자를 같은 순서의 칸(td)에 data-label 로 적어 둔다.
 * 표 내용이 바뀌면 다시 적는다(필터 · 새로고침).
 */
const labelTables = (root: HTMLElement) => {
    root.querySelectorAll<HTMLTableElement>('.m-cards table.tbl').forEach((table) => {
        const heads = Array.from(table.querySelectorAll<HTMLTableCellElement>('thead th')).map((th) => (th.textContent || '').trim());
        if (heads.length === 0) return;
        table.querySelectorAll<HTMLTableRowElement>('tbody tr').forEach((tr) => {
            let col = 0;
            Array.from(tr.cells).forEach((td) => {
                const label = heads[col] || '';
                if (td.getAttribute('data-label') !== label) {
                    if (label) td.setAttribute('data-label', label); else td.removeAttribute('data-label');
                }
                col += td.colSpan || 1;
            });
        });
    });
};
const useMobileTableLabels = (ref: React.RefObject<HTMLElement | null>) => {
    useEffect(() => {
        const root = ref.current;
        if (!root || typeof MutationObserver === 'undefined') return;
        let raf = 0;
        const run = () => { raf = 0; labelTables(root); };
        run();
        const mo = new MutationObserver(() => { if (!raf) raf = window.requestAnimationFrame(run); });
        mo.observe(root, { childList: true, subtree: true });
        return () => { mo.disconnect(); if (raf) window.cancelAnimationFrame(raf); };
    }, [ref]);
};

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');

/**
 * 관리자 공통 틀 (Claude Design 「MILKYWAY 관리자 · mymilkyway 기준 화면」).
 * PC: 사이드바 240px + 흰 상단 바(위치 · 검색 · 알림 · 사이트 보기) + 본문 최대 1200px(제목 28px · 설명 · 오른쪽 버튼).
 * 768px 이하: 상단 바에 화면 제목, 아래에 탭 4개(홈 · 예약 · 배정 · 메뉴). 「메뉴」가 전체 메뉴 시트(AdminMobileMenu)를 연다.
 */
export const AdminLayout: React.FC<AdminLayoutProps> = ({
    activePage, title, description, eyebrow, actions, bare, links, seed, crumb, soft, onCrumbBack, children,
}) => {
    const group = eyebrow || navGroupLabel(activePage);
    const pending = useAdminPending();
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);
    const contentRef = useRef<HTMLElement>(null);
    useMontserrat();
    useMobileTableLabels(contentRef);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearchOpen(true); }
            else if (e.key === 'Escape') setDrawerOpen(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    const openSearch = () => { setDrawerOpen(false); setMenuOpen(false); setSearchOpen(true); };
    const onTab = MOBILE_TABS.some((t) => t.id === activePage);

    /** 두 틀이 같이 쓰는 하단 탭 · 전체 메뉴 · 검색창 */
    const bottom = (
        <>
            <nav className="tabbar" aria-label="하단 메뉴">
                {MOBILE_TABS.map((tab) => {
                    const active = tab.id === activePage;
                    const count = navCount(tab.id, pending);
                    const Glyph = tab.icon;
                    return (
                        <a key={tab.id} href={tab.href} className={`tabbar-item${active ? ' active' : ''}`} aria-current={active ? 'page' : undefined}>
                            <span className="tabbar-pill"><Glyph size={22} strokeWidth={1.5} aria-hidden="true" /></span>
                            <span>{tab.label}</span>
                            <CountBadge count={count} label={`처리 대기 ${count}건`} className="tabbar-count" />
                        </a>
                    );
                })}
                <button type="button" className={`tabbar-item${onTab ? '' : ' active'}`} aria-haspopup="dialog" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
                    <span className="tabbar-pill"><Ellipsis size={22} strokeWidth={1.5} aria-hidden="true" /></span>
                    <span>메뉴</span>
                </button>
            </nav>

            {menuOpen && (
                <AdminMobileMenu activePage={activePage} pending={pending} onClose={() => setMenuOpen(false)} onSearch={openSearch} />
            )}
            {searchOpen && <AdminSearch onClose={() => setSearchOpen(false)} />}
        </>
    );

    if (seed) {
        return (
            <div className="app seed">
                <SeedNav activePage={activePage} pending={pending} />
                <div className={`sdx-main${soft ? ' soft' : ''}`}>
                    <header className="sdx-top">
                        <div className="sdx-crumbs" aria-label="현재 위치">
                            {(crumb || soft) && group && <><a href="/admin">{group}</a><i><SdIcon name="right" size={14} /></i></>}
                            {crumb
                                ? <><button type="button" onClick={onCrumbBack}>{title}</button><i><SdIcon name="right" size={14} /></i><b>{crumb}</b></>
                                : <b>{title}</b>}
                        </div>
                        <div className="sdx-top-tools">
                            <button type="button" className="sdx-search" onClick={openSearch}><span>예약번호·고객명 검색</span>{isMac ? '⌘ K' : 'Ctrl K'}</button>
                            <button type="button" className="sdx-search-ico" aria-label="검색" onClick={openSearch}><SdIcon name="search" size={22} /></button>
                            <AdminAlerts pending={pending} />
                            <a className="sdx-site" href="/" target="_blank" rel="noopener noreferrer">사이트 보기 <SdIcon name="external" size={16} /></a>
                        </div>
                    </header>
                    <main className="sdx-content" ref={contentRef}>{children}</main>
                </div>
                {bottom}
            </div>
        );
    }

    return (
        <div className={`app${drawerOpen ? ' drawer-open' : ''}`}>
            <button type="button" className="side-scrim" aria-label="메뉴 닫기" tabIndex={drawerOpen ? 0 : -1} onClick={() => setDrawerOpen(false)} />
            <AdminSidebar activePage={activePage} pending={pending} onClose={() => setDrawerOpen(false)} />

            <div className="main">
                <header className="topbar">
                    <div className="topbar-crumbs" aria-label="현재 위치">
                        {group && <><span>{group}</span><ChevronRight size={14} strokeWidth={1.5} aria-hidden="true" /></>}
                        <b>{title}</b>
                    </div>
                    {/* 768px 이하: 화면 제목이 상단 바에 온다 */}
                    <div className="topbar-title">
                        <b>{bare ? group || title : title}</b>
                        {description && !bare && <span>{description}</span>}
                    </div>
                    <div className="topbar-tools">
                        {links?.map((l) => <a key={l.href} className="topbar-site" href={l.href}>{l.label}</a>)}
                        <button type="button" className="topbar-search" onClick={openSearch}>
                            <Search size={18} strokeWidth={1.5} aria-hidden="true" />
                            <span>예약번호·고객명 검색</span>
                            <kbd>{isMac ? '⌘K' : 'Ctrl K'}</kbd>
                        </button>
                        <button type="button" className="side-icon-btn topbar-search-ico" aria-label="검색" onClick={openSearch}>
                            <Search size={20} strokeWidth={1.5} />
                        </button>
                        <AdminAlerts pending={pending} />
                        <a className="topbar-site" href="/" target="_blank" rel="noopener noreferrer">
                            사이트 보기 <ExternalLink size={16} strokeWidth={1.5} aria-hidden="true" />
                        </a>
                    </div>
                </header>

                <main className={`content${bare ? ' content-bare' : ''}`} ref={contentRef}>
                    <div className="content-in">
                        {!bare && <div className="header">
                            <div className="header-in">
                                <div className="header-titles">
                                    <h1 className="page-title">{title}</h1>
                                    {description && <p className="page-desc">{description}</p>}
                                </div>
                                {actions && <div className="header-tools">{actions}</div>}
                            </div>
                        </div>}
                        {children}
                    </div>
                </main>
            </div>

            {bottom}
        </div>
    );
};
