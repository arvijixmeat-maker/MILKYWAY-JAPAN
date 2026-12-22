import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { buildHomeData, type HomeData, type ServerHomeData } from '../lib/homeData';

export type { HomeData };

/**
 * 투어 목록(/products) 첫 HTML 에 서버가 같이 보낸 상품 · 매거진 · 카테고리(functions/[[path]].ts). 상품을 API 로 다시 받느라
 * 첫 화면이 기다리지 않게 한다. 서버가 DB 를 읽은 시각을 그대로 넘기므로, 30초가 지난 HTML 이면 바로 새로 받아 온다.
 */
const takeServerHome = (): ServerHomeData | undefined => {
    if (typeof window === 'undefined') return undefined;
    const s = (window as unknown as { __TOUR_LIST__?: ServerHomeData }).__TOUR_LIST__;
    if (!s?.data || !Array.isArray(s.data.products) || !s.data.products.length) return undefined;
    if (!Array.isArray(s.data.magazines) || !Array.isArray(s.data.categories)) return undefined;
    // 기기 시계가 느려도 미래 시각이 되지 않게
    return { data: s.data, at: Math.min(Number(s.at) || 0, Date.now()) };
};
const serverHome = takeServerHome();

export const useHomeData = () => {
    const { data: queryData, isLoading, error } = useQuery({
        queryKey: ['homeData'],
        initialData: serverHome?.data,
        initialDataUpdatedAt: serverHome?.at,
        queryFn: async () => {
            // Tours are the point of every page that uses this, so their failure fails the query
            // (retried, then the home shows a reload notice). Magazines and categories only decorate
            // the page: if one of them fails, the rest still shows. (Banners have their own query.)
            const [productsRes, magazinesRes, categoriesRes] = await Promise.allSettled([
                api.products.list(),
                api.magazines.list(),
                api.categories.list()
            ]);
            if (productsRes.status === 'rejected') throw productsRes.reason;
            const productsData = productsRes.value;
            const magazinesData = magazinesRes.status === 'fulfilled' ? magazinesRes.value : [];
            const categoriesData = categoriesRes.status === 'fulfilled' ? categoriesRes.value : [];

            return buildHomeData(productsData, magazinesData, categoriesData);
        },
        staleTime: 1000 * 30, // 30 seconds
        gcTime: 1000 * 60 * 30,   // 30 minutes
        refetchOnWindowFocus: true,
    });

    // Provide default empty values to match previous interface
    const data: HomeData = queryData || {
        products: [],
        magazines: [],
        categories: []
    };

    return { data, isLoading, error };
};
