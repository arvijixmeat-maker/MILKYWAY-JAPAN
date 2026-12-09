import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Copy, Eye, EyeOff, ImagePlus, Plus, Trash2 } from 'lucide-react';
import { AdminLayout } from '../components/admin/AdminLayout';
import { Button, EmptyState, Notice, Select } from '../components/admin/ui';
import { SCENE_GROUPS } from '../components/admin/sceneGroups';
import { api } from '../lib/api';
import { uploadImage } from '../utils/upload';
import { productImageUrl } from '../utils/productImage';
import { MAP_DESTINATIONS } from '../components/product/designTemplates/mapDestinations';
import {
    CUSTOM_SCENE_PREFIX, MAX_SCENE_CARDS, SETTING_KEY, customSceneMeta, normalizeScene, parseScenes, replaceCustomScenes,
    type CustomScene, type CustomSceneActivity, type CustomSceneCard,
} from '../components/product/designTemplates/scenes/custom';
import { sceneDayFromDefaults } from '../components/product/designTemplates/scenes';
import { CustomSceneCanvas } from '../components/product/designTemplates/scenes/CustomSceneCanvas';
import { SCENE_ICONS, sceneIcon } from '../components/product/designTemplates/scenes/sceneIcons';
import { ScaledDesign } from '../components/product/designTemplates/DesignBlockView';
import type { DayInfoContent, DetailContentBlock } from '../types/product';

/**
 * 일차 장면 관리 — 한 번 만든 장면을 모든 상품의 일정 탭에서 골라 쓴다(2026-12-09 오너 3차 · 4차 요청).
 * 고객 화면은 시안 「중앙몽골 여행지」 장면과 같은 배치(CustomSceneCanvas): 제목 · 위 사진 · 식사/숙소/일정 상자 · 활동 아이콘 · 큰 사진 · 사진 카드 · TIP.
 * 시안에서 떼어 낸 장면(중앙몽골 · 은하수)은 코드에 있어 여기 나오지 않는다.
 * 저장: settings 의 day_scenes 한 칸(JSON). 저장할 때마다 최신 목록을 다시 읽어 그 장면만 바꿔 넣는다(다른 창에서 고친 장면을 덮지 않게).
 */

const HANGUL = /[ᄀ-ᇿ㄰-㆏가-힣]/;
const MAX_ACTS = 8;
const newId = () => `${CUSTOM_SCENE_PREFIX}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const blank = (): CustomScene => ({
    id: newId(),
    name: '',
    group: '고비사막',
    region: '',
    subtitle: '',
    intro: '',
    photos: [],
    label: '',
    timelineSub: '',
    amenities: [],
    activities: [],
    cards: [],
    tip: '',
    defaults: { move: '', breakfast: '', lunch: '', dinner: '', stay: '', stay_title: '', stay_desc: '', stay_note: '', stay_img: '', lines: '' },
    active: true,
});

async function readScenes(): Promise<CustomScene[]> {
    const res = await api.settings.get(SETTING_KEY) as { value?: unknown } | null;
    return parseScenes(res?.value);
}

/** 고객 화면에 나오는 칸 중 한국어가 들어간 칸 이름 */
function koreanFields(s: CustomScene): string[] {
    const out: string[] = [];
    const check = (label: string, v: string) => { if (HANGUL.test(v)) out.push(label); };
    check('지역 이름', s.region);
    check('굵은 한 줄', s.subtitle);
    check('소개 글', s.intro);
    check('영문 라벨', s.label);
    check('일정 부제', s.timelineSub);
    s.amenities.forEach((a) => check('숙소 편의 표시', a));
    s.activities.forEach((a, i) => check(`활동 ${i + 1}`, a.label));
    s.cards.forEach((c, i) => { check(`아래 사진 ${i + 1} 제목`, c.title); check(`아래 사진 ${i + 1} 설명`, c.body); });
    check('TIP', s.tip);
    check('이동 시간', s.defaults.move);
    check('조식', s.defaults.breakfast);
    check('중식', s.defaults.lunch);
    check('석식', s.defaults.dinner);
    check('숙소', s.defaults.stay);
    check('숙소 이름(팝업)', s.defaults.stay_title);
    check('숙소 설명(팝업)', s.defaults.stay_desc);
    check('숙소 메모(팝업)', s.defaults.stay_note);
    check('일정 줄', s.defaults.lines);
    return out;
}

/** 상품의 일정 탭에서 이 장면을 쓰는 일차 */
function usage(products: { id: string; name: string; itineraryBlocks?: DetailContentBlock[] }[], id: string) {
    return products.flatMap((p) => {
        const days = (p.itineraryBlocks ?? []).filter((b) => b.type === 'dayInfo');
        const hit = days.flatMap((b, i) => ((b.content as DayInfoContent)?.sceneId === id ? [`${i + 1}日目`] : []));
        return hit.length ? [{ id: p.id, name: p.name, days: hit }] : [];
    });
}

export const AdminDayScenesManage: React.FC = () => {
    const [scenes, setScenes] = useState<CustomScene[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [draft, setDraft] = useState<CustomScene | null>(null);
    const [dirty, setDirty] = useState(false);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
    const [uploading, setUploading] = useState<string | null>(null);
    const [products, setProducts] = useState<{ id: string; name: string; itineraryBlocks?: DetailContentBlock[] }[]>([]);
    const [group, setGroup] = useState<string>('전체');
    const [pcPreview, setPcPreview] = useState(false);

    useEffect(() => {
        readScenes()
            .then((list) => { setScenes(list); replaceCustomScenes(list); })
            .catch(() => setLoadError('장면 목록을 읽지 못했습니다. 새로고침해 주세요.'))
            .finally(() => setLoading(false));
        api.products.list().then((list: unknown) => setProducts(Array.isArray(list) ? list : [])).catch(() => {});
    }, []);

    const groups = useMemo(() => ['전체', ...SCENE_GROUPS.filter((g) => scenes.some((s) => s.group === g))], [scenes]);
    const shown = group === '전체' ? scenes : scenes.filter((s) => s.group === group);

    const pick = (s: CustomScene) => {
        if (dirty && !window.confirm('저장하지 않은 변경이 있습니다. 버리고 다른 장면을 열까요?')) return;
        setDraft(structuredClone(s));
        setDirty(false);
        setMessage(null);
    };
    const startNew = () => {
        if (dirty && !window.confirm('저장하지 않은 변경이 있습니다. 버리고 새 장면을 만들까요?')) return;
        setDraft(blank());
        setDirty(false);
        setMessage(null);
    };
    const edit = (patch: Partial<CustomScene>) => { setDraft((d) => (d ? { ...d, ...patch } : d)); setDirty(true); setMessage(null); };
    const editDefaults = (patch: Partial<CustomScene['defaults']>) => { setDraft((d) => (d ? { ...d, defaults: { ...d.defaults, ...patch } } : d)); setDirty(true); setMessage(null); };
    const editCard = (i: number, patch: Partial<CustomSceneCard>) => {
        setDraft((d) => (d ? { ...d, cards: d.cards.map((c, j) => (j === i ? { ...c, ...patch } : c)) } : d));
        setDirty(true);
        setMessage(null);
    };
    const moveCard = (i: number, by: number) => {
        setDraft((d) => {
            if (!d) return d;
            const j = i + by;
            if (j < 0 || j >= d.cards.length) return d;
            const cards = [...d.cards];
            [cards[i], cards[j]] = [cards[j], cards[i]];
            return { ...d, cards };
        });
        setDirty(true);
    };
    const editAct = (i: number, patch: Partial<CustomSceneActivity>) => edit({ activities: (draft?.activities ?? []).map((a, j) => (j === i ? { ...a, ...patch } : a)) });
    const setPhoto = (i: number, url: string) => {
        const list = [...(draft?.photos ?? [])];
        list[i] = url;
        edit({ photos: list.filter(Boolean) });
    };
    /** 복제 — 같은 내용으로 새 장면(저장해야 생김). 지역만 다른 비슷한 하루를 만들 때 */
    const duplicate = () => {
        if (!draft) return;
        if (dirty && !window.confirm('저장하지 않은 변경이 있습니다. 지금 내용 그대로 복제할까요?')) return;
        setDraft({ ...structuredClone(draft), id: newId(), name: `${draft.name} (복제)`, active: true, updatedAt: undefined });
        setDirty(true);
        setMessage({ ok: true, text: '복제했습니다. 고친 뒤 「장면 만들기」를 눌러야 저장됩니다.' });
    };

    const upload = async (key: string, file: File | undefined, apply: (url: string) => void) => {
        if (!file) return;
        setUploading(key);
        try { apply(await uploadImage(file, 'day-scenes')); }
        catch { setMessage({ ok: false, text: '사진을 올리지 못했습니다. 다시 시도해 주세요.' }); }
        finally { setUploading(null); }
    };

    /** 최신 목록을 다시 읽어 바꾼 뒤 저장 — 다른 창에서 고친 장면을 덮지 않게 */
    const commit = async (change: (list: CustomScene[]) => CustomScene[]) => {
        const latest = await readScenes();
        const next = change(latest);
        await api.settings.save(SETTING_KEY, JSON.stringify(next));
        setScenes(next);
        replaceCustomScenes(next);
        return next;
    };

    const save = async () => {
        if (!draft) return;
        const clean = normalizeScene({ ...draft, updatedAt: new Date().toISOString() });
        if (!clean) return;
        if (!clean.name) { setMessage({ ok: false, text: '장면 이름(관리자용)을 적어 주세요.' }); return; }
        if (!clean.region) { setMessage({ ok: false, text: '지역 이름(일본어)을 적어 주세요. 고객 화면 「N日目」 옆에 나옵니다.' }); return; }
        // 한국어가 든 칸은 저장 버튼 위 안내(빨간 상자)에 이미 나와 있음
        if (koreanFields(clean).length) return;
        setSaving(true);
        try {
            await commit((list) => (list.some((s) => s.id === clean.id) ? list.map((s) => (s.id === clean.id ? clean : s)) : [...list, clean]));
            setDraft(clean);
            setDirty(false);
            setMessage({ ok: true, text: '저장했습니다. 상품 일정 탭의 「+ N日目 추가」 · 일차 장면에서 고를 수 있습니다.' });
        } catch {
            setMessage({ ok: false, text: '저장하지 못했습니다. 관리자 로그인을 확인하고 다시 시도해 주세요.' });
        } finally {
            setSaving(false);
        }
    };

    const toggleActive = async (s: CustomScene) => {
        try {
            const next = await commit((list) => list.map((x) => (x.id === s.id ? { ...x, active: !x.active } : x)));
            if (draft?.id === s.id) setDraft((d) => (d ? { ...d, active: !!next.find((x) => x.id === s.id)?.active } : d));
        } catch { setMessage({ ok: false, text: '바꾸지 못했습니다. 다시 시도해 주세요.' }); }
    };

    const remove = async () => {
        if (!draft) return;
        const used = usage(products, draft.id);
        const warn = used.length
            ? `이 장면을 쓰는 상품이 ${used.length}개 있습니다(${used.map((u) => u.name).join(', ')}).\n지우면 그 일차는 장면 없이(일정 사진 · 설명으로) 나옵니다. 지울까요?`
            : '이 장면을 지울까요?';
        if (!window.confirm(warn)) return;
        try {
            await commit((list) => list.filter((s) => s.id !== draft.id));
            setDraft(null);
            setDirty(false);
            setMessage({ ok: true, text: '지웠습니다.' });
        } catch { setMessage({ ok: false, text: '지우지 못했습니다. 다시 시도해 주세요.' }); }
    };

    const isNew = !!draft && !scenes.some((s) => s.id === draft.id);
    const used = draft ? usage(products, draft.id) : [];
    const ko = draft ? koreanFields(draft) : [];

    return (
        <AdminLayout
            activePage="day-scenes"
            title="일차 장면 관리"
            description="한 번 만든 장면을 모든 상품의 일정 탭에서 골라 씁니다. 사진 · 소개는 장면 그대로, 식사 · 숙소 · 일정 줄은 상품마다 고쳐 쓸 수 있습니다."
            actions={<Button variant="primary" icon={<Plus size={16} strokeWidth={1.5} />} onClick={startNew}>새 장면</Button>}
        >
            <div className="route-anim">
                {loadError && <Notice error>{loadError}</Notice>}
                <div className="ds-grid">
                    {/* 장면 목록 */}
                    <div className="card card-pad" style={{ padding: 12 }}>
                        {groups.length > 2 && (
                            <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                                {groups.map((g) => (
                                    <button key={g} type="button" onClick={() => setGroup(g)} className={`chip${g === group ? ' on' : ''}`} aria-pressed={g === group}>{g}</button>
                                ))}
                            </div>
                        )}
                        {loading ? (
                            <div className="cell-muted" style={{ fontSize: 13, padding: 8 }}>읽어들이는 중...</div>
                        ) : shown.length === 0 ? (
                            <EmptyState small>아직 만든 장면이 없습니다. 오른쪽 위 「새 장면」으로 만들어 주세요.</EmptyState>
                        ) : (
                            <div className="stack" style={{ gap: 6 }}>
                                {shown.map((s) => {
                                    const on = draft?.id === s.id;
                                    const n = usage(products, s.id).length;
                                    return (
                                        <div key={s.id} className="row" style={{ gap: 8, alignItems: 'center', padding: 6, borderRadius: 8, border: `1px solid ${on ? 'var(--mw-green-700)' : 'var(--mw-line)'}`, background: 'var(--mw-surface)', opacity: s.active ? 1 : 0.6 }}>
                                            <button type="button" onClick={() => pick(s)} className="row ds-item" style={{ gap: 10, flex: 1, minWidth: 0, padding: 0, border: 0, background: 'none', cursor: 'pointer', textAlign: 'left', alignItems: 'center' }}>
                                                <span style={{ position: 'relative', flex: 'none', width: 56, height: 42, borderRadius: 6, overflow: 'hidden', background: 'var(--mw-gray-100)' }}>
                                                    {customSceneMeta(s).thumb && <img src={productImageUrl(customSceneMeta(s).thumb, 120)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
                                                </span>
                                                <span style={{ minWidth: 0 }}>
                                                    <span style={{ display: 'block', fontSize: 14, fontWeight: 700, color: 'var(--mw-ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.name}</span>
                                                    <span style={{ display: 'block', fontSize: 12, color: 'var(--mw-muted)' }}>{s.group} · {s.region}{n ? ` · 상품 ${n}개` : ''}{s.active ? '' : ' · 숨김'}</span>
                                                </span>
                                            </button>
                                            <Button size="sm" variant="link" iconOnly aria-label={s.active ? '고르기에서 숨기기' : '다시 보이기'} title={s.active ? '일정 탭 고르기에서 숨기기(쓰는 상품은 그대로)' : '다시 보이기'} icon={s.active ? <Eye size={16} strokeWidth={1.5} /> : <EyeOff size={16} strokeWidth={1.5} />} onClick={() => toggleActive(s)} />
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* 편집 + 미리보기 */}
                    {!draft ? (
                        <div className="card card-pad">
                            <EmptyState>왼쪽에서 장면을 고르거나 「새 장면」을 눌러 주세요.<br />예: 바양작 · 홍고린엘스 · 욜린암 · 차강소브라가 · 홉스굴 · 트레킹 하루</EmptyState>
                        </div>
                    ) : (
                        <div className="ds-edit">
                            <div className="card card-pad stack" style={{ gap: 16 }}>
                                <Section title="관리자용 (고객 화면에 안 나옴)">
                                    <div className="grid-2" style={{ gap: 12 }}>
                                        <Field label="장면 이름" hint="예: 고비 · 바양작 하루">
                                            <input className="inp" value={draft.name} onChange={(e) => edit({ name: e.target.value })} maxLength={80} />
                                        </Field>
                                        <Select label="분류" value={draft.group} onChange={(e) => edit({ group: e.target.value })} options={SCENE_GROUPS.map((g) => ({ value: g, label: g }))} />
                                    </div>
                                    <Select
                                        label="루트 지도 지점 (선택)"
                                        hint="루트 지도가 있는 템플릿에서 이 일차의 지점으로 씁니다"
                                        value={draft.place ?? ''}
                                        onChange={(e) => edit({ place: e.target.value || undefined })}
                                    >
                                        <option value="">없음</option>
                                        {MAP_DESTINATIONS.map((d) => <option key={d.ko} value={d.ko}>{d.group} · {d.ko} ({d.ja})</option>)}
                                    </Select>
                                </Section>

                                <Section title="① 제목 · 위 사진 (일본어)">
                                    <Field label="지역 이름" hint="「N日目」 옆 민트 글자. 상품 일정 탭에서 일차 제목을 적으면 그 제목이 우선입니다. 예: バヤンザグ">
                                        <input className="inp" value={draft.region} onChange={(e) => edit({ region: e.target.value })} maxLength={60} />
                                    </Field>
                                    <Field label="굵은 한 줄" hint="제목 아래. 예: 恐竜化石が眠る赤い断崖">
                                        <input className="inp" value={draft.subtitle} onChange={(e) => edit({ subtitle: e.target.value })} maxLength={120} />
                                    </Field>
                                    <Field label="소개 글" hint="2〜3줄. 줄을 바꾸면 화면에서도 바뀝니다.">
                                        <textarea className="inp" rows={3} value={draft.intro} onChange={(e) => edit({ intro: e.target.value })} maxLength={2000} />
                                    </Field>
                                    <div>
                                        <span style={{ display: 'block', fontSize: 13, fontWeight: 700, color: 'var(--mw-gray-700)', marginBottom: 6 }}>위 사진 (1장 또는 3장 — 첫 장이 크게, 나머지 2장이 아래 반씩)</span>
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 }}>
                                            {[0, 1, 2].map((i) => (
                                                <PhotoInput
                                                    key={i}
                                                    compact
                                                    src={draft.photos[i] ?? ''}
                                                    busy={uploading === `top${i}`}
                                                    onFile={(f) => upload(`top${i}`, f, (url) => setPhoto(Math.min(i, draft.photos.length), url))}
                                                    onClear={() => setPhoto(i, '')}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                </Section>

                                <Section title="② 식사 · 숙소 · 일정 상자 (일본어)">
                                    <div className="grid-2" style={{ gap: 12 }}>
                                        <Field label="영문 라벨" hint="식사 위 민트 글자. 예: BAYANZAG"><input className="inp" value={draft.label} onChange={(e) => edit({ label: e.target.value })} maxLength={40} /></Field>
                                        <Field label="일정 부제" hint="오른쪽 일정 제목 아래. 예: 恐竜の谷を歩く"><input className="inp" value={draft.timelineSub} onChange={(e) => edit({ timelineSub: e.target.value })} maxLength={120} /></Field>
                                    </div>
                                    <Field label="숙소 편의 표시" hint="쉼표(,)로 나눔. 예: シャワー可, 充電可">
                                        <input className="inp" value={draft.amenities.join(', ')} onChange={(e) => edit({ amenities: e.target.value.split(/[,、]/).map((x) => x.trim()).filter(Boolean) })} maxLength={200} />
                                    </Field>
                                    <div>
                                        <span style={{ display: 'block', fontSize: 13, fontWeight: 700, color: 'var(--mw-gray-700)', marginBottom: 6 }}>활동 아이콘 ({draft.activities.length}/{MAX_ACTS}) — 상자 아래 가운데 줄</span>
                                        <div className="stack" style={{ gap: 8 }}>
                                            {draft.activities.map((a, i) => (
                                                <div key={i} className="row" style={{ gap: 8, alignItems: 'center' }}>
                                                    <IconMark id={a.icon} />
                                                    <select className="select" value={a.icon} onChange={(e) => editAct(i, { icon: e.target.value })} style={{ width: 170, height: 40, fontSize: 13 }} aria-label={`활동 ${i + 1} 아이콘`}>
                                                        {SCENE_ICONS.map((ic) => <option key={ic.id} value={ic.id}>{ic.label}</option>)}
                                                    </select>
                                                    <input className="inp" value={a.label} onChange={(e) => editAct(i, { label: e.target.value })} maxLength={30} placeholder="例: ラクダ乗り" aria-label={`활동 ${i + 1} 글`} style={{ flex: 1, minWidth: 0 }} />
                                                    <Button size="sm" variant="link" iconOnly aria-label="빼기" icon={<Trash2 size={14} strokeWidth={1.5} />} onClick={() => edit({ activities: draft.activities.filter((_, j) => j !== i) })} />
                                                </div>
                                            ))}
                                            {draft.activities.length < MAX_ACTS && (
                                                <Button size="sm" icon={<Plus size={14} strokeWidth={1.5} />} onClick={() => edit({ activities: [...draft.activities, { icon: SCENE_ICONS[0].id, label: '' }] })} style={{ alignSelf: 'flex-start' }}>활동 추가</Button>
                                            )}
                                        </div>
                                    </div>
                                </Section>

                                <Section title={`③ 아래 사진 (${draft.cards.length}/${MAX_SCENE_CARDS})`}>
                                    <div className="cell-muted" style={{ fontSize: 12.5, lineHeight: 1.6, marginTop: -4 }}>설명을 적은 사진은 화면 폭 큰 사진(제목 + 설명), 설명이 없는 사진은 2장씩 한 줄 카드(제목만)로 나옵니다.</div>
                                    {draft.cards.map((c, i) => (
                                        <div key={i} className="row" style={{ gap: 10, alignItems: 'flex-start', padding: 10, borderRadius: 8, border: '1px solid var(--mw-line)' }}>
                                            <div style={{ flex: 'none', width: 140 }}>
                                                <PhotoInput
                                                    compact
                                                    src={c.image}
                                                    busy={uploading === `card${i}`}
                                                    onFile={(f) => upload(`card${i}`, f, (url) => editCard(i, { image: url }))}
                                                    onClear={() => editCard(i, { image: '' })}
                                                />
                                            </div>
                                            <div className="stack" style={{ flex: 1, minWidth: 0, gap: 8 }}>
                                                <Field label={`사진 ${i + 1} 제목 (일본어)`}>
                                                    <input className="inp" value={c.title} onChange={(e) => editCard(i, { title: e.target.value })} maxLength={120} />
                                                </Field>
                                                <Field label="설명 (적으면 큰 사진)">
                                                    <textarea className="inp" rows={2} value={c.body} onChange={(e) => editCard(i, { body: e.target.value })} maxLength={1000} />
                                                </Field>
                                                <div className="row" style={{ gap: 4 }}>
                                                    <Button size="sm" variant="link" iconOnly aria-label="위로" icon={<ArrowUp size={16} strokeWidth={1.5} />} disabled={i === 0} onClick={() => moveCard(i, -1)} />
                                                    <Button size="sm" variant="link" iconOnly aria-label="아래로" icon={<ArrowDown size={16} strokeWidth={1.5} />} disabled={i === draft.cards.length - 1} onClick={() => moveCard(i, 1)} />
                                                    <Button size="sm" variant="link" icon={<Trash2 size={14} strokeWidth={1.5} />} onClick={() => edit({ cards: draft.cards.filter((_, j) => j !== i) })}>빼기</Button>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                    {draft.cards.length < MAX_SCENE_CARDS && (
                                        <Button size="sm" icon={<Plus size={14} strokeWidth={1.5} />} onClick={() => edit({ cards: [...draft.cards, { image: '', title: '', body: '' }] })} style={{ alignSelf: 'flex-start' }}>사진 추가</Button>
                                    )}
                                    <Field label="TIP (맨 아래 회색 상자)" hint="비우면 나오지 않습니다.">
                                        <textarea className="inp" rows={2} value={draft.tip} onChange={(e) => edit({ tip: e.target.value })} maxLength={600} />
                                    </Field>
                                </Section>

                                <Section title="④ 일차에 미리 채우는 값 (일본어 — 상품 일정 탭에서 상품마다 고쳐 씀)">
                                    <div className="grid-2" style={{ gap: 12 }}>
                                        <Field label="이동 시간" hint="예: 車で約4時間"><input className="inp" value={draft.defaults.move} onChange={(e) => editDefaults({ move: e.target.value })} maxLength={60} /></Field>
                                        <Field label="숙소" hint="예: 高級ゲル"><input className="inp" value={draft.defaults.stay} onChange={(e) => editDefaults({ stay: e.target.value })} maxLength={120} /></Field>
                                    </div>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
                                        <Field label="조식"><input className="inp" value={draft.defaults.breakfast} onChange={(e) => editDefaults({ breakfast: e.target.value })} maxLength={40} placeholder="キャンプ食" /></Field>
                                        <Field label="중식"><input className="inp" value={draft.defaults.lunch} onChange={(e) => editDefaults({ lunch: e.target.value })} maxLength={40} placeholder="現地食" /></Field>
                                        <Field label="석식"><input className="inp" value={draft.defaults.dinner} onChange={(e) => editDefaults({ dinner: e.target.value })} maxLength={40} placeholder="キャンプ食" /></Field>
                                    </div>
                                    <div className="row" style={{ gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                                        <div style={{ width: 160 }}>
                                            <PhotoInput label="숙소 사진 (팝업)" compact src={draft.defaults.stay_img} busy={uploading === 'stay'} onFile={(f) => upload('stay', f, (url) => editDefaults({ stay_img: url }))} onClear={() => editDefaults({ stay_img: '' })} />
                                        </div>
                                        <div className="stack" style={{ flex: 1, minWidth: 220, gap: 8 }}>
                                            <Field label="숙소 이름 (팝업)" hint="숙소를 누르면 뜨는 창의 제목. 예: バヤンザグ 高級ゲル"><input className="inp" value={draft.defaults.stay_title} onChange={(e) => editDefaults({ stay_title: e.target.value })} maxLength={120} /></Field>
                                            <Field label="숙소 설명 (팝업)"><textarea className="inp" rows={2} value={draft.defaults.stay_desc} onChange={(e) => editDefaults({ stay_desc: e.target.value })} maxLength={600} /></Field>
                                            <Field label="숙소 메모 (팝업, 민트 글자)" hint="예: シャワー・充電可能"><input className="inp" value={draft.defaults.stay_note} onChange={(e) => editDefaults({ stay_note: e.target.value })} maxLength={120} /></Field>
                                        </div>
                                    </div>
                                    <Field label="일정 줄" hint="한 줄에 하나씩. 시간이 있으면 앞에 적으면 됩니다(예: 9:00 出発). 조식은 일차를 넣을 때 전날 숙소에 맞춰 바뀝니다.">
                                        <textarea className="inp" rows={6} value={draft.defaults.lines} onChange={(e) => editDefaults({ lines: e.target.value })} maxLength={2000} />
                                    </Field>
                                </Section>

                                {ko.length > 0 && <Notice error>고객 화면에 나오는 칸에 한국어가 있습니다: {ko.join(' · ')}. 일본어로 바꿔야 저장됩니다.</Notice>}
                                {message && <Notice error={!message.ok}>{message.text}</Notice>}
                                <div style={{ fontSize: 12.5, lineHeight: 1.7, color: 'var(--mw-gray-700)' }}>
                                    <b>쓰는 상품</b>{used.length === 0 ? ' — 아직 없습니다.' : ` ${used.length}개 — 저장하면 이 상품들의 고객 화면 사진 · 글도 바로 바뀝니다.`}
                                    {used.length > 0 && (
                                        <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                                            {used.map((u) => <li key={u.id}><a href={`/products/${u.id}`} target="_blank" rel="noreferrer">{u.name}</a> ({u.days.join(' · ')})</li>)}
                                        </ul>
                                    )}
                                </div>
                                <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                                    {!isNew && <Button variant="danger" icon={<Trash2 size={16} strokeWidth={1.5} />} onClick={remove}>지우기</Button>}
                                    {!isNew && <Button icon={<Copy size={16} strokeWidth={1.5} />} onClick={duplicate}>복제</Button>}
                                    <div style={{ flex: 1 }} />
                                    <Button variant="primary" icon={<Check size={16} strokeWidth={1.5} />} onClick={save} disabled={saving || !!uploading}>{saving ? '저장 중...' : isNew ? '장면 만들기' : '저장'}</Button>
                                </div>
                            </div>

                            <div className="day-preview">
                                <div className="day-preview-head row" style={{ gap: 6, alignItems: 'center' }}>
                                    <span style={{ flex: 1 }}>고객 화면 — 예: 3日目</span>
                                    <button type="button" className={`chip${pcPreview ? '' : ' on'}`} aria-pressed={!pcPreview} onClick={() => setPcPreview(false)}>휴대폰</button>
                                    <button type="button" className={`chip${pcPreview ? ' on' : ''}`} aria-pressed={pcPreview} onClick={() => setPcPreview(true)}>PC</button>
                                </div>
                                <div className="day-preview-body">
                                    <div style={{ margin: '0 -20px' }}>
                                        <ScaledDesign canvasWidth={pcPreview ? 860 : 430}>
                                            <CustomSceneCanvas scene={draft} day={sceneDayFromDefaults(customSceneMeta(draft), 3)} variant={pcPreview ? 'pc' : 'mobile'} />
                                        </ScaledDesign>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </AdminLayout>
    );
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <fieldset className="stack" style={{ gap: 12, margin: 0, padding: 0, border: 0, minWidth: 0 }}>
            <legend style={{ fontSize: 14, fontWeight: 700, color: 'var(--mw-ink)', marginBottom: 12, padding: 0 }}>{title}</legend>
            {children}
        </fieldset>
    );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
    return (
        <label className="field" style={{ display: 'block', marginBottom: 0 }}>
            <span style={{ display: 'block', fontSize: 13, fontWeight: 700, color: 'var(--mw-gray-700)', marginBottom: 6 }}>{label}</span>
            {children}
            {hint && <span className="field-hint">{hint}</span>}
        </label>
    );
}

/** 활동 아이콘 미리보기 (고객 화면과 같은 민트 테두리 상자) */
function IconMark({ id }: { id: string }) {
    const ic = sceneIcon(id);
    return (
        <span aria-hidden="true" style={{ flex: 'none', width: 36, height: 36, boxSizing: 'border-box', borderRadius: 8, border: '2px solid var(--mw-primary)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: 'var(--mw-primary)' }}>
            {ic && <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: ic.svg }} />}
        </span>
    );
}

function PhotoInput({ label, src, busy, compact = false, onFile, onClear }: { label?: string; src: string; busy: boolean; compact?: boolean; onFile: (f: File | undefined) => void; onClear: () => void }) {
    const ref = useRef<HTMLInputElement>(null);
    return (
        <div>
            {label && <span style={{ display: 'block', fontSize: 13, fontWeight: 700, color: 'var(--mw-gray-700)', marginBottom: 6 }}>{label}</span>}
            <div style={{ position: 'relative', width: compact ? '100%' : 280, aspectRatio: compact ? '4 / 3' : '16 / 9', borderRadius: 8, overflow: 'hidden', background: 'var(--mw-gray-100)', border: '1px solid var(--mw-line)' }}>
                {src && <img src={productImageUrl(src, compact ? 300 : 600)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
                <button type="button" onClick={() => ref.current?.click()} disabled={busy} className="ds-photo-btn" style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, border: 0, cursor: 'pointer', fontSize: 13, fontWeight: 700, background: src ? 'transparent' : 'none', color: 'var(--mw-gray-700)' }} aria-label={src ? '사진 바꾸기' : '사진 올리기'}>
                    {!src && <><ImagePlus size={18} strokeWidth={1.5} />{busy ? '올리는 중...' : '사진 올리기'}</>}
                    {src && busy && <span style={{ padding: '4px 10px', borderRadius: 999, background: 'var(--mw-surface)' }}>올리는 중...</span>}
                </button>
            </div>
            <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
            {src && (
                <div className="row" style={{ gap: 4, marginTop: 4 }}>
                    <Button size="sm" variant="link" onClick={() => ref.current?.click()} disabled={busy}>바꾸기</Button>
                    <Button size="sm" variant="link" onClick={onClear}>빼기</Button>
                </div>
            )}
        </div>
    );
}
