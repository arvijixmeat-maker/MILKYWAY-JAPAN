/**
 * /guide/sample — 가이드 화면 견본(가짜 예약). 서버 · DB 를 전혀 거치지 않는다.
 * 관리자가 디자인을 휴대폰으로 확인하거나 새 가이드에게 「이렇게 보여요」라고 보여 줄 때 쓴다.
 */
export const GUIDE_SAMPLE_TOKEN = 'sample';

const stay = (name: string, roomType: string, address: string) => ({
    name, altName: '', roomType, type: 'ger', address, phone: '+976 9900 0000',
    checkIn: '14:00', checkOut: '11:00', mapUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`,
    roomCount: 2, occupancy: '2名1室',
});

/** 오늘(몽골 시각) 기준으로 날짜를 옮긴 견본 — 언제 열어도 「투어 2일째」 화면이 보인다. */
const iso = (offset: number) => {
    const u = new Date(Date.now() + 8 * 3600000);
    const d = new Date(Date.UTC(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate() + offset));
    return d.toISOString().slice(0, 10);
};


export const guideSample = () => ({
    sample: true,
    calcKey: 'sample',
    settlement: {
        status: 'editing' as const,
        rows: [
            { id: 's1', day: 1, name: 'Гандан хийдийн тасалбар', cat: 'entry', qty: 5, unit: 10000, actual: 50000 },
            { id: 's2', day: 1, name: 'Blue Sky Hotel', cat: 'stay', qty: 2, unit: 180000, actual: 360000 },
            { id: 's3', day: 2, name: 'Өдрийн хоол', cat: 'meal', qty: 5, unit: 25000, actual: 125000 },
            { id: 's4', day: 2, name: 'Шатахуун', cat: 'fuel', qty: 1, unit: 300000, actual: null },
            { id: 's5', day: 2, name: 'Gobi Mirage Camp', cat: 'stay', qty: 2, unit: 150000, actual: null },
            { id: 's6', day: 3, name: 'Өдрийн хоол', cat: 'meal', qty: 5, unit: 25000, actual: null },
            { id: 's7', day: 3, name: 'Тэмээ унах', cat: 'activity', qty: 4, unit: 30000, actual: null },
            { id: 's8', day: 3, name: 'Шатахуун', cat: 'fuel', qty: 1, unit: 150000, actual: null },
            { id: 's9', day: 3, name: 'Gobi Mirage Camp', cat: 'stay', qty: 2, unit: 150000, actual: null },
            { id: 's10', day: 4, name: 'Үндэсний урлагийн тоглолт', cat: 'activity', qty: 5, unit: 20000, actual: null },
            { id: 's11', day: 4, name: 'Blue Sky Hotel', cat: 'stay', qty: 2, unit: 180000, actual: null },
            { id: 's12', name: 'Гажо', cat: 'staff', qty: 5, unit: 400000, actual: null, noRc: true },
            { id: 's13', name: 'Ус', cat: 'other', qty: 1, unit: 40000, actual: null },
            { id: 'g1', day: 2, name: 'Нэмэлт шатахуун', cat: 'fuel', qty: 0, unit: 0, actual: 80000, byGuide: true },
        ],
        guideNote: '',
        photos: [] as { id: string; at: string; rowId?: string }[],
    },
    tour: {
        reservationNumber: 'MW-SAMPLE',
        productName: 'ゴビ砂漠と星空 4泊5日（見本）',
        leadName: '見本 太郎',
        travelers: 4,
        startDate: iso(-1),
        endDate: iso(3),
        arrival: { date: iso(-1), time: '13:30', flight: 'OM502' },
        departure: { date: iso(3), time: '08:00', flight: 'OM501' },
        pickupAt: `${iso(-1)}T13:30`,
        pickupFlight: 'OM502',
        customerNote: '星空の写真をたくさん撮りたいです。1名は乗り物酔いしやすいので前の席希望。連絡先 ［電話番号非表示］',
        fieldNote: '2日目の昼食は遊牧民のお宅でホルホグ。',
        guideName: '見本ガイド',
        vehicle: { type: 'ランドクルーザー', plate: '00-00 УБА' },
        driver: { name: 'ドライバー（見本）', phone: '+976 9900 0001' },
    },
    days: [
        { day: 1, date: '', title: 'ウランバートル到着', region: 'ウランバートル', summary: '空港でお迎え後、市内観光。', activities: [{ time: '14:30', title: 'ガンダン寺', description: '' }, { time: '17:00', title: 'ザイサン・トルゴイ', description: '夕方の市内眺望' }], meals: { dinner: 'モンゴル料理' }, stay: stay('Blue Sky Hotel', '4つ星ホテル（2名1室）', 'Peace Ave 17, Ulaanbaatar') },
        { day: 2, date: '', title: 'ゴビへ移動', region: '南ゴビ', summary: '国内線または陸路で南ゴビへ。', move: '車で約8時間', activities: [{ time: '', title: '遊牧民宅訪問', description: '馬乳酒の試飲' }], meals: { breakfast: true, lunch: 'ホルホグ', dinner: true }, stay: stay('Gobi Mirage Camp', '高級ゲル（2名1室）', 'Dalanzadgad, Umnugovi') },
        { day: 3, date: '', title: 'ホンゴル砂丘', region: '南ゴビ', summary: 'ラクダ乗りと砂丘の夕日、夜は星空観察。', activities: [{ time: '16:00', title: 'ラクダ乗り', description: '' }, { time: '21:30', title: '星空観察', description: '' }], meals: { breakfast: true, lunch: true, dinner: true }, stay: stay('Gobi Mirage Camp', '高級ゲル（2名1室）', 'Dalanzadgad, Umnugovi') },
        { day: 4, date: '', title: 'ウランバートルへ戻る', region: 'ウランバートル', summary: '市内でお土産と民族ショー。', activities: [{ time: '18:00', title: '民族ショー', description: '' }], meals: { breakfast: true, dinner: true }, stay: stay('Blue Sky Hotel', '4つ星ホテル（2名1室）', 'Peace Ave 17, Ulaanbaatar') },
        { day: 5, date: '', title: '帰国', region: 'ウランバートル', summary: '空港へお送り。', activities: [], meals: { breakfast: '朝食ボックス' }, stay: null },
    ],
    balance: { amount: 180000, got: false, gotYen: 0, gotAt: '', collected: false, canSave: true, officeDone: false, receipt: null, canSign: true, cash: { yen: 180000, rate: 22.4, amount: 0, ready: false } },
});
