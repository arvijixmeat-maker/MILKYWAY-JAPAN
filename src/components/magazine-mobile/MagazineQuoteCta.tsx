import { useNavigate } from 'react-router-dom';
import { BoxButtonLink, SEED } from '../../design-system';

/** "CUSTOM TOUR" card that closes the mobile magazine list and article screens. */
export function MagazineQuoteCta() {
    const navigate = useNavigate();
    return (
        <section style={{ margin: '8px 16px 0', borderRadius: 8, padding: '24px 20px', background: SEED.color.mint50, display: 'flex', flexDirection: 'column', gap: 10, color: SEED.color.gray900 }}>
            <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.06em', color: SEED.color.mint700 }}>CUSTOM TOUR</span>
            <h2 style={{ margin: 0, fontSize: 19, fontWeight: 700, lineHeight: 1.45 }}>あなただけの特別なプランを、1分でリクエスト</h2>
            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.7, color: SEED.color.gray600 }}>日本語スタッフが24時間以内にご返信。お見積もりは無料です。</p>
            <BoxButtonLink
                href="/custom-estimate"
                onClick={(e) => { e.preventDefault(); navigate('/custom-estimate'); window.scrollTo(0, 0); }}
                size="large"
                fullWidth
                style={{ marginTop: 6 }}
            >
                お見積もり
            </BoxButtonLink>
        </section>
    );
}
