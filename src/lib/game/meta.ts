import {
  ALL_COURSE_IDS,
  computeUnlockedCourses,
  getBestCourseVsPar,
} from "./courses";
import {
  CURRENT_BALANCE_VERSION,
  type CourseId,
  type HoleScoreEntry,
  type MetaBadgeId,
  type MetaProgress,
  type SavedRoundSummary,
  type StandardCourseId,
} from "./types";

export type BadgeDefinition = {
  id: MetaBadgeId;
  title: string;
  description: string;
  goalLabel: (meta: MetaProgress) => { current: number; target: number; pct: number };
};

export const BADGE_DEFINITIONS: BadgeDefinition[] = [
  {
    id: "first_round",
    title: "Course Finisher",
    description: "Complete your first 9-hole round.",
    goalLabel: (m) => ({
      current: Math.min(1, m.roundsCompleted),
      target: 1,
      pct: m.roundsCompleted >= 1 ? 100 : 0,
    }),
  },
  {
    id: "first_birdie",
    title: "Birdie Hunter",
    description: "Score 3 total Birdies or better across rounds.",
    goalLabel: (m) => ({
      current: Math.min(3, m.birdiesOrBetter),
      target: 3,
      pct: Math.min(100, Math.round((m.birdiesOrBetter / 3) * 100)),
    }),
  },
  {
    id: "clean_sheet",
    title: "Clean Sheet",
    description: "Finish a full 9-hole round with zero OB penalties.",
    goalLabel: (m) => ({
      current: Math.min(1, m.cleanRounds),
      target: 1,
      pct: m.cleanRounds >= 1 ? 100 : 0,
    }),
  },
  {
    id: "under_par",
    title: "Under Par",
    description: "Finish a 9-hole round at -1 or better.",
    goalLabel: (m) => {
      const allBests = ALL_COURSE_IDS.map((id) => getBestCourseVsPar(m, id)).filter(
        (v): v is number => v !== null,
      );
      const best = allBests.length > 0 ? Math.min(...allBests) : 99;
      if (best <= -1) return { current: 1, target: 1, pct: 100 };
      const pct = best <= 4 ? Math.max(20, (5 - best) * 16) : 10;
      return { current: 0, target: 1, pct };
    },
  },
  {
    id: "daily_challenger",
    title: "Daily Competitor",
    description: "Complete 3 Daily 9 seeded challenges.",
    goalLabel: (m) => ({
      current: Math.min(3, m.dailyRoundsCompleted),
      target: 3,
      pct: Math.min(100, Math.round((m.dailyRoundsCompleted / 3) * 100)),
    }),
  },
  {
    id: "pinecrest_master",
    title: "Pinecrest Master",
    description: "Shoot -3 or better on Pinecrest 9.",
    goalLabel: (m) => {
      const best = m.bestPinecrestVsPar;
      if (best !== null && best <= -3) return { current: 1, target: 1, pct: 100 };
      const pct = best !== null && best <= 2 ? Math.max(15, (3 - best) * 15) : 5;
      return { current: 0, target: 1, pct };
    },
  },
  {
    id: "ace_club",
    title: "Ace Club",
    description: "Sink a hole-in-one directly into the chains.",
    goalLabel: (m) => ({
      current: Math.min(1, m.aces),
      target: 1,
      pct: m.aces >= 1 ? 100 : 0,
    }),
  },
];

export function createEmptyMeta(): MetaProgress {
  return {
    balanceVersion: CURRENT_BALANCE_VERSION,
    roundsCompleted: 0,
    birdiesOrBetter: 0,
    aces: 0,
    cleanRounds: 0,
    dailyRoundsCompleted: 0,
    bestPinecrestVsPar: null,
    bestDailyVsPar: null,
    bestCourseVsPar: {},
    bestCourseStrokes: {},
    unlockedCourses: ["pinecrest-9"],
    unlockedBadges: [],
  };
}

export function normalizeMeta(raw: Partial<MetaProgress> | null | undefined): MetaProgress {
  const base = createEmptyMeta();
  if (!raw || raw.balanceVersion !== CURRENT_BALANCE_VERSION) return base;
  const bestCourseVsPar: Partial<Record<CourseId, number>> = { ...(raw.bestCourseVsPar ?? {}) };
  if (typeof raw.bestPinecrestVsPar === "number") {
    const cur = bestCourseVsPar["pinecrest-9"];
    bestCourseVsPar["pinecrest-9"] =
      typeof cur === "number" ? Math.min(cur, raw.bestPinecrestVsPar) : raw.bestPinecrestVsPar;
  }
  if (typeof raw.bestDailyVsPar === "number") {
    const cur = bestCourseVsPar["daily-9"];
    bestCourseVsPar["daily-9"] =
      typeof cur === "number" ? Math.min(cur, raw.bestDailyVsPar) : raw.bestDailyVsPar;
  }

  const normalized: MetaProgress = {
    ...base,
    ...raw,
    balanceVersion: CURRENT_BALANCE_VERSION,
    bestPinecrestVsPar: bestCourseVsPar["pinecrest-9"] ?? raw.bestPinecrestVsPar ?? null,
    bestDailyVsPar: bestCourseVsPar["daily-9"] ?? raw.bestDailyVsPar ?? null,
    bestCourseVsPar,
    bestCourseStrokes: { ...(raw.bestCourseStrokes ?? {}) },
    unlockedCourses: Array.isArray(raw.unlockedCourses)
      ? Array.from(new Set<StandardCourseId>(["pinecrest-9", ...raw.unlockedCourses]))
      : ["pinecrest-9"],
    unlockedBadges: Array.isArray(raw.unlockedBadges) ? Array.from(new Set(raw.unlockedBadges)) : [],
  };

  normalized.unlockedCourses = computeUnlockedCourses(normalized);
  return normalized;
}

export function mergeMetaProgress(
  localRaw: MetaProgress,
  cloudRaw: MetaProgress | null | undefined,
): MetaProgress {
  const local = normalizeMeta(localRaw);
  if (!cloudRaw) return local;
  const cloud = normalizeMeta(cloudRaw);

  const bestCourseVsPar: Partial<Record<CourseId, number>> = {};
  const bestCourseStrokes: Partial<Record<CourseId, number>> = {};
  for (const id of ALL_COURSE_IDS) {
    const lv = local.bestCourseVsPar?.[id];
    const cv = cloud.bestCourseVsPar?.[id];
    if (typeof lv === "number" && typeof cv === "number") {
      bestCourseVsPar[id] = Math.min(lv, cv);
    } else if (typeof lv === "number") {
      bestCourseVsPar[id] = lv;
    } else if (typeof cv === "number") {
      bestCourseVsPar[id] = cv;
    }

    const ls = local.bestCourseStrokes?.[id];
    const cs = cloud.bestCourseStrokes?.[id];
    if (typeof ls === "number" && typeof cs === "number") {
      bestCourseStrokes[id] = Math.min(ls, cs);
    } else if (typeof ls === "number") {
      bestCourseStrokes[id] = ls;
    } else if (typeof cs === "number") {
      bestCourseStrokes[id] = cs;
    }
  }

  const merged: MetaProgress = {
    balanceVersion: CURRENT_BALANCE_VERSION,
    roundsCompleted: Math.max(local.roundsCompleted, cloud.roundsCompleted),
    birdiesOrBetter: Math.max(local.birdiesOrBetter, cloud.birdiesOrBetter),
    aces: Math.max(local.aces, cloud.aces),
    cleanRounds: Math.max(local.cleanRounds, cloud.cleanRounds),
    dailyRoundsCompleted: Math.max(local.dailyRoundsCompleted, cloud.dailyRoundsCompleted),
    bestPinecrestVsPar: bestCourseVsPar["pinecrest-9"] ?? null,
    bestDailyVsPar: bestCourseVsPar["daily-9"] ?? null,
    bestCourseVsPar,
    bestCourseStrokes,
    unlockedCourses: Array.from(
      new Set<StandardCourseId>([
        "pinecrest-9",
        ...(local.unlockedCourses ?? []),
        ...(cloud.unlockedCourses ?? []),
      ]),
    ),
    unlockedBadges: Array.from(new Set([...local.unlockedBadges, ...cloud.unlockedBadges])),
  };

  merged.unlockedCourses = computeUnlockedCourses(merged);
  return merged;
}

export function getTodaysBestDailyRound(
  history: SavedRoundSummary[],
  localDateKey: string,
): SavedRoundSummary | null {
  let best: SavedRoundSummary | null = null;
  for (const round of history) {
    if (
      !round ||
      round.courseId !== "daily-9" ||
      round.dailyDate !== localDateKey ||
      round.balanceVersion !== CURRENT_BALANCE_VERSION
    ) {
      continue;
    }
    if (
      !best ||
      round.totalStrokes < best.totalStrokes ||
      (round.totalStrokes === best.totalStrokes && round.scoreVsPar < best.scoreVsPar)
    ) {
      best = round;
    }
  }
  return best;
}

export function mergeRoundHistory(
  local: SavedRoundSummary[],
  cloud: SavedRoundSummary[],
): SavedRoundSummary[] {
  const byId = new Map<string, SavedRoundSummary>();
  for (const item of [...cloud, ...local]) {
    if (!item || !item.id) continue;
    if (!byId.has(item.id)) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime())
    .slice(0, 40);
}

export function applyCompletedRoundToMeta(
  prevRaw: MetaProgress,
  courseId: CourseId,
  holeScores: HoleScoreEntry[],
): {
  next: MetaProgress;
  newlyUnlocked: BadgeDefinition[];
  newlyUnlockedCourses: StandardCourseId[];
} {
  const prev = normalizeMeta(prevRaw);
  const prevUnlockedSet = new Set<StandardCourseId>(computeUnlockedCourses(prev));

  const birdiesInRound = holeScores.filter((h) => h.strokes < h.par).length;
  const acesInRound = holeScores.filter((h) => h.strokes === 1).length;
  const totalOb = holeScores.reduce((s, h) => s + h.obCount, 0);
  const totalStrokes = holeScores.reduce((s, h) => s + h.strokes, 0);
  const totalPar = holeScores.reduce((s, h) => s + h.par, 0);
  const vsPar = totalStrokes - totalPar;

  const nextBestVsPar: Partial<Record<CourseId, number>> = { ...(prev.bestCourseVsPar ?? {}) };
  const prevCourseVsPar = nextBestVsPar[courseId];
  nextBestVsPar[courseId] =
    typeof prevCourseVsPar === "number" ? Math.min(prevCourseVsPar, vsPar) : vsPar;

  const nextBestStrokes: Partial<Record<CourseId, number>> = { ...(prev.bestCourseStrokes ?? {}) };
  const prevCourseStrokes = nextBestStrokes[courseId];
  nextBestStrokes[courseId] =
    typeof prevCourseStrokes === "number"
      ? Math.min(prevCourseStrokes, totalStrokes)
      : totalStrokes;

  const next: MetaProgress = {
    balanceVersion: CURRENT_BALANCE_VERSION,
    roundsCompleted: prev.roundsCompleted + 1,
    birdiesOrBetter: prev.birdiesOrBetter + birdiesInRound,
    aces: prev.aces + acesInRound,
    cleanRounds: prev.cleanRounds + (totalOb === 0 ? 1 : 0),
    dailyRoundsCompleted: prev.dailyRoundsCompleted + (courseId === "daily-9" ? 1 : 0),
    bestPinecrestVsPar: nextBestVsPar["pinecrest-9"] ?? prev.bestPinecrestVsPar,
    bestDailyVsPar: nextBestVsPar["daily-9"] ?? prev.bestDailyVsPar,
    bestCourseVsPar: nextBestVsPar,
    bestCourseStrokes: nextBestStrokes,
    unlockedCourses: [...(prev.unlockedCourses ?? ["pinecrest-9"])],
    unlockedBadges: [...prev.unlockedBadges],
  };

  const nextUnlocked = computeUnlockedCourses(next);
  next.unlockedCourses = nextUnlocked;
  const newlyUnlockedCourses = nextUnlocked.filter((id) => !prevUnlockedSet.has(id));

  const newlyUnlocked: BadgeDefinition[] = [];
  for (const def of BADGE_DEFINITIONS) {
    if (!next.unlockedBadges.includes(def.id) && def.goalLabel(next).pct >= 100) {
      next.unlockedBadges.push(def.id);
      newlyUnlocked.push(def);
    }
  }

  return { next, newlyUnlocked, newlyUnlockedCourses };
}

export function reconcileMetaWithHistory(
  metaRaw: MetaProgress,
  history: SavedRoundSummary[],
): MetaProgress {
  const base = normalizeMeta(metaRaw);
  const currentRounds = history.filter(
    (item) => item && item.balanceVersion === CURRENT_BALANCE_VERSION,
  );
  if (currentRounds.length === 0) return base;

  let rebuilt = createEmptyMeta();
  for (const round of currentRounds) {
    const holes = Array.isArray(round.holeScores) ? round.holeScores : [];
    const { next } = applyCompletedRoundToMeta(rebuilt, round.courseId, holes);
    // Preserve exact summary totals even if holeScores were omitted
    if (holes.length === 0) {
      const prevVs = next.bestCourseVsPar?.[round.courseId];
      next.bestCourseVsPar = {
        ...(next.bestCourseVsPar ?? {}),
        [round.courseId]:
          typeof prevVs === "number" ? Math.min(prevVs, round.scoreVsPar) : round.scoreVsPar,
      };
      const prevSt = next.bestCourseStrokes?.[round.courseId];
      next.bestCourseStrokes = {
        ...(next.bestCourseStrokes ?? {}),
        [round.courseId]:
          typeof prevSt === "number" ? Math.min(prevSt, round.totalStrokes) : round.totalStrokes,
      };
      next.unlockedCourses = computeUnlockedCourses(next);
    }
    rebuilt = next;
  }

  return mergeMetaProgress(base, rebuilt);
}

export function getClosestUpcomingMilestone(
  meta: MetaProgress,
): { badge: BadgeDefinition; pct: number; current: number; target: number } | null {
  const locked = BADGE_DEFINITIONS.filter((b) => !meta.unlockedBadges.includes(b.id));
  if (locked.length === 0) return null;
  let best = locked[0];
  let bestGoal = best.goalLabel(meta);
  for (const candidate of locked.slice(1)) {
    const g = candidate.goalLabel(meta);
    if (g.pct > bestGoal.pct) {
      best = candidate;
      bestGoal = g;
    }
  }
  return { badge: best, pct: bestGoal.pct, current: bestGoal.current, target: bestGoal.target };
}

export function buildShareableGrid(
  courseName: string,
  dailyDate: string | undefined,
  holeScores: HoleScoreEntry[],
): string {
  const totalStrokes = holeScores.reduce((s, h) => s + h.strokes, 0);
  const totalPar = holeScores.reduce((s, h) => s + h.par, 0);
  const diff = totalStrokes - totalPar;
  const diffStr = diff === 0 ? "E" : diff > 0 ? `+${diff}` : `${diff}`;
  const blocks = holeScores
    .map((h) => {
      const d = h.strokes - h.par;
      if (h.strokes === 1 || d <= -2) return "★";
      if (d === -1) return "●";
      if (d === 0) return "▪";
      if (d === 1) return "▲";
      return "✖";
    })
    .join(" ");
  const title = dailyDate ? `Discards Daily 9 (${dailyDate})` : `Discards · ${courseName}`;
  return `${title}\nScore: ${totalStrokes} (${diffStr})\n${blocks}`;
}
