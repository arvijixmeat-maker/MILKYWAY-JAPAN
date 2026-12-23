/** 시안의 움직임(아티팩트 「중앙몽골 공통 상세페이지」 스크립트를 옮긴 것) — 등장, 게르 사진 · 차량 슬라이더. 돌려주는 함수로 모두 끈다. */
type Mo = HTMLElement & { moDone?: boolean; moHold?: Animation | null; moPlay?: Animation };

const FROM: Record<string, Keyframe> = {
    rise: { opacity: 0, translate: '0 44px' },
    left: { opacity: 0, translate: '-46px 0' },
    pop: { opacity: 0, translate: '0 26px', scale: '.92' },
    zoom: { opacity: 0, scale: '.4' },
};
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function appear(root: HTMLElement): () => void {
    if (!('IntersectionObserver' in window) || !Element.prototype.animate || still()) return () => {};
    const play = (el: Mo) => {
        if (el.moDone) return;
        el.moDone = true;
        el.moHold?.cancel();
        el.moHold = null;
        const wait = Number(el.dataset.d) || 0;
        const a = el.animate([FROM[el.dataset.mo ?? 'rise'] ?? FROM.rise, { opacity: 1, translate: '0 0', scale: '1' }],
            { duration: 750, delay: wait, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
        el.moPlay = a;
        setTimeout(() => a.cancel(), wait + 1100);
    };
    const hold = (el: Mo) => {
        if (!el.moHold) el.moHold = el.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1e6, fill: 'both' });
    };
    const near = new IntersectionObserver((es) => es.forEach((x) => {
        const el = x.target as Mo;
        if (!x.isIntersecting) { el.moHold?.cancel(); el.moHold = null; }
        else if (!el.moDone && x.boundingClientRect.top > innerHeight) hold(el);
    }), { rootMargin: '0px 0px 500px 0px' });
    const seen = new IntersectionObserver((es) => es.forEach((x) => {
        const el = x.target as Mo;
        const top = x.boundingClientRect.top;
        if (x.isIntersecting) play(el);
        else if (el.moDone && top > innerHeight * 0.9) {
            el.moDone = false;
            el.moPlay?.cancel();
            if (top < innerHeight + 500) hold(el);
        }
    }), { rootMargin: '0px 0px -8% 0px' });
    const all = Array.from(root.querySelectorAll<Mo>('[data-mo]'));
    all.forEach((el) => { near.observe(el); seen.observe(el); });
    return () => {
        near.disconnect();
        seen.disconnect();
        all.forEach((el) => { el.moHold?.cancel(); el.moHold = null; el.moPlay?.cancel(); });
    };
}

/** 가로 사진 슬라이더. 손대거나 마우스를 올리면 자동 넘김을 멈춘다 */
function sliders(root: HTMLElement): () => void {
    const off = new AbortController();
    const { signal } = off;
    const timers: number[] = [];
    const smooth: ScrollBehavior = still() ? 'auto' : 'smooth';
    const at = (t: HTMLElement) => Math.round(t.scrollLeft / Math.max(t.clientWidth, 1));
    const show = (t: HTMLElement, i: number) => {
        const n = t.children.length;
        t.scrollTo({ left: ((i + n) % n) * t.clientWidth, behavior: smooth });
    };
    const auto = (box: HTMLElement, track: () => HTMLElement | null, ms: number) => {
        let on = !still();
        const stop = () => { on = false; };
        box.querySelectorAll<HTMLElement>('.gt').forEach((t) => {
            t.addEventListener('pointerdown', stop, { signal });
            t.addEventListener('wheel', (e) => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) stop(); }, { passive: true, signal });
        });
        timers.push(window.setInterval(() => {
            const r = box.getBoundingClientRect();
            const t = track();
            if (on && t && !box.matches(':hover') && r.top < innerHeight && r.bottom > 0) show(t, at(t) + 1);
        }, ms));
        return stop;
    };

    root.querySelectorAll<HTMLElement>('.ger').forEach((box) => {
        const stop = auto(box, () => box.querySelector<HTMLElement>(`.gp-${box.dataset.on} .gt`), 4000);
        const tabs = box.querySelectorAll<HTMLElement>('[data-ger]');
        const press = () => tabs.forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.ger === box.dataset.on)));
        press();
        tabs.forEach((b) => b.addEventListener('click', () => {
            box.dataset.on = b.dataset.ger;
            box.querySelector<HTMLElement>(`.gp-${b.dataset.ger} .gt`)?.scrollTo({ left: 0, behavior: 'instant' });
            press();
        }, { signal }));
        box.querySelectorAll<HTMLElement>('.gp').forEach((p) => {
            const track = p.querySelector<HTMLElement>('.gt');
            const num = p.querySelector<HTMLElement>('.gn');
            if (!track) return;
            track.addEventListener('scroll', () => { if (num) num.textContent = String(at(track) + 1); }, { passive: true, signal });
            p.querySelectorAll<HTMLElement>('[data-go]').forEach((b) => b.addEventListener('click', () => { stop(); show(track, at(track) + Number(b.dataset.go)); }, { signal }));
        });
    });
    root.querySelectorAll<HTMLElement>('.cars').forEach((box) => {
        const track = box.querySelector<HTMLElement>('.gt');
        if (!track) return;
        const stop = auto(box, () => track, 3000);
        track.addEventListener('scroll', () => { box.dataset.at = String(at(track)); }, { passive: true, signal });
        box.querySelectorAll<HTMLElement>('[data-go]').forEach((b) => b.addEventListener('click', () => { stop(); show(track, at(track) + Number(b.dataset.go)); }, { signal }));
        box.querySelectorAll<HTMLElement>('[data-car]').forEach((b) => b.addEventListener('click', () => { stop(); show(track, Number(b.dataset.car)); }, { signal }));
    });
    return () => { off.abort(); timers.forEach((t) => clearInterval(t)); };
}

export function startMotion(root: HTMLElement): () => void {
    const a = sliders(root);
    const b = appear(root);
    return () => { a(); b(); };
}
