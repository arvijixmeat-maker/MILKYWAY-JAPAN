// 미리보기 전용 — 공개 전에 지운다(운영은 DB 의 대표 사진 칸을 바꾼다).
const COVER: Record<string, string> = {
    'prod-1783405016600': 'trek-rider', 'prod-1771904050522': 'milkyway-ger', 'prod-1772687629599': 'camel-dunes',
    'prod-1773292439567': 'yak-camp', 'prod-1774837755080': 'ger-valley', 'prod-1775007433482': 'horse-fence',
};
export function previewCover<T>(row: T): T {
    const r = row as Record<string, unknown> | null;
    const name = r && COVER[String(r.id)];
    if (!r || !name) return row;
    const src = `/img/covers-pv/${name}.webp`;
    const swap = (v: unknown) => { try { const a = JSON.parse(String(v)); return JSON.stringify([src, ...a.slice(1)]); } catch { return JSON.stringify([src]); } };
    return { ...r, thumbnail: src, main_images: swap(r.main_images), images: swap(r.images) } as T;
}
