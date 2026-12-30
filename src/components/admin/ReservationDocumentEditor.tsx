import React, { useDeferredValue, useEffect, useMemo, useState, useRef } from 'react';
import {
    mergeDocumentSettings,
    defaultDocumentSettings,
    type DocumentSettings,
    type TemplateDay,
    type ActivityType,
} from '../../pages/AdminTemplateManage';
import { api } from '../../lib/api';
import type { DayInfoContent, DetailContentBlock, TimelineContent, TourProduct } from '../../types/product';
import { TouristSpotPickerModal } from './TouristSpotPickerModal';
import type { TouristSpot } from '../../types/touristSpot';
import type { Hotel } from '../../types/hotel';
import { TripDocument, type TripFocus } from '../trip-doc/TripDocument';
import { MAP_DESTINATIONS } from '../product/designTemplates/mapDestinations';
import { SPOT_REGION_OPTIONS } from '../../types/touristSpot';
import { buildTripDoc, yen, DEFAULT_INCLUDED, DEFAULT_EXCLUDED } from '../trip-doc/tripDocModel';
import { MEAL_KO, INC_OPTS, EXC_OPTS, inferActivityType } from '../../constants/quoteOptions';
import { DEPOSIT_PER_GROUP, groupDeposit } from '../../constants/company';
import { downloadKoItineraryImage } from './koItineraryImage';
import { toDateKey } from './ui/date';
import { MarginCalculator, type MarginOwnerKind } from './MarginCalculator';
import { BoxButton, ChipToggleButton, Empty, IconButton, MultilineTextField, NumberField, Panel, Pill, SelectBox, TextButton, TextField } from './seed/ui';
import { SdIcon } from './seed/icons';
import { s } from './seed/style';
import { useTripSources, resolveTripImages, fallbackSpots, cleanSpotName } from '../trip-doc/tripDocSources';

/**
 * 견적서·확정일정표 간단 편집기.
 * 고객마다 바뀌는 것은 ① 고객정보 ② 여행 금액 ③ 일정표 뿐 — 이 세 가지만 입력하고,
 * 나머지(표지·포함/불포함·숙소·팀·식사·안전·약관)는 새 디자인의 공통 내용으로 자동 들어간다.
 * 오른쪽에서 고객이 받을 새 디자인 화면을 바로 확인한다.
 */

export interface ReservationDocContent {
    name: string;
    description: string;
    days: TemplateDay[];
    documentSettings: DocumentSettings;
}

/** 저장 시 함께 넘기는 금액·인원 — 견적/예약 레코드에 그대로 저장된다 */
export interface DocPricing { pricePerPerson: number; people: number; total: number; deposit: number }

interface Props {
    open: boolean;
    onClose: () => void;
    title: string;
    documentType?: 'itinerary' | 'contract';
    /** 템플릿(프리셋) 편집 — 고객정보·금액 대신 일정표만 */
    templateMode?: boolean;
    /** 미리보기 형태 (견적서 / 확정일정표) */
    previewMode?: 'quote' | 'confirmed';
    customer?: {
        tripNumber?: string;
        period?: string;
        tripLength?: string;
        headcount?: string;
        name?: string;
        tripType?: string;
        totalAmount?: number;
        deposit?: number;
        localAmount?: number;
        peopleCount?: number;
    };
    initialContent: ReservationDocContent | null;
    onSave: (content: ReservationDocContent, tourDates?: { startDate: string; endDate: string }, pricing?: DocPricing) => Promise<void>;
    tourStartDate?: string;
    tourEndDate?: string;
    assignedGuide?: { name?: string; phone?: string; image?: string } | null;
    dailyAccommodations?: Array<{ day: number; accommodation: { name?: string; images?: string[] } }>;
    onAssignGuide?: () => void;
    onAssignAccommodation?: (day: number) => void;
    onUnassignAccommodation?: (day: number) => void;
    previewUrl?: string;
    /** 간이 마진 계산기(내부 전용)를 붙일 견적 · 예약 — 없으면 카드가 안 보인다 */
    marginOwner?: { kind: MarginOwnerKind; id: string };
}

const parseBlock = <T,>(content: T | string): T => {
    if (typeof content !== 'string') return content as T;
    try { return JSON.parse(content) as T; } catch { return content as T; }
};
const textOf = (item: any) => (typeof item === 'string' ? item : item?.label || item?.title || item?.name || item?.description || '');
const num = (v: any) => { const n = Number(String(v ?? '').replace(/[^\d]/g, '')); return Number.isFinite(n) ? n : 0; };

const productStats = (p: TourProduct) => {
    const blocks = p.itineraryBlocks || [];
    return { days: blocks.filter(b => b.type === 'dayInfo').length, items: blocks.filter(b => b.type === 'timeline').length };
};

const blocksToDays = (blocks: DetailContentBlock[] = []): TemplateDay[] => {
    const out: TemplateDay[] = [];
    let cur: TemplateDay | null = null;
    for (const block of blocks) {
        if (block.type === 'dayInfo') {
            const info = parseBlock<DayInfoContent>(block.content as DayInfoContent | string);
            cur = {
                day: out.length + 1, date: '', title: info.title || '', region: '', summary: info.description || '', move: '',
                activities: [], meals: info.meals || {},
                accommodation: info.accommodation ? { id: info.accommodationHotelId, name: info.accommodation, location: info.accommodationAddress, images: info.accommodationImages || [], description: info.accommodationDescription } : null,
            };
            out.push(cur);
        } else if (block.type === 'timeline') {
            if (!cur) { cur = { day: 1, title: '', region: '', summary: '', activities: [], meals: {}, accommodation: null }; out.push(cur); }
            const t = parseBlock<TimelineContent>(block.content as TimelineContent | string);
            cur.activities.push({ time: '', type: 'sightseeing', title: t.title || '', description: t.description || '', images: t.images || [] });
        }
    }
    return out;
};

// ── 한 번에 입력 (텍스트 → 일정 항목 · 식사) ──────────────────────────────
/** 항목 종류 추정 — 이동·식사·체크인은 볼거리/경로 사진 후보에서 빠진다 */
const inferType = (t: string): ActivityType => inferActivityType(t) as ActivityType;
/** 줄마다 항목 하나. 이미 있던 같은 이름 항목은 사진·설명을 그대로 유지한다 */
const linesToActivities = (text: string, prev: TemplateDay['activities']): TemplateDay['activities'] => {
    const pool = [...prev];
    return text.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(title => {
        const k = pool.findIndex(a => (a.title || '').trim() === title);
        if (k >= 0) return pool.splice(k, 1)[0];
        return { time: '', type: inferType(title), title, description: '', images: [] };
    });
};
// 관리자 화면은 한국어, 고객 화면에는 일본어가 나간다 — [고객용 일본어, 관리자용 한국어]

// ── 식사 — 朝·昼·夕 칸마다 목록에서 고른다 ──
const MEAL_SLOTS = [['breakfast', '조식'], ['lunch', '중식'], ['dinner', '석식']] as const;


// ── 포함 / 불포함 — 체크만 하면 고객 화면에 나간다 ──
/** 상품·옛 문서에서 들어온 일본어 문구의 한국어 (목록에 없는 것) */
const KO_EXTRA: Record<string, string> = {
    '専用車・ドライバー': '전용 차량·기사', '宿泊（ホテル・ゲル）': '숙박(호텔·게르)', '食事付き': '식사 포함', '日本語ガイド': '일본어 가이드',
    '伝統衣装・乗馬・ラクダ体験': '전통의상·승마·낙타 체험', '国際航空券': '국제선 항공권', '国際線航空券': '국제선 항공권', '個人的費用': '개인 경비',
    '全日程宿泊': '전 일정 숙박', '全日程食事付き': '전 일정 식사', '全日程専用車両（送迎／移動）': '전 일정 전용 차량(픽업·이동)',
    '全日程日本語ガイド同行': '전 일정 일본어 가이드 동행', '観光地入場料': '관광지 입장료', '1日1本ミネラルウォーター提供': '생수 1일 1병',
    '乗馬・ラクダ・サンドボード体験': '승마·낙타·샌드보드 체험', 'ポンチョ（6名以下のチーム限定）': '판초 제공(6인 이하 팀)',
    'モンゴル靴下 1名様につき1足プレゼント': '몽골 양말 1인 1켤레 증정', '韓国料理／ホルホグ／しゃぶしゃぶ提供': '한식·허르헉·샤브샤브 제공',
    'サンドイッチおよびハンバーガー': '샌드위치·햄버거', 'ホテル': '호텔식', 'ホテル朝食': '호텔 조식', 'キャンプ': '캠프식', '現地レストラン': '현지 레스토랑',
    '空港送迎（往復）': '공항 픽업·샌딩', '宿泊費': '숙박비', '食事代': '식사비', '専用車': '전용 차량', 'ガイド料': '가이드 비용', '入場料': '입장료',
};
const KO_OF = new Map<string, string>([...MEAL_KO, ...INC_OPTS, ...EXC_OPTS, ...Object.entries(KO_EXTRA)]);
/** 관광지 마스터 이름(일본어) → 관리자용 한국어 — 여행지 지도 이름표에서 찾고, 없으면 영어 · 일본어 */
const SPOT_KO: Array<[string, string]> = Object.entries({
    'キャンプで星空鑑賞': '캠프 별 관측', 'キャンプファイヤー': '캠프파이어', 'ゴビ砂漠・ラクダトレッキング': '고비사막 낙타 트레킹',
    'ザイサン・トルゴイ': '자이승 전망대', 'スフバートル広場': '수흐바타르 광장', 'チンギス・ハーン国立博物館': '칭기스칸 국립박물관',
    'チンギス・ハーン騎馬像': '칭기스칸 기마상', 'ツァガーン・ソブラ': '차강소브라가', 'テレルジ国立公園': '테를지 국립공원',
    'バガ・ガズリーン・チョロー': '바가 가즈링 촐로', 'ホンゴル砂丘': '홍고린엘스(모래언덕)', 'モンゴルの大草原風景': '몽골 대초원 풍경',
    'モンゴルの首都ウランバートル': '울란바토르', 'モンゴル伝統公演': '몽골 전통 공연', 'ヨリーンアム': '욜린암', '乗馬体験': '승마 체험',
    '亀岩': '거북바위', '大型スーパー': '대형 마트', 'バヤンザグ': '바양작(불타는 절벽)', '砂すべり体験': '모래 썰매 체험',
    '遊牧民生活体験': '유목민 생활 체험', '騎馬像展望台＆博物館': '기마상 전망대·박물관', '鷲体験': '독수리 체험',
    'アリヤバル寺院': '아리야발 사원', 'オボー': '어워(서낭당)', 'ホルホグ': '허르헉', 'モンゴリアンしゃぶしゃぶ': '몽골식 샤브샤브',
}).sort((a, b) => b[0].length - a[0].length);
const koSpotName = (name = '') => {
    const ja = cleanSpotName(name).replace(/[\s・]/g, '');
    const own = ja ? SPOT_KO.find(([k]) => ja.includes(k.replace(/[\s・]/g, ''))) : undefined;
    if (own) return own[1];
    const hit = ja ? MAP_DESTINATIONS.find(d => { const k = d.ja.replace(/[\s・]/g, ''); return ja.includes(k) || k.includes(ja); }) : undefined;
    return hit?.ko || (name.match(/[（(]([A-Za-z][^）)]*)[）)]/)?.[1] || '').trim() || cleanSpotName(name);
};
const SPOT_REGIONS: Array<[string, string]> = [...SPOT_REGION_OPTIONS.filter(o => o.value !== 'food' && o.value !== 'vehicle').map(o => [o.value, o.label] as [string, string]), ['', '기타']];
/** 저장된 「일본어\t한국어」 직접 추가 항목 */
const customKo = (labels: string[]) => new Map(labels.map(l => l.split('\t')).filter(p => p.length === 2) as Array<[string, string]>);
const splitLines = (t?: string) => String(t || '').split(/\r?\n/).map(x => x.replace(/^[・•\-*]\s*/, '').trim()).filter(Boolean);

// ── 디자인 토큰 — Seed(관리자 --mw-* 토큰). 배치는 Claude Design 「Quote Editor」 시안 그대로 ──
const C = {
    ink: 'var(--mw-accent)', sub: 'var(--mw-muted)', mute: 'var(--mw-gray-500)', body: 'var(--mw-gray-700)', faint: 'var(--mw-gray-300)',
    line: 'var(--mw-gray-200)', line2: 'var(--mw-gray-100)', cardLine: 'var(--mw-gray-200)', bg: 'var(--mw-gray-50)',
    mint: 'var(--mw-green-700)', mintDeep: 'var(--mw-green-700)', mintHi: 'var(--mw-green-700)', mintBg: 'var(--mw-green-50)', mintBg2: 'var(--mw-green-50)', mintLine: 'var(--mw-green-80)', glow: 'var(--mw-accent-soft)',
    amberBg: 'var(--mw-warn-soft)', amberFg: 'var(--mw-gray-800)', grayBg: 'var(--mw-gray-100)',
};
// 글꼴은 하나(관리자 --font-sans = Pretendard JP → 한글은 Pretendard). 예전 Inter · Noto Sans JP 구분은 쓰지 않음.
const EN = 'var(--font-sans)';
const JP = 'var(--font-sans)';
const EDITOR_CSS = `
.qe{font-family:var(--font-sans);color:${C.ink};-webkit-font-smoothing:antialiased;word-break:keep-all}
.qe input,.qe select,.qe textarea,.qe button{font-family:inherit}
.qe input:focus,.qe select:focus,.qe textarea:focus{outline:none;border-color:var(--border-focus) !important;box-shadow:none}
.qe .qe-bare:focus{box-shadow:none !important}
.qe-noscroll{scrollbar-width:none}.qe-noscroll::-webkit-scrollbar{display:none}
@media (hover: hover){
.qe-hbd:hover{border-color:${C.mintHi} !important}
.qe-hbg:hover{background:${C.bg} !important}
.qe-hmint:hover{background:${C.mintBg2} !important}
.qe-hred:hover{background:var(--mw-error-soft) !important}
.qe-hdark:hover{background:var(--mw-accent) !important}
}
`;
const fieldStyle = (extra?: React.CSSProperties): React.CSSProperties => ({
    height: 46, padding: '0 14px', border: '1px solid var(--mw-field-line)', borderRadius: 6, background: 'var(--mw-surface)',
    fontSize: 15, color: C.ink, boxSizing: 'border-box', width: '100%', ...extra,
});
const Lbl: React.FC<{ children: React.ReactNode; note?: string }> = ({ children, note }) => (
    <span style={{ fontSize: 12, fontWeight: 700, color: C.sub, whiteSpace: 'nowrap' }}>{children}{note && <span style={{ fontWeight: 400, color: C.mute }}> · {note}</span>}</span>
);
const Chevron: React.FC<{ open: boolean; size?: number; color?: string }> = ({ open, size = 14, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden
        style={{ transform: `rotate(${open ? 180 : 0}deg)`, transition: 'transform .2s', flex: 'none' }}><path d="M6 9l6 6 6-6" /></svg>
);
const Sparkle: React.FC<{ size?: number; color?: string }> = ({ size = 15, color = C.glow }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" /></svg>
);
const Check: React.FC<{ size?: number; color?: string; w?: number }> = ({ size = 10, color = 'var(--mw-surface)', w = 3.2 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12l5 5 9-10" /></svg>
);
const XMark: React.FC<{ size?: number; color?: string; w?: number }> = ({ size = 10, color = 'var(--mw-surface)', w = 3.2 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
);
/** 동그란(또는 둥근 네모) 사진 — 사진이 없으면 연한 민트 */
const Thumb: React.FC<{ src?: string; size: number; round?: boolean; radius?: number }> = ({ src, size, round = true, radius = 8 }) => (
    <span style={{ position: 'relative', flex: 'none', width: size, height: size, borderRadius: round ? '50%' : radius, overflow: 'hidden', background: C.mintBg, display: 'block' }}>
        {src && <img src={src} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
    </span>
);
const SecHead: React.FC<{ n: string; title: React.ReactNode; hint?: string; right?: React.ReactNode }> = ({ n, title, hint, right }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span style={{ display: 'flex', alignItems: 'baseline', gap: 10, flex: 1, minWidth: 160 }}>
            <span style={{ flex: 'none', fontFamily: EN, fontSize: 12, fontWeight: 700, color: C.mint }}>{n}</span>
            <h2 style={{ flex: 'none', whiteSpace: 'nowrap', margin: 0, fontSize: 17, fontWeight: 700, letterSpacing: '-0.02em', color: C.ink }}>{title}</h2>
            {hint && <span style={{ flex: 1, minWidth: 0, fontSize: 12, color: C.mute, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{hint}</span>}
        </span>
        {right}
    </div>
);
const sectionStyle: React.CSSProperties = { scrollMarginTop: 12, padding: 24, borderRadius: 8, background: 'var(--mw-surface)', border: `1px solid ${C.cardLine}`, display: 'flex', flexDirection: 'column', gap: 18 };

/** 숙소 종류 — 호텔 마스터에 종류 칸이 없어 이름으로 나눈다 */
type HotelKind = 'ger' | 'premium' | 'hotel';
const hotelKindOf = (h: Hotel): HotelKind => {
    const t = `${h.name_kr || ''} ${h.name_local || ''}`;
    if (/高級|고급|premium|deluxe|デラックス|디럭스|luxury|럭셔리/i.test(t)) return 'premium';
    if (/ゲル|게르|\bger\b|camp|キャンプ|캠프|lodge|ロッジ/i.test(t)) return 'ger';
    return 'hotel';
};
const HOTEL_KIND: Record<HotelKind | 'self', [string, string, string]> = {
    ger: ['게르 캠프', C.mintBg, C.mintDeep], premium: ['고급 게르', C.ink, C.glow], hotel: ['호텔', C.grayBg, C.body], self: ['숙박 없음', C.amberBg, C.amberFg],
};
/** 마스터에 없는 숙박 표기 — 기내박 · 고객이 직접 잡은 호텔 */
const SELF_STAYS = ['— (機内泊)', '— (お客様手配のホテル)'];
const WEEKDAY_KO = ['일', '월', '화', '수', '목', '금', '토'];

export const ReservationDocumentEditor: React.FC<Props> = ({
    open, onClose, title, templateMode = false, previewMode = 'quote', customer, initialContent, onSave,
    tourStartDate, tourEndDate, assignedGuide, dailyAccommodations, onAssignGuide, onAssignAccommodation, onUnassignAccommodation, previewUrl,
    marginOwner,
}) => {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [days, setDays] = useState<TemplateDay[]>([]);
    const [ds, setDs] = useState<DocumentSettings>(defaultDocumentSettings());
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [people, setPeople] = useState(1);
    const [deposit, setDeposit] = useState(0);
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);
    const [undoDays, setUndoDays] = useState<TemplateDay[] | null>(null);
    const [delDay, setDelDay] = useState<number | null>(null);
    /** 식사 「직접 입력」 중인 칸 — `DAY번호-slot` */
    const [mealEdit, setMealEdit] = useState<string | null>(null);
    const [openDay, setOpenDay] = useState(0);
    const [showMore, setShowMore] = useState(false);
    const [descOpen, setDescOpen] = useState<string | null>(null);
    /** DAY별 「사진·설명」 칸 펼침 (기본 접힘) */
    const [photoOpen, setPhotoOpen] = useState<Record<number, boolean>>({});
    // 텍스트 칸 입력 중 상태 (빈 줄·쉼표를 치는 동안 칸이 정리되지 않게) — DAY 순서가 바뀌면 비운다
    const [itemDraft, setItemDraft] = useState<Record<number, string>>({});
    const resetDrafts = () => { setItemDraft({}); };
    // 직접 추가 — 한국어(관리자용) + 일본어(고객용)
    const [custom, setCustom] = useState<Record<'inc' | 'exc', { ko: string; ja: string }>>({ inc: { ko: '', ja: '' }, exc: { ko: '', ja: '' } });
    const [spotRegion, setSpotRegion] = useState<string>('all');
    /** DAY 제목 「여행지에서 고르기」 패널이 열린 DAY (index) */
    const [titlePick, setTitlePick] = useState<number | null>(null);
    /** 「숙소에서 고르기」 칸이 열린 DAY (index) + 종류 탭 */
    const [hotelPick, setHotelPick] = useState<number | null>(null);
    const [hotelKindTab, setHotelKindTab] = useState<'all' | HotelKind>('all');
    // 미리보기 — 「고객 화면 보기」로 여는 오른쪽 칸. 지금 고치는 곳(섹션·DAY)으로 따라간다
    const [focus, setFocus] = useState<TripFocus | null>(null);
    const [previewOpen, setPreviewOpen] = useState(false);
    /** 견적 · 예약 문서 화면의 지금 단계 (고객 정보 · 여행 금액 · 일정표 · 포함·불포함 · 대표 여행지) */
    const [planStep, setPlanStep] = useState('customer');
    /** 일정 줄을 글 한 덩어리로 고치는 중 */
    const [bulkEdit, setBulkEdit] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);
    /** 열었을 때의 내용 — 바뀌었는지(작성 중) 표시용 */
    const baseSnap = useRef<string | null>(null);
    const [products, setProducts] = useState<TourProduct[]>([]);
    const [productId, setProductId] = useState('');
    const [loadingProducts, setLoadingProducts] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);
    const [spotTarget, setSpotTarget] = useState<{ d: number; a: number } | null>(null);
    const { sources } = useTripSources();
    // 부모가 다시 그려져도(가이드 · 숙소를 고르는 창을 열 때 등) 내용이 같으면 고치던 것을 지우지 않는다
    const initialKey = useMemo(() => JSON.stringify(initialContent ?? null), [initialContent]);
    // ── 열릴 때 초기값 ──
    useEffect(() => {
        if (!open) return;
        const merged = mergeDocumentSettings(initialContent?.documentSettings);
        const ppl = Math.max(1, customer?.peopleCount || 1);
        // 새 문서는 기본값(예시 요금)을 쓰지 않는다 — 총액이 있으면 총액 ÷ 인원, 없으면 빈칸
        if (!initialContent) merged.overview.pricePerPerson = customer?.totalAmount ? String(Math.round(customer.totalAmount / ppl)) : '';
        setName(initialContent?.name || customer?.tripType || '');
        setDescription(initialContent?.description || '');
        setDays(Array.isArray(initialContent?.days) ? initialContent!.days : []);
        setDs(merged);
        baseSnap.current = JSON.stringify([initialContent?.name || customer?.tripType || '', Array.isArray(initialContent?.days) ? initialContent!.days : [], merged, tourStartDate || '', tourEndDate || '', ppl, customer?.deposit || 0]);
        setStartDate(tourStartDate || '');
        setEndDate(tourEndDate || '');
        setPeople(ppl);
        setDeposit(customer?.deposit || 0);
        setOpenDay(0);
        setPlanStep('customer');
        setBulkEdit(false);
        setNotice(null);
        setSaveError(null);
        setUndoDays(null);
        setDelDay(null);
        setPhotoOpen({});
        setMealEdit(null);
        setHotelPick(null);
        setTitlePick(null);
        resetDrafts();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, initialKey, tourStartDate, tourEndDate]);

    // ── 상품 목록 (일정 불러오기) ──
    useEffect(() => {
        if (!open || products.length > 0) return;
        setLoadingProducts(true);
        api.products.list().then((data: any) => {
            if (!Array.isArray(data)) return;
            const parse = (v: any) => { if (typeof v === 'string') { try { return JSON.parse(v); } catch { return []; } } return v || []; };
            const mapped = data.map((p: any) => ({
                ...p,
                itineraryBlocks: parse(p.itineraryBlocks || p.itinerary_blocks),
                included: parse(p.included), excluded: parse(p.excluded),
                pricingOptions: parse(p.pricingOptions || p.pricing_options),
            })) as TourProduct[];
            setProducts(mapped);
            // 예약 상품명과 같은 상품을 미리 골라 두고, 일정이 비어 있으면 자동으로 채운다
            const target = (customer?.tripType || '').replace(/\s+/g, '').toLowerCase();
            const hit = target ? mapped.find(p => (p.name || '').replace(/\s+/g, '').toLowerCase() === target) : undefined;
            if (hit) {
                setProductId(hit.id);
                const empty = !initialContent || !Array.isArray(initialContent.days) || initialContent.days.length === 0;
                if (empty && !templateMode && productStats(hit).days > 0) applyProduct(hit, true);
            }
        }).finally(() => setLoadingProducts(false));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    const applyProduct = (p: TourProduct, auto = false) => {
        const imported = blocksToDays(p.itineraryBlocks || []);
        if (!imported.length) { if (!auto) setSaveError('이 상품에는 DAY 일정이 등록되어 있지 않습니다.'); return; }
        // 확인창 대신 — 바꾸기 전 일정을 남겨 두고 안내줄에서 되돌릴 수 있게
        setUndoDays(!auto && days.length > 0 ? days : null);
        const pricing = p.pricingOptions?.find(o => o.people === people) || p.pricingOptions?.[0];
        const included = (p.included || []).map(textOf).map((s: string) => s.trim()).filter(Boolean);
        const excluded = (p.excluded || []).map(textOf).map((s: string) => s.trim()).filter(Boolean);
        setName(p.name || name);
        setDays(imported);
        setOpenDay(0);
        resetDrafts();
        setDs(cur => ({
            ...cur,
            overview: {
                ...cur.overview,
                pricePerPerson: String(pricing?.pricePerPerson || p.price || cur.overview.pricePerPerson),
                includedText: included.length ? included.join('\n') : cur.overview.includedText,
                excludedText: excluded.length ? excluded.join('\n') : cur.overview.excludedText,
            },
            // 상품의 포함/불포함을 이 문서의 체크 상태로
            quoteDoc: {
                ...cur.quoteDoc,
                included: included.length ? included : cur.quoteDoc.included,
                excluded: excluded.length ? excluded : cur.quoteDoc.excluded,
            },
        }));
        setNotice(`「${p.name}」 일정·요금을 불러왔습니다 — 고객 요청에 맞게 DAY만 고치세요.`);
    };

    // ── 일정 편집 ──
    const patchDay = (i: number, patch: Partial<TemplateDay>) => setDays(d => d.map((x, k) => (k === i ? { ...x, ...patch } : x)));
    const renumber = (list: TemplateDay[]) => list.map((x, k) => ({ ...x, day: k + 1 }));
    const addDay = () => setDays(d => { setOpenDay(d.length); return [...d, { day: d.length + 1, title: '', region: '', summary: '', move: '', activities: [], meals: {}, accommodation: null }]; });
    // 삭제는 두 번 눌러야 — 첫 번째 누르면 「삭제?」로 바뀌고 3초 안에 다시 누르면 지운다
    const removeDay = (i: number) => {
        if (delDay !== i) { setDelDay(i); window.setTimeout(() => setDelDay(v => (v === i ? null : v)), 3000); return; }
        setDelDay(null); resetDrafts(); setDays(d => renumber(d.filter((_, k) => k !== i)));
    };
    const moveDay = (i: number, to: number) => { resetDrafts(); moveDayInner(i, to); };
    const moveDayInner = (i: number, to: number) => setDays(d => { if (to < 0 || to >= d.length) return d; const a = [...d]; const [m] = a.splice(i, 1); a.splice(to, 0, m); setOpenDay(to); return renumber(a); });
    const patchAct = (i: number, a: number, patch: Record<string, unknown>) => setDays(d => d.map((x, k) => (k === i ? { ...x, activities: x.activities.map((y, j) => (j === a ? { ...y, ...patch } : y)) } : x)));
    const fillFromSpot = (i: number, a: number, s: TouristSpot) => patchAct(i, a, {
        title: cleanSpotName(s.name_kr),
        description: s.description || '',
        images: s.images?.length ? [...s.images] : [],
    });
    // 호텔 마스터에서 고르면 사진·설명이 붙고, 다음 날 조식이 비어 있으면 「ホテル食」으로 채운다
    const fillFromHotel = (i: number, h: Hotel) => setDays(list => list.map((x, k) => {
        if (k === i) return { ...x, accommodation: { id: h.id, name: h.name_kr, location: h.address || '', images: h.images || [], description: h.description || '' } };
        if (k === i + 1 && !x.meals?.breakfast) return { ...x, meals: { ...(x.meals || {}), breakfast: 'ホテル食' } };
        return x;
    }));
    const hotels = sources.hotels;
    const hotelByName = (name: string) => hotels.find(h => h.name_kr === name);

    // ── 포함 / 불포함 (지금 고객 화면에 나가는 목록을 기준으로 체크) ──
    const matchedProduct = products.find(p => p.id === productId);
    const prodList = (k: 'included' | 'excluded') => (previewMode === 'confirmed' ? ((matchedProduct?.[k] || []) as any[]).map(textOf).map((s: string) => s.trim()).filter(Boolean) : []);
    const listNow = (k: 'included' | 'excluded'): string[] => {
        if (ds.quoteDoc[k].length) return ds.quoteDoc[k];
        const prod = prodList(k);
        if (prod.length) return prod;
        const text = splitLines(k === 'included' ? ds.overview.includedText : ds.overview.excludedText);
        return text.length ? text : k === 'included' ? DEFAULT_INCLUDED : DEFAULT_EXCLUDED;
    };
    const incNow = listNow('included');
    const excNow = listNow('excluded');
    const toggleInc = (kind: 'inc' | 'exc', t: string) => {
        let inc = [...incNow], exc = [...excNow];
        const [mine, other] = kind === 'inc' ? [inc, exc] : [exc, inc];
        if (mine.includes(t)) {
            if (mine.length === 1) return; // 하나는 남겨 둔다 (비우면 기본 목록으로 돌아가므로)
            const next = mine.filter(x => x !== t);
            if (kind === 'inc') inc = next; else exc = next;
        } else {
            const nextOther = other.filter(x => x !== t);
            if (kind === 'inc') { inc = [...inc, t]; exc = nextOther.length ? nextOther : exc; }
            else { exc = [...exc, t]; inc = nextOther.length ? nextOther : inc; }
        }
        setQ({ included: inc, excluded: exc });
    };
    const addCustom = (kind: 'inc' | 'exc') => {
        const { ko, ja } = custom[kind];
        const k = ko.trim(), j = ja.trim();
        // 한국어가 목록에 있는 이름이면 그 일본어를 쓰고, 아니면 일본어 칸이 필요하다
        const known = [...KO_OF.entries()].find(([, v]) => v === k)?.[0];
        const value = j || known;
        if (!value) { setSaveError('고객 화면에는 일본어로 나갑니다. 일본어 칸도 채워 주세요 (번역기에서 옮겨 붙여도 됩니다).'); return; }
        if (k && !KO_OF.has(value)) setQ({ labels: [...ds.quoteDoc.labels.filter(l => !l.startsWith(`${value}\t`)), `${value}\t${k}`] });
        if (!(kind === 'inc' ? incNow : excNow).includes(value)) toggleInc(kind, value);
        setCustom(c => ({ ...c, [kind]: { ko: '', ja: '' } }));
    };
    const labelMap = customKo(ds.quoteDoc.labels);
    /** 관리자 화면 이름 — 한국어가 없으면 일본어 그대로 */
    const koOf = (t: string) => KO_OF.get(t) || labelMap.get(t) || '';
    const optionsOf = (opts: Array<[string, string]>, cur: string[], other: string[]) => {
        // 체크된 항목(상품·직접 입력 포함)을 앞에, 나머지 자주 쓰는 항목은 뒤에 (반대편 목록에 있는 것은 빼고)
        // 한국어 이름이 같은 항목(全日程宿泊 / 全日程の宿泊 등)은 한 번만 보이게
        const shownKo = new Set([...cur, ...other].map(t => koOf(t)).filter(Boolean));
        return [...cur, ...opts.map(o => o[0]).filter(t => !cur.includes(t) && !other.includes(t) && !shownKo.has(koOf(t)))];
    };

    // ── 대표 여행지 (見どころ) — 관광지 마스터에서 지역별로 고른 곳만 고객 화면에 나간다 ──
    const designSpots = useMemo(() => fallbackSpots(sources), [sources]);
    const spotPool = useMemo(() => sources.spots.filter(s => s.region !== 'food' && s.region !== 'vehicle' && (s.images?.length || 0) > 0), [sources]);
    const spotsPicked = ds.quoteDoc.spots.filter(id => spotPool.some(s => s.id === id));
    const toggleSpot = (id: string) => setQ({ spots: spotsPicked.includes(id) ? spotsPicked.filter(x => x !== id) : [...spotsPicked, id] });

    // ── 금액 ──
    const perPerson = num(ds.overview.pricePerPerson);
    const total = perPerson * people;
    // 예약금은 인원과 상관없이 팀당 ¥20,000 (총액이 더 적으면 총액). 직접 적은 값이 있으면 그 값.
    // 자동값은 견적에서만 — 이미 받은 예약(확정일정표)은 저장된 예약금을 그대로 둔다(청구서 · 잔금이 바뀌지 않게).
    const autoDeposit = previewMode === 'quote' ? groupDeposit(total) : 0;
    const effDeposit = deposit > 0 ? Math.min(deposit, total || deposit) : autoDeposit;
    const balance = Math.max(0, total - effDeposit);
    const setQ = (patch: Partial<DocumentSettings['quoteDoc']>) => setDs(s => ({ ...s, quoteDoc: { ...s.quoteDoc, ...patch } }));

    // ── 미리보기 (입력이 잦으므로 지연 반영) ──
    const assignedOf = (dayNo: number) => dailyAccommodations?.find(x => x.day === dayNo)?.accommodation;
    /** 적다 만 빈 줄은 저장하거나 고객 화면에 보이지 않는다 */
    const filledDays = useMemo(() => days.map(d => (d.activities.some(a => !(a.title || '').trim()) ? { ...d, activities: d.activities.filter(a => (a.title || '').trim()) } : d)), [days]);
    const previewDays = useMemo(() => filledDays.map(d => {
        const assigned = assignedOf(d.day);
        return assigned?.name ? { ...d, accommodation: { name: assigned.name, images: assigned.images || [] } } : d;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }), [filledDays, dailyAccommodations]);
    const previewInput = useDeferredValue({ previewDays, ds, startDate, endDate, people, deposit: effDeposit, name, total });
    const preview = useMemo(() => {
        const doc = buildTripDoc({
            mode: previewMode,
            id: customer?.tripNumber || 'preview',
            docNo: customer?.tripNumber,
            customerName: templateMode ? '〇〇' : customer?.name,
            people: previewInput.people,
            startDate: previewInput.startDate,
            endDate: previewInput.endDate,
            title: previewInput.name,
            days: previewInput.previewDays,
            documentSettings: previewInput.ds,
            total: previewInput.total,
            deposit: previewInput.deposit || null,
            guideName: assignedGuide?.name,
            designSpots,
            spotMaster: sources.spots,
            // 확정일정표 고객 화면은 예약 상품의 포함/불포함을 쓴다 (체크한 항목이 있으면 그것이 우선)
            included: prodList('included'),
            excluded: prodList('excluded'),
        });
        return { doc, images: resolveTripImages(doc, sources) };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [previewInput, previewMode, customer, templateMode, assignedGuide, sources, designSpots, matchedProduct]);


    // 확인창(confirm/alert)은 앱 안 브라우저 등에서 막혀 아무 반응이 없어 보일 수 있으므로, 편집기 안에 안내를 띄운다
    const handleSave = async () => {
        setSaveError(null);
        if ((startDate && !endDate) || (!startDate && endDate)) { setSaveError('출발일과 도착일을 모두 입력해 주세요.'); return; }
        if (startDate && endDate && endDate < startDate) { setSaveError('도착일이 출발일보다 빠릅니다.'); return; }
        setSaving(true);
        try {
            await onSave(
                { name, description, days: filledDays, documentSettings: ds },
                startDate || endDate ? { startDate, endDate } : undefined,
                templateMode ? undefined : { pricePerPerson: perPerson, people, total, deposit: effDeposit },
            );
            onClose();
        } catch (e: any) {
            setSaveError('저장하지 못했습니다: ' + (e?.message || e));
        } finally {
            setSaving(false);
        }
    };

    // 열었을 때와 내용이 달라졌는지 — 머리의 「작성 중 / 저장됨」
    const snap = useMemo(() => (open ? JSON.stringify([name, days, ds, startDate, endDate, people, deposit]) : ''), [open, name, days, ds, startDate, endDate, people, deposit]);
    const dirty = baseSnap.current !== null && snap !== baseSnap.current;

    if (!open) return null;
    const nights = startDate && endDate ? Math.round((new Date(`${endDate}T00:00:00`).getTime() - new Date(`${startDate}T00:00:00`).getTime()) / 86400000) : null;

    // ── 견적 담당자용 한국어 일정표 이미지 (숙소·식사 중심, 사진 없음) ──
    const downloadKoImage = async () => {
        if (!days.length) return;
        const WD = ['일', '월', '화', '수', '목', '금', '토'];
        const dateOf = (dayNo: number) => {
            if (!startDate) return '';
            const d = new Date(`${startDate}T00:00:00`);
            d.setDate(d.getDate() + dayNo - 1);
            return `${d.getMonth() + 1}/${d.getDate()}(${WD[d.getDay()]})`;
        };
        const jaToKo = (t = '') => t.replace(/約/g, '약 ').replace(/時間/g, '시간').replace(/分/g, '분').replace(/\s+/g, ' ').trim();
        // 식사 — 목록 이름이면 한국어로, 섞인 글이면 아는 낱말만 바꾼다
        const mealKo = (v = '') => {
            const t = v.trim();
            if (!t) return '없음';
            if (/^(o|○|◯)$/i.test(t)) return '포함';
            return koOf(t) || MEAL_KO.reduce((acc, [ja, ko]) => (ja.length > 1 ? acc.split(ja).join(ko) : acc), t);
        };
        try {
            await downloadKoItineraryImage({
                title: name || '일정표',
                meta: [
                    customer?.name ? `고객 ${customer.name}` : '',
                    `인원 ${people}명`,
                    startDate ? `기간 ${startDate}${endDate ? ` ~ ${endDate}` : ''}${nights != null && nights >= 0 ? ` (${nights}박 ${nights + 1}일)` : ''}` : '',
                    perPerson ? `1인 ¥${yen(perPerson)} · 총액 ¥${yen(total)}` : '',
                ],
                days: days.map(d => {
                    const stay = assignedOf(d.day)?.name || d.accommodation?.name || '';
                    return {
                        label: `DAY ${d.day}${dateOf(d.day) ? ` · ${dateOf(d.day)}` : ''}`,
                        title: d.titleKo || d.title,
                        sub: [d.region ? `지역 ${d.region}` : '', d.move ? `이동 ${jaToKo(d.move)}` : '', d.noteKo || d.note ? `포인트 ${d.noteKo || d.note}` : ''].filter(Boolean).join('  ·  '),
                        lines: d.activities.map(a => a.ko || a.title).filter(Boolean),
                        stay: stay === '—' || stay.startsWith('— ') ? `없음 ${stay.replace(/^—\s*/, '')}`.trim() : stay,
                        meals: [['조식', mealKo(d.meals?.breakfast)], ['중식', mealKo(d.meals?.lunch)], ['석식', mealKo(d.meals?.dinner)]],
                    };
                }),
                included: incNow.map(t => koOf(t) || t),
                excluded: excNow.map(t => koOf(t) || t),
            }, `일정표_${customer?.name || '견적'}_${startDate || toDateKey(new Date())}.png`);
        } catch (e) {
            setSaveError(e instanceof Error ? e.message : '이미지를 만들지 못했습니다.');
        }
    };

    // ── 진행도 · 섹션 탭 ──
    const done = {
        customer: !!customer?.name && !!startDate && !!endDate,
        price: perPerson > 0,
        plan: days.length > 0,
        inc: incNow.length > 0,
        spot: spotsPicked.length > 0,
    };
    const steps = ([
        ...(templateMode ? [] : [['customer', '고객 정보', '']]),
        ['price', '여행 금액', perPerson ? `¥${yen(perPerson)}` : ''],
        ['plan', '일정표', `${days.length}일`],
        ['inc', '포함·불포함', ''],
        ['spot', '대표 여행지', `${spotsPicked.length}개`],
    ] as Array<[keyof typeof done, string, string]>).map(([id, label, meta], k) => ({ id, label, meta, n: k + 1, ok: done[id] }));
    const nDone = steps.filter(s => s.ok).length;
    const goTo = (id: string) => scrollRef.current?.querySelector(`#qe-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const status = dirty
        ? { label: '작성 중', bg: C.amberBg, fg: C.amberFg }
        : initialContent ? { label: '저장됨', bg: C.mintBg, fg: C.mintDeep } : { label: '새 문서', bg: C.grayBg, fg: C.sub };
    const kicker = 'PRESET';
    const dateLabel = (i: number) => {
        if (!startDate) return '';
        const d = new Date(`${startDate}T00:00:00`);
        if (Number.isNaN(d.getTime())) return '';
        d.setDate(d.getDate() + i);
        return `${d.getMonth() + 1}/${d.getDate()} (${WEEKDAY_KO[d.getDay()]})`;
    };
    const focusDay = (dayNo: number, film = false) => setFocus({ section: 'q-plan', day: dayNo, film, at: Date.now() });
    const undoAll = () => {
        if (!undoDays) return;
        setDays(undoDays); setUndoDays(null); resetDrafts();
        setNotice('바꾸기 전 일정으로 되돌렸습니다.');
    };
    const isTimeLike = (v: string) => !v || /^\d{1,2}:\d{2}$/.test(v.trim());
    const smallBtn: React.CSSProperties = { height: 38, padding: '0 12px', border: `1px solid ${C.line}`, borderRadius: 8, background: 'var(--mw-surface)', fontSize: 12, fontWeight: 700, color: C.ink, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' };
    const iconBtn: React.CSSProperties = { width: 32, height: 32, border: 0, borderRadius: 8, background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' };

    // ── 견적 · 예약 문서 화면 (강토 시안 PlanInfo · PlanDays · PlanInclude) — 템플릿 편집은 아래 예전 화면 그대로 ──
    if (!templateMode) {
        const PAGE_OF: Record<string, 'info' | 'plan' | 'inc'> = { customer: 'info', price: 'info', plan: 'plan', inc: 'inc', spot: 'inc' };
        const curStep = planStep;
        const page = PAGE_OF[curStep];
        const cur = Math.min(Math.max(openDay, 0), Math.max(days.length - 1, 0));
        const d = days[cur];
        const selectDay = (i: number) => { setOpenDay(i); setTitlePick(null); setHotelPick(null); setBulkEdit(false); if (days[i]) focusDay(days[i].day); };
        const openStep = (id: string) => {
            setPlanStep(id);
            window.requestAnimationFrame(() => scrollRef.current?.querySelector(`#sdp-${id}`)?.scrollIntoView({ block: 'start' }));
        };
        const stepMeta: Record<string, string> = {
            customer: `${people}명${nights != null && nights >= 0 ? ` · ${nights ? `${nights}박 ${nights + 1}일` : '당일'}` : ' · 날짜 미정'}`,
            price: perPerson ? `1인 ¥${yen(perPerson)}` : '아직 안 적었어요',
            plan: days.length ? `${days.length}일` : '아직 비어 있어요',
            inc: `포함 ${incNow.length}개, 불포함 ${excNow.length}개`,
            spot: spotsPicked.length ? `${spotsPicked.length}곳` : '아직 안 골랐어요',
        };
        /** 줄 고치기 — 이름이 바뀌면 예전에 붙은 사진 · 설명 · 한국어 뜻은 맞지 않으므로 새 줄로 본다 */
        const setLine = (j: number, title: string) => patchDay(cur, {
            activities: d.activities.map((a, k) => (k === j ? (a.title === title ? a : { time: '', type: inferType(title), title, description: '', images: [] }) : a)),
        });
        const insertLines = (at: number, titles: string[], replace = false) => {
            const next = [...d.activities];
            next.splice(at, replace ? 1 : 0, ...titles.map((title) => ({ time: '', type: inferType(title), title, description: '', images: [] as string[] })));
            patchDay(cur, { activities: next });
            const focusAt = at + titles.length - 1;
            window.requestAnimationFrame(() => scrollRef.current?.querySelector<HTMLInputElement>(`#sdp-line-${focusAt}`)?.focus());
        };
        const dropLine = (j: number) => patchDay(cur, { activities: d.activities.filter((_, k) => k !== j) });
        const assigned = d ? assignedOf(d.day) : undefined;
        const stayName = d ? assigned?.name || d.accommodation?.name || '' : '';
        const stayImg = d ? (assigned?.images || d.accommodation?.images || [])[0] : undefined;
        const withImg = d ? d.activities.filter((a) => a.images?.length).length : 0;
        const hotelList = hotels.filter((h) => hotelKindTab === 'all' || hotelKindOf(h) === hotelKindTab);
        const regions = SPOT_REGIONS.filter(([r]) => spotPool.some((sp) => (sp.region || '') === r));
        const spotList = spotPool.filter((sp) => spotRegion === 'all' || (sp.region || '') === spotRegion);
        const flight = (label: string, key: 'flightIn' | 'flightOut', hint: string) => (
            <TextField label={label} type={isTimeLike(ds.quoteDoc[key]) ? 'time' : 'text'} value={ds.quoteDoc[key]} placeholder={hint} onChange={(e) => setQ({ [key]: e.target.value })} />
        );
        const incPanel = (kind: 'inc' | 'exc') => {
            const isInc = kind === 'inc';
            const mine = isInc ? incNow : excNow;
            const all = optionsOf(isInc ? INC_OPTS : EXC_OPTS, mine, isInc ? excNow : incNow);
            const chip = (t: string, on: boolean) => <ChipToggleButton key={t} selected={on} title={`고객 화면: ${t}`} onClick={() => { setFocus({ section: 'q-inc', at: Date.now() }); toggleInc(kind, t); }}>{koOf(t) || t}</ChipToggleButton>;
            const rest = all.filter((t) => !mine.includes(t));
            return (
                <Panel id={isInc ? 'sdp-inc' : 'sdp-exc'} title={isInc ? '포함' : '불포함'} sub={isInc ? '누르면 바로 반영되고, 고객 화면에는 일본어로 나와요' : undefined} right={<Pill>{mine.length}개</Pill>}>
                    <div style={s('display:flex;flex-wrap:wrap;gap:8px')}>{mine.map((t) => chip(t, true))}</div>
                    {rest.length > 0 && <>
                        <div style={s('margin-top:4px;font-size:13px;color:(gray-700)')}>더 넣을 수 있어요</div>
                        <div style={s('display:flex;flex-wrap:wrap;gap:8px')}>{rest.map((t) => chip(t, false))}</div>
                    </>}
                    <div className="sdx-fields" style={{ gap: 8 }}>
                        <TextField aria-label={`${isInc ? '포함' : '불포함'} 한국어`} placeholder="직접 추가, 한국어 (관리자용)" value={custom[kind].ko} onChange={(e) => { const v = e.target.value; setCustom((c) => ({ ...c, [kind]: { ...c[kind], ko: v } })); }} />
                        <TextField
                            aria-label={`${isInc ? '포함' : '불포함'} 일본어`} placeholder="日本語（お客様画面）" value={custom[kind].ja}
                            onChange={(e) => { const v = e.target.value; setCustom((c) => ({ ...c, [kind]: { ...c[kind], ja: v } })); }}
                            onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); addCustom(kind); } }}
                        />
                        <BoxButton onClick={() => addCustom(kind)}>추가하기</BoxButton>
                    </div>
                </Panel>
            );
        };
        const round = (src: string | undefined, size: number) => (src
            ? <img src={src} alt="" loading="lazy" style={{ flex: 'none', width: size, height: size, objectFit: 'cover', borderRadius: 9999 }} />
            : <span style={{ ...s('flex:none;display:flex;align-items:center;justify-content:center;border-radius:9999px;background:(gray-100)'), width: size, height: size }}><SdIcon name="image" size={18} /></span>);

        return (
            <div className="seed sdx-plan" data-mw-overlay="">
                <header className="sdx-plan-head">
                    <div style={s('min-width:0;display:flex;align-items:center;gap:14px')}>
                        <button type="button" className="sdx-close" aria-label="상세 화면으로 돌아가기" onClick={onClose}><SdIcon name="left" size={20} /></button>
                        <div style={{ minWidth: 0 }}>
                            <h1 style={s('font-size:20px;font-weight:bold;line-height:135%')}><span lang="ja">{customer?.name || '고객'}</span> {previewMode === 'confirmed' ? '확정 일정표' : '견적 제안서'}</h1>
                            <p style={s('font-size:13px;line-height:150%;color:(gray-700)')}>{[customer?.tripNumber, `${steps.length}단계 중 ${nDone}단계 입력`, dirty ? '저장 전' : initialContent ? '저장됨' : '새 문서'].filter(Boolean).join(' · ')}</p>
                        </div>
                    </div>
                    <div style={s('display:flex;flex-wrap:wrap;gap:8px')}>
                        {onAssignGuide && <BoxButton onClick={onAssignGuide}>{assignedGuide?.name ? `가이드 ${assignedGuide.name}` : '가이드 배정하기'}</BoxButton>}
                        <BoxButton aria-pressed={previewOpen} onClick={() => setPreviewOpen((v) => !v)}>{previewOpen ? '고객 화면 닫기' : '고객 화면 보기'}</BoxButton>
                        <BoxButton onClick={onClose}>취소</BoxButton>
                        <BoxButton variant="primary" disabled={saving} onClick={handleSave}>{saving ? '저장하는 중…' : '저장하기'}</BoxButton>
                    </div>
                </header>

                {saveError && (
                    <div role="alert" className="sdx-plan-bar red"><SdIcon name="warn" size={18} /><span style={{ flex: 1 }}>{saveError}</span><IconButton icon="close" label="알림 닫기" plain size={32} onClick={() => setSaveError(null)} /></div>
                )}
                {notice && (
                    <div role="status" className="sdx-plan-bar">
                        <SdIcon name="check" size={18} /><span style={{ flex: 1 }}>{notice}</span>
                        {undoDays && <TextButton onClick={undoAll}>일정 되돌리기</TextButton>}
                        <IconButton icon="close" label="알림 닫기" plain size={32} onClick={() => { setNotice(null); setUndoDays(null); }} />
                    </div>
                )}

                <div style={s('flex:1;min-height:0;position:relative;display:flex')}>
                    <div ref={scrollRef} style={s('flex:1;min-width:0;overflow-y:auto')}>
                        <div className="sdx-plan-body">
                            <nav aria-label="입력 단계" className="sdx-plan-steps">
                                {steps.map((st) => (
                                    <button key={st.id} type="button" aria-current={curStep === st.id ? 'true' : undefined} onClick={() => openStep(st.id)}>
                                        <span className={`num sdx-plan-no${st.ok ? ' ok' : ''}`}>{st.ok ? <SdIcon name="check" size={16} /> : st.n}</span>
                                        <span><b>{st.label}</b><small>{stepMeta[st.id]}</small></span>
                                    </button>
                                ))}
                            </nav>

                            <main className="sdx-plan-main">
                                {page === 'info' && <>
                                    <div onFocusCapture={() => setFocus({ section: 'q-info', at: Date.now() })}>
                                        <Panel id="sdp-customer" title="고객 정보" sub="견적 요청과 예약에서 자동으로 채워져요">
                                            <div className="sdx-fields">
                                                <TextField label="고객 이름" readOnly value={customer?.name || '–'} style={{ flex: '2 1 200px' }} />
                                                <NumberField label="인원" suffix="명" value={people} onValue={(v) => setPeople(Math.min(60, Math.max(1, Number(v) || 1)))} style={{ flex: '1 1 110px' }} />
                                                <TextField label="기간" readOnly lang="ja" value={nights != null && nights >= 0 ? `${nights}泊${nights + 1}日` : ''} placeholder="날짜를 넣으면 자동" style={{ flex: '1 1 110px' }} />
                                            </div>
                                            <div className="sdx-fields">
                                                <TextField type="date" label="출발일" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                                                <TextField type="date" label="도착일" min={startDate || undefined} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                                                {flight('항공편 IN (선택)', 'flightIn', '도착 시간')}
                                                {flight('항공편 OUT (선택)', 'flightOut', '출발 시간')}
                                            </div>
                                        </Panel>
                                    </div>
                                    <div onFocusCapture={() => setFocus({ section: 'q-price', at: Date.now() })}>
                                        <Panel id="sdp-price" title="여행 금액" sub="총액과 잔금은 자동으로 계산돼요">
                                            <div className="sdx-fields">
                                                <NumberField label="1인 요금" suffix="엔" placeholder="0" value={perPerson || ''} onValue={(v) => setDs((x) => ({ ...x, overview: { ...x.overview, pricePerPerson: String(num(v)) } }))} />
                                                <NumberField label="예약금 (팀당, PayPal)" suffix="엔" placeholder={previewMode === 'quote' ? (autoDeposit || DEPOSIT_PER_GROUP).toLocaleString('ja-JP') : '0'} value={deposit || ''} onValue={(v) => setDeposit(num(v))} />
                                            </div>
                                            <details className="sdx-details">
                                                <summary>추가·할인, 비고, 숙박 등급 (선택)</summary>
                                                <div className="sdx-fields">
                                                    <TextField label="추가·할인" placeholder="-¥10,000 (イベント割引)" value={ds.quoteDoc.adjustment} onChange={(e) => setQ({ adjustment: e.target.value })} />
                                                    <TextField label="비고" value={ds.quoteDoc.remark} onChange={(e) => setQ({ remark: e.target.value })} />
                                                    <SelectBox label="숙박 등급" value={ds.quoteDoc.stayGrade} onValue={(v) => setQ({ stayGrade: v === 'standard' ? 'standard' : 'premium' })}>
                                                        <option value="premium">고급 게르 (프리미엄)</option><option value="standard">일반 게르 (스탠다드)</option>
                                                    </SelectBox>
                                                </div>
                                            </details>
                                            {marginOwner && (
                                                <div className="sdx-legacy"><MarginCalculator kind={marginOwner.kind} ownerId={marginOwner.id} saleTotal={total} people={people} /></div>
                                            )}
                                        </Panel>
                                    </div>
                                </>}

                                {page === 'plan' && <>
                                    <Panel id="sdp-plan" title="일정표" right={
                                        <div style={s('display:flex;flex-wrap:wrap;gap:8px')}>
                                            <SelectBox aria-label="상품에서 일정 불러오기" disabled={loadingProducts} value={productId} style={{ width: 260, maxWidth: '100%' }} onValue={(v) => { setProductId(v); const p = products.find((x) => x.id === v); if (p) applyProduct(p); }}>
                                                <option value="">{loadingProducts ? '상품 불러오는 중…' : '상품에서 불러오기'}</option>
                                                {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({productStats(p).days}일)</option>)}
                                            </SelectBox>
                                            {days.length > 0 && <BoxButton onClick={() => void downloadKoImage()} title="일정, 숙소, 식사를 한국어로 정리한 그림이에요. 고객에게는 나가지 않아요">한국어 일정표 받기</BoxButton>}
                                        </div>
                                    }>
                                        {days.length === 0 && <p style={s('font-size:14px;line-height:150%;color:(gray-700)')}>일정표가 비어 있어요. 그대로 저장할 수 있지만 고객 화면에 일정이 나오지 않아요.</p>}
                                        <div style={s('display:flex;flex-wrap:wrap;gap:8px')}>
                                            {days.map((x, i) => {
                                                const on = i === cur;
                                                const stay = assignedOf(x.day)?.name || x.accommodation?.name || '';
                                                return (
                                                    <button key={i} type="button" className="sdx-day" aria-pressed={on} onClick={() => selectDay(i)}>
                                                        <span className="num">DAY {x.day}</span><b lang="ja">{x.title || '제목 없음'}</b><small lang="ja">{[dateLabel(i).replace(/[()]/g, ''), stay].filter(Boolean).join(' · ') || '숙소 미정'}</small>
                                                    </button>
                                                );
                                            })}
                                            <button type="button" className="sdx-day add" onClick={() => { addDay(); setTitlePick(null); setHotelPick(null); }}><SdIcon name="plus" size={20} />DAY 추가하기</button>
                                        </div>
                                    </Panel>

                                    {d && (
                                        <div key={cur} onFocusCapture={(e) => { if (!(e.target as HTMLElement).closest('[data-film-focus]')) focusDay(d.day); }}>
                                            <Panel title={`DAY ${d.day}`} sub={[dateLabel(cur).replace(/[()]/g, ''), `일정 ${d.activities.length}개`].filter(Boolean).join(' · ')} right={
                                                <div style={s('display:flex;gap:4px')}>
                                                    <IconButton icon="left" label="DAY를 앞으로 옮기기" disabled={cur === 0} onClick={() => moveDay(cur, cur - 1)} />
                                                    <IconButton icon="right" label="DAY를 뒤로 옮기기" disabled={cur === days.length - 1} onClick={() => moveDay(cur, cur + 1)} />
                                                    {delDay === cur
                                                        ? <BoxButton variant="danger" onClick={() => { removeDay(cur); setOpenDay(Math.max(0, cur - 1)); }}>삭제할까요?</BoxButton>
                                                        : <IconButton icon="trash" label="DAY 삭제" onClick={() => removeDay(cur)} />}
                                                </div>
                                            }>
                                                <div className="sdx-fields" style={{ alignItems: 'flex-start' }}>
                                                    <div data-film-focus="" style={s('flex:2 1 240px;min-width:0;display:flex;align-items:flex-end;gap:8px')}>
                                                        <TextField label="DAY 제목" lang="ja" placeholder="ウランバートル" value={d.title} help={d.titleKo ? `뜻: ${d.titleKo}` : undefined} style={{ flex: 1 }} onFocus={() => focusDay(d.day, true)} onChange={(e) => patchDay(cur, { title: e.target.value })} />
                                                        {spotPool.length > 0 && <IconButton icon="image" label="여행지에서 고르기" aria-expanded={titlePick === cur} onClick={() => { setTitlePick(titlePick === cur ? null : cur); focusDay(d.day, true); }} style={{ marginBottom: d.titleKo ? 26 : 0 }} />}
                                                    </div>
                                                    <TextField label="지역 (지도용)" lang="ja" placeholder="テレルジ" value={d.region || ''} onChange={(e) => patchDay(cur, { region: e.target.value })} />
                                                    <TextField label="이동 시간" lang="ja" placeholder="約4時間" value={d.move || ''} onChange={(e) => patchDay(cur, { move: e.target.value })} />
                                                </div>
                                                {titlePick === cur && (
                                                    <div data-film-focus="" className="sdx-soft">
                                                        <div style={s('display:flex;align-items:center;gap:8px;font-size:13px;color:(gray-700)')}>
                                                            <span style={{ flex: 1 }}>고르면 DAY 제목과 일정 카드 사진이 함께 바뀌어요</span>
                                                            {d.titleImage && <TextButton onClick={() => { patchDay(cur, { titleImage: undefined }); focusDay(d.day, true); }}>사진 빼기</TextButton>}
                                                        </div>
                                                        <div className="sdx-spots" style={{ maxHeight: 300, overflowY: 'auto' }}>
                                                            {spotPool.map((sp) => (
                                                                <button key={sp.id} type="button" aria-pressed={d.titleImage === sp.images![0]} title={`고객 화면: ${cleanSpotName(sp.name_kr)}`} onClick={() => { patchDay(cur, { title: cleanSpotName(sp.name_kr), titleImage: sp.images![0], titleKo: undefined }); setTitlePick(null); focusDay(d.day, true); }}>
                                                                    {round(sp.images![0], 60)}<span>{koSpotName(sp.name_kr)}</span>
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                                <TextField label="DAY 포인트 (선택)" lang="ja" placeholder="고객 화면의 DAY 안에 보여요" value={d.note || ''} help={d.noteKo ? `뜻: ${d.noteKo}` : undefined} onChange={(e) => patchDay(cur, { note: e.target.value, noteKo: undefined })} />

                                                <div>
                                                    <div style={s('margin-bottom:12px;display:flex;gap:12px;font-size:14px;font-weight:bold')}><span style={{ width: 18 }} /><span style={{ flex: 1 }}>일정 (일본어)</span><span style={{ flex: 1 }}>한국어 뜻 · 관리자만 보여요</span><span style={{ width: 32 }} /></div>
                                                    {bulkEdit ? (
                                                        <MultilineTextField
                                                            autoFocus lang="ja" rows={Math.max(6, d.activities.length + 1)} aria-label="일정, 한 줄에 하나" help="한 줄에 하나씩 적어요. 이름이 그대로인 줄은 사진과 뜻을 지켜요"
                                                            value={itemDraft[cur] ?? d.activities.map((a) => a.title).join('\n')}
                                                            onChange={(e) => { const text = e.target.value; setItemDraft((m) => ({ ...m, [cur]: text })); patchDay(cur, { activities: linesToActivities(text, d.activities) }); }}
                                                        />
                                                    ) : (
                                                        <div style={s('display:flex;flex-direction:column;gap:8px')}>
                                                            {d.activities.map((a, j) => (
                                                                <div key={j} className="sdx-line">
                                                                    <span className="num">{j + 1}</span>
                                                                    <TextField
                                                                        id={`sdp-line-${j}`} lang="ja" aria-label={`일본어 일정 ${j + 1}`} value={a.title} onChange={(e) => setLine(j, e.target.value)}
                                                                        onPaste={(e) => {
                                                                            const lines = e.clipboardData.getData('text').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
                                                                            if (lines.length < 2) return;
                                                                            e.preventDefault();
                                                                            insertLines(a.title ? j + 1 : j, lines, !a.title);
                                                                        }}
                                                                        onKeyDown={(e) => {
                                                                            if (e.nativeEvent.isComposing) return;
                                                                            if (e.key === 'Enter') { e.preventDefault(); insertLines(j + 1, ['']); }
                                                                            if (e.key === 'Backspace' && !a.title) { e.preventDefault(); dropLine(j); }
                                                                        }}
                                                                    />
                                                                    <span className="sdx-line-ko">{a.ko || (a.title ? '직접 고친 줄이라 한국어 뜻이 없어요' : '')}</span>
                                                                    <IconButton icon="close" label={`일정 ${j + 1} 지우기`} plain size={32} onClick={() => dropLine(j)} />
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}
                                                    <div style={s('margin:10px 0 0 30px;display:flex;flex-wrap:wrap;align-items:center;gap:12px')}>
                                                        {!bulkEdit && <BoxButton onClick={() => insertLines(d.activities.length, [''])}>줄 추가하기</BoxButton>}
                                                        <TextButton onClick={() => { resetDrafts(); setBulkEdit((v) => !v); }}>{bulkEdit ? '줄별로 고치기' : '한 번에 고치기'}</TextButton>
                                                    </div>
                                                </div>

                                                <details className="sdx-details">
                                                    <summary>줄별 사진 (선택) · 관광지 {withImg}개</summary>
                                                    <p style={s('margin-bottom:12px;font-size:13px;line-height:150%;color:(gray-700)')}>누르면 관광지에서 골라 사진과 설명을 붙일 수 있어요. 이름은 고른 관광지로 바뀌어요</p>
                                                    <div style={s('display:flex;flex-direction:column;gap:8px')}>
                                                        {d.activities.map((a, j) => a.title && (
                                                            <div key={j}>
                                                                <div style={s('display:flex;align-items:center;gap:12px')}>
                                                                    {round(a.images?.[0], 40)}
                                                                    <span lang="ja" style={s('flex:1;min-width:0;font-size:14px;line-height:135%;overflow-wrap:anywhere')}>{a.title}</span>
                                                                    {!!a.images?.length && <TextButton onClick={() => setDescOpen(descOpen === `${cur}-${j}` ? null : `${cur}-${j}`)}>설명</TextButton>}
                                                                    <BoxButton variant="white" onClick={() => setSpotTarget({ d: cur, a: j })}>{a.images?.length ? '바꾸기' : '고르기'}</BoxButton>
                                                                </div>
                                                                {descOpen === `${cur}-${j}` && <MultilineTextField lang="ja" rows={3} style={{ marginTop: 8 }} aria-label={`${a.title} 설명`} placeholder="볼거리 카드에 보이는 설명" value={a.description} onChange={(e) => patchAct(cur, j, { description: e.target.value })} />}
                                                            </div>
                                                        ))}
                                                    </div>
                                                </details>

                                                <div style={s('display:flex;flex-wrap:wrap;gap:20px')}>
                                                    <div style={s('flex:1 1 240px;min-width:0')}>
                                                        <div style={s('margin-bottom:12px;font-size:14px;font-weight:bold')}>숙소</div>
                                                        <div style={s('padding:12px;display:flex;align-items:center;gap:12px;border-radius:14px;background:(gray-50)')}>
                                                            {stayImg
                                                                ? <img src={stayImg} alt="" style={s('flex:none;width:44px;height:44px;object-fit:cover;border-radius:12px')} />
                                                                : <span className="sdx-ico"><SdIcon name="bed" size={20} /></span>}
                                                            <div style={s('flex:1;min-width:0')}><b lang="ja" style={{ fontSize: 14, overflowWrap: 'anywhere' }}>{stayName || '숙소 미정'}</b>{assigned?.name && <div style={s('font-size:13px;color:(gray-700)')}>예약에 지정한 숙소</div>}</div>
                                                            <BoxButton variant="white" onClick={() => (onAssignAccommodation ? onAssignAccommodation(d.day) : setHotelPick(hotelPick === cur ? null : cur))}>{stayName ? '바꾸기' : '고르기'}</BoxButton>
                                                        </div>
                                                        <div style={s('margin-top:8px;display:flex;flex-wrap:wrap;gap:12px')}>
                                                            <TextButton aria-expanded={hotelPick === cur} onClick={() => setHotelPick(hotelPick === cur ? null : cur)}>{hotelPick === cur ? '닫기' : onAssignAccommodation ? '일정표의 숙소만 바꾸기' : '직접 적기'}</TextButton>
                                                            {assigned?.name && onUnassignAccommodation && <TextButton onClick={() => onUnassignAccommodation(d.day)}>지정 풀기</TextButton>}
                                                        </div>
                                                    </div>
                                                    <div style={s('flex:1.2 1 300px;min-width:0')}>
                                                        <div className="sdx-fields" style={{ gap: 8 }}>
                                                            {MEAL_SLOTS.map(([k, label]) => {
                                                                const v = String((d.meals as Record<string, string> | undefined)?.[k] || '').trim();
                                                                const isO = /^(o|○|◯)$/i.test(v);
                                                                const known = !v || isO || MEAL_KO.some(([ja]) => ja === v);
                                                                if (mealEdit === `${d.day}-${k}`) {
                                                                    return (
                                                                        <TextField
                                                                            key={k} label={label} lang="ja" autoFocus placeholder="일본어로 적기" defaultValue={known ? '' : v}
                                                                            onBlur={(e) => { const t = e.target.value.trim(); if (t) patchDay(cur, { meals: { ...(d.meals || {}), [k]: t } }); setMealEdit(null); }}
                                                                            onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setMealEdit(null); }}
                                                                        />
                                                                    );
                                                                }
                                                                return (
                                                                    <SelectBox key={k} label={label} value={isO ? 'O' : v} onValue={(next) => { if (next === '__custom') setMealEdit(`${d.day}-${k}`); else patchDay(cur, { meals: { ...(d.meals || {}), [k]: next } }); }}>
                                                                        <option value="">–</option>
                                                                        {isO && !MEAL_KO.some(([ja]) => ja === 'O') && <option value="O">포함</option>}
                                                                        {MEAL_KO.map(([ja, ko]) => <option key={ja} value={ja}>{ko}</option>)}
                                                                        {!known && <option value={v}>{KO_OF.get(v) || v}</option>}
                                                                        <option value="__custom">직접 입력…</option>
                                                                    </SelectBox>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                </div>
                                                {hotelPick === cur && (
                                                    <div className="sdx-soft">
                                                        <TextField
                                                            aria-label="숙소 이름 직접 입력" lang="ja" placeholder="숙소 이름을 직접 적거나 아래에서 골라요" value={d.accommodation?.name || ''}
                                                            onChange={(e) => {
                                                                const nm = e.target.value;
                                                                const hit = hotelByName(nm);
                                                                if (hit) { fillFromHotel(cur, hit); return; }
                                                                const acc = d.accommodation;
                                                                patchDay(cur, { accommodation: nm ? { name: nm, images: acc?.id ? [] : (acc?.images || []) } : null });
                                                            }}
                                                        />
                                                        {assigned?.name && <p style={s('font-size:13px;line-height:150%;color:(gray-700)')}>예약에 지정한 숙소가 있어서 고객 화면에는 {assigned.name}이(가) 나와요</p>}
                                                        <div style={s('display:flex;flex-wrap:wrap;gap:8px')}>
                                                            {([['all', '전체'], ['ger', '게르'], ['premium', '고급 게르'], ['hotel', '호텔']] as const).map(([k, label]) => <ChipToggleButton key={k} selected={hotelKindTab === k} onClick={() => setHotelKindTab(k)}>{label}</ChipToggleButton>)}
                                                        </div>
                                                        <div className="sdx-hotels">
                                                            {hotelList.map((h) => (
                                                                <button key={h.id} type="button" aria-pressed={d.accommodation?.name === h.name_kr} onClick={() => { fillFromHotel(cur, h); setHotelPick(null); focusDay(d.day); }}>
                                                                    {h.images?.[0] ? <img src={h.images[0]} alt="" loading="lazy" /> : <span className="sdx-ico gray"><SdIcon name="bed" size={20} /></span>}
                                                                    <span><b>{h.name_kr}</b><small>{[HOTEL_KIND[hotelKindOf(h)][0], h.city, h.star_rating ? `${h.star_rating}성` : ''].filter(Boolean).join(' · ')}</small></span>
                                                                </button>
                                                            ))}
                                                            {hotelKindTab === 'all' && SELF_STAYS.map((nm) => (
                                                                <button key={nm} type="button" aria-pressed={d.accommodation?.name === nm} onClick={() => { patchDay(cur, { accommodation: { name: nm, images: [] } }); setHotelPick(null); }}>
                                                                    <span className="sdx-ico gray"><SdIcon name="minus" size={20} /></span><span><b lang="ja">{nm}</b><small>숙박 없음</small></span>
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                            </Panel>
                                        </div>
                                    )}
                                </>}

                                {page === 'inc' && <>
                                    {incPanel('inc')}
                                    {incPanel('exc')}
                                    <div onFocusCapture={() => setFocus({ section: 'q-spot', at: Date.now() })}>
                                        <Panel id="sdp-spot" title="대표 여행지" sub={spotsPicked.length ? '고른 순서대로 고객 화면에 나가요' : '고르지 않으면 고객 화면에 나오지 않아요'} right={
                                            <span style={s('display:flex;align-items:center;gap:12px')}>
                                                {spotsPicked.length > 0 && <TextButton onClick={() => setQ({ spots: [] })}>모두 해제</TextButton>}
                                                <Pill>{spotsPicked.length}개 선택</Pill>
                                            </span>
                                        }>
                                            {spotPool.length === 0 ? <Empty>관광지 마스터에 사진이 있는 관광지를 등록하면 여기서 고를 수 있어요</Empty> : <>
                                                <div style={s('display:flex;flex-wrap:wrap;gap:8px')}>
                                                    {[['all', '전체'] as [string, string], ...regions].map(([r, label]) => <ChipToggleButton key={r} selected={spotRegion === r} onClick={() => setSpotRegion(r)}>{label}</ChipToggleButton>)}
                                                </div>
                                                <div className="sdx-spots">
                                                    {spotList.map((sp) => {
                                                        const order = spotsPicked.indexOf(sp.id);
                                                        return (
                                                            <button key={sp.id} type="button" aria-pressed={order >= 0} title={`고객 화면: ${cleanSpotName(sp.name_kr)}`} onClick={() => toggleSpot(sp.id)}>
                                                                {round(sp.images![0], 60)}<span>{koSpotName(sp.name_kr)}</span>{order >= 0 && <i className="num">{order + 1}</i>}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </>}
                                        </Panel>
                                    </div>
                                </>}
                            </main>

                            <aside className="sdx-plan-side">
                                <Panel title={`총액 ${people}명`}>
                                    <span className="num" style={s('font-size:30px;font-weight:bold;line-height:135%')}>¥{yen(total)}</span>
                                    <div aria-hidden="true" style={s('display:flex;gap:3px;height:12px;border-radius:4px;overflow:hidden')}>
                                        {effDeposit > 0 && <span style={{ flex: `${effDeposit} 1 0`, background: 'var(--seed-scale-color-carrot-400)' }} />}
                                        <span style={{ flex: `${balance || 1} 1 0`, background: total ? 'var(--seed-scale-color-gray-900)' : 'var(--seed-scale-color-gray-200)' }} />
                                    </div>
                                    {([['예약금', '팀당 · PayPal', effDeposit, 'carrot-400'], ['잔금', '현지 현금', balance, 'gray-900']] as const).map(([label, sub, value, color]) => (
                                        <div key={label} style={s('display:flex;align-items:center;gap:10px')}>
                                            <span style={{ width: 10, height: 10, borderRadius: 9999, background: `var(--seed-scale-color-${color})` }} />
                                            <div style={s('flex:1;font-size:14px;line-height:150%')}>{label}<div style={s('font-size:13px;color:(gray-700)')}>{sub}</div></div>
                                            <span className="num" style={s('font-size:16px;font-weight:bold;line-height:135%')}>¥{yen(value)}</span>
                                        </div>
                                    ))}
                                </Panel>
                            </aside>
                        </div>
                    </div>

                    {previewOpen && (
                        <aside className="sdx-plan-preview">
                            <div style={s('flex:none;padding:12px 16px;display:flex;align-items:center;gap:8px;border-bottom:1px solid (gray-200);background:#fff')}>
                                <div style={s('flex:1;min-width:0')}><b style={{ fontSize: 15 }}>고객이 받는 화면</b><div style={s('font-size:13px;color:(gray-700)')}>저장하기 전 내용도 바로 보여요</div></div>
                                {previewUrl && <BoxButton href={previewUrl} target="_blank" title="저장된 내용으로 고객 화면을 새 탭에서 열어요">저장본 열기</BoxButton>}
                                <IconButton icon="close" label="고객 화면 닫기" plain onClick={() => setPreviewOpen(false)} />
                            </div>
                            <div style={s('flex:1;min-height:0;overflow-y:auto;padding:16px')}>
                                <div style={s('margin:0 auto;width:100%;max-width:390px;overflow:hidden;border:1px solid (gray-300);border-radius:20px;background:#fff')}>
                                    <TripDocument doc={preview.doc} images={preview.images} focusTarget={focus} />
                                </div>
                            </div>
                        </aside>
                    )}
                </div>
                <TouristSpotPickerModal open={spotTarget !== null} onClose={() => setSpotTarget(null)} onPick={(spot) => { if (spotTarget) fillFromSpot(spotTarget.d, spotTarget.a, spot); setSpotTarget(null); }} />
            </div>
        );
    }

    return (
        <div className="qe" data-mw-overlay="" style={{ position: 'fixed', inset: 0, zIndex: 210, background: C.bg, display: 'flex', flexDirection: 'column' }}>
            <style>{EDITOR_CSS}</style>

            {/* ── 머리 (고정) ── */}
            <header style={{ flex: 'none', background: 'var(--mw-surface)', borderBottom: `1px solid ${C.line}` }}>
                <div style={{ padding: '0 20px', height: 64, display: 'flex', alignItems: 'center', gap: 12 }}>
                    <button type="button" aria-label="뒤로" onClick={onClose} className="qe-hbg" style={{ ...iconBtn, width: 40, height: 40, borderRadius: 8 }}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={C.ink} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>
                    </button>
                    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap' }}>
                            <span style={{ fontFamily: EN, fontSize: 10, fontWeight: 700, letterSpacing: '0.14em', color: C.mintDeep }}>{kicker}</span>
                            <span style={{ height: 20, padding: '0 8px', borderRadius: 6, background: status.bg, fontSize: 11, fontWeight: 700, color: status.fg, display: 'inline-flex', alignItems: 'center' }}>{status.label}</span>
                            <span style={{ fontSize: 11, color: C.mute }}>{nDone} / {steps.length} 입력됨</span>
                        </span>
                        <span style={{ fontSize: 16, fontWeight: 700, letterSpacing: '-0.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</span>
                    </div>
                    <button type="button" onClick={() => setPreviewOpen(v => !v)} aria-pressed={previewOpen} className="qe-hbd"
                        style={{ ...smallBtn, height: 40, borderRadius: 8, fontSize: 13, fontWeight: 700, ...(previewOpen ? { background: C.ink, color: 'var(--mw-on-dark)', borderColor: C.ink } : {}) }}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5" /></svg>
                        {previewOpen ? '미리보기 닫기' : '고객 화면 보기'}
                    </button>
                    <button type="button" onClick={onClose} className="qe-hbg" style={{ flex: 'none', height: 40, padding: '0 12px', border: 0, borderRadius: 8, background: 'transparent', fontSize: 13, fontWeight: 700, color: C.sub, cursor: 'pointer', whiteSpace: 'nowrap' }}>취소</button>
                    <button type="button" onClick={handleSave} disabled={saving} className="qe-hdark"
                        style={{ flex: 'none', height: 40, padding: '0 18px', border: 0, borderRadius: 8, background: C.ink, fontSize: 13, fontWeight: 700, color: 'var(--mw-on-dark)', cursor: saving ? 'wait' : 'pointer', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: 6, opacity: saving ? 0.7 : 1 }}>
                        <Check size={16} w={2.4} />{saving ? '저장 중…' : '저장'}
                    </button>
                </div>
                <nav className="qe-noscroll" style={{ display: 'flex', gap: 4, overflowX: 'auto', padding: '0 20px 10px' }}>
                    {steps.map(s => (
                        <button key={s.id} type="button" onClick={() => goTo(s.id)} className="qe-hbd"
                            style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, height: 36, padding: '0 14px 0 8px', borderRadius: 999, background: 'var(--mw-surface)', border: `1px solid ${C.line}`, color: C.ink, whiteSpace: 'nowrap', cursor: 'pointer' }}>
                            <span style={{ width: 20, height: 20, borderRadius: '50%', background: s.ok ? C.mint : C.line2, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: EN, fontSize: 10, fontWeight: 700, color: s.ok ? 'var(--mw-surface)' : C.sub }}>
                                {s.ok ? <Check size={10} /> : s.n}
                            </span>
                            <span style={{ fontSize: 12, fontWeight: 700 }}>{s.label}</span>
                            {s.meta && <span style={{ fontSize: 11, color: C.mute }}>{s.meta}</span>}
                        </button>
                    ))}
                </nav>
            </header>

            {/* ── 알림 줄 ── */}
            {saveError && (
                <div role="alert" style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, padding: '10px 20px', background: 'var(--mw-error-soft)', borderBottom: '1px solid var(--mw-error-soft)', fontSize: 12, fontWeight: 700, color: 'var(--mw-error-ink)' }}>
                    <span style={{ flex: 1, minWidth: 0 }}>{saveError}</span>
                    <button type="button" aria-label="닫기" onClick={() => setSaveError(null)} style={{ ...iconBtn, width: 26, height: 26, color: 'var(--mw-error-ink)' }}><XMark size={12} color="currentColor" w={2.4} /></button>
                </div>
            )}
            {notice && (
                <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, padding: '10px 20px', background: C.mintBg2, borderBottom: `1px solid var(--mw-green-80)`, fontSize: 12, fontWeight: 700, color: C.mintDeep }}>
                    <Sparkle size={14} color={C.mint} />
                    <span style={{ flex: 1, minWidth: 0 }}>{notice}</span>
                    {undoDays && (
                        <button type="button" onClick={undoAll} style={{ flex: 'none', height: 28, padding: '0 10px', border: `1px solid ${C.mintLine}`, borderRadius: 8, background: 'var(--mw-surface)', fontSize: 11, fontWeight: 700, color: C.mintDeep, cursor: 'pointer' }}>일정 되돌리기</button>
                    )}
                    <button type="button" aria-label="닫기" onClick={() => { setNotice(null); setUndoDays(null); }} style={{ ...iconBtn, width: 26, height: 26, color: C.mint }}><XMark size={12} color="currentColor" w={2.4} /></button>
                </div>
            )}

            {/* 본문 + 미리보기 칸 (미리보기는 머리 아래에서만 겹친다) */}
            <div style={{ flex: 1, minHeight: 0, position: 'relative', display: 'flex' }}>
            <div ref={scrollRef} style={{ flex: 1, minWidth: 0, overflowY: 'auto' }}>
                <div style={{ maxWidth: 880, width: '100%', margin: '0 auto', padding: '16px 24px 48px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 16 }}>
                    {/* 02 여행 금액 */}
                    <section id="qe-price" style={sectionStyle} onFocusCapture={() => setFocus({ section: 'q-price', at: Date.now() })}>
                        <SecHead n="01" title="여행 금액" hint="프리셋 기본 1인 요금" />
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,220px),1fr))', gap: 14 }}>
                            <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><Lbl>1인 요금</Lbl>
                                <span style={{ position: 'relative', display: 'block' }}>
                                    <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', fontFamily: EN, fontSize: 15, fontWeight: 700, color: C.mute }}>¥</span>
                                    <input inputMode="numeric" value={perPerson ? perPerson.toLocaleString('ja-JP') : ''} placeholder="128,000"
                                        onChange={e => setDs(s => ({ ...s, overview: { ...s.overview, pricePerPerson: String(num(e.target.value)) } }))}
                                        style={fieldStyle({ padding: '0 14px 0 30px', fontFamily: EN, fontWeight: 700 })} />
                                </span></label>
                        </div>
                        <button type="button" onClick={() => setShowMore(v => !v)}
                            style={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 6, height: 32, padding: '0 4px', border: 0, background: 'transparent', fontSize: 12, fontWeight: 700, color: C.sub, cursor: 'pointer', whiteSpace: 'nowrap' }}>
                            <Chevron open={showMore} />추가·할인 · 비고 · 숙박 등급 (선택)
                        </button>
                        {showMore && (
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,200px),1fr))', gap: 14, marginTop: -6 }}>
                                <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><Lbl note="고객 화면에 그대로">추가·할인</Lbl>
                                    <input value={ds.quoteDoc.adjustment} placeholder="-¥10,000 (イベント割引)" onChange={e => setQ({ adjustment: e.target.value })} style={fieldStyle({ fontSize: 14 })} /></label>
                                <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><Lbl>비고</Lbl>
                                    <input value={ds.quoteDoc.remark} onChange={e => setQ({ remark: e.target.value })} style={fieldStyle({ fontSize: 14 })} /></label>
                                <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><Lbl>숙박 등급</Lbl>
                                    <select value={ds.quoteDoc.stayGrade} onChange={e => setQ({ stayGrade: e.target.value === 'standard' ? 'standard' : 'premium' })} style={fieldStyle({ padding: '0 12px', fontSize: 14 })}>
                                        <option value="premium">고급 게르 (프리미엄)</option><option value="standard">일반 게르 (스탠다드)</option>
                                    </select></label>
                            </div>
                        )}
                    </section>

                    {/* 03 일정표 */}
                    <section id="qe-plan" style={{ ...sectionStyle, gap: 16 }}>
                        <SecHead n="02" title="일정표" hint={`${days.length}일`} right={
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                <select value={productId} disabled={loadingProducts} aria-label="상품에서 불러오기" onChange={e => {
                                    const v = e.target.value; setProductId(v);
                                    const p = products.find(x => x.id === v);
                                    if (p) applyProduct(p);
                                }} style={{ height: 38, maxWidth: 240, padding: '0 10px', border: `1px solid ${C.line}`, borderRadius: 8, background: 'var(--mw-surface)', fontSize: 12, fontWeight: 700, color: C.ink }}>
                                    <option value="">{loadingProducts ? '상품 불러오는 중…' : '상품에서 불러오기'}</option>
                                    {products.map(p => { const st = productStats(p); return <option key={p.id} value={p.id}>{p.name} ({st.days}일)</option>; })}
                                </select>
                            </div>
                        } />

                        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                            {days.map((d, i) => {
                                const isOpen = openDay === i;
                                const assigned = assignedOf(d.day);
                                const stayName = assigned?.name || d.accommodation?.name || '';
                                const withImg = d.activities.filter(a => a.images?.length);
                                const linesOpen = !!photoOpen[i];
                                const picking = titlePick === i;
                                const hpicking = hotelPick === i;
                                const stayImg = (assigned?.images || d.accommodation?.images || [])[0];
                                return (
                                    <div key={i}
                                        // 이 DAY 를 고치면 미리보기가 같은 DAY 로 이동해 펼쳐진다 (제목·여행지 고르기는 일정 사진 카드로)
                                        onFocusCapture={e => { if (!(e.target as HTMLElement).closest('[data-film-focus]')) focusDay(d.day); }}
                                        style={{ borderRadius: 8, border: `1.5px solid ${isOpen ? C.mintHi : C.cardLine}`, background: 'var(--mw-surface)', overflow: 'hidden', transition: 'border-color .2s' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 10px 10px 12px' }}>
                                            <button type="button" onClick={() => { setOpenDay(isOpen ? -1 : i); setTitlePick(null); setHotelPick(null); if (!isOpen) focusDay(d.day); }}
                                                style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 12, padding: '2px 0', border: 0, background: 'transparent', textAlign: 'left', cursor: 'pointer', color: C.ink }}>
                                                <span style={{ flex: 'none', width: 44, height: 44, borderRadius: 8, background: isOpen ? C.ink : C.mintBg, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                                                    <span style={{ fontFamily: EN, fontSize: 9, fontWeight: 700, letterSpacing: '0.08em', color: isOpen ? C.glow : C.mintDeep }}>DAY</span>
                                                    <span style={{ fontFamily: EN, fontSize: 16, fontWeight: 700, lineHeight: 1, color: isOpen ? 'var(--mw-surface)' : C.ink }}>{d.day}</span>
                                                </span>
                                                <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                                                    <span style={{ fontFamily: JP, fontSize: 14, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: d.title ? C.ink : C.mute }}>{d.title || '제목 없음'}</span>
                                                    <span style={{ display: 'flex', gap: 10, fontSize: 11, color: C.mute, whiteSpace: 'nowrap', overflow: 'hidden' }}>
                                                        {dateLabel(i) && <span>{dateLabel(i)}</span>}
                                                        <span>일정 {d.activities.length}개</span>
                                                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{stayName || '숙소 미정'}</span>
                                                    </span>
                                                </span>
                                            </button>
                                            <div style={{ flex: 'none', display: 'flex', gap: 2 }}>
                                                <button type="button" aria-label="위로" onClick={() => moveDay(i, i - 1)} className="qe-hbg" style={{ ...iconBtn, opacity: i === 0 ? 0.3 : 1 }} disabled={i === 0}>
                                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={C.sub} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 19V5M6 11l6-6 6 6" /></svg>
                                                </button>
                                                <button type="button" aria-label="아래로" onClick={() => moveDay(i, i + 1)} className="qe-hbg" style={{ ...iconBtn, opacity: i === days.length - 1 ? 0.3 : 1 }} disabled={i === days.length - 1}>
                                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={C.sub} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 5v14M6 13l6 6 6-6" /></svg>
                                                </button>
                                                {delDay === i ? (
                                                    <button type="button" onClick={() => removeDay(i)} style={{ height: 32, padding: '0 10px', border: 0, borderRadius: 8, background: 'var(--mw-error)', fontSize: 11, fontWeight: 700, color: 'var(--mw-on-dark)', cursor: 'pointer', whiteSpace: 'nowrap' }}>삭제?</button>
                                                ) : (
                                                    <button type="button" aria-label="DAY 삭제 (두 번 누르기)" title="DAY 삭제 (두 번 누르기)" onClick={() => removeDay(i)} className="qe-hred" style={iconBtn}>
                                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={C.mute} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></svg>
                                                    </button>
                                                )}
                                                <button type="button" aria-label={isOpen ? '접기' : '펼치기'} onClick={() => { setOpenDay(isOpen ? -1 : i); setTitlePick(null); setHotelPick(null); }} style={iconBtn}>
                                                    <Chevron open={isOpen} size={16} color={C.ink} />
                                                </button>
                                            </div>
                                        </div>

                                        {isOpen && (
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: 18, padding: '4px 16px 18px', borderTop: `1px solid ${C.line2}` }}>
                                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,150px),1fr))', gap: 12, paddingTop: 12 }}>
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, gridColumn: 'span 2', minWidth: 0 }}>
                                                        <Lbl note={spotPool.length ? '▾ 를 눌러 여행지에서 고르기' : undefined}>DAY 제목</Lbl>
                                                        <span data-film-focus="" style={{ display: 'flex', alignItems: 'center', gap: 8, height: 46, padding: '0 6px', border: `1px solid ${C.line}`, borderRadius: 8, boxSizing: 'border-box' }}>
                                                            <button type="button" aria-label="여행지에서 고르기" disabled={!spotPool.length}
                                                                onClick={() => { setTitlePick(picking ? null : i); focusDay(d.day, true); }}
                                                                style={{ flex: 'none', padding: 0, border: 0, borderRadius: '50%', background: 'transparent', cursor: spotPool.length ? 'pointer' : 'default' }}>
                                                                <Thumb src={d.titleImage} size={34} />
                                                            </button>
                                                            <input className="qe-bare" value={d.title} placeholder="ウランバートル" onChange={e => patchDay(i, { title: e.target.value })} onFocus={() => focusDay(d.day, true)}
                                                                style={{ flex: 1, minWidth: 0, height: 40, border: 0, padding: '0 4px', fontFamily: JP, fontSize: 14, fontWeight: 700, color: C.ink, background: 'transparent' }} />
                                                            {spotPool.length > 0 && (
                                                                <button type="button" aria-label="여행지 목록 열기" onClick={() => { setTitlePick(picking ? null : i); focusDay(d.day, true); }}
                                                                    style={{ flex: 'none', width: 34, height: 34, border: 0, borderRadius: 8, background: picking ? C.ink : C.mintBg, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                                    <Chevron open={picking} size={16} color={picking ? 'var(--mw-surface)' : C.mintDeep} />
                                                                </button>
                                                            )}
                                                        </span>
                                                        {d.titleKo && <span style={{ fontSize: 11, color: C.mute }}>뜻: {d.titleKo}</span>}
                                                    </div>
                                                    <label style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}><Lbl>지역 (지도용)</Lbl>
                                                        <input value={d.region || ''} placeholder="テレルジ" onChange={e => patchDay(i, { region: e.target.value })} style={fieldStyle({ padding: '0 12px', fontFamily: JP, fontSize: 13 })} /></label>
                                                    <label style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}><Lbl>이동 시간</Lbl>
                                                        <input value={d.move || ''} placeholder="約4時間" onChange={e => patchDay(i, { move: e.target.value })} style={fieldStyle({ padding: '0 12px', fontFamily: JP, fontSize: 13 })} /></label>
                                                </div>

                                                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: -6 }}>
                                                    <Lbl note="고객 화면 DAY 안에 보여요 · 선택">DAY 포인트</Lbl>
                                                    {/* 고치면 예전에 달린 한국어 뜻은 맞지 않으므로 지운다 */}
                                                    <input value={d.note || ''} placeholder="乗馬は合計約4時間。基礎から段階的に練習します"
                                                        onChange={e => patchDay(i, { note: e.target.value, noteKo: undefined })}
                                                        style={fieldStyle({ fontFamily: JP, fontSize: 13 })} />
                                                    {d.noteKo && <span style={{ fontSize: 11, color: C.mute }}>뜻: {d.noteKo}</span>}
                                                </label>

                                                {picking && (
                                                    // 관광지 마스터에서 고르면 DAY 제목(일본어)과 사진이 함께 들어간다
                                                    <div data-film-focus="" style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 14, borderRadius: 8, background: C.bg }}>
                                                        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                            <span style={{ flex: 1, fontSize: 11, color: C.sub }}>고르면 DAY 제목과 견적서 일정 카드 사진이 함께 바뀌어요</span>
                                                            {d.titleImage && <button type="button" onClick={() => { patchDay(i, { titleImage: undefined }); focusDay(d.day, true); }} style={{ flex: 'none', height: 26, padding: '0 10px', border: 0, borderRadius: 999, background: 'var(--mw-surface)', fontSize: 11, fontWeight: 700, color: C.sub, cursor: 'pointer' }}>사진 빼기</button>}
                                                        </span>
                                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(76px,1fr))', gap: '12px 6px', maxHeight: 212, overflowY: 'auto', paddingTop: 2 }}>
                                                            {spotPool.map(sp => {
                                                                const on = d.titleImage === sp.images![0];
                                                                return (
                                                                    <button key={sp.id} type="button" title={`고객 화면: ${cleanSpotName(sp.name_kr)}`}
                                                                        onClick={() => { patchDay(i, { title: cleanSpotName(sp.name_kr), titleImage: sp.images![0] }); setTitlePick(null); focusDay(d.day, true); }}
                                                                        style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: '4px 0 0', border: 0, background: 'transparent', cursor: 'pointer' }}>
                                                                        <span style={{ borderRadius: '50%', boxShadow: on ? `0 0 0 3px var(--mw-surface),0 0 0 5px ${C.mintHi}` : 'none' }}><Thumb src={sp.images![0]} size={52} /></span>
                                                                        <span style={{ fontSize: 11, fontWeight: on ? 700 : 500, lineHeight: 1.3, color: on ? C.mintDeep : C.body, textAlign: 'center' }}>{koSpotName(sp.name_kr)}</span>
                                                                    </button>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                )}

                                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,280px),1fr))', gap: 12 }}>
                                                    <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><Lbl note="한 줄에 하나">일정 · 일본어</Lbl>
                                                        <textarea rows={6}
                                                            placeholder={'空港でガイドとミーティング後、ウランバートルへ移動\nSIMカード購入・両替・買い物\nチンギスハーン広場・ザイサン展望台 観光'}
                                                            value={itemDraft[i] ?? d.activities.map(a => a.title).join('\n')}
                                                            onChange={e => {
                                                                const text = e.target.value;
                                                                setItemDraft(m => ({ ...m, [i]: text }));
                                                                patchDay(i, { activities: linesToActivities(text, d.activities) });
                                                            }}
                                                            style={{ flex: 1, minHeight: 150, padding: '12px 14px', border: `1px solid ${C.line}`, borderRadius: 8, fontFamily: JP, fontSize: 13, lineHeight: 1.85, color: C.ink, resize: 'vertical', boxSizing: 'border-box' }} />
                                                    </label>
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><Lbl note="관리자만 보여요">한국어 뜻</Lbl>
                                                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2, padding: '10px 14px', borderRadius: 8, background: C.bg, minHeight: 60 }}>
                                                            {d.activities.length === 0 && <span style={{ fontSize: 12, color: C.mute }}>일정을 적으면 여기에 줄 번호가 나와요</span>}
                                                            {d.activities.map((a, j) => (
                                                                <span key={j} style={{ display: 'flex', gap: 10, padding: '3px 0', fontSize: 12, lineHeight: 1.6, color: a.ko ? C.body : C.faint }}>
                                                                    <span style={{ flex: 'none', width: 14, fontFamily: EN, fontSize: 11, fontWeight: 700, color: C.mint }}>{j + 1}</span>
                                                                    <span style={{ flex: 1, minWidth: 0 }}>{a.ko || '(직접 고친 줄 — 뜻 없음)'}</span>
                                                                </span>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>

                                                {d.activities.length > 0 && (
                                                    // 줄별 사진 — 평소에는 접어 둔다 고칠 때만 펼친다
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                                        <button type="button" onClick={() => setPhotoOpen(m => ({ ...m, [i]: !linesOpen }))} aria-expanded={linesOpen}
                                                            style={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 6, height: 30, padding: '0 4px', border: 0, background: 'transparent', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                                                            <Chevron open={linesOpen} color={C.sub} />
                                                            <span style={{ fontSize: 12, fontWeight: 700, color: C.sub }}>줄별 사진</span>
                                                            <span style={{ fontSize: 12, fontWeight: 400, color: C.mute }}>· 선택</span>
                                                            <span style={{ height: 20, padding: '0 7px', borderRadius: 999, background: withImg.length ? C.mintBg : C.grayBg, fontSize: 11, fontWeight: 700, color: withImg.length ? C.mintDeep : C.mute, display: 'inline-flex', alignItems: 'center' }}>관광지 {withImg.length}개</span>
                                                        </button>
                                                        {linesOpen && (
                                                            <>
                                                                <span style={{ marginTop: -4, fontSize: 11, color: C.mute }}>누르면 관광지 마스터에서 골라 사진과 설명이 붙어요 (고객 견적서의 루트·見どころ 사진) · 이름은 위 칸 그대로</span>
                                                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                                                    {d.activities.map((a, j) => {
                                                                        const img = (a.images || [])[0];
                                                                        const key = `${i}-${j}`;
                                                                        return (
                                                                            <span key={j} style={{ display: 'flex', alignItems: 'center', maxWidth: '100%', height: 38, border: `1px solid ${img ? C.mintHi : C.line}`, borderRadius: 999, background: img ? C.mintBg2 : 'var(--mw-surface)' }}>
                                                                                <button type="button" onClick={() => setSpotTarget({ d: i, a: j })}
                                                                                    style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, height: '100%', padding: `0 ${img ? 6 : 12}px 0 4px`, border: 0, background: 'transparent', cursor: 'pointer' }}>
                                                                                    <Thumb src={img} size={30} />
                                                                                    <span style={{ minWidth: 0, maxWidth: 200, fontFamily: JP, fontSize: 12, color: C.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.title}</span>
                                                                                    <span style={{ flex: 'none', fontSize: 10, fontWeight: 700, color: img ? C.mintDeep : C.mute }}>관광지{img && <span style={{ marginLeft: 3, display: 'inline-flex' }}><Check size={9} color="currentColor" w={3.4} /></span>}</span>
                                                                                </button>
                                                                                {img && (
                                                                                    <button type="button" title="설명 고치기 (볼거리 카드에 표시)" onClick={() => setDescOpen(descOpen === key ? null : key)}
                                                                                        style={{ flex: 'none', height: '100%', padding: '0 10px 0 4px', border: 0, background: 'transparent', fontSize: 11, fontWeight: 700, color: a.description ? C.mintDeep : C.mute, cursor: 'pointer' }}>설명</button>
                                                                                )}
                                                                            </span>
                                                                        );
                                                                    })}
                                                                </div>
                                                                {d.activities.map((a, j) => descOpen === `${i}-${j}` && (
                                                                    <textarea key={j} value={a.description} placeholder={`「${a.title}」 설명 (볼거리 카드에 표시)`} onChange={e => patchAct(i, j, { description: e.target.value })}
                                                                        style={{ minHeight: 64, padding: '10px 12px', border: `1px solid ${C.line}`, borderRadius: 8, fontSize: 12, lineHeight: 1.6, color: C.body, resize: 'vertical', boxSizing: 'border-box' }} />
                                                                ))}
                                                            </>
                                                        )}
                                                    </div>
                                                )}

                                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,260px),1fr))', gap: 12, paddingTop: 14, borderTop: `1px solid ${C.line2}` }}>
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                                        <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                                                            <Lbl>숙소</Lbl>
                                                            <span style={{ display: 'flex', gap: 4 }}>
                                                                <button type="button" onClick={() => setHotelPick(hpicking ? null : i)}
                                                                    style={{ flex: 'none', height: 26, padding: '0 10px', border: 0, borderRadius: 999, background: hpicking ? C.ink : C.mintBg, fontSize: 11, fontWeight: 700, color: hpicking ? 'var(--mw-surface)' : C.mintDeep, cursor: 'pointer', whiteSpace: 'nowrap' }}>
                                                                    {hpicking ? '닫기' : '숙소에서 고르기'}
                                                                </button>
                                                            </span>
                                                        </span>
                                                        <span style={{ display: 'flex', alignItems: 'center', gap: 8, height: 46, padding: '0 6px', border: `1px solid ${C.line}`, borderRadius: 8, boxSizing: 'border-box' }}>
                                                            <Thumb src={stayImg} size={34} round={false} radius={8} />
                                                            <input className="qe-bare" value={d.accommodation?.name || ''} placeholder={assigned?.name ? `배정: ${assigned.name}` : '고르거나 직접 입력'}
                                                                onChange={e => {
                                                                    const nm = e.target.value;
                                                                    // 호텔 마스터 이름과 같으면 사진·설명까지 붙인다
                                                                    const hit = hotelByName(nm);
                                                                    if (hit) { fillFromHotel(i, hit); return; }
                                                                    const acc = d.accommodation;
                                                                    // 마스터에서 고른 호텔 이름을 바꾸면 그 호텔 사진은 떼어 낸다
                                                                    patchDay(i, { accommodation: nm ? (acc && acc.name === nm ? acc : { name: nm, images: acc?.id ? [] : (acc?.images || []) }) : null });
                                                                }}
                                                                style={{ flex: 1, minWidth: 0, height: 40, border: 0, padding: '0 4px', fontFamily: EN, fontSize: 13, fontWeight: 700, color: C.ink, background: 'transparent' }} />
                                                        </span>
                                                    </div>
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                                        <Lbl note="고객 화면엔 일본어로">식사</Lbl>
                                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 6 }}>
                                                            {MEAL_SLOTS.map(([k, label]) => {
                                                                const v = String((d.meals as any)?.[k] || '').trim();
                                                                const isO = /^(o|○|◯)$/i.test(v);
                                                                const known = !v || isO || MEAL_KO.some(([ja]) => ja === v);
                                                                const shown = !v ? '없음' : isO ? '포함' : (KO_OF.get(v) || v);
                                                                const editing = mealEdit === `${d.day}-${k}`;
                                                                const tile: React.CSSProperties = { position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 1, height: 46, padding: '0 10px', border: `1px solid ${v ? C.mintLine : C.line}`, borderRadius: 8, background: v ? C.mintBg2 : 'var(--mw-surface)', boxSizing: 'border-box', cursor: 'pointer', minWidth: 0 };
                                                                if (editing) {
                                                                    return (
                                                                        // 직접 입력 — 고객 화면에 그대로 나가므로 일본어. Enter·칸 밖 클릭으로 확정
                                                                        <input key={k} autoFocus defaultValue={known ? '' : v} placeholder={`${label} (일본어)`}
                                                                            onBlur={e => { const t = e.target.value.trim(); if (t) patchDay(i, { meals: { ...(d.meals || {}), [k]: t } }); setMealEdit(null); }}
                                                                            onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setMealEdit(null); }}
                                                                            style={fieldStyle({ padding: '0 10px', fontSize: 12, fontFamily: JP })} />
                                                                    );
                                                                }
                                                                return (
                                                                    <label key={k} style={tile}>
                                                                        <span style={{ fontSize: 10, fontWeight: 700, color: C.mute }}>{label}</span>
                                                                        <span style={{ fontSize: 13, fontWeight: 700, color: v ? C.mintDeep : C.mute, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{shown}</span>
                                                                        <select aria-label={label} value={isO ? 'O' : v}
                                                                            onChange={e => {
                                                                                const next = e.target.value;
                                                                                if (next === '__custom') { setMealEdit(`${d.day}-${k}`); return; }
                                                                                patchDay(i, { meals: { ...(d.meals || {}), [k]: next } });
                                                                            }}
                                                                            style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer', width: '100%' }}>
                                                                            <option value="">없음</option>
                                                                            {MEAL_KO.map(([ja, ko]) => <option key={ja} value={ja}>{ko}</option>)}
                                                                            {!known && <option value={v}>{KO_OF.get(v) || `${v} (일본어)`}</option>}
                                                                            <option value="__custom">직접 입력…</option>
                                                                        </select>
                                                                    </label>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                </div>

                                                {hpicking && (() => {
                                                    const list = hotels.filter(h => hotelKindTab === 'all' || hotelKindOf(h) === hotelKindTab);
                                                    const pickSelf = (nm: string) => { patchDay(i, { accommodation: { name: nm, images: [] } }); setHotelPick(null); };
                                                    return (
                                                        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 14, borderRadius: 8, background: C.bg, marginTop: -6 }}>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                                                <span style={{ flex: 1, minWidth: 0, fontSize: 11, color: C.sub, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>고르면 숙소 이름과 사진이 함께 바뀌어요 · 다음 날 조식이 비어 있으면 호텔식으로</span>
                                                                <div style={{ display: 'flex', gap: 4 }}>
                                                                    {([['all', '전체'], ['ger', '게르'], ['premium', '고급 게르'], ['hotel', '호텔']] as const).map(([k, label]) => {
                                                                        const on = hotelKindTab === k;
                                                                        return <button key={k} type="button" onClick={() => setHotelKindTab(k)} style={{ height: 28, padding: '0 10px', border: 0, borderRadius: 999, background: on ? C.ink : 'var(--mw-surface)', fontSize: 11, fontWeight: 700, color: on ? 'var(--mw-surface)' : C.sub, cursor: 'pointer', whiteSpace: 'nowrap' }}>{label}</button>;
                                                                    })}
                                                                </div>
                                                            </div>
                                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,200px),1fr))', gap: 8, maxHeight: 260, overflowY: 'auto' }}>
                                                                {list.map(h => {
                                                                    const on = d.accommodation?.name === h.name_kr;
                                                                    const [tl, tb, tf] = HOTEL_KIND[hotelKindOf(h)];
                                                                    return (
                                                                        <button key={h.id} type="button" onClick={() => { fillFromHotel(i, h); setHotelPick(null); focusDay(d.day); }}
                                                                            style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 8, border: `1.5px solid ${on ? C.mintHi : 'var(--mw-surface)'}`, borderRadius: 8, background: on ? C.mintBg2 : 'var(--mw-surface)', textAlign: 'left', cursor: 'pointer', minWidth: 0 }}>
                                                                            <Thumb src={h.images?.[0]} size={52} round={false} radius={8} />
                                                                            <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                                                                                <span style={{ fontFamily: EN, fontSize: 13, fontWeight: 700, color: C.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{h.name_kr}</span>
                                                                                <span style={{ display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap', minWidth: 0 }}>
                                                                                    <span style={{ flex: 'none', height: 18, padding: '0 6px', borderRadius: 5, background: tb, fontSize: 10, fontWeight: 700, color: tf, display: 'inline-flex', alignItems: 'center' }}>{tl}</span>
                                                                                    <span style={{ fontSize: 11, color: C.mute, overflow: 'hidden', textOverflow: 'ellipsis' }}>{[h.city, h.star_rating ? `${h.star_rating}성` : ''].filter(Boolean).join(' · ')}</span>
                                                                                </span>
                                                                            </span>
                                                                            {on && <span style={{ flex: 'none', width: 20, height: 20, borderRadius: '50%', background: 'var(--mw-green-800)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Check size={10} w={3.4} /></span>}
                                                                        </button>
                                                                    );
                                                                })}
                                                                {hotelKindTab === 'all' && SELF_STAYS.map(nm => {
                                                                    const on = d.accommodation?.name === nm;
                                                                    const [tl, tb, tf] = HOTEL_KIND.self;
                                                                    return (
                                                                        <button key={nm} type="button" onClick={() => pickSelf(nm)}
                                                                            style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 8, border: `1.5px solid ${on ? C.mintHi : 'var(--mw-surface)'}`, borderRadius: 8, background: on ? C.mintBg2 : 'var(--mw-surface)', textAlign: 'left', cursor: 'pointer' }}>
                                                                            <span style={{ flex: 'none', width: 52, height: 52, borderRadius: 8, background: C.amberBg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, color: C.amberFg }}>—</span>
                                                                            <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
                                                                                <span style={{ fontFamily: JP, fontSize: 13, fontWeight: 700, color: C.ink }}>{nm}</span>
                                                                                <span style={{ alignSelf: 'flex-start', height: 18, padding: '0 6px', borderRadius: 5, background: tb, fontSize: 10, fontWeight: 700, color: tf, display: 'inline-flex', alignItems: 'center' }}>{tl}</span>
                                                                            </span>
                                                                        </button>
                                                                    );
                                                                })}
                                                            </div>
                                                            {hotels.length === 0 && <span style={{ fontSize: 12, color: C.mute }}>호텔 마스터에 등록된 숙소가 없어요 — 위 칸에 직접 입력할 수 있어요.</span>}
                                                        </div>
                                                    );
                                                })()}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                            <button type="button" onClick={addDay} className="qe-hmint"
                                style={{ height: 52, border: `1.5px dashed ${C.mintLine}`, borderRadius: 8, background: 'transparent', fontSize: 13, fontWeight: 700, color: C.mintDeep, cursor: 'pointer' }}>
                                ＋ {days.length ? 'DAY 추가' : '첫 DAY 추가 (또는 위에서 상품 불러오기)'}
                            </button>
                        </div>
                    </section>

                    {/* 04 포함 · 불포함 */}
                    <section id="qe-inc" style={{ ...sectionStyle, gap: 20 }} onFocusCapture={() => setFocus({ section: 'q-inc', at: Date.now() })}>
                        <SecHead n="03" title="포함 · 불포함" hint="누르면 바로 반영돼요 · 고객 화면엔 일본어로" />
                        {([['inc', '포함', INC_OPTS, incNow, excNow, C.mint, C.mintDeep], ['exc', '불포함', EXC_OPTS, excNow, incNow, C.ink, C.sub]] as const).map(([kind, label, opts, cur, other, dot, cntFg]) => (
                            <div key={kind} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: dot }} />
                                    <span style={{ fontSize: 13, fontWeight: 700 }}>{label}</span>
                                    <span style={{ fontFamily: EN, fontSize: 12, fontWeight: 700, color: cntFg }}>{(cur as string[]).length}개</span>
                                </span>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                    {optionsOf(opts as Array<[string, string]>, cur as string[], other as string[]).map(t => {
                                        const on = (cur as string[]).includes(t);
                                        const ko = koOf(t);
                                        const isInc = kind === 'inc';
                                        return (
                                            <button key={t} type="button" title={`고객 화면: ${t}`} aria-pressed={on} onClick={() => { setFocus({ section: 'q-inc', at: Date.now() }); toggleInc(kind, t); }}
                                                style={{ display: 'flex', alignItems: 'center', gap: 6, height: 36, padding: '0 12px 0 8px', border: `1px solid ${on ? (isInc ? C.mintHi : C.ink) : C.line}`, borderRadius: 999, background: on ? (isInc ? C.mintBg2 : C.grayBg) : 'var(--mw-surface)', fontSize: 12, fontWeight: on ? 700 : 500, color: on ? C.ink : C.mute, cursor: 'pointer', whiteSpace: 'nowrap', transition: 'all .15s' }}>
                                                <span style={{ width: 18, height: 18, borderRadius: '50%', background: on ? (isInc ? 'var(--mw-green-800)' : C.ink) : C.line2, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, color: on ? 'var(--mw-surface)' : C.mute }}>{on ? (isInc ? <Check size={10} w={3.4} /> : <XMark size={10} w={3.4} />) : '+'}</span>
                                                {ko || t}
                                                {!ko && <span style={{ height: 16, padding: '0 5px', borderRadius: 4, background: C.amberBg, fontSize: 9, fontWeight: 700, color: C.amberFg, display: 'inline-flex', alignItems: 'center' }}>일본어</span>}
                                            </button>
                                        );
                                    })}
                                </div>
                                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                    <input value={custom[kind].ko} placeholder="직접 추가 — 한국어 (관리자용)"
                                        onChange={e => { const v = e.target.value; setCustom(c => ({ ...c, [kind]: { ...c[kind], ko: v } })); }}
                                        style={{ flex: '1 1 180px', minWidth: 0, height: 38, padding: '0 12px', border: `1px solid ${C.line}`, borderRadius: 8, fontSize: 12, color: C.ink }} />
                                    <input value={custom[kind].ja} placeholder="日本語（お客様画面）"
                                        onChange={e => { const v = e.target.value; setCustom(c => ({ ...c, [kind]: { ...c[kind], ja: v } })); }}
                                        onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); addCustom(kind); } }}
                                        style={{ flex: '1 1 180px', minWidth: 0, height: 38, padding: '0 12px', border: `1px solid ${C.line}`, borderRadius: 8, fontFamily: JP, fontSize: 12, color: C.ink }} />
                                    <button type="button" onClick={() => addCustom(kind)} style={{ flex: 'none', height: 38, padding: '0 14px', border: 0, borderRadius: 8, background: C.mintBg, fontSize: 12, fontWeight: 700, color: C.mintDeep, cursor: 'pointer' }}>추가</button>
                                </div>
                            </div>
                        ))}
                    </section>

                    {/* 05 대표 여행지 (見どころ) */}
                    <section id="qe-spot" style={{ ...sectionStyle, gap: 16 }} onFocusCapture={() => setFocus({ section: 'q-spot', at: Date.now() })}>
                        <SecHead n="04"
                            title={<>대표 여행지 <span style={{ fontFamily: JP, fontWeight: 400, color: C.mute }}>見どころ</span></>}
                            hint={spotsPicked.length ? '고른 순서대로 고객 화면에 나가요' : '고르지 않으면 고객 화면에 나오지 않아요'}
                            right={
                                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                    {spotsPicked.length > 0 && <button type="button" onClick={() => setQ({ spots: [] })} style={{ height: 26, padding: '0 8px', border: 0, background: 'transparent', fontSize: 11, fontWeight: 700, color: C.mute, cursor: 'pointer' }}>모두 해제</button>}
                                    <span style={{ height: 26, padding: '0 10px', borderRadius: 999, background: C.ink, fontSize: 12, fontWeight: 700, color: C.glow, display: 'inline-flex', alignItems: 'center' }}>{spotsPicked.length}개 선택</span>
                                </span>
                            } />
                        {spotPool.length === 0 ? (
                            <span style={{ fontSize: 12, color: C.mute }}>관광지 마스터에 사진이 있는 관광지를 등록하면 여기서 고를 수 있어요.</span>
                        ) : (() => {
                            const regions = SPOT_REGIONS.filter(([r]) => spotPool.some(sp => (sp.region || '') === r));
                            const list = spotPool.filter(sp => spotRegion === 'all' || (sp.region || '') === spotRegion);
                            return (
                                <>
                                    <div className="qe-noscroll" style={{ display: 'flex', gap: 6, overflowX: 'auto' }}>
                                        {[['all', '전체'] as [string, string], ...regions].map(([r, label]) => {
                                            const on = spotRegion === r;
                                            const n = r === 'all' ? spotsPicked.length : spotPool.filter(sp => (sp.region || '') === r && spotsPicked.includes(sp.id)).length;
                                            return (
                                                <button key={r} type="button" onClick={() => setSpotRegion(r)}
                                                    style={{ flex: 'none', height: 34, padding: '0 14px', border: 0, borderRadius: 999, background: on ? C.ink : C.grayBg, fontSize: 12, fontWeight: 700, color: on ? 'var(--mw-surface)' : C.sub, cursor: 'pointer', whiteSpace: 'nowrap' }}>
                                                    {label}{n > 0 && <span style={{ marginLeft: 5, color: on ? C.glow : C.mint }}>{n}</span>}
                                                </button>
                                            );
                                        })}
                                    </div>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(92px,1fr))', gap: '18px 8px' }}>
                                        {list.map(sp => {
                                            const order = spotsPicked.indexOf(sp.id);
                                            const on = order >= 0;
                                            return (
                                                <button key={sp.id} type="button" aria-pressed={on} title={`고객 화면: ${cleanSpotName(sp.name_kr)}`}
                                                    onClick={() => { setFocus({ section: 'q-spot', at: Date.now() }); toggleSpot(sp.id); }}
                                                    style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '4px 0 0', border: 0, background: 'transparent', cursor: 'pointer' }}>
                                                    <span style={{ position: 'relative', width: 64, height: 64, borderRadius: '50%', boxShadow: on ? `0 0 0 3px var(--mw-surface),0 0 0 5px ${C.mintHi}` : 'none', transition: 'box-shadow .2s' }}>
                                                        <Thumb src={sp.images![0]} size={64} />
                                                        {on && <span style={{ position: 'absolute', right: -3, top: -3, minWidth: 22, height: 22, padding: '0 4px', boxSizing: 'border-box', borderRadius: 999, background: 'var(--mw-green-800)', border: '2px solid var(--mw-surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: EN, fontSize: 11, fontWeight: 700, color: 'var(--mw-on-dark)' }}>{order + 1}</span>}
                                                    </span>
                                                    <span style={{ fontSize: 12, fontWeight: on ? 700 : 500, lineHeight: 1.35, color: on ? C.mintDeep : C.body, textAlign: 'center' }}>{koSpotName(sp.name_kr)}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </>
                            );
                        })()}
                        <span style={{ paddingTop: 14, borderTop: `1px solid ${C.line2}`, fontSize: 11, color: C.mute }}>
                            표지 문구 · 숙소 소개 · 팀 · 식사 안내 · 안전 · 공항 · 허가증 · 약관은 모든 고객에게 공통으로 자동 들어가요.
                        </span>
                    </section>
                </div>
            </div>

            {/* ── 미리보기 (「고객 화면 보기」) ── */}
            {previewOpen && (
                <aside style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: 'min(440px,100%)', zIndex: 5, display: 'flex', flexDirection: 'column', background: 'var(--mw-gray-100)', borderLeft: `1px solid ${C.line}`, boxShadow: 'var(--shadow-lg)' }}>
                    <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, height: 56, padding: '0 12px 0 16px', background: 'var(--mw-surface)', borderBottom: `1px solid ${C.line}` }}>
                        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                            <span style={{ fontSize: 13, fontWeight: 700 }}>고객이 받는 화면</span>
                            <span style={{ fontSize: 11, color: C.mute }}>입력하면 바로 반영 · 저장 전 내용</span>
                        </span>
                        {previewUrl && (
                            <a href={previewUrl} target="_blank" rel="noreferrer" title="저장된 내용으로 고객 화면을 새 탭에서 엽니다"
                                style={{ flex: 'none', height: 32, padding: '0 10px', border: `1px solid ${C.line}`, borderRadius: 8, fontSize: 11, fontWeight: 700, color: C.ink, display: 'flex', alignItems: 'center', textDecoration: 'none' }}>저장본 새 탭</a>
                        )}
                        <button type="button" aria-label="미리보기 닫기" onClick={() => setPreviewOpen(false)} className="qe-hbg" style={iconBtn}>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={C.sub} strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
                        </button>
                    </div>
                    <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '12px 12px 20px' }}>
                        <div style={{ margin: '0 auto', width: '100%', maxWidth: 390, overflow: 'hidden', borderRadius: 22, border: '1px solid var(--mw-gray-300)', background: 'var(--mw-surface)' }}>
                            <TripDocument doc={preview.doc} images={preview.images} focusTarget={focus} />
                        </div>
                    </div>
                </aside>
            )}

            </div>

            <TouristSpotPickerModal open={spotTarget !== null} onClose={() => setSpotTarget(null)} onPick={spot => { if (spotTarget) fillFromSpot(spotTarget.d, spotTarget.a, spot); setSpotTarget(null); }} />
        </div>
    );
};
