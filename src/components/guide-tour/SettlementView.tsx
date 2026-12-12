import React, { useEffect, useRef, useState } from 'react';
import { AlertDialog, BoxButton, Callout, Checkbox, MultilineTextField, Spinner, TextField, SEED } from '../../design-system';
import { SI } from '../common-shell/seed';
import { SIcon } from '../common-shell/ShellIcons';

/**
 * 가이드 화면 「精算」 탭 — 투어 경비 정산서 (2026-12-12, 오너 요청). 서버 규칙은 functions/lib/tourSettlements.ts.
 * 맨 위 = 사무실에서 받은 현금, 항목마다 予定(인원 × 단가) 옆에 実際 금액을 적음 → 差額 · 合計 · 残り 자동.
 * 입력은 서버에 그때그때 저장(1초 뒤), 「事務所に提出する」 후에는 고칠 수 없음(사무실이 다시 열면 고칠 수 있음).
 * 견본(/guide/sample) · 관리자 미리보기는 서버에 보내지 않는다.
 */

export interface SettleRow {
    id: string;
    kind: 'expense' | 'stay' | 'guide' | 'extra';
    label: string;
    qty: number;
    unit: number;
    actual: number | null;
    note: string;
    byGuide?: boolean;
}
export interface GuideSettlement {
    status: 'editing' | 'submitted' | 'approved';
    title: string;
    advance: number;
    rows: SettleRow[];
    guideNote: string;
    returned: boolean;
    photos: { id: string; at: string; url?: string }[];
    updatedAt: string;
    submittedAt: string;
    approvedAt: string;
    saved: boolean;
}

const NUM = `'Montserrat', ${SEED.font}`;
const C = SEED.color;
const card: React.CSSProperties = { background: C.paperDefault, border: `1px solid ${C.gray200}`, borderRadius: 8 };
const muted: React.CSSProperties = { fontSize: 13, color: C.gray600, lineHeight: 1.6 };
const sectionTitle: React.CSSProperties = { fontSize: 13, fontWeight: 700, color: C.gray600, margin: '0 0 8px' };

const tugrik = (n: number) => `${Math.round(n || 0).toLocaleString('ja-JP')}₮`;
const signed = (n: number) => (n > 0 ? `+${tugrik(n)}` : n < 0 ? `−${tugrik(-n)}` : tugrik(0));
const planOf = (r: SettleRow) => Math.round((r.qty || 0) * (r.unit || 0));
const parseMoney = (s: string): number | null => {
    const t = String(s || '').replace(/[,\s₮]/g, '');
    if (!t) return null;
    const n = Number(t);
    return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
};
const hm = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const PLUS = 'M12 5v14M5 12h14';
const CAMERA = 'M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z';

const GROUPS: { title: string; kinds: SettleRow['kind'][] }[] = [
    { title: '経費', kinds: ['expense', 'extra'] },
    { title: '宿泊', kinds: ['stay'] },
    { title: '人件費（ガイド・ドライバー）', kinds: ['guide'] },
];

/** 사진을 긴 변 1600px JPEG 로 줄임(2MB 이하로) */
const shrink = (file: File): Promise<Blob> => new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
        const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
        const cv = document.createElement('canvas');
        cv.width = Math.round(img.width * scale); cv.height = Math.round(img.height * scale);
        cv.getContext('2d')?.drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        cv.toBlob((b) => (b ? resolve(b) : reject(new Error('画像を読み込めませんでした。'))), 'image/jpeg', 0.82);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('画像を読み込めませんでした。')); };
    img.src = url;
});

export const SettlementView: React.FC<{
    token: string;
    initial: GuideSettlement;
    /** 견본 · 관리자 미리보기 — 서버에 보내지 않음 */
    local: boolean;
}> = ({ token, initial, local }) => {
    const [s, setS] = useState<GuideSettlement>(initial);
    const [drafts, setDrafts] = useState<Record<string, string>>(() => Object.fromEntries(initial.rows.map((r) => [r.id, r.actual == null ? '' : String(r.actual)])));
    const [dirty, setDirty] = useState(0);
    const [saving, setSaving] = useState(false);
    const [savedAt, setSavedAt] = useState(initial.saved ? initial.updatedAt : '');
    const [err, setErr] = useState('');
    const [confirm, setConfirm] = useState(false);
    const [busy, setBusy] = useState(false);
    const fileRef = useRef<HTMLInputElement>(null);
    const latest = useRef(s);
    latest.current = s;
    const base = `/api/guide-view/${encodeURIComponent(token)}/settlement`;
    const editable = s.status === 'editing';

    const call = async (url: string, init: RequestInit) => {
        const res = await fetch(url, { cache: 'no-store', ...init });
        const j = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(j?.error || '保存できませんでした。通信状況を確認してください。');
        return j.settlement as GuideSettlement;
    };

    const save = async () => {
        if (local) { setSavedAt(new Date().toISOString()); return true; }
        const cur = latest.current;
        setSaving(true);
        try {
            const next = await call(base, {
                method: 'PUT', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ rows: cur.rows, guideNote: cur.guideNote, returned: cur.returned }),
            });
            setS((x) => ({ ...x, status: next.status, photos: next.photos, updatedAt: next.updatedAt, saved: true }));
            setSavedAt(next.updatedAt);
            setErr('');
            return true;
        } catch (e) {
            setErr(e instanceof Error ? e.message : String(e));
            return false;
        } finally {
            setSaving(false);
        }
    };

    // 입력이 멈추고 1초 뒤 저장
    useEffect(() => {
        if (!dirty || !editable) return;
        const t = window.setTimeout(() => { void save(); }, 1000);
        return () => window.clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dirty]);

    const edit = (fn: (x: GuideSettlement) => GuideSettlement) => { setS(fn); setDirty((n) => n + 1); };
    const setActual = (id: string, text: string) => {
        setDrafts((d) => ({ ...d, [id]: text }));
        edit((x) => ({ ...x, rows: x.rows.map((r) => (r.id === id ? { ...r, actual: parseMoney(text) } : r)) }));
    };
    const patchRow = (id: string, p: Partial<SettleRow>) => edit((x) => ({ ...x, rows: x.rows.map((r) => (r.id === id ? { ...r, ...p } : r)) }));
    const addExtra = () => {
        const id = `g${Date.now().toString(36)}`;
        setDrafts((d) => ({ ...d, [id]: '' }));
        edit((x) => ({ ...x, rows: [...x.rows, { id, kind: 'extra', label: '', qty: 0, unit: 0, actual: null, note: '', byGuide: true }] }));
    };
    const removeRow = (id: string) => edit((x) => ({ ...x, rows: x.rows.filter((r) => r.id !== id) }));

    const plan = s.rows.reduce((sum, r) => sum + planOf(r), 0);
    const actual = s.rows.reduce((sum, r) => sum + (r.actual ?? 0), 0);
    const left = s.advance - actual;
    const filled = s.rows.filter((r) => r.actual != null).length;

    const addPhoto = async (file: File | undefined) => {
        if (!file) return;
        setBusy(true); setErr('');
        try {
            const blob = await shrink(file);
            if (local) {
                setS((x) => ({ ...x, photos: [...x.photos, { id: `p${Date.now()}`, at: new Date().toISOString(), url: URL.createObjectURL(blob) }] }));
            } else {
                const fd = new FormData();
                fd.append('photo', blob, 'receipt.jpg');
                const next = await call(`${base}/photo`, { method: 'POST', body: fd });
                setS((x) => ({ ...x, photos: next.photos, updatedAt: next.updatedAt, saved: true }));
            }
        } catch (e) {
            setErr(e instanceof Error ? e.message : String(e));
        } finally {
            setBusy(false);
            if (fileRef.current) fileRef.current.value = '';
        }
    };
    const removePhoto = async (id: string) => {
        if (local) { setS((x) => ({ ...x, photos: x.photos.filter((p) => p.id !== id) })); return; }
        setBusy(true);
        try {
            const next = await call(`${base}/photo/${id}`, { method: 'DELETE' });
            setS((x) => ({ ...x, photos: next.photos }));
        } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
    };

    const submit = async () => {
        setConfirm(false);
        setBusy(true); setErr('');
        try {
            if (local) { setS((x) => ({ ...x, status: 'submitted', submittedAt: new Date().toISOString() })); return; }
            if (!(await save())) return;
            const next = await call(`${base}/submit`, { method: 'POST' });
            setS((x) => ({ ...x, status: next.status, submittedAt: next.submittedAt, updatedAt: next.updatedAt }));
        } catch (e) {
            setErr(e instanceof Error ? e.message : String(e));
        } finally {
            setBusy(false);
        }
    };

    const statusBox = s.status === 'approved'
        ? <Callout variant="info">事務所で精算が承認されました。</Callout>
        : s.status === 'submitted'
            ? <Callout variant="normal">{`事務所に提出しました（${hm(s.submittedAt)}）。修正が必要なときは事務所に連絡してください。`}</Callout>
            : null;

    return (
        <div style={{ display: 'grid', gap: 12 }}>
            {statusBox}

            {/* 받은 현금 · 합계 */}
            <section style={{ ...card, padding: 18 }}>
                <div style={{ fontSize: 12, color: C.gray600 }}>事務所から受け取った現金</div>
                <div style={{ fontFamily: NUM, fontSize: 32, fontWeight: 700, lineHeight: 1.2, marginTop: 4 }}>{tugrik(s.advance)}</div>
                {s.title && <div style={{ ...muted, marginTop: 2 }}>{s.title}</div>}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginTop: 14, paddingTop: 14, borderTop: `1px solid ${C.gray200}` }}>
                    {[['予定', tugrik(plan)], ['実際', tugrik(actual)], ['差額', signed(plan - actual)]].map(([k, v]) => (
                        <div key={k}>
                            <div style={{ fontSize: 12, color: C.gray600 }}>{k}</div>
                            <div style={{ fontFamily: NUM, fontSize: 15, fontWeight: 700, marginTop: 2 }}>{v}</div>
                        </div>
                    ))}
                </div>
                <div style={{ marginTop: 12, padding: '12px 14px', borderRadius: 8, background: C.gray50, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 700 }}>{left >= 0 ? '残り（事務所に返す額）' : '超過（立て替えた額）'}</span>
                    <span style={{ fontFamily: NUM, fontSize: 20, fontWeight: 700, color: left >= 0 ? C.gray900 : C.danger }}>{tugrik(Math.abs(left))}</span>
                </div>
                <div style={{ ...muted, fontSize: 12, marginTop: 8 }}>入力済み {filled} / {s.rows.length} 項目</div>
            </section>

            {/* 항목 */}
            {GROUPS.map((g) => {
                const rows = s.rows.filter((r) => g.kinds.includes(r.kind));
                if (!rows.length && g.title !== '経費') return null;
                return (
                    <section key={g.title}>
                        <h3 style={sectionTitle}>{g.title}</h3>
                        <div style={card}>
                            {rows.map((r, i) => {
                                const p = planOf(r);
                                const d = r.actual == null ? null : p - r.actual;
                                return (
                                    <div key={r.id} style={{ padding: 14, borderTop: i ? `1px solid ${C.gray200}` : 'none', display: 'grid', gap: 8 }}>
                                        {r.byGuide && editable ? (
                                            <TextField size="small" label="項目（日付・内容）" placeholder="例：09/21 入場料" value={r.label} maxLength={80} showCounter={false}
                                                onChange={(e) => patchRow(r.id, { label: e.target.value })} />
                                        ) : (
                                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}>
                                                <span style={{ fontSize: 15, fontWeight: 700, minWidth: 0, wordBreak: 'break-word' }}>{r.label || 'その他'}</span>
                                                {r.byGuide && <span style={{ fontSize: 12, color: C.gray600, flex: 'none' }}>予定外</span>}
                                            </div>
                                        )}
                                        {!r.byGuide && (
                                            <div style={{ fontSize: 13, color: C.gray600 }}>
                                                予定 <b style={{ fontFamily: NUM, color: C.gray900 }}>{tugrik(p)}</b>
                                                {r.unit > 0 && <span style={{ fontFamily: NUM }}>（{r.qty} × {tugrik(r.unit)}）</span>}
                                            </div>
                                        )}
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 10, alignItems: 'end' }}>
                                            <TextField size="small" label="実際の金額（₮）" inputMode="numeric" placeholder="0"
                                                value={drafts[r.id] ?? ''} readOnly={!editable}
                                                onChange={(e) => setActual(r.id, e.target.value)} />
                                            <div style={{ textAlign: 'right', minWidth: 84, paddingBottom: 8 }}>
                                                {!r.byGuide && d != null && (
                                                    <>
                                                        <div style={{ fontSize: 11, color: d < 0 ? C.danger : C.gray600 }}>{d < 0 ? '超過' : '差額'}</div>
                                                        <div style={{ fontFamily: NUM, fontSize: 14, fontWeight: 700, color: d < 0 ? C.danger : C.gray900 }}>{signed(d)}</div>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                        {editable && r.byGuide && (
                                            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                                                <BoxButton size="xsmall" variant="ghost" onClick={() => removeRow(r.id)}>削除</BoxButton>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                            {!rows.length && <div style={{ ...muted, padding: 16 }}>項目はまだありません。</div>}
                        </div>
                        {g.title === '経費' && editable && (
                            <div style={{ marginTop: 8 }}>
                                <BoxButton size="small" variant="outlined" onClick={addExtra}>
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><SIcon d={PLUS} size={16} width={2} />予定外の費用を追加</span>
                                </BoxButton>
                            </div>
                        )}
                    </section>
                );
            })}

            {/* 영수증 사진 */}
            <section>
                <h3 style={sectionTitle}>領収書の写真 <span style={{ fontWeight: 400 }}>（{s.photos.length}枚）</span></h3>
                <div style={{ ...card, padding: 14 }}>
                    {s.photos.length > 0 && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: editable ? 12 : 0 }}>
                            {s.photos.map((ph) => (
                                <div key={ph.id} style={{ position: 'relative', aspectRatio: '1 / 1', borderRadius: 6, overflow: 'hidden', background: C.gray100 }}>
                                    <img src={ph.url || `${base}/photo/${ph.id}`} alt="領収書" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                                    {editable && (
                                        <button type="button" aria-label="写真を削除" onClick={() => removePhoto(ph.id)}
                                            style={{ position: 'absolute', top: 4, right: 4, width: 28, height: 28, borderRadius: 999, border: 'none', background: C.gray900, color: C.paperDefault, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                                            <SIcon d={SI.close} size={14} width={2} />
                                        </button>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                    {editable ? (
                        <>
                            <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => addPhoto(e.target.files?.[0])} />
                            <BoxButton size="medium" variant="outlined" style={{ width: '100%' }} disabled={busy} onClick={() => fileRef.current?.click()}>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><SIcon d={CAMERA} size={18} width={1.8} />領収書を撮影・追加</span>
                            </BoxButton>
                        </>
                    ) : !s.photos.length && <div style={muted}>写真はありません。</div>}
                </div>
            </section>

            {/* 메모 · 반환 */}
            <section style={{ ...card, padding: 14, display: 'grid', gap: 12 }}>
                <MultilineTextField label="事務所へのメモ" rows={3} maxLength={1000} placeholder="例：入場料が値上がりしていました"
                    value={s.guideNote} readOnly={!editable} onChange={(e) => edit((x) => ({ ...x, guideNote: e.target.value }))} />
                <Checkbox checked={s.returned} disabled={!editable} onCheckedChange={(v) => edit((x) => ({ ...x, returned: !!v }))}>
                    残りのお金を事務所に返しました
                </Checkbox>
            </section>

            {err && <Callout variant="danger">{err}</Callout>}

            {editable && (
                <div style={{ display: 'grid', gap: 8 }}>
                    <BoxButton size="large" variant="primary" disabled={busy || saving || filled === 0} loading={busy} onClick={() => setConfirm(true)}>
                        事務所に提出する
                    </BoxButton>
                    <div style={{ ...muted, fontSize: 12, textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                        {saving ? <><Spinner size="small" />保存中</> : local ? '見本のため保存されません' : savedAt ? `自動保存しました（${hm(savedAt)}）` : '入力すると自動で保存されます'}
                    </div>
                </div>
            )}

            <AlertDialog
                open={confirm}
                title="精算を提出しますか？"
                description={`実際の合計 ${tugrik(actual)}、${left >= 0 ? `残り ${tugrik(left)}` : `超過 ${tugrik(-left)}`}。提出すると、このページでは修正できません。`}
                primaryLabel="提出する"
                onPrimaryAction={submit}
                secondaryLabel="戻る"
                onSecondaryAction={() => setConfirm(false)}
            />
        </div>
    );
};
