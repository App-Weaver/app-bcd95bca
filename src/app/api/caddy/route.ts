import { NextRequest, NextResponse } from "next/server";
import { runAppAi } from "@/lib/app-ai";

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as {
    holeName?: unknown;
    holeNumber?: unknown;
    par?: unknown;
    distanceToBasketFt?: unknown;
    surface?: unknown;
    windMph?: unknown;
    windDir?: unknown;
    hand?: unknown;
    effects?: unknown;
  } | null;

  if (!body) {
    return NextResponse.json({ ok: false, message: "Invalid caddy request." }, { status: 400 });
  }

  const holeNum = Number(body.holeNumber) || 1;
  const holeName = typeof body.holeName === "string" ? body.holeName.slice(0, 60) : "Hole";
  const par = Number(body.par) || 3;
  const distFt = Number(body.distanceToBasketFt) || 250;
  const surface = typeof body.surface === "string" ? body.surface.slice(0, 20) : "fairway";
  const windMph = Number(body.windMph) || 0;
  const windDir = typeof body.windDir === "string" ? body.windDir.slice(0, 8) : "N";
  const handList = Array.isArray(body.hand)
    ? body.hand
        .slice(0, 5)
        .map((c) => String(c).slice(0, 60))
        .join("; ")
    : "";
  const effectList = Array.isArray(body.effects)
    ? body.effects
        .slice(0, 3)
        .map((e) => String(e).slice(0, 50))
        .join("; ")
    : "None";

  const input = [
    `Hole ${holeNum} (${holeName}), Par ${par}.`,
    `Lie: ${surface}, ${Math.round(distFt)} ft to basket.`,
    `Wind: ${Math.round(windMph)} mph blowing ${windDir}.`,
    `Hand: ${handList}.`,
    `Effect cards available: ${effectList}.`,
  ].join("\n");

  const result = await runAppAi({
    operation: "summarize",
    input: input.slice(0, 2000),
    instructions:
      "You are a concise disc golf caddy. Recommend one disc card and optional effect card from the hand, plus a quick aim/wind tip, in at most 2 short plain-text sentences.",
    maxOutputTokens: 110,
  });

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, code: result.code, message: result.message },
      { status: result.status },
    );
  }

  return NextResponse.json({ ok: true, tip: result.output.trim() });
}
