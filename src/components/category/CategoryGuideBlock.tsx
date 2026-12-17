import React, { useEffect, useMemo } from 'react';
import { BlogTile } from '../guide-seed/GuideParts';
import { useGuideData } from '../guide-seed/guideData';
import { SEED } from '../../design-system';
import type { CategorySeo } from '../../lib/categorySeo';

/** 数字・英字は Montserrat、文章は Pretendard JP(테마 페이지와 같은 id 로 한 번만) */
const NUM = `'Montserrat', ${SEED.font}`;
const useMontserrat = () => useEffect(() => {
    if (document.getElementById('mw-font-montserrat')) return;
    const l = document.createElement('link');
    l.id = 'mw-font-montserrat'; l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Montserrat:wght@500;700&display=swap';
    document.head.appendChild(l);
}, []);

/**
 * カテゴリーページ下の案内ブロック: 見出し · 導入文 · ポイント3つ · 関連する旅行ガイド。
 * 文言は src/lib/categorySeo.ts(サーバーの先出しHTMLと同じ文)。
 */
export const CategoryGuideBlock: React.FC<{ seo: CategorySeo; pc: boolean }> = ({ seo, pc }) => {
    useMontserrat();
    const { all } = useGuideData();
    const related = useMemo(
        () => seo.articles.map((k) => all.find((a) => a.slug === k || a.id === k)).filter((a): a is NonNullable<typeof a> => !!a),
        [seo.articles, all],
    );
    const wrap: React.CSSProperties = pc
        ? { maxWidth: 1120, margin: '0 auto', padding: '0 32px', boxSizing: 'border-box' }
        : { padding: '0 20px' };
    const h2: React.CSSProperties = { margin: 0, fontSize: pc ? 24 : 20, fontWeight: 700, lineHeight: 1.4, color: SEED.color.gray900 };

    return (
        <div style={{ fontFamily: SEED.font, color: SEED.color.gray900, background: SEED.color.gray00, padding: pc ? '72px 0 96px' : '48px 0 56px', display: 'flex', flexDirection: 'column', gap: pc ? 64 : 44 }}>
            <section aria-labelledby="cat-guide" style={{ ...wrap, display: 'flex', flexDirection: 'column', gap: pc ? 20 : 14 }}>
                <h2 id="cat-guide" style={h2}>{seo.heading}</h2>
                <p style={{ margin: 0, maxWidth: 760, fontSize: pc ? 16 : 15, lineHeight: 1.8, color: SEED.color.gray700 }}>{seo.lead}</p>
                <ol style={{ listStyle: 'none', margin: pc ? '12px 0 0' : '6px 0 0', padding: 0, display: 'grid', gridTemplateColumns: pc ? 'repeat(3, 1fr)' : '1fr', gap: pc ? 20 : 12 }}>
                    {seo.points.map((pt, i) => (
                        <li key={pt.h} style={{ border: `1px solid ${SEED.color.gray200}`, borderRadius: SEED.radius.medium, padding: pc ? 24 : 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
                            <span style={{ fontFamily: NUM, fontSize: 13, fontWeight: 700, color: SEED.color.gray500 }}>{String(i + 1).padStart(2, '0')}</span>
                            <h3 style={{ margin: 0, fontSize: pc ? 17 : 16, fontWeight: 700, lineHeight: 1.5 }}>{pt.h}</h3>
                            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.75, color: SEED.color.gray700 }}>{pt.t}</p>
                        </li>
                    ))}
                </ol>
            </section>
            {related.length > 0 && (
                <section aria-labelledby="cat-articles" style={{ ...wrap, display: 'flex', flexDirection: 'column', gap: pc ? 24 : 16 }}>
                    <h2 id="cat-articles" style={h2}>{seo.articlesHeading}</h2>
                    <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: pc ? 'repeat(4, 1fr)' : 'repeat(2, 1fr)', gap: pc ? 20 : 12 }}>
                        {related.map((a) => <li key={a.id}><BlogTile item={a} pc={pc} /></li>)}
                    </ul>
                </section>
            )}
        </div>
    );
};
