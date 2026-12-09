import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { ProductFAQ, TourNotices } from '../../types/product';
import { cleanNotices, DEFAULT_NOTICES } from './tourDetailContent';

/*
 * 모든 상품이 같이 쓰는 FAQ · 유의사항(상품에 따로 쓴 것이 없을 때 고객 화면에 나오는 것).
 *   FAQ      = /api/tour-faqs (faqs 표 'tour-common' — 관리자 FAQ 관리 「상품 공통 FAQ」 탭과 같은 데이터), 비면 아래 기본 문구
 *   유의사항 = settings 의 common_notices (JSON TourNotices), 비면 tourDetailContent 의 DEFAULT_NOTICES
 * 관리자 상품 편집 「상세 정보」 탭에서 공통으로 고칠 수 있음(ProductFaqEditor · ProductNoticeEditor).
 */

export const COMMON_NOTICES_KEY = 'common_notices';
export const COMMON_NOTICES_QUERY = ['commonNotices'] as const;
export const COMMON_FAQS_QUERY = ['tourFaqs'] as const;

/** 공통 FAQ 를 한 번도 저장하지 않았을 때(또는 비웠을 때) 나오는 기본 문구 */
export const DEFAULT_PRODUCT_FAQS: ProductFAQ[] = [
    { q: '出発前に何を準備したらいいですか？', a: '国際線航空券・パスポート (有効期限6ヶ月以上)・モンゴルビザが必要です。ビザ申請は弊社でもサポートいたします。気温差が大きいため、季節を問わず羽織りものは必須です。' },
    { q: 'キャンセル規定を教えてください。', a: '予約金はホテルおよび宿泊施設の前払金として使用するため、日程キャンセルの場合は返金不可となります。キャンセルや日程変更をご希望の場合は、お早めにLINEまたはメールでご連絡ください。' },
    { q: 'ゲル宿泊は寝具がありますか？', a: '全てのゲルキャンプにベッド・マットレス・毛布・タオルを完備しています。冬季には電気毛布もご用意します。' },
    { q: '1人旅でも参加できますか？', a: 'もちろん可能です。一人参加追加料金 ¥18,000 を頂戴しております (個室追加料金分)。同行者募集の掲示板もご利用ください。' },
    { q: '食事のアレルギー対応はありますか？', a: '事前にお知らせいただければ、食物アレルギーや宗教上の食事制限に個別対応いたします。ベジタリアン・ヴィーガン対応も可能です。' },
    { q: '現地での通信手段は？', a: 'ウランバートル市内は4G完備。ゴビ・テレルジでは電波が弱い場所もあります。ガイドが衛星電話を所持しているため緊急連絡は可能です。' },
];

/** 공통 FAQ — stored: 저장된 것(없으면 빈 배열), items: 고객 화면에 나오는 것 */
export function useCommonFaqs(): { stored: ProductFAQ[]; items: ProductFAQ[]; isDefault: boolean; loading: boolean } {
    const { data, isLoading } = useQuery({
        queryKey: COMMON_FAQS_QUERY,
        staleTime: 1000 * 60 * 5,
        queryFn: async () => {
            try {
                const rows = await api.tourFaqs.list();
                return Array.isArray(rows) ? rows.map((r): ProductFAQ => ({ q: r.question, a: r.answer })) : [];
            } catch (e) {
                console.error('tour-faqs fetch failed:', e);
                return [] as ProductFAQ[];
            }
        },
    });
    const stored = data ?? [];
    return { stored, items: stored.length > 0 ? stored : DEFAULT_PRODUCT_FAQS, isDefault: stored.length === 0, loading: isLoading };
}

export function parseCommonNotices(raw: unknown): TourNotices | null {
    if (typeof raw !== 'string' || !raw.trim()) return null;
    try {
        return cleanNotices(JSON.parse(raw) as TourNotices);
    } catch {
        return null;
    }
}

/** 공통 유의사항 — notices: 고객 화면에 나오는 것, isDefault: 아직 저장하지 않아 코드의 기본 문구 */
export function useCommonNotices(): { notices: TourNotices; isDefault: boolean; loading: boolean } {
    const { data, isLoading } = useQuery({
        queryKey: COMMON_NOTICES_QUERY,
        staleTime: 1000 * 60 * 5,
        queryFn: async () => {
            try {
                const res = await api.settings.get(COMMON_NOTICES_KEY);
                return parseCommonNotices(res?.value);
            } catch (e) {
                console.error('common notices fetch failed:', e);
                return null;
            }
        },
    });
    return { notices: data ?? DEFAULT_NOTICES, isDefault: !data, loading: isLoading };
}

/** 고객 화면에 나가는 글에 한글이 섞였는지 (공통 저장 전에 막음 — 고객 화면에 한국어 금지) */
export const hasHangul = (s: string) => /[ㄱ-ㆎ가-힣]/.test(s);
