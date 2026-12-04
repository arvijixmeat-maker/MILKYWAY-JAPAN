import React, { useState, useRef, useEffect, type CSSProperties, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { uploadImage } from '../utils/upload';
import { useTranslation } from 'react-i18next';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { DesktopLayout } from '../components/layout-desktop/DesktopLayout';
import { MobileShell } from '../components/mobile/MobileShell';
import { SEO } from '../components/seo/SEO';
import { SIcon } from '../components/common-shell/ShellIcons';
import { BoxButton, ChipRadioGroup, ChipToggleButton, MultilineTextField, SEED, TextField } from '../design-system';

const STYLE_KEYS = ['healing', 'photo', 'activity', 'food', 'camping'];
const GENDER_KEYS = ['any', 'male', 'female'];
const AGE_KEYS = ['20s', '30s', '40s', '50s_plus'];

const PHOTO_ICON = 'M5 4.5h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2zM3 16l5-5 4 4 3-3 5 5M16 9.5h.01';
const MINUS_ICON = 'M5 12h14';
const PLUS_ICON = 'M12 5v14M5 12h14';

/** Style labels carry a leading emoji (kept in stored data for filters); the form shows the words only. */
const plainLabel = (label: string) => label.replace(/^[^\p{L}\p{N}]+/u, '').trim();

/** Stored dates are "M.D" (no year); rebuild YYYY-MM-DD for the date input using the post's creation date. */
const toInputDate = (value: string | undefined, createdAt: string | undefined): string => {
    const v = (value || '').trim();
    const iso = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    const pad = (n: number) => String(n).padStart(2, '0');
    if (iso) return `${iso[1]}-${pad(Number(iso[2]))}-${pad(Number(iso[3]))}`;
    const md = v.match(/^(\d{1,2})\.(\d{1,2})$/);
    if (!md) return '';
    const base = createdAt ? new Date(createdAt) : new Date();
    const d = new Date(base.getFullYear(), Number(md[1]) - 1, Number(md[2]));
    // A trip date well before the posting date belongs to the following year.
    if (d.getTime() < base.getTime() - 14 * 86400000) d.setFullYear(d.getFullYear() + 1);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const toList = (v: unknown): string[] => {
    if (Array.isArray(v)) return v.filter((x): x is string => typeof x === 'string');
    if (typeof v === 'string') {
        try {
            const parsed = JSON.parse(v);
            return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
        } catch {
            return [];
        }
    }
    return [];
};

const SECTION_TITLE: CSSProperties = { margin: '0 0 14px', fontSize: 17, fontWeight: 700, color: SEED.color.gray900 };
const FIELD_LABEL: CSSProperties = { display: 'block', margin: '0 0 8px', fontSize: 14, fontWeight: 700, color: SEED.color.gray900 };
const CHIP_ROW: CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: 8 };
const STEP_BTN: CSSProperties = { width: 40, height: 40, borderRadius: 999, border: `1px solid ${SEED.color.gray300}`, background: SEED.color.gray00, color: SEED.color.gray900, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, cursor: 'pointer' };

/** Mobile: sections separated by a gray band; PC: one column with spacing only. */
function Section({ title, desktop, children }: { title?: string; desktop: boolean; children: ReactNode }) {
    return (
        <section style={{ padding: desktop ? 0 : '24px 16px', borderTop: desktop ? 0 : `8px solid ${SEED.color.gray100}` }}>
            {title && <h2 style={SECTION_TITLE}>{title}</h2>}
            {children}
        </section>
    );
}

export const TravelMateWrite: React.FC = () => {
    const navigate = useNavigate();
    const isDesktop = useIsDesktop();
    const { t } = useTranslation();
    const imageInputRef = useRef<HTMLInputElement>(null);
    // ?edit=<postId> opens the form on an existing post (author or admin only).
    const [searchParams] = useSearchParams();
    const editId = searchParams.get('edit');

    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [count, setCount] = useState(4);
    const [gender, setGender] = useState('any');
    const [selectedAges, setSelectedAges] = useState<string[]>(['30s']);
    const [selectedRegion, setSelectedRegion] = useState('central_mongolia');
    const [styles, setStyles] = useState<string[]>(['healing']);
    const [image, setImage] = useState('');
    const [uploading, setUploading] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [loadingPost, setLoadingPost] = useState(!!editId);

    const regions = [
        { key: 'central_mongolia', label: 'travel_mates.tabs.central_mongolia' },
        { key: 'gobi_desert', label: 'travel_mates.tabs.gobi_desert' },
        { key: 'khuvsgul', label: 'travel_mates.tabs.khuvsgul' },
        { key: 'trekking', label: 'travel_mates.tabs.trekking' },
        { key: 'golf', label: 'travel_mates.tabs.golf' }
    ];

    // Edit mode: load the post and map its stored labels back onto the form's keys.
    useEffect(() => {
        if (!editId) return;
        let cancelled = false;
        (async () => {
            const [post, me] = await Promise.all([
                api.travelMates.get(editId).catch(() => null),
                api.auth.me(),
            ]);
            if (cancelled) return;
            if (!me) {
                navigate('/login', { state: { from: `/travel-mates/write?edit=${editId}` } });
                return;
            }
            if (!post || (post.user_id !== me.id && me.role !== 'admin')) {
                alert(t('travel_mates.write.edit_forbidden', { defaultValue: 'この投稿を編集する権限がありません。' }));
                navigate(post ? `/travel-mates/${editId}` : '/travel-mates');
                return;
            }
            setTitle(post.title || '');
            setDescription(post.description || post.content || '');
            setStartDate(toInputDate(post.start_date, post.created_at));
            setEndDate(toInputDate(post.end_date, post.created_at));
            if (Number(post.recruit_count) > 0) setCount(Number(post.recruit_count));
            if (post.gender) setGender(post.gender);
            setSelectedAges(toList(post.age_groups));
            const region = regions.find((r) => t(r.label) === post.region);
            if (region) setSelectedRegion(region.key);
            const storedStyles = toList(post.styles);
            setStyles(STYLE_KEYS.filter((k) => storedStyles.includes(t(`travel_mates.filters.style_${k}`))));
            setImage(post.image || '');
            setLoadingPost(false);
        })();
        return () => { cancelled = true; };
        // Load once per post; t/regions are stable for the page's lifetime.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [editId]);

    const toggleAge = (age: string) => {
        if (selectedAges.includes(age)) {
            setSelectedAges(selectedAges.filter(a => a !== age));
        } else {
            setSelectedAges([...selectedAges, age]);
        }
    };

    const toggleStyle = (style: string) => {
        if (styles.includes(style)) {
            setStyles(styles.filter(s => s !== style));
        } else {
            setStyles([...styles, style]);
        }
    };

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (file) {
            setUploading(true);
            try {
                const url = await uploadImage(file, 'travel-mates');
                setImage(url);
            } catch {
                alert(t('travel_mates.write.image_upload_fail', { defaultValue: '画像のアップロードに失敗しました。' }));
            } finally {
                setUploading(false);
            }
        }
    };

    const calculateDuration = (start: string, end: string): string => {
        if (!start || !end) return '';
        const startD = new Date(start);
        const endD = new Date(end);
        const diffTime = Math.abs(endD.getTime() - startD.getTime());
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        if (diffDays === 0) return t('travel_mates.detail.one_day', { defaultValue: '1 Day' });
        return `${diffDays}${t('travel_mates.detail.nights', { defaultValue: 'N' })} ${diffDays + 1}${t('travel_mates.detail.days', { defaultValue: 'D' })}`;
    };

    const formatDate = (dateStr: string): string => {
        if (!dateStr) return '';
        const date = new Date(dateStr);
        return `${date.getMonth() + 1}.${date.getDate()}`;
    };

    const generateTags = (): string[] => {
        const tags: string[] = [];
        if (selectedRegion) tags.push(`#${t(`travel_mates.tabs.${selectedRegion}`)}`);

        styles.forEach(style => {
            tags.push(`#${plainLabel(t(`travel_mates.filters.style_${style}`))}`);
        });
        return tags.slice(0, 4);
    };

    const handleSubmit = async () => {
        if (!title.trim()) {
            alert(t('travel_mates.write.alert_title'));
            return;
        }
        if (!startDate) {
            alert(t('travel_mates.write.alert_date'));
            return;
        }
        if (!description.trim()) {
            alert(t('travel_mates.write.alert_desc'));
            return;
        }

        setIsSubmitting(true);
        try {
            const me = await api.auth.me();
            if (!me) {
                alert(t('travel_mates.detail.login_required'));
                navigate('/login', { state: { from: editId ? `/travel-mates/write?edit=${editId}` : '/travel-mates/write' } });
                return;
            }

            if (editId) {
                // Only the editable fields; author, counters and status stay as they are.
                await api.travelMates.update(editId, {
                    title: title.trim(),
                    description: description.trim(),
                    start_date: formatDate(startDate),
                    end_date: endDate ? formatDate(endDate) : formatDate(startDate),
                    duration: calculateDuration(startDate, endDate || startDate),
                    recruit_count: count,
                    gender: gender,
                    age_groups: selectedAges,
                    region: t(`travel_mates.tabs.${selectedRegion}`),
                    styles: styles.map(s => t(`travel_mates.filters.style_${s}`)),
                    tags: generateTags(),
                    image: image || 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800',
                });
                alert(t('travel_mates.write.edit_success', { defaultValue: '投稿を更新しました。' }));
                navigate(`/travel-mates/${editId}`);
                return;
            }

            const newPost = {
                user_id: me?.id,
                title: title.trim(),
                description: description.trim(),
                start_date: formatDate(startDate),
                end_date: endDate ? formatDate(endDate) : formatDate(startDate),
                duration: calculateDuration(startDate, endDate || startDate),
                recruit_count: count,
                gender: gender,
                age_groups: selectedAges,
                region: t(`travel_mates.tabs.${selectedRegion}`),
                styles: styles.map(s => t(`travel_mates.filters.style_${s}`)),
                tags: generateTags(),
                image: image || 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800',
                author_name: me?.user_metadata?.name || '',
                author_image: me?.user_metadata?.avatar_url || '',
                author_info: `Traveler`, // Simplified
                status: 'recruiting',
                view_count: 0,
                comment_count: 0
            };

            await api.travelMates.create(newPost);

            alert(t('travel_mates.write.success'));
            navigate('/travel-mates');
        } catch (error) {
            console.error('Failed to save post:', error);
            alert(editId ? '保存に失敗しました。' : '投稿に失敗しました。時間をおいて再度お試しください。');
        } finally {
            setIsSubmitting(false);
        }
    };

    const heading = editId ? t('travel_mates.write.edit_title', { defaultValue: '投稿を編集' }) : '旅仲間を募集する';
    const submitLabel = editId ? t('travel_mates.write.edit_submit', { defaultValue: '変更を保存' }) : t('travel_mates.write.submit_btn');
    const submitButton = (
        <BoxButton size="large" fullWidth loading={isSubmitting} disabled={loadingPost || uploading} onClick={handleSubmit}>
            {submitLabel}
        </BoxButton>
    );

    const gap = isDesktop ? 40 : 0;

    const form = (
        <div style={{ display: 'flex', flexDirection: 'column', gap, color: SEED.color.gray900 }}>
            <section style={{ padding: isDesktop ? 0 : '20px 16px 24px', display: 'flex', flexDirection: 'column', gap: 20 }}>
                <div>
                    <span style={FIELD_LABEL}>{t('travel_mates.write.image_label')}</span>
                    <button
                        type="button"
                        onClick={() => imageInputRef.current?.click()}
                        disabled={uploading}
                        aria-label={image ? '代表画像を変更' : '代表画像を選ぶ'}
                        style={{ position: 'relative', width: '100%', height: isDesktop ? 220 : 168, borderRadius: 8, border: image ? 0 : `1px dashed ${SEED.color.gray400}`, background: SEED.color.gray50, overflow: 'hidden', padding: 0, cursor: uploading ? 'default' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'inherit' }}
                    >
                        {image ? (
                            <>
                                <img src={image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} loading="lazy" decoding="async" />
                                <span style={{ position: 'absolute', right: 10, bottom: 10, padding: '6px 12px', borderRadius: 999, background: 'rgba(0,0,0,0.6)', color: SEED.color.gray00, fontSize: 13, fontWeight: 700 }}>
                                    {uploading ? 'アップロード中…' : '画像を変更'}
                                </span>
                            </>
                        ) : (
                            <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, color: SEED.color.gray600 }}>
                                <SIcon d={PHOTO_ICON} size={32} />
                                <span style={{ fontSize: 13 }}>{uploading ? 'アップロード中…' : t('travel_mates.write.image_upload_desc')}</span>
                            </span>
                        )}
                    </button>
                    <input ref={imageInputRef} type="file" accept="image/*" onChange={handleImageUpload} style={{ display: 'none' }} />
                </div>
                <TextField
                    label={t('travel_mates.write.title_label')}
                    placeholder={t('travel_mates.write.title_placeholder')}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                />
            </section>

            <Section desktop={isDesktop} title={t('travel_mates.write.period_label')}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 12, marginBottom: 20 }}>
                    <TextField type="date" label={t('travel_mates.write.start_date')} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                    <TextField type="date" label={t('travel_mates.write.end_date')} value={endDate} min={startDate || undefined} onChange={(e) => setEndDate(e.target.value)} />
                </div>
                <span style={FIELD_LABEL}>{t('travel_mates.write.region_label')}</span>
                <ChipRadioGroup
                    aria-label={t('travel_mates.write.region_label')}
                    items={regions.map((r) => ({ value: r.key, label: t(r.label) }))}
                    value={selectedRegion}
                    onValueChange={setSelectedRegion}
                />
            </Section>

            <Section desktop={isDesktop} title="募集条件">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: 16, borderRadius: 8, background: SEED.color.gray50, marginBottom: 20 }}>
                    <span style={{ fontSize: 14, fontWeight: 700 }}>{t('travel_mates.write.count_label')}</span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                        <button type="button" aria-label="1名減らす" onClick={() => setCount(Math.max(1, count - 1))} disabled={count <= 1} style={{ ...STEP_BTN, opacity: count <= 1 ? 0.4 : 1, cursor: count <= 1 ? 'default' : 'pointer' }}>
                            <SIcon d={MINUS_ICON} size={18} width={2} />
                        </button>
                        <span aria-live="polite" style={{ minWidth: 36, textAlign: 'center', fontSize: 17, fontWeight: 700 }}>{count}名</span>
                        <button type="button" aria-label="1名増やす" onClick={() => setCount(count + 1)} style={STEP_BTN}>
                            <SIcon d={PLUS_ICON} size={18} width={2} />
                        </button>
                    </span>
                </div>
                <span style={FIELD_LABEL}>{t('travel_mates.write.gender_label')}</span>
                <ChipRadioGroup
                    aria-label={t('travel_mates.write.gender_label')}
                    items={GENDER_KEYS.map((g) => ({ value: g, label: t(`travel_mates.filters.gender_${g}`) }))}
                    value={gender}
                    onValueChange={setGender}
                    style={{ marginBottom: 20 }}
                />
                <span style={FIELD_LABEL}>{t('travel_mates.write.age_label')}</span>
                <div style={CHIP_ROW}>
                    {AGE_KEYS.map((age) => (
                        <ChipToggleButton key={age} selected={selectedAges.includes(age)} onSelectedChange={() => toggleAge(age)}>
                            {t(`travel_mates.filters.age_${age}`)}
                        </ChipToggleButton>
                    ))}
                </div>
            </Section>

            <Section desktop={isDesktop} title={t('travel_mates.write.style_label')}>
                <div style={CHIP_ROW}>
                    {STYLE_KEYS.map((style) => (
                        <ChipToggleButton key={style} selected={styles.includes(style)} onSelectedChange={() => toggleStyle(style)}>
                            {plainLabel(t(`travel_mates.filters.style_${style}`))}
                        </ChipToggleButton>
                    ))}
                </div>
            </Section>

            <Section desktop={isDesktop}>
                <MultilineTextField
                    label={t('travel_mates.write.description_label')}
                    placeholder={t('travel_mates.write.description_placeholder')}
                    rows={8}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                />
            </Section>
        </div>
    );

    const seo = <SEO title={heading} robots="noindex, nofollow" />;

    if (isDesktop) {
        return (
            <>
                {seo}
                <DesktopLayout>
                    <div style={{ maxWidth: 720, margin: '0 auto', padding: '40px 24px 96px' }}>
                        <h1 style={{ margin: '0 0 32px', fontSize: 28, fontWeight: 700, color: SEED.color.gray900 }}>{heading}</h1>
                        {form}
                        <div style={{ marginTop: 40, paddingTop: 24, borderTop: `1px solid ${SEED.color.gray200}` }}>{submitButton}</div>
                    </div>
                </DesktopLayout>
            </>
        );
    }

    return (
        <>
            {seo}
            <MobileShell
                title={heading}
                onBack={() => navigate(-1)}
                footer={false}
                bottomBar={
                    <div style={{ position: 'sticky', bottom: 0, zIndex: 30, background: SEED.color.gray00, borderTop: `1px solid ${SEED.color.gray200}`, padding: '10px 16px calc(10px + env(safe-area-inset-bottom))' }}>
                        {submitButton}
                    </div>
                }
            >
                {form}
            </MobileShell>
        </>
    );
};
