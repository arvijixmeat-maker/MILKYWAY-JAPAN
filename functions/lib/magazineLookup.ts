/**
 * 글 하나 — ID 또는 영문 주소(slug)로. slug 칸이 아직 없으면(마이그레이션 전) ID 로만 찾는다.
 * 같은 글자가 한 글의 ID 이고 다른 글의 slug 이면 ID 가 먼저.
 */
export async function findMagazine(db: any, key: string): Promise<Record<string, unknown> | null> {
    try {
        return await db.prepare('SELECT * FROM magazines WHERE id = ? OR slug = ? ORDER BY (id = ?) DESC LIMIT 1')
            .bind(key, key, key).first();
    } catch {
        return await db.prepare('SELECT * FROM magazines WHERE id = ?').bind(key).first();
    }
}
