import type { DayInfoContent, DetailContentBlock } from '../types/product';
import { customScenes, loadCustomScenes, parseScenes, replaceCustomScenes } from '../components/product/designTemplates/scenes/custom';

/**
 * 미리보기 전용 — 고비 6박 7일(prod-1780986540559) 6일차에 새 장면을 이은 모습. 미리보기 주소(*.pages.dev)에서만 바뀐 값을 끼운다.
 * 오너 확인 뒤 이 파일을 지우고 같은 내용(장면 1개 · 6일차 sceneId)을 운영 DB 에 넣을 것.
 */
const ID = 'prod-1780986540559';
const DAY = 'block-1796814068944-info';
const SCENE = {
    id: "cs-gobi-ub-return",
    name: "울란바토르 (고비에서 돌아온 날 · 시내 관광 · 쇼핑)",
    group: "고비사막",
    place: "울란바토르",
    region: "ウランバートル",
    subtitle: "首都へ戻り、街歩きと買い物を楽しむ午後",
    intro: "ゴビのゲルキャンプを出発し、ウランバートルへ戻ります。\n市内観光とショッピングのあとは、夕食にしゃぶしゃぶをいただきます。",
    photos: [
        "/api/images/tourist-spots/1795053731350_tf6osmz9y.webp"
    ],
    label: "ULAANBAATAR",
    timelineSub: "旅の終わりに、街を歩く",
    amenities: [
        "シャワー可",
        "充電可"
    ],
    activities: [
        {
            icon: "statue-view",
            label: "市内観光"
        },
        {
            icon: "shop-buy",
            label: "買い物"
        },
        {
            icon: "hotel-rest",
            label: "ホテルで休憩"
        }
    ],
    cards: [
        {
            image: "/img/region/shabushabu-988.webp",
            title: "夕食は、モンゴルで人気のしゃぶしゃぶ",
            body: "薄切りの肉と野菜を、温かいスープにくぐらせていただく鍋料理です。\n長い移動のあとに、ほっとする夕食をどうぞ。"
        }
    ],
    tip: "ノミンデパートには、カシミヤ製品や民芸品、お菓子などがそろいます。おみやげ選びはこの日がおすすめです。",
    defaults: {
        move: "約6時間30分",
        breakfast: "キャンプ食",
        lunch: "現地食",
        dinner: "しゃぶしゃぶ",
        stay: "4つ星ホテル",
        stay_title: "ウランバートル市内のホテル",
        stay_desc: "ウランバートル市内のホテルで、ゆっくりお休みください。\n2名1室",
        stay_note: "シャワー・充電可能",
        stay_img: "/api/images/designs/central/08e5f2c2-b0e1b691.webp",
        lines: "朝食後、ゲルキャンプを出発\nウランバートル市内へ移動\n昼食（現地食）\nウランバートル市内観光・ショッピング（ノミンデパート・カシミヤ専門店）\n夕食（しゃぶしゃぶ）\n4つ星ホテルへ移動・チェックイン"
    },
    active: true
};

export async function gobiDay6Preview<T extends { id: string; itineraryBlocks?: DetailContentBlock[] }>(p: T): Promise<T> {
    if (p.id !== ID || !window.location.hostname.endsWith('.pages.dev')) return p;
    await loadCustomScenes();
    if (!customScenes().some((s) => s.id === SCENE.id)) replaceCustomScenes([...customScenes(), ...parseScenes([SCENE])]);
    const itineraryBlocks = (p.itineraryBlocks ?? []).map((b) =>
        b.id === DAY ? { ...b, content: { ...(b.content as DayInfoContent), sceneId: SCENE.id } } : b);
    return { ...p, itineraryBlocks };
}
