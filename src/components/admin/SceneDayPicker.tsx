import { useState } from 'react';
import { Plus } from 'lucide-react';
import type { DayInfoContent, DetailContentBlock, TimelineContent } from '../../types/product';
import { SCENE_LIST, getScene, type SceneMeta } from '../product/designTemplates/scenes';
import { productImageUrl } from '../../utils/productImage';

/**
 * 일정 탭의 「일차 장면」 — 시안에서 떼어 둔 하루 화면(지역 사진 · 소개 · TIP)을 골라 일차를 만든다.
 * 장면을 고르면 이동 시간 · 식사 · 숙소 · 일정 줄을 장면의 시안 값으로 미리 채우고(스냅숏), 관리자가 상품에 맞게 고친다.
 * 상세 정보 탭의 장면 디자인 템플릿이 이 일차들을 장면 화면으로 그린다.
 */

/** 장면 기본값으로 채운 일차 정보 (id · 라벨은 부르는 쪽이 정함) */
export function sceneDayInfo(scene: SceneMeta, base: Pick<DayInfoContent, 'id' | 'dayLabel'> & Partial<DayInfoContent>): DayInfoContent {
    const d = scene.defaults;
    return {
        ...base,
        dayDate: base.dayDate ?? '',
        title: scene.region,
        description: scene.subtitle,
        sceneId: scene.id,
        moveTime: d.move,
        meals: { breakfast: d.breakfast, lunch: d.lunch, dinner: d.dinner },
        accommodation: d.stay,
        accommodationHotelId: undefined,
        accommodationSubtitle: d.stay_title,
        accommodationDescription: d.stay_desc,
        accommodationAddress: undefined,
        accommodationAmenities: d.stay_note ? [d.stay_note] : [],
        accommodationImages: d.stay_img ? [d.stay_img] : [],
    };
}

/**
 * 조식은 전날 밤 숙소로 정한다(장면의 조식은 시안 속 순서 기준이라 다른 일차에 넣으면 틀림).
 * 전날이 호텔 → ホテル食, 게르 · 캠프 → キャンプ食. 2일차인데 전날 숙소가 비었으면 ホテル食(1일차는 보통 호텔 숙박).
 * 1일차 · 판단할 수 없으면 undefined = 장면 값 그대로.
 */
export function breakfastAfter(prevStay: string | undefined, dayNo: number): string | undefined {
    if (dayNo <= 1) return undefined;
    const s = (prevStay ?? '').trim();
    if (/ホテル|호텔|hotel/i.test(s)) return 'ホテル食';
    if (/ゲル|게르|キャンプ|캠프|\bger\b|camp/i.test(s)) return 'キャンプ食';
    if (!s && dayNo === 2) return 'ホテル食';
    return undefined;
}

/** 장면 일차 정보 + 전날 숙소에 맞춘 조식 */
export function sceneDayInfoAfter(scene: SceneMeta, base: Pick<DayInfoContent, 'id' | 'dayLabel'> & Partial<DayInfoContent>, prevStay: string | undefined, dayNo: number): DayInfoContent {
    const info = sceneDayInfo(scene, base);
    const breakfast = breakfastAfter(prevStay, dayNo);
    return breakfast ? { ...info, meals: { ...info.meals, breakfast } } : info;
}

/** 장면의 일정 줄 → 일정 항목(timeline) 블록 */
export function sceneTimelineBlocks(scene: SceneMeta, stamp: number): DetailContentBlock[] {
    return scene.defaults.lines.split('\n').map((s) => s.trim()).filter(Boolean).map((title, i) => ({
        id: `block-${stamp}-sl${i}`,
        type: 'timeline' as const,
        content: { id: `timeline-${stamp}-${i}`, time: '', title, description: '', images: [] } satisfies TimelineContent,
    }));
}

const designs = [...new Set(SCENE_LIST.map((s) => s.design))];
/** 시안 묶음 제목 (예: 중앙몽골 여행지) */
const designName = (design: string) => SCENE_LIST.find((s) => s.design === design)?.designName || design;

/**
 * 장면 썸네일 — 크기 줄인 주소(운영 Cloudflare)를 먼저 쓰고, 못 받으면 원본 주소(/api/images/…)로 한 번 더.
 * 로컬 · 미리보기처럼 운영 저장소에 아직 사진이 없을 때도 관리자가 사진을 보고 고를 수 있게.
 */
export function SceneThumb({ src, width }: { src?: string; width: number }) {
    const [failed, setFailed] = useState(false);
    if (!src) return null;
    return (
        <img
            src={failed ? src : productImageUrl(src, width)}
            onError={() => setFailed(true)}
            alt=""
            loading="lazy"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
        />
    );
}

/** 지금 일정의 일차 (일정 탭의 dayInfo 순서) */
export interface PickerDay { sceneId?: string; title?: string }

/**
 * 일정 탭 맨 아래 — 「N日目 여행지를 고르세요」. 사진을 누르면 그 여행지로 다음 일차가 추가된다.
 * 카드에는 이미 넣은 일차를 표시하고, 여행지가 없는 날은 「빈 일차 추가」.
 */
export function ScenePickerPanel({ days, onAdd, onAddBlank }: { days: PickerDay[]; onAdd: (scene: SceneMeta) => void; onAddBlank: () => void }) {
    const [design, setDesign] = useState(designs[0] ?? '');
    const nextDay = days.length + 1;
    const usedOn = (id: string) => days.flatMap((d, i) => (d.sceneId === id ? [`${i + 1}日目`] : []));
    return (
        <div style={{ padding: 16, borderRadius: 8, background: 'var(--mw-surface)', border: '1px solid var(--mw-line)' }}>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--mw-gray-900)', flex: 1, minWidth: 0 }}>
                    <span style={{ color: 'var(--mw-green-700)' }}>{nextDay}日目</span> 여행지를 고르세요
                </div>
                <button type="button" onClick={onAddBlank} className="btn btn-ghost btn-sm" style={{ flex: 'none' }}>
                    <Plus size={14} strokeWidth={1.5} />여행지 없이 빈 일차
                </button>
            </div>
            {designs.length > 1 && (
                <div role="tablist" className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
                    {designs.map((d) => (
                        <button
                            key={d}
                            type="button"
                            role="tab"
                            aria-selected={d === design}
                            onClick={() => setDesign(d)}
                            style={{ height: 32, padding: '0 12px', borderRadius: 999, fontSize: 13, fontWeight: 700, cursor: 'pointer',
                                border: `1px solid ${d === design ? 'var(--mw-accent)' : 'var(--mw-line)'}`,
                                background: d === design ? 'var(--mw-accent)' : 'var(--mw-surface)',
                                color: d === design ? 'var(--mw-surface)' : 'var(--mw-gray-700)' }}
                        >
                            {designName(d)}
                        </button>
                    ))}
                </div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10, marginTop: 12 }}>
                {SCENE_LIST.filter((s) => s.design === design).map((s) => {
                    const used = usedOn(s.id);
                    return (
                        <button
                            key={s.id}
                            type="button"
                            onClick={() => onAdd(s)}
                            className="scene-pick"
                            title={`${s.name} — ${nextDay}日目로 추가`}
                            style={{ display: 'flex', flexDirection: 'column', textAlign: 'left', padding: 0, border: '1px solid var(--mw-line)', borderRadius: 8, background: 'var(--mw-surface)', overflow: 'hidden', cursor: 'pointer' }}
                        >
                            <div style={{ position: 'relative', width: '100%', aspectRatio: '16 / 10', background: 'var(--mw-gray-100)' }}>
                                <SceneThumb src={s.thumb} width={320} />
                                {used.length > 0 && (
                                    <span style={{ position: 'absolute', left: 6, top: 6, padding: '2px 8px', borderRadius: 999, background: 'var(--mw-accent)', color: 'var(--mw-surface)', fontSize: 11, fontWeight: 700 }}>
                                        {used.join(' · ')}
                                    </span>
                                )}
                            </div>
                            <div style={{ padding: '8px 10px 10px', width: '100%' }}>
                                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--mw-gray-900)', lineHeight: 1.4 }}>{s.region || s.name}</div>
                                <div style={{ fontSize: 11.5, color: 'var(--mw-muted)', marginTop: 2, lineHeight: 1.45 }}>{s.name}</div>
                            </div>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

/** DAY 카드 안의 장면 선택 */
export function SceneSelect({ value, onChange }: { value?: string; onChange: (sceneId: string) => void }) {
    const missing = value && !getScene(value);
    return (
        <select value={value || ''} onChange={(e) => onChange(e.target.value)} className="select" style={{ width: '100%', height: 40, fontSize: 13 }}>
            <option value="">장면 없음 — 기본 모양(제목 · DAY 상자 · 일정 줄)</option>
            {missing && <option value={value}>(없어진 장면: {value})</option>}
            {designs.map((design) => (
                <optgroup key={design} label={designName(design)}>
                    {SCENE_LIST.filter((s) => s.design === design).map((s) => (
                        <option key={s.id} value={s.id}>{s.name} — {s.region}</option>
                    ))}
                </optgroup>
            ))}
        </select>
    );
}
