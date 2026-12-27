import React, { useState } from 'react';
import { Button, ChipFilter, Input, Modal } from '../ui';
import { DOC_LABEL, VIA_LABEL, dayKey, type DocKind, type DocVia } from './progressModel';

const DOCS: DocKind[] = ['itinerary', 'contract'];

/** LINE · Gmail 로 직접 보낸 서류를 표시 — 고객에게는 아무것도 나가지 않는다 */
export const DocSentModal: React.FC<{
    initial: DocKind[]; onClose: () => void; onSubmit: (docs: DocKind[], via: DocVia, day: string) => Promise<boolean>;
}> = ({ initial, onClose, onSubmit }) => {
    const today = dayKey(new Date());
    const [docs, setDocs] = useState<DocKind[]>(initial.length ? initial : DOCS);
    const [via, setVia] = useState<DocVia>('line');
    const [day, setDay] = useState(today);
    const [busy, setBusy] = useState(false);
    const submit = async () => {
        setBusy(true);
        if (await onSubmit(docs, via, day)) onClose(); else setBusy(false);
    };
    return (
        <Modal
            open onClose={() => { if (!busy) onClose(); }} size="sm" title="직접 보낸 서류 표시하기" description="고객에게 메일은 가지 않고, 보낸 기록만 남아요."
            footer={<>
                <Button disabled={busy} onClick={onClose}>취소</Button>
                <Button variant="primary" disabled={busy || docs.length === 0 || !day || day > today} onClick={() => void submit()}>{busy ? '저장하는 중' : `${docs.length}건 표시하기`}</Button>
            </>}
        >
            <div className="bp-field" role="group" aria-label="보낸 서류">
                <b>보낸 서류</b>
                {DOCS.map((d) => (
                    <label key={d} className="bp-check">
                        <input type="checkbox" checked={docs.includes(d)} onChange={() => setDocs((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : DOCS.filter((x) => x === d || prev.includes(x))))} />
                        <span>{DOC_LABEL[d]}</span>
                    </label>
                ))}
            </div>
            <div className="bp-field"><b>보낸 곳</b><ChipFilter label="보낸 곳" value={via} onChange={setVia} options={(Object.keys(VIA_LABEL) as DocVia[]).map((v) => ({ value: v, label: VIA_LABEL[v] }))} /></div>
            <Input label="보낸 날" type="date" value={day} max={today} onChange={(e) => setDay(e.target.value)} />
        </Modal>
    );
};
