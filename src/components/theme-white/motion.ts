import { useEffect, type RefObject } from 'react';

/** 시안의 움직임과 휴대폰 치수. 클래스 .hv 가 붙은 것만 움직이고, 「視差効果を減らす」 설정이면 모두 멈춘다. */
export const WHITE_CSS = `
.twp{--u:1px;width:860px;margin:0 auto;overflow:hidden;background:#fff;color:#16191D;font-size:16px;line-height:normal;word-break:auto-phrase;line-break:strict;font-feature-settings:"palt";overflow-wrap:anywhere}
.twp-m{--u:calc(min(100vw,480px)/430);width:100%}
.twp h2,.twp h3,.twp div{text-wrap:pretty}
.twp a{text-decoration:none}
.twp button{font-family:inherit;-webkit-tap-highlight-color:transparent}
.twp-track{scrollbar-width:none}.twp-track::-webkit-scrollbar{display:none}
@keyframes hvSlide{0%,20%{transform:translateX(0)}25%,45%{transform:translateX(-20%)}50%,70%{transform:translateX(-40%)}75%,95%{transform:translateX(-60%)}100%{transform:translateX(-80%)}}
@keyframes hvBird{0%{transform:translate(-12%,0);opacity:0}8%{opacity:1}88%{opacity:1}100%{transform:translate(100%,-9%);opacity:0}}
@keyframes hvFlap{from{transform:scaleY(1)}to{transform:scaleY(.35)}}
@keyframes hvBob{from{transform:translateY(-1.5px) rotate(-1.5deg)}to{transform:translateY(1.5px) rotate(1.5deg)}}
@keyframes hvSail{0%,4%{transform:translate(0,0)}46%,54%{transform:translate(16%,-13.5%)}96%,100%{transform:translate(0,0)}}
@keyframes hvTurn{0%,49%{transform:scaleX(1)}51%,99%{transform:scaleX(-1)}100%{transform:scaleX(1)}}
@keyframes hvRipple{0%{transform:translateX(-7px);opacity:0}50%{opacity:.85}100%{transform:translateX(9px);opacity:0}}
@keyframes hvSway{from{transform:translateX(-10px)}to{transform:translateX(12px)}}
@keyframes hvRing{from{transform:scale(1);opacity:.75}to{transform:scale(2);opacity:0}}
@keyframes hvWave{from{transform:translateX(0)}to{transform:translateX(-50%)}}
@keyframes hvStar{0%,100%{opacity:.15;transform:scale(.6)}50%{opacity:1;transform:scale(1.15)}}
@keyframes hvEmber{0%{transform:translate(0,0) scale(1);opacity:0}15%{opacity:1}100%{transform:translate(var(--dx),-92px) scale(.4);opacity:0}}
@keyframes hvCaravan{0%{transform:translateX(100%)}100%{transform:translateX(-48%)}}
@keyframes hvHerd{0%{transform:translateX(-52%)}100%{transform:translateX(100%)}}
@keyframes hvGal{0%{transform:translateY(0) rotate(3deg)}100%{transform:translateY(-5px) rotate(-5deg)}}
@media (hover:hover){.hvz img{transition:transform .7s cubic-bezier(.2,.7,.2,1)}.hvz:hover img{transform:scale(1.06)}}
@media (prefers-reduced-motion:reduce){.twp [aria-expanded],.twp [aria-expanded] *{transition:none !important}.hv{animation:none !important}.hvz img{transition:none}.hvz:hover img{transform:none}}
`;

/** 스크롤하면 [data-m] 안의 요소가 차례로 올라온다. hero 는 열자마자, 나머지는 화면에 들어올 때 한 번. */
export const useReveal = (ref: RefObject<HTMLElement | null>) => useEffect(() => {
    const root = ref.current;
    if (!root || !root.animate || !window.IntersectionObserver) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) return;
    const anims: Animation[] = [];
    const groups = new Map<Element, Animation[]>();
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
        if (!e.isIntersecting) return;
        groups.get(e.target)?.forEach((a) => a.play());
        io.unobserve(e.target);
    }), { threshold: 0.12 });
    root.querySelectorAll('[data-m]').forEach((g) => {
        const kind = g.getAttribute('data-m');
        // 이미 보이고 있는 것은 다시 숨기지 않는다
        if (kind !== 'hero' && g.getBoundingClientRect().top < window.innerHeight * 0.9) return;
        const from = kind === 'tiles' ? 'scale(.94)' : kind === 'stack' ? 'translateY(44px)' : 'translateY(24px)';
        const list = [...g.children].map((el, i) => {
            const a = el.animate(
                [{ opacity: 0, transform: from }, { opacity: 1, transform: 'none' }],
                { duration: kind === 'stack' ? 750 : 850, delay: i * (kind === 'stack' ? 110 : 130), easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' },
            );
            if (kind !== 'hero') a.pause();
            anims.push(a);
            return a;
        });
        if (kind !== 'hero') { groups.set(g, list); io.observe(g); }
    });
    const stop = () => { if (mq.matches) { io.disconnect(); anims.forEach((a) => a.cancel()); } };
    mq.addEventListener('change', stop);
    return () => { mq.removeEventListener('change', stop); io.disconnect(); anims.forEach((a) => a.cancel()); };
}, [ref]);
