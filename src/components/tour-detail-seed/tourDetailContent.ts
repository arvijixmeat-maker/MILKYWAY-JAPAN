import type { TourNotices } from '../../types/product';

/*
 * 注意事項 copy of the tour detail (Claude Design 「홈·공통」 TourDetail / TourDetailMobile).
 * The default text: a tour can carry its own (product.notices, edited in the admin product form).
 */

export const NOTICE_DEPOSIT =
    'ご予約後にキャンセルされた場合、予約金は返金いたしません。予約金はホテル・ゲルなど宿泊施設への前払いに充てられるため、キャンセルの時期にかかわらず返金できませんので、あらかじめご了承ください。';
export const NOTICE_DEPOSIT_STRONG = '予約金はキャンセル時期にかかわらず返金不可';

/** ツアーのご案内 */
export const NOTICE_GUIDE = [
    '当サイトに掲載しているツアーには、海外旅行保険は含まれておりません。必ず海外旅行保険にご加入いただくようおすすめします。',
    'モンゴルでは、天候（雨など）や道路状況（路面の破損など）、お客様の観光スタイルによって、移動・観光の所要時間が大きく変わることがあります。記載の所要時間はあくまで目安としてご覧ください。',
    'ガイドの案内や安全上の指示に従わなかったことによる事故については、当社として対応・補償いたしかねる場合がございます。',
    '毎日、キャンプ到着後と夕食後は自由時間です。自由時間中に起きた事故には対応できない場合がありますので、安全には十分ご注意ください。',
    '夕食後はガイドの勤務時間外となり、各自のプライベートタイムです。また、キャンプ内では過度の飲酒や騒音でほかのお客様のご迷惑にならないよう、マナーをお守りください。',
    '無料サービスでお渡ししている物品は、7〜8月の繁忙期には一部ご用意できない場合がございます。その場合の補償・返金はございませんので、あらかじめご了承ください。',
    '万一、予期せぬ車両故障が発生した場合は、当社が速やかに代替車両を手配いたします。ただしモンゴルは移動距離が非常に長いため、代替車両の到着までお時間をいただく場合がございます。',
    '乗馬・ラクダ乗り体験の際は、動物を驚かせる行動はお控えください。体験中は必ず持ち手や手綱をしっかり握り、現地スタッフの指示に従ってください。',
    '体験アクティビティは、起こりうる事故や注意事項を十分にご確認いただいたうえで、同意書にご署名のうえご参加いただきます。',
    '海外旅行保険にご加入のうえ、ツアーにご参加ください。乗馬・ラクダ乗りなどの体験中の事故も補償される特約の追加をおすすめします。',
];

export const STAY_LEAD_STRONG = 'Milkyway Japanのお得パッケージではスタンダードゲル、フルパッケージでは高級ゲルにご宿泊いただきます。';
export const STAY_LEAD =
    'ただし、モンゴルでは地域によって宿泊施設の設備に差があり、高級ゲルやラグジュアリーゲルがない地域もございます。その場合はスタンダードタイプのゲルをご利用いただきます。';

export type StayKey = 'stdGer' | 'premGer' | 'hotel3' | 'hotel4';

export interface StayType {
    key: StayKey;
    name: string;
    plan: string;
    /** 電源 / シャワー / トイレ / 暖房 */
    facts: [string, string][];
}

export const STAY_TYPES: StayType[] = [
    { key: 'stdGer', name: 'スタンダードゲル', plan: 'お得パッケージ', facts: [['電源', '利用可'], ['シャワー', 'お湯あり / 屋外共用'], ['トイレ', '洋式トイレ / 屋外共用'], ['暖房', '薪ストーブで暖房']] },
    { key: 'premGer', name: '高級ゲル', plan: 'フルパッケージ', facts: [['電源', '利用可'], ['シャワー', 'お湯あり / 屋外共用'], ['トイレ', '洋式トイレ / 屋外共用'], ['暖房', '完備']] },
    { key: 'hotel3', name: '2〜3つ星ホテル', plan: 'お得パッケージ', facts: [['電源', '利用可'], ['シャワー', 'ホテル客室内で利用可'], ['トイレ', 'ホテル客室内に完備'], ['暖房', '完備']] },
    { key: 'hotel4', name: '4つ星ホテル', plan: 'フルパッケージ', facts: [['電源', '利用可'], ['シャワー', 'ホテル客室内で利用可'], ['トイレ', 'ホテル客室内に完備'], ['暖房', '完備']] },
];

export const ANIMAL_NOTES = [
    'ラクダ乗り・乗馬体験の際は、落馬事故に十分ご注意ください。安全のため必ずガイドの指示に従い、急な動きや危険な行動はお控えください。',
    '動物に乗る前や体験を始める前には、必ず装備の状態をご確認ください。特に写真撮影の際は、動物が驚かないよう急な動きにご注意ください。',
];

export const NOTICE_CLOSING = '安全で楽しいツアーになるよう、スタッフ一同心を込めてご案内いたします';

// ───────────────────────── editable notices ─────────────────────────

/** The 注意事項 shown when a tour has none of its own (the admin can load these as a starting point). */
export const DEFAULT_NOTICES: TourNotices = {
    sections: [
        { title: '予約金のキャンセル規定', body: NOTICE_DEPOSIT, highlight: NOTICE_DEPOSIT_STRONG },
        { title: 'ツアーのご案内', body: NOTICE_GUIDE.join('\n') },
        { title: 'ツーリストゲル宿泊のご案内', body: `**${STAY_LEAD_STRONG}** ${STAY_LEAD}`, stayTable: true },
        { title: '動物体験のご案内', body: ANIMAL_NOTES.join('\n') },
    ],
    closing: NOTICE_CLOSING,
};

/** Drops empty sections and trims text; null when nothing is left (the tour then shows the defaults). */
export function cleanNotices(n: TourNotices | null | undefined): TourNotices | null {
    const sections = (n?.sections ?? [])
        .map((s) => ({
            title: (s.title || '').trim(),
            body: (s.body || '').split('\n').map((l) => l.trim()).filter(Boolean).join('\n'),
            ...(s.highlight?.trim() ? { highlight: s.highlight.trim() } : {}),
            ...(s.stayTable ? { stayTable: true } : {}),
        }))
        .filter((s) => s.title || s.body || s.highlight);
    if (sections.length === 0) return null;
    const closing = (n?.closing || '').trim();
    return { sections, ...(closing ? { closing } : {}) };
}

/** The tour's own 注意事項, or the common ones (admin-edited, commonContent.ts), or the built-in defaults. */
export const resolveNotices = (n: TourNotices | null | undefined, common?: TourNotices | null): TourNotices => cleanNotices(n) ?? common ?? DEFAULT_NOTICES;

/** A long bullet list shows this many lines before 「すべて見る」. */
export const NOTICE_LINES_SHOWN = 4;
