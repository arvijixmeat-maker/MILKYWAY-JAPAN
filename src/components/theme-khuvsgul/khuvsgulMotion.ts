import { useEffect, type RefObject } from 'react';

/** 시안의 움직임과 휴대폰 치수. 클래스 .kh 가 붙은 것만 움직이고, 「視差効果を減らす」 설정이면 모두 멈춘다. */
export const KH_CSS = `
.khp{--u:1px;width:860px;margin:0 auto;overflow:hidden;background:#fff;color:#222;font-size:16px;line-height:normal;word-break:auto-phrase;line-break:strict;font-feature-settings:"palt";overflow-wrap:anywhere}
.khp-m{--u:calc(min(100vw,480px)/430);width:100%}
.khp h2,.khp div{text-wrap:pretty}
.khp a{text-decoration:none}
.khp button{font-family:inherit;-webkit-tap-highlight-color:transparent}
.khp-track{scrollbar-width:none}.khp-track::-webkit-scrollbar{display:none}
@keyframes khSlide{0%,20%{transform:translateX(0)}25%,45%{transform:translateX(-20%)}50%,70%{transform:translateX(-40%)}75%,95%{transform:translateX(-60%)}100%{transform:translateX(-80%)}}
@keyframes khBird{0%{transform:translate(-12%,0);opacity:0}8%{opacity:1}88%{opacity:1}100%{transform:translate(100%,-9%);opacity:0}}
@keyframes khFlap{from{transform:scaleY(1)}to{transform:scaleY(.35)}}
@keyframes khCloud{from{transform:translateX(-9px)}to{transform:translateX(24px)}}
@keyframes khBob{from{transform:translateY(-1.5px) rotate(-1.5deg)}to{transform:translateY(1.5px) rotate(1.5deg)}}
@keyframes khSail{0%,4%{transform:translate(0,0)}46%,54%{transform:translate(16%,-13.5%)}96%,100%{transform:translate(0,0)}}
@keyframes khTurn{0%,49%{transform:scaleX(1)}51%,99%{transform:scaleX(-1)}100%{transform:scaleX(1)}}
@keyframes khRipple{0%{transform:translateX(-7px);opacity:0}50%{opacity:.85}100%{transform:translateX(9px);opacity:0}}
@keyframes khSway{from{transform:translateX(-10px)}to{transform:translateX(12px)}}
@keyframes khRing{from{transform:scale(1);opacity:.75}to{transform:scale(2);opacity:0}}
@keyframes khWave{from{transform:translateX(0)}to{transform:translateX(-50%)}}
@keyframes khStar{0%,100%{opacity:.15;transform:scale(.6)}50%{opacity:1;transform:scale(1.15)}}
@keyframes khEmber{0%{transform:translate(0,0) scale(1);opacity:0}15%{opacity:1}100%{transform:translate(var(--dx),-92px) scale(.4);opacity:0}}
@media (hover:hover){.khz img{transition:transform .7s cubic-bezier(.2,.7,.2,1)}.khz:hover img{transform:scale(1.06)}}
@media (prefers-reduced-motion:reduce){.khp [aria-expanded],.khp [aria-expanded] *{transition:none !important}.kh{animation:none !important}.khz img{transition:none}.khz:hover img{transform:none}}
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
