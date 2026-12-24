/**
 * 미리보기 전용 — 병합 전에 이 파일과 부르는 곳을 지운다.
 * 강토가 알려 준 지역별 숙소(2026-12-24)를 홉스굴 상품의 소개 글 · 일정표에 덮어 보여 준다. DB 는 그대로다.
 * 공개할 때는 이 함수가 만든 값을 그대로 DB(products.description · itinerary_blocks)에 저장한다.
 */
const FULL = ['prod-1797916000001', 'prod-1797916000003'];
const LOCAL = [5, 6, 7, 8, 9].map((n) => `prod-179791600000${n}`);
/** 오랑터거에 오르는 날 밤이 통나무집으로 적힌 상품 — 강토: 볼간만 통나무집, 오랑터거는 일반 게르 */
const URAN = LOCAL.slice(3);
const LAKE = '高級ゲルまたは木造ロッジ';

const DESCRIPTION: [string, string][] = [
    ['宿泊は4つ星ホテルと', '宿泊は3〜4つ星ホテルと'],
    ['宿泊は一般ゲルと丸太ロッジ、テント泊、最後', `宿泊はフブスグル湖が${LAKE}、ほかの地域は一般ゲルと丸太ロッジ、テント、最後`],
    ['宿泊は一般ゲルと丸太ロッジ、最後', `宿泊はフブスグル湖が${LAKE}、ほかの地域は一般ゲルと丸太ロッジ、最後`],
    ['宿泊は一般ゲル、最後', `宿泊はフブスグル湖が${LAKE}、ほかの地域は一般ゲル、最後`],
];

interface Block { type?: string; content?: Record<string, unknown> }

function lodging(blocks: Block[], local: boolean, uran: boolean): Block[] {
    let lake = false;
    let ger = false;
    return blocks.map((b) => {
        const c = b.content;
        if (!c) return b;
        if (b.type === 'dayInfo') {
            const sub = String(c.accommodationSubtitle ?? '');
            lake = local && sub.startsWith('フブスグル湖');
            ger = uran && String(c.title ?? '').startsWith('オラン・トゴー');
            if (ger) {
                return { ...b, content: { ...c,
                    accommodation: '一般ゲル',
                    accommodationSubtitle: '一般ゲル（旅行者キャンプ）',
                    accommodationDescription: '旅行者キャンプの一般的なゲルです。ご一行だけで4名1室をご利用いただき、シャワー・トイレはキャンプの共用施設をご利用いただきます。',
                    accommodationAmenities: ['キャンプの共用シャワーを利用'],
                    accommodationImages: ['/api/images/hotels/1785911953632_uv51987wu.webp'],
                } };
            }
            if (lake) {
                return { ...b, content: { ...c,
                    accommodation: LAKE,
                    accommodationSubtitle: `フブスグル湖 ${LAKE}`,
                    accommodationDescription: 'シャワーと洋式トイレを備えた高級ゲル、または木造ロッジにご宿泊いただきます。ご一行だけで、4名1室でゆったりお過ごしいただけます。',
                    accommodationAmenities: ['シャワー・充電可能'],
                    accommodationImages: ['/api/images/designs/central/b0a95fa2-8a57df02.webp'],
                } };
            }
            if (!local && sub.startsWith('エルデネト')) {
                return { ...b, content: { ...c, accommodation: '3つ星ホテル', accommodationSubtitle: 'エルデネト 3つ星ホテル' } };
            }
            return b;
        }
        if (ger && b.type === 'timeline' && typeof c.title === 'string' && c.title.includes('ロッジ泊')) {
            return { ...b, content: { ...c, title: c.title.replace('ロッジ泊', 'ゲル泊') } };
        }
        if (lake && b.type === 'timeline' && typeof c.title === 'string') {
            const title = c.title.replace('ゲルにチェックイン', '宿にチェックイン').replace(/星空を眺めながらゲル泊|星空観賞・ゲル泊/, '星空観賞・宿泊');
            return title === c.title ? b : { ...b, content: { ...c, title } };
        }
        return b;
    });
}

export function previewLodging<T extends object>(row: T): T {
    const r = row as Record<string, unknown>;
    const id = String(r.id ?? '');
    const local = LOCAL.includes(id);
    if (!local && !FULL.includes(id)) return row;
    const out: Record<string, unknown> = { ...r };
    if (typeof r.description === 'string') {
        const hit = DESCRIPTION.find(([from]) => (r.description as string).includes(from));
        if (hit) out.description = r.description.replace(hit[0], hit[1]);
    }
    if (typeof r.itinerary_blocks === 'string') {
        try { out.itinerary_blocks = JSON.stringify(lodging(JSON.parse(r.itinerary_blocks), local, URAN.includes(id))); } catch { /* 일정표가 깨져 있으면 그대로 */ }
    }
    return out as T;
}
