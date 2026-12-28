import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, History, ListPlus, MoreHorizontal, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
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
    basis?: Basis; minDays?: number; split?: boolean; staff?: boolean; role?: Role; hotelId?: string; liters?: number; mode?: Mode; active: boolean;
}
type Mode = 'auto' | 'pick';
type Role = 'guide' | 'driver' | 'guide_driver';
type Setup = 'combo' | 'split';
const ROLES: Role[] = ['guide_driver', 'guide', 'driver'];
/** 서버 settleRates.modeOf 와 같은 기본값 */
const modeOf = (i: RateItem): Mode => i.mode || (i.cat === 'other' || i.cat === 'staff' || i.cat === 'fuel' ? 'auto' : (i.keywords.length || i.hotelId ? 'auto' : 'pick'));
interface Rates { items: RateItem[]; fuelPerLiter: number; yenRate?: number; updatedAt: string; updatedBy: string; history: { at: string; by: string; summary: string }[] }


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
        auto: '자동', pick: '골라 넣기', more: '자세히', addTo: (c: string) => `${c} 추가`, newName: '이름', addBtn: '추가', enterHint: '이름과 단가를 적고 Enter',
        unitCat: { meal: '1명', entry: '1명', activity: '1명', fuel: '하루', stay: '방 1박', staff: '하루', other: '' } as Record<Cat, string>,
        how: {
            staff: '하루 일당만 적으면 됩니다. 배정된 가이드가 「가이드 겸 기사」면 그 한 줄, 아니면 가이드 + 기사가 정산에 들어갑니다.',
            meal: '1명 값 × 인원, 점심이 있는 날마다.',
            entry: '1명 값 × 인원. 정산 때 날짜를 골라 넣거나, 찾을 말을 적어 자동으로.',
            activity: '1명 값 × 인원. 정산 때 날짜를 골라 넣거나, 찾을 말을 적어 자동으로.',
            stay: '방 1개 1박 값 × 방 수(인원 ÷ 2).',
            fuel: '하루 리터 × 휘발유 1리터 값. 하루 정액을 적으면 정액으로.',
            other: '물 · 주차비처럼 모든 투어에 들어가는 것. 계산 방식만 고르면 인원 · 일수는 투어마다 맞춰요.',
        } as Record<Cat, string>,
        needKw: '찾을 말이 없어 자동으로 들어가지 않아요 — 「자세히」에서 적거나 골라 넣기로',
        lunchFirst: '기본 점심은 자동 항목 중 첫 줄만 씁니다',
        noDriver: '「가이드 + 기사」 투어에 쓸 기사 일당 줄이 없습니다. 기사 줄에서 「기사」를 골라 주세요.',
        noCombo: '「가이드 겸 기사」 일당 줄이 없어 모든 투어가 가이드 + 기사 두 줄로 계산됩니다. 해당 줄에서 「겸 기사」를 골라 주세요.',
        missingTop: (n: number) => `단가가 비어 있는 줄 ${n}개`, missingFuel: '휘발유 1리터 값이 비어 있어 연료가 0으로 계산됩니다.',
        litersDay: 'L/하루', fixedDay: '정액', calcOpen: '투어 경비 미리 계산', staffOnce: '역할마다 첫 줄',
        combo: '가이드 겸 기사', roleShort: { guide_driver: '겸 기사', guide: '가이드', driver: '기사' } as Record<Role, string>,
        roleTitle: { guide_driver: '가이드 겸 기사', guide: '가이드', driver: '기사' } as Record<Role, string>,
        extraStaff: '남는 줄 — 정산에는 역할마다 위의 한 줄만 씁니다. 필요 없으면 「⋯」에서 지워 주세요.',
        setupL: '인건비 구성', setupOpt: { combo: '가이드 겸 기사 1명', split: '가이드 + 기사 2명' } as Record<Setup, string>,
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
        auto: 'Автомат', pick: 'Сонгох', more: 'Дэлгэрэнгүй', addTo: (c: string) => `${c} нэмэх`, newName: 'Нэр', addBtn: 'Нэмэх', enterHint: 'Нэр, үнээ бичээд Enter',
        unitCat: { meal: '1 хүн', entry: '1 хүн', activity: '1 хүн', fuel: 'өдөр', stay: '1 өрөө 1 шөнө', staff: 'өдөр', other: '' } as Record<Cat, string>,
        how: {
            staff: 'Өдрийн цалингаа л бичнэ. Томилсон хөтөч «Хөтөч-жолооч» бол тэр нэг мөр, үгүй бол хөтөч + жолооч тооцоонд орно.',
            meal: '1 хүний үнэ × хүний тоо, өдрийн хоолтой өдөр бүр.',
            entry: '1 хүний үнэ × хүний тоо. Тооцоо хийхдээ өдрөө сонгож нэмнэ, эсвэл түлхүүр үгээр автоматаар.',
            activity: '1 хүний үнэ × хүний тоо. Тооцоо хийхдээ өдрөө сонгож нэмнэ, эсвэл түлхүүр үгээр автоматаар.',
            stay: '1 өрөө 1 шөнийн үнэ × өрөөний тоо (хүн ÷ 2).',
            fuel: 'Өдрийн литр × бензин 1 литрийн үнэ. Өдрийн тогтмол дүн бичвэл түүгээр.',
            other: 'Ус, зогсоол гэх мэт бүх аялалд орох зардал. Тооцох аргаа сонговол хүн · өдрийг аялал бүрт тааруулна.',
        } as Record<Cat, string>,
        needKw: 'Түлхүүр үггүй тул автоматаар орохгүй — 「Дэлгэрэнгүй」-д бичих эсвэл Сонгох болгоно уу',
        lunchFirst: 'Үндсэн өдрийн хоолонд автомат мөрүүдийн эхнийх л орно',
        noDriver: '«Хөтөч + жолооч» аялалд жолоочийн цалингийн мөр алга. Жолоочийн мөрөөс «Жолооч»-ийг сонгоно уу.',
        noCombo: '«Хөтөч-жолооч»-ийн цалингийн мөр алга тул бүх аялал хөтөч + жолооч хоёр мөрөөр тооцогдоно. Тэр мөрөөс «Гажо»-г сонгоно уу.',
        missingTop: (n: number) => `Үнэгүй ${n} мөр`, missingFuel: 'Бензин 1 литрийн үнэ хоосон тул шатахуун 0 гэж тооцогдоно.',
        litersDay: 'л/өдөр', fixedDay: 'Тогтмол', calcOpen: 'Аяллын зардлыг урьдчилан тооцох', staffOnce: 'Үүрэг бүрээс эхний мөр',
        combo: 'Хөтөч-жолооч', roleShort: { guide_driver: 'Гажо', guide: 'Хөтөч', driver: 'Жолооч' } as Record<Role, string>,
        roleTitle: { guide_driver: 'Хөтөч-жолооч', guide: 'Хөтөч', driver: 'Жолооч' } as Record<Role, string>,
        extraStaff: 'Илүү мөр — тооцоонд үүрэг бүрээс дээрх нэг мөрийг л ашиглана. Хэрэггүй бол 「⋯」-ээс устгана уу.',
        setupL: 'Ажилтан', setupOpt: { combo: 'Хөтөч-жолооч 1', split: 'Хөтөч + жолооч 2' } as Record<Setup, string>,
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

const simulate = (items: RateItem[], fuelPerLiter: number, nights: number, people: number, pick: Pick, extras: Set<string>, t: TT, setup: Setup = 'split'): Line[] => {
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
    const staffs = of('staff');
    const combo = staffs.find((i) => i.role === 'guide_driver');
    (setup === 'combo' && combo ? [combo] : [staffs.find((i) => (i.role || 'guide') === 'guide'), staffs.find((i) => i.role === 'driver')])
        .forEach((i) => i && add(i, days, i.price, `${days}${t.days}`));
    of('other').filter((i) => !i.keywords.length || extras.has(i.id)).forEach((i) => {
        const q = commonQty(i, people, days);
        add(i, q, i.price, t.basisOpt[i.basis || 'once']);
    });
    return out;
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
                            onChange={(e) => set({ role: e.target.value as Role })} />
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
            <div className="st-chips" style={{ flexWrap: 'wrap' }}>
                {none && <button type="button" className={`st-chip${value === undefined ? ' on' : ''}`} onClick={() => onPick(NONE)}>{none}</button>}
                {options.map((o) => <button key={o.id} type="button" className={`st-chip${value === o.id ? ' on' : ''}`} onClick={() => onPick(o.id)}>{o.text}</button>)}
            </div>
        </div>
    )
);

/** 표 순서 — 투어 경비가 큰 것부터(2026-12-28 다시 짬) */
const ORDER: Cat[] = ['staff', 'meal', 'entry', 'activity', 'stay', 'fuel', 'other'];
/** 정산서에 넣는 때를 고를 수 있는 분류(인건비 · 연료는 늘 자동) */
const HAS_MODE = (c: Cat) => c !== 'staff' && c !== 'fuel';
const money = (n: number) => (n ? n.toLocaleString('ja-JP') : '');

/** 한 줄 — 이름 · 단가를 그 자리에서 고치고, 나머지는 「자세히」 */
const RateRow: React.FC<{ i: RateItem; t: TT; note?: string; fuelPerLiter: number; onChange: (p: Partial<RateItem>) => void; onMore: () => void }> = ({ i, t, note, fuelPerLiter, onChange, onMore }) => {
    const mode = modeOf(i);
    const priceless = !i.price && !(i.cat === 'fuel' && i.liters);
    return (
        <div className={`sr-row${i.active ? '' : ' off'}`}>
            <div className="sr-name">
                <input className="sr-text" value={i.name} maxLength={80} aria-label={t.name} onChange={(e) => onChange({ name: e.target.value })} />
                {(note || !i.active) && <span className="sr-note">{!i.active ? t.inactive : note}</span>}
            </div>
            <div className="sr-price">
                {i.cat === 'fuel' && (
                    <label className="inp-mini sr-mini" style={{ maxWidth: 110 }}>
                        <input inputMode="decimal" value={i.liters || ''} placeholder="0" aria-label={t.liters} onChange={(e) => onChange({ liters: num(e.target.value) || undefined })} />
                        <span>{t.litersDay}</span>
                    </label>
                )}
                <label className={`inp-mini sr-mini${priceless ? ' empty' : ''}`}>
                    <span className="pre">₮</span>
                    <input inputMode="numeric" className="st-num" value={money(i.price)} placeholder={i.cat === 'fuel' && i.liters ? money(i.liters * fuelPerLiter) || '0' : '0'}
                        aria-label={t.price} onChange={(e) => onChange({ price: num(e.target.value) })} />
                    {i.cat === 'other' ? null : <span>/ {i.cat === 'fuel' ? `${t.unitCat.fuel} ${t.fixedDay}` : t.unitCat[i.cat]}</span>}
                </label>
                {i.cat === 'other' && (
                    <select className="inp sr-select" value={i.basis || 'once'} aria-label={t.basis}
                        onChange={(e) => { const b = e.target.value as Basis; onChange({ basis: b, ...(b === 'day' || b === 'personDay' || b === 'night' ? {} : { split: undefined }) }); }}>
                        {BASES.map((b) => <option key={b} value={b}>{t.basisOpt[b]}</option>)}
                    </select>
                )}
            </div>
            <div className="sr-mode">
                {HAS_MODE(i.cat) ? (
                    <div className="sr-seg" role="radiogroup" aria-label={t.mode}>
                        {(['auto', 'pick'] as Mode[]).map((m) => (
                            <button key={m} type="button" role="radio" aria-checked={mode === m} className={mode === m ? 'on' : ''} title={m === 'auto' ? t.modeAutoHint : t.modePickHint} onClick={() => onChange({ mode: m })}>
                                {m === 'auto' ? t.auto : t.pick}
                            </button>
                        ))}
                    </div>
                ) : <span />}
            </div>
            <button type="button" className="sr-more" onClick={onMore} aria-label={`${t.more} · ${i.name}`} title={t.more}>
                <MoreHorizontal size={18} strokeWidth={1.5} />
            </button>
        </div>
    );
};

/** 인건비 = 역할마다 고정 한 줄(2026-12-28 오너 「이름이 Гажо/Жолооч/Хөтөч 인데 역할 상자가 왜 또」) — 단가만 적는다 */
const STAFF_NAME: Record<Role, string> = { guide_driver: 'Гажо', guide: 'Хөтөч', driver: 'Жолооч' };
const StaffSlots: React.FC<{ items: RateItem[]; t: TT; lang: string; onPatch: (id: string, p: Partial<RateItem>) => void; onAdd: (i: RateItem) => void; onMore: (i: RateItem) => void }> = ({ items, t, lang, onPatch, onAdd, onMore }) => {
    const staff = items.filter((i) => i.cat === 'staff');
    const slotOf = (r: Role) => staff.find((i) => i.active && (i.role || 'guide') === r) || staff.find((i) => (i.role || 'guide') === r);
    const slots = ROLES.map((r) => ({ r, item: slotOf(r) }));
    const used = new Set(slots.map((x) => x.item?.id).filter(Boolean));
    const extras = staff.filter((i) => !used.has(i.id));
    const row = (r: Role, i: RateItem | undefined, extra = false) => (
        <div key={i?.id || r} className={`sr-row sr-staff${i && !i.active ? ' off' : ''}`}>
            <div className="sr-name">
                <span className="sr-title">{extra ? (i?.name || '—') : t.roleTitle[r]}{!extra && lang === 'ko' && <span className="sr-sub"> · {STAFF_NAME[r]}</span>}</span>
                {extra ? <span className="sr-note">{t.roleTitle[r]}</span> : i && i.name !== STAFF_NAME[r] && <span className="sr-note">{i.name}</span>}
            </div>
            <div className="sr-price">
                <label className={`inp-mini sr-mini${!i?.price ? ' empty' : ''}`}>
                    <span className="pre">₮</span>
                    <input inputMode="numeric" className="st-num" value={money(i?.price || 0)} placeholder="0" aria-label={`${t.roleTitle[r]} ${t.price}`}
                        onChange={(e) => (i ? onPatch(i.id, { price: num(e.target.value) }) : onAdd({ ...blank('staff'), role: r, name: STAFF_NAME[r], label: STAFF_NAME[r], price: num(e.target.value) }))} />
                    <span>/ {t.unitCat.staff}</span>
                </label>
            </div>
            <div className="sr-mode" />
            {i ? (
                <button type="button" className="sr-more" onClick={() => onMore(i)} aria-label={`${t.more} · ${i.name}`} title={t.more}><MoreHorizontal size={18} strokeWidth={1.5} /></button>
            ) : <span />}
        </div>
    );
    return (
        <>
            {slots.map(({ r, item }) => row(r, item))}
            {extras.length > 0 && <p className="sr-extra">{t.extraStaff}</p>}
            {extras.map((i) => row((i.role || 'guide') as Role, i, true))}
        </>
    );
};

/** 분류마다 맨 아래 「이름 · 단가 → Enter」 한 줄로 추가 */
const QuickAdd: React.FC<{ cat: Cat; t: TT; onAdd: (i: RateItem) => void }> = ({ cat, t, onAdd }) => {
    const [name, setName] = useState('');
    const [price, setPrice] = useState(0);
    const go = () => {
        if (!name.trim()) return;
        onAdd({ ...blank(cat), name: name.trim(), price, ...(cat === 'meal' || cat === 'entry' || cat === 'activity' || cat === 'stay' ? { mode: 'pick' as Mode } : {}) });
        setName(''); setPrice(0);
    };
    const key = (e: React.KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
    return (
        <div className="sr-row sr-add">
            <div className="sr-name">
                <input className="sr-text" value={name} maxLength={80} placeholder={`+ ${t.addTo(t.cat[cat])}`} aria-label={t.addTo(t.cat[cat])} onChange={(e) => setName(e.target.value)} onKeyDown={key} />
            </div>
            <div className="sr-price">
                <label className="inp-mini sr-mini">
                    <span className="pre">₮</span>
                    <input inputMode="numeric" className="st-num" value={money(price)} placeholder="0" aria-label={t.price} onChange={(e) => setPrice(num(e.target.value))} onKeyDown={key} />
                    {cat !== 'other' && <span>/ {cat === 'fuel' ? `${t.unitCat.fuel} ${t.fixedDay}` : t.unitCat[cat]}</span>}
                </label>
            </div>
            <div className="sr-mode"><span className="sr-hint">{t.enterHint}</span></div>
            <button type="button" className="sr-more sr-plus" onClick={go} disabled={!name.trim()} aria-label={t.addBtn}><Plus size={18} strokeWidth={1.8} /></button>
        </div>
    );
};

const AdminSettleRates: React.FC = () => {
    useMontserrat();
    const { lang, setLang } = useSettleLang();
    const t: TT = T[lang];
    const [rates, setRates] = useState<Rates | null>(null);
    const [items, setItems] = useState<RateItem[]>([]);
    const [fuelPerLiter, setFuel] = useState(0);
    const [yenRate, setYen] = useState(0);
    const [hotels, setHotels] = useState<{ id: string; name: string }[]>([]);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [editing, setEditing] = useState<{ item: RateItem; isNew: boolean } | null>(null);
    const [nights, setNights] = useState(3);
    const [people, setPeople] = useState(4);
    const [pick, setPick] = useState<Pick>({ meal: null, fuel: null, stay: null });
    const [extras, setExtras] = useState<Set<string>>(new Set());
    const [setupPick, setSetup] = useState<Setup | null>(null);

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
    const emptyName = items.some((i) => !i.name.trim());

    const save = async () => {
        setBusy(true); setError(''); setNotice('');
        try {
            const res = await api.settlements.saveRates({ items, fuelPerLiter, yenRate, baseUpdatedAt: rates?.updatedAt || '' });
            setRates(res.rates); setItems(res.rates.items); setFuel(res.rates.fuelPerLiter); setYen(res.rates.yenRate || 0);
            setNotice(t.saved);
        } catch (e) { setError(errText(e)); } finally { setBusy(false); }
    };
    const revert = () => { if (!rates) return; setItems(rates.items); setFuel(rates.fuelPerLiter); setYen(rates.yenRate || 0); };
    const patch = (id: string, p: Partial<RateItem>) => { setNotice(''); setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x))); };
    const addItem = (i: RateItem) => {
        setNotice('');
        setItems((xs) => {
            // 식사가 처음이면(자동 기본 점심이 없으면) 자동으로 — 그래야 점심이 정산서에 저절로 들어감
            const firstLunch = i.cat === 'meal' && !xs.some((x) => x.active && x.cat === 'meal' && modeOf(x) === 'auto' && !x.keywords.length);
            return [...xs, firstLunch ? { ...i, mode: 'auto' as Mode } : i];
        });
    };
    const addHotels = () => {
        const linked = new Set(items.filter((i) => i.cat === 'stay' && i.hotelId).map((i) => i.hotelId));
        setItems((xs) => [...xs, ...hotels.filter((h) => !linked.has(h.id)).map((h) => ({ ...blank('stay'), name: h.name, hotelId: h.id }))]);
    };
    const applyItem = (i: RateItem) => {
        setNotice('');
        setItems((xs) => (xs.some((x) => x.id === i.id) ? xs.map((x) => (x.id === i.id ? i : x)) : [...xs, i]));
        setEditing(null);
    };

    /* 줄마다 알려 줄 것 — 자동인데 실제로는 안 들어가는 경우 */
    const noteOf = (i: RateItem): string | undefined => {
        if (!i.active) return undefined;
        const m = modeOf(i);
        if (m === 'auto' && (i.cat === 'entry' || i.cat === 'activity') && !i.keywords.length) return t.needKw;
        if (m === 'auto' && i.cat === 'stay' && !i.keywords.length && !i.hotelId) return t.needKw;
        if (i.cat === 'meal' && m === 'auto' && !i.keywords.length) {
            const first = items.find((x) => x.active && x.cat === 'meal' && modeOf(x) === 'auto' && !x.keywords.length);
            if (first && first.id !== i.id) return t.lunchFirst;
        }
        const bits: string[] = [];
        if (i.keywords.length && m === 'auto') bits.push(`${t.kwShort}: ${i.keywords.join(', ')}`);
        return bits.join(' · ') || undefined;
    };

    const missing = items.filter((i) => i.active && !i.price && !(i.cat === 'fuel' && i.liters)).length;
    const fuelNeedsLiter = items.some((i) => i.active && i.cat === 'fuel' && !i.price && i.liters) && !fuelPerLiter;
    const staffOn = items.filter((i) => i.active && i.cat === 'staff');
    const hasCombo = staffOn.some((i) => i.role === 'guide_driver');

    /* 계산기 */
    const days = nights + 1;
    const setup: Setup = hasCombo ? (setupPick || 'combo') : 'split';
    const lines = useMemo(() => simulate(items, fuelPerLiter, nights, people, pick, extras, t, setup), [items, fuelPerLiter, nights, people, pick, extras, t, setup]);
    const total = lines.reduce((a, l) => a + l.amount, 0);
    const missingN = lines.filter((l) => l.noRate).length;
    const active = (c: Cat) => items.filter((i) => i.active && i.cat === c);
    const optional = items.filter((i) => i.active && (i.cat === 'entry' || i.cat === 'activity' || (i.cat === 'other' && i.keywords.length)));
    const chip = (i: RateItem) => ({ id: i.id, text: i.name || i.label || '—' });
    const toggleExtra = (id: string) => setExtras((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
    const byCat = ORDER.map((c) => ({ c, sum: lines.filter((l) => l.cat === c).reduce((a, l) => a + l.amount, 0), miss: lines.some((l) => l.cat === c && l.noRate) }))
        .filter((g) => lines.some((l) => l.cat === g.c));

    const calculator = (
        <aside className="sr-aside" style={{ ...panel, padding: 18, display: 'grid', gap: 16 }}>
            <div style={{ fontSize: 15, fontWeight: 700 }}>{t.calcOpen}</div>
            <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
                <Stepper label={t.nightsL} value={nights} onChange={setNights} min={0} max={20} />
                <Stepper label={t.peopleL} value={people} onChange={setPeople} min={1} max={30} />
            </div>
            <div>
                <div style={eyebrow}>{t.nightsDays(nights, days)} · {people}{t.people}</div>
                <div className="st-num" style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.15, marginTop: 4 }}>{tugOf(total)}</div>
                <div className="st-num" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 12, color: 'var(--mw-muted)', marginTop: 4 }}>
                    <span>{t.perPerson} {tugOf(total / people)}</span>
                    {yenRate > 0 && <span>≈ {yenOf(total / yenRate)}</span>}
                </div>
                {missingN > 0 && <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 8, fontSize: 12, color: 'var(--mw-warn-ink)' }}><AlertTriangle size={13} strokeWidth={1.8} />{t.missingN(missingN)}</div>}
            </div>
            {lines.length === 0 ? <div style={{ fontSize: 13, color: 'var(--mw-muted)' }}>{t.noItems}</div> : (
                <div style={{ display: 'grid', gap: 8 }}>
                    {byCat.map((g) => (
                        <div key={g.c} style={{ display: 'grid', gap: 4 }}>
                            <div style={{ display: 'flex', fontSize: 13 }}>
                                <span style={{ flex: 1 }}>{t.cat[g.c]}{g.miss && <AlertTriangle size={12} strokeWidth={1.8} style={{ color: 'var(--mw-warn-ink)', marginLeft: 4, verticalAlign: -1 }} />}</span>
                                <span className="st-num" style={{ fontWeight: 700 }}>{tugOf(g.sum)}</span>
                            </div>
                            <Bar ratio={total ? g.sum / total : 0} />
                        </div>
                    ))}
                </div>
            )}
            <div style={{ display: 'grid', gap: 12, borderTop: '1px solid var(--mw-line)', paddingTop: 14 }}>
                {hasCombo && (
                    <ChipRow label={t.setupL} options={(['combo', 'split'] as Setup[]).map((x) => ({ id: x, text: t.setupOpt[x] }))} value={setup} onPick={(id) => setSetup(id as Setup)} />
                )}
                <ChipRow label={t.lunch} options={active('meal').map(chip)} value={resolve(active('meal'), pick.meal)?.id} onPick={(id) => setPick((p) => ({ ...p, meal: id }))} none={t.none} />
                <ChipRow label={t.stayPick} options={active('stay').map(chip)} value={resolve(active('stay'), pick.stay)?.id} onPick={(id) => setPick((p) => ({ ...p, stay: id }))} none={t.none} />
                <ChipRow label={t.route} options={active('fuel').map(chip)} value={resolve(active('fuel'), pick.fuel)?.id} onPick={(id) => setPick((p) => ({ ...p, fuel: id }))} />
                {optional.length > 0 && (
                    <div style={{ display: 'grid', gap: 6 }}>
                        <span style={eyebrow}>{t.cat.entry} · {t.cat.activity}</span>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {optional.map((i) => (
                                <button key={i.id} type="button" className={`st-chip${extras.has(i.id) ? ' on' : ''}`} aria-pressed={extras.has(i.id)} onClick={() => toggleExtra(i.id)}>{i.name || i.label}</button>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </aside>
    );

    const table = (
        <div style={{ display: 'grid', gap: 14, minWidth: 0 }}>
            <div style={{ ...panel, padding: 16 }}>
                <div className="st-grid2">
                    <Input label={t.fuelPerLiter} inputMode="numeric" value={money(fuelPerLiter)} placeholder="0" onChange={(e) => { setNotice(''); setFuel(num(e.target.value)); }} />
                    <Input label={t.yenRate} inputMode="decimal" value={yenRate || ''} placeholder="0" hint={t.yenHint} onChange={(e) => { setNotice(''); setYen(num(e.target.value)); }} />
                </div>
            </div>
            <nav className="st-chips sr-jump" aria-label={t.ratesL}>
                {ORDER.map((c) => {
                    const n = items.filter((i) => i.cat === c).length;
                    const miss = items.some((i) => i.cat === c && i.active && !i.price && !(c === 'fuel' && i.liters));
                    return (
                        <a key={c} href={`#rate-${c}`} className="st-chip" style={{ textDecoration: 'none' }}>
                            {t.cat[c]}<span className="st-num" style={{ fontSize: 12, opacity: 0.6 }}>{n}</span>
                            {miss && <span aria-label={t.noPrice} style={{ width: 6, height: 6, borderRadius: 999, background: 'var(--mw-warning)' }} />}
                        </a>
                    );
                })}
            </nav>
            {ORDER.map((c) => {
                const list = items.filter((i) => i.cat === c);
                return (
                    <section key={c} id={`rate-${c}`} className="sr-group" style={panel}>
                        <header className="sr-head">
                            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                                <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{t.cat[c]}</h2>
                                <span className="st-num" style={{ fontSize: 13, color: 'var(--mw-muted)' }}>{list.length}</span>
                                {c === 'stay' && hotels.length > 0 && (
                                    <button type="button" className="sr-link" onClick={addHotels}><ListPlus size={14} strokeWidth={1.5} />{t.addHotels}</button>
                                )}
                                {c === 'other' && (
                                    <button type="button" className="sr-link" onClick={() => setItems((xs) => [...xs, ...COMMON_SEED()])}><ListPlus size={14} strokeWidth={1.5} />{t.seedCommon}</button>
                                )}
                            </div>
                            <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--mw-muted)', lineHeight: 1.5 }}>{t.how[c]}</p>
                            {c === 'fuel' && fuelNeedsLiter && <p className="sr-warn">{t.missingFuel}</p>}
                        </header>
                        {c === 'staff' ? (
                            <StaffSlots items={items} t={t} lang={lang} onPatch={patch} onAdd={addItem} onMore={(i) => setEditing({ item: i, isNew: false })} />
                        ) : (
                            <>
                                {list.map((i) => (
                                    <RateRow key={i.id} i={i} t={t} note={noteOf(i)} fuelPerLiter={fuelPerLiter} onChange={(p) => patch(i.id, p)} onMore={() => setEditing({ item: i, isNew: false })} />
                                ))}
                                <QuickAdd cat={c} t={t} onAdd={addItem} />
                            </>
                        )}
                    </section>
                );
            })}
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
                {rates && missing > 0 && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--mw-warn-ink)' }}>
                        <AlertTriangle size={14} strokeWidth={1.8} />{t.missingTop(missing)}
                    </div>
                )}
                {rates && items.length === 0 && (
                    <Notice>
                        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                            <span>{t.seedHint}</span>
                            <Button size="sm" icon={<ListPlus size={14} strokeWidth={1.5} />} onClick={() => setItems(SEED_ITEMS())}>{t.seed}</Button>
                        </div>
                    </Notice>
                )}
                {rates && <div className="sr-layout">{table}{calculator}</div>}
                {changes > 0 && (
                    <div className="st-savebar" role="status">
                        <span style={{ flex: 1, fontSize: 14 }}>{t.changes(changes)}</span>
                        <button type="button" onClick={revert} disabled={busy}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 34, padding: '0 10px', border: 0, borderRadius: 8, background: 'none', color: 'var(--mw-on-dark)', font: 'inherit', fontSize: 13, cursor: 'pointer' }}>
                            <RotateCcw size={14} strokeWidth={1.5} />{t.revert}
                        </button>
                        <Button size="sm" variant="primary" icon={<Save size={14} strokeWidth={1.5} />} onClick={save} disabled={busy || !!badLabel || emptyName}>{busy ? t.saving : t.save}</Button>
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
