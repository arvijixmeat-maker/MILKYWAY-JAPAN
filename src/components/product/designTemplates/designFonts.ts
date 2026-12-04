import { useEffect } from 'react';

/**
 * 디자인 템플릿(Claude Design 원본)은 Noto Sans JP 로 그려져 있다.
 * 사이트 기본 글꼴은 Pretendard JP 라 Noto 를 전역으로 불러오지 않으므로,
 * 디자인 블록 · 디자인 일정표가 화면에 나올 때만 원본이 쓰던 굵기(400〜800)를 불러온다.
 * 빠지면 글자 폭 · 줄바꿈이 원본 디자인과 달라진다.
 */
export function useDesignFonts() {
    useEffect(() => {
        const id = 'design-tpl-noto';
        if (document.getElementById(id)) return;
        const link = document.createElement('link');
        link.id = id;
        link.rel = 'stylesheet';
        link.href = 'https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;600;700;800&display=swap';
        document.head.appendChild(link);
    }, []);
}
