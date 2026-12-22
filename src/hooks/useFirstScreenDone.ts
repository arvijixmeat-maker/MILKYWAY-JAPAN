import { useEffect, useState } from 'react';

/**
 * 첫 화면 사진이 다 그려졌는지. 휴대폰 목록에서 아래쪽 상품 사진이 첫 사진과 회선을 나눠 쓰지 않게, 그 사진들은 이때부터 받는다.
 * 페이지를 이미 연 뒤(사이트 안에서 옮겨 오거나 뒤로 가기)에는 처음부터 true. 손님이 먼저 내리거나 3초가 지나도 true.
 */
export function useFirstScreenDone(): boolean {
    const [done, setDone] = useState(() => document.readyState === 'complete');
    useEffect(() => {
        if (done) return;
        const finish = () => setDone(true);
        const afterPaint = () => requestAnimationFrame(() => requestAnimationFrame(finish));
        const timer = window.setTimeout(finish, 3000);
        if (document.readyState === 'complete') afterPaint();
        window.addEventListener('load', afterPaint);
        window.addEventListener('scroll', finish, { passive: true });
        window.addEventListener('touchmove', finish, { passive: true });
        return () => {
            window.clearTimeout(timer);
            window.removeEventListener('load', afterPaint);
            window.removeEventListener('scroll', finish);
            window.removeEventListener('touchmove', finish);
        };
    }, [done]);
    return done;
}
