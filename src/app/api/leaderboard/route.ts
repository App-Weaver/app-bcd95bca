import { NextRequest, NextResponse } from "next/server";
import { getServerSession, getSessionUserIds } from "@/lib/auth/server";
import { getSql } from "@/lib/db";
import { isStandardCourseId, isValidCourseId } from "@/lib/game/courses";
import { isValidDailyDateKey } from "@/lib/game/daily";
import { CURRENT_BALANCE_VERSION } from "@/lib/game/types";
import { ensureSchema, sanitizeDisplayName, sanitizeGuestId } from "@/lib/schema";

export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get("mode") === "daily" ? "daily" : "all-time";
  const courseParam = req.nextUrl.searchParams.get("courseId");
  const standardCourseId = isStandardCourseId(courseParam) ? courseParam : "pinecrest-9";
  const dateParam = req.nextUrl.searchParams.get("date") ?? "";
  const guestId = sanitizeGuestId(req.nextUrl.searchParams.get("guestId"));

  if (mode === "daily" && !isValidDailyDateKey(dateParam)) {
    return NextResponse.json(
      { error: "Invalid daily date key.", entries: [], dbConfigured: true },
      { status: 400 },
    );
  }

  const sql = getSql();
  const ready = sql ? await ensureSchema() : false;
  if (!sql || !ready) {
    return NextResponse.json({
      mode,
      date: mode === "daily" ? dateParam : null,
      entries: [],
      dbConfigured: false,
    });
  }

  const session = await getServerSession();
  const userIds = session ? getSessionUserIds(session) : [];

  try {
    const rows =
      mode === "daily"
        ? await sql`
            SELECT DISTINCT ON (COALESCE(user_id, guest_id, id))
              id, user_id, guest_id, display_name, course_id, daily_date,
              total_strokes, total_par, score_vs_par, completed_at
            FROM discards_rounds
            WHERE course_id = 'daily-9' AND daily_date = ${dateParam} AND balance_version = ${CURRENT_BALANCE_VERSION}
            ORDER BY COALESCE(user_id, guest_id, id), score_vs_par ASC, total_strokes ASC, completed_at ASC
          `
        : await sql`
            SELECT DISTINCT ON (COALESCE(user_id, guest_id, id))
              id, user_id, guest_id, display_name, course_id, daily_date,
              total_strokes, total_par, score_vs_par, completed_at
            FROM discards_rounds
            WHERE course_id = ${standardCourseId} AND balance_version = ${CURRENT_BALANCE_VERSION}
            ORDER BY COALESCE(user_id, guest_id, id), score_vs_par ASC, total_strokes ASC, completed_at ASC
          `;

    const sorted = [...rows]
      .sort((a, b) => {
        const diff = Number(a.score_vs_par) - Number(b.score_vs_par);
        if (diff !== 0) return diff;
        const strokes = Number(a.total_strokes) - Number(b.total_strokes);
        if (strokes !== 0) return strokes;
        return new Date(String(a.completed_at)).getTime() - new Date(String(b.completed_at)).getTime();
      })
      .slice(0, 30)
      .map((r) => ({
        id: String(r.id),
        displayName: String(r.display_name),
        totalStrokes: Number(r.total_strokes),
        totalPar: Number(r.total_par),
        scoreVsPar: Number(r.score_vs_par),
        courseId: String(r.course_id),
        dailyDate: r.daily_date ? String(r.daily_date) : null,
        completedAt: String(r.completed_at),
        isCurrentPlayer: Boolean(
          (r.user_id && userIds.includes(String(r.user_id))) ||
            (guestId && r.guest_id && String(r.guest_id) === guestId),
        ),
      }));

    return NextResponse.json({
      mode,
      date: mode === "daily" ? dateParam : null,
      entries: sorted,
      dbConfigured: true,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to load leaderboard.", entries: [], dbConfigured: true },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  const sql = getSql();
  const ready = sql ? await ensureSchema() : false;
  if (!sql || !ready) {
    return NextResponse.json(
      { error: "Leaderboard database is not configured.", dbConfigured: false },
      { status: 503 },
    );
  }

  const body = (await req.json().catch(() => null)) as {
    roundId?: unknown;
    balanceVersion?: unknown;
    courseId?: unknown;
    dailyDate?: unknown;
    totalStrokes?: unknown;
    totalPar?: unknown;
    holeScores?: unknown;
    displayName?: unknown;
    guestId?: unknown;
  } | null;

  if (!body) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const courseId = isValidCourseId(body.courseId) ? body.courseId : "pinecrest-9";
  const dailyDate =
    courseId === "daily-9" && typeof body.dailyDate === "string"
      ? body.dailyDate.trim()
      : null;

  if (courseId === "daily-9" && (!dailyDate || !isValidDailyDateKey(dailyDate))) {
    return NextResponse.json({ error: "Invalid daily date key." }, { status: 400 });
  }

  const totalStrokes = Number(body.totalStrokes);
  const totalPar = Number(body.totalPar);
  if (
    !Number.isInteger(totalStrokes) ||
    !Number.isInteger(totalPar) ||
    totalStrokes < 9 ||
    totalStrokes > 140 ||
    totalPar < 20 ||
    totalPar > 50
  ) {
    return NextResponse.json({ error: "Invalid round score." }, { status: 400 });
  }

  const holeScores = Array.isArray(body.holeScores) ? body.holeScores.slice(0, 9) : [];
  if (holeScores.length !== 9) {
    return NextResponse.json({ error: "A complete 9-hole round is required." }, { status: 400 });
  }

  const session = await getServerSession();
  const userIds = session ? getSessionUserIds(session) : [];
  const guestId = session ? null : sanitizeGuestId(body.guestId);

  let displayName = sanitizeDisplayName(body.displayName);
  if (session) {
    if (!displayName) {
      const profileRows = await sql`
        SELECT display_name FROM discards_profiles WHERE user_id = ANY(${userIds}) ORDER BY updated_at DESC LIMIT 1
      `;
      displayName =
        (profileRows[0] && sanitizeDisplayName(profileRows[0].display_name)) ||
        sanitizeDisplayName(session.user.name) ||
        sanitizeDisplayName(session.user.email?.split("@")[0]) ||
        "Player";
    } else {
      await sql`
        INSERT INTO discards_profiles (user_id, display_name, updated_at)
        VALUES (${session.user.id}, ${displayName}, NOW())
        ON CONFLICT (user_id)
        DO UPDATE SET display_name = EXCLUDED.display_name, updated_at = NOW()
      `;
    }
  } else {
    if (!guestId) {
      return NextResponse.json({ error: "Guest player ID is required." }, { status: 400 });
    }
    if (!displayName) {
      return NextResponse.json(
        { error: "Enter a display name (1–24 characters) to join the leaderboard." },
        { status: 400 },
      );
    }
  }

  const scoreVsPar = totalStrokes - totalPar;
  const roundId =
    typeof body.roundId === "string" && /^[A-Za-z0-9_-]{6,80}$/.test(body.roundId)
      ? body.roundId
      : `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

  const balanceVersion = body.balanceVersion === 1 ? 1 : CURRENT_BALANCE_VERSION;

  try {
    // For daily rounds, avoid duplicate entries for the same player/day/balance: keep best score
    if (courseId === "daily-9" && dailyDate) {
      const existing = session
        ? await sql`
            SELECT id, score_vs_par FROM discards_rounds
            WHERE course_id = 'daily-9' AND daily_date = ${dailyDate} AND balance_version = ${balanceVersion} AND user_id = ANY(${userIds})
            ORDER BY score_vs_par ASC LIMIT 1
          `
        : await sql`
            SELECT id, score_vs_par FROM discards_rounds
            WHERE course_id = 'daily-9' AND daily_date = ${dailyDate} AND balance_version = ${balanceVersion} AND guest_id = ${guestId}
            ORDER BY score_vs_par ASC LIMIT 1
          `;

      if (existing[0]) {
        const prevVsPar = Number(existing[0].score_vs_par);
        if (scoreVsPar < prevVsPar) {
          await sql`
            UPDATE discards_rounds
            SET display_name = ${displayName},
                total_strokes = ${totalStrokes},
                total_par = ${totalPar},
                score_vs_par = ${scoreVsPar},
                hole_scores = ${JSON.stringify(holeScores)}::jsonb,
                balance_version = ${balanceVersion},
                completed_at = NOW()
            WHERE id = ${String(existing[0].id)}
          `;
        } else {
          await sql`
            UPDATE discards_rounds
            SET display_name = ${displayName}
            WHERE id = ${String(existing[0].id)}
          `;
        }
        return NextResponse.json({ ok: true, id: String(existing[0].id), updated: true });
      }
    }

    await sql`
      INSERT INTO discards_rounds (
        id, user_id, guest_id, display_name, course_id, daily_date,
        total_strokes, total_par, score_vs_par, hole_scores, balance_version, completed_at
      )
      VALUES (
        ${roundId},
        ${session ? session.user.id : null},
        ${guestId},
        ${displayName},
        ${courseId},
        ${dailyDate},
        ${totalStrokes},
        ${totalPar},
        ${scoreVsPar},
        ${JSON.stringify(holeScores)}::jsonb,
        ${balanceVersion},
        NOW()
      )
      ON CONFLICT (id) DO NOTHING
    `;

    // Update guest's previous entries with latest display name
    if (!session && guestId) {
      await sql`
        UPDATE discards_rounds
        SET display_name = ${displayName}
        WHERE guest_id = ${guestId}
      `;
    }

    return NextResponse.json({ ok: true, id: roundId });
  } catch {
    return NextResponse.json({ error: "Could not submit score." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const sql = getSql();
  const ready = sql ? await ensureSchema() : false;
  if (!sql || !ready) {
    return NextResponse.json({ error: "Database not configured." }, { status: 503 });
  }

  const body = (await req.json().catch(() => null)) as {
    guestId?: unknown;
    displayName?: unknown;
  } | null;

  const guestId = sanitizeGuestId(body?.guestId);
  const displayName = sanitizeDisplayName(body?.displayName);
  if (!guestId || !displayName) {
    return NextResponse.json(
      { error: "Valid guestId and displayName (1–24 chars) are required." },
      { status: 400 },
    );
  }

  try {
    await sql`
      UPDATE discards_rounds
      SET display_name = ${displayName}
      WHERE guest_id = ${guestId} AND user_id IS NULL
    `;
    return NextResponse.json({ ok: true, displayName });
  } catch {
    return NextResponse.json({ error: "Could not update guest display name." }, { status: 500 });
  }
}
