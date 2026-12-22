import { lazy, type ComponentType } from 'react';

const load = () => import('../pages/TourProducts');
const LazyPage = lazy(() => load().then((m) => ({ default: m.TourProducts })));
let ready: ComponentType | null = null;

/**
 * /products 를 바로 연 손님은 화면 파일까지 받은 뒤 한 번에 그린다. lazy 로 두면 로딩 표시를 한 번 띄운 다음
 * React 가 최소 0.3초를 더 기다려 목록을 보이고, 그 사이 첫 사진들을 두 번 받는다. 다른 주소에서는 기다리지 않는다(null).
 */
// eslint-disable-next-line react-refresh/only-export-components
export function prepareTourList(): Promise<void> | null {
    if (window.location.pathname !== '/products') return null;
    return load().then((m) => { ready = m.TourProducts; }).catch(() => { /* 아래 lazy 가 다시 받는다 */ });
}

export function TourListPage() {
    const Page = ready ?? LazyPage;
    return <Page />;
}
