/**
 * 미리보기 전용 — 병합 전에 이 파일과 부르는 곳을 지운다.
 * 강토가 알려 준 지역별 숙소(2026-12-24)를 홉스굴 상품의 소개 글 · 일정표에 덮어 보여 준다. DB 는 그대로다.
 * 공개할 때는 이 함수가 만든 값을 그대로 DB(products.description · itinerary_blocks)에 저장한다.
 */
const FULL = ['prod-1797916000001', 'prod-1797916000003'];
const VALUE = ['prod-1797916000002', 'prod-1797916000004'];

/** 차탕족(순록 유목민) 방문은 홉스굴 일정에만, 포함(강토, 2026-12-24) — 돌아오는 날에 적혀 있던 줄을 뺀다 */
const TSAATAN = 'ツァータンの暮らし体験';

interface Block { id?: string; type?: string; content?: Record<string, unknown> }

function lodging(blocks: Block[], full: boolean): Block[] {
    return blocks.flatMap((b): Block | Block[] => {
        const c = b.content;
        if (!c) return b;
        if (b.type === 'timeline' && String(c.title ?? '').startsWith(TSAATAN)) return [];
        // 에르데네트는 2.5~3성급 호텔(강토, 2026-12-24)
        if (full && b.type === 'dayInfo' && String(c.accommodationSubtitle ?? '').startsWith('エルデネト')) {
            return { ...b, content: { ...c, accommodation: '3つ星ホテル', accommodationSubtitle: 'エルデネト 3つ星ホテル' } };
        }
        return b;
    });
}

/** 일정표 안에서 서로 어긋난 칸(2026-12-24) — 상품 → 일차 → 고칠 값 */
const DAY_FIX: Record<string, Record<string, { moveTime?: string; meals?: Record<string, string> }>> = {
    // 미니고비 → 테를지에 울란바토르에서 가는 시간(約1時間30分)이 적혀 있었다. 맞는 시간을 모르니 비운다
    'prod-1772687629599': { '4日目': { moveTime: '' } },
    // 타임라인(저녁 ホルホグ · 마지막 날 아침 ホテル食)과 같게
    'prod-1783405016600': { '2日目': { meals: { dinner: 'ホルホグ' } }, '4日目': { meals: { breakfast: 'ホテル食' } } },
};

function dayFixes(id: string, r: Record<string, unknown>): Record<string, unknown> {
    const out = { ...r };
    // 소개 글 맨 앞에 남은 「# 」
    if (id === 'prod-1780986540559' && typeof r.description === 'string') out.description = r.description.replace(/^# /, '');
    // 일정에 없는 삼겹살
    if (id === 'prod-1779090515350' && typeof r.description === 'string') out.description = r.description.replace(' #サムギョプサル', '');
    const fix = DAY_FIX[id];
    if (fix && typeof r.itinerary_blocks === 'string') {
        try {
            out.itinerary_blocks = JSON.stringify((JSON.parse(r.itinerary_blocks) as Block[]).map((b) => {
                const f = b.type === 'dayInfo' ? fix[String(b.content?.dayLabel ?? '')] : undefined;
                return f ? { ...b, content: { ...b.content, ...f, meals: { ...(b.content?.meals as object), ...f.meals } } } : b;
            }));
        } catch { /* 일정표가 깨져 있으면 그대로 */ }
    }
    return out;
}

/** 가이드 요리는 하지 않는다 — 공통 질문의 식사 답에서 그 줄만 뺀다 */
export const previewFaq = <T extends object>(row: T): T => {
    const answer = (row as { answer?: unknown }).answer;
    return typeof answer === 'string' && answer.includes('ガイドが調理する')
        ? { ...row, answer: answer.split('\n').filter((l) => !l.includes('ガイドが調理する')).join('\n') } : row;
};

/** 식사(강토, 2026-12-24) — 샤브샤브는 한 일정에 한 번만. 돌아오는 날 저녁에 있는 상품은 그날만, 나머지는 도착일 저녁(19시까지 도착한 팀, 그 뒤는 햄버거 간단식). 한국 음식은 테를지 날 점심 */
const ARRIVAL = 'しゃぶしゃぶ（19時を過ぎるご到着は軽食）';
const KOREAN = '韓国料理';
const PICKUP = ['prod-1771904050522', 'prod-1772687629599', 'prod-1773292439567', 'prod-1774837755080', 'prod-1779090515350', 'prod-1780986540559',
    'prod-1783405016600', 'prod-1775007433482', ...FULL, ...VALUE];
/** 돌아오는 날 저녁이 샤브샤브라 도착일은 원래대로 サンドイッチ・ハンバーガー 인 상품 */
const SHABU_BACK = ['prod-1775007433482', 'prod-1783405016600', 'prod-1780986540559', 'prod-1797916000003', 'prod-1797916000004'];
/** 테를지 날이 장면(central-terelj)이 아닌 상품의 그 일차 */
const TERELJ_DAY: Record<string, string> = { 'prod-1775007433482': '2日目', 'prod-1783405016600': '3日目' };
const MEAL_INCLUDED: Record<string, [string, string]> = {
    'prod-1780986540559': ['韓国料理／ホルホグ／しゃぶしゃぶ提供', 'ホルホグ／しゃぶしゃぶ提供'], // 테를지 날이 없다
    'prod-1797916000001': ['ホルホグ提供', 'ホルホグ／しゃぶしゃぶ提供'],
    'prod-1797916000002': ['ホルホグ提供', 'ホルホグ／しゃぶしゃぶ提供'],
};

function meals(id: string, blocks: Block[]): Block[] {
    let first = false;
    let terelj = false;
    return blocks.map((b) => {
        const c = b.content;
        if (!c) return b;
        if (b.type === 'dayInfo') {
            const label = String(c.dayLabel ?? '');
            first = label.startsWith('1日目') && !SHABU_BACK.includes(id);
            terelj = c.sceneId === 'central-terelj' || (id in TERELJ_DAY && label.startsWith(TERELJ_DAY[id]));
            if (!c.meals || (!first && !terelj)) return b;
            return { ...b, content: { ...c, meals: { ...(c.meals as object), ...(first ? { dinner: ARRIVAL } : { lunch: KOREAN }) } } };
        }
        if (b.type !== 'timeline' || (!first && !terelj)) return b;
        const title = String(c.title ?? '');
        const text = String(c.description ?? '');
        const next = first
            ? [title.replace('夕食（サンドイッチ・ハンバーガー）', '夕食（しゃぶしゃぶ）※19時を過ぎるご到着はハンバーガーなどの軽食'),
                text.replace('夕方到着のため、簡単にお召し上がりいただけるハンバーガーおよびサンドイッチをご用意しております。',
                    '19時までにご到着の場合、夕食はしゃぶしゃぶです。19時を過ぎるご到着の場合は、簡単にお召し上がりいただけるハンバーガーやサンドイッチをご用意いたします。')]
            : [title.replace('昼食（現地食）', `昼食（${KOREAN}）`).replace(/^キャンプへ戻り、昼食$/, `キャンプへ戻り、昼食（${KOREAN}）`),
                text.replace('到着後は昼食となります。', `到着後は昼食（${KOREAN}）となります。`)];
        return next[0] === title && next[1] === text ? b : { ...b, content: { ...c, title: next[0], description: next[1] } };
    });
}

export function previewLodging<T extends object>(row: T): T {
    const out = lodgingOf(row) as Record<string, unknown>;
    const id = String(out.id ?? '');
    if (!PICKUP.includes(id)) return out as T;
    const next = { ...out };
    const line = MEAL_INCLUDED[id];
    if (line && typeof next.included === 'string') next.included = next.included.replace(line[0], line[1]);
    if (typeof next.itinerary_blocks === 'string') {
        try { next.itinerary_blocks = JSON.stringify(meals(id, JSON.parse(next.itinerary_blocks))); } catch { /* 일정표가 깨져 있으면 그대로 */ }
    }
    return next as T;
}

function lodgingOf<T extends object>(row: T): T {
    const r = row as Record<string, unknown>;
    const id = String(r.id ?? '');
    if (id in DAY_FIX || id === 'prod-1780986540559' || id === 'prod-1779090515350') return dayFixes(id, r) as T;
    const full = FULL.includes(id);
    if (!full && !VALUE.includes(id)) return row;
    const out: Record<string, unknown> = { ...r };
    if (full && typeof r.description === 'string') out.description = r.description.replace('宿泊は4つ星ホテルと', '宿泊は3〜4つ星ホテルと');
    if (typeof r.excluded === 'string' && r.excluded.includes(TSAATAN)) {
        try { out.excluded = JSON.stringify((JSON.parse(r.excluded) as string[]).filter((x) => !x.startsWith(TSAATAN))); } catch { /* 그대로 */ }
    }
    if (typeof r.itinerary_blocks === 'string') {
        try { out.itinerary_blocks = JSON.stringify(lodging(JSON.parse(r.itinerary_blocks), full)); } catch { /* 일정표가 깨져 있으면 그대로 */ }
    }
    return out as T;
}

/** 일차 장면(settings day_scenes) — 에르데네트로 돌아오는 날에서 차탕족 방문을 뺀 것 */
export function previewScenes(value: string): string {
    try {
        const scenes = JSON.parse(value) as Record<string, unknown>[];
        return JSON.stringify(scenes.map((s) => {
            if (s.id !== 'cs-khuvsgul-erdenet-return') return s;
            const d = s.defaults as { lines: string };
            return { ...s,
                intro: String(s.intro).replace('途中でトナカイ遊牧民ツァータンの暮らしにふれ、夜は', '夜は'),
                activities: (s.activities as { label: string }[]).filter((a) => !a.label.startsWith('ツァータン')),
                cards: (s.cards as { title: string }[]).filter((c) => !c.title.includes('ツァータン')),
                defaults: { ...d, lines: d.lines.split('\n').filter((l) => !l.startsWith(TSAATAN)).join('\n') } };
        }));
    } catch { return value; }
}
