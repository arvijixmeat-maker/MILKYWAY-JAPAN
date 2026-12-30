import React from 'react';

/** 시안의 선 아이콘 (24×24, 선 1.7) — 아이콘 글꼴을 쓰지 않는다 */
const PATHS = {
    dashboard: 'M4 4h7v7H4z M13 4h7v4h-7z M13 11h7v9h-7z M4 14h7v6H4z',
    ticket: 'M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z M14 7v10',
    doc: 'M6 3h9l4 4v14H6z M9 11h7M9 15h7',
    bed: 'M3 19v-9M3 16h18M21 19v-6a3 3 0 0 0-3-3h-7v6 M7 12.5h.01',
    rates: 'M4 5h2v5M4 10h4M4 14h3v2.5H4V19h3 M11 7h9M11 17h9',
    send: 'M21 3 10 14M21 3l-7 18-4-7-7-4z',
    calc: 'M6 3h12v18H6z M9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01',
    calendar: 'M4 6h16v14H4z M4 10h16M8 3v5M16 3v5',
    people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M2.5 20a6.5 6.5 0 0 1 13 0 M16 4.5a3.5 3.5 0 0 1 0 6.2M18 14.2a6.5 6.5 0 0 1 3.5 5.8',
    luggage: 'M5 8h14v12H5z M9 8V4h6v4M9 12v4M15 12v4',
    image: 'M4 5h16v14H4z M4 16l5-5 4 4 3-3 4 4 M15 9h.01',
    'i-news': 'M4 5h12v15H6a2 2 0 0 1-2-2z M16 9h4v9a2 2 0 0 1-4 0M7 9h6M7 13h6M7 16h4',
    template: 'M4 4h16v5H4z M4 13h7v7H4zM15 13h5v7h-5z',
    star: 'm12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z',
    help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 16.8h.01',
    inbox: 'M4 13 7 5h10l3 8v6H4z M4 13h5a3 3 0 0 0 6 0h5',
    home: 'M4 11 12 4l8 7v9H4z M10 20v-6h4v6',
    megaphone: 'M4 10v4h3l9 4V6L7 10z M19 9.5a4 4 0 0 1 0 5M7 14l1.500 6h3l-1.300-4.700',
    tree: 'M4 4h6v5H4z M14 9h6v5h-6zM14 16h6v5h-6z M7 9v9.500h7M7 11.500h7',
    hotel: 'M5 21V4h14v17M3 21h18 M9 8h.01M12 8h.01M15 8h.01M9 12h.01M12 12h.01M15 12h.01 M10 21v-5h4v5',
    mountain: 'M2.500 19 9 7l4 7 2.500-4 6 9z',
    contact: 'M4 5h16v15H4z M12 13a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z M7.500 17.500a4.500 4.500 0 0 1 9 0M8 3v3M16 3v3',
    logout: 'M10 4H5v16h5M15 8l4 4-4 4M19 12H9',
    right: 'M9 5l7 7-7 7',
    left: 'M15 5l-7 7 7 7',
    down: 'M6 9l6 6 6-6',
    bell: 'M6 16V10a6 6 0 0 1 12 0v6l2 2.5H4z M10 21h4',
    external: 'M8 16 17 7M9 7h8v8',
    food: 'M6 3v7a2.5 2.5 0 0 0 5 0V3M8.5 3v18M17 3c-2 1-3 4-3 7h3zM17 3v18',
    pass: 'M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z M9 10.5h6M9 13.5h4',
    compass: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M15.5 8.5l-2 5-5 2 2-5z',
    pump: 'M5 21V5h9v16M3 21h13M8 9h3M14 11h2a2 2 0 0 1 2 2v3a1.5 1.5 0 0 0 3 0V9l-3-3',
    carton: 'M4 8l8-4 8 4v8l-8 4-8-4z M4 8l8 4 8-4M12 12v8',
    slip: 'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6M9 12h6',
    search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M16 16l4.500 4.500',
    person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4.5 20.5a7.5 7.5 0 0 1 15 0',
    'i-wallet': 'M4 6h14v3M4 6v13h16V9H4 M16 14h.01',
    map: 'M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z M9 4v13.5M15 6.5V20',
    edit: 'M4 20h4L19.5 8.5l-4-4L4 16z',
    eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z M12 14.8a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6z',
    link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1 M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.700l1-1',
    contract: 'M6 3h12v9M6 3v18h6 M9 8h6M9 12h3M14 19l6-6 1.5 1.5-6 6H14z',
    copy: 'M9 9h11v11H9z M15 9V4H4v11h5',
    close: 'M6 6l12 12M18 6 6 18',
    check: 'm5 12.5 4.5 4.5L19 7.5',
    trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
    clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 7v5l3 2',
    mail: 'M4 6h16v12H4z m4 7 8 6 8-6',
    refresh: 'M20 11a8 8 0 0 0-14.500-4L4 9M4 4v5h5 M4 13a8 8 0 0 0 14.500 4l1.500-2M20 20v-5h-5',
    download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
    'i-more': 'M5 12h.01M12 12h.01M19 12h.01',
    warn: 'M12 4 2.500 20h19z M12 10v5M12 17.500h.01',
    lock: 'M6 11h12v9H6z M8.500 11V8a3.500 3.500 0 0 1 7 0v3',
    minus: 'M5 12h14',
    plus: 'M12 5v14M5 12h14',
    plane: 'M10.500 13.500 3 11l1.500-1.500 7 1L16 6c1-1 2.500-1.500 3.300-.800.700.800.200 2.300-.800 3.300L14 13l1 7-1.500 1.500-2.500-7.500-3 3v2.500L6.500 21 5 18l-3-1.500L3.500 15H6z',
    landing: 'M3 20h18M4 9l3 5 13 3c.5-2-1-3-3-3.5l-3-.8L9 6 7 5.5l2 5-3-.8L5 8z',
    takeoff: 'M3 12l18-8-6 17-3.5-7z',
    van: 'M4 16v-4l2-5h12l2 5v4z M4 12h16M7.5 19v-3M16.5 19v-3M7.5 14h.01M16.5 14h.01',
    'eye-off': 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z M12 14.8a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6z M4 4l16 16',
} as const;

export type SdIconName = keyof typeof PATHS;

export const SdIcon: React.FC<{ name: SdIconName; size?: number }> = ({ name, size = 18 }) => (
    <svg
        width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7}
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none' }}
    >
        {name === 'mail'
            ? <><path d="M4 6h16v12H4z" /><path d="m4 7 8 6 8-6" /></>
            : <path d={PATHS[name]} />}
    </svg>
);
