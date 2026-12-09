import { useState } from 'react';
import { Plus } from 'lucide-react';
import type { DayInfoContent, DetailContentBlock, TimelineContent } from '../../types/product';
import { allScenes, getScene, sceneDayFromDefaults, useCustomScenes, type SceneDay, type SceneMeta } from '../product/designTemplates/scenes';
import { SceneItinerary } from '../product/designTemplates/SceneItinerary';
import { DayScreen } from '../product/detail/DayScreens';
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
 * 고를 수 있는 장면 — 은하수 3박4일 시안의 장면(milky3-…)은 중앙몽골 여행지 시안에 같은 날이 있어 고르기에서 뺀다
 * (4차 요청: 중복 탭 없애기). 이미 그 장면을 쓰는 일차 · 템플릿 기본 순서는 그대로 그려진다.
 */
const HIDDEN_DESIGNS = new Set(['milky3']);
export const pickableScenes = () => allScenes().filter((s) => !HIDDEN_DESIGNS.has(s.design));

/**
 * 장면 카드 고르기 — 분류 탭(공통 · 중앙몽골 · 고비 …) + 카드(사진 · 지역 · 이름 · 일정 줄 4개 · 숙소/석식) +
 * 카드 아래 「고객 화면 보기」. 카드를 누르면 onPick. 일정 탭 「+ N日目 추가」와 일차 카드의 「장면 바꾸기」가 같이 쓴다.
 */
export function SceneCardGrid({ days, current, dayNo, onPick }: { days: PickerDay[]; current?: string; dayNo: number; onPick: (scene: SceneMeta) => void }) {
    useCustomScenes();
    const list = pickableScenes();
    const groups = SCENE_GROUPS.filter((g) => list.some((s) => sceneGroupOf(s) === g));
    const cur = current ? getScene(current) : undefined;
    const [group, setGroup] = useState<SceneGroup | undefined>(cur ? sceneGroupOf(cur) : (groups[1] ?? groups[0]));
    const [peek, setPeek] = useState<SceneMeta | null>(null);
    const usedOn = (id: string) => days.flatMap((d, i) => (d.sceneId === id ? [`${i + 1}日目`] : []));
    const shown = list.filter((s) => sceneGroupOf(s) === group);
    return (
        <>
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
                            {g} {list.filter((s) => sceneGroupOf(s) === g).length}
                        </button>
                    ))}
                </div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12, marginTop: 12 }}>
                {shown.map((s) => {
                    const used = usedOn(s.id);
                    const on = s.id === current;
                    const lines = s.defaults.lines.split('\n').map((l) => l.trim()).filter(Boolean);
                    return (
                        <div key={s.id} style={{ display: 'flex', flexDirection: 'column', border: `${on ? 2 : 1}px solid ${on || peek?.id === s.id ? 'var(--mw-green-700)' : 'var(--mw-line)'}`, borderRadius: 8, overflow: 'hidden', background: 'var(--mw-surface)' }}>
                            <button
                                type="button"
                                onClick={() => onPick(s)}
                                className="scene-pick"
                                title={`${s.name} — ${dayNo}日目`}
                                style={{ display: 'flex', flexDirection: 'column', textAlign: 'left', padding: 0, border: 'none', background: 'var(--mw-surface)', cursor: 'pointer', flex: 1 }}
                            >
                                <div style={{ position: 'relative', width: '100%', aspectRatio: '16 / 10', background: 'var(--mw-gray-100)' }}>
                                    <SceneThumb src={s.thumb} width={400} />
                                    {(on || used.length > 0) && (
                                        <span style={{ position: 'absolute', left: 6, top: 6, padding: '2px 8px', borderRadius: 999, background: 'var(--mw-accent)', color: 'var(--mw-surface)', fontSize: 11, fontWeight: 700 }}>
                                            {on ? '지금 장면' : `${used.join(' · ')} 사용 중`}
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
                                    <div className="row" style={{ gap: 4, flexWrap: 'wrap', marginTop: 8 }}>
                                        <span className="badge">숙소 {s.defaults.stay || '없음'}</span>
                                        <span className="badge">夕 {s.defaults.dinner || '-'}</span>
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
                                <ScenePreview scene={peek} day={dayNo} />
                            </div>
                        </div>
                    </div>
                    <div className="stack" style={{ gap: 8, minWidth: 200, flex: 1 }}>
                        <div style={{ fontSize: 13, color: 'var(--mw-gray-700)', lineHeight: 1.7 }}>장면의 기본 글 · 사진입니다. 넣은 뒤 일정 탭에서 제목 · 식사 · 숙소 · 일정 줄을 고칠 수 있습니다(사진 · 소개 글은 장면 그대로 — 바꾸려면 「일차 장면 관리」).</div>
                        <button type="button" onClick={() => onPick(peek)} className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }}><Plus size={14} strokeWidth={1.5} />이 장면으로 {dayNo}日目</button>
                    </div>
                </div>
            )}
        </>
    );
}

/**
 * 일정 탭 맨 아래 「+ N日目 추가」 — 누르면 장면 카드 고르기가 열린다. 카드를 누르면 그 장면으로 다음 일차가 추가된다.
 * 장면이 없는 날은 「장면 없이 빈 일차」.
 */
export function AddDayPanel({ days, onAdd, onAddBlank }: { days: PickerDay[]; onAdd: (scene: SceneMeta) => void; onAddBlank: () => void }) {
    const [open, setOpen] = useState(false);
    const nextDay = days.length + 1;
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
                <button type="button" onClick={() => { onAddBlank(); setOpen(false); }} className="btn btn-ghost btn-sm" style={{ flex: 'none' }}>
                    <Plus size={14} strokeWidth={1.5} />장면 없이 빈 일차
                </button>
                <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost btn-sm" style={{ flex: 'none' }}>닫기</button>
            </div>
            <SceneCardGrid days={days} dayNo={nextDay} onPick={(s) => { onAdd(s); setOpen(false); }} />
        </div>
    );
}

/** 장면 하나의 고객 화면(휴대폰) — 시안 장면은 보드 HTML, 직접 만든 장면은 같은 캔버스 안의 React 화면 */
const previewDay = (d: SceneDay, v: 'pc' | 'mobile') => <DayScreen day={d} productName="" variant={v} />;
export function ScenePreview({ scene, day }: { scene: SceneMeta; day: number }) {
    return <SceneItinerary days={[sceneDayFromDefaults(scene, day)]} variant="mobile" renderDay={previewDay} />;
}

/**
 * DAY 카드 안의 「일차 장면」 — 지금 장면을 사진 카드로 보여 주고, 「장면 바꾸기」를 누르면 「+ N日目 추가」와 같은 카드 고르기가 열린다.
 * (예전 드롭다운 대신 — 4차 요청: 고르기 전에 사진 · 숙소 · 식사가 보이게)
 */
export function SceneSelect({ value, days, dayNo, onChange }: { value?: string; days: PickerDay[]; dayNo: number; onChange: (sceneId: string) => void }) {
    const loaded = useCustomScenes();
    const [open, setOpen] = useState(false);
    const scene = value ? getScene(value) : undefined;
    // 직접 만든 장면 목록을 받기 전에는 「없어진 장면」으로 보이지 않게
    const missing = !!value && !scene && loaded > 0;
    return (
        <div>
            <div className="row" style={{ gap: 10, alignItems: 'center', padding: 8, borderRadius: 8, border: '1px solid var(--mw-line)', background: 'var(--mw-surface)' }}>
                <span style={{ position: 'relative', flex: 'none', width: 64, height: 44, borderRadius: 6, overflow: 'hidden', background: 'var(--mw-gray-100)' }}>
                    <SceneThumb src={scene?.thumb} width={160} />
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 13, fontWeight: 700, color: 'var(--mw-ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {scene ? `${scene.region} — ${scene.name}` : missing ? `없어진 장면 (${value})` : value ? '불러오는 중…' : '장면 없음'}
                    </span>
                    <span style={{ display: 'block', fontSize: 11.5, color: 'var(--mw-muted)' }}>
                        {scene ? `${sceneGroupOf(scene)} · ${sceneDesignTag(scene)}` : '내가 올린 일정 사진 · 설명으로 나옵니다'}
                    </span>
                </span>
                <button type="button" className="btn btn-ghost btn-sm" style={{ flex: 'none' }} onClick={() => setOpen(!open)}>{open ? '닫기' : value ? '장면 바꾸기' : '장면 고르기'}</button>
                {value && <button type="button" className="btn btn-ghost btn-sm" style={{ flex: 'none' }} onClick={() => { onChange(''); setOpen(false); }}>빼기</button>}
            </div>
            {open && <SceneCardGrid days={days} current={value} dayNo={dayNo} onPick={(s) => { onChange(s.id); setOpen(false); }} />}
        </div>
    );
}
