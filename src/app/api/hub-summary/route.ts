import { NextRequest, NextResponse } from "next/server";
import { getServerSession, getSessionUserIds } from "@/lib/auth/server";
import { getSql } from "@/lib/db";
import { CURRENT_BALANCE_VERSION } from "@/lib/game/types";
import type { GameProgressReport } from "@/lib/hub-bridge";
import { ensureSchema } from "@/lib/schema";

export async function GET(req: NextRequest) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { synced: false, reason: "unauthorized", reports: [] as GameProgressReport[] },
      { status: 401 },
    );
  }

  const rawDays = Number(req.nextUrl.searchParams.get("days") ?? 14);
  const days = Number.isFinite(rawDays) ? Math.min(60, Math.max(1, Math.floor(rawDays))) : 14;

  const sql = getSql();
  const ready = sql ? await ensureSchema() : false;
  if (!sql || !ready) {
    return NextResponse.json({
      synced: true,
      days,
      reports: [] as GameProgressReport[],
    });
  }

  const userIds = getSessionUserIds(session);
  const sinceIso = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

  try {
    const rows = await sql`
      SELECT daily_date, total_strokes, total_par, score_vs_par, completed_at
      FROM discards_rounds
      WHERE user_id = ANY(${userIds})
        AND course_id = 'daily-9'
        AND daily_date IS NOT NULL
        AND balance_version = ${CURRENT_BALANCE_VERSION}
        AND completed_at >= ${sinceIso}::timestamptz
      ORDER BY daily_date DESC, score_vs_par ASC
    `;

    const seen = new Set<string>();
    const reports: GameProgressReport[] = [];
    for (const row of rows) {
      const date = String(row.daily_date);
      if (seen.has(date)) continue;
      seen.add(date);
      const vsPar = Number(row.score_vs_par);
      const vsParStr = vsPar === 0 ? "E" : vsPar > 0 ? `+${vsPar}` : `${vsPar}`;
      reports.push({
        date,
        status: "solved",
        summaryNote: `Daily 9: ${row.total_strokes} (${vsParStr})`,
        metrics: {
          score: Number(row.total_strokes),
          moves: Number(row.total_strokes),
          medal: vsPar <= -2 ? "gold" : vsPar <= 0 ? "silver" : "bronze",
        },
        updatedAt: new Date(String(row.completed_at)).toISOString(),
      });
    }

    return NextResponse.json({ synced: true, days, reports });
  } catch {
    return NextResponse.json({ synced: false, days, reports: [] as GameProgressReport[] });
  }
}
