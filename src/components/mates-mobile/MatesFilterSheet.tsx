import { BottomSheet, BoxButton, ChipToggleButton, SEED } from '../../design-system';
import type { MateFilterGroup, MateFilterKey } from './useMatesList';

interface Props {
    groups: MateFilterGroup[];
    has: (k: MateFilterKey, v: string) => boolean;
    toggle: (k: MateFilterKey, v: string) => void;
    activeCount: number;
    /** Posts matching the current conditions (shown on the confirm button). */
    resultCount: number;
    onReset: () => void;
    onClose: () => void;
}

/** Bottom sheet with the five filter groups. Mounted only while open. */
export function MatesFilterSheet({ groups, has, toggle, activeCount, resultCount, onReset, onClose }: Props) {
    const found = resultCount > 0;
    return (
        <BottomSheet
            open
            tall
            onClose={onClose}
            title="絞り込み"
            description={activeCount > 0 ? `${activeCount}件の条件` : undefined}
            footer={
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 8, width: '100%' }}>
                    <BoxButton size="large" variant="tertiary" onClick={onReset}>リセット</BoxButton>
                    <BoxButton size="large" variant={found ? 'primary' : 'tertiary'} onClick={onClose} style={{ whiteSpace: 'nowrap' }}>
                        {found ? `${resultCount}件の募集を表示` : '該当する募集がありません'}
                    </BoxButton>
                </div>
            }
        >
            {groups.map((g, i) => (
                <div key={g.key} style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '16px 0', borderTop: i ? `1px solid ${SEED.color.gray100}` : 0 }}>
                    <span style={{ fontSize: 14, fontWeight: 700, color: SEED.color.gray900 }}>{g.title}</span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {g.opts.map(([v, label]) => (
                            <ChipToggleButton key={v} size="small" selected={has(g.key, v)} onSelectedChange={() => toggle(g.key, v)}>
                                {label}
                            </ChipToggleButton>
                        ))}
                    </div>
                </div>
            ))}
        </BottomSheet>
    );
}
