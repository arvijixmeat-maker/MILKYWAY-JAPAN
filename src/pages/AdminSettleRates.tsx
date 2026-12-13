import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ChevronDown, History, ListPlus, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { AdminLayout } from '../components/admin/AdminLayout';
import { Button, Input, Modal, Notice, Select } from '../components/admin/ui';
import { fmtAdminDateTime } from '../components/admin/ui/date';
import { api } from '../lib/api';
import { useSettleLang } from '../components/admin/settleLang';
import { Bar, LangSwitch, Stepper, eyebrow, panel, tugOf, useMontserrat, yenOf } from '../components/admin/settleShared';

/**
 * 정산 단가표 (2026-12-12 오너 요청, 같은 날 「몇 박 몇 일을 넣으면 가이드 링크처럼 깔끔하게」로 다시 짬) — `/admin/settle-rates`.
 * 서버 규칙 functions/lib/settleRates.ts. 비용 담당 관리자가 단가(₮)를 적어 두면 가이드를 배정할 때 정산서 초안이 저절로 만들어진다.
 * 화면: 왼쪽 「투어 계산기」(박 · 인원 → 지금 단가로 분류별 경비, 서버 draftFromItinerary 와 같은 규칙을 단순하게 — 점심은 매일,
 * 숙소 방 수 = 인원 ÷ 2 올림) · 오른쪽 기본 값(휘발유 1L · 환율) + 분류 칩 + 항목 카드 목록(누르면 고치기 창).
 * 고친 것은 아래 저장 막대로 한 번에 저장. 화면 글자는 몽골어 기본 · 한국어 전환(`useSettleLang`).
 */

type Cat = 'meal' | 'entry' | 'activity' | 'fuel' | 'stay' | 'staff' | 'other';
type Basis = 'person' | 'once' | 'day' | 'personDay' | 'night';
const BASES: Basis[] = ['once', 'person', 'day', 'personDay', 'night'];
interface RateItem {
    id: string; cat: Cat; name: string; label: string; price: number; keywords: string[];
    basis?: Basis; minDays?: number; split?: boolean; staff?: boolean; role?: 'guide' | 'driver'; hotelId?: string; liters?: number; mode?: Mode; active: boolean;
}
type Mode = 'auto' | 'pick';
/** 서버 settleRates.modeOf 와 같은 기본값 */
const modeOf = (i: RateItem): Mode => i.mode || (i.cat === 'other' || i.cat === 'staff' || i.cat === 'fuel' ? 'auto' : (i.keywords.length || i.hotelId ? 'auto' : 'pick'));
interface Rates { items: RateItem[]; fuelPerLiter: number; yenRate?: number; updatedAt: string; updatedBy: string; history: { at: string; by: string; summary: string }[] }

/** 공통 항목을 맨 앞에 — 한 번 넣어 두면 모든 투어에 저절로 들어가는 것 */
const CATS: Cat[] = ['other', 'meal', 'entry', 'activity', 'fuel', 'stay', 'staff'];

const T = {
    ko: {
        title: '정산 단가표',
        desc: '여기 단가로 가이드 배정 때 경비 정산서 초안이 저절로 만들어집니다. 금액은 투그릭(₮).',
        cat: { meal: '식사', entry: '입장료', activity: '체험', fuel: '연료', stay: '숙박', staff: '인건비', other: '공통 항목' } as Record<Cat, string>,
        help: {
            meal: '점심이 있는 날마다 1인 단가 × 인원. 점심 글에 키워드가 있으면 그 항목(예: 샌드위치), 키워드가 없는 항목은 기본 점심.',
            entry: '그날 일정 제목 · 내용에 키워드가 있으면 1인 단가 × 인원.',
            activity: '그날 일정에 키워드(승마 · 낙타 · 유목민 방문 …)가 있으면 1인 단가 × 인원.',
            fuel: '그날 일정에 키워드가 맞는 코스: 정액이 있으면 정액, 없으면 리터 × 리터당 휘발유 값. 키워드 없는 코스 = 다른 날 기본.',
            stay: '숙소 이름 키워드 또는 호텔 마스터 연결 → 1실 1박 단가 × 방 수.',
            staff: '가이드 · 기사 하루 일당 × 일수.',
            other: '한 번만 넣어 두면 모든 투어 정산서에 저절로 들어갑니다. 계산 방식만 고르면 인원 · 일수는 투어마다 알아서 맞춰요. 「찾을 말」을 적으면 일정에 그 말이 있는 날 · 투어에만, 「최소 일수」를 적으면 그보다 긴 투어에만 들어갑니다.',
        } as Record<Cat, string>,
        name: '이름(관리자용)', label: '가이드에게 보이는 이름', labelHint: '몽골어로 적어 주세요 (한글 불가)', price: '단가 ₮', keywords: '찾을 말(쉼표로)',
        staff: '가이드 · 기사 포함', liters: '하루 리터', role: '역할', guide: '가이드', driver: '기사', basis: '계산',
        basisOpt: { once: '투어당 한 번', person: '1인당', day: '하루마다', personDay: '1인 × 하루', night: '1박마다' } as Record<Basis, string>,
        cond: '찾을 말(비우면 모든 투어)', minDays: '최소 일수', split: '날짜별로', example: '예시', exampleOf: (p: number, d: number) => `계산 예시: ${p}명 · ${d}일 투어`, people: '명', days: '일',
        seedCommon: '자주 쓰는 공통 항목 넣기',
        hotel: '호텔 마스터', noHotel: '연결 안 함', active: '사용', add: '항목 추가', addHotels: '호텔 마스터에서 한 번에 추가',
        seed: '기본 항목 넣기', seedHint: '아직 항목이 없습니다. 「기본 항목 넣기」로 자주 쓰는 항목을 넣고 단가만 채워도 됩니다.',
        fuelPerLiter: '휘발유 1리터 ₮', save: '저장', saving: '저장 중…', saved: '저장했습니다.', unsaved: '저장하지 않은 변경이 있습니다.',
        last: '마지막 수정', history: '변경 이력', noHistory: '아직 이력이 없습니다.', empty: '이 분류에 항목이 없습니다.', del: '삭제',
        loading: '불러오는 중…',
        calc: '투어 계산기', calcDesc: '박 · 인원을 고르면 지금 단가로 그 투어 경비가 바로 계산됩니다.', nightsL: '박', peopleL: '인원', roomsL: '방',
        nightsDays: (n: number, d: number) => `${n}박 ${d}일`, total: '예상 경비', perPerson: '1인당', perDay: '하루', inYen: '엔으로',
        lunch: '점심', route: '연료 코스', stayPick: '숙소', extras: '찾을 말이 있는 항목 (일정에 있을 때만)', none: '없음',
        noPrice: '단가 없음', missingN: (n: number) => `단가 없는 항목 ${n}개 — 계산에서 0으로 봅니다`, basics: '기본 값',
        yenRate: '환율 ¥1 = ₮', yenHint: '수익 계산에 씁니다. 투어마다 따로 바꿀 수 있어요.', ratesL: '단가', newItem: '새 항목', apply: '적용', cancel: '취소',
        revert: '되돌리기', changes: (n: number) => `저장하지 않은 변경 ${n}건`, inactive: '사용 안 함', guideSees: '가이드 화면', kwShort: '찾을 말',
        perNight: '1실 1박', perDayUnit: '하루', fixed: '정액', calcBy: (d: number) => `${d}일 기준`, roomsAuto: (n: number) => `방 ${n}개`,
        noItems: '항목이 없어 계산할 수 없습니다. 오른쪽에서 단가를 넣어 주세요.', historyN: (n: number) => `변경 이력 ${n}`,
        mode: '정산서에 넣는 때', modeAuto: '모든 투어에 자동', modePick: '정산 때 골라 넣기',
        modeAutoHint: '가이드를 배정하면 초안에 저절로 들어갑니다.', modePickHint: '정산서 「단가표에서 고르기」에서 날짜를 고르고 눌러 넣습니다.',
        pickBadge: '골라 넣기', advanced: '자동으로 넣을 조건 (선택)',
    },
    mn: {
        title: 'Зардлын үнийн жагсаалт',
        desc: 'Хөтөч томилоход энэ үнээр зардлын тооцооны ноорог автоматаар гарна. Дүн төгрөгөөр (₮).',
        cat: { meal: 'Хоол', entry: 'Тасалбар', activity: 'Үйл ажиллагаа', fuel: 'Шатахуун', stay: 'Байр', staff: 'Цалин', other: 'Нийтлэг зардал' } as Record<Cat, string>,
        help: {
            meal: 'Өдрийн хоолтой өдөр бүр: 1 хүний үнэ × хүний тоо. Түлхүүр үг таарвал тэр (жишээ: сэндвич), түлхүүр үггүй нь үндсэн өдрийн хоол.',
            entry: 'Тухайн өдрийн хөтөлбөрт түлхүүр үг байвал 1 хүний үнэ × хүний тоо.',
            activity: 'Тухайн өдрийн хөтөлбөрт түлхүүр үг (морь · тэмээ · малчин айл …) байвал 1 хүний үнэ × хүний тоо.',
            fuel: 'Түлхүүр үг таарсан маршрут: тогтмол дүн байвал түүгээр, үгүй бол литр × 1 литрийн үнэ. Түлхүүр үггүй нь бусад өдрийн үндсэн.',
            stay: 'Байрны нэрийн түлхүүр үг эсвэл зочид буудлын бүртгэл → 1 өрөө 1 шөнийн үнэ × өрөөний тоо.',
            staff: 'Хөтөч · жолоочийн өдрийн цалин × өдөр.',
            other: 'Нэг удаа оруулахад бүх аялалын тооцоонд автоматаар орно. Тооцох аргаа сонговол хүн · өдрийг аялал бүрт тааруулна. 「Түлхүүр үг」 бичвэл хөтөлбөрт тэр үг орсон өдөр · аялалд л, 「Хамгийн бага өдөр」 бичвэл түүнээс урт аялалд л орно.',
        } as Record<Cat, string>,
        name: 'Нэр (ажилтанд)', label: 'Хөтөчид харагдах нэр', labelHint: 'Монголоор бичнэ үү (солонгос үсэг болохгүй)', price: 'Үнэ ₮', keywords: 'Түлхүүр үг (таслалаар)',
        staff: 'Хөтөч · жолооч орно', liters: 'Өдрийн литр', role: 'Үүрэг', guide: 'Хөтөч', driver: 'Жолооч', basis: 'Тооцоо',
        basisOpt: { once: 'Аялалд нэг удаа', person: '1 хүнд', day: 'Өдөр бүр', personDay: '1 хүн × өдөр', night: 'Шөнө бүр' } as Record<Basis, string>,
        cond: 'Түлхүүр үг (хоосон бол бүх аялал)', minDays: 'Хамгийн бага өдөр', split: 'Өдрөөр', example: 'Жишээ', exampleOf: (p: number, d: number) => `Тооцооны жишээ: ${p} хүн · ${d} өдөр`, people: 'хүн', days: 'өдөр',
        seedCommon: 'Түгээмэл нийтлэг зардал нэмэх',
        hotel: 'Зочид буудал', noHotel: 'Холбохгүй', active: 'Ашиглах', add: 'Мөр нэмэх', addHotels: 'Зочид буудлуудыг бүгдийг нэмэх',
        seed: 'Үндсэн мөрүүд нэмэх', seedHint: 'Одоогоор мөр алга. 「Үндсэн мөрүүд нэмэх」 дарж үнээ бөглөхөд болно.',
        fuelPerLiter: 'Бензин 1 литр ₮', save: 'Хадгалах', saving: 'Хадгалж байна…', saved: 'Хадгаллаа.', unsaved: 'Хадгалаагүй өөрчлөлт байна.',
        last: 'Сүүлд засварласан', history: 'Өөрчлөлтийн түүх', noHistory: 'Түүх алга.', empty: 'Энэ ангилалд мөр алга.', del: 'Устгах',
        loading: 'Ачаалж байна…',
        calc: 'Аяллын тооцоолуур', calcDesc: 'Шөнө, хүний тоог сонгоход одоогийн үнээр аяллын зардал шууд гарна.', nightsL: 'Шөнө', peopleL: 'Хүн', roomsL: 'Өрөө',
        nightsDays: (n: number, d: number) => `${n} шөнө ${d} өдөр`, total: 'Тооцоот зардал', perPerson: '1 хүнд', perDay: 'Өдөрт', inYen: 'Иенээр',
        lunch: 'Өдрийн хоол', route: 'Шатахууны маршрут', stayPick: 'Байр', extras: 'Түлхүүр үгтэй мөр (хөтөлбөрт байвал)', none: 'Байхгүй',
        noPrice: 'Үнэ байхгүй', missingN: (n: number) => `Үнэгүй ${n} мөр — тооцоонд 0 гэж үзнэ`, basics: 'Үндсэн утга',
        yenRate: 'Ханш ¥1 = ₮', yenHint: 'Ашгийн тооцоонд ашиглана. Аялал бүрт тусад нь өөрчилж болно.', ratesL: 'Үнэ', newItem: 'Шинэ мөр', apply: 'Хэрэглэх', cancel: 'Болих',
        revert: 'Буцаах', changes: (n: number) => `Хадгалаагүй ${n} өөрчлөлт`, inactive: 'Ашиглахгүй', guideSees: 'Хөтөчид', kwShort: 'Түлхүүр үг',
        perNight: '1 өрөө 1 шөнө', perDayUnit: 'Өдөрт', fixed: 'Тогтмол', calcBy: (d: number) => `${d} өдрөөр`, roomsAuto: (n: number) => `${n} өрөө`,
        noItems: 'Мөр алга тул тооцох боломжгүй. Баруун талд үнээ оруулна уу.', historyN: (n: number) => `Өөрчлөлтийн түүх ${n}`,
        mode: 'Тооцоонд орох үе', modeAuto: 'Бүх аялалд автомат', modePick: 'Тооцоо хийхдээ сонгох',
        modeAutoHint: 'Хөтөч томилоход ноорогт автоматаар орно.', modePickHint: 'Тооцооны 「Үнийн жагсаалтаас сонгох」 дээр өдрөө сонгоод дарж нэмнэ.',
        pickBadge: 'Сонгож нэмэх', advanced: 'Автоматаар оруулах нөхцөл (заавал биш)',
    },
};

const HANGUL = /[ᄀ-ᇿ㄰-㆏가-힯]/;
const newId = () => `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const num = (v: string) => { const n = Number(String(v).replace(/[^\d.]/g, '')); return Number.isFinite(n) ? n : 0; };
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const blank = (cat: Cat): RateItem => ({
    id: newId(), cat, name: '', label: '', price: 0, keywords: [], active: true,
    ...(cat === 'other' ? { basis: 'once' as Basis } : {}), ...(cat === 'staff' ? { role: 'guide' as const } : {}),
});

/** 처음 쓸 때 넣는 자주 쓰는 항목(단가는 비워 둠) — 키워드는 일정 글(일본어)과 몽골어 */
const SEED_ITEMS = (): RateItem[] => [
    { ...blank('meal'), name: 'Өдрийн хоол (ресторан)', label: 'Өдрийн хоол', mode: 'auto' },
    { ...blank('meal'), name: 'Сэндвич өдрийн хоол', label: 'Сэндвич', keywords: ['サンドイッチ', 'сэндвич'] },
    { ...blank('entry'), name: 'Чингисийн морьт хөшөө', label: 'Чингис хааны морьт хөшөө - тасалбар', keywords: ['騎馬像'] },
    { ...blank('entry'), name: 'Мэлхий хад, Тэрэлж', label: 'Тэрэлжийн байгалийн цогцолбор - тасалбар', keywords: ['テレルジ'] },
    { ...blank('activity'), name: 'Морь', label: 'Морь унах', keywords: ['乗馬', 'морь'] },
    { ...blank('activity'), name: 'Тэмээ', label: 'Тэмээ унах', keywords: ['ラクダ', 'тэмээ'] },
    { ...blank('activity'), name: 'Малчин айл', label: 'Малчин айлд зочлох', keywords: ['遊牧民', 'малчин'] },
    { ...blank('activity'), name: 'Нохой чарга', label: 'Нохой чарга', keywords: ['犬ぞり', 'нохой чарга'] },
    { ...blank('fuel'), name: 'Үндсэн (өдөрт)', label: 'Шатахуун', liters: 40 },
    { ...blank('fuel'), name: 'Говийн маршрут (өдөрт)', label: 'Шатахуун (Говь)', keywords: ['ゴビ'], liters: 70 },
    { ...blank('staff'), name: 'Хөтөчийн цалин', label: 'Хөтөчийн өдрийн цалин', role: 'guide' },
    { ...blank('staff'), name: 'Жолоочийн цалин', label: 'Жолоочийн өдрийн цалин', role: 'driver' },
    ...COMMON_SEED(),
];

/** 공통 항목 기본 — 단가는 비워 둠 */
const COMMON_SEED = (): RateItem[] => [
    { ...blank('other'), name: 'Ус', label: 'Ус', basis: 'personDay', staff: true },
    { ...blank('other'), name: 'Кофе, амттан', label: 'Кофе, амттан', basis: 'once' },
    { ...blank('other'), name: 'Салфетка, цаас', label: 'Нойтон салфетка, цаас', basis: 'once' },
    { ...blank('other'), name: 'Нисэх буудлын зогсоол', label: 'Нисэх буудлын зогсоолын төлбөр', basis: 'once' },
    { ...blank('other'), name: 'Замын хураамж', label: 'Замын хураамж', basis: 'day' },
];

/** 공통 항목 한 줄이 「인원 · 일수」 투어에서 몇 개로 계산되는지(서버 draftFromItinerary 와 같은 규칙, 찾을 말은 모든 날 맞는 것으로 봄) */
const commonQty = (i: RateItem, people: number, days: number) => {
    if (i.minDays && days < i.minDays) return 0;
    const ppl = people + (i.staff ? 2 : 0);
    switch (i.basis || 'once') {
        case 'person': return ppl;
        case 'day': return days;
        case 'personDay': return ppl * days;
        case 'night': return Math.max(days - 1, 0);
        default: return 1;
    }
};

type TT = (typeof T)['ko'] | (typeof T)['mn'];
interface Line { id: string; cat: Cat; label: string; qty: number; unit: number; amount: number; noRate: boolean; how: string }
type Pick = { meal: string | null; fuel: string | null; stay: string | null };
const NONE = '-';

/** 기본 선택: 찾을 말이 없는 첫 항목, 없으면 첫 항목 */
const auto = (list: RateItem[]) => list.find((i) => !i.keywords.length) || list[0];
const resolve = (list: RateItem[], id: string | null) => (id === NONE ? undefined : (id && list.find((i) => i.id === id)) || auto(list));

const simulate = (items: RateItem[], fuelPerLiter: number, nights: number, people: number, pick: Pick, extras: Set<string>, t: TT): Line[] => {
    const days = nights + 1;
    const on = items.filter((i) => i.active);
    const of = (c: Cat) => on.filter((i) => i.cat === c);
    const ppl = (i: RateItem) => people + (i.staff ? 2 : 0);
    const out: Line[] = [];
    const add = (i: RateItem, qty: number, unit: number, how: string, noRate = !unit) =>
        qty > 0 && out.push({ id: i.id, cat: i.cat, label: i.label || i.name || '—', qty, unit, amount: Math.round(qty * unit), noRate, how });
    const meal = resolve(of('meal'), pick.meal);
    if (meal) add(meal, ppl(meal) * days, meal.price, `${ppl(meal)}${t.people} × ${days}${t.days}`);
    [...of('entry'), ...of('activity')].filter((i) => extras.has(i.id)).forEach((i) => add(i, ppl(i), i.price, `${ppl(i)}${t.people}`));
    const fuel = resolve(of('fuel'), pick.fuel);
    if (fuel) {
        if (fuel.price) add(fuel, days, fuel.price, `${days}${t.days}`);
        else if (fuel.liters) add(fuel, fuel.liters * days, fuelPerLiter, `${fuel.liters}L × ${days}${t.days}`, !fuelPerLiter);
        else add(fuel, days, 0, `${days}${t.days}`, true);
    }
    const stay = resolve(of('stay'), pick.stay);
    const rooms = Math.ceil(people / 2);
    if (stay && nights > 0) add(stay, rooms * nights, stay.price, `${t.roomsAuto(rooms)} × ${nights}${t.nightsL}`);
    of('staff').forEach((i) => add(i, days, i.price, `${days}${t.days}`));
    of('other').filter((i) => !i.keywords.length || extras.has(i.id)).forEach((i) => {
        const q = commonQty(i, people, days);
        add(i, q, i.price, t.basisOpt[i.basis || 'once']);
    });
    return out;
};

const unitWord = (i: RateItem, t: TT) => {
    if (i.cat === 'other') return t.basisOpt[i.basis || 'once'];
    if (i.cat === 'meal' || i.cat === 'entry' || i.cat === 'activity') return t.basisOpt.person;
    if (i.cat === 'stay') return t.perNight;
    if (i.cat === 'fuel') return i.price ? `${t.perDayUnit} · ${t.fixed}` : t.perDayUnit;
    return t.perDayUnit;
};

/** 항목 카드의 둘째 줄 — 계산에 쓰는 조건만 짧게 */
const subOf = (i: RateItem, t: TT, hotels: Record<string, string>) => {
    const bits: string[] = [];
    if (modeOf(i) === 'pick') bits.push(t.pickBadge);
    if (i.label && i.label !== i.name) bits.push(`${t.guideSees}: ${i.label}`);
    if (i.cat === 'staff') bits.push(i.role === 'driver' ? t.driver : t.guide);
    if (i.cat === 'fuel' && !i.price && i.liters) bits.push(`${i.liters}L/${t.perDayUnit}`);
    if (i.cat === 'stay' && i.hotelId) bits.push(hotels[i.hotelId] || t.hotel);
    if (i.keywords.length) bits.push(`${t.kwShort}: ${i.keywords.join(', ')}`);
    if (i.minDays) bits.push(`${t.minDays} ${i.minDays}`);
    if (i.staff) bits.push(t.staff);
    return bits.join(' · ');
};

/** 고치기 창 — 분류에 맞는 칸만 */
const ItemEditor: React.FC<{ item: RateItem; isNew: boolean; t: TT; hotels: { id: string; name: string }[]; onApply: (i: RateItem) => void; onDelete: () => void; onClose: () => void }> = ({
    item, isNew, t, hotels, onApply, onDelete, onClose,
}) => {
    const [d, setD] = useState<RateItem>(item);
    const [kw, setKw] = useState(item.keywords.join(', '));
    const set = (p: Partial<RateItem>) => setD((x) => ({ ...x, ...p }));
    const daily = d.basis === 'day' || d.basis === 'personDay' || d.basis === 'night';
    const mode = modeOf({ ...d, keywords: kw.split(/[,、，]/).map((k) => k.trim()).filter(Boolean) });
    const bad = HANGUL.test(d.label);
    // 골라 넣기로 바꾸면 찾을 말은 쓰지 않음(남겨 두면 다시 자동으로 바꿀 때 그대로)
    const apply = () => onApply({ ...d, mode, keywords: kw.split(/[,、，]/).map((k) => k.trim()).filter(Boolean).slice(0, 12) });
    const check = (label: string, checked: boolean, onChange: (v: boolean) => void, disabled = false) => (
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14, opacity: disabled ? 0.5 : 1 }}>
            <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} style={{ width: 18, height: 18 }} />{label}
        </label>
    );
    return (
        <Modal open onClose={onClose} title={isNew ? `${t.newItem} · ${t.cat[d.cat]}` : t.cat[d.cat]} size="md"
            footer={<>
                {!isNew && <Button variant="danger" icon={<Trash2 size={14} strokeWidth={1.5} />} onClick={onDelete}>{t.del}</Button>}
                <span style={{ flex: 1 }} />
                <Button onClick={onClose}>{t.cancel}</Button>
                <Button variant="primary" onClick={apply} disabled={bad || !(d.name.trim() || d.label.trim())}>{t.apply}</Button>
            </>}>
            <div style={{ display: 'grid', gap: 14 }}>
                <Input label={t.name} value={d.name} maxLength={80} onChange={(e) => set({ name: e.target.value })} />
                <Input label={t.label} value={d.label} maxLength={80} placeholder={t.labelHint} error={bad ? t.labelHint : undefined} onChange={(e) => set({ label: e.target.value })} />
                <div style={{ display: 'grid', gap: 6 }}>
                    <span style={{ fontSize: 13, fontWeight: 700 }}>{t.mode}</span>
                    <div className="st-seg" role="radiogroup" aria-label={t.mode}>
                        {(['auto', 'pick'] as Mode[]).map((m) => (
                            <button key={m} type="button" role="radio" aria-checked={mode === m} className={mode === m ? 'on' : ''} onClick={() => set({ mode: m })}>
                                {m === 'auto' ? t.modeAuto : t.modePick}
                            </button>
                        ))}
                    </div>
                    <span style={{ fontSize: 12, color: 'var(--mw-muted)', lineHeight: 1.5 }}>{mode === 'auto' ? t.modeAutoHint : t.modePickHint}</span>
                </div>
                <div className="st-grid2">
                    <Input label={d.cat === 'fuel' ? `${t.price} (${t.fixed})` : t.price} inputMode="numeric" value={d.price ? d.price.toLocaleString('ja-JP') : ''} placeholder="0"
                        onChange={(e) => set({ price: num(e.target.value) })} />
                    {d.cat === 'other' && (
                        <Select label={t.basis} value={d.basis || 'once'} options={BASES.map((b) => ({ value: b, label: t.basisOpt[b] }))}
                            onChange={(e) => { const b = e.target.value as Basis; set({ basis: b, ...(b === 'day' || b === 'personDay' || b === 'night' ? {} : { split: undefined }) }); }} />
                    )}
                    {d.cat === 'fuel' && <Input label={t.liters} inputMode="decimal" value={d.liters || ''} placeholder="L" onChange={(e) => set({ liters: num(e.target.value) || undefined })} />}
                    {d.cat === 'staff' && (
                        <Select label={t.role} value={d.role || 'guide'} options={[{ value: 'guide', label: t.guide }, { value: 'driver', label: t.driver }]}
                            onChange={(e) => set({ role: e.target.value === 'driver' ? 'driver' : 'guide' })} />
                    )}
                    {d.cat === 'stay' && (
                        <Select label={t.hotel} value={d.hotelId || ''} options={[{ value: '', label: t.noHotel }, ...hotels.map((h) => ({ value: h.id, label: h.name }))]}
                            onChange={(e) => set({ hotelId: e.target.value || undefined })} />
                    )}
                </div>
                {d.cat !== 'staff' && mode === 'auto' && (
                    <details open={!!kw.trim()} style={{ display: 'grid', gap: 8 }}>
                        <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 700 }}>{t.advanced}</summary>
                        <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
                            <Input label={d.cat === 'other' ? t.cond : t.keywords} value={kw} maxLength={300} onChange={(e) => setKw(e.target.value)} />
                            <p style={{ margin: 0, fontSize: 12, color: 'var(--mw-muted)', lineHeight: 1.6 }}>{t.help[d.cat]}</p>
                        </div>
                    </details>
                )}
                {d.cat === 'other' && (
                    <div className="st-grid2">
                        <Input label={t.minDays} inputMode="numeric" value={d.minDays || ''} placeholder="-" onChange={(e) => set({ minDays: num(e.target.value) > 1 ? Math.round(num(e.target.value)) : undefined })} />
                        <div style={{ display: 'grid', alignContent: 'end', paddingBottom: 12 }}>{check(t.split, !!d.split, (v) => set({ split: v || undefined }), !daily)}</div>
                    </div>
                )}
                {(d.cat === 'meal' || d.cat === 'entry' || d.cat === 'activity' || d.cat === 'other') &&
                    check(t.staff, !!d.staff, (v) => set({ staff: v }), d.cat === 'other' && d.basis !== 'person' && d.basis !== 'personDay')}
                {check(t.active, d.active, (v) => set({ active: v }))}
            </div>
        </Modal>
    );
};

const ChipRow: React.FC<{ label: string; options: { id: string; text: string }[]; value: string | undefined; onPick: (id: string) => void; none?: string }> = ({ label, options, value, onPick, none }) => (
    options.length === 0 ? null : (
        <div style={{ display: 'grid', gap: 6 }}>
            <span style={eyebrow}>{label}</span>
            <div className="st-chips">
                {none && <button type="button" className={`st-chip${value === undefined ? ' on' : ''}`} onClick={() => onPick(NONE)}>{none}</button>}
                {options.map((o) => <button key={o.id} type="button" className={`st-chip${value === o.id ? ' on' : ''}`} onClick={() => onPick(o.id)}>{o.text}</button>)}
            </div>
        </div>
    )
);

const AdminSettleRates: React.FC = () => {
    useMontserrat();
    const { lang, setLang } = useSettleLang();
    const t: TT = T[lang];
    const [rates, setRates] = useState<Rates | null>(null);
    const [items, setItems] = useState<RateItem[]>([]);
    const [fuelPerLiter, setFuel] = useState(0);
    const [yenRate, setYen] = useState(0);
    const [cat, setCat] = useState<Cat>('other');
    const [hotels, setHotels] = useState<{ id: string; name: string }[]>([]);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [editing, setEditing] = useState<{ item: RateItem; isNew: boolean } | null>(null);
    const [nights, setNights] = useState(3);
    const [people, setPeople] = useState(4);
    const [pick, setPick] = useState<Pick>({ meal: null, fuel: null, stay: null });
    const [extras, setExtras] = useState<Set<string>>(new Set());
    const [open, setOpen] = useState<Set<Cat>>(new Set());

    const load = useCallback(async () => {
        setError('');
        try {
            const [res, hs] = await Promise.all([api.settlements.rates(), api.hotels.list().catch(() => [])]);
            const r: Rates = res?.rates;
            setRates(r); setItems(r?.items || []); setFuel(r?.fuelPerLiter || 0); setYen(r?.yenRate || 0);
            setHotels((Array.isArray(hs) ? hs : []).filter((h: any) => h?.id).map((h: any) => ({ id: String(h.id), name: String(h.name_kr || h.nameKr || h.name || h.id) })));
        } catch (e) { setError(errText(e)); }
    }, []);
    useEffect(() => { void load(); }, [load]);

    const changes = useMemo(() => {
        if (!rates) return 0;
        const before = new Map(rates.items.map((i) => [i.id, JSON.stringify(i)]));
        let n = items.filter((i) => before.get(i.id) !== JSON.stringify(i)).length;
        n += rates.items.filter((i) => !items.some((x) => x.id === i.id)).length;
        if (fuelPerLiter !== rates.fuelPerLiter) n++;
        if (yenRate !== (rates.yenRate || 0)) n++;
        return n;
    }, [rates, items, fuelPerLiter, yenRate]);
    const badLabel = items.find((i) => HANGUL.test(i.label));
    const hotelName = useMemo(() => Object.fromEntries(hotels.map((h) => [h.id, h.name])), [hotels]);

    const save = async () => {
        setBusy(true); setError(''); setNotice('');
        try {
            const res = await api.settlements.saveRates({ items, fuelPerLiter, yenRate, baseUpdatedAt: rates?.updatedAt || '' });
            setRates(res.rates); setItems(res.rates.items); setFuel(res.rates.fuelPerLiter); setYen(res.rates.yenRate || 0);
            setNotice(t.saved);
        } catch (e) { setError(errText(e)); } finally { setBusy(false); }
    };
    const revert = () => { if (!rates) return; setItems(rates.items); setFuel(rates.fuelPerLiter); setYen(rates.yenRate || 0); };

    const addHotels = () => {
        const linked = new Set(items.filter((i) => i.cat === 'stay' && i.hotelId).map((i) => i.hotelId));
        setItems((xs) => [...xs, ...hotels.filter((h) => !linked.has(h.id)).map((h) => ({ ...blank('stay'), name: h.name, hotelId: h.id }))]);
    };
    const applyItem = (i: RateItem) => {
        setNotice('');
        setItems((xs) => (xs.some((x) => x.id === i.id) ? xs.map((x) => (x.id === i.id ? i : x)) : [...xs, i]));
        setEditing(null);
    };

    /* 계산기 */
    const days = nights + 1;
    const lines = useMemo(() => simulate(items, fuelPerLiter, nights, people, pick, extras, t), [items, fuelPerLiter, nights, people, pick, extras, t]);
    const total = lines.reduce((a, l) => a + l.amount, 0);
    const missingN = lines.filter((l) => l.noRate).length;
    const byCat = CATS.map((c) => ({ c, lines: lines.filter((l) => l.cat === c) })).filter((g) => g.lines.length)
        .map((g) => ({ ...g, sum: g.lines.reduce((a, l) => a + l.amount, 0) })).sort((a, b) => b.sum - a.sum);
    const active = (c: Cat) => items.filter((i) => i.active && i.cat === c);
    const optional = items.filter((i) => i.active && (i.cat === 'entry' || i.cat === 'activity' || (i.cat === 'other' && i.keywords.length)));
    const chip = (i: RateItem) => ({ id: i.id, text: i.label || i.name || '—' });
    const toggleExtra = (id: string) => setExtras((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

    const list = items.filter((i) => i.cat === cat);

    const calculator = (
        <div style={{ ...panel, padding: 18, display: 'grid', gap: 18 }}>
            <div>
                <div style={{ fontSize: 16, fontWeight: 700 }}>{t.calc}</div>
                <div style={{ fontSize: 12, color: 'var(--mw-muted)', marginTop: 4, lineHeight: 1.5 }}>{t.calcDesc}</div>
            </div>
            <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
                <Stepper label={t.nightsL} value={nights} onChange={setNights} min={0} max={20} />
                <Stepper label={t.peopleL} value={people} onChange={setPeople} min={1} max={30} />
            </div>
            <div style={{ borderTop: '1px solid var(--mw-line)', paddingTop: 16 }}>
                <div style={eyebrow}>{t.nightsDays(nights, days)} · {people}{t.people} · {t.total}</div>
                <div className="st-num" style={{ fontSize: 34, fontWeight: 700, lineHeight: 1.15, marginTop: 6 }}>{tugOf(total)}</div>
                <div className="st-num" style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 13, color: 'var(--mw-muted)', marginTop: 6 }}>
                    <span>{t.perPerson} {tugOf(total / people)}</span>
                    <span>{t.perDay} {tugOf(total / days)}</span>
                    {yenRate > 0 && <span>{t.inYen} ≈ {yenOf(total / yenRate)}</span>}
                </div>
                {missingN > 0 && (
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 10, fontSize: 12, color: 'var(--mw-warn-ink)' }}>
                        <AlertTriangle size={14} strokeWidth={1.8} />{t.missingN(missingN)}
                    </div>
                )}
            </div>
            {lines.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--mw-muted)' }}>{t.noItems}</div>
            ) : (
                <div style={{ display: 'grid', gap: 2 }}>
                    {byCat.map((g) => {
                        const isOpen = open.has(g.c);
                        return (
                            <div key={g.c}>
                                <button type="button" onClick={() => setOpen((s) => { const n = new Set(s); if (n.has(g.c)) n.delete(g.c); else n.add(g.c); return n; })}
                                    aria-expanded={isOpen}
                                    style={{ display: 'grid', gap: 6, width: '100%', padding: '10px 0', border: 0, background: 'none', font: 'inherit', color: 'var(--mw-ink)', cursor: 'pointer', textAlign: 'left' }}>
                                    <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                        <ChevronDown size={15} strokeWidth={1.5} style={{ transform: isOpen ? 'rotate(180deg)' : 'none', color: 'var(--mw-muted)', flex: 'none' }} />
                                        <span style={{ fontSize: 14, fontWeight: 700, flex: 1 }}>{t.cat[g.c]}</span>
                                        {g.lines.some((l) => l.noRate) && <AlertTriangle size={13} strokeWidth={1.8} style={{ color: 'var(--mw-warn-ink)' }} />}
                                        <span className="st-num" style={{ fontSize: 14, fontWeight: 700 }}>{tugOf(g.sum)}</span>
                                    </span>
                                    <Bar ratio={total ? g.sum / total : 0} />
                                </button>
                                {isOpen && (
                                    <div style={{ display: 'grid', gap: 8, padding: '2px 0 12px 23px' }}>
                                        {g.lines.map((l) => (
                                            <div key={l.id} style={{ display: 'flex', gap: 10, alignItems: 'baseline', fontSize: 13 }}>
                                                <span style={{ flex: 1, minWidth: 0 }}>
                                                    {l.label}
                                                    <span className="st-num" style={{ display: 'block', fontSize: 12, color: 'var(--mw-muted)' }}>
                                                        {l.how} × {l.noRate ? t.noPrice : tugOf(l.unit)}
                                                    </span>
                                                </span>
                                                <span className="st-num" style={{ fontWeight: 700, color: l.noRate ? 'var(--mw-warn-ink)' : undefined }}>{tugOf(l.amount)}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
            <div style={{ display: 'grid', gap: 14, borderTop: '1px solid var(--mw-line)', paddingTop: 16 }}>
                <ChipRow label={t.lunch} options={active('meal').map(chip)} value={resolve(active('meal'), pick.meal)?.id} onPick={(id) => setPick((p) => ({ ...p, meal: id }))} none={t.none} />
                <ChipRow label={t.route} options={active('fuel').map(chip)} value={resolve(active('fuel'), pick.fuel)?.id} onPick={(id) => setPick((p) => ({ ...p, fuel: id }))} />
                <ChipRow label={t.stayPick} options={active('stay').map(chip)} value={resolve(active('stay'), pick.stay)?.id} onPick={(id) => setPick((p) => ({ ...p, stay: id }))} none={t.none} />
                {optional.length > 0 && (
                    <div style={{ display: 'grid', gap: 6 }}>
                        <span style={eyebrow}>{t.extras}</span>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {optional.map((i) => (
                                <button key={i.id} type="button" className={`st-chip${extras.has(i.id) ? ' on' : ''}`} aria-pressed={extras.has(i.id)} onClick={() => toggleExtra(i.id)}>
                                    {i.label || i.name}
                                </button>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );

    const editor = (
        <div style={{ display: 'grid', gap: 14 }}>
            <div style={{ ...panel, padding: 16, display: 'grid', gap: 12 }}>
                <div style={{ fontSize: 15, fontWeight: 700 }}>{t.basics}</div>
                <div className="st-grid2">
                    <Input label={t.fuelPerLiter} inputMode="numeric" value={fuelPerLiter ? fuelPerLiter.toLocaleString('ja-JP') : ''} placeholder="0"
                        onChange={(e) => { setNotice(''); setFuel(num(e.target.value)); }} />
                    <Input label={t.yenRate} inputMode="decimal" value={yenRate || ''} placeholder="0" hint={t.yenHint}
                        onChange={(e) => { setNotice(''); setYen(num(e.target.value)); }} />
                </div>
            </div>
            <div style={{ ...panel, overflow: 'hidden' }}>
                <div style={{ padding: '14px 14px 10px', display: 'grid', gap: 10 }}>
                    <div style={{ fontSize: 15, fontWeight: 700 }}>{t.ratesL}</div>
                    <div className="st-chips" role="tablist">
                        {CATS.map((c) => {
                            const n = items.filter((i) => i.cat === c).length;
                            const miss = items.some((i) => i.cat === c && i.active && !i.price && !(c === 'fuel' && i.liters));
                            return (
                                <button key={c} type="button" role="tab" aria-selected={cat === c} className={`st-chip${cat === c ? ' on' : ''}`} onClick={() => setCat(c)}>
                                    {t.cat[c]}<span className="st-num" style={{ fontSize: 12, opacity: 0.75 }}>{n}</span>
                                    {miss && <span aria-label={t.noPrice} style={{ width: 6, height: 6, borderRadius: 999, background: 'var(--mw-warning)' }} />}
                                </button>
                            );
                        })}
                    </div>
                </div>
                <div>
                    {list.map((i) => {
                        const sub = subOf(i, t, hotelName);
                        const priceless = !i.price && !(i.cat === 'fuel' && i.liters);
                        return (
                            <button key={i.id} type="button" className="st-row" onClick={() => setEditing({ item: i, isNew: false })} style={i.active ? undefined : { opacity: 0.5 }}>
                                <span style={{ flex: 1, minWidth: 0 }}>
                                    <span style={{ display: 'block', fontSize: 14, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                        {i.name || i.label || '—'}{!i.active && <span style={{ fontWeight: 400, color: 'var(--mw-muted)', marginLeft: 6, fontSize: 12 }}>{t.inactive}</span>}
                                    </span>
                                    {sub && <span style={{ display: 'block', fontSize: 12, color: 'var(--mw-muted)', marginTop: 2, lineHeight: 1.5 }}>{sub}</span>}
                                </span>
                                <span style={{ textAlign: 'right', flex: 'none' }}>
                                    {priceless ? (
                                        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--mw-warn-ink)', background: 'var(--mw-warn-soft)', borderRadius: 999, padding: '3px 8px' }}>{t.noPrice}</span>
                                    ) : (
                                        <span className="st-num" style={{ display: 'block', fontSize: 15, fontWeight: 700 }}>
                                            {i.cat === 'fuel' && !i.price ? tugOf((i.liters || 0) * fuelPerLiter) : tugOf(i.price)}
                                        </span>
                                    )}
                                    <span style={{ display: 'block', fontSize: 11, color: 'var(--mw-muted)', marginTop: 2 }}>{unitWord(i, t)}</span>
                                </span>
                            </button>
                        );
                    })}
                    {list.length === 0 && <div style={{ padding: '6px 14px 14px', fontSize: 13, color: 'var(--mw-muted)' }}>{t.empty}</div>}
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', padding: 14, borderTop: '1px solid var(--mw-line)' }}>
                    <Button size="sm" icon={<Plus size={14} strokeWidth={1.5} />} onClick={() => setEditing({ item: blank(cat), isNew: true })}>{t.add}</Button>
                    {cat === 'other' && <Button size="sm" variant="soft" icon={<ListPlus size={14} strokeWidth={1.5} />} onClick={() => setItems((xs) => [...xs, ...COMMON_SEED()])}>{t.seedCommon}</Button>}
                    {cat === 'stay' && hotels.length > 0 && <Button size="sm" variant="soft" icon={<ListPlus size={14} strokeWidth={1.5} />} onClick={addHotels}>{t.addHotels}</Button>}
                </div>
            </div>
            {rates && (
                <details style={{ ...panel, padding: '12px 14px' }}>
                    <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <History size={14} strokeWidth={1.5} />{t.historyN(rates.history.length)}
                        {rates.updatedAt && <span style={{ fontWeight: 400, color: 'var(--mw-muted)', marginLeft: 'auto' }}>{fmtAdminDateTime(rates.updatedAt)}{rates.updatedBy ? ` · ${rates.updatedBy}` : ''}</span>}
                    </summary>
                    {rates.history.length === 0 ? <div style={{ fontSize: 13, color: 'var(--mw-muted)', marginTop: 10 }}>{t.noHistory}</div> : (
                        <ul style={{ listStyle: 'none', padding: 0, margin: '10px 0 0', display: 'grid', gap: 8 }}>
                            {rates.history.map((h, k) => (
                                <li key={k} style={{ fontSize: 13, lineHeight: 1.5 }}>
                                    <span style={{ color: 'var(--mw-muted)' }}>{fmtAdminDateTime(h.at)}{h.by ? ` · ${h.by}` : ''}</span><br />{h.summary}
                                </li>
                            ))}
                        </ul>
                    )}
                </details>
            )}
        </div>
    );

    return (
        <AdminLayout activePage="settle-rates" title={t.title} description={t.desc} actions={<LangSwitch lang={lang} setLang={setLang} />}>
            <div className="stack" style={{ gap: 14 }}>
                {error && <Notice error>{error}</Notice>}
                {badLabel && <Notice icon={<AlertTriangle size={16} />}>「{badLabel.name}」 — {t.label}: {t.labelHint}</Notice>}
                {notice && !changes && <Notice>{notice}</Notice>}
                {!rates && !error && <div style={{ fontSize: 13, color: 'var(--mw-muted)' }}>{t.loading}</div>}
                {rates && items.length === 0 && (
                    <Notice>
                        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                            <span>{t.seedHint}</span>
                            <Button size="sm" icon={<ListPlus size={14} strokeWidth={1.5} />} onClick={() => setItems(SEED_ITEMS())}>{t.seed}</Button>
                        </div>
                    </Notice>
                )}
                {rates && <div className="st-split">{calculator}{editor}</div>}
                {changes > 0 && (
                    <div className="st-savebar" role="status">
                        <span style={{ flex: 1, fontSize: 14 }}>{t.changes(changes)}</span>
                        <button type="button" onClick={revert} disabled={busy}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 34, padding: '0 10px', border: 0, borderRadius: 8, background: 'none', color: 'var(--mw-on-dark)', font: 'inherit', fontSize: 13, cursor: 'pointer' }}>
                            <RotateCcw size={14} strokeWidth={1.5} />{t.revert}
                        </button>
                        <Button size="sm" variant="primary" icon={<Save size={14} strokeWidth={1.5} />} onClick={save} disabled={busy || !!badLabel}>{busy ? t.saving : t.save}</Button>
                    </div>
                )}
            </div>
            {editing && (
                <ItemEditor key={editing.item.id} item={editing.item} isNew={editing.isNew} t={t} hotels={hotels} onApply={applyItem} onClose={() => setEditing(null)}
                    onDelete={() => { setNotice(''); setItems((xs) => xs.filter((x) => x.id !== editing.item.id)); setEditing(null); }} />
            )}
        </AdminLayout>
    );
};

export default AdminSettleRates;
