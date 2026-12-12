import React, { useEffect, useRef, useState } from 'react';
import { BoxButton, Callout, TextField, SEED } from '../../design-system';
import { SI } from '../common-shell/seed';
import { SIcon } from '../common-shell/ShellIcons';

/**
 * 잔금 현금 영수증 · 고객 서명 화면 (2026-12-12, 오너 요청) — 가이드 화면 「お金 → 残金」에서 연다.
 * 가이드가 휴대폰을 고객에게 건네면, 고객이 영수증을 확인하고 손가락으로 서명해 제출한다.
 * 제출 = POST /api/guide-view/:token/receipt (견본 /guide/sample 은 서버에 보내지 않음).
 * 서명은 PNG(폭 720px 이하) — 서버가 R2 private/ 에 두고 관리자만 본다(functions/lib/balanceReceipts.ts).
 * 화면 글자는 일본어만, 색 · 글꼴은 가이드 화면과 같은 Seed(숫자만 Montserrat).
 */

const C = SEED.color;
const NUM = `'Montserrat', ${SEED.font}`;
const yen = (n: number) => `¥${Math.round(n || 0).toLocaleString('ja-JP')}`;

export interface ReceiptInfo {
    amount: number;
    reservationNumber: string;
    productName: string;
    leadName: string;
    travelers: number;
    period: string;
    guideName: string;
}

export interface ReceiptResult {
    receipt: { signedAt: string; signerName: string; status: string };
    collected: boolean; collectedBy: string; collectedRole: string; collectedAt: string;
}

/** 몽골 시각 오늘 「2026年12月12日」 */
const todayJa = () => {
    const u = new Date(Date.now() + 8 * 3600000);
    return `${u.getUTCFullYear()}年${u.getUTCMonth() + 1}月${u.getUTCDate()}日`;
};

const SignaturePad: React.FC<{ value: string; onChange: (v: string) => void }> = ({ value, onChange }) => {
    const ref = useRef<HTMLCanvasElement>(null);
    const onChangeRef = useRef(onChange);
    onChangeRef.current = onChange;

    useEffect(() => {
        const c = ref.current;
        if (!c) return;
        const ink = () => { const x = c.getContext('2d')!; x.lineWidth = 2.6; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#000'; x.fillStyle = '#000'; return x; };
        const fit = () => {
            const r = c.getBoundingClientRect(), d = window.devicePixelRatio || 1;
            if (!r.width) return;
            c.width = Math.round(r.width * d); c.height = Math.round(r.height * d);
            c.getContext('2d')!.setTransform(d, 0, 0, d, 0, 0);
            onChangeRef.current(''); // 크기가 바뀌면 그림이 지워지므로 값도 비움
        };
        fit();
        let width = c.getBoundingClientRect().width;
        const ro = new ResizeObserver(() => { const w = c.getBoundingClientRect().width; if (Math.abs(w - width) > 1) { width = w; fit(); } });
        ro.observe(c);
        let on = false, last: [number, number] | null = null;
        const pt = (e: PointerEvent): [number, number] => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
        const down = (e: PointerEvent) => {
            e.preventDefault();
            on = true; last = pt(e); c.setPointerCapture(e.pointerId);
            const x = ink(); x.beginPath(); x.arc(last[0], last[1], 1.3, 0, Math.PI * 2); x.fill();
        };
        const move = (e: PointerEvent) => {
            if (!on || !last) return;
            const p = pt(e), x = ink(); x.beginPath(); x.moveTo(last[0], last[1]); x.lineTo(p[0], p[1]); x.stroke(); last = p;
        };
        const end = () => {
            if (!on) return;
            on = false;
            const w = Math.min(c.width, 720), h = Math.round(c.height * (w / c.width));
            const tmp = document.createElement('canvas');
            tmp.width = w; tmp.height = h;
            tmp.getContext('2d')?.drawImage(c, 0, 0, w, h);
            onChangeRef.current(tmp.toDataURL('image/png'));
        };
        c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move);
        c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
        return () => {
            ro.disconnect();
            c.removeEventListener('pointerdown', down); c.removeEventListener('pointermove', move);
            c.removeEventListener('pointerup', end); c.removeEventListener('pointercancel', end);
        };
    }, []);

    // 「書き直す」로 비우면 칸도 지운다
    useEffect(() => {
        const c = ref.current;
        if (!c || value) return;
        const x = c.getContext('2d');
        if (!x) return;
        x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.restore();
    }, [value]);

    return (
        <div style={{ position: 'relative', height: 180, border: `1px solid ${value ? C.gray900 : C.gray300}`, borderRadius: 8, background: C.paperDefault, overflow: 'hidden' }}>
            {!value && (
                <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, color: C.gray500, pointerEvents: 'none' }}>
                    ここに指でご署名ください
                </span>
            )}
            <span style={{ position: 'absolute', left: 20, right: 20, bottom: 40, borderBottom: `1px dashed ${C.gray300}`, pointerEvents: 'none' }} />
            <span style={{ position: 'absolute', left: 20, bottom: 46, fontSize: 18, color: C.gray400, pointerEvents: 'none' }}>×</span>
            <canvas ref={ref} aria-label="署名欄" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'none', cursor: 'crosshair' }} />
        </div>
    );
};

const Line: React.FC<{ k: string; children: React.ReactNode }> = ({ k, children }) => (
    <div style={{ display: 'flex', gap: 12, padding: '10px 0', borderTop: `1px solid ${C.gray200}`, fontSize: 14 }}>
        <span style={{ width: 84, flex: 'none', color: C.gray600 }}>{k}</span>
        <span style={{ flex: 1, minWidth: 0, fontWeight: 700, overflowWrap: 'anywhere' }}>{children}</span>
    </div>
);

export const ReceiptScreen: React.FC<{
    info: ReceiptInfo;
    sample?: boolean;
    token: string;
    onClose: () => void;
    onSubmitted: (r: ReceiptResult) => void;
}> = ({ info, sample, token, onClose, onSubmitted }) => {
    const [collectedBy, setCollectedBy] = useState(info.guideName || '');
    const [signerName, setSignerName] = useState(info.leadName || '');
    const [signature, setSignature] = useState('');
    const [sending, setSending] = useState(false);
    const [err, setErr] = useState('');
    const [done, setDone] = useState<ReceiptResult | null>(null);
    const date = todayJa();

    useEffect(() => {
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => { document.body.style.overflow = prev; };
    }, []);

    const ready = !!signature && !!signerName.trim() && !!collectedBy.trim();

    const submit = async () => {
        if (!ready) return;
        setSending(true); setErr('');
        try {
            let result: ReceiptResult;
            if (sample) {
                result = {
                    receipt: { signedAt: new Date().toISOString(), signerName: signerName.trim(), status: 'submitted' },
                    collected: true, collectedBy: collectedBy.trim(), collectedRole: 'guide', collectedAt: new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10),
                };
            } else {
                const res = await fetch(`/api/guide-view/${encodeURIComponent(token)}/receipt`, {
                    method: 'POST', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ signerName: signerName.trim(), collectedBy: collectedBy.trim(), signature }),
                });
                const json = await res.json().catch(() => ({}));
                if (!res.ok) throw new Error(json.error || '送信できませんでした。');
                result = json as ReceiptResult;
            }
            setDone(result);
            onSubmitted(result);
        } catch (e: any) {
            setErr(e.message || '送信できませんでした。もう一度お試しください。');
        } finally {
            setSending(false);
        }
    };

    return (
        <div data-mw-overlay="" role="dialog" aria-modal="true" aria-label="領収書"
            style={{ position: 'fixed', inset: 0, zIndex: 50, background: C.gray50, overflowY: 'auto', fontFamily: SEED.font, color: C.gray900 }}>
            <div style={{ position: 'sticky', top: 0, zIndex: 1, background: C.paperDefault, borderBottom: `1px solid ${C.gray200}` }}>
                <div style={{ maxWidth: 480, margin: '0 auto', height: 52, display: 'flex', alignItems: 'center', padding: '0 8px 0 16px' }}>
                    <span style={{ fontSize: 15, fontWeight: 700 }}>{done ? '提出完了' : '残金の領収書'}</span>
                    <span style={{ flex: 1 }} />
                    <BoxButton size="small" variant="ghost" onClick={onClose}>閉じる</BoxButton>
                </div>
            </div>

            <div style={{ maxWidth: 480, margin: '0 auto', padding: 16, paddingBottom: 'calc(32px + env(safe-area-inset-bottom))' }}>
                {done ? (
                    <div style={{ textAlign: 'center', padding: '40px 8px' }}>
                        <div style={{ width: 64, height: 64, margin: '0 auto', borderRadius: 999, background: C.mint50, display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.mint700 }}>
                            <SIcon d={SI.checkCircle} size={32} width={1.8} />
                        </div>
                        <h2 style={{ fontSize: 22, fontWeight: 700, margin: '20px 0 8px' }}>ありがとうございました</h2>
                        <p style={{ fontSize: 14, color: C.gray600, lineHeight: 1.7, margin: 0 }}>
                            {done.receipt.signerName} 様のご署名を受け付けました。<br />領収書は事務所に送られました。
                        </p>
                        <div style={{ fontFamily: NUM, fontSize: 28, fontWeight: 700, marginTop: 20 }}>{yen(info.amount)}</div>
                        <div style={{ marginTop: 32 }}>
                            <BoxButton size="large" variant="tertiary" fullWidth onClick={onClose}>ガイド画面に戻る</BoxButton>
                        </div>
                        {sample && <p style={{ fontSize: 12, color: C.gray500, marginTop: 16 }}>見本ページのため、実際には送信していません。</p>}
                    </div>
                ) : (
                    <div style={{ display: 'grid', gap: 12 }}>
                        <section style={{ background: C.paperDefault, border: `1px solid ${C.gray200}`, borderRadius: 8, padding: '22px 20px 12px' }}>
                            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
                                <h2 style={{ fontSize: 24, fontWeight: 700, margin: 0, letterSpacing: '0.2em' }}>領収書</h2>
                                <span style={{ fontFamily: NUM, fontSize: 11, fontWeight: 700, letterSpacing: '0.12em', color: C.gray500 }}>RECEIPT</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 6, fontSize: 12, color: C.gray600 }}>
                                <span>No. <span style={{ fontFamily: NUM }}>{info.reservationNumber || '-'}</span></span>
                                <span>{date}</span>
                            </div>

                            <div style={{ marginTop: 22, paddingBottom: 6, borderBottom: `1px solid ${C.gray900}`, fontSize: 18, fontWeight: 700 }}>
                                {signerName.trim() || info.leadName} <span style={{ fontSize: 14 }}>様</span>
                            </div>

                            <div style={{ marginTop: 18, padding: '16px 16px 14px', borderRadius: 8, background: C.mint50, borderLeft: `4px solid ${C.mint400}` }}>
                                <div style={{ fontSize: 12, color: C.gray700 }}>金額（現金・日本円）</div>
                                <div style={{ fontFamily: NUM, fontSize: 36, fontWeight: 700, lineHeight: 1.2, marginTop: 2 }}>{yen(info.amount)}<span style={{ fontFamily: SEED.font, fontSize: 14, marginLeft: 4 }}>（税込）</span></div>
                            </div>
                            <p style={{ fontSize: 14, margin: '14px 0 10px', lineHeight: 1.7 }}>但し、ツアー代金の残金として<br />上記金額を現金で正に受領いたしました。</p>

                            <Line k="ツアー">{info.productName}</Line>
                            <Line k="旅行期間"><span style={{ fontFamily: NUM }}>{info.period}</span></Line>
                            <Line k="人数">{info.travelers}名</Line>
                            <Line k="発行">Milkyway Japan（モンゴリア銀河系）</Line>
                            <Line k="受領者">{collectedBy.trim() || '-'}</Line>
                        </section>

                        <section style={{ background: C.paperDefault, border: `1px solid ${C.gray200}`, borderRadius: 8, padding: 16, display: 'grid', gap: 12 }}>
                            <div>
                                <div style={{ fontSize: 15, fontWeight: 700 }}>お客様のご署名</div>
                                <div style={{ fontSize: 13, color: C.gray600, marginTop: 4, lineHeight: 1.6 }}>上記の金額を現金でお支払いいただいたことの確認として、ご署名をお願いします。</div>
                            </div>
                            <TextField label="ご署名者のお名前" value={signerName} maxLength={60} showCounter={false} onChange={(e) => setSignerName(e.target.value)} />
                            <SignaturePad value={signature} onChange={setSignature} />
                            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                                <BoxButton size="small" variant="ghost" disabled={!signature} onClick={() => setSignature('')}>書き直す</BoxButton>
                            </div>
                        </section>

                        <section style={{ background: C.paperDefault, border: `1px solid ${C.gray200}`, borderRadius: 8, padding: 16 }}>
                            <TextField label="受け取った人（ガイド）" value={collectedBy} maxLength={40} showCounter={false} onChange={(e) => setCollectedBy(e.target.value)} />
                        </section>

                        {err && <Callout variant="danger">{err}</Callout>}
                        <BoxButton size="large" fullWidth loading={sending} disabled={!ready} onClick={submit}>署名して提出する</BoxButton>
                        <p style={{ fontSize: 12, color: C.gray500, textAlign: 'center', margin: 0 }}>提出すると、領収書とご署名が事務所に送られます。</p>
                    </div>
                )}
            </div>
        </div>
    );
};
