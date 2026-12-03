import { useState } from 'react';
import type { ReactNode } from 'react';
import { SEO } from '../components/seo/SEO';
import {
    ActionableCallout, ActionSheet, AlertDialog, Avatar, BottomSheet, BoxButton, BoxToggleButton, Callout, Checkbox,
    ChevronRightGlyph, ChipButton, ChipRadioGroup, ChipToggleButton, DismissableCallout, InlineAlert, MultilineTextField,
    RadioGroup, SelectBox, SEED, Snackbar, SnackbarProvider, Spinner, Switch, Tabs, TextButton, TextField, useSnackbar,
} from '../design-system';

/**
 * /dev/design-system — every design-system component on one page, for checking on phones and in
 * Cloudflare previews. Not linked anywhere, not in the sitemap, noindex.
 */
export function DesignSystemPreview() {
    return (
        <SnackbarProvider>
            <SEO title="Design System" description="Milkyway design system preview" robots="noindex, nofollow" />
            <Gallery />
        </SnackbarProvider>
    );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section style={{ padding: '24px 16px', borderBottom: `8px solid ${SEED.color.gray100}` }}>
            <h2 style={{ margin: '0 0 16px', fontSize: 13, fontWeight: 700, color: SEED.color.gray600, letterSpacing: '0.02em' }}>{title}</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>{children}</div>
        </section>
    );
}

const Row = ({ children }: { children: ReactNode }) => <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>{children}</div>;

const MONTHS = [
    { value: '6', label: '6月' },
    { value: '7', label: '7月' },
    { value: '8', label: '8月' },
    { value: '9', label: '9月' },
];

function Gallery() {
    const snack = useSnackbar();
    const [dialog, setDialog] = useState(false);
    const [sheet, setSheet] = useState(false);
    const [actions, setActions] = useState(false);
    const [loading, setLoading] = useState(false);
    const [name, setName] = useState('');
    const [tab, setTab] = useState('all');

    return (
        <main style={{ maxWidth: 480, margin: '0 auto', minHeight: '100vh', background: SEED.color.paperDefault, color: SEED.color.inkText, fontFamily: SEED.font }}>
            <header style={{ padding: '28px 16px 20px', borderBottom: `8px solid ${SEED.color.gray100}` }}>
                <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: SEED.color.mint600 }}>Milkyway Design System</p>
                <h1 style={{ margin: '6px 0 0', fontSize: 24, fontWeight: 700, lineHeight: 1.35 }}>コンポーネント一覧</h1>
            </header>

            <Section title="BoxButton">
                <Row>
                    <BoxButton>予約する</BoxButton>
                    <BoxButton variant="secondary">保存</BoxButton>
                    <BoxButton variant="tertiary">戻る</BoxButton>
                </Row>
                <Row>
                    <BoxButton variant="outlined">見積もり依頼</BoxButton>
                    <BoxButton variant="ghost">詳しく見る</BoxButton>
                    <BoxButton variant="danger">削除する</BoxButton>
                </Row>
                <Row>
                    <BoxButton size="xsmall">xsmall</BoxButton>
                    <BoxButton size="small">small</BoxButton>
                    <BoxButton size="medium">medium</BoxButton>
                </Row>
                <BoxButton size="large" fullWidth loading={loading} onClick={() => { setLoading(true); window.setTimeout(() => setLoading(false), 1500); }}>
                    予約内容を確認する
                </BoxButton>
                <BoxButton size="xlarge" fullWidth disabled>選択してください</BoxButton>
            </Section>

            <Section title="TextButton · ChipButton">
                <Row>
                    <TextButton variant="primary" suffixIcon={<ChevronRightGlyph />}>すべて見る</TextButton>
                    <TextButton>変更</TextButton>
                    <TextButton variant="secondary-low" buttonStyle="underlined">利用規約</TextButton>
                    <TextButton variant="danger">キャンセル</TextButton>
                </Row>
                <Row>
                    <ChipButton count={12}>ゴビ砂漠</ChipButton>
                    <ChipButton size="small">並び替え</ChipButton>
                    <ChipButton disabled>受付終了</ChipButton>
                </Row>
            </Section>

            <Section title="ChipToggleButton · ChipRadioGroup · BoxToggleButton">
                <Row>
                    <ChipToggleButton defaultSelected>乗馬</ChipToggleButton>
                    <ChipToggleButton>星空</ChipToggleButton>
                    <ChipToggleButton>遊牧民の家</ChipToggleButton>
                </Row>
                <ChipRadioGroup aria-label="出発月" items={MONTHS} defaultValue="7" />
                <Row>
                    <BoxToggleButton>お気に入り</BoxToggleButton>
                    <BoxToggleButton variant="primary-low" defaultSelected>フォロー中</BoxToggleButton>
                    <BoxToggleButton variant="primary" size="small">フォロー</BoxToggleButton>
                </Row>
            </Section>

            <Section title="Checkbox · RadioGroup · Switch">
                <Checkbox defaultChecked>利用規約に同意します</Checkbox>
                <Checkbox shape="circular">メールでお知らせを受け取る</Checkbox>
                <Checkbox indeterminate>すべて選択</Checkbox>
                <Checkbox shape="ghost" defaultChecked>保存済み</Checkbox>
                <Checkbox disabled>選択できません</Checkbox>
                <RadioGroup
                    aria-label="お部屋"
                    defaultValue="ger"
                    items={[{ value: 'ger', label: 'ゲル' }, { value: 'hotel', label: 'ホテル' }, { value: 'lux', label: '高級ゲル', disabled: true }]}
                />
                <Row>
                    <Switch aria-label="通知" defaultChecked />
                    <Switch aria-label="通知（オフ）" />
                    <Switch aria-label="通知（無効）" disabled />
                </Row>
            </Section>

            <Section title="TextField · MultilineTextField · SelectBox">
                <TextField label="お名前（ローマ字）" indicator="必須" placeholder="TARO YAMADA" value={name} onChange={(e) => setName(e.target.value.toUpperCase())} maxLength={30} description="パスポートと同じ表記でご入力ください" />
                <TextField label="メールアドレス" type="email" invalid errorMessage="メールアドレスの形式をご確認ください" defaultValue="taro@" />
                <TextField variant="underlined" label="人数" suffix="名" inputMode="numeric" placeholder="2" size="small" />
                <TextField label="予約番号" readOnly defaultValue="MW-20270801-01" />
                <MultilineTextField label="ご要望" indicator="任意" placeholder="食事の制限やご希望をお書きください" maxLength={500} />
                <SelectBox label="出発月" items={MONTHS} />
            </Section>

            <Section title="Callout · InlineAlert">
                <Callout title="ご予約前にご確認ください">ツアー代金の一部を予約金としてPayPalでお支払いいただきます。</Callout>
                <Callout variant="outline">予約内容はマイページでいつでもご確認いただけます。</Callout>
                <Callout variant="info">7〜8月は混み合うため、早めのご予約をおすすめします。</Callout>
                <Callout variant="warning">冬季は気温が−30℃まで下がります。</Callout>
                <Callout variant="danger">入力内容に誤りがあります。</Callout>
                <ActionableCallout title="旅の準備ガイド" actionIndicator={<ChevronRightGlyph />}>ビザ・持ち物・両替をまとめました</ActionableCallout>
                <DismissableCallout variant="info">このお知らせは閉じることができます。</DismissableCallout>
                <InlineAlert variant="success">保存しました</InlineAlert>
                <InlineAlert variant="danger" weight="strong">送信できませんでした</InlineAlert>
            </Section>

            <Section title="Spinner · Snackbar">
                <Row>
                    <Spinner size="small" />
                    <Spinner variant="primary" />
                    <span style={{ display: 'inline-flex', padding: 8, borderRadius: 8, background: SEED.color.gray900 }}><Spinner size="small" variant="white" /></span>
                </Row>
                <Snackbar message="お気に入りに追加しました" actionLabel="見る" />
                <Row>
                    <BoxButton size="small" variant="tertiary" onClick={() => snack({ message: 'リンクをコピーしました', type: 'success' })}>Snackbar</BoxButton>
                    <BoxButton size="small" variant="tertiary" onClick={() => snack({ message: 'お気に入りから外しました', actionLabel: '元に戻す', onAction: () => snack({ message: '元に戻しました' }) })}>
                        Snackbar + action
                    </BoxButton>
                </Row>
            </Section>

            <Section title="AlertDialog · BottomSheet · ActionSheet">
                <Row>
                    <BoxButton size="small" variant="secondary" onClick={() => setDialog(true)}>AlertDialog</BoxButton>
                    <BoxButton size="small" variant="secondary" onClick={() => setSheet(true)}>BottomSheet</BoxButton>
                    <BoxButton size="small" variant="secondary" onClick={() => setActions(true)}>ActionSheet</BoxButton>
                </Row>
            </Section>

            <Section title="Tabs · Avatar">
                <Tabs
                    aria-label="ツアーの種類"
                    value={tab}
                    onValueChange={setTab}
                    items={[{ value: 'all', label: 'すべて' }, { value: 'gobi', label: 'ゴビ砂漠', dot: true }, { value: 'central', label: '中央モンゴル' }, { value: 'hovsgol', label: 'フブスグル' }]}
                />
                <Tabs layout="fill" aria-label="レビュー" items={[{ value: 'photo', label: '写真' }, { value: 'text', label: 'レビュー' }]} />
                <Row>
                    <Avatar size="xsmall" fallback="M" />
                    <Avatar size="small" fallback="山" />
                    <Avatar size="medium" fallback="田" badge={<span style={{ width: 10, height: 10, borderRadius: 999, background: SEED.color.mint400 }} />} />
                    <Avatar size="large" src="/img/brand/site-app-192.png" alt="" />
                </Row>
            </Section>

            <div style={{ height: 120 }} />

            <AlertDialog
                open={dialog}
                title="予約をキャンセルしますか？"
                description="キャンセル後は元に戻せません。"
                primaryLabel="キャンセルする"
                primaryVariant="danger"
                onPrimaryAction={() => { setDialog(false); snack({ message: 'キャンセルしました' }); }}
                secondaryLabel="閉じる"
                onSecondaryAction={() => setDialog(false)}
            />
            <BottomSheet
                open={sheet}
                onClose={() => setSheet(false)}
                title="出発日を選択"
                footer={<BoxButton fullWidth size="large" onClick={() => setSheet(false)}>決定</BoxButton>}
            >
                <RadioGroup aria-label="出発日" defaultValue="0801" items={[{ value: '0801', label: '8月1日（土）' }, { value: '0808', label: '8月8日（土）' }, { value: '0815', label: '8月15日（土）' }]} />
            </BottomSheet>
            <ActionSheet
                open={actions}
                onClose={() => setActions(false)}
                title="このツアー"
                actions={[
                    { label: 'リンクをコピー', onClick: () => snack({ message: 'リンクをコピーしました', type: 'success' }) },
                    { label: 'LINEで送る', onClick: () => undefined },
                    { label: 'お気に入りから外す', destructive: true, onClick: () => undefined },
                ]}
            />
        </main>
    );
}
