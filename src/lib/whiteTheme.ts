/**
 * 흰색 테마 페이지 4개(フブスグル湖 · ゴビ砂漠 · 中央モンゴル · 乗馬)가 같이 쓰는 내용의 모양 — 강토의 시안 「몽골 테마 소개 화이트 버전」(2026-12-22).
 * 내용은 khuvsgulTheme · gobiTheme · centralTheme · horseTheme, 화면은 src/components/theme-white/ThemeWhite.tsx.
 */
import type { CategorySeo } from './categorySeo';

export interface ThemeShot {
    /** public/img/<dir>/theme/<img>.webp — 다른 테마의 사진은 'khuvsgul/horses' 처럼 폴더까지 적는다 */
    img: string;
    alt: string;
    /** object-position */
    pos?: string;
    /** 휴대폰에서 다를 때 */
    posM?: string;
}
/** 갤러리 한 칸 — h 는 [PC, 휴대폰] 높이 */
export interface ThemeTile extends ThemeShot { h: [number, number] }
export type PointItem = ThemeShot & { tag: string; h: string; t: string[] };
export type SpotItem = ThemeShot & { name: string; lead: string; more: string };
export type PlayItem = ThemeShot & { h: string; t: string };

export interface ThemeTour {
    id: string;
    tags: string[];
    h: string;
    route?: string[];
    stay?: string;
    /** 現地発着ツアー — 상품을 불러오기 전에도 자리를 나누려고 적어 둔다 */
    local?: boolean;
    /** 승마 페이지의 큰 카드 설명 */
    text?: string;
    /** 승마하는 곳 */
    ride?: string;
    /** 없으면 금액 자리를 비운다 */
    price?: number;
    /** 없으면 상품 대표 사진 */
    img?: string;
}

export interface WhiteTheme {
    /** 사진 폴더 */
    dir: string;
    /** 상품 구역의 id */
    anchor: string;
    /** 제목은 그림 글자라 읽어 주는 이름으로만 쓴다 */
    hero: { title: string; sub: string; shots: ThemeShot[] };
    points: { brand: string; title: string; sub: string; items: PointItem[] };
    spots: { en: string; title: string; mapAlt: string; items: SpotItem[] };
    plays: { eyebrow: string; title: string; label: string; items: PlayItem[] };
    tours: { eyebrow: string; title: string; note: string; cta: string; feature?: ThemeTour; listTitle?: string; items: ThemeTour[] };
    gallery: Array<{ eyebrow: string; title: string; text: string; /** 왼쪽 열이 넓은지 */ wideFirst: boolean; cols: ThemeTile[][] }>;
    end: { tours: string; line: string };
    /** 맨 아래의 작은 안내 글(검색용으로 쓰던 카테고리 글). 관련 가이드 글도 여기에 붙는다 */
    guide?: CategorySeo;
}
