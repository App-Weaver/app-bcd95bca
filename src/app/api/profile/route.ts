import { NextRequest, NextResponse } from "next/server";
import { getServerSession, getSessionUserIds } from "@/lib/auth/server";
import { getSql } from "@/lib/db";
import { ensureSchema, sanitizeDisplayName } from "@/lib/schema";

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ signedIn: false, displayName: null });
  }

  const fallbackName =
    sanitizeDisplayName(session.user.name) ||
    sanitizeDisplayName(session.user.email?.split("@")[0]) ||
    "Player";

  const sql = getSql();
  const ready = sql ? await ensureSchema() : false;
  if (!sql || !ready) {
    return NextResponse.json({
      signedIn: true,
      userId: session.user.id,
      email: session.user.email,
      displayName: fallbackName,
      dbConfigured: false,
    });
  }

  const userIds = getSessionUserIds(session);
  try {
    const rows = await sql`
      SELECT display_name
      FROM discards_profiles
      WHERE user_id = ANY(${userIds})
      ORDER BY updated_at DESC
      LIMIT 1
    `;
    const customName =
      rows[0] && typeof rows[0].display_name === "string"
        ? rows[0].display_name
        : fallbackName;

    return NextResponse.json({
      signedIn: true,
      userId: session.user.id,
      email: session.user.email,
      displayName: customName,
      dbConfigured: true,
    });
  } catch {
    return NextResponse.json({
      signedIn: true,
      userId: session.user.id,
      email: session.user.email,
      displayName: fallbackName,
      dbConfigured: true,
    });
  }
}

export async function PUT(req: NextRequest) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in to update your display name." }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as { displayName?: unknown } | null;
  const displayName = sanitizeDisplayName(body?.displayName);
  if (!displayName) {
    return NextResponse.json(
      { error: "Display name must be 1–24 characters." },
      { status: 400 },
    );
  }

  const sql = getSql();
  const ready = sql ? await ensureSchema() : false;
  if (!sql || !ready) {
    return NextResponse.json(
      { error: "Database is not configured yet." },
      { status: 503 },
    );
  }

  const userIds = getSessionUserIds(session);
  try {
    await sql`
      INSERT INTO discards_profiles (user_id, display_name, updated_at)
      VALUES (${session.user.id}, ${displayName}, NOW())
      ON CONFLICT (user_id)
      DO UPDATE SET display_name = EXCLUDED.display_name, updated_at = NOW()
    `;
    // Reflect the updated display name on existing leaderboard entries
    await sql`
      UPDATE discards_rounds
      SET display_name = ${displayName}
      WHERE user_id = ANY(${userIds})
    `;
    return NextResponse.json({ ok: true, displayName });
  } catch {
    return NextResponse.json(
      { error: "Could not save display name right now." },
      { status: 500 },
    );
  }
}
