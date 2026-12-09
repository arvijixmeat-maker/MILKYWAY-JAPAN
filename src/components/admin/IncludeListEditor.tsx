import { useState } from 'react';
import { CheckCircle2, Plus, X, XCircle } from 'lucide-react';

/**
 * 상품 편집 「포함/불포함」 한 칸.
 * - 입력칸에 여러 줄을 붙여 넣으면 줄마다 하나씩 추가(앞의 「・」 「-」 「1.」 같은 머리표는 뗌), Enter 로도 추가
 * - 「자주 쓰는 항목」 = 견적 편집기와 같은 선택지(constants/quoteOptions) 중 아직 없는 것 — 누르면 추가
 * - 「다른 상품에서 불러오기」 = 그 상품의 항목 중 아직 없는 것만 뒤에 덧붙임(지우지 않음)
 */
interface Props {
    kind: 'inc' | 'exc';
    items: string[];
    onChange: (items: string[]) => void;
    suggestions: Array<[string, string]>;
    others: Array<{ id: string; name: string; items: string[] }>;
}

const BULLET = /^\s*(?:[・•●○◦\-–—*＊✓✔︎☑■□▪▫]+|\d{1,2}[.)．、]|[（(]\d{1,2}[)）])\s*/;
export const splitItems = (text: string) => text.split(/\r?\n/).map((l) => l.replace(BULLET, '').trim()).filter(Boolean);

export function IncludeListEditor({ kind, items, onChange, suggestions, others }: Props) {
    const [draft, setDraft] = useState('');
    const add = (list: string[]) => {
        const next = [...items];
        for (const it of list) if (!next.includes(it)) next.push(it);
        if (next.length !== items.length) onChange(next);
    };
    const commit = () => { add(splitItems(draft)); setDraft(''); };
    const color = kind === 'inc' ? 'var(--mw-green-700)' : 'var(--mw-error-ink)';
    const Mark = kind === 'inc' ? CheckCircle2 : XCircle;
    const left = suggestions.filter(([ja]) => !items.includes(ja));
    const sources = others.filter((o) => o.items.some((it) => !items.includes(it)));

    return (
        <div className="stack" style={{ gap: 8 }}>
            {items.map((item, index) => (
                <div className="row" style={{ gap: 8 }} key={`${index}-${item}`}>
                    <Mark size={18} strokeWidth={1.5} style={{ color, flex: 'none' }} aria-hidden="true" />
                    <span style={{ flex: 1, fontSize: 13.5, color: 'var(--text-body)' }}>{item}</span>
                    <button type="button" className="act-btn danger" onClick={() => onChange(items.filter((_, i) => i !== index))} title="삭제" aria-label="삭제"><X size={16} strokeWidth={1.5} /></button>
                </div>
            ))}
            {items.length === 0 && <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>아직 항목이 없습니다.</p>}

            <div className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
                <textarea
                    className="inp"
                    rows={2}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); commit(); }
                    }}
                    onPaste={(e) => {
                        const text = e.clipboardData.getData('text');
                        if (!/\n/.test(text.trim())) return; // 한 줄은 그대로 입력칸에
                        e.preventDefault();
                        add(splitItems(text));
                    }}
                    placeholder={`${kind === 'inc' ? '포함' : '불포함'} 항목(일본어) 입력 후 Enter — 여러 줄을 붙여 넣으면 줄마다 하나씩 들어갑니다`}
                    style={{ flex: 1, height: 'auto', padding: '8px 12px', lineHeight: 1.6, resize: 'vertical' }}
                />
                <button type="button" className="btn btn-ghost btn-sm" onClick={commit} disabled={!draft.trim()} style={{ flex: 'none' }}><Plus size={14} strokeWidth={1.5} />추가</button>
            </div>

            {left.length > 0 && (
                <div>
                    <div className="muted" style={{ fontSize: 12, marginBottom: 6 }}>자주 쓰는 항목 (누르면 추가)</div>
                    <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                        {left.map(([ja, ko]) => (
                            <button key={ja} type="button" className="chip" onClick={() => add([ja])} title={ko}>
                                <Plus size={13} strokeWidth={1.5} />{ja}<span className="muted" style={{ fontSize: 11 }}>{ko}</span>
                            </button>
                        ))}
                    </div>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => add(left.map(([ja]) => ja))} style={{ marginTop: 6, fontSize: 12 }}>
                        <Plus size={13} strokeWidth={1.5} />자주 쓰는 항목 모두 넣기
                    </button>
                </div>
            )}

            {sources.length > 0 && (
                <select
                    className="select"
                    value=""
                    onChange={(e) => { const o = others.find((x) => x.id === e.target.value); if (o) add(o.items); }}
                    style={{ height: 36, fontSize: 12.5 }}
                    aria-label="다른 상품에서 불러오기"
                >
                    <option value="">다른 상품에서 불러오기 (없는 항목만 덧붙임)</option>
                    {sources.map((o) => <option key={o.id} value={o.id}>{o.name} — {o.items.length}개</option>)}
                </select>
            )}
        </div>
    );
}
