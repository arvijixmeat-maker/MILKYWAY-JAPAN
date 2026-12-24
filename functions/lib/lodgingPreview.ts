/**
 * 미리보기 전용 — 병합 전에 이 파일과 부르는 곳을 지운다.
 * 강토가 알려 준 지역별 숙소(2026-12-24)를 홉스굴 상품의 소개 글 · 일정표에 덮어 보여 준다. DB 는 그대로다.
 * 공개할 때는 이 함수가 만든 값을 그대로 DB(products.description · itinerary_blocks)에 저장한다.
 */
const FULL = ['prod-1797916000001', 'prod-1797916000003'];
const VALUE = ['prod-1797916000002', 'prod-1797916000004'];
const LOCAL = [5, 6, 7, 8, 9].map((n) => `prod-179791600000${n}`);
/** 오랑터거 · 부시레이산 밤이 통나무집으로 적힌 상품 — 강토: 볼간만 통나무집, 오랑터거는 일반 게르 */
const URAN = LOCAL.slice(3);
const LAKE = '高級ゲルまたは木造ロッジ';

const DESCRIPTION: [string, string][] = [
    ['宿泊は4つ星ホテルと', '宿泊は3〜4つ星ホテルと'],
    ['宿泊は一般ゲルと丸太ロッジ、テント泊、最後', `宿泊はフブスグル湖が${LAKE}、ほかの地域は一般ゲルと丸太ロッジ、最後`],
    ['宿泊は一般ゲルと丸太ロッジ、最後', `宿泊はフブスグル湖が${LAKE}、ほかの地域は一般ゲルと丸太ロッジ、最後`],
    ['宿泊は一般ゲル、最後', `宿泊はフブスグル湖が${LAKE}、ほかの地域は一般ゲル、最後`],
];

/** 야영과 가이드 요리는 하지 않는다(강토, 2026-12-24). 그날 밤 숙소와 저녁은 강토가 정할 때까지 비워 둔다 */
const OPEN = '確認中';
const SCENE = 'cs-khuvsgul-khoridol-saridag';
const SARIDAG = '国が守るホリドル・サリダグ山脈とアルバスギーン渓谷へ。手つかずの自然の中を歩きます。';

/** 차탕족(순록 유목민) 방문은 홉스굴 일정에만, 포함(강토, 2026-12-24) */
const TSAATAN = 'ツァータンの暮らし体験';
const VISIT = 'トナカイと暮らす遊牧民を訪問';
const REINDEER = LOCAL.slice(1, 3); // 돌아오는 날에 있던 방문을 홉스굴 둘째 날로 옮기는 상품

function reindeer(blocks: Block[], move: boolean): Block[] {
    let scene = '';
    return blocks.flatMap((b): Block | Block[] => {
        const c = b.content;
        if (!c) return b;
        if (b.type === 'dayInfo') {
            scene = String(c.sceneId ?? '');
            if (move && scene === 'cs-khuvsgul-riding-khorkhog') {
                return { ...b, content: { ...c, description: '馬で湖畔の草原へ。午後はトナカイと暮らす遊牧民を訪ねます。夕食はホルホグ、夜はキャンプファイヤーを囲みます。' } };
            }
            if (move && scene === 'cs-khuvsgul-reindeer-train') {
                return { ...b, content: { ...c, sceneId: 'cs-khuvsgul-erdenet-train', description: '湖をあとに、エルデネトへ。夕食のあと、夜行列車でウランバートルを目指します。' } };
            }
            return b;
        }
        if (b.type !== 'timeline') return b;
        const title = String(c.title ?? '');
        if (title.startsWith(TSAATAN)) return [];
        if (move && scene === 'cs-khuvsgul-reindeer-train' && title === VISIT) return [];
        if (move && scene === 'cs-khuvsgul-riding-khorkhog' && title === '湖畔で自由時間') {
            return [{ ...b, id: `${b.id}-visit`, content: { ...c, id: `${c.id}-visit`, title: VISIT } }, b];
        }
        return b;
    });
}

interface Block { id?: string; type?: string; content?: Record<string, unknown> }

function lodging(blocks: Block[], local: boolean, uran: boolean): Block[] {
    let lake = false;
    let ger = false;
    let saridag = false;
    return blocks.flatMap((b): Block | Block[] => {
        const c = b.content;
        if (!c) return b;
        if (b.type === 'dayInfo') {
            const sub = String(c.accommodationSubtitle ?? '');
            lake = local && sub.startsWith('フブスグル湖');
            ger = uran && /^(オラン・トゴー|ブーシーレイ)/.test(String(c.title ?? ''));
            saridag = uran && String(c.title ?? '').startsWith('ホリドル・サリダグ');
            if (saridag) {
                return { ...b, content: { ...c,
                    description: SARIDAG,
                    meals: { ...(c.meals as object), dinner: OPEN },
                    accommodation: OPEN,
                    accommodationSubtitle: `宿泊先 ${OPEN}`,
                    accommodationDescription: '', accommodationAmenities: [], accommodationImages: [],
                } };
            }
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
        if (saridag && b.type === 'timeline' && typeof c.title === 'string') {
            if (c.title === 'テントを設営') return [];
            const title = c.title.replace('夕食（サムギョプサル）・', '夕食・').replace('天の川を眺めながらテント泊', '天の川を眺める');
            return title === c.title ? b : { ...b, content: { ...c, title } };
        }
        if (ger && b.type === 'timeline' && typeof c.title === 'string' && c.title.includes('ロッジ')) {
            return { ...b, content: { ...c, title: c.title.replace('ロッジ', 'ゲル') } };
        }
        if (lake && b.type === 'timeline' && typeof c.title === 'string') {
            const title = c.title.replace('ゲルにチェックイン', '宿にチェックイン').replace(/星空を眺めながらゲル泊|星空観賞・ゲル泊/, '星空観賞・宿泊');
            return title === c.title ? b : { ...b, content: { ...c, title } };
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

/** 식사(강토, 2026-12-24) — 샤브샤브는 울란바토르 도착일 저녁(19시까지 도착한 팀, 그 뒤는 햄버거 간단식), 한국 음식은 테를지 날 점심 */
const ARRIVAL = 'しゃぶしゃぶ（19時を過ぎるご到着は軽食）';
const KOREAN = '韓国料理';
const PICKUP = ['prod-1771904050522', 'prod-1772687629599', 'prod-1773292439567', 'prod-1774837755080', 'prod-1779090515350', 'prod-1780986540559',
    'prod-1783405016600', 'prod-1775007433482', ...FULL, ...VALUE];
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
            first = label.startsWith('1日目');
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
    if (id in DAY_FIX || id === 'prod-1780986540559') return dayFixes(id, r) as T;
    const local = LOCAL.includes(id);
    const full = FULL.includes(id);
    if (!local && !full && !VALUE.includes(id)) return row;
    const out: Record<string, unknown> = { ...r };
    if (!VALUE.includes(id) && typeof r.description === 'string') {
        const hit = DESCRIPTION.find(([from]) => (r.description as string).includes(from));
        if (hit) out.description = r.description.replace(hit[0], hit[1]);
    }
    if (typeof r.included === 'string' && r.included.includes('テント泊')) {
        try { out.included = JSON.stringify((JSON.parse(r.included) as string[]).filter((x) => !x.includes('テント泊'))); } catch { /* 그대로 */ }
    }
    if (typeof r.excluded === 'string' && r.excluded.includes(TSAATAN)) {
        try { out.excluded = JSON.stringify((JSON.parse(r.excluded) as string[]).filter((x) => !x.startsWith(TSAATAN))); } catch { /* 그대로 */ }
    }
    if (typeof r.itinerary_blocks === 'string') {
        try {
            const blocks = reindeer(JSON.parse(r.itinerary_blocks), REINDEER.includes(id));
            out.itinerary_blocks = JSON.stringify(VALUE.includes(id) ? blocks : lodging(blocks, local, URAN.includes(id)));
        } catch { /* 일정표가 깨져 있으면 그대로 */ }
    }
    return out as T;
}

/** 일차 장면(settings day_scenes)에서 오랑터거 밤을 일반 게르로, ホリドル・サリダグ 의 텐트 · 삼겹살 글을 뺀 것 */
export function previewScenes(value: string): string {
    try {
        const scenes = JSON.parse(value) as Record<string, unknown>[];
        return JSON.stringify(scenes.map((s) => {
            if (s.id === 'cs-khuvsgul-uran-buusiilei') {
                return { ...s,
                    intro: String(s.intro).replace('この日も、森の丸太ロッジで', '夜は一般ゲルで'),
                    amenities: (s.amenities as string[]).map((a) => (a === '丸太ロッジ' ? '一般ゲル' : a)) };
            }
            if (s.id === 'cs-khuvsgul-buusiilei-trek') return { ...s, amenities: (s.amenities as string[]).map((a) => (a === '丸太ロッジ' ? '一般ゲル' : a)) };
            if (s.id === 'cs-khuvsgul-erdenet-return') {
                const d = s.defaults as { lines: string };
                return { ...s,
                    intro: String(s.intro).replace('途中でトナカイ遊牧民ツァータンの暮らしにふれ、夜は', '夜は'),
                    activities: (s.activities as { label: string }[]).filter((a) => !a.label.startsWith('ツァータン')),
                    cards: (s.cards as { title: string }[]).filter((c) => !c.title.includes('ツァータン')),
                    defaults: { ...d, lines: d.lines.split('\n').filter((l) => !l.startsWith(TSAATAN)).join('\n') } };
            }
            if (s.id === 'cs-khuvsgul-riding-khorkhog') {
                const d = s.defaults as { lines: string };
                const [ride, ...rest] = s.activities as object[];
                return { ...s,
                    name: '홉스골 승마 · 순록 · 허르헉 · 캠프파이어',
                    intro: '馬に乗って湖畔の草原と森をめぐり、午後はトナカイと暮らす遊牧民を訪ねます。\n夕食は羊肉を熱い石で蒸し焼きにするホルホグ。夜はキャンプファイヤーを囲みます。',
                    activities: [ride, { icon: 'guide-meet', label: 'トナカイと\n暮らす人々' }, ...rest],
                    cards: [{ image: '/img/khuvsgul/reindeer-herd-wide.webp', title: 'トナカイと暮らす遊牧民を訪ねて', body: '森でトナカイを育てて暮らす人々を訪ねます。\n草原を歩くトナカイを、間近で眺められます。' }, ...(s.cards as object[])],
                    defaults: { ...d, lines: d.lines.replace('湖畔で自由時間', `${VISIT}\n湖畔で自由時間`) } };
            }
            if (s.id !== SCENE) return s;
            const cards = (s.cards as { image: string; title: string; body: string }[]).map((c) => (c.title === 'テントの上に広がる天の川'
                ? { ...c, title: '山の上に広がる天の川', body: '明かりひとつない山の夜。\n星を数えていると、天の川が空を横切っていきます。' } : c));
            return {
                ...s,
                name: '허리덜산맥 · 아르버스깅암',
                intro: '国の保護区に指定されたホリドル・サリダグ山脈と、アルバスギーン渓谷を歩きます。\n夜は満天の星空を楽しみます。',
                amenities: ['渓谷トレッキング', '星空観賞'],
                activities: (s.activities as { label: string }[]).filter((a) => a.label !== 'テント泊'),
                cards,
                tip: '山の夜は気温が大きく下がりますので、暖かい上着とカイロをお持ちください。',
                defaults: { ...(s.defaults as object), dinner: OPEN, stay: OPEN, stay_title: `宿泊先 ${OPEN}`, stay_desc: '', stay_note: '',
                    lines: '朝食後、ガイドと合流して出発\nホリドル・サリダグ山脈へ移動\n昼食（現地食）\nアルバスギーン渓谷をトレッキング\n夕食\n天の川を眺める' },
            };
        }));
    } catch { return value; }
}
