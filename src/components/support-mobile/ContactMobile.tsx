import { useState, type CSSProperties, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../lib/api';
import {
    BoxButton, BoxButtonLink, Callout, ChipRadioGroup, MultilineTextField, SEED, TextField,
} from '../../design-system';
import { useMe } from '../mypage-desktop/useMyPageData';
import { MobileShell } from '../mobile/MobileShell';
import { LINE_CHAT_URL } from '../mobile/mobileTheme';
import { Ico, SubPageBar } from '../mobile/mobileUi';
import { ScreenBody } from './ScreenBody';
import {
    INQUIRY_EMAIL, INQUIRY_MAX, INQUIRY_NAME_MAX, INQUIRY_NO_MAX, INQUIRY_TYPES, inquiryMailto, isInquiryEmail, type Inquiry, type InquiryType,
} from './contactMail';

/** Speech-bubble icon for the LINE / chat card. */
const CHAT_ICON = 'M4 5h16v11H9l-5 4zM8 9h8M8 12h5';

const TICK = 'M5 12.5l4.5 4.5L19 7.5';
const LINE_GREEN = '#06C755';

/** Bordered white box (Seed: radius 8, hairline, no shadow). */
const box: CSSProperties = { background: SEED.color.gray00, border: `1px solid ${SEED.color.gray200}`, borderRadius: SEED.radius.medium };
/** Off-screen for people, still in the DOM for form-filling bots. */
const trapBox: CSSProperties = {
    position: 'absolute', width: 1, height: 1, margin: -1, padding: 0, border: 0, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap',
};

type SendState = 'idle' | 'sending' | 'sent' | 'failed';

const RETRY_LATER = 'ただいま送信できません。しばらく時間をおいてから、もう一度お試しください。';
const FAILURE_TEXT: Record<string, string> = {
    RATE_LIMITED: `短時間に多くのお問い合わせをいただいております。${RETRY_LATER}`,
    BUSY: `お問い合わせが集中しております。${RETRY_LATER}`,
    EMAIL_REQUIRED: 'メールアドレスをご入力ください。',
    EMAIL_INVALID: 'メールアドレスの形式をご確認ください。',
    MESSAGE_REQUIRED: 'お問い合わせ内容をご入力ください。',
    MESSAGE_TOO_LONG: 'お問い合わせ内容が長すぎます。文章を短くしてお試しください。',
    NAME_TOO_LONG: 'お名前が長すぎます。短くしてお試しください。',
};
const FAILURE_DEFAULT = '送信できませんでした。通信環境をご確認のうえ、もう一度お試しください。';

/**
 * Instant channels (LINE / Channel Talk) and the inquiry form. The form is received by
 * /api/inquiries; when that fails, the same content can be sent from the visitor's mail app.
 */
export function ContactPanel() {
    const { data: me } = useMe();
    const [type, setType] = useState<InquiryType>(INQUIRY_TYPES[0]);
    // null = untouched, so the account's name / e-mail show once it has loaded.
    const [nameInput, setNameInput] = useState<string | null>(null);
    const [emailInput, setEmailInput] = useState<string | null>(null);
    const [no, setNo] = useState('');
    const [msg, setMsg] = useState('');
    const [trap, setTrap] = useState('');
    const [state, setState] = useState<SendState>('idle');
    const [failure, setFailure] = useState('');
    const [emailError, setEmailError] = useState(false);

    // Signed-in members are answered at their account address.
    const accountEmail = me?.email?.trim() || '';
    const name = nameInput ?? me?.name ?? '';
    const email = accountEmail || (emailInput ?? '');

    const sending = state === 'sending';
    const ok = !!msg.trim() && !!name.trim() && !!email.trim();
    const inquiry: Inquiry = { type, reservationNo: no, message: msg, name: name.trim(), email: email.trim() };

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        if (!ok || sending) return;
        if (!isInquiryEmail(email.trim())) {
            setEmailError(true);
            return;
        }
        setState('sending');
        setFailure('');
        try {
            await api.inquiries.create({
                name: name.trim(),
                email: email.trim(),
                kind: type,
                reservation_number: no.trim(),
                message: msg.trim(),
                website: trap,
            });
            setState('sent');
        } catch (err) {
            const code = err instanceof Error ? err.message : '';
            if (code === 'EMAIL_INVALID' || code === 'EMAIL_REQUIRED') setEmailError(true);
            setFailure(FAILURE_TEXT[code] || FAILURE_DEFAULT);
            setState('failed');
        }
    };
    const reset = () => {
        setType(INQUIRY_TYPES[0]);
        setNo('');
        setMsg('');
        setFailure('');
        setState('idle');
    };

    const typeItems = INQUIRY_TYPES.map((t) => ({ value: t, label: t }));

    return (
        <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 8 }}>
                <a href={LINE_CHAT_URL} target="_blank" rel="noopener noreferrer" className="sd-focus" style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 16, borderRadius: SEED.radius.medium, background: LINE_GREEN, color: SEED.color.gray00, textDecoration: 'none', minWidth: 0 }}>
                    <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: '0.02em' }}>LINE</span>
                    <span style={{ fontSize: 15, fontWeight: 700, whiteSpace: 'nowrap' }}>LINEで相談</span>
                    <span style={{ fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>平均3時間以内に返信</span>
                </a>
                <button type="button" className="sd-reset-btn sd-focus" onClick={() => window.openChannelTalk?.()} style={{ ...box, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6, padding: 16, color: SEED.color.gray900, textAlign: 'left', cursor: 'pointer', minWidth: 0 }}>
                    <Ico d={CHAT_ICON} size={20} color={SEED.color.mint700} />
                    <span style={{ fontSize: 15, fontWeight: 700, whiteSpace: 'nowrap' }}>チャットで相談</span>
                    <span style={{ maxWidth: '100%', fontSize: 12, color: SEED.color.gray600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>この画面でそのまま相談</span>
                </button>
            </div>

            {state !== 'sent' ? (
                <form onSubmit={submit} noValidate style={{ ...box, position: 'relative', display: 'flex', flexDirection: 'column', gap: 20, padding: '20px 18px' }}>
                    <span style={{ fontSize: 16, fontWeight: 700, color: SEED.color.gray900 }}>フォームで問い合わせ</span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <span id="contact-type" style={{ fontSize: 14, fontWeight: 700, color: SEED.color.gray900 }}>お問い合わせ種別</span>
                        <ChipRadioGroup<InquiryType> aria-labelledby="contact-type" size="small" items={typeItems} value={type} onValueChange={(v) => v && setType(v)} />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 20 }}>
                        <TextField
                            label="お名前"
                            indicator="必須"
                            value={name}
                            onChange={(e) => setNameInput(e.target.value)}
                            placeholder="山田 太郎"
                            maxLength={INQUIRY_NAME_MAX}
                            showCounter={false}
                            autoComplete="name"
                            required
                            style={{ minWidth: 0 }}
                        />
                        <TextField
                            label="メールアドレス"
                            indicator="必須"
                            type="email"
                            inputMode="email"
                            value={email}
                            onChange={(e) => {
                                setEmailInput(e.target.value);
                                setEmailError(false);
                            }}
                            placeholder="example@mail.jp"
                            maxLength={254}
                            showCounter={false}
                            autoComplete="email"
                            autoCapitalize="none"
                            spellCheck={false}
                            readOnly={!!accountEmail}
                            required
                            invalid={emailError}
                            errorMessage="メールアドレスの形式をご確認ください。"
                            description={accountEmail ? 'ご登録のメールアドレスです' : undefined}
                            style={{ minWidth: 0 }}
                        />
                    </div>
                    <TextField
                        label="予約番号"
                        indicator="任意"
                        value={no}
                        onChange={(e) => setNo(e.target.value)}
                        placeholder="MN023"
                        maxLength={INQUIRY_NO_MAX}
                        showCounter={false}
                        autoComplete="off"
                    />
                    <MultilineTextField
                        label="内容"
                        indicator="必須"
                        rows={5}
                        value={msg}
                        onChange={(e) => setMsg(e.target.value)}
                        placeholder="ご質問内容をご記入ください"
                        maxLength={INQUIRY_MAX}
                        required
                    />
                    <div aria-hidden="true" style={trapBox}>
                        <label>
                            この欄は入力しないでください
                            <input type="text" name="mw_hp_field" value={trap} onChange={(e) => setTrap(e.target.value)} tabIndex={-1} autoComplete="off" />
                        </label>
                    </div>
                    <span style={{ fontSize: 12, lineHeight: 1.7, color: SEED.color.gray600, overflowWrap: 'anywhere' }}>
                        {accountEmail ? 'ご登録のメールアドレス' : 'ご入力のメールアドレス'}宛に、日本語スタッフよりご返信します。
                        <br />メールで直接お送りいただく場合：<a href={`mailto:${INQUIRY_EMAIL}`} style={{ color: SEED.color.mint700, fontWeight: 700 }}>{INQUIRY_EMAIL}</a>
                    </span>
                    {state === 'failed' && (
                        <div role="alert" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                            <Callout variant="danger" title={failure}>
                                お急ぎの場合は、入力内容をメールアプリからお送りいただくか、LINEでご相談ください。
                            </Callout>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                                <BoxButtonLink href={inquiryMailto(inquiry)} size="small" variant="outlined">メールアプリで送信する</BoxButtonLink>
                                <BoxButtonLink href={LINE_CHAT_URL} target="_blank" size="small" variant="outlined">LINEで相談</BoxButtonLink>
                            </div>
                        </div>
                    )}
                    <BoxButton type="submit" size="large" fullWidth disabled={!ok} loading={sending}>
                        {state === 'failed' ? 'もう一度送信する' : '送信する'}
                    </BoxButton>
                </form>
            ) : (
                <div role="status" style={{ ...box, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: '32px 20px', textAlign: 'center' }}>
                    <span style={{ width: 56, height: 56, borderRadius: SEED.radius.full, background: SEED.color.mint50, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Ico d={TICK} size={26} color={SEED.color.mint700} width={2.4} />
                    </span>
                    <span style={{ fontSize: 17, fontWeight: 700, color: SEED.color.gray900 }}>送信しました</span>
                    <span style={{ fontSize: 14, lineHeight: 1.7, color: SEED.color.gray700, overflowWrap: 'anywhere' }}>
                        お問い合わせを受け付けました。日本語スタッフが内容を確認のうえ、ご入力のメールアドレス（{email.trim()}）へ返信いたします。
                    </span>
                    <span style={{ fontSize: 12, lineHeight: 1.7, color: SEED.color.gray600 }}>
                        返信が届かない場合は、迷惑メールフォルダもあわせてご確認ください。
                    </span>
                    <BoxButton size="medium" variant="secondary" onClick={reset}>別の問い合わせをする</BoxButton>
                </div>
            )}
        </>
    );
}

/** Mobile お問い合わせ (Claude Design: "M Contact"). */
export function ContactMobile() {
    const navigate = useNavigate();
    const back = () => {
        if (window.history.length > 1) navigate(-1);
        else navigate('/');
    };

    return (
        <MobileShell>
            <SubPageBar title="お問い合わせ" onBack={back} />
            <ScreenBody eyebrow="CONTACT" lead="日本語スタッフが24時間以内にご返信します。" label="お問い合わせ">
                <ContactPanel />
            </ScreenBody>
        </MobileShell>
    );
}
