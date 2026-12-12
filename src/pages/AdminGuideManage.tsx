import React, { useState, useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Link2 } from 'lucide-react';
import { AdminLayout } from '../components/admin/AdminLayout';
import { markGuidesSeen } from '../components/admin/adminNav';
import { Icon } from '../components/admin/console/Icon';
import { Button, Notice } from '../components/admin/ui';
import { fmtAdminDate } from '../components/admin/ui/date';
import { api } from '../lib/api';
import {
    JLPT_FILTERS, JLPT_LABEL_KO, JLPT_LEVELS, MAX_VEHICLE_PHOTOS, ROLE_FILTERS, ROLE_LABEL_KO,
    guideProfileOf, guideProfilePayload, passesJlpt, passesRole, vehicleTextKo,
    type GuideProfile, type JlptFilter, type RoleFilter,
} from '../lib/guideProfile';
import { uploadImage } from '../utils/upload';

/** 가이드 등록 화면(/guide-register) 주소 — 관리자가 보고 있는 사이트 주소 기준 */
const registerUrl = (invite?: string) => `${window.location.origin}/guide-register${invite ? `?invite=${encodeURIComponent(invite)}` : ''}`;

const copyText = async (text: string) => {
    try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
};

type LinkNote =
    | { kind: 'invite'; url: string; expiresAt: string; copied: boolean }
    | { kind: 'anyone'; url: string; copied: boolean }
    | { kind: 'no-table'; url: string; copied: boolean }
    | { kind: 'error'; message: string };

interface Guide {
    id: string;
    name: string;
    image: string;
    introduction: string;
    phone: string;
    languages: string[];
    specialties: string[];
    status: string;
    experienceYears: number;
    createdAt: string;
    /** 일본어 등급 · 역할 · 차량(2026-12-12) */
    profile: GuideProfile;
}

const EMPTY_PROFILE: GuideProfile = { jlptLevel: '', guideRole: 'guide', hasVehicle: null, vehicleModel: '', vehicleSeats: 0, vehiclePhotos: [] };

export const AdminGuideManage: React.FC = () => {
    const [guides, setGuides] = useState<Guide[]>([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingGuide, setEditingGuide] = useState<Guide | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [jlptFilter, setJlptFilter] = useState<JlptFilter>('all');
    const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
    const [linkNote, setLinkNote] = useState<LinkNote | null>(null);
    const [linkBusy, setLinkBusy] = useState(false);
    const [approvedNote, setApprovedNote] = useState('');
    const [approvingId, setApprovingId] = useState('');

    const [formData, setFormData] = useState<Omit<Guide, 'id' | 'createdAt' | 'status'>>({
        name: '',
        image: '',
        introduction: '',
        phone: '',
        experienceYears: 0,
        languages: [],
        specialties: [],
        profile: EMPTY_PROFILE,
    });

    const loadGuides = async () => {
        try {
            const data = await api.tourGuides.list();
            if (Array.isArray(data)) {
                setGuides(data.map((g: any) => ({
                    id: g.id,
                    name: g.name,
                    image: g.image || '',
                    introduction: g.bio || g.introduction || '',
                    phone: g.phone || '',
                    experienceYears: g.experience_years || 0,
                    languages: typeof g.languages === 'string' ? JSON.parse(g.languages || '[]') : (g.languages || []),
                    specialties: typeof g.specialties === 'string' ? JSON.parse(g.specialties || '[]') : (g.specialties || []),
                    status: g.status || 'active',
                    createdAt: g.created_at || g.createdAt,
                    profile: guideProfileOf(g),
                })));
            }
        } catch (error) {
            console.error('Error fetching guides:', error);
        }
    };

    useEffect(() => { loadGuides(); markGuidesSeen(); }, []);

    /** 「가이드 등록 링크 복사」 — 한 사람용 초대 링크(한 번 · 14일). 2026-12-12부터 모든 등록이 자동 승인 */
    const copyInviteLink = async () => {
        setLinkBusy(true);
        try {
            const { token, expiresAt } = await api.tourGuides.createInvite();
            const url = registerUrl(token);
            setLinkNote({ kind: 'invite', url, expiresAt, copied: await copyText(url) });
        } catch (e: unknown) {
            const msg = e instanceof Error ? e.message : String(e);
            if (/migrate-db|guide_invites/i.test(msg)) {
                // 표가 없으면(마이그레이션 전) 공개 링크를 대신 복사 — 그 링크로 등록해도 자동 승인
                const url = registerUrl();
                setLinkNote({ kind: 'no-table', url, copied: await copyText(url) });
            } else {
                setLinkNote({ kind: 'error', message: msg });
            }
        } finally {
            setLinkBusy(false);
        }
    };

    /** 공개 링크(여러 사람에게 · 필수 항목을 다 채워 등록하면 자동 승인) */
    const copyPublicLink = async () => {
        const url = registerUrl();
        setLinkNote({ kind: 'anyone', url, copied: await copyText(url) });
    };

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            try {
                const url = await uploadImage(file, 'guides');
                setFormData({ ...formData, image: url });
            } catch (error) {
                console.error('Guide image upload failed:', error);
                alert('이미지 업로드 실패');
            }
        }
    };

    /** 가이드 겸 기사 차량 사진 — 한 장씩 올려 목록에 붙임(최대 3장) */
    const handleVehiclePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        try {
            const url = await uploadImage(file, 'guides');
            setFormData((f) => ({ ...f, profile: { ...f.profile, vehiclePhotos: [...f.profile.vehiclePhotos, url].slice(0, MAX_VEHICLE_PHOTOS) } }));
        } catch (error) {
            console.error('Vehicle photo upload failed:', error);
            alert('차량 사진 업로드 실패');
        }
    };

    const handleLanguageToggle = (lang: string) => {
        const updated = formData.languages.includes(lang)
            ? formData.languages.filter(l => l !== lang)
            : [...formData.languages, lang];
        setFormData({ ...formData, languages: updated });
    };

    const handleSpecialtyToggle = (specialty: string) => {
        const updated = formData.specialties.includes(specialty)
            ? formData.specialties.filter(s => s !== specialty)
            : [...formData.specialties, specialty];
        setFormData({ ...formData, specialties: updated });
    };

    const handleSubmit = async () => {
        if (!formData.name || !formData.phone) {
            alert('이름과 연락처는 필수 입력 항목입니다.');
            return;
        }

        try {
            const payload = {
                name: formData.name,
                bio: formData.introduction,
                phone: formData.phone,
                image: formData.image,
                experience_years: formData.experienceYears,
                languages: formData.languages,
                specialties: formData.specialties,
                ...guideProfilePayload(formData.profile),
            };

            if (editingGuide) {
                // 정보만 고침 — 승인 대기는 그대로 둔다(승인은 「승인」 버튼)
                await api.tourGuides.update(editingGuide.id, { ...payload, status: editingGuide.status });
            } else {
                await api.tourGuides.create({ ...payload, status: 'active' });
            }

            await loadGuides();
            setIsModalOpen(false);
            resetForm();
        } catch (error: any) {
            console.error('Guide save error:', error);
            alert('저장 실패: ' + error.message);
        }
    };

    /** 1클릭 승인 — 상태만 'active' 로(다른 칸은 그대로). 승인하면 예약 상세 · 날짜별 배정의 가이드 목록에 바로 나온다. */
    const handleApprove = async (guide: Guide) => {
        setApprovingId(guide.id);
        try {
            await api.tourGuides.setStatus(guide.id, 'active');
            setGuides((list) => list.map((g) => (g.id === guide.id ? { ...g, status: 'active' } : g)));
            setApprovedNote(`${guide.name} 님을 승인했습니다. 예약 상세 · 날짜별 배정의 가이드 목록에서 바로 고를 수 있습니다.`);
        } catch (error: any) {
            alert('승인 실패: ' + error.message);
        } finally {
            setApprovingId('');
        }
    };

    const handleEdit = (guide: Guide) => {
        setEditingGuide(guide);
        setFormData({
            name: guide.name,
            image: guide.image,
            introduction: guide.introduction,
            phone: guide.phone,
            experienceYears: guide.experienceYears,
            languages: guide.languages,
            specialties: guide.specialties,
            profile: guide.profile,
        });
        setIsModalOpen(true);
    };

    const handleDelete = async (id: string) => {
        if (confirm('정말 삭제하시겠습니까?')) {
            try {
                await api.tourGuides.delete(id);
                await loadGuides();
            } catch (error: any) {
                alert('삭제 실패: ' + error.message);
            }
        }
    };

    const resetForm = () => {
        setFormData({
            name: '',
            image: '',
            introduction: '',
            phone: '',
            experienceYears: 0,
            languages: [],
            specialties: [],
            profile: EMPTY_PROFILE,
        });
        setEditingGuide(null);
    };

    const filteredGuides = guides.filter(g =>
        g.name.toLowerCase().includes(searchTerm.toLowerCase()) &&
        (statusFilter === 'all' || g.status === statusFilter) &&
        passesJlpt(g.profile, jlptFilter) &&
        passesRole(g.profile, roleFilter)
    );
    const setProfile = (patch: Partial<GuideProfile>) => setFormData((f) => ({ ...f, profile: { ...f.profile, ...patch } }));

    const pendingGuides = guides.filter(g => g.status === 'pending');
    const pendingCount = pendingGuides.length;

    // 모바일 등록 화면(/guide-register)은 일본어 값(日本語 · ゴビ砂漠 …)으로 저장 — 이미 가진 값도 칩으로 보여 줌
    const availableLanguages = [...new Set(['한국어', '영어', '몽골어', '중국어', '일본어', ...formData.languages])];
    const availableSpecialties = [...new Set(['고비사막', '홉스골', '테를지', '승마', '문화체험', '사진촬영', ...formData.specialties])];

    return (
        <AdminLayout
            activePage="guides"
            title="가이드 관리"
            description={pendingCount > 0 ? `승인대기 ${pendingCount}건` : undefined}
            actions={
                <>
                    <Button variant="outline" onClick={copyPublicLink} title="여러 사람에게 보내는 링크 — 필수 항목을 다 채워 등록하면 자동 승인">
                        공개 링크 복사
                    </Button>
                    <Button variant="primary" icon={<Link2 size={16} />} onClick={copyInviteLink} disabled={linkBusy}
                        title="가이드 한 사람에게 보내는 링크 — 등록하면 자동 승인, 바로 배정 가능">
                        {linkBusy ? '링크 만드는 중…' : '가이드 등록 링크 복사'}
                    </Button>
                </>
            }
        >
            <div className="route-anim" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {linkNote && <LinkNotice note={linkNote} onClose={() => setLinkNote(null)} />}
                {approvedNote && (
                    <Notice icon={<CheckCircle2 size={18} />} action={<button className="btn btn-sm btn-ghost" onClick={() => setApprovedNote('')}>닫기</button>}>
                        {approvedNote}
                    </Notice>
                )}

                {/* 승인 대기 — 1클릭 승인 */}
                {pendingCount > 0 && (
                    <div className="card" style={{ padding: 0 }}>
                        <div className="card-head">
                            <h2>승인 대기 {pendingCount}명</h2>
                            <div className="spacer" />
                            <span className="cell-muted" style={{ fontSize: 12.5 }}>승인하면 예약 상세 · 날짜별 배정의 가이드 목록에 바로 나옵니다</span>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                            {pendingGuides.map((g) => (
                                <div key={g.id} className="row" style={{ gap: 12, padding: '12px 18px', borderTop: '1px solid var(--mw-line, var(--mrt-gray-100))' }}>
                                    {g.image
                                        ? <img src={g.image} alt={g.name} loading="lazy" style={{ width: 44, height: 44, borderRadius: '50%', objectFit: 'cover', flex: 'none' }} />
                                        : <span style={{ width: 44, height: 44, borderRadius: '50%', background: 'var(--mrt-gray-100)', color: 'var(--mrt-gray-400)', display: 'grid', placeItems: 'center', flex: 'none' }}><Icon name="person" /></span>}
                                    <div style={{ minWidth: 0, flex: 1 }}>
                                        <div className="cell-strong">{g.name}</div>
                                        <div className="cell-muted" style={{ fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {[g.phone, g.languages.join(' · '), g.profile.jlptLevel ? `일본어 ${JLPT_LABEL_KO[g.profile.jlptLevel]}` : '', g.profile.guideRole === 'guide_driver' ? '가이드 겸 기사' : '', g.createdAt ? `신청 ${fmtAdminDate(g.createdAt)}` : ''].filter(Boolean).join('  ·  ')}
                                        </div>
                                    </div>
                                    <button className="btn btn-sm btn-ghost" onClick={() => handleEdit(g)}>
                                        <Icon name="edit" />보기
                                    </button>
                                    <button className="btn btn-sm btn-blue" disabled={approvingId === g.id} onClick={() => handleApprove(g)}>
                                        <Icon name="check" />{approvingId === g.id ? '승인 중…' : '승인'}
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Toolbar */}
                <div className="toolbar">
                    <label className="tb-search">
                        <Icon name="search" />
                        <input
                            placeholder="가이드 이름, 지역 검색"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </label>
                    <select
                        className="select"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                    >
                        <option value="all">전체 상태</option>
                        <option value="active">활동중</option>
                        <option value="pending">승인대기</option>
                    </select>
                    <select className="select" value={jlptFilter} onChange={(e) => setJlptFilter(e.target.value as JlptFilter)} aria-label="일본어 등급">
                        {JLPT_FILTERS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
                    </select>
                    <select className="select" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value as RoleFilter)} aria-label="역할">
                        {ROLE_FILTERS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
                    </select>
                    <div className="spacer" />
                    <button
                        className="btn btn-ink"
                        onClick={() => {
                            resetForm();
                            setIsModalOpen(true);
                        }}
                    >
                        <Icon name="person_add" />가이드 등록
                    </button>
                </div>

                {/* Guide grid */}
                {filteredGuides.length > 0 ? (
                    <div className="guide-grid">
                        {filteredGuides.map(guide => {
                            const isActive = guide.status === 'active';
                            const statusLabel = guide.status === 'pending' ? '승인대기' : guide.status === 'inactive' ? '비활성' : '활동중';
                            const langLabel = guide.languages.length > 0
                                ? (guide.languages.length > 1 ? `${guide.languages[0]} 외` : guide.languages[0])
                                : '–';
                            return (
                                <div className="guide-card" key={guide.id}>
                                    {guide.image ? (
                                        <img className="gphoto" src={guide.image} alt={guide.name} loading="lazy" />
                                    ) : (
                                        <span
                                            className="gphoto"
                                            style={{ display: 'grid', placeItems: 'center', color: 'var(--mrt-gray-400)' }}
                                        >
                                            <Icon name="person" style={{ fontSize: 30 }} />
                                        </span>
                                    )}
                                    <div className="cell-strong" style={{ fontSize: 15 }}>{guide.name}</div>
                                    <div className="cell-muted" style={{ fontSize: 12.5, marginTop: 2 }}>
                                        {guide.phone || '연락처 미등록'}
                                    </div>
                                    <div className="row" style={{ marginTop: 10, gap: 4, justifyContent: 'center', flexWrap: 'wrap' }}>
                                        <span className={`badge ${isActive ? 'b-green' : 'b-amber'}`}>{statusLabel}</span>
                                        <span className="badge" title="일본어 능력(JLPT)">
                                            {guide.profile.jlptLevel ? `일본어 ${JLPT_LABEL_KO[guide.profile.jlptLevel]}` : '일본어 미입력'}
                                        </span>
                                        {guide.profile.guideRole === 'guide_driver' && <span className="badge b-blue">가이드 겸 기사</span>}
                                    </div>
                                    {guide.profile.guideRole === 'guide_driver' && (
                                        <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                                            <div className="cell-muted" style={{ fontSize: 12 }}>{vehicleTextKo(guide.profile)}</div>
                                            {guide.profile.vehiclePhotos.length > 0 && (
                                                <div className="row" style={{ gap: 4, justifyContent: 'center' }}>
                                                    {guide.profile.vehiclePhotos.map((url) => (
                                                        <a key={url} href={url} target="_blank" rel="noopener noreferrer" title="차량 사진 크게 보기">
                                                            <img src={url} alt={`${guide.name} 차량`} loading="lazy" style={{ width: 56, height: 42, borderRadius: 6, objectFit: 'cover', display: 'block' }} />
                                                        </a>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                    <div className="gstat">
                                        <div>
                                            <b>{guide.experienceYears > 0 ? `${guide.experienceYears}년` : '–'}</b>
                                            <span>경력</span>
                                        </div>
                                        <div>
                                            <b>{guide.specialties.length}</b>
                                            <span>전문</span>
                                        </div>
                                        <div>
                                            <b>{langLabel}</b>
                                            <span>언어</span>
                                        </div>
                                    </div>
                                    <div className="row" style={{ gap: 6, marginTop: 14, justifyContent: 'center' }}>
                                        {guide.status === 'pending' && (
                                            <button className="btn btn-sm btn-blue" disabled={approvingId === guide.id} onClick={() => handleApprove(guide)}>
                                                <Icon name="check" />승인
                                            </button>
                                        )}
                                        <button className="btn btn-sm btn-ghost" onClick={() => handleEdit(guide)}>
                                            <Icon name="edit" />수정
                                        </button>
                                        <button className="btn btn-sm btn-danger" onClick={() => handleDelete(guide.id)}>
                                            <Icon name="delete" />삭제
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="empty">
                        <Icon name="person_off" />
                        <p>등록된 가이드가 없습니다.</p>
                    </div>
                )}
            </div>

            {/* Add / Edit modal */}
            {isModalOpen && (
                <div className="picker-scrim" onClick={() => { setIsModalOpen(false); resetForm(); }}>
                    <div
                        className="picker"
                        style={{ width: 560, maxHeight: '90vh' }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="card-head">
                            <h2>{editingGuide ? '가이드 수정' : '가이드 등록'}</h2>
                            <div className="spacer" />
                            <button
                                className="act-btn"
                                title="닫기"
                                onClick={() => { setIsModalOpen(false); resetForm(); }}
                            >
                                <Icon name="close" />
                            </button>
                        </div>

                        <div className="card-pad" style={{ overflowY: 'auto' }}>
                            {/* Image upload */}
                            <div className="field">
                                <label>프로필 사진</label>
                                <div className="row" style={{ gap: 16 }}>
                                    {formData.image ? (
                                        <img
                                            src={formData.image}
                                            alt="Preview"
                                            style={{ width: 80, height: 80, borderRadius: '50%', objectFit: 'cover', flex: 'none' }}
                                        />
                                    ) : (
                                        <span
                                            style={{ width: 80, height: 80, borderRadius: '50%', background: 'var(--mrt-gray-100)', color: 'var(--mrt-gray-400)', display: 'grid', placeItems: 'center', flex: 'none' }}
                                        >
                                            <Icon name="person" style={{ fontSize: 36 }} />
                                        </span>
                                    )}
                                    <input
                                        type="file"
                                        accept="image/*"
                                        onChange={handleImageUpload}
                                        style={{ fontSize: 13, color: 'var(--text-tertiary)' }}
                                    />
                                </div>
                            </div>

                            {/* Name + Phone */}
                            <div className="field-row">
                                <div className="field" style={{ marginBottom: 0 }}>
                                    <label>이름 *</label>
                                    <input
                                        type="text"
                                        className="inp"
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                        placeholder="가이드 이름"
                                    />
                                </div>
                                <div className="field" style={{ marginBottom: 0 }}>
                                    <label>연락처 *</label>
                                    <input
                                        type="tel"
                                        className="inp"
                                        value={formData.phone}
                                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                        placeholder="010-0000-0000"
                                    />
                                </div>
                            </div>

                            {/* Introduction */}
                            <div className="field" style={{ marginTop: 18 }}>
                                <label>소개글</label>
                                <textarea
                                    className="inp"
                                    value={formData.introduction}
                                    onChange={(e) => setFormData({ ...formData, introduction: e.target.value })}
                                    rows={4}
                                    placeholder="가이드 경력, 전문 분야 등을 입력하세요"
                                />
                            </div>

                            {/* Experience years */}
                            <div className="field">
                                <label>경력 연수</label>
                                <div className="row" style={{ gap: 10 }}>
                                    <input
                                        type="number"
                                        min="0"
                                        max="50"
                                        className="inp"
                                        style={{ width: 120, textAlign: 'center' }}
                                        value={formData.experienceYears}
                                        onChange={(e) => setFormData({ ...formData, experienceYears: Number(e.target.value) })}
                                    />
                                    <span className="cell-muted" style={{ fontSize: 13.5 }}>년</span>
                                </div>
                            </div>

                            {/* 일본어 등급 · 역할 · 차량 */}
                            <div className="field-row">
                                <div className="field" style={{ marginBottom: 0 }}>
                                    <label>일본어 능력(JLPT)</label>
                                    <select className="select" value={formData.profile.jlptLevel}
                                        onChange={(e) => setProfile({ jlptLevel: e.target.value as GuideProfile['jlptLevel'] })}>
                                        <option value="">미입력</option>
                                        {JLPT_LEVELS.map((lv) => <option key={lv} value={lv}>{JLPT_LABEL_KO[lv]}</option>)}
                                    </select>
                                </div>
                                <div className="field" style={{ marginBottom: 0 }}>
                                    <label>역할</label>
                                    <div className="chip-row">
                                        {(['guide', 'guide_driver'] as const).map((r) => (
                                            <button key={r} type="button" className={`chip ${formData.profile.guideRole === r ? 'active' : ''}`}
                                                onClick={() => setProfile({ guideRole: r })}>
                                                {ROLE_LABEL_KO[r]}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                            {formData.profile.guideRole === 'guide_driver' && (
                                <div className="field" style={{ marginTop: 14 }}>
                                    <label>차량(가이드 겸 기사) · 차종 · 손님 최대 인원 · 사진</label>
                                    <div className="row" style={{ gap: 8 }}>
                                        <input className="inp" value={formData.profile.vehicleModel} placeholder="예: Toyota Land Cruiser"
                                            onChange={(e) => setProfile({ vehicleModel: e.target.value })} />
                                        <input className="inp" type="number" min={0} max={60} style={{ width: 90, textAlign: 'center' }}
                                            value={formData.profile.vehicleSeats || ''} placeholder="인원"
                                            onChange={(e) => setProfile({ vehicleSeats: Number(e.target.value) || 0 })} />
                                    </div>
                                    <div className="row" style={{ gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                                        {formData.profile.vehiclePhotos.map((url) => (
                                            <span key={url} style={{ position: 'relative' }}>
                                                <a href={url} target="_blank" rel="noopener noreferrer">
                                                    <img src={url} alt="차량 사진" loading="lazy" style={{ width: 96, height: 72, borderRadius: 8, objectFit: 'cover', display: 'block' }} />
                                                </a>
                                                <button type="button" className="act-btn" title="사진 빼기" style={{ position: 'absolute', top: 2, right: 2 }}
                                                    onClick={() => setProfile({ vehiclePhotos: formData.profile.vehiclePhotos.filter((u) => u !== url) })}>
                                                    <Icon name="close" />
                                                </button>
                                            </span>
                                        ))}
                                        {formData.profile.vehiclePhotos.length < MAX_VEHICLE_PHOTOS && (
                                            <input type="file" accept="image/*" onChange={handleVehiclePhoto} style={{ fontSize: 13, color: 'var(--text-tertiary)' }} />
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Languages */}
                            <div className="field">
                                <label>언어</label>
                                <div className="chip-row">
                                    {availableLanguages.map(lang => (
                                        <button
                                            key={lang}
                                            type="button"
                                            onClick={() => handleLanguageToggle(lang)}
                                            className={`chip ${formData.languages.includes(lang) ? 'active' : ''}`}
                                        >
                                            {lang}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Specialties */}
                            <div className="field" style={{ marginBottom: 0 }}>
                                <label>전문 분야</label>
                                <div className="chip-row">
                                    {availableSpecialties.map(specialty => (
                                        <button
                                            key={specialty}
                                            type="button"
                                            onClick={() => handleSpecialtyToggle(specialty)}
                                            className={`chip ${formData.specialties.includes(specialty) ? 'active' : ''}`}
                                        >
                                            {specialty}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="drawer-foot">
                            <div className="spacer" style={{ flex: 1 }} />
                            <button
                                className="btn btn-ghost"
                                onClick={() => { setIsModalOpen(false); resetForm(); }}
                            >
                                취소
                            </button>
                            <button className="btn btn-ink" onClick={handleSubmit}>
                                {editingGuide ? '수정' : '등록'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AdminLayout>
    );
};

/** 링크 복사 결과 — 복사가 안 되는 브라우저면 주소를 직접 고를 수 있게 보여 줌 */
const LinkNotice: React.FC<{ note: LinkNote; onClose: () => void }> = ({ note, onClose }) => {
    const close = <button className="btn btn-sm btn-ghost" onClick={onClose}>닫기</button>;
    if (note.kind === 'error') {
        return <Notice error action={close}>링크를 만들지 못했습니다: {note.message}</Notice>;
    }
    const head = note.kind === 'invite'
        ? `${note.copied ? '가이드 등록 링크를 복사했습니다.' : '가이드 등록 링크를 만들었습니다. 아래 주소를 복사해 보내 주세요.'} 한 사람이 한 번만 쓸 수 있고 ${fmtAdminDate(note.expiresAt)}까지 열립니다. 등록하면 자동 승인되어 바로 배정할 수 있습니다.`
        : note.kind === 'anyone'
            ? `${note.copied ? '공개 등록 링크를 복사했습니다.' : '아래 주소를 복사해 보내 주세요.'} 여러 사람이 쓸 수 있고, 필수 항목을 다 채워 등록하면 자동 승인되어 바로 배정할 수 있습니다.`
            : `초대 링크 표가 아직 없어 공개 링크를 ${note.copied ? '복사했습니다' : '보여 드립니다'}(등록하면 자동 승인). 관리자로 로그인한 상태에서 /api/migrate-db 를 한 번 열면 한 사람용 초대 링크를 만들 수 있습니다.`;
    return (
        <Notice icon={note.kind === 'no-table' ? <AlertTriangle size={18} /> : <Link2 size={18} />} action={close}>
            {head}
            <input
                className="inp"
                readOnly
                value={note.url}
                onFocus={(e) => e.currentTarget.select()}
                style={{ display: 'block', width: '100%', marginTop: 8, fontSize: 12.5 }}
                aria-label="가이드 등록 링크"
            />
        </Notice>
    );
};
