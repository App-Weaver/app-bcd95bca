"use client";

import Link from "next/link";
import {
  Calendar,
  CheckCircle2,
  Compass,
  Flame,
  Lock,
  LogIn,
  Mountain,
  Play,
  Sparkles,
  Trees,
  Trophy,
  Waves,
  Wind,
} from "lucide-react";
import {
  getBestCourseStrokes,
  getBestCourseVsPar,
  getCourseName,
  getCourseTotalPar,
  getCourseUnlockStatus,
  STANDARD_COURSES,
} from "@/lib/game/courses";
import { formatScoreVsPar } from "@/lib/game/physics";
import type {
  CourseDefinition,
  CourseDifficulty,
  CourseId,
  MetaProgress,
  RoundState,
  StandardCourseId,
} from "@/lib/game/types";

type CourseSelectScreenProps = {
  meta: MetaProgress;
  localDateKey: string;
  resumableRound: RoundState | null;
  newlyUnlockedCourses: StandardCourseId[];
  signedIn: boolean;
  userEmail: string | null;
  onStartCourse: (courseId: CourseId) => void;
  onResumeRound: () => void;
  onDismissResumable: () => void;
  onOpenClubhouse: () => void;
};

function DifficultyBadge({ difficulty }: { difficulty: CourseDifficulty }) {
  const styles: Record<CourseDifficulty, string> = {
    Friendly: "border-emerald-400/40 bg-emerald-500/15 text-emerald-200",
    Standard: "border-sky-400/40 bg-sky-500/15 text-sky-200",
    Challenging: "border-amber-400/45 bg-amber-500/15 text-amber-200",
    Tough: "border-orange-400/45 bg-orange-500/15 text-orange-200",
    Pro: "border-rose-400/50 bg-rose-500/20 text-rose-200",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold tracking-wide uppercase ${styles[difficulty]}`}
    >
      <Flame className="h-3 w-3" aria-hidden="true" />
      {difficulty}
    </span>
  );
}

function CourseThemeIcon({ courseId }: { courseId: StandardCourseId }) {
  switch (courseId) {
    case "pinecrest-9":
      return <Trees className="h-4 w-4 text-emerald-300" aria-hidden="true" />;
    case "meadowbrook-9":
      return <Compass className="h-4 w-4 text-lime-300" aria-hidden="true" />;
    case "whispering-woods-9":
      return <Trees className="h-4 w-4 text-teal-300" aria-hidden="true" />;
    case "saltwind-bluffs-9":
      return <Waves className="h-4 w-4 text-sky-300" aria-hidden="true" />;
    case "granite-peak-9":
      return <Mountain className="h-4 w-4 text-amber-300" aria-hidden="true" />;
  }
}

function CourseCard({
  course,
  meta,
  isNewlyUnlocked,
  onSelect,
}: {
  course: CourseDefinition;
  meta: MetaProgress;
  isNewlyUnlocked: boolean;
  onSelect: (courseId: StandardCourseId) => void;
}) {
  const courseId = course.id as StandardCourseId;
  const status = getCourseUnlockStatus(courseId, meta);
  const totalPar = getCourseTotalPar(course);
  const avgWind = Math.round(
    course.holes.reduce((sum, h) => sum + h.baseWind.speedMph, 0) / course.holes.length,
  );

  return (
    <div
      className={`relative flex flex-col justify-between rounded-2xl border p-4 transition duration-150 ${
        status.unlocked
          ? isNewlyUnlocked
            ? "border-amber-300 bg-slate-900/95 shadow-[0_0_0_2px_rgba(251,191,36,0.35),0_12px_28px_rgba(2,6,23,0.45)]"
            : "border-emerald-400/35 bg-slate-900/90 shadow-lg hover:border-emerald-300/70"
          : "border-white/15 bg-slate-950/75 opacity-90"
      }`}
    >
      <div>
        {/* Top row: Icon, Name, Status badges */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                status.unlocked
                  ? "border-white/15 bg-white/10"
                  : "border-white/10 bg-slate-900 text-slate-400"
              }`}
            >
              {status.unlocked ? (
                <CourseThemeIcon courseId={courseId} />
              ) : (
                <Lock className="h-4 w-4 text-slate-400" aria-hidden="true" />
              )}
            </span>
            <div>
              <h3 className="text-sm font-black text-white sm:text-base">{course.name}</h3>
              <p className="text-[11px] font-semibold text-emerald-200/85">{course.theme}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {isNewlyUnlocked && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-400 px-2 py-0.5 text-[10px] font-black tracking-wide uppercase text-slate-950">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Unlocked!
              </span>
            )}
            <DifficultyBadge difficulty={course.difficulty} />
          </div>
        </div>

        {/* Course specs row */}
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] font-bold text-slate-200">
          <span className="rounded-lg bg-white/10 px-2 py-0.5">
            {course.holes.length} Holes
          </span>
          <span className="rounded-lg bg-white/10 px-2 py-0.5">Par {totalPar}</span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-0.5 text-sky-200">
            <Wind className="h-3 w-3" aria-hidden="true" />
            ~{avgWind} mph
          </span>
          {status.parMet && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/20 px-2 py-0.5 text-emerald-200">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              Par Met
            </span>
          )}
        </div>

        <p className="mt-2.5 text-xs leading-relaxed text-slate-300">{course.description}</p>
      </div>

      {/* Footer: Best score + Play button OR Lock Requirement */}
      <div className="mt-4 border-t border-white/10 pt-3">
        {status.unlocked ? (
          <div className="flex items-center justify-between gap-3">
            <div className="text-xs">
              <span className="block text-[10px] font-bold tracking-wider uppercase text-slate-400">
                Best Score
              </span>
              {status.bestVsPar !== null && status.bestStrokes !== null ? (
                <span className="font-black text-amber-300">
                  {status.bestStrokes} ({formatScoreVsPar(status.bestVsPar)})
                </span>
              ) : (
                <span className="font-semibold text-slate-400">No rounds yet</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => onSelect(courseId)}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-xs font-black text-slate-950 shadow-md transition hover:bg-emerald-400 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 focus-visible:outline-none"
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              Tee Off
            </button>
          </div>
        ) : (
          <div className="flex items-start gap-2 rounded-xl border border-amber-300/25 bg-slate-900/90 px-3 py-2.5 text-xs">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="text-[10px] font-extrabold tracking-wider uppercase text-amber-300">
                  Locked Course
                </span>
                {status.progressText && (
                  <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-200">
                    {status.progressText}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[11px] font-semibold text-slate-200">
                {status.requirementText}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function CourseSelectScreen({
  meta,
  localDateKey,
  resumableRound,
  newlyUnlockedCourses,
  signedIn,
  userEmail,
  onStartCourse,
  onResumeRound,
  onDismissResumable,
  onOpenClubhouse,
}: CourseSelectScreenProps) {
  const dailyBestVsPar = getBestCourseVsPar(meta, "daily-9");
  const dailyBestStrokes = getBestCourseStrokes(meta, "daily-9");

  const resumableStrokes = resumableRound
    ? resumableRound.holeScores.reduce((s, h) => s + h.strokes, 0)
    : 0;
  const resumablePar = resumableRound
    ? resumableRound.holeScores.reduce((s, h) => s + h.par, 0)
    : 0;

  return (
    <div className="min-h-[100dvh] w-full overflow-y-auto bg-gradient-to-b from-emerald-950 via-slate-950 to-slate-950 text-white">
      <div className="mx-auto max-w-4xl px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-10 sm:px-6 sm:pt-6">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-2 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400 text-base font-black text-emerald-950 shadow-md">
              D
            </span>
            <div>
              <h1 className="text-lg font-black tracking-tight text-white sm:text-xl">Discards</h1>
              <p className="text-[11px] font-semibold text-emerald-200/80">
                Choose a 9-hole course · Shoot par or better to unlock new routes
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenClubhouse}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-extrabold text-white transition hover:bg-white/15 active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
            >
              <Trophy className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              Clubhouse
            </button>
            {!signedIn ? (
              <Link
                href="/auth"
                className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-3 text-xs font-extrabold text-emerald-200 transition hover:bg-emerald-500/30 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                Sign in to Sync
              </Link>
            ) : (
              <span className="hidden rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-[11px] font-semibold text-emerald-200 sm:inline-flex">
                Synced · {userEmail}
              </span>
            )}
          </div>
        </header>

        {/* Newly Unlocked Courses Announcement */}
        {newlyUnlockedCourses.length > 0 && (
          <div
            role="status"
            aria-live="polite"
            className="mb-4 flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-400/15 px-4 py-3 text-xs text-amber-100 shadow-lg animate-notice-in"
          >
            <Sparkles className="h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
            <div>
              <div className="font-black text-amber-200">
                New {newlyUnlockedCourses.length === 1 ? "Course" : "Courses"} Unlocked!
              </div>
              <p className="mt-0.5 text-amber-100/90">
                {newlyUnlockedCourses.map((id) => STANDARD_COURSES[id].name).join(" and ")} now
                available to play.
              </p>
            </div>
          </div>
        )}

        {/* Resume Unfinished Round Card */}
        {resumableRound && (
          <section
            aria-label="Resume unfinished round"
            className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/60 bg-amber-100 px-4 py-3 text-amber-950 shadow-lg"
          >
            <div>
              <div className="text-[10px] font-extrabold tracking-wider uppercase text-amber-800">
                Unfinished Round Saved
              </div>
              <div className="text-sm font-black">
                {getCourseName(resumableRound.courseId, resumableRound.dailyDate)} · Hole{" "}
                {resumableRound.holeIndex + 1} of 9
              </div>
              <div className="text-xs font-semibold text-amber-900">
                Current score:{" "}
                {resumableRound.holeScores.length > 0
                  ? formatScoreVsPar(resumableStrokes - resumablePar)
                  : "Even (E)"}
                {resumableRound.holeStrokes > 0
                  ? ` · ${resumableRound.holeStrokes} throw${resumableRound.holeStrokes === 1 ? "" : "s"} on Hole ${resumableRound.holeIndex + 1}`
                  : ""}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onResumeRound}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-amber-900 px-4 text-xs font-black text-white shadow-sm transition hover:bg-amber-950 active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-700 focus-visible:outline-none"
              >
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                Resume Round
              </button>
              <button
                type="button"
                onClick={onDismissResumable}
                className="min-h-[44px] rounded-xl px-3 text-xs font-bold text-amber-900 hover:bg-amber-200/70 focus-visible:ring-2 focus-visible:ring-amber-700 focus-visible:outline-none"
              >
                Discard
              </button>
            </div>
          </section>
        )}

        {/* Branching Course Progression */}
        <div className="space-y-4">
          {/* Tier 1: Original Course */}
          <section aria-label="Starting course">
            <div className="mb-2 flex items-center gap-2 text-[11px] font-extrabold tracking-wider uppercase text-emerald-300">
              <span>1. Starting Course</span>
              <span className="h-px flex-1 bg-white/10" />
            </div>
            <CourseCard
              course={STANDARD_COURSES["pinecrest-9"]}
              meta={meta}
              isNewlyUnlocked={newlyUnlockedCourses.includes("pinecrest-9")}
              onSelect={onStartCourse}
            />
          </section>

          {/* Tier 2: Branching Path (2 courses open together) */}
          <section aria-label="Branching courses">
            <div className="mb-2 flex items-center gap-2 text-[11px] font-extrabold tracking-wider uppercase text-emerald-300">
              <span>2. Choose Your Route (Unlocks Together)</span>
              <span className="h-px flex-1 bg-white/10" />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <CourseCard
                course={STANDARD_COURSES["meadowbrook-9"]}
                meta={meta}
                isNewlyUnlocked={newlyUnlockedCourses.includes("meadowbrook-9")}
                onSelect={onStartCourse}
              />
              <CourseCard
                course={STANDARD_COURSES["whispering-woods-9"]}
                meta={meta}
                isNewlyUnlocked={newlyUnlockedCourses.includes("whispering-woods-9")}
                onSelect={onStartCourse}
              />
            </div>
          </section>

          {/* Tier 3: Coastal Course */}
          <section aria-label="Coastal course">
            <div className="mb-2 flex items-center gap-2 text-[11px] font-extrabold tracking-wider uppercase text-emerald-300">
              <span>3. Coastal Challenge</span>
              <span className="h-px flex-1 bg-white/10" />
            </div>
            <CourseCard
              course={STANDARD_COURSES["saltwind-bluffs-9"]}
              meta={meta}
              isNewlyUnlocked={newlyUnlockedCourses.includes("saltwind-bluffs-9")}
              onSelect={onStartCourse}
            />
          </section>

          {/* Tier 4: Championship Finale */}
          <section aria-label="Championship course">
            <div className="mb-2 flex items-center gap-2 text-[11px] font-extrabold tracking-wider uppercase text-amber-300">
              <span>4. Championship Course</span>
              <span className="h-px flex-1 bg-white/10" />
            </div>
            <CourseCard
              course={STANDARD_COURSES["granite-peak-9"]}
              meta={meta}
              isNewlyUnlocked={newlyUnlockedCourses.includes("granite-peak-9")}
              onSelect={onStartCourse}
            />
          </section>

          {/* Daily 9 Seeded Challenge */}
          <section aria-label="Daily 9 challenge" className="pt-2">
            <div className="mb-2 flex items-center gap-2 text-[11px] font-extrabold tracking-wider uppercase text-sky-300">
              <span>Daily Seeded Challenge</span>
              <span className="h-px flex-1 bg-white/10" />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/35 bg-slate-900/90 p-4 shadow-lg">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-300/40 bg-amber-400/15 text-amber-300">
                  <Calendar className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-sm font-black text-white">Daily 9 · {localDateKey}</h3>
                  <p className="mt-0.5 text-xs text-slate-300">
                    9 holes · Par 33 · Same deck and effects, fresh seeded hole order and winds each
                    day.
                  </p>
                  <p className="mt-1 text-[11px] font-bold text-amber-200">
                    {dailyBestVsPar !== null && dailyBestStrokes !== null
                      ? `Best Daily 9: ${dailyBestStrokes} (${formatScoreVsPar(dailyBestVsPar)})`
                      : "No Daily 9 completed yet"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onStartCourse("daily-9")}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-4 text-xs font-black text-slate-950 shadow-md transition hover:bg-amber-300 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-amber-200 focus-visible:outline-none"
              >
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                Play Daily 9
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
