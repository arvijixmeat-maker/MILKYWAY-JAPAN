import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Copy, Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import { Button, EmptyState, Notice, Select } from './ui';
import { Field, PhotoInput, Section } from './sceneFormParts';
import { api } from '../../lib/api';
import { uploadImage } from '../../utils/upload';
import { productImageUrl } from '../../utils/productImage';
import { ScaledDesign } from '../product/designTemplates/DesignBlockView';
import { RouteCanvas } from '../product/designTemplates/routes/RouteCanvas';
import {
    BUILTIN_ROUTES, MAX_ROUTE_STOPS, ROUTE_PREFIX, ROUTE_SETTING_KEY, normalizeRoute, parseRoutes, replaceRoutes, routeIdsOf,
    type RouteBlock, type RouteStop,
} from '../product/designTemplates/routes/routeBlocks';
import type { DetailContentBlock } from '../../types/product';

/**
 * 지역 루트 블록 관리(「일차 장면 관리」 화면의 두 번째 탭) — 상품관리 4차 요청 3번 패널.
 * 지역마다 루트 블록을 한 번 만들어 두면 상품 「상세 정보」 탭에서 골라(여러 개 — 중앙 + 고비 결합) 상세페이지에 넣는다.
 * 모양은 은하수 3박4일 · 고비 공통 시안 「03 루트」 그대로(RouteCanvas). 시안의 루트는 코드에 내장 — 고칠 때는 복제해서.
 * 저장: settings 의 route_blocks 한 칸(JSON). 저장할 때마다 최신 목록을 다시 읽어 그 블록만 바꿔 넣는다.
 */

export const ROUTE_GROUPS = ['중앙몽골', '고비사막', '홉스굴', '트레킹 · 승마', '복합'] as const;
const HANGUL = /[ᄀ-ᇿ㄰-㆏가-힣]/;
const newId = () => `${ROUTE_PREFIX}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const blank = (): RouteBlock => ({
    id: newId(), name: '', group: '고비사막', label: '', title: '', intro: '', photo: '', photoAlt: '', cardTitle: '', mapImage: '',
    stops: [{ day: '1日目', name: '', desc: '', move: '' }], active: true,
});

async function readRoutes(): Promise<RouteBlock[]> {
    const res = await api.settings.get(ROUTE_SETTING_KEY) as { value?: unknown } | null;
    return parseRoutes(res?.value);
}

function koreanFields(r: RouteBlock): string[] {
    const out: string[] = [];
    const check = (label: string, v: string) => { if (HANGUL.test(v)) out.push(label); };
    check('영문 라벨', r.label);
    check('제목', r.title);
    check('지역 소개', r.intro);
    check('사진 설명(alt)', r.photoAlt);
    check('카드 제목', r.cardTitle);
    check('카드 아래 메모', r.note ?? '');
    r.stops.forEach((s, i) => {
        check(`경유지 ${i + 1} 일차`, s.day);
        check(`경유지 ${i + 1} 이름`, s.name);
        check(`경유지 ${i + 1} 설명`, s.desc);
        check(`경유지 ${i + 1} 이동 시간`, s.move);
    });
    return out;
}

type ProductLite = { id: string; name: string; detailBlocks?: DetailContentBlock[] };
const usage = (products: ProductLite[], id: string) => products.filter((p) => routeIdsOf(p.detailBlocks).includes(id));

export function RouteBlocksManager({ newSignal, onDirty }: { newSignal: number; onDirty?: (dirty: boolean) => void }) {
    const [routes, setRoutes] = useState<RouteBlock[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [draft, setDraft] = useState<RouteBlock | null>(null);
    const [dirty, setDirty] = useState(false);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
    const [uploading, setUploading] = useState<string | null>(null);
    const [products, setProducts] = useState<ProductLite[]>([]);
    const [pcPreview, setPcPreview] = useState(false);
    // 시안 지도를 쓰던 루트(시안 · 그 복제)만 「시안 지도 쓰기」 칸을 보인다 — 끈 뒤에도 다시 켤 수 있게
    /** 「시안 지도 쓰기」를 보여 줄 때 그 지도(시안 루트에서 복제한 것) */
    const [svgOption, setSvgOption] = useState<RouteBlock['mapSvg']>(undefined);

    useEffect(() => {
        readRoutes()
            .then((list) => { setRoutes(list); replaceRoutes(list); })
            .catch(() => setLoadError('루트 목록을 읽지 못했습니다. 새로고침해 주세요.'))
            .finally(() => setLoading(false));
        api.products.list().then((list: unknown) => setProducts(Array.isArray(list) ? list : [])).catch(() => {});
    }, []);

    useEffect(() => { onDirty?.(dirty); }, [dirty, onDirty]);

    // 화면 위 「새 루트」 버튼 — 탭을 다시 열었을 때(다시 마운트) 예전 신호로 새 루트가 열리지 않게
    const seenSignal = useRef(newSignal);
    useEffect(() => {
        if (newSignal === seenSignal.current) return;
        seenSignal.current = newSignal;
        if (dirty && !window.confirm('저장하지 않은 변경이 있습니다. 버리고 새 루트를 만들까요?')) return;
        setDraft(blank());
        setSvgOption(undefined);
        setDirty(false);
        setMessage(null);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [newSignal]);

    const all = useMemo(() => [...BUILTIN_ROUTES, ...routes], [routes]);

    const pick = (r: RouteBlock) => {
        if (dirty && !window.confirm('저장하지 않은 변경이 있습니다. 버리고 다른 루트를 열까요?')) return;
        setDraft(structuredClone(r));
        setSvgOption(r.mapSvg);
        setDirty(false);
        setMessage(null);
    };
    const edit = (patch: Partial<RouteBlock>) => { setDraft((d) => (d ? { ...d, ...patch } : d)); setDirty(true); setMessage(null); };
    const editStop = (i: number, patch: Partial<RouteStop>) => edit({ stops: (draft?.stops ?? []).map((s, j) => (j === i ? { ...s, ...patch } : s)) });
    const moveStop = (i: number, by: number) => {
        const list = [...(draft?.stops ?? [])];
        const j = i + by;
        if (j < 0 || j >= list.length) return;
        [list[i], list[j]] = [list[j], list[i]];
        edit({ stops: list });
    };
    const duplicate = () => {
        if (!draft) return;
        if (dirty && !window.confirm('저장하지 않은 변경이 있습니다. 지금 내용 그대로 복제할까요?')) return;
        setDraft({ ...structuredClone(draft), id: newId(), name: `${draft.name} (복제)`, builtin: undefined, active: true, updatedAt: undefined });
        setDirty(true);
        setMessage({ ok: true, text: '복제했습니다. 고친 뒤 「루트 만들기」를 눌러야 저장됩니다.' });
    };

    const upload = async (key: string, file: File | undefined, apply: (url: string) => void) => {
        if (!file) return;
        setUploading(key);
        try { apply(await uploadImage(file, 'day-scenes')); }
        catch { setMessage({ ok: false, text: '사진을 올리지 못했습니다. 다시 시도해 주세요.' }); }
        finally { setUploading(null); }
    };

    const commit = async (change: (list: RouteBlock[]) => RouteBlock[]) => {
        const next = change(await readRoutes());
        await api.settings.save(ROUTE_SETTING_KEY, JSON.stringify(next));
        setRoutes(next);
        replaceRoutes(next);
        return next;
    };

    const save = async () => {
        if (!draft || draft.builtin) return;
        const clean = normalizeRoute({ ...draft, updatedAt: new Date().toISOString() });
        if (!clean) return;
        if (!clean.name) { setMessage({ ok: false, text: '루트 이름(관리자용)을 적어 주세요.' }); return; }
        if (!clean.title) { setMessage({ ok: false, text: '제목(일본어)을 적어 주세요.' }); return; }
        if (!clean.stops.length) { setMessage({ ok: false, text: '경유지를 하나 이상 적어 주세요.' }); return; }
        if (koreanFields(clean).length) return;
        setSaving(true);
        try {
            await commit((list) => (list.some((r) => r.id === clean.id) ? list.map((r) => (r.id === clean.id ? clean : r)) : [...list, clean]));
            setDraft(clean);
            setDirty(false);
            setMessage({ ok: true, text: '저장했습니다. 상품 편집 「상세 정보」 탭의 「지역 루트」에서 고를 수 있습니다.' });
        } catch {
            setMessage({ ok: false, text: '저장하지 못했습니다. 관리자 로그인을 확인하고 다시 시도해 주세요.' });
        } finally {
            setSaving(false);
        }
    };

    const toggleActive = async (r: RouteBlock) => {
        try {
            const next = await commit((list) => list.map((x) => (x.id === r.id ? { ...x, active: !x.active } : x)));
            if (draft?.id === r.id) setDraft((d) => (d ? { ...d, active: !!next.find((x) => x.id === r.id)?.active } : d));
        } catch { setMessage({ ok: false, text: '바꾸지 못했습니다. 다시 시도해 주세요.' }); }
    };

    const remove = async () => {
        if (!draft) return;
        const used = usage(products, draft.id);
        const warn = used.length
            ? `이 루트를 쓰는 상품이 ${used.length}개 있습니다(${used.map((u) => u.name).join(', ')}).\n지우면 그 상품에서는 이 루트가 빠집니다. 지울까요?`
            : '이 루트를 지울까요?';
        if (!window.confirm(warn)) return;
        try {
            await commit((list) => list.filter((r) => r.id !== draft.id));
            setDraft(null);
            setDirty(false);
            setMessage({ ok: true, text: '지웠습니다.' });
        } catch { setMessage({ ok: false, text: '지우지 못했습니다. 다시 시도해 주세요.' }); }
    };

    const isNew = !!draft && !draft.builtin && !routes.some((r) => r.id === draft.id);
    const used = draft ? usage(products, draft.id) : [];
    const ko = draft && !draft.builtin ? koreanFields(draft) : [];
    const ro = !!draft?.builtin;

    return (
        <>
            {loadError && <Notice error>{loadError}</Notice>}
            <div className="ds-grid">
                <div className="card card-pad" style={{ padding: 12 }}>
                    {loading ? (
                        <div className="cell-muted" style={{ fontSize: 13, padding: 8 }}>읽어들이는 중...</div>
                    ) : (
                        <div className="stack" style={{ gap: 6 }}>
                            {all.map((r) => {
                                const on = draft?.id === r.id;
                                const n = usage(products, r.id).length;
                                return (
                                    <div key={r.id} className="row" style={{ gap: 8, alignItems: 'center', padding: 6, borderRadius: 8, border: `1px solid ${on ? 'var(--mw-green-700)' : 'var(--mw-line)'}`, background: 'var(--mw-surface)', opacity: r.active ? 1 : 0.6 }}>
                                        <button type="button" onClick={() => pick(r)} className="row ds-item" style={{ gap: 10, flex: 1, minWidth: 0, padding: 0, border: 0, background: 'none', cursor: 'pointer', textAlign: 'left', alignItems: 'center' }}>
                                            <span style={{ position: 'relative', flex: 'none', width: 56, height: 42, borderRadius: 6, overflow: 'hidden', background: 'var(--mw-gray-100)' }}>
                                                {(r.photo || r.mapImage) && <img src={productImageUrl(r.photo || r.mapImage, 120)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
                                            </span>
                                            <span style={{ minWidth: 0 }}>
                                                <span style={{ display: 'block', fontSize: 14, fontWeight: 700, color: 'var(--mw-ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name}</span>
                                                <span style={{ display: 'block', fontSize: 12, color: 'var(--mw-muted)' }}>{r.group} · 경유지 {r.stops.length}{n ? ` · 상품 ${n}개` : ''}{r.builtin ? ' · 시안' : ''}{r.active ? '' : ' · 숨김'}</span>
                                            </span>
                                        </button>
                                        {!r.builtin && (
                                            <Button size="sm" variant="link" iconOnly aria-label={r.active ? '고르기에서 숨기기' : '다시 보이기'} title={r.active ? '상품 고르기에서 숨기기(쓰는 상품은 그대로)' : '다시 보이기'} icon={r.active ? <Eye size={16} strokeWidth={1.5} /> : <EyeOff size={16} strokeWidth={1.5} />} onClick={() => toggleActive(r)} />
                                        )}
                                    </div>
                                );
                            })}
                            {routes.length === 0 && <EmptyState small>아직 만든 루트가 없습니다. 오른쪽 위 「새 루트」로 만들거나, 시안 루트를 열어 「복제」해 고쳐 주세요.</EmptyState>}
                        </div>
                    )}
                </div>

                {!draft ? (
                    <div className="card card-pad">
                        <EmptyState>왼쪽에서 루트를 고르거나 「새 루트」를 눌러 주세요.<br />지역마다 하나(중앙몽골 · 고비 · 홉스굴 · 트레킹 …). 결합 투어는 상품에서 여러 개를 고르면 차례로 이어집니다.</EmptyState>
                    </div>
                ) : (
                    <div className="ds-edit">
                        <div className="card card-pad stack" style={{ gap: 16 }}>
                            {ro && <Notice>시안에 들어 있는 루트입니다 — 여기서는 고칠 수 없습니다. 「복제」하면 같은 내용으로 새 루트가 생겨 고칠 수 있습니다.</Notice>}
                            <fieldset disabled={ro} style={{ margin: 0, padding: 0, border: 0, minWidth: 0 }} className="stack">
                                <Section title="관리자용 (고객 화면에 안 나옴)">
                                    <div className="grid-2" style={{ gap: 12 }}>
                                        <Field label="루트 이름" hint="예: 고비 4박 루트">
                                            <input className="inp" value={draft.name} onChange={(e) => edit({ name: e.target.value })} maxLength={80} />
                                        </Field>
                                        <Select label="분류" value={draft.group} onChange={(e) => edit({ group: e.target.value })} options={ROUTE_GROUPS.map((g) => ({ value: g, label: g }))} />
                                    </div>
                                </Section>

                                <Section title="① 위 사진 · 제목 · 지역 소개 (일본어)">
                                    <div className="row" style={{ gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                                        <div style={{ width: 200 }}>
                                            <PhotoInput label="위 사진 (어두운 민트로 덮임)" compact src={draft.photo} busy={uploading === 'photo'} onFile={(f) => upload('photo', f, (url) => edit({ photo: url }))} onClear={() => edit({ photo: '' })} />
                                        </div>
                                        <div className="stack" style={{ flex: 1, minWidth: 220, gap: 8 }}>
                                            <Field label="사진 설명 (alt)" hint="화면에는 안 나오고 검색 · 읽어 주기용. 예: ゴビ砂漠のラクダ"><input className="inp" value={draft.photoAlt} onChange={(e) => edit({ photoAlt: e.target.value })} maxLength={120} /></Field>
                                            <Field label="영문 라벨" hint="제목 위 작은 글자. 예: GOBI DESERT ROUTE"><input className="inp" value={draft.label} onChange={(e) => edit({ label: e.target.value })} maxLength={60} /></Field>
                                        </div>
                                    </div>
                                    <Field label="제목" hint="줄을 바꾸면 화면에서도 바뀝니다. 예: 砂漠と渓谷をめぐる\nゴビ砂漠ルート">
                                        <textarea className="inp" rows={2} value={draft.title} onChange={(e) => edit({ title: e.target.value })} maxLength={200} />
                                    </Field>
                                    <Field label="지역 소개" hint="2〜3문장.">
                                        <textarea className="inp" rows={3} value={draft.intro} onChange={(e) => edit({ intro: e.target.value })} maxLength={1000} />
                                    </Field>
                                </Section>

                                <Section title="② 루트 지도 (흰 카드)">
                                    <Field label="카드 제목" hint="지도 위 민트 글자. 비우면 안 나옵니다.">
                                        <textarea className="inp" rows={2} value={draft.cardTitle} onChange={(e) => edit({ cardTitle: e.target.value })} maxLength={200} />
                                    </Field>
                                    <div className="row" style={{ gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                                        <div style={{ width: 240 }}>
                                            <PhotoInput label="루트 지도 그림" compact src={draft.mapImage} busy={uploading === 'map'} onFile={(f) => upload('map', f, (url) => edit({ mapImage: url }))} onClear={() => edit({ mapImage: '' })} />
                                        </div>
                                        <div className="cell-muted" style={{ flex: 1, minWidth: 200, fontSize: 12.5, lineHeight: 1.7 }}>
                                            지도 그림(경로가 그려진 몽골 지도)을 올리면 카드 폭 그대로 나옵니다. 그림 안 글자는 일본어로.
                                            {svgOption && (
                                                <div style={{ marginTop: 8 }}>
                                                    <label className="row" style={{ gap: 8, alignItems: 'flex-start', cursor: 'pointer', color: 'var(--mw-gray-700)' }}>
                                                        <input type="checkbox" checked={!!draft.mapSvg} onChange={(e) => edit({ mapSvg: e.target.checked ? svgOption : undefined })} style={{ width: 16, height: 16, marginTop: 3 }} />
                                                        <span>시안 지도({svgOption === 'gobi' ? '울란바토르 · 남고비 · 테를지 경로' : '울란바토르 · 엘승타사르하이 · 테를지 경로'}) 쓰기 — 다른 지역이면 끄고 지도 그림을 올려 주세요</span>
                                                    </label>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </Section>

                                <Section title={`③ 경유지 (${draft.stops.length}/${MAX_ROUTE_STOPS}) — 지도 아래 세로 목록`}>
                                    {draft.stops.map((st, i) => (
                                        <div key={i} className="stack" style={{ gap: 8, padding: 10, borderRadius: 8, border: '1px solid var(--mw-line)' }}>
                                            <div style={{ display: 'grid', gridTemplateColumns: '110px minmax(0, 1fr) 150px', gap: 8 }}>
                                                <Field label="일차"><input className="inp" value={st.day} onChange={(e) => editStop(i, { day: e.target.value })} maxLength={20} placeholder="1日目" /></Field>
                                                <Field label="이름"><input className="inp" value={st.name} onChange={(e) => editStop(i, { name: e.target.value })} maxLength={80} placeholder="バヤンザグ" /></Field>
                                                <Field label="이동 시간"><input className="inp" value={st.move} onChange={(e) => editStop(i, { move: e.target.value })} maxLength={40} placeholder="車で約5時間" /></Field>
                                            </div>
                                            <Field label="설명"><textarea className="inp" rows={2} value={st.desc} onChange={(e) => editStop(i, { desc: e.target.value })} maxLength={400} /></Field>
                                            <div className="row" style={{ gap: 4 }}>
                                                <Button size="sm" variant="link" iconOnly aria-label="위로" icon={<ArrowUp size={16} strokeWidth={1.5} />} disabled={i === 0} onClick={() => moveStop(i, -1)} />
                                                <Button size="sm" variant="link" iconOnly aria-label="아래로" icon={<ArrowDown size={16} strokeWidth={1.5} />} disabled={i === draft.stops.length - 1} onClick={() => moveStop(i, 1)} />
                                                <Button size="sm" variant="link" icon={<Trash2 size={14} strokeWidth={1.5} />} onClick={() => edit({ stops: draft.stops.filter((_, j) => j !== i) })}>빼기</Button>
                                            </div>
                                        </div>
                                    ))}
                                    {draft.stops.length < MAX_ROUTE_STOPS && (
                                        <Button size="sm" icon={<Plus size={14} strokeWidth={1.5} />} onClick={() => edit({ stops: [...draft.stops, { day: `${draft.stops.length + 1}日目`, name: '', desc: '', move: '' }] })} style={{ alignSelf: 'flex-start' }}>경유지 추가</Button>
                                    )}
                                    <Field label="카드 아래 메모 (선택)" hint="목록 아래 작은 회색 글자. 예: ※ 商品によって、訪れる観光地と順番が異なります。">
                                        <input className="inp" value={draft.note ?? ''} onChange={(e) => edit({ note: e.target.value })} maxLength={300} />
                                    </Field>
                                </Section>
                            </fieldset>

                            {ko.length > 0 && <Notice error>고객 화면에 나오는 칸에 한국어가 있습니다: {ko.join(' · ')}. 일본어로 바꿔야 저장됩니다.</Notice>}
                            {message && <Notice error={!message.ok}>{message.text}</Notice>}
                            <div style={{ fontSize: 12.5, lineHeight: 1.7, color: 'var(--mw-gray-700)' }}>
                                <b>쓰는 상품</b>{used.length === 0 ? ' — 아직 없습니다.' : ` ${used.length}개 — 저장하면 이 상품들의 고객 화면도 바로 바뀝니다.`}
                                {used.length > 0 && (
                                    <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                                        {used.map((u) => <li key={u.id}><a href={`/products/${u.id}`} target="_blank" rel="noreferrer">{u.name}</a></li>)}
                                    </ul>
                                )}
                            </div>
                            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                                {!isNew && !ro && <Button variant="danger" icon={<Trash2 size={16} strokeWidth={1.5} />} onClick={remove}>지우기</Button>}
                                {!isNew && <Button icon={<Copy size={16} strokeWidth={1.5} />} onClick={duplicate}>복제</Button>}
                                <div style={{ flex: 1 }} />
                                {!ro && <Button variant="primary" icon={<Check size={16} strokeWidth={1.5} />} onClick={save} disabled={saving || !!uploading}>{saving ? '저장 중...' : isNew ? '루트 만들기' : '저장'}</Button>}
                            </div>
                        </div>

                        <div className="day-preview">
                            <div className="day-preview-head row" style={{ gap: 6, alignItems: 'center' }}>
                                <span style={{ flex: 1 }}>고객 화면</span>
                                <button type="button" className={`chip${pcPreview ? '' : ' on'}`} aria-pressed={!pcPreview} onClick={() => setPcPreview(false)}>휴대폰</button>
                                <button type="button" className={`chip${pcPreview ? ' on' : ''}`} aria-pressed={pcPreview} onClick={() => setPcPreview(true)}>PC</button>
                            </div>
                            <div className="day-preview-body">
                                <div style={{ margin: '0 -20px' }}>
                                    <ScaledDesign canvasWidth={pcPreview ? 860 : 430}>
                                        <RouteCanvas route={draft} variant={pcPreview ? 'pc' : 'mobile'} />
                                    </ScaledDesign>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </>
    );
}
