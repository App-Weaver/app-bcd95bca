import { NextRequest, NextResponse } from "next/server";
import { getServerSession, getSessionUserIds } from "@/lib/auth/server";
import { getSql } from "@/lib/db";
import { isValidCourseId } from "@/lib/game/courses";
import { CURRENT_BALANCE_VERSION } from "@/lib/game/types";
import { ensureSchema } from "@/lib/schema";

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sql = getSql();
  const ready = sql ? await ensureSchema() : false;
  if (!sql || !ready) {
    return NextResponse.json({
      activeRound: null,
      history: [],
      meta: null,
      dbConfigured: false,
    });
  }

  const userIds = getSessionUserIds(session);

  try {
    const [activeRows, historyRows, metaRows] = await Promise.all([
      sql`
        SELECT state_json, updated_at
        FROM discards_active_rounds
        WHERE user_id = ANY(${userIds})
        ORDER BY updated_at DESC
        LIMIT 1
      `,
      sql`
        SELECT id, course_id, daily_date, total_strokes, total_par, score_vs_par, hole_scores, balance_version, completed_at
        FROM discards_rounds
        WHERE user_id = ANY(${userIds}) AND balance_version = ${CURRENT_BALANCE_VERSION}
        ORDER BY completed_at DESC
        LIMIT 30
      `,
      sql`
        SELECT meta_json
        FROM discards_meta
        WHERE user_id = ANY(${userIds})
        ORDER BY updated_at DESC
        LIMIT 1
      `,
    ]);

    const rawMeta = metaRows[0]?.meta_json as { balanceVersion?: number } | null | undefined;
    const validMeta = rawMeta && rawMeta.balanceVersion === CURRENT_BALANCE_VERSION ? rawMeta : null;

    return NextResponse.json({
      activeRound: activeRows[0]?.state_json ?? null,
      history: historyRows.map((r) => ({
        id: String(r.id),
        balanceVersion: Number(r.balance_version),
        courseId: String(r.course_id),
        dailyDate: r.daily_date ? String(r.daily_date) : null,
        totalStrokes: Number(r.total_strokes),
        totalPar: Number(r.total_par),
        scoreVsPar: Number(r.score_vs_par),
        holeScores: r.hole_scores,
        completedAt: String(r.completed_at),
      })),
      meta: validMeta,
      dbConfigured: true,
    });
  } catch {
    return NextResponse.json({ error: "Could not load saved progress." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sql = getSql();
  const ready = sql ? await ensureSchema() : false;
  if (!sql || !ready) {
    return NextResponse.json({ ok: false, dbConfigured: false }, { status: 503 });
  }

  const body = (await req.json().catch(() => null)) as {
    activeRound?: Record<string, unknown> | null;
    meta?: Record<string, unknown> | null;
  } | null;

  if (!body) {
    return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  }

  try {
    if (body.activeRound) {
      const courseId = isValidCourseId(body.activeRound.courseId)
        ? body.activeRound.courseId
        : "pinecrest-9";
      const dailyDate =
        typeof body.activeRound.dailyDate === "string" ? body.activeRound.dailyDate : null;
      await sql`
        INSERT INTO discards_active_rounds (user_id, course_id, daily_date, state_json, updated_at)
        VALUES (${session.user.id}, ${courseId}, ${dailyDate}, ${JSON.stringify(body.activeRound)}::jsonb, NOW())
        ON CONFLICT (user_id)
        DO UPDATE SET
          course_id = EXCLUDED.course_id,
          daily_date = EXCLUDED.daily_date,
          state_json = EXCLUDED.state_json,
          updated_at = NOW()
      `;
    } else if (body.activeRound === null) {
      const userIds = getSessionUserIds(session);
      await sql`
        DELETE FROM discards_active_rounds WHERE user_id = ANY(${userIds})
      `;
    }

    if (body.meta) {
      const stampedMeta = { ...body.meta, balanceVersion: CURRENT_BALANCE_VERSION };
      await sql`
        INSERT INTO discards_meta (user_id, meta_json, updated_at)
        VALUES (${session.user.id}, ${JSON.stringify(stampedMeta)}::jsonb, NOW())
        ON CONFLICT (user_id)
        DO UPDATE SET meta_json = EXCLUDED.meta_json, updated_at = NOW()
      `;
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not save progress." }, { status: 500 });
  }
}

export async function DELETE() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sql = getSql();
  const ready = sql ? await ensureSchema() : false;
  if (!sql || !ready) {
    return NextResponse.json({ ok: true });
  }

  const userIds = getSessionUserIds(session);
  try {
    await sql`DELETE FROM discards_active_rounds WHERE user_id = ANY(${userIds})`;
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to clear active round." }, { status: 500 });
  }
}
