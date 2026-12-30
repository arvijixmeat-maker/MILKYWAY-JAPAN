import React from 'react';
import { DEPOSIT_PER_GROUP, groupDeposit } from '../../../constants/company';
import { BoxButton, MultilineTextField, NumberField, SelectBox, Sheet, TextField } from '../seed/ui';

/** 주문 · 문의 경로 (reservations.source) */
export const SOURCE_OPTIONS: Array<{ v: string; l: string }> = [
    { v: 'instagram', l: '인스타그램' },
    { v: 'facebook', l: '페이스북' },
    { v: 'line', l: 'LINE' },
    { v: 'email', l: '메일' },
    { v: 'phone', l: '전화' },
    { v: 'website', l: '홈페이지' },
    { v: 'visit', l: '직접방문' },
    { v: 'other', l: '기타' },
];
export const BLANK_ADD = { customerName: '', phone: '', email: '', source: 'line', productName: '', startDate: '', endDate: '', people: '1', totalAmount: '', deposit: '', status: 'pending_payment', notes: '' };
/** 견적 직접 만들기 (인스타 · 페이스북 · 메일 문의) */
export const BLANK_QUOTE = { name: '', source: 'instagram', contact: '', email: '', destination: '', people: '2', startDate: '', endDate: '', memo: '' };

interface Props<T> { form: T; onChange: (patch: Partial<T>) => void; busy: boolean; onClose: () => void; onSubmit: () => void }
const yen = (n: number) => `¥${n.toLocaleString('ja-JP')}`;

/** 예약 등록 — LINE · 메일 · 전화로 받은 주문 */
export const BookingNewSheet: React.FC<Props<typeof BLANK_ADD>> = ({ form, onChange, busy, onClose, onSubmit }) => {
    const auto = groupDeposit(Number(form.totalAmount) || 0) || DEPOSIT_PER_GROUP;
    return (
        <Sheet
            title="예약 등록" description="LINE, 메일, 전화로 받은 주문을 직접 등록해요" width={620} locked={busy} onClose={onClose}
            footer={<>
                <BoxButton onClick={onClose} disabled={busy}>취소</BoxButton>
                <BoxButton variant="primary" onClick={onSubmit} disabled={busy}>{busy ? '추가하는 중…' : '예약 추가하기'}</BoxButton>
            </>}
        >
            <div className="sdx-form">
                <fieldset>
                    <legend>고객</legend>
                    <div className="sdx-fields">
                        <TextField label="고객명 (필수)" placeholder="고객명" value={form.customerName} onChange={(e) => onChange({ customerName: e.target.value })} />
                        <SelectBox label="주문 경로" value={form.source} onValue={(v) => onChange({ source: v })}>{SOURCE_OPTIONS.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</SelectBox>
                    </div>
                    <div className="sdx-fields">
                        <TextField label="연락처" placeholder="090-1234-5678" value={form.phone} onChange={(e) => onChange({ phone: e.target.value })} />
                        <TextField label="이메일" type="email" placeholder="example@mail.com" value={form.email} onChange={(e) => onChange({ email: e.target.value })} />
                    </div>
                </fieldset>
                <fieldset>
                    <legend>여행</legend>
                    <TextField label="상품 또는 투어명" placeholder="예: 銀河の大自然満喫ツアー (4日)" value={form.productName} onChange={(e) => onChange({ productName: e.target.value })} />
                    <div className="sdx-fields">
                        <TextField label="여행 시작일" type="date" value={form.startDate} onChange={(e) => onChange({ startDate: e.target.value })} />
                        <TextField label="여행 종료일" type="date" min={form.startDate || undefined} value={form.endDate} onChange={(e) => onChange({ endDate: e.target.value })} />
                        <NumberField label="인원" suffix="명" style={{ flex: '.7 1 0' }} value={form.people} onValue={(v) => onChange({ people: v })} />
                    </div>
                </fieldset>
                <fieldset>
                    <legend>결제</legend>
                    <div className="sdx-fields">
                        <SelectBox label="상태" value={form.status} onValue={(v) => onChange({ status: v })}>
                            <option value="pending_payment">입금 대기</option><option value="confirmed">예약 확정</option><option value="paid">결제 완료</option>
                        </SelectBox>
                        <NumberField label="총금액" suffix="엔" placeholder="0" value={form.totalAmount} onValue={(v) => onChange({ totalAmount: v })} />
                        <NumberField label="예약금" suffix="엔" placeholder={auto.toLocaleString('ja-JP')} value={form.deposit} onValue={(v) => onChange({ deposit: v })} />
                    </div>
                    <p style={{ fontSize: 13, color: 'var(--seed-scale-color-gray-700)' }}>예약금을 비워두면 팀당 {yen(auto)}으로 등록해요</p>
                </fieldset>
                <MultilineTextField label="메모" rows={2} placeholder="주문 메모 (LINE ID 등)" value={form.notes} onChange={(e) => onChange({ notes: e.target.value })} />
            </div>
        </Sheet>
    );
};

/** 견적 작성 — 사이트 밖에서 온 문의를 등록하고 바로 견적서로 */
export const QuoteNewSheet: React.FC<Props<typeof BLANK_QUOTE>> = ({ form, onChange, busy, onClose, onSubmit }) => (
    <Sheet
        title="견적 작성" description="인스타, 페이스북, 메일로 온 문의를 등록하면 견적서 편집기가 바로 열려요" width={620} locked={busy} onClose={onClose}
        footer={<>
            <BoxButton onClick={onClose} disabled={busy}>취소</BoxButton>
            <BoxButton variant="primary" onClick={onSubmit} disabled={busy}>{busy ? '만드는 중…' : '만들고 견적서 쓰기'}</BoxButton>
        </>}
    >
        <div className="sdx-form">
            <fieldset>
                <legend>고객</legend>
                <div className="sdx-fields">
                    <TextField label="고객 이름 (필수)" placeholder="山田 太郎" value={form.name} onChange={(e) => onChange({ name: e.target.value })} />
                    <SelectBox label="문의 경로" value={form.source} onValue={(v) => onChange({ source: v })}>{SOURCE_OPTIONS.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</SelectBox>
                </div>
                <div className="sdx-fields">
                    <TextField label="연락처" placeholder="@instagram_id / 090-..." value={form.contact} onChange={(e) => onChange({ contact: e.target.value })} />
                    <TextField label="이메일" type="email" placeholder="example@mail.com" value={form.email} onChange={(e) => onChange({ email: e.target.value })} />
                </div>
                <p style={{ fontSize: 13, color: 'var(--seed-scale-color-gray-700)' }}>이메일이 있으면 견적서를 메일로 보낼 수 있어요</p>
            </fieldset>
            <fieldset>
                <legend>여행</legend>
                <div className="sdx-fields">
                    <TextField label="행선지" placeholder="中央モンゴル / ゴビ砂漠" style={{ flex: '2 1 0' }} value={form.destination} onChange={(e) => onChange({ destination: e.target.value })} />
                    <NumberField label="인원" suffix="명" value={form.people} onValue={(v) => onChange({ people: v })} />
                </div>
                <div className="sdx-fields">
                    <TextField label="출발일" type="date" value={form.startDate} onChange={(e) => onChange({ startDate: e.target.value })} />
                    <TextField label="도착일" type="date" min={form.startDate || undefined} value={form.endDate} onChange={(e) => onChange({ endDate: e.target.value })} />
                </div>
            </fieldset>
            <MultilineTextField label="요청 메모" rows={4} placeholder="DM에서 받은 요청 내용 (乗馬したい、高級ゲル希望 등)" value={form.memo} onChange={(e) => onChange({ memo: e.target.value })} />
        </div>
    </Sheet>
);
