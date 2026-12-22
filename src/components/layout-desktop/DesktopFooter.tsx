import type { CSSProperties } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ConnectSection, SNS_LINKS } from '../common-shell/ConnectSection';
import { LINE_URL, PHONE_HQ } from '../common-shell/seed';
import { KoreaFlag, MongoliaFlag, SIcon } from '../common-shell/ShellIcons';
import { SEED } from '../../design-system';
import { FOOTER_THEMES } from '../../lib/themeLinks';

interface FooterLink {
    label: string;
    path?: string;
    href?: string;
}

const COLS: { h: string; items: FooterLink[] }[] = [
    {
        h: 'ツアー・旅行商品',
        items: [
            { label: 'モンゴル旅行ガイド', path: '/travel-guide' },
            { label: 'ツアー一覧', path: '/products' },
            { label: '乗馬旅行', path: '/category/horse-riding-tour' },
            { label: 'ゴビ砂漠ツアー', path: '/category/gobi-desert' },
        ],
    },
    { h: 'テーマで探す', items: FOOTER_THEMES },
    {
        h: 'ご予約・ご利用',
        items: [
            { label: 'お見積もり依頼', path: '/custom-estimate' },
            { label: '旅仲間募集', path: '/travel-mates' },
            { label: 'ご予約の流れ', path: '/booking-flow' },
            { label: '予約履歴の確認', path: '/mypage/reservations' },
        ],
    },
    {
        h: '会社情報',
        items: [
            { label: '会社概要', path: '/about' },
            { label: '口コミ', path: '/reviews' },
            { label: 'よくある質問', path: '/faq' },
            { label: 'LINEでお問い合わせ', href: LINE_URL },
        ],
    },
];

const SEP = <span aria-hidden="true" style={{ color: SEED.color.gray300, margin: '0 6px' }}>|</span>;

/** PC site footer (Claude Design 「홈·공통」). The home page also gets the SNS / contact band above it. */
export function DesktopFooter() {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    // The SNS / contact band: home and the tour detail (Claude Design 「홈·공통」).
    const isHome = pathname === '/' || /^\/products\/[^/]+\/?$/.test(pathname);

    const link = (l: FooterLink, style: CSSProperties) =>
        l.href ? (
            <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" className="sh-link" style={style}>{l.label}</a>
        ) : (
            <a key={l.label} href={l.path} onClick={(e) => { e.preventDefault(); if (l.path) navigate(l.path); }} className="sh-link" style={style}>{l.label}</a>
        );

    return (
        <>
            {isHome && <ConnectSection />}
            <footer lang="ja" style={{ width: '100%', boxSizing: 'border-box', background: SEED.color.gray00, color: SEED.color.gray900, fontFamily: SEED.font, borderTop: isHome ? 'none' : `1px solid ${SEED.color.gray200}` }}>
                <div style={{ maxWidth: 1120, margin: '0 auto', padding: '0 32px', boxSizing: 'border-box' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 40, padding: '48px 0 36px' }}>
                        <div style={{ flex: '1 1 300px', maxWidth: 380, display: 'flex', flexDirection: 'column', gap: 14 }}>
                            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: SEED.color.gray900 }}>サポートのご案内</h2>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 15, lineHeight: 1.6, color: SEED.color.gray900 }}>
                                <p style={{ margin: 0 }}>
                                    LINEで相談{' '}
                                    <a href={LINE_URL} target="_blank" rel="noopener noreferrer" style={{ color: SEED.color.gray900, fontWeight: 700, textDecoration: 'none' }}>公式アカウント</a>
                                </p>
                                <p style={{ margin: 0 }}>お急ぎのご相談はLINE公式アカウントへどうぞ</p>
                                <p style={{ margin: 0 }}>モンゴル本社 {PHONE_HQ}</p>
                            </div>
                            <a
                                href="/contact"
                                onClick={(e) => { e.preventDefault(); navigate('/contact'); }}
                                style={{ alignSelf: 'flex-start', marginTop: 6, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: 140, height: 44, padding: '0 20px', border: `1px solid ${SEED.color.gray300}`, borderRadius: SEED.radius.medium, color: SEED.color.gray900, fontSize: 14, fontWeight: 700, textDecoration: 'none' }}
                            >
                                カスタマーセンター
                            </a>
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '32px 24px' }}>
                            {COLS.map((c) => (
                                <div key={c.h} style={{ flex: '0 0 136px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                                    <h3 style={{ margin: '0 0 4px', fontSize: 15, fontWeight: 700, color: SEED.color.gray700 }}>{c.h}</h3>
                                    {c.items.map((l) => link(l, { color: SEED.color.gray700, fontSize: 14, textDecoration: 'none' }))}
                                </div>
                            ))}
                        </div>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16, padding: '18px 0', borderTop: `1px solid ${SEED.color.gray200}` }}>
                        <nav aria-label="規約" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 28px', fontSize: 14 }}>
                            {link({ label: '利用規約', path: '/terms-of-service' }, { color: SEED.color.gray700, textDecoration: 'none' })}
                            {link({ label: 'プライバシーポリシー', path: '/privacy-policy' }, { color: SEED.color.gray900, fontWeight: 700, textDecoration: 'none' })}
                            {link({ label: 'キャンセル・返金ポリシー', path: '/terms-of-service' }, { color: SEED.color.gray700, textDecoration: 'none' })}
                        </nav>
                        <nav aria-label="SNS" style={{ display: 'flex', gap: 4 }}>
                            {SNS_LINKS.map((s) => {
                                const ext = s.href.startsWith('http');
                                return (
                                    <a
                                        key={s.label}
                                        href={s.href}
                                        aria-label={s.label}
                                        target={ext ? '_blank' : undefined}
                                        rel={ext ? 'noopener noreferrer' : undefined}
                                        onClick={ext ? undefined : (e) => { e.preventDefault(); navigate(s.href); }}
                                        className="sh-link"
                                        style={{ width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', color: SEED.color.gray500 }}
                                    >
                                        <SIcon d={s.icon} size={22} />
                                    </a>
                                );
                            })}
                        </nav>
                    </div>

                    <div style={{ padding: '6px 0 48px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, fontSize: 12, lineHeight: 1.8, color: SEED.color.gray600 }}>
                            <div>
                                <p style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: SEED.color.gray700 }}>
                                    <MongoliaFlag height={9} />モンゴル本社
                                </p>
                                <p style={{ margin: 0 }}>
                                    商号 Mongolia Milky Way（SUUN ZAM）{SEP}代表 Davaasuren Bilguun{SEP}事業者登録番号 9011640064{SEP}観光事業登録番号 6124313
                                </p>
                                <p style={{ margin: 0 }}>
                                    住所 ウランバートル市バヤンズルフ区第13ホロー DACOセンター3階306号{SEP}電話 +976 9594 5838 · +976 8010 7766
                                </p>
                            </div>
                            <div>
                                <p style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: SEED.color.gray700 }}>
                                    <KoreaFlag height={9} />韓国代理店
                                </p>
                                <p style={{ margin: 0 }}>
                                    商号 Hello Bolor{SEP}代表 Davaasuren Bolor{SEP}事業者登録番号 730-54-00614{SEP}通信販売業申告番号 第2022-ソウル中浪-1776号
                                </p>
                                <p style={{ margin: 0 }}>
                                    メール bolor1@hanmail.net{SEP}お問い合わせ{' '}
                                    <a href={LINE_URL} target="_blank" rel="noopener noreferrer" style={{ color: SEED.color.gray700, fontWeight: 700, textDecoration: 'underline', textUnderlineOffset: 3 }}>LINE公式アカウント</a>
                                </p>
                            </div>
                            <p style={{ margin: 0, color: SEED.color.gray500 }}>© 2026 Mongolia Milky Way. All rights reserved.</p>
                        </div>
                    </div>
                </div>
            </footer>
        </>
    );
}
