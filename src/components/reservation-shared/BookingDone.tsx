import { useNavigate } from 'react-router-dom';
import { SIcon } from '../common-shell/ShellIcons';
import { BkButton } from './BookingParts';
import { BI, type PayLinkState } from './bookingShared';
import { SEED } from '../../design-system';

/** Pieces of the お申込み完了 screen shared by PC and mobile (Claude Design: Booking3 / BookingM3). */

const STEPS = [
    { t: 'お申込み完了', s: '完了' },
    { t: '予約金のお支払い', s: 'お客様' },
    { t: 'お支払い確認', s: '担当者' },
    { t: 'ご予約確定', s: 'メールでお知らせ' },
];

/**
 * 「PayPalで予約金を支払う」. The invoice is issued in the background right after the booking is saved,
 * so the link may still be on its way; without it the customer is pointed to the e-mail and My Page.
 */
export function PayButton({ url, state }: { url: string; state: PayLinkState }) {
    const navigate = useNavigate();
    if (state === 'paid') return <BkButton disabled>予約金のお支払いは確認済みです</BkButton>;
    if (state === 'ready' && url) {
        return (
            <BkButton href={url}>
                PayPalで予約金を支払う
                <SIcon d={BI.external} size={17} width={1.8} />
            </BkButton>
        );
    }
    if (state === 'loading') return <BkButton disabled>お支払いリンクを準備しています…</BkButton>;
    return (
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: SEED.color.gray700 }}>お支払いリンクは、ご登録のメールアドレスにお送りします。メールが届かない場合はLINEでお知らせください。</p>
            <BkButton onClick={() => navigate('/mypage/reservations')}>マイページで予約を確認</BkButton>
        </div>
    );
}

/** Index of the step in progress: the deposit (1), or the team's check (2) once it is paid. */
const currentOf = (paid: boolean) => (paid ? 2 : 1);

export function ProgressPC({ paid }: { paid: boolean }) {
    const cur = currentOf(paid);
    return (
        <ol aria-label="ご予約の進行状況" style={{ margin: '32px 0 0', padding: '24px 0 0', borderTop: `1px solid ${SEED.color.gray100}`, listStyle: 'none', display: 'flex' }}>
            {STEPS.map((st, i) => {
                const done = i < cur;
                const on = i === cur;
                return (
                    <li key={st.t} aria-current={on || undefined} style={{ position: 'relative', flex: '1 1 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, textAlign: 'center' }}>
                        {i < STEPS.length - 1 && <span aria-hidden="true" style={{ position: 'absolute', top: 13, left: 'calc(50% + 18px)', right: 'calc(-50% + 18px)', height: 2, background: done ? SEED.color.gray900 : SEED.color.gray200 }} />}
                        <Dot done={done} on={on} size={28} />
                        <span style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <span style={{ fontSize: 14, fontWeight: done || on ? 700 : 400, color: done || on ? SEED.color.gray900 : SEED.color.gray500 }}>{st.t}</span>
                            <span style={{ fontSize: 11, color: on ? SEED.color.gray900 : SEED.color.gray500 }}>{st.s}</span>
                        </span>
                    </li>
                );
            })}
        </ol>
    );
}

export function ProgressM({ paid }: { paid: boolean }) {
    const cur = currentOf(paid);
    return (
        <ol aria-label="ご予約の進行状況" style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column' }}>
            {STEPS.map((st, i) => {
                const done = i < cur;
                const on = i === cur;
                const last = i === STEPS.length - 1;
                return (
                    <li key={st.t} aria-current={on || undefined} style={{ display: 'flex', gap: 12 }}>
                        <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                            <Dot done={done} on={on} size={24} />
                            {!last && <span aria-hidden="true" style={{ width: 2, flex: '1 1 auto', minHeight: 14, background: done ? SEED.color.gray900 : SEED.color.gray200 }} />}
                        </span>
                        <span style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, flex: '1 1 auto', paddingBottom: last ? 0 : 14, minHeight: 24 }}>
                            <span style={{ fontSize: 14, fontWeight: done || on ? 700 : 400, color: done || on ? SEED.color.gray900 : SEED.color.gray500, lineHeight: '24px' }}>{st.t}</span>
                            <span style={{ fontSize: 11, color: on ? SEED.color.gray900 : SEED.color.gray500 }}>{st.s}</span>
                        </span>
                    </li>
                );
            })}
        </ol>
    );
}

function Dot({ done, on, size }: { done: boolean; on: boolean; size: number }) {
    if (done) {
        return (
            <span style={{ flex: 'none', width: size, height: size, borderRadius: 9999, background: SEED.color.gray900, color: SEED.color.gray00, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <SIcon d={BI.check} size={size * 0.55} width={2.4} />
            </span>
        );
    }
    return (
        <span style={{ flex: 'none', width: size, height: size, borderRadius: 9999, background: SEED.color.gray00, border: `2px solid ${on ? SEED.color.gray900 : SEED.color.gray200}`, display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' }}>
            {on && <span style={{ width: size * 0.36, height: size * 0.36, borderRadius: 9999, background: SEED.color.gray900 }} />}
        </span>
    );
}
