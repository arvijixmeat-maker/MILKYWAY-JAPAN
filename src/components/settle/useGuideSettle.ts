import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

/**
 * 가이드 화면의 저장 — 누르는 즉시 화면에 반영하고, 뒤에서 한 줄씩 서버로 보낸다.
 * 초원에서 인터넷이 끊겨도 입력을 잃지 않게 보내지 못한 것은 휴대폰(localStorage)에 두었다가 연결되면 다시 보낸다.
 * 사진은 이 화면이 열려 있는 동안만 다시 보낼 수 있다(파일이 커서 휴대폰에 적어 두지 않음).
 */
export interface GRow {
    id: string; day?: number; name: string; cat: string; qty: number; unit: number; actual: number | null;
    byGuide?: boolean; noRc?: boolean; noReceipt?: boolean;
}
export interface GSettle {
    status: 'editing' | 'submitted' | 'approved'; rows: GRow[]; guideNote: string; photos: { id: string; at: string; rowId?: string }[]; askText?: string; sentBack?: boolean;
}
export interface GBalance {
    amount: number; got: boolean; gotYen: number; gotAt: string; collected: boolean; canSave: boolean; canSign: boolean; officeDone: boolean;
    receipt: { signedAt: string; signerName: string; status: string } | null;
    cash: { yen: number; rate: number; amount: number; ready: boolean } | null;
}
export interface GData { settlement: GSettle | null; balance: GBalance }

type Op =
    | { t: 'row'; id: string; actual: number | null; noReceipt?: boolean }
    | { t: 'add'; id: string; cat: string; day: number; name: string; actual: number }
    | { t: 'del'; id: string }
    | { t: 'unphoto'; id: string };
export interface PendingPhoto { id: string; rowId: string; blob: Blob; url: string }

export class ApiError extends Error {
    status: number;
    data: Record<string, unknown>;
    constructor(message: string, status: number, data: Record<string, unknown>) { super(message); this.status = status; this.data = data; }
}
/** 잠시 뒤 다시 보내면 될 실패(연결 끊김 · 서버 오류)인지 */
const temporary = (e: unknown) => !(e instanceof ApiError) || e.status >= 500 || e.status === 429;

export const guideCall = async (token: string, path: string, method: string, body?: unknown): Promise<GData> => {
    const form = typeof FormData !== 'undefined' && body instanceof FormData;
    const ctl = new AbortController();
    const timer = window.setTimeout(() => ctl.abort(), form ? 60000 : 20000);
    try {
        const res = await fetch(`/api/guide-view/${encodeURIComponent(token)}${path}`, {
            method, cache: 'no-store', signal: ctl.signal, ...(body === undefined ? {} : form ? { body: body as FormData } : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new ApiError(String(data?.error || res.status), res.status, data);
        return data as GData;
    } finally { window.clearTimeout(timer); }
};

const applyOp = (s: GSettle, op: Op): GSettle => {
    if (op.t === 'row') return { ...s, rows: s.rows.map((r) => (r.id === op.id ? { ...r, actual: op.actual, noReceipt: !!op.noReceipt } : r)) };
    if (op.t === 'add') return s.rows.some((r) => r.id === op.id) ? s : { ...s, rows: [...s.rows, { id: op.id, name: op.name, cat: op.cat, day: op.day || undefined, qty: 0, unit: 0, actual: op.actual, byGuide: true }] };
    if (op.t === 'del') return { ...s, rows: s.rows.filter((r) => r.id !== op.id), photos: s.photos.filter((p) => p.rowId !== op.id) };
    return { ...s, photos: s.photos.filter((p) => p.id !== op.id) };
};
const sendOp = (token: string, op: Op) => {
    if (op.t === 'row') return guideCall(token, `/settlement/rows/${op.id}`, 'PUT', { actual: op.actual, noReceipt: op.noReceipt });
    if (op.t === 'add') return guideCall(token, '/settlement/rows', 'POST', { id: op.id, cat: op.cat, day: op.day, actual: op.actual });
    if (op.t === 'del') return guideCall(token, `/settlement/rows/${op.id}`, 'DELETE');
    return guideCall(token, `/settlement/photo/${op.id}`, 'DELETE');
};

/** 사진을 긴 변 1600px JPEG 로 줄임 */
export const shrinkPhoto = (file: File): Promise<Blob> => new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
        const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
        const cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(img.width * scale));
        cv.height = Math.max(1, Math.round(img.height * scale));
        cv.getContext('2d')?.drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        cv.toBlob((b) => (b ? resolve(b) : reject(new Error('photo'))), 'image/jpeg', 0.82);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('photo')); };
    img.src = url;
});

const RETRY_MS = 10000;

/** local = 견본 · 관리자 미리보기(서버에 보내지 않음) */
export const useGuideSettle = (token: string, initial: GData, storeKey: string, local: boolean, onReject: (e: ApiError) => void) => {
    const [server, setServer] = useState<GData>(initial);
    const [ops, setOps] = useState<Op[]>(() => {
        if (local) return [];
        try { const v = JSON.parse(localStorage.getItem(storeKey) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
    });
    const [photos, setPhotos] = useState<PendingPhoto[]>([]);
    const [offline, setOffline] = useState(false);
    const [tick, setTick] = useState(0);
    const opsRef = useRef(ops);
    const photosRef = useRef(photos);
    const running = useRef(false);
    const rejectRef = useRef(onReject);
    useEffect(() => { rejectRef.current = onReject; }, [onReject]);

    const saveOps = useCallback((next: Op[]) => {
        opsRef.current = next;
        setOps(next);
        if (!local) try { if (next.length) localStorage.setItem(storeKey, JSON.stringify(next)); else localStorage.removeItem(storeKey); } catch { /* 저장 공간 없음 */ }
    }, [local, storeKey]);
    const savePhotos = useCallback((next: PendingPhoto[]) => { photosRef.current = next; setPhotos(next); }, []);

    const flush = useCallback(async () => {
        if (local || running.current) return;
        running.current = true;
        try {
            while (opsRef.current.length || photosRef.current.length) {
                const op = opsRef.current[0];
                const photo = photosRef.current[0];
                try {
                    if (op) {
                        const data = await sendOp(token, op);
                        saveOps(opsRef.current.filter((o) => o !== op));
                        setServer(data);
                    } else {
                        const form = new FormData();
                        form.append('photo', new File([photo.blob], `${photo.id}.jpg`, { type: 'image/jpeg' }));
                        form.append('rowId', photo.rowId);
                        form.append('id', photo.id);
                        const data = await guideCall(token, '/settlement/photo', 'POST', form);
                        savePhotos(photosRef.current.filter((p) => p.id !== photo.id));
                        setServer(data);
                    }
                    setOffline(false);
                } catch (e) {
                    if (temporary(e)) { setOffline(true); break; }
                    // 서버가 받지 않는 저장(제출 뒤 · 사무실이 지운 줄 …)은 버리고 이유를 보여 준다
                    if (op) saveOps(opsRef.current.filter((o) => o !== op));
                    else savePhotos(photosRef.current.filter((p) => p.id !== photo.id));
                    rejectRef.current(e as ApiError);
                }
            }
        } finally { running.current = false; }
    }, [local, saveOps, savePhotos, token]);

    useEffect(() => { void flush(); }, [flush, ops, photos, tick]);
    useEffect(() => {
        if (!offline) return;
        const again = () => setTick((n) => n + 1);
        const id = window.setInterval(again, RETRY_MS);
        window.addEventListener('online', again);
        return () => { window.clearInterval(id); window.removeEventListener('online', again); };
    }, [offline]);
    useEffect(() => {
        if (!photos.length || local) return;
        const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [photos.length, local]);

    const push = useCallback((op: Op) => {
        if (local) { setServer((d) => (d.settlement ? { ...d, settlement: applyOp(d.settlement, op) } : d)); return; }
        saveOps([...opsRef.current, op]);
    }, [local, saveOps]);

    const settlement = useMemo(() => (server.settlement && server.settlement.status === 'editing' ? ops.reduce(applyOp, server.settlement) : server.settlement), [server.settlement, ops]);

    return {
        settlement, balance: server.balance, setServer, photos, offline, waiting: ops.length + (local ? 0 : photos.length),
        retry: () => setTick((n) => n + 1),
        setActual: (id: string, actual: number | null, noReceipt = false) => push({ t: 'row', id, actual, noReceipt }),
        addRow: (r: { id: string; cat: string; day: number; name: string; actual: number }) => push({ t: 'add', ...r }),
        removeRow: (id: string) => { savePhotos(photosRef.current.filter((p) => p.rowId !== id)); push({ t: 'del', id }); },
        addPhoto: (rowId: string, blob: Blob) => savePhotos([...photosRef.current, { id: crypto.randomUUID().replace(/-/g, '').slice(0, 16), rowId, blob, url: URL.createObjectURL(blob) }]),
        removePhoto: (id: string) => { if (photosRef.current.some((p) => p.id === id)) savePhotos(photosRef.current.filter((p) => p.id !== id)); else push({ t: 'unphoto', id }); },
    };
};
