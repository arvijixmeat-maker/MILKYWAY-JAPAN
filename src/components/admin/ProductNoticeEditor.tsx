import { ArrowDown, ArrowUp, Info, Plus, RotateCcw, ShieldAlert, Trash2 } from 'lucide-react';
import type { TourNoticeSection, TourNotices } from '../../types/product';
import { DEFAULT_NOTICES } from '../tour-detail-seed/tourDetailContent';

/**
 * 상품별 유의사항(注意事項) 편집. 비워 두면 고객 화면에는 기본 유의사항이 나옴.
 * 본문은 한 줄이면 문단, 여러 줄이면 줄마다 항목(•)으로 보이고, 6줄 이상이면 4줄만 보이고 「すべて見る」로 접힘.
 */
export function ProductNoticeEditor({ value, onChange }: { value: TourNotices | null | undefined; onChange: (next: TourNotices | null) => void }) {
    const sections = value?.sections ?? [];
    const closing = value?.closing ?? '';
    const set = (next: TourNoticeSection[], nextClosing = closing) => onChange({ sections: next, closing: nextClosing });

    const update = (i: number, patch: Partial<TourNoticeSection>) => set(sections.map((s, j) => (j === i ? { ...s, ...patch } : s)));
    const move = (i: number, dir: -1 | 1) => {
        const j = i + dir;
        if (j < 0 || j >= sections.length) return;
        const next = [...sections];
        [next[i], next[j]] = [next[j], next[i]];
        set(next);
    };
    const loadDefaults = () => {
        if (sections.length > 0 && !window.confirm('지금 입력한 유의사항을 지우고 기본 문구로 바꿀까요?')) return;
        onChange(structuredClone(DEFAULT_NOTICES));
    };
    const clearAll = () => {
        if (window.confirm('이 상품의 유의사항을 모두 지울까요? 고객 화면에는 기본 유의사항이 나옵니다.')) onChange(null);
    };

    const iconBtn = { display: 'grid', placeItems: 'center' } as const;

    return (
        <section className="edit-sec">
            <div className="edit-sec-head">
                <ShieldAlert size={18} strokeWidth={1.5} />
                <h4>유의사항 (注意事項)</h4>
                <span className="muted">비워두면 기본 유의사항이 표시됩니다</span>
            </div>
            <div className="stack" style={{ gap: 10 }}>
                {sections.length === 0 && (
                    <div className="card-muted-note">
                        <Info size={18} strokeWidth={1.5} style={{ flex: 'none' }} />
                        <span>지금은 기본 유의사항(예약금 규정 · 투어 안내 · 게르 숙박 · 동물 체험)이 보입니다. 이 상품만 바꾸려면 「기본 문구 불러오기」 후 고치세요.</span>
                    </div>
                )}

                {sections.map((s, i) => (
                    <div className="edit-row" key={i}>
                        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                            <input type="text" className="inp" value={s.title} onChange={(e) => update(i, { title: e.target.value })} placeholder="제목 (일본어, 예: 予約金のキャンセル規定)" />
                            <textarea
                                className="inp"
                                rows={Math.min(10, Math.max(3, s.body.split('\n').length + 1))}
                                value={s.body}
                                onChange={(e) => update(i, { body: e.target.value })}
                                placeholder={'내용 (일본어). 한 줄이면 문단, 여러 줄이면 줄마다 항목으로 보입니다.\n**굵게** 처럼 감싸면 굵은 글씨가 됩니다.'}
                            />
                            <input type="text" className="inp" value={s.highlight ?? ''} onChange={(e) => update(i, { highlight: e.target.value })} placeholder="강조 문구 (선택 — 검은 띠로 표시, 예: 予約金はキャンセル時期にかかわらず返金不可)" />
                            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--text-body)', cursor: 'pointer' }}>
                                <input type="checkbox" checked={!!s.stayTable} onChange={(e) => update(i, { stayTable: e.target.checked })} />
                                「宿泊タイプ別の設備」 표 붙이기 (게르 · 호텔 설비 비교)
                            </label>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            <button type="button" className="act-btn" style={iconBtn} onClick={() => move(i, -1)} disabled={i === 0} title="위로">
                                <ArrowUp size={16} strokeWidth={1.5} />
                            </button>
                            <button type="button" className="act-btn" style={iconBtn} onClick={() => move(i, 1)} disabled={i === sections.length - 1} title="아래로">
                                <ArrowDown size={16} strokeWidth={1.5} />
                            </button>
                            <button type="button" className="act-btn danger" style={iconBtn} onClick={() => set(sections.filter((_, j) => j !== i))} title="삭제">
                                <Trash2 size={16} strokeWidth={1.5} />
                            </button>
                        </div>
                    </div>
                ))}

                {sections.length > 0 && (
                    <input type="text" className="inp" value={closing} onChange={(e) => set(sections, e.target.value)} placeholder="마무리 문구 (선택 — 맨 아래 회색 상자, 예: 安全で楽しいツアーになるよう…)" />
                )}

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    <button type="button" className="add-line" style={{ flex: '1 1 160px' }} onClick={() => set([...sections, { title: '', body: '' }])}>
                        <Plus size={16} strokeWidth={1.5} />항목 묶음 추가
                    </button>
                    <button type="button" className="add-line" style={{ flex: '1 1 160px' }} onClick={loadDefaults}>
                        <RotateCcw size={16} strokeWidth={1.5} />기본 문구 불러오기
                    </button>
                    {sections.length > 0 && (
                        <button type="button" className="add-line" style={{ flex: '1 1 160px' }} onClick={clearAll}>
                            <Trash2 size={16} strokeWidth={1.5} />모두 지우기 (기본으로)
                        </button>
                    )}
                </div>
            </div>
        </section>
    );
}
