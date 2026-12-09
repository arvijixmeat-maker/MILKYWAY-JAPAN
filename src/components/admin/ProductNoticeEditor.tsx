import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Copy, Globe, Info, Pencil, Plus, RotateCcw, ShieldAlert, Trash2 } from 'lucide-react';
import type { TourNoticeSection, TourNotices } from '../../types/product';
import { cleanNotices, DEFAULT_NOTICES } from '../tour-detail-seed/tourDetailContent';
import { COMMON_NOTICES_KEY, COMMON_NOTICES_QUERY, hasHangul, useCommonNotices } from '../tour-detail-seed/commonContent';
import { api } from '../../lib/api';
import { Badge, Button } from './ui';

/**
 * 유의사항(注意事項) — 상품 편집 「상세 정보」 탭.
 *   이 상품 전용이 없으면: 고객 화면에 나오는 공통 유의사항을 그대로 보여 주고(「공통 내용 적용 중」),
 *     「공통 유의사항 고치기」 = 모든 상품에 적용(settings common_notices, 상품 저장과 따로 바로 저장),
 *     「이 상품만 따로 쓰기」 = 공통 내용을 복사해 이 상품 전용으로.
 *   전용이 있으면: 예전처럼 상품과 함께 저장, 「공통으로 되돌리기」 로 지움.
 * 본문은 한 줄이면 문단, 여러 줄이면 줄마다 항목(•)으로 보이고, 6줄 이상이면 4줄만 보이고 「すべて見る」로 접힘.
 */
export function ProductNoticeEditor({ value, onChange }: { value: TourNotices | null | undefined; onChange: (next: TourNotices | null) => void }) {
    const own = (value?.sections?.length ?? 0) > 0;
    const { notices: common, isDefault } = useCommonNotices();
    const qc = useQueryClient();
    const [draft, setDraft] = useState<TourNotices | null>(null);
    const [saving, setSaving] = useState(false);

    const startCommonEdit = () => setDraft(structuredClone(common));
    const saveCommon = async () => {
        if (!draft) return;
        const clean = cleanNotices(draft);
        if (clean && hasHangul(JSON.stringify(clean))) {
            window.alert('고객 화면에 나가는 글에 한글이 있습니다. 일본어로 고친 뒤 저장해 주세요.');
            return;
        }
        if (!window.confirm(clean
            ? '공통 유의사항을 저장할까요? 전용 유의사항이 없는 모든 상품의 고객 화면이 바로 바뀝니다.'
            : '공통 유의사항이 비어 있습니다. 저장하면 처음 기본 문구가 나옵니다. 계속할까요?')) return;
        setSaving(true);
        try {
            await api.settings.save(COMMON_NOTICES_KEY, clean ? JSON.stringify(clean) : '');
            await qc.invalidateQueries({ queryKey: COMMON_NOTICES_QUERY });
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
                <ShieldAlert size={18} strokeWidth={1.5} />
                <h4>유의사항 (注意事項)</h4>
                {draft ? <Badge tone="wait" small>공통 유의사항 고치는 중</Badge>
                    : own ? <Badge tone="new" small>이 상품 전용</Badge>
                        : <Badge tone="sent" small>공통 내용 적용 중</Badge>}
            </div>

            {draft ? (
                <div className="stack" style={{ gap: 10 }}>
                    <div className="card-muted-note">
                        <Globe size={18} strokeWidth={1.5} style={{ flex: 'none' }} />
                        <span>모든 상품에 적용되는 공통 유의사항입니다. 「공통으로 저장」을 누르면 바로 저장되고, 전용 유의사항이 없는 모든 상품의 고객 화면이 바뀝니다. (상품 저장과 따로)</span>
                    </div>
                    <NoticeSectionsEditor value={draft} onChange={setDraft} />
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end' }}>
                        <Button size="sm" variant="link" icon={<RotateCcw size={15} strokeWidth={1.5} />}
                            onClick={() => window.confirm('처음 기본 문구로 바꿀까요? (저장 전까지는 고객 화면이 그대로입니다)') && setDraft(structuredClone(DEFAULT_NOTICES))}>
                            처음 기본 문구로
                        </Button>
                        <Button size="sm" onClick={() => setDraft(null)} disabled={saving}>취소</Button>
                        <Button size="sm" variant="soft" onClick={saveCommon} disabled={saving}>{saving ? '저장 중…' : '공통으로 저장 (모든 상품)'}</Button>
                    </div>
                </div>
            ) : own ? (
                <div className="stack" style={{ gap: 10 }}>
                    <NoticeSectionsEditor value={value!} onChange={onChange} />
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        <button type="button" className="add-line" style={{ flex: '1 1 160px' }}
                            onClick={() => window.confirm('지금 입력한 유의사항을 지우고 공통 문구로 바꿀까요?') && onChange(structuredClone(common))}>
                            <Copy size={16} strokeWidth={1.5} />공통 문구로 덮어쓰기
                        </button>
                        <button type="button" className="add-line" style={{ flex: '1 1 160px' }}
                            onClick={() => window.confirm('이 상품의 유의사항을 지울까요? 고객 화면에는 공통 유의사항이 나옵니다.') && onChange(null)}>
                            <Trash2 size={16} strokeWidth={1.5} />전용 지우기 (공통으로 되돌리기)
                        </button>
                    </div>
                </div>
            ) : (
                <div className="stack" style={{ gap: 10 }}>
                    <div className="card-muted-note">
                        <Info size={18} strokeWidth={1.5} style={{ flex: 'none' }} />
                        <span>공통 유의사항이 적용 중입니다 — 고객 화면에 아래 내용이 그대로 나옵니다.{isDefault ? ' (아직 공통으로 저장한 적이 없어 처음 기본 문구입니다)' : ''}</span>
                    </div>
                    <NoticePreview notices={common} />
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        <button type="button" className="add-line" style={{ flex: '1 1 160px' }} onClick={startCommonEdit}>
                            <Pencil size={16} strokeWidth={1.5} />공통 유의사항 고치기 (모든 상품)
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

/** 고객 화면에 나오는 유의사항을 읽기 전용으로 (관리자 확인용 — 굵게 표시 ** 는 뗌) */
function NoticePreview({ notices }: { notices: TourNotices }) {
    const plain = (s: string) => s.replace(/\*\*/g, '');
    return (
        <div style={{ border: '1px solid var(--mw-line)', borderRadius: 8, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 14, background: 'var(--mw-surface)' }}>
            {notices.sections.map((s, i) => {
                const lines = s.body.split('\n').filter(Boolean);
                return (
                    <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-strong)' }}>{s.title}</div>
                        {s.highlight && <div style={{ fontSize: 13, fontWeight: 700, padding: '6px 10px', borderRadius: 6, background: 'var(--mw-gray-100)', color: 'var(--text-strong)' }}>{s.highlight}</div>}
                        {lines.length > 1 ? (
                            <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 4 }}>
                                {lines.map((l, j) => <li key={j} style={{ fontSize: 13, lineHeight: 1.6, color: 'var(--text-body)' }}>{plain(l)}</li>)}
                            </ul>
                        ) : lines[0] ? <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6, color: 'var(--text-body)' }}>{plain(lines[0])}</p> : null}
                        {s.stayTable && <div style={{ fontSize: 12, color: 'var(--mw-muted)' }}>＋ 「宿泊タイプ別の設備」 표</div>}
                    </div>
                );
            })}
            {notices.closing && <div style={{ fontSize: 13, fontWeight: 700, textAlign: 'center', padding: 10, borderRadius: 6, background: 'var(--mw-gray-100)', color: 'var(--text-strong)' }}>{notices.closing}</div>}
        </div>
    );
}

/** 유의사항 묶음 목록 편집 (상품 전용 · 공통이 같이 씀) */
function NoticeSectionsEditor({ value, onChange }: { value: TourNotices; onChange: (next: TourNotices) => void }) {
    const sections = value.sections ?? [];
    const closing = value.closing ?? '';
    const set = (next: TourNoticeSection[], nextClosing = closing) => onChange({ sections: next, closing: nextClosing });
    const update = (i: number, patch: Partial<TourNoticeSection>) => set(sections.map((s, j) => (j === i ? { ...s, ...patch } : s)));
    const move = (i: number, dir: -1 | 1) => {
        const j = i + dir;
        if (j < 0 || j >= sections.length) return;
        const next = [...sections];
        [next[i], next[j]] = [next[j], next[i]];
        set(next);
    };
    const iconBtn = { display: 'grid', placeItems: 'center' } as const;

    return (
        <>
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
            <input type="text" className="inp" value={closing} onChange={(e) => set(sections, e.target.value)} placeholder="마무리 문구 (선택 — 맨 아래 회색 상자, 예: 安全で楽しいツアーになるよう…)" />
            <button type="button" className="add-line" onClick={() => set([...sections, { title: '', body: '' }])}>
                <Plus size={16} strokeWidth={1.5} />항목 묶음 추가
            </button>
        </>
    );
}
