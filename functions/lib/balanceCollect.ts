/**
 * 가이드가 받은 고객 잔금 → 예약의 잔금 상태 (2026-12-29 오너 「가이드가 고객한테서 정산을 하면 잔금이 자동으로 상태가 변경되게」).
 *
 * - 받은 금액 = 받아야 할 잔금이면 reservations.balance_status 가 바로 'paid'. 금액이 다르면 미납 그대로 두고 지출 관리에 차이를 보여 준다.
 * - 기록은 한 번만: tour_ops.balance_at 을 먼저 차지한 요청만 저장한다(두 번 눌러도 같은 결과). 가이드는 지울 수 없고 사무실만 고친다(fixCash).
 * - 누가 · 언제 · 얼마 · 서명 여부는 정산서의 cashLog 에 남아 예약 「처리 이력」(관리자만)에 보인다.
 *   reservations.history 에 적지 않는 이유는 guideLinkEvents 와 같다(관리자 저장이 덮어쓰고 고객 화면에도 나감).
 * - 이 상태가 바뀌어도 고객에게 가는 메일 · 알림은 없다(고객 예약 화면의 잔금 표시만 바뀜).
 */
import { latestReceipt, type BalanceReceipt } from './balanceReceipts';
import { assignedGuideName, ensureSettlementDraft } from './settlementDraft';
import { SettleError, cashOf, lastCash, mutateSettlement, type CashLog, type CashState, type Settlement } from './tourSettlements';
import { rowToOps, type TourOps } from './tourOps';

type Reservation = Record<string, any>;

const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

/** 예약에 적힌 잔금(¥) — 비었으면 합계 − 예약금 */
export const dueOf = (r: Reservation): number =>
    Math.round(num(r.balance_amount) > 0 ? num(r.balance_amount) : Math.max(0, num(r.total_price) - num(r.deposit_amount)));
/** 위와 같은 계산(SQL) — 저장하는 순간의 잔금과 맞는지 다시 본다 */
const DUE_SQL = `ROUND(CASE WHEN COALESCE(balance_amount, 0) > 0 THEN balance_amount
    ELSE MAX(0, COALESCE(total_price, 0) - COALESCE(deposit_amount, 0)) END)`;

export const isPaid = (r: Reservation) => String(r.balance_status || '') === 'paid';

export const opsOf = async (db: D1Database, reservationId: string): Promise<TourOps | null> => {
    const row = await db.prepare('SELECT * FROM tour_ops WHERE reservation_id = ?').bind(reservationId).first();
    return row ? rowToOps(row as Record<string, unknown>) : null;
};

/** 잔금이 지금 어떤 상태인지 — 가이드 화면 · 지출 관리 · 가이드가 쓸 돈 계산이 같이 씀 */
export const cashStateOf = (r: Reservation, ops: TourOps | null, s: Pick<Settlement, 'cashLog'> | null, receipt?: BalanceReceipt | null): CashState => {
    const due = dueOf(r);
    const recorded = !!ops?.balanceAt;
    if (recorded && ops!.balanceRole === 'guide') return { due, got: true, gotYen: (s && lastCash(s)?.yen) || receipt?.amount || due };
    // 사무실이 직접 받았거나 이미 입금 처리한 잔금은 가이드에게 묻지 않는다
    return { due: isPaid(r) || recorded ? 0 : due, got: false, gotYen: 0 };
};

/** 몽골 시각 오늘(YYYY-MM-DD) */
const todayUB = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);

const pushLog = async (db: D1Database, r: Reservation, log: CashLog, state: CashState) => {
    const id = String(r.id);
    await ensureSettlementDraft(db, id);
    await mutateSettlement(db, id, (s) => {
        const next = { ...s, cashLog: [...s.cashLog, log] };
        // 목록 · 수익 화면이 읽는 「가이드에게 준 현금」도 실제 받은 돈으로
        return next.cashRate ? { ...next, advance: cashOf(next, state).amount } : next;
    });
};

const receiptInsert = (db: D1Database, r: Reservation, o: { id: string; key: string; yen: number; signer: string; by: string; paid: boolean; at: string }, stamp: string) =>
    db.prepare(`INSERT INTO balance_receipts (id, reservation_id, amount, signer_name, collected_by, guide_name, r2_key, status, signed_at, processed_at, processed_by)
        SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM tour_ops WHERE reservation_id = ? AND updated_at = ?)`)
        .bind(o.id, String(r.id), o.yen, o.signer, o.by, assignedGuideName(r), o.key, o.paid ? 'processed' : 'submitted', o.at,
            o.paid ? o.at : null, o.paid ? 'guide' : null, String(r.id), stamp);

const putSignature = async (bucket: R2Bucket, rid: string, png: Uint8Array) => {
    const id = crypto.randomUUID();
    const key = `private/receipts/${rid}/${id}.png`;
    await bucket.put(key, png, { httpMetadata: { contentType: 'image/png' } });
    return { id, key };
};

export interface CollectInput {
    /** 받은 금액(¥) */
    yen: number;
    /** 화면에 보이던 잔금 — 그사이 사무실이 금액을 바꿨으면 저장하지 않고 다시 확인하게 한다 */
    seenDue: number;
    by: string;
    signerName?: string;
    png?: Uint8Array;
}

/** 가이드 「받음」 — 이미 기록됐으면 그대로 두고(서명만 없으면 서명을 더함) 끝낸다 */
export const collectBalance = async (db: D1Database, bucket: R2Bucket | undefined, r: Reservation, input: CollectInput): Promise<'saved' | 'signed' | 'already'> => {
    const rid = String(r.id);
    const ops = await opsOf(db, rid);
    const signed = !!input.png;
    if (signed && !bucket) throw new SettleError('現在保存できません。事務所に連絡してください。', 503);
    if (ops?.balanceAt || isPaid(r)) return signed && ops?.balanceRole === 'guide' ? addSignature(db, bucket!, r, input) : 'already';

    const due = dueOf(r);
    if (due <= 0) return 'already';
    if (input.seenDue !== due) throw new SettleError('残金が変更されました。新しい金額を確認してください。', 409, { changed: true });
    const yen = Math.round(input.yen);
    if (!(yen > 0) || yen > 100_000_000) throw new SettleError('金額を確認してください。', 400);
    const paid = yen === due;

    const sig = signed ? await putSignature(bucket!, rid, input.png!) : null;
    const at = new Date().toISOString();
    // 이 저장만의 표시 — 아래 두 문장은 자리를 차지한 요청의 것일 때만 적용된다
    const stamp = `${at}#${crypto.randomUUID().slice(0, 8)}`;
    let won = false;
    try {
        const res = await db.batch([
            db.prepare(`INSERT INTO tour_ops (reservation_id, balance_by, balance_role, balance_at, updated_at) VALUES (?, ?, 'guide', ?, ?)
                ON CONFLICT(reservation_id) DO UPDATE SET balance_by = excluded.balance_by, balance_role = 'guide', balance_at = excluded.balance_at, updated_at = excluded.updated_at
                WHERE COALESCE(tour_ops.balance_at, '') = ''`).bind(rid, input.by, todayUB(), stamp),
            db.prepare(`UPDATE reservations SET balance_status = 'paid', updated_at = ? WHERE id = ? AND COALESCE(balance_status, '') <> 'paid' AND ${DUE_SQL} = ?
                AND EXISTS (SELECT 1 FROM tour_ops WHERE reservation_id = ? AND updated_at = ?)`).bind(at, rid, yen, rid, stamp),
            ...(sig ? [
                db.prepare(`UPDATE balance_receipts SET status = 'replaced' WHERE reservation_id = ? AND status = 'submitted'
                    AND EXISTS (SELECT 1 FROM tour_ops WHERE reservation_id = ? AND updated_at = ?)`).bind(rid, rid, stamp),
                receiptInsert(db, r, { ...sig, yen, signer: input.signerName || '', by: input.by, paid, at }, stamp),
            ] : []),
        ]);
        won = Number(res[0]?.meta?.changes) > 0;
    } finally {
        if (!won && sig) await bucket!.delete(sig.key).catch(() => undefined);
    }
    // 거의 동시에 누른 다른 요청이 먼저 기록함
    if (!won) return signed ? addSignature(db, bucket!, r, input) : 'already';

    try {
        await pushLog(db, r, { at, by: input.by, role: 'guide', kind: 'got', yen, due, signed }, { due, got: true, gotYen: yen });
    } catch (e) {
        // 금액 기록을 남기지 못하면 받은 것으로 두지 않는다 — 가이드가 다시 누르게
        await clearRecord(db, rid, stamp).catch(() => undefined);
        throw e;
    }
    return 'saved';
};

/** 서명 없이 기록한 뒤 나중에 받은 서명 — 이미 서명이 있으면 그대로 */
const addSignature = async (db: D1Database, bucket: R2Bucket, r: Reservation, input: CollectInput): Promise<'signed' | 'already'> => {
    const rid = String(r.id);
    if (await latestReceipt(db, rid)) return 'already';
    let yen = 0;
    await mutateSettlement(db, rid, (s) => { yen = lastCash(s)?.yen || 0; return s; });
    const due = dueOf(r);
    yen = yen || due;
    const sig = await putSignature(bucket, rid, input.png!);
    const at = new Date().toISOString();
    const res = await db.prepare(`INSERT INTO balance_receipts (id, reservation_id, amount, signer_name, collected_by, guide_name, r2_key, status, signed_at, processed_at, processed_by)
        SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM balance_receipts WHERE reservation_id = ? AND status <> 'replaced')`)
        .bind(sig.id, rid, yen, input.signerName || '', input.by, assignedGuideName(r), sig.key, yen === due ? 'processed' : 'submitted', at,
            yen === due ? at : null, yen === due ? 'guide' : null, rid).run();
    if (!Number(res.meta?.changes)) { await bucket.delete(sig.key).catch(() => undefined); return 'already'; }
    await pushLog(db, r, { at, by: input.by, role: 'guide', kind: 'signed', yen, due, signed: true }, { due, got: true, gotYen: yen });
    return 'signed';
};

const clearRecord = (db: D1Database, rid: string, stamp?: string) => {
    const mine = stamp ? ' AND EXISTS (SELECT 1 FROM tour_ops WHERE reservation_id = ? AND updated_at = ?)' : '';
    const args = stamp ? [rid, stamp] : [];
    return db.batch([
        db.prepare(`UPDATE reservations SET balance_status = 'unpaid', updated_at = ? WHERE id = ?${mine}`).bind(new Date().toISOString(), rid, ...args),
        db.prepare(`UPDATE balance_receipts SET status = 'replaced' WHERE reservation_id = ?${mine}`).bind(rid, ...args),
        db.prepare(`UPDATE tour_ops SET balance_by = '', balance_role = '', balance_at = '', updated_at = ? WHERE reservation_id = ?${stamp ? ' AND updated_at = ?' : ''}`)
            .bind(new Date().toISOString(), rid, ...(stamp ? [stamp] : [])),
    ]);
};

/** 사무실이 잘못된 기록을 고침 — undo = 받지 않은 것으로, set = 실제 받은 금액으로 */
export const fixCash = async (db: D1Database, r: Reservation, input: { action: 'cleared' | 'set'; yen?: number; by: string }): Promise<void> => {
    const rid = String(r.id);
    const due = dueOf(r);
    const at = new Date().toISOString();
    const ops = await opsOf(db, rid);
    await mutateSettlement(db, rid, (s) => {
        if (s.status === 'approved') throw new SettleError('승인된 정산입니다. 「승인 취소」 후 고쳐 주세요.', 409);
        return s;
    });
    if (input.action === 'cleared') {
        if (!ops?.balanceAt) throw new SettleError('지울 잔금 기록이 없습니다.', 409);
        await clearRecord(db, rid);
        await pushLog(db, r, { at, by: input.by, role: 'office', kind: 'cleared', yen: 0, due, signed: false }, { due, got: false, gotYen: 0 });
        return;
    }
    const yen = Math.round(num(input.yen));
    if (!(yen > 0) || yen > 100_000_000) throw new SettleError('받은 금액을 적어 주세요.', 400);
    const by = ops?.balanceBy || assignedGuideName(r) || '가이드';
    const paid = yen === due;
    await db.batch([
        db.prepare(`INSERT INTO tour_ops (reservation_id, balance_by, balance_role, balance_at, updated_at) VALUES (?, ?, 'guide', ?, ?)
            ON CONFLICT(reservation_id) DO UPDATE SET balance_by = excluded.balance_by, balance_role = 'guide', balance_at = excluded.balance_at, updated_at = excluded.updated_at`)
            .bind(rid, by, ops?.balanceAt || todayUB(), at),
        db.prepare('UPDATE reservations SET balance_status = ?, updated_at = ? WHERE id = ?').bind(paid ? 'paid' : 'unpaid', at, rid),
        db.prepare("UPDATE balance_receipts SET status = ?, processed_at = ?, processed_by = ? WHERE reservation_id = ? AND status <> 'replaced'")
            .bind(paid ? 'processed' : 'submitted', paid ? at : null, paid ? 'admin' : null, rid),
    ]);
    await pushLog(db, r, { at, by: input.by, role: 'office', kind: 'fix', yen, due, signed: false }, { due, got: true, gotYen: yen });
};
