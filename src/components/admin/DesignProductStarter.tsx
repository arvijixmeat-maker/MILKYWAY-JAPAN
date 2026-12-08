import { useState } from 'react';
import { Button, Modal } from './ui';
import { SceneThumb } from './SceneDayPicker';
import { designTemplates } from '../product/designTemplates/registry';
import type { DesignTemplateDef } from '../product/designTemplates/types';
import type { DesignBlockContent, DetailContentBlock, TourProduct } from '../../types/product';
import type { Category } from '../../types/category';

/**
 * 「시안으로 상품 만들기」 — 시안 하나 = 상품 상세페이지 전체.
 * 시안을 고르면 상품명 · 기간 · 대표 사진 · 상세페이지(디자인 블록)가 채워진 상품 편집 화면이 열리고,
 * 관리자는 판매가와 「가격/옵션」 탭의 인원별 요금을 넣고 저장하면 된다(일차는 시안에 들어 있는 그대로 — 일정 탭을 열 필요 없음).
 * 인원별 요금이 없으면 상세페이지는 나오지만 예약 화면이 「オンライン予約の準備中」 안내로 바뀐다 — 요금 · 예약금은 지어내지 않는다.
 * 이미 있는 상품에 넣을 수도 있다(상세 정보 블록을 시안으로 바꿈 — 저장하기 전에는 반영되지 않음).
 */

/** 상품 기본값(registry 의 product)이 있는 시안만 */
export const STARTER_DESIGNS: DesignTemplateDef[] = designTemplates.filter((t) => !!t.product);

/** 편집 화면을 여는 데 필요한 것 — product = 고칠 기존 상품(없으면 새 상품), initial = 새 상품에 미리 채울 값 */
export interface DesignStart {
    product: TourProduct | null;
    initial?: Partial<TourProduct>;
    note: string;
}

const coverOf = (def: DesignTemplateDef) => {
    const key = def.product?.coverKey;
    return (key && def.fields.find((f) => f.key === key)?.default) || '';
};

const designBlock = (def: DesignTemplateDef): DetailContentBlock => ({
    id: `block-${Date.now()}-design`,
    type: 'design',
    content: { templateId: def.id, values: {} } satisfies DesignBlockContent,
});

const label = (def: DesignTemplateDef) => `${def.product?.name ?? def.name} ${def.product?.duration ?? ''}`.trim();

export function startFromDesign(def: DesignTemplateDef, target: TourProduct | null, categories: Category[]): DesignStart {
    const preset = def.product!;
    if (!target) {
        const cover = coverOf(def);
        return {
            product: null,
            initial: {
                name: preset.name,
                duration: preset.duration,
                category: categories.find((c) => c.name === preset.category)?.name ?? categories[0]?.name ?? '',
                mainImages: cover ? [cover] : [],
                detailBlocks: [designBlock(def)],
            },
            note: `시안 「${label(def)}」으로 상품명 · 기간 · 대표 사진 · 상세페이지를 채웠습니다. 판매가와 「가격/옵션」 탭의 인원별 요금(1인 가격 · 예약금 · 현지 결제)을 넣고 저장하세요 — 인원별 요금이 없으면 고객이 온라인 예약을 할 수 없고 문의 안내가 나옵니다. 일정은 시안 그대로 나옵니다. 저장하면 바로 판매 중으로 공개됩니다.`,
        };
    }
    const blocks = target.detailBlocks ?? [];
    const has = blocks.some((b) => b.type === 'design' && (b.content as DesignBlockContent)?.templateId === def.id);
    if (has) return { product: target, note: `이 상품은 이미 시안 「${label(def)}」을 쓰고 있습니다. 바꾼 것은 없습니다.` };
    return {
        product: { ...target, detailBlocks: [designBlock(def)] },
        note: `상세 정보를 시안 「${label(def)}」으로 바꿨습니다${blocks.length ? `(예전 블록 ${blocks.length}개 대신)` : ''}. 저장해야 사이트에 반영됩니다 — 되돌리려면 저장하지 않고 목록으로 나가세요.`,
    };
}

const NEW = '';

export function DesignProductStarter({ open, onClose, products, categories, onStart }: {
    open: boolean;
    onClose: () => void;
    products: TourProduct[];
    categories: Category[];
    onStart: (start: DesignStart) => void;
}) {
    // 시안마다 「어디에 넣을지」 — 고르지 않았으면 상품명 · 기간이 같은 기존 상품, 없으면 새 상품
    const [picked, setPicked] = useState<Record<string, string>>({});
    const matchOf = (def: DesignTemplateDef) => products.find((p) => p.name?.trim() === def.product?.name && p.duration?.trim() === def.product?.duration)?.id ?? NEW;

    return (
        <Modal open={open} onClose={onClose} title="시안으로 상품 만들기" description="시안을 고르면 상세페이지 전체가 그 시안으로 들어갑니다. 판매가와 인원별 요금을 넣고 저장하세요.">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {STARTER_DESIGNS.map((def) => {
                    const target = picked[def.id] ?? matchOf(def);
                    return (
                        <div key={def.id} style={{ display: 'flex', gap: 12, padding: 12, border: '1px solid var(--mw-line)', borderRadius: 8, flexWrap: 'wrap' }}>
                            <div style={{ position: 'relative', width: 128, aspectRatio: '16 / 10', flex: 'none', alignSelf: 'flex-start', borderRadius: 6, overflow: 'hidden', background: 'var(--mw-gray-100)' }}>
                                <SceneThumb src={coverOf(def)} width={320} />
                            </div>
                            <div style={{ flex: 1, minWidth: 220, display: 'flex', flexDirection: 'column', gap: 8 }}>
                                <div>
                                    <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--mw-gray-900)' }}>{label(def)}</div>
                                    <div style={{ fontSize: 12, color: 'var(--mw-muted)', marginTop: 2 }}>{def.name}</div>
                                </div>
                                <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--mw-gray-700)' }}>
                                    어디에 넣을까요
                                    <select className="select" value={target} onChange={(e) => setPicked({ ...picked, [def.id]: e.target.value })} style={{ height: 40, fontSize: 13 }}>
                                        <option value={NEW}>새 상품으로 만들기</option>
                                        {products.length > 0 && (
                                            <optgroup label="이미 있는 상품에 넣기">
                                                {products.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.duration}</option>)}
                                            </optgroup>
                                        )}
                                    </select>
                                </label>
                                <div>
                                    <Button variant="primary" onClick={() => onStart(startFromDesign(def, products.find((p) => p.id === target) ?? null, categories))}>
                                        이 시안으로 열기
                                    </Button>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </Modal>
    );
}
