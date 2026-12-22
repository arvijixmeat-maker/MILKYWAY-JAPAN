import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import imageCompression from 'browser-image-compression';
import {
    ActionSheet, AlertDialog, BoxButton, Callout, ChipRadioGroup, ChipToggleButton, MultilineTextField, SEED, TextField,
} from '../../design-system';
import { MW_FONT_EN } from '../desktop-primitives/mwTokens';
import logoSquare from '../../assets/new_logo_2026_144.png';
import { SIcon } from '../common-shell/ShellIcons';
import { JLPT_LABEL_JA, JLPT_LEVELS, MAX_VEHICLE_PHOTOS, type GuideRole, type JlptLevel } from '../../lib/guideProfile';
import './guideRegister.css';

/**
 * 가이드 모바일 등록 화면(/guide-register) — 2026-12-12 오너 요청(당근 앱 스타일, 일본어).
 * 로그인 없이 링크만으로 열림. 보내는 곳은 기존 공개 신청 API POST /api/tour-guides/apply(사진은 multipart).
 * ?invite=<토큰>(관리자 「가이드 등록 링크 복사」) 이면 서버가 바로 'active' 로 저장, 없거나 만료면 'pending'(승인 대기).
 * 언어 · 지역 칩 값은 일본어 그대로 guides.languages / specialties 에 저장된다.
 * 2026-12-12 추가: 일본어 능력(JLPT N1~N5 · 資格なし) · 역할(ガイドのみ / ガイド兼ドライバー) 필수,
 * 가이드 겸 기사면 차종(필수) · 차량 사진 1~3장(필수) · 손님 인원(선택). 저장 칸은 src/lib/guideProfile.ts.
 */

const GUIDE_LANGUAGES = ['日本語', 'モンゴル語', '英語', '韓国語', '中国語'];
const GUIDE_SPECIALTIES = ['ゴビ砂漠', 'テレルジ', 'ホブスゴル', 'カラコルム', '乗馬', '星空観測', '遊牧民文化体験', '写真撮影'];
/** 경력 칩 — 저장 값은 그 구간의 아래 끝 연수(guides.experience_years) */
const EXPERIENCE = [
    { value: '0', label: '1年未満' },
    { value: '1', label: '1〜2年' },
    { value: '3', label: '3〜4年' },
    { value: '5', label: '5〜9年' },
    { value: '10', label: '10年以上' },
];

const JLPT_ITEMS = JLPT_LEVELS.map((v) => ({ value: v, label: JLPT_LABEL_JA[v] }));
const ROLE_ITEMS: { value: GuideRole; label: string }[] = [
    { value: 'guide', label: 'ガイドのみ' },
    { value: 'guide_driver', label: 'ガイド兼ドライバー' },
];
/** 손님 인원 칩 — 저장 값은 그 구간의 최대 인원(guides.vehicle_seats) */
const SEAT_ITEMS = [
    { value: '3', label: '〜3名' },
    { value: '6', label: '4〜6名' },
    { value: '8', label: '7名以上' },
];

const PHOTO_TYPES = ['image/webp', 'image/jpeg', 'image/png'];
const PERSON = 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 20c0-3.3 3.6-6 8-6s8 2.7 8 6';
const CAMERA = 'M4 8.5h3l1.8-2.5h6.4L17 8.5h3V19H4zM12 16.2a3.2 3.2 0 100-6.4 3.2 3.2 0 000 6.4z';
const CHECK = 'M5 12.5l4.5 4.5L19 7.5';
const CLOSE = 'M6 6l12 12M18 6L6 18';

type InviteState = 'none' | 'checking' | 'valid' | 'used' | 'expired' | 'unknown';
type Errors = Partial<Record<'photo' | 'name' | 'phone' | 'bio' | 'languages' | 'jlpt' | 'role' | 'vehicleModel' | 'vehiclePhotos', string>>;

/** 제출할 때 빠진 필수 항목을 팝업에 보여 줄 이름(화면 순서) */
const REQUIRED_LABELS: { key: keyof Errors; label: string }[] = [
    { key: 'photo', label: 'プロフィール写真' },
    { key: 'name', label: 'お名前' },
    { key: 'phone', label: '電話番号' },
    { key: 'bio', label: '自己紹介' },
    { key: 'languages', label: '対応言語' },
    { key: 'jlpt', label: '日本語能力（JLPT）' },
    { key: 'role', label: 'ご担当の内容（ガイドのみ・ガイド兼ドライバー）' },
    { key: 'vehicleModel', label: '車種（車のモデル名）' },
    { key: 'vehiclePhotos', label: '車の写真' },
];

const phoneDigits = (v: string) => v.replace(/\D/g, '').length;

function useInvite(): [string, InviteState] {
    const [token] = useState(() => (typeof window === 'undefined' ? '' : new URLSearchParams(window.location.search).get('invite') || '').trim());
    const [state, setState] = useState<InviteState>(token ? 'checking' : 'none');
    useEffect(() => {
        if (!token) return;
        let alive = true;
        fetch(`/api/tour-guides/invite/${encodeURIComponent(token)}`)
            .then((r) => (r.ok ? r.json() : { state: 'unknown' }))
            .then((d) => { if (alive) setState((['valid', 'used', 'expired'].includes(d?.state) ? d.state : 'unknown') as InviteState); })
            .catch(() => { if (alive) setState('unknown'); });
        return () => { alive = false; };
    }, [token]);
    return [token, state];
}

/** 상단 고정 헤더 — 사이트 로고(모바일 헤더와 같은 로고 · 글꼴) + 화면 이름 */
function GrHeader() {
    return (
        <header className="gr-header">
            <span className="gr-header__brand">
                <img src={logoSquare} alt="" width={30} height={30} className="gr-header__logo" />
                <span style={{ fontFamily: MW_FONT_EN }}>
                    Milkyway<span style={{ color: SEED.color.mint500 }}> Japan</span>
                </span>
            </span>
            <h1>ガイド登録</h1>
        </header>
    );
}

export function GuideRegisterApp() {
    const [invite, inviteState] = useInvite();
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [bio, setBio] = useState('');
    const [languages, setLanguages] = useState<string[]>(['日本語']);
    const [experience, setExperience] = useState<string | undefined>(undefined);
    const [specialties, setSpecialties] = useState<string[]>([]);
    const [jlpt, setJlpt] = useState<JlptLevel | undefined>(undefined);
    const [role, setRole] = useState<GuideRole | undefined>(undefined);
    const [vehicleModel, setVehicleModel] = useState('');
    /** 차량 사진(가이드 겸 기사) — 줄인 파일과 미리보기 주소 */
    const [carPhotos, setCarPhotos] = useState<{ file: File; url: string }[]>([]);
    const [carPreparing, setCarPreparing] = useState(false);
    const carRef = useRef<HTMLInputElement>(null);
    const [seats, setSeats] = useState<string | undefined>(undefined);
    const [photo, setPhoto] = useState<File | null>(null);
    const [preview, setPreview] = useState('');
    const [preparing, setPreparing] = useState(false);
    const [sheetOpen, setSheetOpen] = useState(false);
    const [errors, setErrors] = useState<Errors>({});
    const [formError, setFormError] = useState('');
    const [sending, setSending] = useState(false);
    const [done, setDone] = useState<null | 'active' | 'pending'>(null);
    /** 등록 직후 한 번 띄우는 완료 팝업(오너 요청) — 닫으면 아래 완료 화면이 남는다 */
    const [doneDialog, setDoneDialog] = useState(false);
    /** 제출했는데 필수 항목이 빠졌을 때 — 빠진 항목 이름들(팝업) */
    const [missing, setMissing] = useState<string[]>([]);
    const cameraRef = useRef<HTMLInputElement>(null);
    const albumRef = useRef<HTMLInputElement>(null);

    useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

    /** 차량 사진 고르기 — 여러 장을 한 번에 골라도 되고, 최대 3장. 각각 800px WebP 로 줄임 */
    const onCarPhotos = async (e: ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []).slice(0, MAX_VEHICLE_PHOTOS - carPhotos.length);
        e.target.value = '';
        if (!files.length) return;
        setCarPreparing(true);
        setErrors((x) => ({ ...x, vehiclePhotos: undefined }));
        const added: { file: File; url: string }[] = [];
        let failed = false;
        for (const f of files) {
            try {
                const blob = await imageCompression(f, { maxWidthOrHeight: 800, maxSizeMB: 0.35, fileType: 'image/webp', initialQuality: 0.82, useWebWorker: true });
                if (!PHOTO_TYPES.includes(blob.type) || blob.size > 1.5 * 1024 * 1024) throw new Error('unsupported');
                added.push({ file: new File([blob], 'car.webp', { type: blob.type }), url: URL.createObjectURL(blob) });
            } catch { failed = true; }
        }
        setCarPhotos((list) => [...list, ...added].slice(0, MAX_VEHICLE_PHOTOS));
        if (failed) setErrors((x) => ({ ...x, vehiclePhotos: '読み込めない写真がありました。別の写真をお選びください。' }));
        setCarPreparing(false);
    };
    const removeCarPhoto = (url: string) => {
        URL.revokeObjectURL(url);
        setCarPhotos((list) => list.filter((p) => p.url !== url));
    };

    const toggle = (list: string[], set: (v: string[]) => void, v: string) =>
        set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

    const onPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        setPreparing(true);
        setErrors((x) => ({ ...x, photo: undefined }));
        try {
            // 서버 한도(1.5MB) 안에 충분히 들어가는 800px WebP 로 줄여서 보냄
            const blob = await imageCompression(file, { maxWidthOrHeight: 800, maxSizeMB: 0.4, fileType: 'image/webp', initialQuality: 0.85, useWebWorker: true });
            if (!PHOTO_TYPES.includes(blob.type) || blob.size > 1.5 * 1024 * 1024) throw new Error('unsupported');
            setPhoto(new File([blob], 'photo.webp', { type: blob.type }));
            setPreview(URL.createObjectURL(blob));
        } catch {
            setPhoto(null);
            setPreview('');
            setErrors((x) => ({ ...x, photo: '写真を読み込めませんでした。別の写真をお選びください。' }));
        } finally {
            setPreparing(false);
        }
    };

    const validate = (): Errors => {
        const next: Errors = {};
        if (!photo) next.photo = 'プロフィール写真を登録してください。';
        if (!name.trim()) next.name = 'お名前を入力してください。';
        if (!phone.trim()) next.phone = '電話番号を入力してください。';
        else if (phoneDigits(phone) < 8 || phoneDigits(phone) > 15) next.phone = '電話番号を正しく入力してください（国番号を含めて8〜15桁）。';
        if (!bio.trim()) next.bio = '自己紹介を入力してください。';
        if (languages.length === 0) next.languages = '対応できる言語を1つ以上選んでください。';
        if (!jlpt) next.jlpt = '日本語能力試験（JLPT）の級を選んでください。お持ちでない場合は「資格なし」を選んでください。';
        if (!role) next.role = 'ガイドのみか、ガイド兼ドライバーかを選んでください。';
        if (role === 'guide_driver') {
            if (!vehicleModel.trim()) next.vehicleModel = '車種（車のモデル名）を入力してください。';
            if (carPhotos.length === 0) next.vehiclePhotos = '車の写真を1枚以上登録してください。';
        }
        return next;
    };

    /** 빠진 항목 팝업을 닫으면 첫 번째 빠진 칸으로 스크롤 */
    const closeMissing = () => {
        setMissing([]);
        requestAnimationFrame(() => {
            document.querySelector('.gr-body [aria-invalid="true"], .gr-body [data-invalid], .gr-section__error')
                ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
    };

    const submit = async (e?: FormEvent) => {
        e?.preventDefault();
        if (preparing || carPreparing) { setFormError('写真の準備が終わるまでお待ちください。'); return; }
        const next = validate();
        setErrors(next);
        if (Object.keys(next).length) {
            setFormError('未入力の項目があります。赤く表示された項目をご確認ください。');
            setMissing(REQUIRED_LABELS.filter(({ key }) => next[key]).map(({ label }) => label));
            return;
        }
        setSending(true);
        setFormError('');
        try {
            const body = new FormData();
            body.append('name', name.trim());
            body.append('phone', phone.trim());
            body.append('bio', bio.trim());
            body.append('experience_years', experience ?? '0');
            body.append('languages', JSON.stringify(languages));
            body.append('specialties', JSON.stringify(specialties));
            body.append('jlpt_level', jlpt ?? '');
            body.append('guide_role', role ?? '');
            if (role === 'guide_driver') {
                body.append('vehicle_model', vehicleModel.trim());
                body.append('vehicle_seats', seats ?? '0');
                carPhotos.forEach((p, i) => body.append(`vehicle_photo_${i}`, p.file));
            }
            if (invite) body.append('invite', invite);
            if (photo) body.append('photo', photo);
            const res = await fetch('/api/tour-guides/apply', { method: 'POST', body });
            const data = await res.json().catch(() => null);
            if (!res.ok) {
                const code = data?.code;
                throw new Error(
                    code === 'MISSING_FIELDS' ? '未入力の項目があります。すべての必須項目をご入力ください。'
                        : code === 'RATE_LIMITED' ? '短時間に多くの登録が届いています。しばらくしてからもう一度お試しください。'
                        : code === 'BAD_PHOTO' || code === 'TOO_LARGE' ? '写真を送信できませんでした。別の写真をお選びください。'
                            : '送信できませんでした。通信環境をご確認のうえ、もう一度お試しください。',
                );
            }
            setDone(data?.status === 'pending' ? 'pending' : 'active');
            setDoneDialog(true);
            window.scrollTo({ top: 0 });
        } catch (err) {
            setFormError((err instanceof Error && err.message) || '送信できませんでした。もう一度お試しください。');
        } finally {
            setSending(false);
        }
    };

    if (done) {
        return (
            <div className="gr-stage">
                <div className="gr-root">
                    <GrHeader />
                    <div className="gr-done" role="status">
                        <span className="gr-done__mark"><SIcon d={CHECK} size={34} width={2.4} /></span>
                        <h2>{done === 'active' ? '登録が完了しました' : '登録を受け付けました'}</h2>
                        <p>
                            {name.trim()} 様、ご登録ありがとうございます。
                        </p>
                        <div className="gr-done__card">
                            {done === 'active'
                                ? 'ガイドとして登録されました。ツアーのご依頼がある際に、担当者からお電話またはメッセージでご連絡いたします。'
                                : '担当者がプロフィールを確認いたします。確認が済みましたら、ご登録の電話番号へご連絡いたします。'}
                        </div>
                        <p className="gr-note">内容を変更したい場合は、担当者へお知らせください。</p>
                    </div>
                    <AlertDialog
                        open={doneDialog}
                        title="登録が完了しました"
                        description={done === 'active'
                            ? 'ガイドとして登録されました。ツアーのご依頼がある際に担当者からご連絡いたします。'
                            : '担当者がプロフィールを確認したのち、ご連絡いたします。'}
                        primaryLabel="閉じる"
                        onPrimaryAction={() => setDoneDialog(false)}
                        onClose={() => setDoneDialog(false)}
                    />
                </div>
            </div>
        );
    }


    return (
        <div className="gr-stage">
            <div className="gr-root">
                <GrHeader />

                <form className="gr-body" onSubmit={submit} noValidate>
                    <div className="gr-intro">
                        <h2>ガイドプロフィールを<br />登録してください</h2>
                        <p>ご登録いただいた内容は、ツアーのガイド手配に使います。</p>
                    </div>


                    <div className="gr-photo">
                        <button
                            type="button"
                            className="gr-photo__btn"
                            data-invalid={errors.photo ? '' : undefined}
                            aria-label={preview ? 'プロフィール写真を変更' : 'プロフィール写真を登録'}
                            aria-describedby="gr-photo-hint"
                            onClick={() => setSheetOpen(true)}
                            disabled={preparing}
                        >
                            {preview
                                ? <img className="gr-photo__img" src={preview} alt="プロフィール写真のプレビュー" />
                                : <span className="gr-photo__empty"><SIcon d={PERSON} size={44} width={1.6} /></span>}
                            <span className="gr-photo__badge"><SIcon d={CAMERA} size={18} width={1.8} /></span>
                        </button>
                        <span id="gr-photo-hint" className="gr-photo__hint" style={errors.photo ? { color: 'var(--seed-semantic-color-danger)' } : undefined}>
                            {preparing ? '写真を準備しています…' : errors.photo || (preview ? 'タップして写真を変更できます' : 'お顔がはっきり写った写真をお選びください')}
                        </span>
                        <input ref={cameraRef} type="file" accept="image/*" capture="user" onChange={onPhoto} tabIndex={-1} aria-hidden="true" style={{ display: 'none' }} />
                        <input ref={albumRef} type="file" accept="image/*" onChange={onPhoto} tabIndex={-1} aria-hidden="true" style={{ display: 'none' }} />
                    </div>

                    <TextField
                        size="large"
                        label="お名前"
                        indicator="必須"
                        value={name}
                        onChange={(e) => { setName(e.target.value); if (errors.name) setErrors((x) => ({ ...x, name: undefined })); }}
                        placeholder="例）バトバヤル"
                        description="お客様にお伝えするお名前です。"
                        autoComplete="name"
                        maxLength={80}
                        showCounter={false}
                        invalid={!!errors.name}
                        errorMessage={errors.name}
                    />

                    <TextField
                        size="large"
                        label="電話番号"
                        indicator="必須"
                        type="tel"
                        inputMode="tel"
                        value={phone}
                        onChange={(e) => { setPhone(e.target.value); if (errors.phone) setErrors((x) => ({ ...x, phone: undefined })); }}
                        placeholder="例）+976 9911 2233"
                        description="日本・モンゴルどちらの番号でも登録できます。国番号（+81・+976）から入力してください。"
                        autoComplete="tel"
                        maxLength={40}
                        showCounter={false}
                        invalid={!!errors.phone}
                        errorMessage={errors.phone}
                    />

                    <MultilineTextField
                        label="自己紹介"
                        indicator="必須"
                        value={bio}
                        onChange={(e) => { setBio(e.target.value); if (errors.bio) setErrors((x) => ({ ...x, bio: undefined })); }}
                        placeholder="ガイド経験、得意な地域、案内のスタイル、日本語の学習歴などをご記入ください。"
                        rows={5}
                        maxLength={2000}
                        invalid={!!errors.bio}
                        errorMessage={errors.bio}
                    />

                    <hr className="gr-divider" />

                    <div className="gr-section">
                        <span id="gr-lang" className="gr-section__label">対応言語<small>複数選択できます</small></span>
                        <div role="group" aria-labelledby="gr-lang" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                            {GUIDE_LANGUAGES.map((l) => (
                                <ChipToggleButton key={l} selected={languages.includes(l)} onSelectedChange={() => {
                                    toggle(languages, setLanguages, l);
                                    if (errors.languages) setErrors((x) => ({ ...x, languages: undefined }));
                                }}>{l}</ChipToggleButton>
                            ))}
                        </div>
                        {errors.languages && <p className="gr-section__error" role="alert">{errors.languages}</p>}
                    </div>

                    <div className="gr-section">
                        <span id="gr-jlpt" className="gr-section__label">日本語能力（JLPT）<small>必須</small></span>
                        <ChipRadioGroup aria-label="日本語能力（JLPT）" items={JLPT_ITEMS} value={jlpt} onValueChange={(v) => {
                            setJlpt(v);
                            if (errors.jlpt) setErrors((x) => ({ ...x, jlpt: undefined }));
                        }} />
                        <p className="gr-section__hint">日本語能力試験の合格した級を選んでください。</p>
                        {errors.jlpt && <p className="gr-section__error" role="alert">{errors.jlpt}</p>}
                    </div>

                    <div className="gr-section">
                        <span id="gr-role" className="gr-section__label">ご担当の内容<small>必須</small></span>
                        <ChipRadioGroup aria-label="ご担当の内容" items={ROLE_ITEMS} value={role} onValueChange={(v) => {
                            setRole(v);
                            if (errors.role) setErrors((x) => ({ ...x, role: undefined }));
                        }} />
                        <p className="gr-section__hint">ガイド兼ドライバーは、ご自身の車でお客様をお乗せし、運転とガイドの両方を担当する方です。</p>
                        {errors.role && <p className="gr-section__error" role="alert">{errors.role}</p>}
                    </div>

                    {role === 'guide_driver' && (
                        <div className="gr-sub">
                            <TextField
                                size="large"
                                label="車種（車のモデル名）"
                                indicator="必須"
                                value={vehicleModel}
                                onChange={(e) => { setVehicleModel(e.target.value); if (errors.vehicleModel) setErrors((x) => ({ ...x, vehicleModel: undefined })); }}
                                placeholder="例）Toyota Land Cruiser 200"
                                description="ツアーで運転する車のメーカーとモデル名をご記入ください。"
                                maxLength={80}
                                showCounter={false}
                                invalid={!!errors.vehicleModel}
                                errorMessage={errors.vehicleModel}
                            />
                            <div className="gr-section">
                                <span id="gr-car-photos" className="gr-section__label">車の写真<small>必須・{MAX_VEHICLE_PHOTOS}枚まで</small></span>
                                <div className="gr-cars" role="group" aria-labelledby="gr-car-photos" data-invalid={errors.vehiclePhotos ? '' : undefined}>
                                    {carPhotos.map((p, i) => (
                                        <span key={p.url} className="gr-cars__item">
                                            <img src={p.url} alt={`車の写真 ${i + 1}`} />
                                            <button type="button" className="gr-cars__remove" aria-label={`車の写真 ${i + 1} を削除`} onClick={() => removeCarPhoto(p.url)}>
                                                <SIcon d={CLOSE} size={14} width={2.2} />
                                            </button>
                                        </span>
                                    ))}
                                    {carPhotos.length < MAX_VEHICLE_PHOTOS && (
                                        <button type="button" className="gr-cars__add" onClick={() => carRef.current?.click()} disabled={carPreparing}>
                                            <SIcon d={CAMERA} size={22} width={1.8} />
                                            <span>{carPreparing ? '準備中…' : '写真を追加'}</span>
                                        </button>
                                    )}
                                </div>
                                <input ref={carRef} type="file" accept="image/*" multiple onChange={onCarPhotos} tabIndex={-1} aria-hidden="true" style={{ display: 'none' }} />
                                <p className="gr-section__hint">車の外観が分かる写真をお選びください（前・横・車内など）。</p>
                                {errors.vehiclePhotos && <p className="gr-section__error" role="alert">{errors.vehiclePhotos}</p>}
                            </div>
                            <div className="gr-section">
                                <span id="gr-seats" className="gr-section__label">お乗せできるお客様の人数<small>任意</small></span>
                                <ChipRadioGroup aria-label="お乗せできるお客様の人数" items={SEAT_ITEMS} value={seats} onValueChange={setSeats} />
                            </div>
                        </div>
                    )}

                    <div className="gr-section">
                        <span id="gr-exp" className="gr-section__label">ガイド経験<small>任意</small></span>
                        <ChipRadioGroup aria-label="ガイド経験" items={EXPERIENCE} value={experience} onValueChange={setExperience} />
                    </div>

                    <div className="gr-section">
                        <span id="gr-spec" className="gr-section__label">得意な地域・テーマ<small>任意・複数選択できます</small></span>
                        <div role="group" aria-labelledby="gr-spec" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                            {GUIDE_SPECIALTIES.map((s) => (
                                <ChipToggleButton key={s} selected={specialties.includes(s)} onSelectedChange={() => toggle(specialties, setSpecialties, s)}>{s}</ChipToggleButton>
                            ))}
                        </div>
                    </div>

                    {formError && (
                        <div role="alert"><Callout variant="danger" title={formError} /></div>
                    )}

                    <p className="gr-note">
                        ご登録内容の取り扱いについては<a href="/privacy-policy" target="_blank" rel="noopener">プライバシーポリシー</a>をご確認ください。
                    </p>

                    <div className="gr-cta" data-mw-actionbar="">
                        <BoxButton type="submit" size="large" fullWidth loading={sending} disabled={preparing || carPreparing || inviteState === 'checking'}>
                            登録する
                        </BoxButton>
                    </div>
                </form>

                <AlertDialog
                    open={missing.length > 0}
                    title="未入力の項目があります"
                    description={(
                        <>
                            次の項目をご入力ください。
                            {missing.map((label) => (<span key={label}><br />・{label}</span>))}
                        </>
                    )}
                    primaryLabel="入力する"
                    onPrimaryAction={closeMissing}
                    onClose={closeMissing}
                />

                <ActionSheet
                    open={sheetOpen}
                    onClose={() => setSheetOpen(false)}
                    title="プロフィール写真"
                    actions={[
                        { label: 'カメラで撮影', onClick: () => cameraRef.current?.click() },
                        { label: 'アルバムから選ぶ', onClick: () => albumRef.current?.click() },
                        ...(preview ? [{ label: '写真を削除', destructive: true, onClick: () => { setPhoto(null); setPreview(''); } }] : []),
                    ]}
                />
            </div>
        </div>
    );
}
