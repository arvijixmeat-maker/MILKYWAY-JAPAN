import { useState } from 'react';
import { ArrowDown, ArrowUp, Check, Eye, Map as MapIcon, Plus, X } from 'lucide-react';
import { Badge, Button, Modal } from './ui';
import { SceneThumb } from './SceneDayPicker';
import { ScaledDesign } from '../product/designTemplates/DesignBlockView';
import { RouteCanvas } from '../product/designTemplates/routes/RouteCanvas';
import { getRoute, pickableRoutes, routeIdsOf, useRoutes, type RouteBlock } from '../product/designTemplates/routes/routeBlocks';
import { getDesignTemplate } from '../product/designTemplates/registry';
import type { DesignBlockContent, DetailContentBlock } from '../../types/product';

/**
 * 상품 편집 「상세 정보」 탭 — 지역 루트 고르기(4차 요청 3번 패널). 여러 개를 고르면 고른 순서대로 이어진다(중앙 + 고비 결합).
 * 상세 블록 `{ type: 'route', content: { ids } }` 하나로 저장. 루트 섹션이 있는 시안(은하수 3박4일 · 고비 공통)이 있으면 그 시안의 「03 루트」 자리에, 없으면 상세페이지 맨 위.
 * 루트 만들기 · 고치기는 「일차 장면 관리」 › 지역 루트 탭.
 */
export function RoutePicker({ blocks, onChange }: { blocks: DetailContentBlock[]; onChange: (blocks: DetailContentBlock[]) => void }) {
    useRoutes(true);
    const ids = routeIdsOf(blocks);
    const [open, setOpen] = useState(false);
    const [peek, setPeek] = useState<RouteBlock | null>(null);

    const write = (next: string[]) => {
        const rest = blocks.filter((b) => b.type !== 'route');
        if (!next.length) { onChange(rest); return; }
        const old = blocks.find((b) => b.type === 'route');
        // 맨 앞에 둔다 — 시안이 없는 상품은 상세페이지 맨 위에 나옴
        onChange([{ id: old?.id ?? `block-${Date.now()}-route`, type: 'route', content: { ids: next } }, ...rest]);
    };
    const move = (i: number, by: number) => {
        const j = i + by;
        if (j < 0 || j >= ids.length) return;
        const next = [...ids];
        [next[i], next[j]] = [next[j], next[i]];
        write(next);
    };

    const host = blocks.find((b) => b.type === 'design' && getDesignTemplate((b.content as DesignBlockContent)?.templateId ?? '')?.routePanel);
    const where = host ? '시안의 「루트」 자리(시안 루트 대신)' : '상세페이지 맨 위';
    const list = pickableRoutes();

    return (
        <section className="edit-sec">
            <div className="edit-sec-head">
                <MapIcon size={18} strokeWidth={1.5} style={{ color: 'var(--mw-gray-600)' }} />
                <h4>지역 루트</h4>
                <span className="muted">지도 · 경유지 · 지역 소개. 여러 개를 고르면 차례로 이어집니다</span>
            </div>
            {ids.length === 0 ? (
                <div className="cell-muted" style={{ fontSize: 13, lineHeight: 1.7 }}>
                    고른 루트가 없습니다.
                    {host && getDesignTemplate((host.content as DesignBlockContent)?.templateId ?? '')?.autoRoute
                        ? ' 「일정」 탭의 일차로 루트를 만듭니다 — 일차마다 「N日目」 · 일차 제목 · 이동 시간 · 「요약」(비우면 장면의 기본 설명), 지도는 장면 · 일차 제목의 지명으로 찍습니다(지도에 찍히는 곳이 2곳 미만이면 시안 루트 그대로).'
                        : host ? ' 시안의 루트가 그대로 나옵니다.' : ''}
                </div>
            ) : (
                <div className="stack" style={{ gap: 8 }}>
                    {ids.map((id, i) => {
                        const r = getRoute(id);
                        return (
                            <div key={id} className="row" style={{ gap: 10, alignItems: 'center', padding: 8, borderRadius: 8, border: '1px solid var(--mw-line)', background: 'var(--mw-surface)' }}>
                                <span style={{ position: 'relative', flex: 'none', width: 64, height: 44, borderRadius: 6, overflow: 'hidden', background: 'var(--mw-gray-100)' }}>
                                    <SceneThumb src={r?.photo || r?.mapImage} width={140} />
                                </span>
                                <span style={{ flex: 1, minWidth: 0 }}>
                                    <span style={{ display: 'block', fontSize: 14, fontWeight: 700, color: 'var(--mw-ink)' }}>{i + 1}. {r ? r.name : '지워진 루트'}</span>
                                    <span style={{ display: 'block', fontSize: 12, color: 'var(--mw-muted)' }}>{r ? `${r.group} · ${r.stops.map((s) => s.name).filter(Boolean).join(' → ')}` : '고객 화면에 나오지 않습니다 — 빼 주세요'}</span>
                                </span>
                                {r && <Button size="sm" variant="link" iconOnly aria-label="고객 화면 보기" icon={<Eye size={16} strokeWidth={1.5} />} onClick={() => setPeek(r)} />}
                                <Button size="sm" variant="link" iconOnly aria-label="위로" icon={<ArrowUp size={16} strokeWidth={1.5} />} disabled={i === 0} onClick={() => move(i, -1)} />
                                <Button size="sm" variant="link" iconOnly aria-label="아래로" icon={<ArrowDown size={16} strokeWidth={1.5} />} disabled={i === ids.length - 1} onClick={() => move(i, 1)} />
                                <Button size="sm" variant="link" iconOnly aria-label="빼기" icon={<X size={16} strokeWidth={1.5} />} onClick={() => write(ids.filter((x) => x !== id))} />
                            </div>
                        );
                    })}
                    <div className="cell-muted" style={{ fontSize: 12.5 }}>고객 화면: {where}</div>
                </div>
            )}
            <div style={{ marginTop: 10 }}>
                <Button size="sm" icon={<Plus size={14} strokeWidth={1.5} />} onClick={() => setOpen(true)}>루트 고르기</Button>
            </div>

            {open && (
                <Modal open onClose={() => setOpen(false)} title="지역 루트 고르기" size="lg">
                    <div className="cell-muted" style={{ fontSize: 12.5, marginBottom: 12 }}>누르면 넣거나 뺍니다. 새 루트는 「일차 장면 관리」 › 지역 루트 탭에서 만듭니다.</div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12 }}>
                        {list.map((r) => {
                            const on = ids.includes(r.id);
                            return (
                                <div key={r.id} style={{ display: 'flex', flexDirection: 'column', border: `1px solid ${on ? 'var(--mw-ink)' : 'var(--mw-line)'}`, borderRadius: 8, overflow: 'hidden', background: 'var(--mw-surface)' }}>
                                    <button type="button" onClick={() => write(on ? ids.filter((x) => x !== r.id) : [...ids, r.id])} aria-pressed={on} style={{ display: 'flex', flexDirection: 'column', textAlign: 'left', padding: 0, border: 0, background: 'none', cursor: 'pointer' }}>
                                        <span style={{ position: 'relative', display: 'block', width: '100%', aspectRatio: '16 / 9', background: 'var(--mw-gray-100)' }}>
                                            <SceneThumb src={r.photo || r.mapImage} width={480} />
                                        </span>
                                        <span style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '10px 12px 6px' }}>
                                            <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--mw-ink)' }}>{r.name}</span>
                                            <span style={{ fontSize: 12, color: 'var(--mw-muted)' }}>{r.group} · {r.stops.map((s) => s.name).filter(Boolean).join(' → ')}</span>
                                            {on && <span><Badge tone="confirmed"><Check size={13} strokeWidth={2} style={{ marginRight: 4, verticalAlign: '-2px' }} />{ids.indexOf(r.id) + 1}번째로 넣음</Badge></span>}
                                        </span>
                                    </button>
                                    <div style={{ padding: '0 12px 10px' }}>
                                        <Button size="sm" variant="link" icon={<Eye size={14} strokeWidth={1.5} />} onClick={() => setPeek(r)}>고객 화면 보기</Button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </Modal>
            )}
            {peek && (
                <Modal open onClose={() => setPeek(null)} title={peek.name} size="sm">
                    <div style={{ margin: '0 -20px' }}>
                        <ScaledDesign canvasWidth={430}>
                            <RouteCanvas route={peek} variant="mobile" />
                        </ScaledDesign>
                    </div>
                </Modal>
            )}
        </section>
    );
}
