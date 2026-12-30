import type { CourseId, HoleScoreEntry, MetaBadgeId, MetaProgress } from "./types";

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
      const best = Math.min(
        m.bestPinecrestVsPar ?? 99,
        m.bestDailyVsPar ?? 99,
      );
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
    roundsCompleted: 0,
    birdiesOrBetter: 0,
    aces: 0,
    cleanRounds: 0,
    dailyRoundsCompleted: 0,
    bestPinecrestVsPar: null,
    bestDailyVsPar: null,
    unlockedBadges: [],
  };
}

export function applyCompletedRoundToMeta(
  prev: MetaProgress,
  courseId: CourseId,
  holeScores: HoleScoreEntry[],
): { next: MetaProgress; newlyUnlocked: BadgeDefinition[] } {
  const birdiesInRound = holeScores.filter((h) => h.strokes < h.par).length;
  const acesInRound = holeScores.filter((h) => h.strokes === 1).length;
  const totalOb = holeScores.reduce((s, h) => s + h.obCount, 0);
  const totalStrokes = holeScores.reduce((s, h) => s + h.strokes, 0);
  const totalPar = holeScores.reduce((s, h) => s + h.par, 0);
  const vsPar = totalStrokes - totalPar;

  const next: MetaProgress = {
    roundsCompleted: prev.roundsCompleted + 1,
    birdiesOrBetter: prev.birdiesOrBetter + birdiesInRound,
    aces: prev.aces + acesInRound,
    cleanRounds: prev.cleanRounds + (totalOb === 0 ? 1 : 0),
    dailyRoundsCompleted: prev.dailyRoundsCompleted + (courseId === "daily-9" ? 1 : 0),
    bestPinecrestVsPar:
      courseId === "pinecrest-9"
        ? prev.bestPinecrestVsPar === null
          ? vsPar
          : Math.min(prev.bestPinecrestVsPar, vsPar)
        : prev.bestPinecrestVsPar,
    bestDailyVsPar:
      courseId === "daily-9"
        ? prev.bestDailyVsPar === null
          ? vsPar
          : Math.min(prev.bestDailyVsPar, vsPar)
        : prev.bestDailyVsPar,
    unlockedBadges: [...prev.unlockedBadges],
  };

  const newlyUnlocked: BadgeDefinition[] = [];
  for (const def of BADGE_DEFINITIONS) {
    if (!next.unlockedBadges.includes(def.id) && def.goalLabel(next).pct >= 100) {
      next.unlockedBadges.push(def.id);
      newlyUnlocked.push(def);
    }
  }

  return { next, newlyUnlocked };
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
