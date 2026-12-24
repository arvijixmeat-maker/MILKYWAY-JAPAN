// 자동 생성 파일 — node scripts/import-design.mjs milky3 <아티팩트 폴더> 로 다시 만들 것(손으로 고치지 말 것)
import type { DesignSceneSet } from './types';

/** 은하수 대자연 만끽 3박4일 — 일차 장면의 글(상품 첫 HTML 의 검색엔진용 숨은 칸). 일정 탭에서 장면을 고른 일차에 쓴다 */
export const MILKY3: DesignSceneSet = {
    "templateId": "milky-summer-4d",
    "defaultScenes": [
        "milky3-ub-arrival",
        "milky3-elsen",
        "milky3-terelj",
        "milky3-departure"
    ],
    "scenes": [
        {
            "id": "milky3-ub-arrival",
            "region": "ウランバートル",
            "subtitle": "モンゴルの首都 ウランバートル",
            "desc": "チンギス・ハーン国際空港で「MILKYWAY」のボードを持ったガイドと合流します。\nホテルへ移動し、4つ星ホテルで初日の夜をゆっくりお過ごしください。",
            "defaults": {
                "move": "移動 約1時間",
                "breakfast": "-",
                "lunch": "-",
                "dinner": "しゃぶしゃぶ（19時を過ぎるご到着は軽食）",
                "stay": "4つ星ホテル",
                "stay_title": "Grand Hill Mongolia",
                "stay_desc": "ウランバートル市内の4つ星ホテルで、ゆっくりお休みください。",
                "room": "",
                "stay_note": "シャワー・充電可能",
                "lines": "チンギス・ハーン国際空港到着・ガイドと合流\n市内観光（午後4〜5時到着の場合）\nホテルへ移動\n夕食（しゃぶしゃぶ）※19時を過ぎるご到着はハンバーガーなどの軽食\n4つ星ホテルにチェックイン\nホテルで休憩"
            }
        },
        {
            "id": "milky3-elsen",
            "region": "エルセンタサルハイ",
            "subtitle": "草原と砂漠が出会う、ミニゴビ砂漠へ",
            "desc": "車窓に広がる大草原を眺めながら、エルセンタサルハイへ。\nミニ砂漠でラクダ乗りや砂滑りを楽しみ、夕日と満天の星空を眺めます。",
            "defaults": {
                "move": "移動 約5時間",
                "breakfast": "ホテル食",
                "lunch": "現地食",
                "dinner": "キャンプ食",
                "stay": "モダンゲル",
                "stay_title": "エルセンタサルハイ モダンゲル",
                "stay_desc": "ゲル内にトイレ・シャワー付きの専用バスルームを備えた、快適な新型ゲルです。4名1室でご利用いただきます。\nご一行だけで4名1室利用",
                "room": "",
                "stay_note": "シャワー・充電可能",
                "lines": "朝食後、ガイドと集合\nエルセンタサルハイへ移動（約5時間）\n車窓から大草原の風景を満喫\n昼食（現地食）\nラクダ乗り・砂滑り・砂漠散策\n夕日に染まる大草原を鑑賞\n夕食・キャンプで星空観賞"
            }
        },
        {
            "id": "milky3-terelj",
            "region": "テレルジ国立公園",
            "subtitle": "亀岩から乗馬まで、テレルジの一日",
            "desc": "テレルジ国立公園へ移動し、オボー・アリヤバル寺院・亀岩を巡ります。\n乗馬・遊牧民生活体験のあとは、ホルホグの夕食と星空、キャンプファイヤーで最後の夜を。",
            "defaults": {
                "move": "移動 約5〜6時間",
                "breakfast": "キャンプ食",
                "lunch": "現地食",
                "dinner": "ホルホグ",
                "stay": "モダンゲル",
                "stay_title": "テレルジ モダンゲル",
                "stay_desc": "ゲル内にトイレ・シャワー付きの専用バスルームを備えた、快適な新型ゲルです。4名1室でご利用いただきます。\nご一行だけで4名1室利用",
                "room": "",
                "stay_note": "シャワー・充電可能",
                "lines": "朝食後、ガイドと集合\nテレルジ国立公園へ移動\n昼食（現地食）\nチンギスハーン騎馬像の内部見学\nオボー・アリヤバル寺院・亀岩\n乗馬体験・遊牧民生活体験\n夕食（ホルホグ）・星空観賞\nキャンプファイヤー・ゲル泊"
            }
        },
        {
            "id": "milky3-departure",
            "region": "空港",
            "subtitle": "またいつか、モンゴルの大地で。",
            "desc": "ゲルキャンプで朝食後、国際空港へ移動します（約1時間）。\n短くも思い出深いモンゴルの旅を締めくくります。",
            "defaults": {
                "move": "移動 約1時間",
                "breakfast": "キャンプ食",
                "lunch": "",
                "dinner": "",
                "stay": "",
                "stay_title": "",
                "stay_desc": "",
                "room": "",
                "stay_note": "",
                "lines": "朝食（キャンプ食）\n空港へ移動\nチェックイン・出国審査"
            }
        }
    ]
};
