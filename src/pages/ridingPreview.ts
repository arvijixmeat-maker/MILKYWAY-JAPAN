import type { DayInfoContent, DetailContentBlock, TimelineContent } from '../types/product';

/**
 * 미리보기 전용 — 승마 상품(prod-1775007433482)은 상세가 긴 이미지로 저장돼 있어 새 공통 디자인을 보려면 운영 DB 를 바꿔야 한다.
 * 오너 확인 전에 화면만 볼 수 있게 미리보기 주소(*.pages.dev)에서만 바뀐 뒤의 값을 끼운다. 공개할 때 이 파일을 지우고 같은 내용을 DB 에 넣을 것.
 */
const ID = 'prod-1775007433482';
const DAYS: Partial<DayInfoContent>[] = [
    {},
    { title: 'テレルジ国立公園', dayDate: '', description: 'テレルジ国立公園の乗馬場で練習から始め、川沿いの道を通って大草原へ。亀石とアリヤバル寺院も巡ります。' },
    { title: 'トゥブ・アイマク', description: '野花の咲く草原や林道、川を渡りながら、22kmの乗馬トレッキングを楽しみます。' },
    { title: 'トゥブ・アイマク → ウランバートル' },
    {},
];
export function ridingPreview<T extends { id: string; detailBlocks?: DetailContentBlock[]; itineraryBlocks?: DetailContentBlock[] }>(p: T): T {
    if (p.id !== ID || !window.location.hostname.endsWith('.pages.dev')) return p;
    let day = -1;
    const itineraryBlocks = (p.itineraryBlocks ?? []).map((b) => {
        if (b.type === 'dayInfo') {
            day += 1;
            const c = b.content as DayInfoContent;
            const meals = day === 4 ? { ...c.meals, breakfast: 'ホテル食' } : c.meals;
            return { ...b, content: { ...c, ...DAYS[day], meals } as DayInfoContent };
        }
        if (b.type !== 'timeline') return b;
        const c = b.content as TimelineContent;
        const title = (c.title ?? '').replace('完비', '完備').replace('トゥブ・アイマクへ移動 [乗馬場', 'トゥブ・アイマクの乗馬場へ移動').replace('朝食（ゲルキャンプでの食事）後、国際空港へ移動', '朝食（ホテル食）後、国際空港へ移動');
        return { ...b, content: { ...c, title, description: (c.description ?? '').replace('堪능', '堪能').replace(/\*\*/g, '') } };
    });
    return { ...p, itineraryBlocks, detailBlocks: [{ id: 'block-riding-design', type: 'design', content: { templateId: 'riding-signature', values: {} } }] };
}
