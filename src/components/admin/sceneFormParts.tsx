import React, { useRef } from 'react';
import { ImagePlus } from 'lucide-react';
import { Button } from './ui';
import { productImageUrl } from '../../utils/productImage';

/** 「일차 장면 관리」 · 「지역 루트」 편집칸이 같이 쓰는 입력 부품 */

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <fieldset className="stack" style={{ gap: 12, margin: 0, padding: 0, border: 0, minWidth: 0 }}>
            <legend style={{ fontSize: 14, fontWeight: 700, color: 'var(--mw-ink)', marginBottom: 12, padding: 0 }}>{title}</legend>
            {children}
        </fieldset>
    );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
    return (
        <label className="field" style={{ display: 'block', marginBottom: 0 }}>
            <span style={{ display: 'block', fontSize: 13, fontWeight: 700, color: 'var(--mw-gray-700)', marginBottom: 6 }}>{label}</span>
            {children}
            {hint && <span className="field-hint">{hint}</span>}
        </label>
    );
}

export function PhotoInput({ label, src, busy, compact = false, onFile, onClear }: { label?: string; src: string; busy: boolean; compact?: boolean; onFile: (f: File | undefined) => void; onClear: () => void }) {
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
