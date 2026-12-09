import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Copy, Globe, HelpCircle, Info, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import type { ProductFAQ } from '../../types/product';
import { COMMON_FAQS_QUERY, DEFAULT_PRODUCT_FAQS, hasHangul, useCommonFaqs } from '../tour-detail-seed/commonContent';
import { api } from '../../lib/api';
import { Badge, Button } from './ui';

/**
 * FAQ — 상품 편집 「상세 정보」 탭. ProductNoticeEditor 와 같은 모양.
 *   이 상품 전용이 없으면: 고객 화면에 나오는 공통 FAQ 를 그대로 보여 주고(「공통 내용 적용 중」),
 *     「공통 FAQ 고치기」 = 모든 상품에 적용(/api/tour-faqs — FAQ 관리 「상품 공통 FAQ」 탭과 같은 데이터, 상품 저장과 따로 바로 저장),
 *     「이 상품만 따로 쓰기」 = 공통 내용을 복사해 이 상품 전용으로.
 *   전용이 있으면: 예전처럼 상품과 함께 저장.
 */
export function ProductFaqEditor({ value, onChange }: { value: ProductFAQ[] | undefined; onChange: (next: ProductFAQ[]) => void }) {
    const faqs = value ?? [];
    const own = faqs.length > 0;
    const { items: common, isDefault } = useCommonFaqs();
    const qc = useQueryClient();
    const [draft, setDraft] = useState<ProductFAQ[] | null>(null);
    const [saving, setSaving] = useState(false);

    const saveCommon = async () => {
        if (!draft) return;
        const clean = draft.map((f) => ({ question: f.q.trim(), answer: f.a.trim() })).filter((f) => f.question || f.answer);
        if (hasHangul(JSON.stringify(clean))) {
            window.alert('고객 화면에 나가는 글에 한글이 있습니다. 일본어로 고친 뒤 저장해 주세요.');
            return;
        }
        if (!window.confirm(clean.length
            ? '공통 FAQ 를 저장할까요? 전용 FAQ 가 없는 모든 상품의 고객 화면이 바로 바뀝니다.'
            : '공통 FAQ 가 비어 있습니다. 저장하면 처음 기본 문구가 나옵니다. 계속할까요?')) return;
        setSaving(true);
        try {
            await api.tourFaqs.saveBulk(clean);
            await qc.invalidateQueries({ queryKey: COMMON_FAQS_QUERY });
            setDraft(null);
        } catch (e) {
            window.alert('저장하지 못했습니다: ' + (e instanceof Error ? e.message : '알 수 없는 오류'));
        } finally {
            setSaving(false);
        }
    };

    return (
        <section className="edit-sec">
            <div className="edit-sec-head">
                <HelpCircle size={18} strokeWidth={1.5} />
                <h4>FAQ (자주 묻는 질문)</h4>
                {draft ? <Badge tone="wait" small>공통 FAQ 고치는 중</Badge>
                    : own ? <Badge tone="new" small>이 상품 전용</Badge>
                        : <Badge tone="sent" small>공통 내용 적용 중</Badge>}
            </div>

            {draft ? (
                <div className="stack" style={{ gap: 10 }}>
                    <div className="card-muted-note">
                        <Globe size={18} strokeWidth={1.5} style={{ flex: 'none' }} />
                        <span>모든 상품에 적용되는 공통 FAQ 입니다(FAQ 관리 「상품 공통 FAQ」 와 같은 내용). 「공통으로 저장」을 누르면 바로 저장되고, 전용 FAQ 가 없는 모든 상품의 고객 화면이 바뀝니다. (상품 저장과 따로)</span>
                    </div>
                    <FaqRowsEditor value={draft} onChange={setDraft} />
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end' }}>
                        <Button size="sm" variant="link" icon={<RotateCcw size={15} strokeWidth={1.5} />}
                            onClick={() => window.confirm('처음 기본 문구로 바꿀까요? (저장 전까지는 고객 화면이 그대로입니다)') && setDraft(structuredClone(DEFAULT_PRODUCT_FAQS))}>
                            처음 기본 문구로
                        </Button>
                        <Button size="sm" onClick={() => setDraft(null)} disabled={saving}>취소</Button>
                        <Button size="sm" variant="soft" onClick={saveCommon} disabled={saving}>{saving ? '저장 중…' : '공통으로 저장 (모든 상품)'}</Button>
                    </div>
                </div>
            ) : own ? (
                <div className="stack" style={{ gap: 10 }}>
                    <FaqRowsEditor value={faqs} onChange={onChange} />
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        <button type="button" className="add-line" style={{ flex: '1 1 160px' }}
                            onClick={() => window.confirm('이 상품의 FAQ 를 지울까요? 고객 화면에는 공통 FAQ 가 나옵니다.') && onChange([])}>
                            <Trash2 size={16} strokeWidth={1.5} />전용 지우기 (공통으로 되돌리기)
                        </button>
                    </div>
                </div>
            ) : (
                <div className="stack" style={{ gap: 10 }}>
                    <div className="card-muted-note">
                        <Info size={18} strokeWidth={1.5} style={{ flex: 'none' }} />
                        <span>공통 FAQ 가 적용 중입니다 — 고객 화면에 아래 내용이 그대로 나옵니다.{isDefault ? ' (아직 공통으로 저장한 적이 없어 처음 기본 문구입니다)' : ''}</span>
                    </div>
                    <div style={{ border: '1px solid var(--mw-line)', borderRadius: 8, padding: '6px 16px', background: 'var(--mw-surface)' }}>
                        {common.map((f, i) => (
                            <div key={i} style={{ padding: '10px 0', borderTop: i ? '1px solid var(--mw-line)' : 'none' }}>
                                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-strong)' }}>Q{i + 1}. {f.q}</div>
                                <div style={{ marginTop: 4, fontSize: 13, lineHeight: 1.6, color: 'var(--text-body)', whiteSpace: 'pre-line' }}>{f.a}</div>
                            </div>
                        ))}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        <button type="button" className="add-line" style={{ flex: '1 1 160px' }} onClick={() => setDraft(structuredClone(common))}>
                            <Pencil size={16} strokeWidth={1.5} />공통 FAQ 고치기 (모든 상품)
                        </button>
                        <button type="button" className="add-line" style={{ flex: '1 1 160px' }} onClick={() => onChange(structuredClone(common))}>
                            <Copy size={16} strokeWidth={1.5} />이 상품만 따로 쓰기
                        </button>
                    </div>
                </div>
            )}
        </section>
    );
}

/** Q&A 목록 편집 (상품 전용 · 공통이 같이 씀) */
function FaqRowsEditor({ value, onChange }: { value: ProductFAQ[]; onChange: (next: ProductFAQ[]) => void }) {
    const update = (i: number, patch: Partial<ProductFAQ>) => onChange(value.map((f, j) => (j === i ? { ...f, ...patch } : f)));
    const move = (i: number, dir: -1 | 1) => {
        const j = i + dir;
        if (j < 0 || j >= value.length) return;
        const next = [...value];
        [next[i], next[j]] = [next[j], next[i]];
        onChange(next);
    };
    const iconBtn = { display: 'grid', placeItems: 'center' } as const;
    return (
        <>
            {value.map((faq, i) => (
                <div className="edit-row" key={i}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
                            <span className="cell-mono" style={{ fontSize: 12, paddingTop: 12, color: 'var(--mrt-blue-strong)' }}>Q{i + 1}.</span>
                            <input type="text" className="inp" style={{ flex: 1 }} value={faq.q} onChange={(e) => update(i, { q: e.target.value })} placeholder="질문 (일본어)" />
                        </div>
                        <textarea className="inp" style={{ marginTop: 8 }} value={faq.a} onChange={(e) => update(i, { a: e.target.value })} placeholder="답변 (일본어)" rows={3} />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <button type="button" className="act-btn" style={iconBtn} onClick={() => move(i, -1)} disabled={i === 0} title="위로">
                            <ArrowUp size={16} strokeWidth={1.5} />
                        </button>
                        <button type="button" className="act-btn" style={iconBtn} onClick={() => move(i, 1)} disabled={i === value.length - 1} title="아래로">
                            <ArrowDown size={16} strokeWidth={1.5} />
                        </button>
                        <button type="button" className="act-btn danger" style={iconBtn} onClick={() => onChange(value.filter((_, j) => j !== i))} title="삭제">
                            <Trash2 size={16} strokeWidth={1.5} />
                        </button>
                    </div>
                </div>
            ))}
            <button type="button" className="add-line" onClick={() => onChange([...value, { q: '', a: '' }])}>
                <Plus size={16} strokeWidth={1.5} />Q&A 추가
            </button>
        </>
    );
}
