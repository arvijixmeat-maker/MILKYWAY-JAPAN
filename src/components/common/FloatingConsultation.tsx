import React from 'react';
import { useTranslation } from 'react-i18next';
import { SEED } from '../../design-system';

// 회사 LINE 공식계정 채팅 링크 (Footer / QuickLinks와 동일)
const LINE_CHAT_URL = 'https://line.me/ti/p/2mQyucsGcT';

/**
 * 채널톡 런처처럼 모든 고객 페이지에 항상 떠 있는 LINE 상담 바로가기 버튼.
 * 누르면 LINE 공식계정 채팅이 바로 열린다.
 * 위치는 index.css의 `.floating-line-btn`에서 제어 — 채널톡 런처 바로 위에 쌓여 겹치지 않는다.
 * Seed: 흰 원 + gray200 테두리, 떠 있는 버튼이라 그림자는 유지.
 */
export const FloatingConsultation: React.FC = () => {
    const { t } = useTranslation();
    const label = t('home.quick_links.line', 'LINEで相談');

    return (
        <a
            href={LINE_CHAT_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={label}
            title={label}
            className="floating-line-btn"
            style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center', width: 54, height: 54, borderRadius: 9999,
                background: SEED.color.gray00, border: `1px solid ${SEED.color.gray200}`, boxShadow: '0 6px 16px rgba(0,0,0,0.15)',
            }}
        >
            <img
                src="/assets/icons/line.webp"
                alt=""
                width={34}
                height={34}
                style={{ width: 34, height: 34, objectFit: 'contain' }}
                loading="lazy"
                decoding="async"
            />
        </a>
    );
};
