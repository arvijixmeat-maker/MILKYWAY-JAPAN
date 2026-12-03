import { useState, type CSSProperties, type ReactNode } from 'react';
import { SIcon } from '../common-shell/ShellIcons';
import { MobileShell } from '../mobile/MobileShell';
import { QCrumbs, QCta, QFlow, QPhoto } from './QuoteParts';
import { EXC_SAMPLE, INC_SAMPLE, Q_PHOTOS, Q_REGIONS, WHY_TABS, type RegionKey } from './quoteSeed';
import { Q_CHECK, useQGo } from './quoteUi';
import { SEED } from '../../design-system';

/*
 * /custom-estimate — introduction of the custom quote (Claude Design QuoteLanding / QuoteLandingMobile).
 * The areas picked here travel to the form as ?area=central,gobi.
 */

const ICON = {
    route: 'M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 15V9a4 4 0 0 1 4-4h2M18 9v6a4 4 0 0 1-4 4h-2',
    list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
    mail: 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3.5 6.5l8.5 6 8.5-6',
};

function useLanding() {
    const go = useQGo();
    const [picked, setPicked] = useState<RegionKey[]>([]);
    const [why, setWhy] = useState(WHY_TABS[0].key);
    const toggle = (k: RegionKey) => setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));
    const names = Q_REGIONS.filter((r) => picked.includes(r.key)).map((r) => r.short);
    return {
        picked,
        toggle,
        names,
        why: WHY_TABS.find((w) => w.key === why) || WHY_TABS[0],
        setWhy,
        start: () => go(`/custom-estimate/request${picked.length ? `?area=${picked.join(',')}` : ''}`),
    };
}

type Landing = ReturnType<typeof useLanding>;

/** Round area pickers (several can be on). */
function RegionPickers({ l, pc }: { l: Landing; pc: boolean }) {
    const size = pc ? 140 : 72;
    return (
        <div role="group" aria-label="行きたいエリア" style={pc ? { display: 'flex', justifyContent: 'center', gap: 56 } : { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
            {Q_REGIONS.map((r) => {
                const on = l.picked.includes(r.key);
                return (
                    <button key={r.key} type="button" aria-pressed={on} onClick={() => l.toggle(r.key)} style={{ padding: 0, border: 'none', background: 'transparent', fontFamily: 'inherit', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: pc ? 14 : 10, minWidth: 0 }}>
                        <span style={{ position: 'relative', width: size, height: size, borderRadius: 9999, boxSizing: 'border-box', padding: pc ? 4 : 3, border: on ? `2px solid ${SEED.color.gray900}` : '2px solid transparent', display: 'block', transition: 'border-color .15s' }}>
                            <span style={{ position: 'relative', display: 'block', width: '100%', height: '100%', borderRadius: 9999, overflow: 'hidden', background: SEED.color.gray100 }}>
                                <img src={r.img} alt="" loading="lazy" decoding="async" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                            </span>
                            {on && (
                                <span aria-hidden="true" style={{ position: 'absolute', right: pc ? 4 : -2, bottom: pc ? 4 : -2, width: pc ? 30 : 22, height: pc ? 30 : 22, borderRadius: 9999, boxSizing: 'border-box', background: SEED.color.gray900, border: `${pc ? 3 : 2}px solid ${SEED.color.gray00}`, color: SEED.color.gray00, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <SIcon d={Q_CHECK} size={pc ? 14 : 11} width={3} />
                                </span>
                            )}
                        </span>
                        <span style={{ fontSize: pc ? 17 : 13, fontWeight: on ? 700 : 400, color: SEED.color.gray900, lineHeight: 1.3, textAlign: 'center', wordBreak: 'keep-all' }}>{r.short}</span>
                    </button>
                );
            })}
        </div>
    );
}

/** 専用車 / 自由な旅程 / 現地ガイド pills and their two photo cards. */
function WhyBlock({ l, pc }: { l: Landing; pc: boolean }) {
    return (
        <>
            <div role="tablist" aria-label="貸切ツアーの特長" style={{ display: 'flex', justifyContent: 'center', gap: pc ? 10 : 8, padding: pc ? 0 : '0 16px' }}>
                {WHY_TABS.map((w) => {
                    const on = l.why.key === w.key;
                    return (
                        <button key={w.key} type="button" role="tab" aria-selected={on} onClick={() => l.setWhy(w.key)} style={{ height: pc ? 44 : 38, padding: pc ? '0 22px' : '0 16px', borderRadius: 9999, border: `1px solid ${on ? SEED.color.gray900 : SEED.color.gray200}`, background: on ? SEED.color.gray900 : SEED.color.gray00, color: on ? SEED.color.gray00 : SEED.color.gray700, fontFamily: 'inherit', fontSize: pc ? 15 : 14, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}>
                            {w.label}
                        </button>
                    );
                })}
            </div>
            <p role="tabpanel" style={{ margin: pc ? '18px 0 32px' : '14px 16px 18px', fontSize: pc ? 16 : 14, lineHeight: 1.6, color: SEED.color.gray600 }}>{l.why.desc}</p>
            <div className={pc ? undefined : 'sh-hscroll'} style={pc ? { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, textAlign: 'left' } : { display: 'flex', gap: 10, overflowX: 'auto', padding: '0 16px', scrollSnapType: 'x mandatory', textAlign: 'left' }}>
                {l.why.cards.map((c) => (
                    <div key={c.title} style={{ ...(pc ? {} : { flex: '0 0 240px', scrollSnapAlign: 'start' }), borderRadius: SEED.radius.medium, overflow: 'hidden', background: SEED.color.gray00, border: `1px solid ${SEED.color.gray200}` }}>
                        <QPhoto src={c.img} alt={c.alt} h={pc ? 300 : 150} r={0} sizes={pc ? '528px' : '240px'} />
                        <p style={{ margin: 0, padding: pc ? '18px 22px 20px' : '12px 14px 14px', fontSize: pc ? 18 : 14, fontWeight: 700, color: SEED.color.gray900 }}>{c.title}</p>
                    </div>
                ))}
            </div>
        </>
    );
}

function FeatureHead({ icon, id, title, body, pc }: { icon: string; id: string; title: ReactNode; body: ReactNode; pc: boolean }) {
    const size = pc ? 48 : 40;
    return (
        <div>
            <span aria-hidden="true" style={{ width: size, height: size, borderRadius: 9999, border: `1.5px solid ${SEED.color.gray300}`, color: SEED.color.gray800, display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box' }}>
                <SIcon d={icon} size={pc ? 22 : 20} width={1.6} />
            </span>
            <h2 id={id} style={{ margin: pc ? '20px 0 12px' : '16px 0 10px', fontSize: pc ? 32 : 22, lineHeight: pc ? 1.35 : 1.4, fontWeight: 700, letterSpacing: pc ? -0.4 : 0, color: SEED.color.gray900 }}>{title}</h2>
            <p style={{ margin: 0, fontSize: pc ? 17 : 15, lineHeight: 1.75, color: SEED.color.gray600 }}>{body}</p>
        </div>
    );
}

/** 含まれるもの / 含まれないもの boxes (examples from the quote editor's choices). */
function IncExc({ pc }: { pc: boolean }) {
    const box = (title: string, items: string[], filled: boolean) => (
        <div style={{ padding: pc ? 28 : 16, borderRadius: SEED.radius.medium, boxSizing: 'border-box', minHeight: pc ? 220 : undefined, ...(filled ? { background: SEED.color.gray50 } : { border: `1px solid ${SEED.color.gray200}` }) }}>
            <p style={{ margin: pc ? '0 0 12px' : '0 0 8px', fontSize: pc ? 18 : 14, fontWeight: 700, color: SEED.color.gray900 }}>{title}</p>
            <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: pc ? 4 : 2 }}>
                {items.map((t) => (
                    <li key={t} style={{ display: 'flex', gap: 6, fontSize: pc ? 15 : 13, lineHeight: 1.7, color: SEED.color.gray600 }}>
                        <span aria-hidden="true" style={{ flex: 'none', color: filled ? SEED.color.mint600 : SEED.color.gray400 }}>{filled ? '✓' : '–'}</span>
                        {t}
                    </li>
                ))}
            </ul>
        </div>
    );
    return (
        <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: pc ? 12 : 8 }}>
                {box('含まれるもの', INC_SAMPLE, true)}
                {box('含まれないもの', EXC_SAMPLE, false)}
            </div>
            <p style={{ margin: '10px 0 0', fontSize: 12, color: SEED.color.gray500 }}>※ 記載は一例です。実際の内容はお見積書ごとにご案内します。</p>
        </div>
    );
}

const PHOTO = Q_PHOTOS;

/* ------------------------------------------------------------------ PC */

export function QuoteLandingDesktop() {
    const l = useLanding();
    const wrap: CSSProperties = { maxWidth: 1120, margin: '0 auto', boxSizing: 'border-box' };
    const feature: CSSProperties = { ...wrap, padding: '100px 32px 0', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 72, alignItems: 'center' };
    return (
        <main lang="ja" style={{ background: SEED.color.gray00, color: SEED.color.gray900, fontFamily: SEED.font }}>
            <section aria-labelledby="qlp-title" style={{ ...wrap, padding: '20px 32px 80px' }}>
                <QCrumbs trail={[{ label: 'ホーム', to: '/' }, { label: 'オーダーメイド見積もり' }]} />
                <div style={{ marginTop: 40, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 560px)', gap: 64, alignItems: 'center' }}>
                    <div>
                        <p style={{ margin: 0, fontSize: 18, color: SEED.color.gray700 }}>私たちだけのオーダーメイド旅行</p>
                        <h1 id="qlp-title" style={{ margin: '10px 0 18px', fontSize: 'clamp(40px, 3.6vw, 52px)', lineHeight: 1.2, whiteSpace: 'nowrap', fontWeight: 700, letterSpacing: -1, color: SEED.color.gray900 }}>モンゴル旅行<br />無料お見積もり</h1>
                        <p style={{ margin: '0 0 32px', fontSize: 17, lineHeight: 1.75, color: SEED.color.gray600 }}>人数・日程・行きたい場所をお知らせいただくだけ。<br />確認しだい、メール・LINEですぐにご返信します。</p>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                            <QCta onClick={l.start} />
                            <span style={{ fontSize: 14, color: SEED.color.gray600 }}>私たちだけの貸切ツアー</span>
                        </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            <QPhoto src={PHOTO.heroCamelLine} alt="青空の下、ラクダに乗る旅行者たち" h={220} r={20} eager />
                            <QPhoto src={PHOTO.heroCamelGrass} alt="草原でラクダ乗りを楽しむ旅行者たち" h={220} r={20} eager />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            <QPhoto src={PHOTO.heroCamelRider} alt="ゴビ砂漠でラクダに乗る旅行者" h={290} r={20} eager />
                            <QPhoto src={PHOTO.heroDunes} alt="夕日に染まる砂丘を進むラクダ" h={150} r={20} eager />
                        </div>
                    </div>
                </div>
            </section>

            <section aria-labelledby="qlp-region" style={{ ...wrap, padding: '0 32px 88px', textAlign: 'center' }}>
                <p style={{ margin: 0, fontSize: 16, color: SEED.color.gray600 }}>どんなモンゴル旅行がしたいですか？</p>
                <h2 id="qlp-region" style={{ margin: '8px 0 36px', fontSize: 32, fontWeight: 700, color: SEED.color.gray900 }}>まずは行きたい場所を選んでください</h2>
                <RegionPickers l={l} pc />
                <p aria-live="polite" style={{ margin: '28px 0 0', fontSize: 14, color: SEED.color.gray500 }}>
                    複数のエリアをひとつの旅程にまとめられます
                    {l.names.length > 0 && <span style={{ color: SEED.color.gray700 }}>{` · ${l.names.join('、')} を選択中`}</span>}
                </p>
                {l.names.length > 0 && <QCta label="このエリアでお見積もり" onClick={l.start} style={{ marginTop: 24, height: 52, fontSize: 16 }} />}
            </section>

            <section aria-labelledby="qlp-why" style={{ padding: '88px 0', background: SEED.color.gray50 }}>
                <div style={{ ...wrap, padding: '0 32px', textAlign: 'center' }}>
                    <h2 id="qlp-why" style={{ margin: '0 0 28px', fontSize: 32, lineHeight: 1.4, fontWeight: 700, color: SEED.color.gray900 }}>Milkyway Japanの<br />貸切ツアーが特別な理由</h2>
                    <WhyBlock l={l} pc />
                </div>
            </section>

            <section aria-labelledby="qlp-f1" style={feature}>
                <FeatureHead pc id="qlp-f1" icon={ICON.route} title={<>私たちのペースに合わせた<br />モンゴルのプライベートツアー</>} body={<>フライトに合わせて空港でお出迎え、<br />行きたい場所と過ごしたい時間を詰め込んで<br />現地ガイドと一緒に旅します。</>} />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        <QPhoto src={PHOTO.sheep} alt="夕日の草原で羊の群れを追う遊牧民" h={180} r={16} />
                        <QPhoto src={PHOTO.turtleRock} alt="テレルジの亀石" h={180} r={16} />
                    </div>
                    <QPhoto src={PHOTO.chinggis} alt="チンギス・ハーン騎馬像" h={372} r={16} />
                </div>
            </section>

            <section aria-labelledby="qlp-f2" style={feature}>
                <IncExc pc />
                <FeatureHead pc id="qlp-f2" icon={ICON.list} title={<>含まれるもの・含まれないものが<br />ひと目でわかる</>} body={<>お見積書では、料金に含まれるものと含まれないものを分けてご案内します。<br />現地でかかる追加費用まで、事前に確認できます。</>} />
            </section>

            <section aria-labelledby="qlp-f3" style={feature}>
                <FeatureHead pc id="qlp-f3" icon={ICON.mail} title={<>お見積書はメール・LINEで<br />すぐに受け取れます</>} body={<>人数・日程・行きたい場所をお知らせいただくだけ。<br />依頼フォームは3分で入力できます。</>} />
                <QFlow variant="pcList" />
            </section>

            <section aria-label="お見積もり依頼" style={{ ...wrap, padding: '100px 32px' }}>
                <div style={{ padding: '56px 48px', borderRadius: SEED.radius.medium, background: SEED.color.gray900, textAlign: 'center' }}>
                    <h2 style={{ margin: '0 0 10px', fontSize: 30, fontWeight: 700, color: SEED.color.gray00 }}>私たちだけのモンゴル旅行、ここから始めましょう</h2>
                    <p style={{ margin: '0 0 28px', fontSize: 16, color: 'rgba(255,255,255,0.75)' }}>お見積もりは無料です。お気軽にご依頼ください。</p>
                    <QCta onClick={l.start} />
                </div>
            </section>
        </main>
    );
}

/* ------------------------------------------------------------------ mobile */

/** Sticky 「無料でお見積もり」 bar at the bottom of the phone page (passed to MobileShell). */
function QuoteLandingBarM({ l }: { l: Landing }) {
    return (
        <div data-mw-actionbar="" style={{ position: 'sticky', bottom: 0, zIndex: 30, padding: '12px 16px calc(10px + env(safe-area-inset-bottom))', background: `linear-gradient(180deg, rgba(255,255,255,0) 0%, ${SEED.color.gray00} 28%)` }}>
            <QCta onClick={l.start} arrow={false} style={{ width: '100%', display: 'flex' }} />
            <p style={{ margin: '8px 0 0', textAlign: 'center', fontSize: 12, color: SEED.color.gray600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {l.names.length ? `${l.names.join(' · ')} 選択中 · 私たちだけの貸切ツアー` : '私たちだけの貸切ツアー'}
            </p>
        </div>
    );
}

export function QuoteLandingMobile() {
    const l = useLanding();
    const body = (
        <div lang="ja" style={{ background: SEED.color.gray00, color: SEED.color.gray900 }}>
            <section aria-labelledby="ql-title" style={{ padding: '28px 16px 32px', textAlign: 'center' }}>
                <p style={{ margin: 0, fontSize: 15, color: SEED.color.gray700 }}>私たちだけのオーダーメイド旅行</p>
                <h1 id="ql-title" style={{ margin: '6px 0 22px', fontSize: 26, fontWeight: 700, letterSpacing: -0.4, color: SEED.color.gray900 }}>モンゴル旅行の無料お見積もり</h1>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <QPhoto src={PHOTO.heroCamelLine} alt="青空の下、ラクダに乗る旅行者たち" h={150} r={16} eager />
                        <QPhoto src={PHOTO.heroCamelGrass} alt="草原でラクダ乗りを楽しむ旅行者たち" h={150} r={16} eager />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <QPhoto src={PHOTO.heroCamelRider} alt="ゴビ砂漠でラクダに乗る旅行者" h={200} r={16} eager />
                        <QPhoto src={PHOTO.heroDunes} alt="夕日に染まる砂丘を進むラクダ" h={100} r={16} eager />
                    </div>
                </div>
            </section>

            <section aria-labelledby="ql-region" style={{ padding: '8px 16px 36px', textAlign: 'center' }}>
                <p style={{ margin: 0, fontSize: 14, color: SEED.color.gray600 }}>どんなモンゴル旅行がしたいですか？</p>
                <h2 id="ql-region" style={{ margin: '6px 0 22px', fontSize: 21, fontWeight: 700, color: SEED.color.gray900 }}>まずは行きたい場所を選んでください</h2>
                <RegionPickers l={l} pc={false} />
                <p style={{ margin: '18px 0 0', fontSize: 13, color: SEED.color.gray500 }}>複数のエリアをひとつの旅程にまとめられます</p>
            </section>

            <section aria-labelledby="ql-why" style={{ padding: '36px 0', background: SEED.color.gray50, textAlign: 'center' }}>
                <h2 id="ql-why" style={{ margin: '0 16px 18px', fontSize: 21, lineHeight: 1.45, fontWeight: 700, color: SEED.color.gray900 }}>Milkyway Japanの<br />貸切ツアーが特別な理由</h2>
                <WhyBlock l={l} pc={false} />
            </section>

            <section aria-labelledby="ql-f1" style={{ padding: '40px 16px 8px' }}>
                <FeatureHead pc={false} id="ql-f1" icon={ICON.route} title={<>私たちのペースに合わせた<br />モンゴルのプライベートツアー</>} body="フライトに合わせて空港でお出迎え、行きたい場所と過ごしたい時間を詰め込んで現地ガイドと一緒に旅します。" />
                <div style={{ marginTop: 22, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <QPhoto src={PHOTO.sheep} alt="夕日の草原で羊の群れを追う遊牧民" h={110} r={14} />
                        <QPhoto src={PHOTO.turtleRock} alt="テレルジの亀石" h={110} r={14} />
                    </div>
                    <QPhoto src={PHOTO.chinggis} alt="チンギス・ハーン騎馬像" h={228} r={14} />
                </div>
            </section>

            <section aria-labelledby="ql-f2" style={{ padding: '40px 16px 8px' }}>
                <FeatureHead pc={false} id="ql-f2" icon={ICON.list} title={<>含まれるもの・含まれないものが<br />ひと目でわかる</>} body="お見積書では、料金に含まれるものと含まれないものを分けてご案内します。現地でかかる追加費用まで、事前に確認できます。" />
                <div style={{ marginTop: 18 }}>
                    <IncExc pc={false} />
                </div>
            </section>

            <section aria-labelledby="ql-f3" style={{ padding: '40px 16px 32px' }}>
                <FeatureHead pc={false} id="ql-f3" icon={ICON.mail} title={<>お見積書はメール・LINEで<br />すぐに受け取れます</>} body="人数・日程・行きたい場所をお知らせいただくだけ。依頼フォームは3分で入力できます。" />
                <QFlow variant="mList" />
            </section>
        </div>
    );
    return (
        <MobileShell bottomBar={<QuoteLandingBarM l={l} />}>
            {body}
        </MobileShell>
    );
}

