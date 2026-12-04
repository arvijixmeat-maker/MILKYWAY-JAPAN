import { BoxButton, SEED } from '../../design-system';

/** Shown on the home page when the tour list could not be loaded (instead of 「掲載中のツアーはありません」). */
export function HomeLoadError({ pc }: { pc: boolean }) {
    return (
        <section role="alert" style={{ margin: pc ? '40px auto 0' : '32px 20px 0', maxWidth: pc ? 1200 : undefined, padding: pc ? '40px 24px' : '28px 20px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, textAlign: 'center', background: SEED.color.gray50, borderRadius: SEED.radius.medium }}>
            <p style={{ margin: 0, fontSize: pc ? 16 : 15, fontWeight: 700, color: SEED.color.gray900 }}>ツアー情報を読み込めませんでした</p>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.7, color: SEED.color.gray600 }}>通信状況をご確認のうえ、ページを再読み込みしてください。</p>
            <BoxButton variant="tertiary" onClick={() => window.location.reload()}>再読み込み</BoxButton>
        </section>
    );
}
