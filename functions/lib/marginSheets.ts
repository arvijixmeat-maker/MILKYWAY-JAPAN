/**
 * 간이 마진 계산기(내부 전용, 2026-12-12 어드민 남은 개발 3번) — 견적 · 예약마다 담당자가 적은 원가와 환율.
 *
 * 고객에게 절대 나가지 않게 따로 표를 둔다: quotes.admin_note 는 고객 견적 화면에 「担当者より」로 나가고,
 * reservations · quotes 의 다른 칸도 고객 응답에 그대로 실린다. 이 표는 `/api/margins`(requireAdmin)만 읽고 쓴다.
 * 2026-11-18 에 되돌린 자동 견적 계산(#159〜#162 — 원가표 · 환율 연동 · AI)과 달리, 금액은 사람이 직접 적는다.
 */

export const MARGIN_SHEETS_TABLE_SQL = `
    CREATE TABLE IF NOT EXISTS margin_sheets (
        owner_kind TEXT NOT NULL,
        owner_id TEXT NOT NULL,
        data TEXT NOT NULL,
        updated_at TEXT,
        PRIMARY KEY (owner_kind, owner_id)
    )
`;

export const MARGIN_KINDS = ['quote', 'reservation'] as const;
export type MarginKind = typeof MARGIN_KINDS[number];

export interface MarginRow { cat: string; memo: string; amount: number; currency: 'MNT' | 'JPY' }
export interface MarginSheet { rows: MarginRow[]; rate: number; updatedAt?: string }

const MAX_ROWS = 60;
const MAX_AMOUNT = 1e11;

const clampNum = (v: unknown) => {
    const n = typeof v === 'number' ? v : Number(v);
    return Number.isFinite(n) ? Math.min(Math.max(n, 0), MAX_AMOUNT) : 0;
};

/** 들어온 값을 정해진 모양으로만 남긴다 */
export const cleanSheet = (raw: unknown): MarginSheet => {
    const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const rows = (Array.isArray(r.rows) ? r.rows : []).slice(0, MAX_ROWS).map((x): MarginRow => {
        const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
        return {
            cat: String(o.cat ?? '').slice(0, 20),
            memo: String(o.memo ?? '').slice(0, 200),
            amount: clampNum(o.amount),
            currency: o.currency === 'JPY' ? 'JPY' : 'MNT',
        };
    });
    return { rows, rate: clampNum(r.rate) };
};

export const isMissingTable = (e: unknown) => /no such table/i.test(e instanceof Error ? e.message : String(e));
