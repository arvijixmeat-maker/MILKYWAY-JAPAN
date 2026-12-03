import starryGer from '../../assets/quote/why-starry-ger.jpg';
import dunes from '../../assets/quote/hero-dunes.jpg';
import lake from '../../assets/quote/lake.jpg';
import steppeRide from '../../assets/quote/steppe-ride.jpg';
import gerCamp from '../../assets/quote/why-ger-camp.jpg';
import whiteStupa from '../../assets/quote/why-white-stupa.jpg';
import gerRiver from '../../assets/quote/ger-river.jpg';
import sunsetCamel from '../../assets/quote/why-sunset-camel.jpg';
import { LINE_URL } from '../common-shell/seed';

/* Photos and banners of the travel guide screens. */

/** Hero collage (PC) — our own photos. */
export const HERO_PHOTOS = [starryGer, lake, dunes, steppeRide];
export const HERO_MOBILE = starryGer;
export const MAGAZINE_HERO = gerCamp;

/** 「よく検索されるテーマ」: each runs a search on the guide screens. */
export const THEMES: Array<{ word: string; img: string }> = [
    { word: '天の川', img: starryGer },
    { word: 'ゴビ砂漠', img: dunes },
    { word: 'フブスグル', img: lake },
    { word: 'ゲル', img: gerCamp },
    { word: '乗馬', img: steppeRide },
    { word: 'ウランバートル', img: whiteStupa },
];

/** Rotating banner at the bottom of the guide home. */
export type CtaKind = 'quote' | 'stars' | 'chat';
export const CTAS: Array<{ k: CtaKind; t: string; tags: string; img: string; href: string; external?: boolean }> = [
    { k: 'quote', t: 'お見積もりのご相談は無料です\nご希望の日程と人数を\nお知らせください', tags: '#日本語で相談OK #オーダーメイド', img: gerRiver, href: '/custom-estimate' },
    { k: 'stars', t: '満天の星が降りそそぐ、\nモンゴルの夜へ\n天の川ツアーを見る', tags: '#天の川 #ゲル泊 #大自然', img: starryGer, href: `/products?q=${encodeURIComponent('天の川')}` },
    { k: 'chat', t: 'ご質問はLINEで\n日本語担当スタッフが\nお答えします', tags: '#LINEで相談 #日本語対応', img: sunsetCamel, href: LINE_URL, external: true },
];
