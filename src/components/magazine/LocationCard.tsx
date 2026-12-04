import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SI } from '../common-shell/seed';
import { SIcon } from '../common-shell/ShellIcons';
import { BoxButton, BoxButtonLink, SEED } from '../../design-system';

export interface LocationInfo {
    name?: string;
    address?: string;
    phone?: string;
    website?: string;
    hours?: string;       // raw multiline text from admin
    mapEmbedUrl?: string; // already-sanitized Google Maps embed URL (server side)
    mapQuery?: string;    // address or "lat,lng" for directions URL
}

interface LocationCardProps {
    location: LocationInfo;
}

// Hover only on devices that can hover (Seed rule).
const LOC_CSS = `@media (hover: hover) { .mw-loc .mw-loc-link:hover { color: ${SEED.color.mint700}; } .mw-loc .mw-loc-under:hover { text-decoration: underline; } }`;

// — helpers —

const buildDirectionsUrl = (loc: LocationInfo): string => {
    const q = (loc.mapQuery || loc.address || loc.name || '').trim();
    if (!q) return 'https://www.google.com/maps';
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`;
};

const buildPlaceViewUrl = (loc: LocationInfo): string => {
    const q = (loc.mapQuery || loc.address || loc.name || '').trim();
    if (!q) return 'https://www.google.com/maps';
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
};

// Extract iframe src from raw HTML, or pass through a URL.
const resolveEmbedSrc = (raw?: string): string | null => {
    if (!raw) return null;
    const v = raw.trim();
    if (!v) return null;
    const m = v.match(/src=["']([^"']+)["']/i);
    const url = m ? m[1] : v;
    if (!/^https?:\/\//i.test(url)) return null;
    return url;
};

// Parse multi-line "label: hours" text into structured rows.
const parseHours = (raw?: string): Array<{ label: string; value: string }> => {
    if (!raw) return [];
    return raw
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
            const i = line.indexOf(':');
            if (i === -1) return { label: '', value: line };
            return { label: line.slice(0, i).trim(), value: line.slice(i + 1).trim() };
        });
};

const findTodayRow = (rows: Array<{ label: string; value: string }>): number => {
    if (rows.length === 0) return -1;
    const day = new Date().getDay();
    const labels: Record<number, string[]> = {
        0: ['日', 'Sun', '일'],
        1: ['月', 'Mon', '월'],
        2: ['火', 'Tue', '화'],
        3: ['水', 'Wed', '수'],
        4: ['木', 'Thu', '목'],
        5: ['金', 'Fri', '금'],
        6: ['土', 'Sat', '토'],
    };
    const cand = labels[day] || [];
    for (let i = 0; i < rows.length; i++) {
        const lbl = rows[i].label;
        if (!lbl) continue;
        if (cand.some((c) => lbl.startsWith(c))) return i;
    }
    return -1;
};

export const LocationCard: React.FC<LocationCardProps> = ({ location }) => {
    const { t } = useTranslation();
    const [copied, setCopied] = useState(false);
    const [hoursOpen, setHoursOpen] = useState(false);

    const embedSrc = useMemo(() => resolveEmbedSrc(location.mapEmbedUrl), [location.mapEmbedUrl]);
    const directionsUrl = useMemo(() => buildDirectionsUrl(location), [location]);
    const placeViewUrl = useMemo(() => buildPlaceViewUrl(location), [location]);
    const hoursRows = useMemo(() => parseHours(location.hours), [location.hours]);
    const todayIdx = useMemo(() => findTodayRow(hoursRows), [hoursRows]);
    const todayRow = todayIdx >= 0 ? hoursRows[todayIdx] : null;

    const hasAny = !!(
        location.name ||
        location.address ||
        location.phone ||
        location.website ||
        embedSrc ||
        location.hours
    );
    if (!hasAny) return null;

    const handleCopyAddress = async () => {
        const text = location.address || location.name || '';
        if (!text) return;
        try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        } catch {
            // Silently fail
        }
    };

    const C = SEED.color;
    const rowLabel: React.CSSProperties = { fontSize: 12.5, fontWeight: 700, color: C.gray500 };
    const rowValue: React.CSSProperties = { fontSize: 13.5, color: C.gray900, lineHeight: 1.7, overflowWrap: 'anywhere' };
    const row: React.CSSProperties = { display: 'grid', gridTemplateColumns: '44px 1fr', alignItems: 'start', gap: 8 };

    return (
        <section className="not-prose mw-loc" style={{ margin: '28px 0', fontFamily: SEED.font }}>
            <style>{LOC_CSS}</style>
            {/* Section header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 12 }}>
                <SIcon d={SI.mapPin} size={20} width={1.8} style={{ color: C.mint700 }} />
                <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: C.gray900 }}>
                    {location.name || t('magazine.location.title', { defaultValue: '位置' })}
                </h3>
            </div>

            {/* Map */}
            {embedSrc && (
                <div style={{ position: 'relative', width: '100%', aspectRatio: '16 / 11', borderRadius: SEED.radius.medium, overflow: 'hidden', border: `1px solid ${C.gray200}` }}>
                    <iframe
                        src={embedSrc}
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                        allowFullScreen
                        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
                        title={location.name || 'map'}
                    />
                </div>
            )}

            {/* Info box (gray50, label/value rows) */}
            {(location.address || location.phone || location.website) && (
                <div style={{ marginTop: 16, borderRadius: SEED.radius.medium, background: C.gray50, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {location.address && (
                        <div style={row}>
                            <span style={{ ...rowLabel, paddingTop: 2 }}>{t('magazine.location.address', { defaultValue: '住所' })}</span>
                            <span style={rowValue}>{location.address}</span>
                        </div>
                    )}
                    {location.phone && (
                        <div style={{ ...row, alignItems: 'center' }}>
                            <span style={rowLabel}>{t('magazine.location.phone', { defaultValue: '電話' })}</span>
                            <a href={`tel:${location.phone.replace(/\s/g, '')}`} className="mw-loc-link" style={{ ...rowValue, textDecoration: 'none', fontVariantNumeric: 'tabular-nums' }}>
                                {location.phone}
                            </a>
                        </div>
                    )}
                    {location.website && (
                        <div style={{ ...row, alignItems: 'center' }}>
                            <span style={rowLabel}>{t('magazine.location.website', { defaultValue: 'ホーム' })}</span>
                            <a
                                href={location.website}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mw-loc-under"
                                style={{ fontSize: 13.5, fontWeight: 700, color: C.mint700, textDecoration: 'none', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                            >
                                {location.website.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                            </a>
                        </div>
                    )}
                </div>
            )}

            {/* Action buttons */}
            <div style={{ marginTop: 12, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <BoxButton
                    variant="outlined"
                    size="large"
                    onClick={handleCopyAddress}
                    disabled={!location.address && !location.name}
                    prefix={<SIcon d={copied ? SI.check : SI.copy} size={18} width={1.8} />}
                >
                    {copied
                        ? t('magazine.location.copied', { defaultValue: 'コピー済み' })
                        : t('magazine.location.copy_address', { defaultValue: '住所をコピー' })}
                </BoxButton>
                <BoxButtonLink
                    href={directionsUrl}
                    target="_blank"
                    size="large"
                    prefix={<SIcon d={SI.navigate} size={18} width={1.8} />}
                >
                    {t('magazine.location.directions', { defaultValue: '経路を見る' })}
                </BoxButtonLink>
            </div>

            {/* Hours (collapsible, today's hours always visible as preview) */}
            {hoursRows.length > 0 && (
                <div style={{ marginTop: 20, borderTop: `1px solid ${C.gray200}`, paddingTop: 16 }}>
                    <button
                        type="button"
                        onClick={() => setHoursOpen(!hoursOpen)}
                        aria-expanded={hoursOpen}
                        style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', textAlign: 'left', border: 'none', background: 'transparent', padding: 0, cursor: 'pointer', fontFamily: 'inherit' }}
                    >
                        <h4 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: C.gray900 }}>
                            {t('magazine.location.hours_title', { defaultValue: '営業時間 · 休業日' })}
                        </h4>
                        <SIcon d={SI.chevronDown} size={20} width={1.8} style={{ color: C.gray500, transition: 'transform .2s', transform: hoursOpen ? 'rotate(180deg)' : 'none' }} />
                    </button>

                    {/* Today's hours preview (always visible) */}
                    {todayRow && (
                        <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}>
                            <span style={{ color: C.mint700, fontWeight: 700 }}>{t('magazine.location.today', { defaultValue: '本日' })}</span>
                            <span style={{ color: C.gray700, fontVariantNumeric: 'tabular-nums' }}>{todayRow.value}</span>
                        </div>
                    )}

                    {/* Full week list when expanded */}
                    {hoursOpen && (
                        <div style={{ marginTop: 12, display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 24, rowGap: 8, fontSize: 13.5, fontVariantNumeric: 'tabular-nums' }}>
                            {hoursRows.map((r, i) => {
                                const isToday = i === todayIdx;
                                return (
                                    <React.Fragment key={i}>
                                        <div style={{ color: isToday ? C.mint700 : C.gray500, fontWeight: isToday ? 700 : 400 }}>{r.label}</div>
                                        <div style={{ color: isToday ? C.gray900 : C.gray700, fontWeight: isToday ? 700 : 400 }}>{r.value}</div>
                                    </React.Fragment>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* Optional: open in Maps app */}
            {!embedSrc && (location.address || location.name) && (
                <a
                    href={placeViewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mw-loc-under"
                    style={{ marginTop: 12, display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12.5, fontWeight: 700, color: C.mint700, textDecoration: 'none' }}
                >
                    {t('magazine.location.open_in_maps', { defaultValue: 'Google マップで開く' })}
                    <SIcon d={SI.external} size={14} width={1.8} />
                </a>
            )}
        </section>
    );
};
