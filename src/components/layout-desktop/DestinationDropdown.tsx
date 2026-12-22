import { useEffect, useId, useRef, useState } from 'react';
import { DESTINATION_NAV, SI } from '../common-shell/seed';
import { SIcon } from '../common-shell/ShellIcons';
import { SEED } from '../../design-system';

/** PC 메뉴 줄의 「目的地別ツアー」 펼침 메뉴. 마우스를 올리거나, 누르거나, 키보드(Enter · Esc)로 연다. */
export function DestinationDropdown({ path, go }: { path: string; go: (to: string) => void }) {
    // hover = 마우스가 올라가 있는 동안만, pinned = 눌러서 연 상태(다시 누를 때까지)
    const [open, setOpen] = useState<false | 'hover' | 'pinned'>(false);
    const boxRef = useRef<HTMLDivElement>(null);
    const btnRef = useRef<HTMLButtonElement>(null);
    const panelId = useId();
    const current = DESTINATION_NAV.match(path);

    useEffect(() => {
        if (!open) return;
        const onDown = (e: PointerEvent) => {
            if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return;
            if (boxRef.current?.contains(document.activeElement)) btnRef.current?.focus();
            setOpen(false);
        };
        document.addEventListener('pointerdown', onDown);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('pointerdown', onDown);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    const pick = (to: string) => {
        setOpen(false);
        go(to);
    };

    return (
        <div
            ref={boxRef}
            style={{ position: 'relative' }}
            onPointerEnter={(e) => { if (e.pointerType !== 'touch') setOpen((v) => v || 'hover'); }}
            onPointerLeave={(e) => { if (e.pointerType !== 'touch') setOpen((v) => (v === 'hover' ? false : v)); }}
            onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false); }}
        >
            <button
                ref={btnRef}
                type="button"
                className="sh-gnb"
                aria-expanded={!!open}
                aria-controls={panelId}
                aria-current={current ? 'page' : undefined}
                onClick={() => setOpen((v) => (v === 'pinned' ? false : 'pinned'))}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 4, height: 56, padding: 0, borderTop: 0, borderLeft: 0, borderRight: 0, background: 'transparent', color: SEED.color.gray900, fontFamily: 'inherit', fontSize: 16, fontWeight: 700, boxSizing: 'border-box', whiteSpace: 'nowrap', cursor: 'pointer' }}
            >
                {DESTINATION_NAV.label}
                <SIcon d={open ? SI.chevronUp : SI.chevronDown} size={16} width={2} />
            </button>
            {open && (
                <div id={panelId} style={{ position: 'absolute', left: '50%', top: '100%', transform: 'translateX(-50%)', zIndex: 60, paddingTop: 8 }}>
                    <div style={{ position: 'relative', width: 232, padding: '12px 0', boxSizing: 'border-box', background: SEED.color.gray00, border: `1px solid ${SEED.color.gray200}`, borderRadius: SEED.radius.medium, boxShadow: '0 8px 24px rgba(0,0,0,0.12)' }}>
                        <span aria-hidden="true" style={{ position: 'absolute', left: '50%', top: -7, width: 12, height: 12, marginLeft: -6, transform: 'rotate(45deg)', background: SEED.color.gray00, borderLeft: `1px solid ${SEED.color.gray200}`, borderTop: `1px solid ${SEED.color.gray200}` }} />
                        {[...DESTINATION_NAV.items, DESTINATION_NAV.all].map((d) => (
                            <a
                                key={d.path}
                                href={d.path}
                                className="sh-dd-link"
                                aria-current={d.path === path && d !== DESTINATION_NAV.all ? 'page' : undefined}
                                onClick={(e) => { e.preventDefault(); pick(d.path); }}
                            >
                                {d.label}
                            </a>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
