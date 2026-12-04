import type { MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { BoxButtonLink, SEED } from '../../design-system';
import { SIcon } from '../common-shell/ShellIcons';
import { BOOKING_FLOW_STEPS } from './bookingFlow';

const CLOCK = 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2';

/** ご予約の流れ body (Claude Design: "Booking Flow"): numbered timeline + quote CTA. Shared by PC and mobile. */
export function BookingFlowBody({ compact = false }: { compact?: boolean }) {
    const navigate = useNavigate();
    const link = (path: string) => ({
        href: path,
        onClick: (e: MouseEvent) => {
            e.preventDefault();
            navigate(path);
            window.scrollTo(0, 0);
        },
    });
    const last = BOOKING_FLOW_STEPS.length - 1;

    return (
        <>
            <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', color: SEED.color.gray900 }}>
                {BOOKING_FLOW_STEPS.map((s, i) => (
                    <li key={s.title} style={{ display: 'grid', gridTemplateColumns: '56px minmax(0,1fr)', columnGap: compact ? 16 : 20 }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                            <span
                                aria-hidden="true"
                                style={{
                                    width: 56, height: 56, borderRadius: 8, background: i === last ? SEED.color.primary : SEED.color.mint50, display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    fontSize: 17, fontWeight: 700, color: i === last ? SEED.color.onPrimary : SEED.color.mint700,
                                }}
                            >
                                {String(i + 1).padStart(2, '0')}
                            </span>
                            {i < last && <span aria-hidden="true" style={{ flex: 1, width: 2, margin: '8px 0', background: SEED.color.gray200 }} />}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: `6px 0 ${i < last ? 36 : 8}px` }}>
                            <h2 style={{ margin: 0, fontSize: 19, fontWeight: 700, lineHeight: 1.45 }}>{s.title}</h2>
                            <p style={{ margin: 0, fontSize: compact ? 15 : 14, lineHeight: 1.85, color: SEED.color.gray700 }}>{s.text}</p>
                            <span style={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 6, minHeight: 28, padding: '0 12px', borderRadius: 999, background: SEED.color.gray100, fontSize: 12, fontWeight: 700, color: SEED.color.gray700 }}>
                                <SIcon d={CLOCK} size={14} width={1.8} style={{ color: SEED.color.mint700 }} />
                                {s.when}
                            </span>
                        </div>
                    </li>
                ))}
            </ol>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap', padding: compact ? '22px 20px' : '24px 28px', borderRadius: 8, background: SEED.color.mint50, color: SEED.color.gray900 }}>
                <span style={{ fontSize: 16, fontWeight: 700 }}>まずは無料のお見積もりから</span>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', ...(compact ? { width: '100%' } : null) }}>
                    <BoxButtonLink {...link('/custom-estimate')} size="large" style={compact ? { flex: '1 1 0', minWidth: 0 } : undefined}>お見積もり</BoxButtonLink>
                    <BoxButtonLink {...link('/products')} size="large" variant="outlined" style={compact ? { flex: '1 1 0', minWidth: 0 } : undefined}>ツアーを見る</BoxButtonLink>
                </div>
            </div>
        </>
    );
}
