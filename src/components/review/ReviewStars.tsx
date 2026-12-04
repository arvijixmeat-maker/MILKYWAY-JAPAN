import React from 'react';
import { SI } from '../common-shell/seed';
import { SEED } from '../../design-system';

interface ReviewStarsProps {
    rating: number;
    size?: number;
    className?: string;
}

// Seed: filled stars in the amber warning colour, empty ones gray200 (inline SVG, no icon font).
export const ReviewStars: React.FC<ReviewStarsProps> = ({ rating, size = 16, className = '' }) => {
    const filled = Math.round(rating);
    return (
        <div className={className} style={{ display: 'flex', gap: 2 }} role="img" aria-label={`${rating}/5`}>
            {[...Array(5)].map((_, i) => (
                <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flex: 'none', fill: i < filled ? SEED.color.warning : SEED.color.gray200 }}>
                    <path d={SI.star} />
                </svg>
            ))}
        </div>
    );
};

// Title and content often hold the same sentence (admin-pasted reviews). Returns whether
// the title should be rendered separately above the content, or if it's a redundant prefix.
export const shouldShowTitle = (title?: string, content?: string): boolean => {
    const t = (title ?? '').trim();
    const c = (content ?? '').trim();
    if (t.length === 0) return false;
    if (c.length === 0) return true;
    return !c.startsWith(t);
};
