import { SEED } from '../../design-system';

/** One group tab on the 旅行企画展 list: Seed tab look (gray600 → gray900, 2px gray900 underline). */
export function PromoTab({ label, on, onSelect, height, fontSize }: { label: string; on: boolean; onSelect: () => void; height: number; fontSize: number }) {
    return (
        <button
            type="button"
            role="tab"
            aria-selected={on}
            onClick={onSelect}
            style={{
                flexShrink: 0, height, padding: '0 2px', border: 0, borderBottom: `2px solid ${on ? SEED.color.gray900 : 'transparent'}`, background: 'transparent',
                fontFamily: 'inherit', fontSize, fontWeight: 700, color: on ? SEED.color.gray900 : SEED.color.gray600, cursor: 'pointer', whiteSpace: 'nowrap',
            }}
        >
            {label}
        </button>
    );
}
