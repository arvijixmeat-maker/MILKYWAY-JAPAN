// 자동 생성 파일 — node scripts/import-design.mjs winter <아티팩트 폴더> 로 다시 만들 것(손으로 고치지 말 것)
import type { DesignDays } from './types';

/** 겨울 중앙몽골 4박5일 — 일차별 글(상품 첫 HTML 의 검색엔진용 숨은 칸). 관리자 값이 없으면 시안 기본값을 쓴다 */
export const WINTER: DesignDays = {
    templateId: "winter-central",
    days: [
        {
            "day": 1,
            "section": "08 1일차",
            "heading": "1日目 ウランバートル",
            "subtitle": "空港から、そのままモンゴルの首都へ",
            "desc": "チンギスハーン国際空港でガイドと合流し、ウランバートルへ向かいます。\n市内を観光したあとは、4つ星ホテルでゆっくり初日の夜を過ごします。",
            "keys": {
                "lines": "d1_lines",
                "stay": "d1_stay",
                "breakfast": "d1_breakfast",
                "lunch": "d1_lunch",
                "dinner": "d1_dinner"
            }
        },
        {
            "day": 2,
            "section": "09 2일차",
            "heading": "2日目 ツェンヘル温泉",
            "subtitle": "雪原の露天温泉で過ごす癒やしのひととき",
            "desc": "ウランバートルを出発し、ツェンヘルへ向かいます。\n雪化粧した森に囲まれた露天温泉で、長旅の疲れを癒やしましょう。",
            "keys": {
                "lines": "d2_lines",
                "stay": "d2_stay",
                "breakfast": "d2_breakfast",
                "lunch": "d2_lunch",
                "dinner": "d2_dinner"
            }
        },
        {
            "day": 3,
            "section": "10 3일차",
            "heading": "3日目 ハラホリン · オギー湖",
            "subtitle": "モンゴルの古都と、凍りついた湖",
            "desc": "ハラホリンで民族衣装を体験し、エルデニ・ゾー寺院を見学します。\n午後はオギー湖の上で、氷上釣りと氷上そりを楽しみます。",
            "keys": {
                "lines": "d3_lines",
                "stay": "d3_stay",
                "breakfast": "d3_breakfast",
                "lunch": "d3_lunch",
                "dinner": "d3_dinner"
            }
        },
        {
            "day": 4,
            "section": "11 4・5일차",
            "heading": "4日目 テレルジ国立公園",
            "subtitle": "亀石から犬ぞりまで、テレルジの一日",
            "desc": "オギー湖を出発し、テレルジ国立公園で亀石とアリヤバル寺院を見学します。\nラクダ・乗馬・ワシ・犬ぞり体験のあとは、キャンプファイヤーで最後の夜を過ごします。",
            "keys": {
                "lines": "d4_lines",
                "stay": "d4_stay",
                "breakfast": "d4_breakfast",
                "lunch": "d4_lunch",
                "dinner": "d4_dinner"
            }
        },
        {
            "day": 5,
            "section": "11 4・5일차",
            "heading": "5日目 空港",
            "subtitle": "朝食のあと、ゆったり空港へ",
            "desc": "朝食後、チンギスハーン国際空港へ向かいます。\n4泊5日の旅を締めくくります。",
            "keys": {
                "lines": "d5_lines",
                "stay": null,
                "breakfast": "d5_breakfast",
                "lunch": null,
                "dinner": null
            }
        }
    ],
    defaults: {
        "d1_breakfast": "-",
        "d1_lunch": "-",
        "d1_dinner": "",
        "d1_stay": "4つ星ホテル",
        "d1_stay_title": "ウランバートルの4つ星ホテル",
        "d1_stay_desc": "市内中心部の4つ星ホテルでゆっくりお休みいただけます。",
        "d1_room": "",
        "d1_stay_note": "シャワー可 · 充電可",
        "d1_lines": "チンギスハーン国際空港到着・ガイドと合流\nウランバートルへ移動\nウランバートル市内観光\n4つ星ホテルにチェックイン\n夕食・自由時間",
        "d2_breakfast": "ホテル",
        "d2_lunch": "現地料理",
        "d2_dinner": "キャンプ料理",
        "d2_stay": "ツーリストゲル",
        "d2_stay_title": "ツェンヘルのツーリストゲル",
        "d2_stay_desc": "ストーブで暖められたゲルにお泊まりいただきます。",
        "d2_room": "",
        "d2_stay_note": "シャワー可 · 充電可",
        "d2_lines": "朝食後に出発\nツェンヘルへ移動\n昼食\nツェンヘル露天温泉でリラックス\n夕食・自由時間",
        "d3_breakfast": "キャンプ料理",
        "d3_lunch": "現地料理",
        "d3_dinner": "キャンプ料理",
        "d3_stay": "木造ペンション",
        "d3_stay_title": "オギー湖の木造ペンション",
        "d3_stay_desc": "湖畔の暖かな木造ペンションにお泊まりいただきます。",
        "d3_room": "",
        "d3_stay_note": "シャワー可 · 充電可",
        "d3_lines": "朝食後に出発\nハラホリンへ移動・昼食\n民族衣装体験\nエルデニ・ゾー寺院・カラコルム博物館\nオギー湖へ移動\n氷上釣り・氷上そり体験\n夕食・自由時間",
        "d4_breakfast": "キャンプ料理",
        "d4_lunch": "サムギョプサル",
        "d4_dinner": "ホルホグ",
        "d4_stay": "ツーリストゲル",
        "d4_stay_title": "テレルジのツーリストゲル",
        "d4_stay_desc": "ストーブで暖められたゲルにお泊まりいただきます。",
        "d4_room": "",
        "d4_stay_note": "シャワー可 · 充電可",
        "d4_lines": "朝食後に出発\nテレルジ国立公園へ移動\n昼食\n亀石・アリヤバル寺院\nラクダ・乗馬・ワシ・犬ぞり体験\nキャンプファイヤー\n夕食・自由時間",
        "d5_breakfast": "キャンプ料理",
        "d5_lines": "朝食\n空港へ移動\n空港でお見送り・ツアー終了"
    },
};
