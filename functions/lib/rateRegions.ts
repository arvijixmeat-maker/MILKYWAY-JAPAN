import { type RateItem } from './settleRates';

/**
 * 단가표의 지역(2026-12-30 오너 디자인) — 항목이 쓰이는 곳. all = 어디서나, 비면 아직 안 고름(어디서나처럼 다룸).
 * 「가이드 링크 주기」에서 그날 지역의 항목을 먼저 보여 주고, 자동으로 들어가는 항목은 그 지역 날에만 넣는다.
 */
export type RateRegion = 'all' | 'ub' | 'te' | 'el' | 'go';
export const RATE_REGIONS: RateRegion[] = ['all', 'ub', 'te', 'el', 'go'];

const WORDS: [Exclude<RateRegion, 'all'>, RegExp][] = [
    ['el', /エルセン・?タサルハイ|エルスン・?タサルハイ|ミニ・?ゴビ|элсэн\s*тасархай|elsen\s*tasarkhai|엘승|엘슨|미니\s*사막/i],
    ['te', /テレルジ|チンギス・?(ハーン|カン)?・?(騎馬像|像|山)|ツォンジン|тэрэлж|цонжин|terelj|테를지/i],
    ['go', /ゴビ|ヨ(ー|リ)?リ?ー?ン・?アム|バヤン・?ザグ|ホンゴル(砂丘|・?エルス|リン)|チャガーン・?ソブラ|ツァガーン・?ス(ヴァ|ワ|バ)ラガ|(バガ|イフ)・?ガズ|ダランザドガド|говь|ёлын\s*ам|баянзаг|хонгорын|gobi|govi|dalanzadgad|고비|욜린|바양작|홍고린|차강\s*소브|가즈린/i],
    ['ub', /ウランバートル|улаанбаатар|ulaanbaatar|울란바(토|타)르/i],
];

/** 글에 나오는 지역들. 「ミニゴビ」는 엘승타사르하이라 고비로 세지 않고, 테를지 주소의 「Ulaanbaatar」도 시내로 세지 않는다 */
export const regionsIn = (text: string): Exclude<RateRegion, 'all'>[] => {
    const out: Exclude<RateRegion, 'all'>[] = [];
    let t = text;
    for (const [id, re] of WORDS) {
        if (!re.test(t)) continue;
        out.push(id);
        if (id === 'el') t = t.replace(/ミニ・?ゴビ/g, '');
    }
    return out;
};
/** 숙소 이름 · 주소로 고른 지역 하나(모르면 빈칸) */
export const regionOfPlace = (text: string): RateRegion | '' => regionsIn(text)[0] || '';

/** 하루 일정에서 지나는 지역 — 제목 · 지역 · 할 일 제목 · 숙소 */
export const dayRegions = (d: any): Exclude<RateRegion, 'all'>[] => {
    const acts = (Array.isArray(d?.activities) ? d.activities : []).map((a: any) => (typeof a === 'string' ? a : a?.title));
    return regionsIn([d?.title, d?.region, ...acts, d?.accommodation?.name, d?.accommodation?.location].filter((v) => typeof v === 'string').join(' / '));
};

/** 지역을 정한 항목인지 */
export const hasRegion = (i: Pick<RateItem, 'region'>) => !!i.region && i.region !== 'all';
/** 그날에 맞는 항목인지. 일정에서 지역을 못 읽은 날은 찾을 말이 있는 항목만 맞는 것으로 본다(찾을 말이 이미 그날을 가려냄) */
export const fitsRegion = (i: Pick<RateItem, 'region' | 'keywords'>, regions: string[]) =>
    !hasRegion(i) || (regions.length ? regions.includes(i.region!) : i.keywords.length > 0);
