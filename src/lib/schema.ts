import { getSql } from "@/lib/db";

let schemaPromise: Promise<boolean> | null = null;

export function sanitizeDisplayName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  // Strip control characters and collapse whitespace
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned.length < 1 || cleaned.length > 24) return null;
  return cleaned;
}

export function sanitizeGuestId(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.trim();
  if (!/^[A-Za-z0-9_-]{6,80}$/.test(cleaned)) return null;
  return cleaned;
}

export async function ensureSchema(): Promise<boolean> {
  const sql = getSql();
  if (!sql) return false;
  if (!schemaPromise) {
    schemaPromise = (async () => {
      try {
        await sql`
          CREATE TABLE IF NOT EXISTS discards_profiles (
            user_id TEXT PRIMARY KEY,
            display_name TEXT NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          )
        `;
        await sql`
          CREATE TABLE IF NOT EXISTS discards_rounds (
            id TEXT PRIMARY KEY,
            user_id TEXT,
            guest_id TEXT,
            display_name TEXT NOT NULL,
            course_id TEXT NOT NULL,
            daily_date TEXT,
            total_strokes INTEGER NOT NULL,
            total_par INTEGER NOT NULL,
            score_vs_par INTEGER NOT NULL,
            hole_scores JSONB NOT NULL,
            balance_version INTEGER NOT NULL DEFAULT 1,
            completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          )
        `;
        await sql`
          ALTER TABLE discards_rounds
          ADD COLUMN IF NOT EXISTS balance_version INTEGER NOT NULL DEFAULT 1
        `;
        await sql`
          CREATE INDEX IF NOT EXISTS idx_discards_rounds_course_daily
          ON discards_rounds (course_id, daily_date, score_vs_par, completed_at)
        `;
        await sql`
          CREATE INDEX IF NOT EXISTS idx_discards_rounds_user
          ON discards_rounds (user_id, completed_at DESC)
        `;
        await sql`
          CREATE TABLE IF NOT EXISTS discards_active_rounds (
            user_id TEXT PRIMARY KEY,
            course_id TEXT NOT NULL,
            daily_date TEXT,
            state_json JSONB NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          )
        `;
        await sql`
          CREATE TABLE IF NOT EXISTS discards_meta (
            user_id TEXT PRIMARY KEY,
            meta_json JSONB NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          )
        `;
        return true;
      } catch (err) {
        schemaPromise = null;
        console.error("Failed to initialize discards schema:", err);
        return false;
      }
    })();
  }
  return schemaPromise;
}
