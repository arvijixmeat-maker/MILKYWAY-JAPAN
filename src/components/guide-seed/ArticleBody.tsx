import type { ReactNode } from 'react';
import DOMPurify from 'dompurify';
import { SimpleSlider } from '../ui/SimpleSlider';
import { LocationCard, type LocationInfo } from '../magazine/LocationCard';
import { fixQuoteLinks } from '../../lib/magazineSeo';

export interface TocItem { id: string; n: string; text: string }

/**
 * Turns the stored article HTML into React nodes: image sliders and location cards
 * become components, headings get numbers and anchors for the table of contents.
 *
 * `imageAlts` is the per-image alt text set in the admin (keyed by image URL); it wins over the
 * alt stored in the HTML. Links to the old /quote address go to the estimate form.
 */
export function buildArticleBody(content: string, title: string, imageAlts?: Record<string, string>): { body: ReactNode; toc: TocItem[] } {
    const doc = new DOMParser().parseFromString(fixQuoteLinks(content || ''), 'text/html');
    doc.querySelectorAll('img').forEach((img, i) => {
        const set = imageAlts?.[img.getAttribute('src') || '']?.trim();
        if (set) img.setAttribute('alt', set);
        const alt = img.getAttribute('alt')?.trim() || '';
        if (!alt || /^(image|img|photo|picture|slide|画像|写真)\s*\d*$/i.test(alt) || /[가-힣]/.test(alt)) {
            img.setAttribute('alt', `${title || 'モンゴル旅行'} 写真${i + 1}`);
        }
        img.setAttribute('loading', 'lazy');
        img.setAttribute('decoding', 'async');
    });
    const toc: TocItem[] = [];
    doc.querySelectorAll('h2').forEach((h) => {
        const text = (h.textContent || '').trim();
        if (!text) return;
        const n = String(toc.length + 1).padStart(2, '0');
        const id = `s${toc.length + 1}`;
        h.setAttribute('id', id);
        if (!/^\d+[.．、)]/.test(text)) h.setAttribute('data-n', n);
        toc.push({ id, n, text: text.replace(/^\d+[.．、)]\s*/, '') });
    });

    const out: ReactNode[] = [];
    let buf = '';
    const flush = (key: string) => {
        if (!buf) return;
        out.push(<div key={key} dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(buf, { ADD_ATTR: ['data-n'] }) }} />);
        buf = '';
    };
    Array.from(doc.body.childNodes).forEach((node, i) => {
        const el = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : null;
        if (el?.classList.contains('magazine-slider')) {
            flush(`h${i}`);
            const images = (el.getAttribute('data-images') || '').split(',').filter(Boolean);
            if (images.length) out.push(<SimpleSlider key={`sl${i}`} images={images} altPrefix={title} alts={images.map((u) => imageAlts?.[u]?.trim() || '')} />);
            return;
        }
        if (el?.classList.contains('magazine-location')) {
            flush(`h${i}`);
            try {
                const d = JSON.parse(decodeURIComponent(el.getAttribute('data-payload') || ''));
                const loc: LocationInfo = {
                    name: d.name || undefined, address: d.address || undefined, phone: d.phone || undefined, website: d.website || undefined,
                    hours: d.hours || undefined, mapEmbedUrl: d.mapEmbedUrl || undefined, mapQuery: d.mapQuery || undefined,
                };
                out.push(<div key={`lc${i}`} style={{ margin: '24px 0' }}><LocationCard location={loc} /></div>);
            } catch { /* malformed payload */ }
            return;
        }
        // Editor preview leftovers of the slider block.
        if (el && el.tagName === 'DIV' && /イメージスライダー|이미지 슬라이더/.test(el.textContent || '') && el.querySelector('img')) return;
        buf += el ? el.outerHTML : node.textContent || '';
    });
    flush('end');
    return { body: out, toc };
}
