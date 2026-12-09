import { useState } from 'react';
import { Plus } from 'lucide-react';
import type { DayInfoContent, DetailContentBlock, TimelineContent } from '../../types/product';
import { SCENE_LIST, getScene, sceneDayFromDefaults, type SceneMeta } from '../product/designTemplates/scenes';
import { SceneItinerary } from '../product/designTemplates/SceneItinerary';
import { SCENE_GROUPS, sceneDesignTag, sceneGroupOf, type SceneGroup } from './sceneGroups';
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
 * 일정 탭 맨 아래 「+ N日目 추가」 — 누르면 장면 고르기가 열린다. 장면은 분류(공통 · 중앙몽골 · 고비 …) 탭으로 나누고,
 * 카드에 사진 · 일정 줄 · 식사 · 숙소를 보여 주며, 「고객 화면 보기」로 그 장면이 고객 화면에 나오는 모양을 미리 본다.
 * 카드를 누르면 그 장면으로 다음 일차가 추가된다. 장면이 없는 날은 「장면 없이 빈 일차」.
 */
export function AddDayPanel({ days, onAdd, onAddBlank }: { days: PickerDay[]; onAdd: (scene: SceneMeta) => void; onAddBlank: () => void }) {
    const groups = SCENE_GROUPS.filter((g) => SCENE_LIST.some((s) => sceneGroupOf(s) === g));
    const [open, setOpen] = useState(false);
    const [group, setGroup] = useState<SceneGroup | undefined>(groups[1] ?? groups[0]);
    const [peek, setPeek] = useState<SceneMeta | null>(null);
    const nextDay = days.length + 1;
    const usedOn = (id: string) => days.flatMap((d, i) => (d.sceneId === id ? [`${i + 1}日目`] : []));
    const close = () => { setOpen(false); setPeek(null); };
    const add = (s: SceneMeta) => { onAdd(s); close(); };

    if (!open) {
        return (
            <button type="button" onClick={() => setOpen(true)} className="add-day-btn">
                <Plus size={18} strokeWidth={1.5} />{nextDay}日目 추가
            </button>
        );
    }
    return (
        <div style={{ padding: 16, borderRadius: 8, background: 'var(--mw-surface)', border: '1px solid var(--mw-line)' }}>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--mw-ink)' }}><span style={{ color: 'var(--mw-green-700)' }}>{nextDay}日目</span> 추가</div>
                    <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>장면을 누르면 식사 · 숙소 · 일정 줄이 채워진 일차가 추가됩니다(추가한 뒤 고쳐 쓰면 됩니다).</div>
                </div>
                <button type="button" onClick={() => { onAddBlank(); close(); }} className="btn btn-ghost btn-sm" style={{ flex: 'none' }}>
                    <Plus size={14} strokeWidth={1.5} />장면 없이 빈 일차
                </button>
                <button type="button" onClick={close} className="btn btn-ghost btn-sm" style={{ flex: 'none' }}>닫기</button>
            </div>
            {groups.length > 1 && (
                <div role="tablist" className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 12 }}>
                    {groups.map((g) => (
                        <button
                            key={g}
                            type="button"
                            role="tab"
                            aria-selected={g === group}
                            onClick={() => { setGroup(g); setPeek(null); }}
                            style={{ height: 32, padding: '0 12px', borderRadius: 999, fontSize: 13, fontWeight: 700, cursor: 'pointer',
                                border: `1px solid ${g === group ? 'var(--mw-accent)' : 'var(--mw-line)'}`,
                                background: g === group ? 'var(--mw-accent)' : 'var(--mw-surface)',
                                color: g === group ? 'var(--mw-surface)' : 'var(--mw-gray-700)' }}
                        >
                            {g} {SCENE_LIST.filter((s) => sceneGroupOf(s) === g).length}
                        </button>
                    ))}
                </div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12, marginTop: 12 }}>
                {SCENE_LIST.filter((s) => sceneGroupOf(s) === group).map((s) => {
                    const used = usedOn(s.id);
                    const lines = s.defaults.lines.split('\n').map((l) => l.trim()).filter(Boolean);
                    return (
                        <div key={s.id} style={{ display: 'flex', flexDirection: 'column', border: `1px solid ${peek?.id === s.id ? 'var(--mw-green-700)' : 'var(--mw-line)'}`, borderRadius: 8, overflow: 'hidden', background: 'var(--mw-surface)' }}>
                            <button
                                type="button"
                                onClick={() => add(s)}
                                className="scene-pick"
                                title={`${s.name} — ${nextDay}日目로 추가`}
                                style={{ display: 'flex', flexDirection: 'column', textAlign: 'left', padding: 0, border: 'none', background: 'var(--mw-surface)', cursor: 'pointer', flex: 1 }}
                            >
                                <div style={{ position: 'relative', width: '100%', aspectRatio: '16 / 10', background: 'var(--mw-gray-100)' }}>
                                    <SceneThumb src={s.thumb} width={400} />
                                    {used.length > 0 && (
                                        <span style={{ position: 'absolute', left: 6, top: 6, padding: '2px 8px', borderRadius: 999, background: 'var(--mw-accent)', color: 'var(--mw-surface)', fontSize: 11, fontWeight: 700 }}>
                                            {used.join(' · ')} 사용 중
                                        </span>
                                    )}
                                </div>
                                <div style={{ padding: '10px 12px 12px', width: '100%' }}>
                                    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--mw-ink)', lineHeight: 1.4 }}>{s.region || s.name}</div>
                                    <div style={{ fontSize: 12, color: 'var(--mw-gray-700)', marginTop: 2, lineHeight: 1.45 }}>{s.name}</div>
                                    <div style={{ fontSize: 11, color: 'var(--mw-muted)', marginTop: 4 }}>{sceneDesignTag(s)}</div>
                                    {lines.length > 0 && (
                                        <ul style={{ margin: '8px 0 0', padding: '0 0 0 16px', fontSize: 11.5, lineHeight: 1.6, color: 'var(--mw-gray-700)' }}>
                                            {lines.slice(0, 4).map((l, i) => <li key={i}>{l}</li>)}
                                            {lines.length > 4 && <li style={{ listStyle: 'none', marginLeft: -16, color: 'var(--mw-muted)' }}>외 {lines.length - 4}줄</li>}
                                        </ul>
                                    )}
                                    <div style={{ fontSize: 11, color: 'var(--mw-muted)', marginTop: 6, lineHeight: 1.5 }}>
                                        숙소 {s.defaults.stay || '없음'} · 夕 {s.defaults.dinner || '-'}
                                    </div>
                                </div>
                            </button>
                            <button type="button" onClick={() => setPeek(peek?.id === s.id ? null : s)} className="btn btn-ghost btn-sm" style={{ borderRadius: 0, borderTop: '1px solid var(--mw-line)', justifyContent: 'center' }}>
                                {peek?.id === s.id ? '화면 닫기' : '고객 화면 보기'}
                            </button>
                        </div>
                    );
                })}
            </div>
            {peek && (
                <div style={{ marginTop: 14, display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
                    <div className="day-preview" style={{ position: 'static' }}>
                        <div className="day-preview-head">{peek.name} · 고객 화면(휴대폰)</div>
                        <div className="day-preview-body">
                            <div style={{ margin: '0 -20px' }}>
                                <SceneItinerary days={[sceneDayFromDefaults(peek, nextDay)]} variant="mobile" />
                            </div>
                        </div>
                    </div>
                    <div className="stack" style={{ gap: 8, minWidth: 200, flex: 1 }}>
                        <div style={{ fontSize: 13, color: 'var(--mw-gray-700)', lineHeight: 1.7 }}>장면의 기본 글 · 사진입니다. 추가한 뒤 일정 탭에서 제목 · 식사 · 숙소 · 일정 줄을 고칠 수 있습니다(사진 · 소개 글은 장면 그대로).</div>
                        <button type="button" onClick={() => add(peek)} className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }}><Plus size={14} strokeWidth={1.5} />이 장면으로 {nextDay}日目 추가</button>
                    </div>
                </div>
            )}
        </div>
    );
}

/** DAY 카드 안의 장면 선택 (분류별로 묶음) */
export function SceneSelect({ value, onChange }: { value?: string; onChange: (sceneId: string) => void }) {
    const missing = value && !getScene(value);
    return (
        <select value={value || ''} onChange={(e) => onChange(e.target.value)} className="select" style={{ width: '100%', height: 40, fontSize: 13 }}>
            <option value="">장면 없음 — 내가 올린 일정 사진 · 설명으로</option>
            {missing && <option value={value}>(없어진 장면: {value})</option>}
            {SCENE_GROUPS.map((g) => {
                const list = SCENE_LIST.filter((s) => sceneGroupOf(s) === g);
                if (!list.length) return null;
                return (
                    <optgroup key={g} label={g}>
                        {list.map((s) => (
                            <option key={s.id} value={s.id}>{s.region} — {s.name} ({sceneDesignTag(s)})</option>
                        ))}
                    </optgroup>
                );
            })}
        </select>
    );
}
