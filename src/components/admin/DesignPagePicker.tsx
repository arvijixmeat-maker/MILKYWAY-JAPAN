import { Check, LayoutTemplate } from 'lucide-react';
import { Badge, Button, Notice } from './ui';
import { SceneThumb } from './SceneDayPicker';
import { designTemplates } from '../product/designTemplates/registry';
import type { DesignTemplateDef } from '../product/designTemplates/types';
import type { DesignBlockContent, DetailContentBlock, TourProduct } from '../../types/product';
import type { Category } from '../../types/category';

/**
 * 상품 편집 「상세 정보」 탭 맨 위 — 상세페이지 시안 고르기. 시안 하나 = 상품 상세페이지 전체.
 * 시안을 누르면 상세 정보 블록이 그 시안 블록 하나로 들어가고, 비어 있는 상품명 · 기간 · 대표 사진은
 * 시안의 기본값(registry 의 product)으로 채운다 — 이미 적어 둔 값은 건드리지 않는다.
 * 일정 탭은 비워 둬도 시안의 일차가 그대로 나온다(고비 공통처럼 일차가 없는 시안은 일정 탭에서 넣음). 판매가 · 인원별 요금은 채우지 않는다(지어내지 않음) —
 * 인원별 요금이 없으면 예약 화면이 「オンライン予約の準備中」 안내로 바뀐다.
 */

type Form = Partial<TourProduct>;

/** 통째로 넣을 수 있는 시안 — 상품 기본값(registry 의 product)이 있는 것만. 섹션형 템플릿(승마 트레킹)은 새로 넣는 곳이 없음 — 이미 쓰는 상품만 그대로(2026-12-09 「블록 추가」 줄 삭제). */
const PAGE_DESIGNS: DesignTemplateDef[] = designTemplates.filter((t) => !!t.product);

const coverOf = (def: DesignTemplateDef) => {
    const key = def.product?.coverKey;
    return (key && def.fields.find((f) => f.key === key)?.default)
        || def.fields.find((f) => f.type === 'image' && f.default)?.default
        || '';
};

const labelOf = (def: DesignTemplateDef) => (def.product ? `${def.product.name} ${def.product.duration}`.trim() : def.name);

const usesDesign = (form: Form, def: DesignTemplateDef) =>
    (form.detailBlocks ?? []).some((b) => b.type === 'design' && (b.content as DesignBlockContent)?.templateId === def.id);

/** 시안을 넣었을 때 바뀌는 값과, 채운 칸 이름(안내용) */
export function applyDesign(def: DesignTemplateDef, form: Form, categories: Category[], isNew: boolean): { patch: Form; filled: string[] } {
    const block: DetailContentBlock = {
        id: `block-${Date.now()}-design`,
        type: 'design',
        content: { templateId: def.id, values: {} } satisfies DesignBlockContent,
    };
    // 고른 지역 루트(type 'route')는 시안을 바꿔도 그대로 — 시안의 루트 섹션 자리에 그려진다
    const patch: Form = { detailBlocks: [...(form.detailBlocks ?? []).filter((b) => b.type === 'route'), block] };
    const filled: string[] = [];
    const preset = def.product;
    if (preset) {
        if (!form.name?.trim()) { patch.name = preset.name; filled.push('상품명'); }
        // 공통 상세(고비 등)는 기간이 상품마다 달라 비워 둠
        if (preset.duration && !form.duration?.trim()) { patch.duration = preset.duration; filled.push('기간'); }
        // 새 상품의 카테고리는 목록 첫 번째가 기본값 — 그대로면 시안의 카테고리로 맞춘다
        const match = categories.find((c) => c.name === preset.category)?.name;
        if (match && match !== form.category && (!form.category || (isNew && form.category === categories[0]?.name))) {
            patch.category = match;
            filled.push('카테고리');
        }
    }
    const cover = coverOf(def);
    if (cover && !(form.mainImages ?? []).length) { patch.mainImages = [cover]; filled.push('대표 사진'); }
    return { patch, filled };
}

/** 방금 넣은 시안 — 넣은 값(patch) · 되돌릴 값(넣기 전 그대로) · 안내에 쓸 것. 탭을 오가도 남도록 편집 화면이 들고 있는다. */
export interface DesignPick { id: string; patch: Form; undo: Form; filled: string[]; replaced: number }

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * 되돌리기 — 상세 정보 블록은 넣기 전으로. 상품명 · 기간 · 카테고리 · 대표 사진은 시안이 채운 값 그대로일 때만 되돌린다
 * (넣은 뒤 관리자가 고쳐 쓴 값 · 더 올린 사진은 지우지 않는다).
 */
export function undoDesign(pick: DesignPick, form: Form): Form {
    const back: Form = {};
    (Object.keys(pick.patch) as (keyof Form)[]).forEach((k) => {
        if (k === 'detailBlocks' || same(form[k], pick.patch[k])) (back as Record<string, unknown>)[k] = pick.undo[k];
    });
    return back;
}

export function DesignPagePicker({ form, categories, isNew, onChange, last, onLast: setLast }: {
    form: Form;
    categories: Category[];
    isNew: boolean;
    onChange: (patch: Form) => void;
    last: DesignPick | null;
    onLast: (pick: DesignPick | null) => void;
}) {
    if (!PAGE_DESIGNS.length) return null;

    const pick = (def: DesignTemplateDef) => {
        const { patch, filled } = applyDesign(def, form, categories, isNew);
        const undo: Form = {};
        (Object.keys(patch) as (keyof Form)[]).forEach((k) => { (undo as Record<string, unknown>)[k] = form[k]; });
        setLast({ id: def.id, patch, undo, filled, replaced: (form.detailBlocks ?? []).filter((x) => x.type !== 'route').length });
        onChange(patch);
    };

    const lastDef = last && PAGE_DESIGNS.find((d) => d.id === last.id);
    const showLast = !!last && !!lastDef && usesDesign(form, lastDef);

    return (
        <section className="edit-sec">
            <div className="edit-sec-head">
                <LayoutTemplate size={18} strokeWidth={1.5} style={{ color: 'var(--mw-gray-600)' }} />
                <h4>상세페이지 시안</h4>
                <span className="muted">시안을 고르면 상세페이지 전체가 그 시안으로 들어갑니다</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12 }}>
                {PAGE_DESIGNS.map((def) => {
                    const inUse = usesDesign(form, def);
                    return (
                        <div key={def.id} style={{ display: 'flex', flexDirection: 'column', border: `1px solid ${inUse ? 'var(--mw-ink)' : 'var(--mw-line)'}`, borderRadius: 8, overflow: 'hidden', background: 'var(--mw-surface)' }}>
                            <div style={{ position: 'relative', aspectRatio: '16 / 10', background: 'var(--mw-gray-100)' }}>
                                <SceneThumb src={coverOf(def)} width={480} />
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 12 }}>
                                <div>
                                    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--mw-ink)' }}>{labelOf(def)}</div>
                                    {def.product && <div style={{ fontSize: 12, color: 'var(--mw-muted)', marginTop: 2 }}>{def.name}</div>}
                                </div>
                                {inUse
                                    ? <div><Badge tone="confirmed"><Check size={13} strokeWidth={2} style={{ marginRight: 4, verticalAlign: '-2px' }} />사용 중</Badge></div>
                                    : <div><Button variant="soft" size="sm" onClick={() => pick(def)}>이 시안 쓰기</Button></div>}
                            </div>
                        </div>
                    );
                })}
            </div>
            {showLast && last && lastDef && (
                <div style={{ marginTop: 12 }}>
                    <Notice icon={<LayoutTemplate size={18} strokeWidth={1.5} />}>
                        시안 「{labelOf(lastDef)}」을 넣었습니다
                        {last.replaced ? `(예전 블록 ${last.replaced}개 대신)` : ''}
                        {last.filled.length ? ` — ${last.filled.join(' · ')}도 시안 값으로 채웠습니다` : ''}.
                        {' '}{lastDef?.itineraryBuiltIn ? '일정 탭은 비워 둬도 시안의 일차가 그대로 나옵니다.' : '일차는 「일정」 탭에서 넣어 주세요(「+ N日目 추가」에서 장면 고르기) — 루트 아래에 그려집니다. 「기간」도 직접 넣어 주세요.'} 「기본 정보」의 판매가와 「가격/옵션」의 인원별 요금을 넣고 저장하세요 — 인원별 요금이 없으면 고객이 온라인 예약을 할 수 없고 문의 안내가 나옵니다.
                        {' '}
                        <button type="button" onClick={() => { onChange(undoDesign(last, form)); setLast(null); }} style={{ border: 'none', background: 'none', padding: 0, font: 'inherit', fontWeight: 700, color: 'var(--mw-green-700)', textDecoration: 'underline', cursor: 'pointer' }}>
                            되돌리기
                        </button>
                    </Notice>
                </div>
            )}
        </section>
    );
}
