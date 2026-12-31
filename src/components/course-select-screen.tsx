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
  Snowflake,
  Sparkles,
  Trees,
  Trophy,
  Waves,
  Wind,
} from "lucide-react";
import {
  getBestCourseStrokes,
  getBestCourseVsPar,
  getCourse,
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
    Beginner: "bg-[#A7B57E] text-[#1F352B]",
    Easy: "bg-[#7AA1AD] text-[#1F352B]",
    Standard: "bg-[#D8A24A] text-[#2B2A24]",
    Challenging: "bg-[#C9683A] text-[#F4EFE1]",
  };
  return (
    <span
      className={`wpa-display inline-flex items-center gap-1 rounded-[4px] border border-[#2B2A24] px-2 py-0.5 text-[10px] font-bold ${styles[difficulty]}`}
    >
      <Flame className="h-3 w-3" aria-hidden="true" />
      {difficulty}
    </span>
  );
}

function CourseThemeIcon({ courseId }: { courseId: StandardCourseId }) {
  switch (courseId) {
    case "pinecrest-9":
      return <Trees className="h-4 w-4 text-[#345641]" aria-hidden="true" />;
    case "meadowbrook-9":
      return <Compass className="h-4 w-4 text-[#4E7454]" aria-hidden="true" />;
    case "whispering-woods-9":
      return <Trees className="h-4 w-4 text-[#1F352B]" aria-hidden="true" />;
    case "saltwind-bluffs-9":
      return <Waves className="h-4 w-4 text-[#4F7B8A]" aria-hidden="true" />;
    case "granite-peak-9":
      return <Mountain className="h-4 w-4 text-[#B24C2B]" aria-hidden="true" />;
    case "redwood-canyon-9":
      return <Trees className="h-4 w-4 text-[#C9683A]" aria-hidden="true" />;
    case "serpent-river-9":
      return <Waves className="h-4 w-4 text-[#4F7B8A]" aria-hidden="true" />;
    case "mountain-9":
      return <Mountain className="h-4 w-4 text-[#B24C2B]" aria-hidden="true" />;
    case "prairie-9":
      return <Wind className="h-4 w-4 text-[#8A7534]" aria-hidden="true" />;
    case "snow-9":
      return <Snowflake className="h-4 w-4 text-[#2A6B84]" aria-hidden="true" />;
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
      className={`relative flex flex-col justify-between rounded-[6px] border-2 border-[#2B2A24] p-4 transition duration-150 ${
        status.unlocked
          ? isNewlyUnlocked
            ? "bg-[#F4EFE1] text-[#2B2A24] shadow-[4px_4px_0_#D8A24A] ring-2 ring-[#D8A24A]"
            : "bg-[#F4EFE1] text-[#2B2A24] shadow-[3px_3px_0_#2B2A24] hover:-translate-y-0.5 hover:shadow-[4px_4px_0_#2B2A24]"
          : "bg-[#E6DEC8] text-[#2B2A24] opacity-95 shadow-[2px_2px_0_#2B2A24]"
      }`}
    >
      <div>
        {/* Top row: Icon, Name, Status badges */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[5px] border-[1.5px] border-[#2B2A24] ${
                status.unlocked ? "bg-[#E6DEC8]" : "bg-[#D5C5A3] text-[#2B2A24]"
              }`}
            >
              {status.unlocked ? (
                <CourseThemeIcon courseId={courseId} />
              ) : (
                <Lock className="h-4 w-4 text-[#2B2A24]" aria-hidden="true" />
              )}
            </span>
            <div>
              <h3 className="wpa-display text-base font-bold text-[#1F352B] sm:text-lg">
                {course.name}
              </h3>
              <p className="text-[11px] font-bold text-[#4E7454]">{course.theme}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {isNewlyUnlocked && (
              <span className="wpa-display inline-flex items-center gap-1 rounded-[4px] border border-[#2B2A24] bg-[#D8A24A] px-2 py-0.5 text-[10px] font-bold text-[#2B2A24]">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Unlocked!
              </span>
            )}
            <DifficultyBadge difficulty={course.difficulty} />
          </div>
        </div>

        {/* Course specs row */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold text-[#2B2A24]">
          <span className="tabular-nums rounded-[4px] border border-[#2B2A24]/40 bg-[#E6DEC8] px-2 py-0.5">
            {course.holes.length} Holes
          </span>
          <span className="tabular-nums rounded-[4px] border border-[#2B2A24]/40 bg-[#E6DEC8] px-2 py-0.5">
            Par {totalPar}
          </span>
          <span className="tabular-nums inline-flex items-center gap-1 rounded-[4px] border border-[#2B2A24]/40 bg-[#E6DEC8] px-2 py-0.5 text-[#4F7B8A]">
            <Wind className="h-3 w-3" aria-hidden="true" />
            ~{avgWind} mph
          </span>
          {status.parMet && (
            <span className="wpa-display inline-flex items-center gap-1 rounded-[4px] border border-[#2B2A24] bg-[#A7B57E] px-2 py-0.5 text-[10px] font-bold text-[#1F352B]">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              Par Met
            </span>
          )}
        </div>

        <p className="mt-2.5 text-xs leading-relaxed font-medium text-[#2B2A24]/90">
          {course.description}
        </p>
      </div>

      {/* Footer: Best score + Play button OR Lock Requirement */}
      <div className="mt-4 border-t border-[#2B2A24]/25 pt-3">
        {status.unlocked ? (
          <div className="flex items-center justify-between gap-3">
            <div className="text-xs">
              <span className="wpa-display block text-[10px] font-bold text-[#4E7454]">
                Best Score
              </span>
              {status.bestVsPar !== null && status.bestStrokes !== null ? (
                <span className="tabular-nums text-sm font-extrabold text-[#B24C2B]">
                  {status.bestStrokes} ({formatScoreVsPar(status.bestVsPar)})
                </span>
              ) : (
                <span className="font-semibold text-[#345641]/75">No rounds yet</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => onSelect(courseId)}
              className="wpa-cta wpa-display flex min-h-[44px] items-center justify-center gap-1.5 px-4 text-sm font-bold transition focus-visible:ring-2 focus-visible:ring-[#D8A24A] focus-visible:outline-none"
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              Tee Off
            </button>
          </div>
        ) : (
          <div className="flex items-start gap-2 rounded-[5px] border border-[#2B2A24] bg-[#D5C5A3] px-3 py-2.5 text-xs">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B24C2B]" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="wpa-display text-[10px] font-bold text-[#B24C2B]">
                  Locked Route
                </span>
                {status.progressText && (
                  <span className="tabular-nums rounded-[3px] border border-[#2B2A24] bg-[#F4EFE1] px-1.5 py-0.5 text-[10px] font-extrabold text-[#2B2A24]">
                    {status.progressText}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[11px] font-semibold text-[#2B2A24]">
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
    <div className="min-h-[100dvh] w-full overflow-y-auto bg-[#1F352B] text-[#F4EFE1]">
      <div className="mx-auto max-w-4xl px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-10 sm:px-6 sm:pt-6">
        {/* WPA Park Poster Header */}
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[6px] border-2 border-[#2B2A24] bg-[#345641] px-4 py-3.5 shadow-[4px_4px_0_#2B2A24]">
          <div className="flex items-center gap-3">
            <span className="wpa-display flex h-10 w-10 items-center justify-center rounded-[5px] border-2 border-[#2B2A24] bg-[#C9683A] text-xl font-bold text-[#F4EFE1] shadow-[2px_2px_0_#1F352B]">
              D
            </span>
            <div>
              <h1
                className="wpa-display text-2xl font-bold text-[#F4EFE1] sm:text-3xl"
                style={{ textShadow: "2px 2px 0 #1F352B" }}
              >
                Discards
              </h1>
              <p className="text-[11px] font-semibold text-[#E6DEC8]">
                National Park Disc Golf Trail · Shoot par or better to unlock new routes
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenClubhouse}
              className="wpa-tag wpa-display flex min-h-[40px] items-center gap-1.5 px-3 text-xs font-bold transition hover:bg-[#E6DEC8] active:translate-x-[1px] active:translate-y-[1px] focus-visible:ring-2 focus-visible:ring-[#D8A24A] focus-visible:outline-none"
            >
              <Trophy className="h-3.5 w-3.5 text-[#C68E3F]" aria-hidden="true" />
              Clubhouse
            </button>
            {!signedIn ? (
              <Link
                href="/auth"
                className="wpa-cta wpa-display flex min-h-[40px] items-center gap-1.5 px-3 text-xs font-bold transition focus-visible:ring-2 focus-visible:ring-[#D8A24A] focus-visible:outline-none"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                Sign in to Sync
              </Link>
            ) : (
              <span className="wpa-tag hidden px-3 py-2 text-[11px] font-bold text-[#345641] sm:inline-flex">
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
            className="animate-notice-in mb-4 flex items-center gap-3 rounded-[6px] border-2 border-[#2B2A24] bg-[#D8A24A] px-4 py-3 text-xs text-[#2B2A24] shadow-[3px_3px_0_#2B2A24]"
          >
            <Sparkles className="h-5 w-5 shrink-0 text-[#1F352B]" aria-hidden="true" />
            <div>
              <div className="wpa-display text-sm font-bold text-[#1F352B]">
                New {newlyUnlockedCourses.length === 1 ? "Course" : "Courses"} Unlocked!
              </div>
              <p className="mt-0.5 font-semibold text-[#2B2A24]">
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
            className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[6px] border-2 border-[#2B2A24] bg-[#D8A24A] px-4 py-3 text-[#2B2A24] shadow-[4px_4px_0_#2B2A24]"
          >
            <div>
              <div className="wpa-display text-[10px] font-bold text-[#1F352B]">
                Unfinished Round Saved
              </div>
              <div className="wpa-display text-base font-bold text-[#1F352B]">
                {getCourseName(resumableRound.courseId, resumableRound.dailyDate)} · Hole{" "}
                {resumableRound.holeIndex + 1} of 9
              </div>
              <div className="tabular-nums text-xs font-bold text-[#2B2A24]">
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
                className="wpa-cta wpa-display flex min-h-[44px] items-center gap-1.5 px-4 text-sm font-bold transition focus-visible:ring-2 focus-visible:ring-[#1F352B] focus-visible:outline-none"
              >
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                Resume Round
              </button>
              <button
                type="button"
                onClick={onDismissResumable}
                className="wpa-tag wpa-display min-h-[44px] px-3 text-xs font-bold transition hover:bg-[#E6DEC8] focus-visible:ring-2 focus-visible:ring-[#1F352B] focus-visible:outline-none"
              >
                Discard
              </button>
            </div>
          </section>
        )}

        {/* Branching Course Progression */}
        <div className="space-y-5">
          {/* Tier 1: Beginner */}
          <section aria-label="Beginner starting course">
            <div className="wpa-display mb-2 flex items-center gap-2 text-xs font-bold text-[#C8C794]">
              <span>1. Beginner — Starting Course</span>
              <span className="h-[2px] flex-1 bg-[#4E7454]" />
            </div>
            <CourseCard
              course={STANDARD_COURSES["pinecrest-9"]}
              meta={meta}
              isNewlyUnlocked={newlyUnlockedCourses.includes("pinecrest-9")}
              onSelect={onStartCourse}
            />
          </section>

          {/* Tier 2: Beginner & Easy Branching Path (2 courses open together) */}
          <section aria-label="Beginner and easy branching courses">
            <div className="wpa-display mb-2 flex items-center gap-2 text-xs font-bold text-[#C8C794]">
              <span>2. Beginner &amp; Easy — Choose Your Route (Unlocks Together)</span>
              <span className="h-[2px] flex-1 bg-[#4E7454]" />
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

          {/* Tier 3: Easy Coastal */}
          <section aria-label="Easy coastal course">
            <div className="wpa-display mb-2 flex items-center gap-2 text-xs font-bold text-[#7AA1AD]">
              <span>3. Easy — Coastal Bluffs</span>
              <span className="h-[2px] flex-1 bg-[#4F7B8A]" />
            </div>
            <CourseCard
              course={STANDARD_COURSES["saltwind-bluffs-9"]}
              meta={meta}
              isNewlyUnlocked={newlyUnlockedCourses.includes("saltwind-bluffs-9")}
              onSelect={onStartCourse}
            />
          </section>

          {/* Tier 4: Standard Alpine */}
          <section aria-label="Standard alpine course">
            <div className="wpa-display mb-2 flex items-center gap-2 text-xs font-bold text-[#D8A24A]">
              <span>4. Standard — Alpine Ridge</span>
              <span className="h-[2px] flex-1 bg-[#C68E3F]" />
            </div>
            <CourseCard
              course={STANDARD_COURSES["granite-peak-9"]}
              meta={meta}
              isNewlyUnlocked={newlyUnlockedCourses.includes("granite-peak-9")}
              onSelect={onStartCourse}
            />
          </section>

          {/* Tier 5: Standard Long Courses */}
          <section aria-label="Standard long courses">
            <div className="wpa-display mb-2 flex items-center gap-2 text-xs font-bold text-[#C9683A]">
              <span>5. Standard — Long Curving Courses</span>
              <span className="h-[2px] flex-1 bg-[#C9683A]/70" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <CourseCard
                course={STANDARD_COURSES["redwood-canyon-9"]}
                meta={meta}
                isNewlyUnlocked={newlyUnlockedCourses.includes("redwood-canyon-9")}
                onSelect={onStartCourse}
              />
              <CourseCard
                course={STANDARD_COURSES["serpent-river-9"]}
                meta={meta}
                isNewlyUnlocked={newlyUnlockedCourses.includes("serpent-river-9")}
                onSelect={onStartCourse}
              />
            </div>
          </section>

          {/* Tier 6: Challenging Hazard Courses — Mountain, Prairie & Snow (Unlock Together) */}
          <section aria-label="Challenging hazard courses">
            <div className="wpa-display mb-2 flex items-center gap-2 text-xs font-bold text-[#F4EFE1]">
              <span>6. Challenging — Mountain, Prairie &amp; Snow (Unlock Together)</span>
              <span className="h-[2px] flex-1 bg-[#C9683A]" />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <CourseCard
                course={STANDARD_COURSES["mountain-9"]}
                meta={meta}
                isNewlyUnlocked={newlyUnlockedCourses.includes("mountain-9")}
                onSelect={onStartCourse}
              />
              <CourseCard
                course={STANDARD_COURSES["prairie-9"]}
                meta={meta}
                isNewlyUnlocked={newlyUnlockedCourses.includes("prairie-9")}
                onSelect={onStartCourse}
              />
              <CourseCard
                course={STANDARD_COURSES["snow-9"]}
                meta={meta}
                isNewlyUnlocked={newlyUnlockedCourses.includes("snow-9")}
                onSelect={onStartCourse}
              />
            </div>
          </section>

          {/* Daily 9 Seeded Challenge */}
          <section aria-label="Daily 9 challenge" className="pt-1">
            <div className="wpa-display mb-2 flex items-center gap-2 text-xs font-bold text-[#D8A24A]">
              <span>Daily Seeded Challenge</span>
              <span className="h-[2px] flex-1 bg-[#D8A24A]/60" />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border-2 border-[#2B2A24] bg-[#F4EFE1] p-4 text-[#2B2A24] shadow-[4px_4px_0_#2B2A24]">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[5px] border-[1.5px] border-[#2B2A24] bg-[#D8A24A] text-[#1F352B]">
                  <Calendar className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="wpa-display text-base font-bold text-[#1F352B]">
                    Daily 9 · {localDateKey}
                  </h3>
                  <p className="mt-0.5 text-xs font-medium text-[#2B2A24]/90">
                    9 holes · Par {getCourseTotalPar(getCourse("daily-9", localDateKey))} · Same deck and effects, fresh seeded hole order and winds each
                    day.
                  </p>
                  <p className="tabular-nums mt-1 text-xs font-extrabold text-[#B24C2B]">
                    {dailyBestVsPar !== null && dailyBestStrokes !== null
                      ? `Best Daily 9: ${dailyBestStrokes} (${formatScoreVsPar(dailyBestVsPar)})`
                      : "No Daily 9 completed yet"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onStartCourse("daily-9")}
                className="wpa-cta wpa-display flex min-h-[44px] items-center justify-center gap-1.5 px-4 text-sm font-bold transition focus-visible:ring-2 focus-visible:ring-[#D8A24A] focus-visible:outline-none"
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
