import React from 'react';

/** 시안의 게르 그림 (머리 부분) */
export const GerArt: React.FC = () => (
    <svg viewBox="0 0 280 250" role="img" aria-label="받침대 위의 몽골 게르" style={{ width: '100%', height: 'auto', display: 'block' }}>
    <defs>
    <linearGradient id="gBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c4cbd4" /><stop offset="1" stopColor="#f2f3f6" stopOpacity="0" /></linearGradient>
    <linearGradient id="gRim" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#079475" /><stop offset=".3" stopColor="#70E5C2" /><stop offset=".65" stopColor="#36D1A7" /><stop offset="1" stopColor="#067661" /></linearGradient>
    <linearGradient id="gTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#e6eaee" /></linearGradient>
    <linearGradient id="gWall" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#c9ced6" /><stop offset=".35" stopColor="#ffffff" /><stop offset=".7" stopColor="#eef0f3" /><stop offset="1" stopColor="#b4bac4" /></linearGradient>
    <linearGradient id="gRoof" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#d5d9e0" /><stop offset=".38" stopColor="#ffffff" /><stop offset="1" stopColor="#bcc2cc" /></linearGradient>
    </defs>
    <path d="M26 172v78h228v-78z" fill="url(#gBody)" />
    <path d="M26 166v12a114 24 0 0 0 228 0v-12z" fill="url(#gRim)" />
    <ellipse cx="140" cy="166" rx="114" ry="24" fill="url(#gTop)" />
    <ellipse cx="146" cy="169" rx="82" ry="13" fill="#212124" opacity=".14" />
    <path d="M70 108v50q70 24 140 0v-50z" fill="url(#gWall)" />
    <path d="M70 124q70 24 140 0v5q-70 24-140 0zM70 145q70 24 140 0v5q-70 24-140 0z" fill="#36D1A7" />
    <path d="M60 110C82 84 110 66 124 60h32c14 6 42 24 64 50q-80 30-160 0z" fill="url(#gRoof)" />
    <path d="M60 110q80 30 160 0v5q-80 30-160 0z" fill="#12B28C" />
    <path d="M124 61 98 119M156 61l26 58" stroke="#aeb5c0" strokeWidth="1.500" fill="none" />
    <ellipse cx="140" cy="60" rx="17" ry="5" fill="#212124" />
    <path d="M144 60V34h7v26z" fill="#4d5159" /><ellipse cx="147.500" cy="34" rx="3.500" ry="1.500" fill="#212124" />
    <path d="M121 127q19 3 38 0v43q-19 3-38 0z" fill="#075E4E" />
    <path d="M125 131q15 2 30 0v35q-15 2-30 0z" fill="#36D1A7" />
    <path d="M140 132v35" stroke="#075E4E" strokeWidth="2" />
    <path d="M52 40l3 8 8 3-8 3-3 8-3-8-8-3 8-3zM226 28l2.500 6.500 6.500 2.500-6.500 2.500-2.500 6.500-2.500-6.500-6.500-2.500 6.500-2.500z" fill="#36D1A7" />
    </svg>
);

/** 메뉴 위 로고 */
export const BrandMark: React.FC = () => (
    <svg width="42" height="42" viewBox="0 0 42 42" aria-hidden="true" style={{ flex: 'none', display: 'block' }}><rect width="42" height="42" rx="12" fill="#212124" /><circle cx="21" cy="16" r="9" fill="#36D1A7" /><path d="M5.500 25.500C10 21.200 15.500 18.800 18.800 18v-1.800h4.400V18c3.300.800 8.800 3.200 13.300 7.500z" fill="#fff" stroke="#212124" strokeWidth="2" strokeLinejoin="round" /><path d="M8.500 24.500h25v7.300c0 .900-.700 1.600-1.600 1.600H10.100c-.900 0-1.600-.700-1.600-1.600z" fill="#fff" /><path d="M8.500 26h25v1.800h-25z" fill="#36D1A7" /><path d="M18.300 26h5.400v7.400h-5.400z" fill="#212124" /><path d="M33.500 6.500l.900 2.600 2.600.900-2.600.900-.900 2.600-.900-2.600-2.600-.900 2.600-.900z" fill="#fff" /><circle cx="8" cy="13" r="1.200" fill="#fff" /></svg>
);
