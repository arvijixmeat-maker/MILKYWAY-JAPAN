// 자동 생성 파일 — node scripts/import-design.mjs hovsdest <아티팩트 폴더> 로 다시 만들 것(손으로 고치지 말 것)
import type { DesignSceneSet } from './types';

/** 홉스굴 여행지 — 일차 장면의 글(상품 첫 HTML 의 검색엔진용 숨은 칸). 일정 탭에서 장면을 고른 일차에 쓴다 */
export const HOVSDEST: DesignSceneSet = {
    "templateId": "",
    "defaultScenes": [],
    "scenes": [
        {
            "id": "hovs-erdenet-move",
            "region": "エルデネト",
            "subtitle": "はじめましてのモンゴルから、北の街へ",
            "desc": "チンギスハーン国際空港で、「MILKYWAY」のボードを持ったガイドがお迎えします。\nウランバートルの街を少し歩いて、エルデネトへ向かいます。",
            "defaults": {
                "move": "",
                "breakfast": "-",
                "lunch": "現地食",
                "dinner": "付き",
                "stay": "ホテル",
                "stay_title": "ホテル",
                "stay_desc": "ホテルで、ゆっくりお休みください。",
                "room": "",
                "stay_note": "シャワー・充電可能",
                "lines": "空港でガイドと合流\nウランバートル市内観光\nSIMカードの購入・両替・買い出し\n昼食\nエルデネトへ移動\n夕食\nホテルにチェックイン"
            }
        },
        {
            "id": "hovs-erdenet",
            "region": "エルデネト",
            "subtitle": "草原の道の途中で、街に泊まる",
            "desc": "車窓に流れる草原を眺めながら、エルデネトへ向かいます。\n着いたら街をのんびり歩いて、ホテルでひと休み。",
            "defaults": {
                "move": "",
                "breakfast": "ホテル食",
                "lunch": "現地食",
                "dinner": "現地食",
                "stay": "ホテル",
                "stay_title": "ホテル",
                "stay_desc": "ホテルで、ゆっくりお休みください。",
                "room": "",
                "stay_note": "シャワー・充電可能",
                "lines": "朝食後、ガイドと合流して出発\n移動の途中で昼食\nエルデネトの街を散策\nホテルにチェックイン\n夕食\nホテルで休憩"
            }
        },
        {
            "id": "hovs-khuvsgul-tsaatan",
            "region": "フブスグル湖",
            "subtitle": "トナカイと暮らす人びとに会いに",
            "desc": "エルデネトから、さらに北へ。森の向こうに、青い湖が見えてきます。\nトナカイ遊牧民ツァータンの暮らしにふれ、夜は天の川を探しに出かけます。",
            "defaults": {
                "move": "",
                "breakfast": "ホテル食",
                "lunch": "現地食",
                "dinner": "キャンプ食",
                "stay": "ゲル",
                "stay_title": "フブスグル湖 ゲルキャンプ",
                "stay_desc": "湖のほとりに建つ、旅行者向けのゲルです。",
                "room": "",
                "stay_note": "シャワー・充電可能",
                "lines": "ホテルで朝食\nフブスグル湖へ移動\n昼食\nトナカイ遊牧民ツァータンの暮らし体験\nゲルキャンプにチェックイン\n夕食後、自由時間\n天の川観賞"
            }
        },
        {
            "id": "hovs-khuvsgul-boat-riding",
            "region": "フブスグル湖",
            "subtitle": "湖の上から、馬の背から",
            "desc": "午前はモーターボートで湖の上へ。澄んだ水の色を、すぐそばで眺められます。\n午後は湖畔で乗馬体験。そのあとは、気ままにお過ごしください。",
            "defaults": {
                "move": "",
                "breakfast": "キャンプ食",
                "lunch": "現地食",
                "dinner": "キャンプ食",
                "stay": "ゲル",
                "stay_title": "フブスグル湖 ゲルキャンプ",
                "stay_desc": "湖のほとりに建つ、旅行者向けのゲルです。",
                "room": "",
                "stay_note": "シャワー・充電可能",
                "lines": "キャンプで朝食\nモーターボートで湖上へ\n昼食\n自由時間\n湖畔で乗馬体験\n夕食後、自由時間"
            }
        },
        {
            "id": "hovs-khuvsgul-arrival",
            "region": "フブスグル湖",
            "subtitle": "森をぬけて、青い湖へ",
            "desc": "エルデネトを出発して、北の湖フブスグル湖をめざします。\n着いたらモーターボートと乗馬、そしてトナカイ遊牧民の暮らしにふれるひとときへ。",
            "defaults": {
                "move": "",
                "breakfast": "ホテル食",
                "lunch": "現地食",
                "dinner": "キャンプ食",
                "stay": "ゲル",
                "stay_title": "フブスグル湖 ゲルキャンプ",
                "stay_desc": "湖のほとりに建つ、旅行者向けのゲルです。",
                "room": "",
                "stay_note": "シャワー・充電可能",
                "lines": "朝食後、ガイドと合流して出発\n移動の途中で昼食\nモーターボート\n乗馬体験\nトナカイ遊牧民ツァータンの暮らし体験\nゲルキャンプにチェックイン\n夕食後、自由時間"
            }
        },
        {
            "id": "hovs-khuvsgul-stay",
            "region": "フブスグル湖",
            "subtitle": "湖のそばで、もう一日",
            "desc": "朝はゆっくり、湖畔で思い思いの時間を。\nそのあとはモーターボートや乗馬、トナカイ遊牧民の暮らしにふれる体験をお楽しみください。",
            "defaults": {
                "move": "",
                "breakfast": "キャンプ食",
                "lunch": "現地食",
                "dinner": "キャンプ食",
                "stay": "ゲル",
                "stay_title": "フブスグル湖 ゲルキャンプ",
                "stay_desc": "湖のほとりに建つ、旅行者向けのゲルです。",
                "room": "",
                "stay_note": "シャワー・充電可能",
                "lines": "朝食後、自由時間\nモーターボート\n乗馬体験\nトナカイ遊牧民ツァータンの暮らし体験\nゲルキャンプでゆったり\n夕食後、自由時間"
            }
        },
        {
            "id": "hovs-erdenet-return",
            "region": "エルデネト",
            "subtitle": "湖に手をふって、街へ",
            "desc": "キャンプで朝食をとり、フブスグル湖をあとにします。\n草原の道をたどって、ふたたびエルデネトへ。",
            "defaults": {
                "move": "",
                "breakfast": "キャンプ食",
                "lunch": "現地食",
                "dinner": "付き",
                "stay": "ホテル",
                "stay_title": "ホテル",
                "stay_desc": "ホテルで、ゆっくりお休みください。",
                "room": "",
                "stay_note": "シャワー・充電可能",
                "lines": "キャンプで朝食\nエルデネトへ移動\n移動の途中で昼食\nホテルにチェックイン\n夕食"
            }
        },
        {
            "id": "hovs-terelj-last",
            "region": "テレルジ国立公園",
            "subtitle": "奇岩と草原の公園で、最後の夜を",
            "desc": "チンギス・ハーン騎馬像と亀岩をめぐり、草原のゲルキャンプへ。\n夕食はモンゴルの名物料理ホルホグ。夜は天の川を見上げます。",
            "defaults": {
                "move": "",
                "breakfast": "ホテル食",
                "lunch": "現地食",
                "dinner": "ホルホグ",
                "stay": "ゲル",
                "stay_title": "テレルジ ゲルキャンプ",
                "stay_desc": "テレルジ国立公園の草原に建つ、旅行者向けのゲルです。",
                "room": "",
                "stay_note": "シャワー・充電可能",
                "lines": "ホテルで朝食\nテレルジ国立公園へ移動\n昼食\nチンギス・ハーン騎馬像\n亀岩\nゲルキャンプにチェックイン\n夕食（ホルホグ）\n天の川観賞"
            }
        },
        {
            "id": "hovs-terelj-first",
            "region": "テレルジ国立公園",
            "subtitle": "旅のはじまりは、奇岩と草原の公園から",
            "desc": "ガイドと合流して、テレルジ国立公園へ向かいます。\n騎馬像や寺院、亀岩をめぐり、川に沿って馬に乗るひとときも。",
            "defaults": {
                "move": "",
                "breakfast": "-",
                "lunch": "現地食",
                "dinner": "ホルホグ",
                "stay": "ゲル",
                "stay_title": "テレルジ ゲルキャンプ",
                "stay_desc": "テレルジ国立公園の草原に建つ、旅行者向けのゲルです。",
                "room": "",
                "stay_note": "シャワー・充電可能",
                "lines": "ガイドと合流して出発\nSIMカードの購入・両替・買い出し\nチンギス・ハーン騎馬像\nアリヤバル寺院\n亀岩\nテレルジ川沿いで乗馬体験\nゲルキャンプにチェックイン\n夕食（ホルホグ）\n天の川観賞"
            }
        },
        {
            "id": "hovs-ulaanbaatar-last",
            "region": "ウランバートル",
            "subtitle": "首都にもどって、街歩きとおみやげ探し",
            "desc": "エルデネトからウランバートルへ。スフバートル広場を歩き、ノミンデパートでお買い物。\n夕食のしゃぶしゃぶを囲んで、旅をふり返りましょう。",
            "defaults": {
                "move": "",
                "breakfast": "ホテル食",
                "lunch": "現地食",
                "dinner": "しゃぶしゃぶ",
                "stay": "ホテル",
                "stay_title": "ホテル",
                "stay_desc": "ホテルで、ゆっくりお休みください。",
                "room": "",
                "stay_note": "シャワー・充電可能",
                "lines": "朝食後、ガイドと合流して出発\n移動の途中で昼食\nスフバートル広場\nノミンデパート（旧国営デパート）でお買い物\n夕食（しゃぶしゃぶ）\nホテルにチェックイン"
            }
        },
        {
            "id": "hovs-airport",
            "region": "空港",
            "subtitle": "またいつか、モンゴルの大地で。",
            "desc": "朝食のあと、チンギスハーン国際空港へ向かいます。\n湖と草原の景色を思い出に、旅を締めくくります。",
            "defaults": {
                "move": "",
                "breakfast": "付き",
                "lunch": "",
                "dinner": "",
                "stay": "",
                "stay_title": "",
                "stay_desc": "",
                "room": "",
                "stay_note": "",
                "lines": "朝食後、ガイドと合流して出発\nチンギスハーン国際空港へ移動\n空港でお見送り"
            }
        },
        {
            "id": "hovs-winter-ulaanbaatar",
            "region": "ウランバートル",
            "subtitle": "冬のモンゴルへ、はじめの一歩",
            "desc": "市内でガイドと合流し、スフバートル広場とザイサン・トルゴイへ。\n街を見渡したあとは、ホテルでゆっくりお休みください。",
            "defaults": {
                "move": "",
                "breakfast": "-",
                "lunch": "現地食",
                "dinner": "現地食",
                "stay": "ホテル",
                "stay_title": "ホテル",
                "stay_desc": "ホテルで、ゆっくりお休みください。",
                "room": "",
                "stay_note": "シャワー・充電可能",
                "lines": "ガイドと合流\nスフバートル広場\nザイサン・トルゴイ（戦勝記念塔）\nホテルにチェックイン"
            }
        },
        {
            "id": "hovs-winter-ugii",
            "region": "オギー湖",
            "subtitle": "冬の草原を、西へ",
            "desc": "ホテルで朝食をとり、オギー湖へ向かいます。\n静かな冬の湖を眺めたら、ゲルキャンプで暖かくお過ごしください。",
            "defaults": {
                "move": "",
                "breakfast": "ホテル食",
                "lunch": "現地食",
                "dinner": "キャンプ食",
                "stay": "ゲル",
                "stay_title": "オギー湖 ゲルキャンプ",
                "stay_desc": "オギー湖のほとりに建つ、旅行者向けのゲルです。",
                "room": "",
                "stay_note": "シャワー・充電可能",
                "lines": "ホテルで朝食後、出発\n移動の途中で昼食\nオギー湖を散策・休憩\nキャンプにチェックイン\n夕食"
            }
        },
        {
            "id": "hovs-winter-murun",
            "region": "ムルン",
            "subtitle": "フブスグル県の中心、ムルンの街へ",
            "desc": "キャンプで朝食をとり、北へ向かいます。\n湖の入口の街ムルンに泊まり、明日のフブスグル湖に備えます。",
            "defaults": {
                "move": "",
                "breakfast": "キャンプ食",
                "lunch": "現地食",
                "dinner": "宿の食事",
                "stay": "ムルンの宿",
                "stay_title": "ムルンの宿",
                "stay_desc": "ムルン市内の、旅行者向けの宿です。",
                "room": "",
                "stay_note": "",
                "lines": "キャンプで朝食後、出発\n移動の途中で昼食\n宿にチェックイン\n夕食"
            }
        },
        {
            "id": "hovs-winter-khuvsgul",
            "region": "フブスグル湖",
            "subtitle": "氷に覆われた、冬の湖へ",
            "desc": "宿で朝食をとり、フブスグル湖へ。\n真っ白に凍った湖を眺めながら、気ままにお過ごしください。",
            "defaults": {
                "move": "",
                "breakfast": "宿の食事",
                "lunch": "現地食",
                "dinner": "キャンプ食",
                "stay": "ゲル",
                "stay_title": "フブスグル湖 ゲルキャンプ",
                "stay_desc": "湖のほとりに建つ、旅行者向けのゲルです。",
                "room": "",
                "stay_note": "シャワー・充電可能",
                "lines": "宿で朝食後、フブスグル湖へ移動\n昼食\n湖の見学・自由時間\nキャンプにチェックイン\n夕食"
            }
        },
        {
            "id": "hovs-winter-erdenet",
            "region": "エルデネト",
            "subtitle": "湖をあとに、街のホテルへ",
            "desc": "キャンプで朝食をとり、エルデネトへ向かいます。\nホテルのお部屋で、ゆっくり暖まってください。",
            "defaults": {
                "move": "",
                "breakfast": "キャンプ食",
                "lunch": "現地食",
                "dinner": "現地食",
                "stay": "ホテル",
                "stay_title": "ホテル",
                "stay_desc": "ホテルで、ゆっくりお休みください。",
                "room": "",
                "stay_note": "シャワー・充電可能",
                "lines": "キャンプで朝食後、出発\n移動の途中で昼食\nホテルにチェックイン\n夕食"
            }
        },
        {
            "id": "hovs-winter-return",
            "region": "ウランバートル",
            "subtitle": "冬の旅の、しめくくり",
            "desc": "ホテルで朝食をとり、ウランバートルへもどります。\n市内に着いたら、ツアーは終了です。",
            "defaults": {
                "move": "",
                "breakfast": "ホテル食",
                "lunch": "現地食",
                "dinner": "-",
                "stay": "",
                "stay_title": "",
                "stay_desc": "",
                "room": "",
                "stay_note": "",
                "lines": "ホテルで朝食後、出発\n昼食\nウランバートル市内に到着・解散"
            }
        }
    ]
};
