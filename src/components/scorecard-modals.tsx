"use client";

import { useState } from "react";
import { Award, Check, Compass, Copy, Play, RotateCcw, Sparkles, Trophy } from "lucide-react";
import { STANDARD_COURSES } from "@/lib/game/courses";
import {
  buildShareableGrid,
  getClosestUpcomingMilestone,
  type BadgeDefinition,
} from "@/lib/game/meta";
import { formatScoreVsPar, getHoleScoreLabel } from "@/lib/game/physics";
import type {
  CourseDefinition,
  CourseId,
  HoleScoreEntry,
  MetaProgress,
  StandardCourseId,
} from "@/lib/game/types";

type BetweenHoleModalProps = {
  courseName: string;
  holeNumber: number;
  holeName: string;
  par: number;
  strokes: number;
  obCount: number;
  cumulativeVsPar: number;
  isLastHole: boolean;
  onNextHole: () => void;
};

export function BetweenHoleModal({
  courseName,
  holeNumber,
  holeName,
  par,
  strokes,
  obCount,
  cumulativeVsPar,
  isLastHole,
  onNextHole,
}: BetweenHoleModalProps) {
  const { label, tone } = getHoleScoreLabel(strokes, par);

  const toneClasses = {
    gold: "bg-[#D8A24A] text-[#2B2A24] border-[#2B2A24]",
    emerald: "bg-[#A7B57E] text-[#1F352B] border-[#2B2A24]",
    slate: "bg-[#E6DEC8] text-[#2B2A24] border-[#2B2A24]",
    amber: "bg-[#C9683A] text-[#F4EFE1] border-[#2B2A24]",
    rose: "bg-[#B24C2B] text-[#F4EFE1] border-[#2B2A24]",
  }[tone];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Hole ${holeNumber} complete`}
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#1F352B]/75 p-4"
    >
      <div className="animate-notice-in w-full max-w-sm rounded-[6px] border-2 border-[#2B2A24] bg-[#F4EFE1] p-5 text-[#2B2A24] shadow-[5px_5px_0_#1F352B]">
        <div className="text-center">
          <p className="wpa-display text-xs font-bold text-[#345641]">
            {courseName}
          </p>
          <p className="mt-0.5 text-xs font-bold text-[#4E7454]">
            Hole {holeNumber} · {holeName}
          </p>
          <div
            className={`wpa-display mt-2.5 inline-flex items-center rounded-[5px] border-2 px-4 py-1 text-xl font-bold shadow-[2px_2px_0_#1F352B] ${toneClasses}`}
          >
            {label}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 rounded-[5px] border-[1.5px] border-[#2B2A24] bg-[#E6DEC8] p-3 text-center">
            <div>
              <div className="wpa-display text-[10px] font-bold text-[#345641]">Par</div>
              <div className="tabular-nums text-lg font-extrabold text-[#2B2A24]">{par}</div>
            </div>
            <div>
              <div className="wpa-display text-[10px] font-bold text-[#345641]">Strokes</div>
              <div className="tabular-nums text-lg font-extrabold text-[#1F352B]">{strokes}</div>
            </div>
            <div>
              <div className="wpa-display text-[10px] font-bold text-[#345641]">Round</div>
              <div className="tabular-nums text-lg font-extrabold text-[#B24C2B]">
                {formatScoreVsPar(cumulativeVsPar)}
              </div>
            </div>
          </div>
          {obCount > 0 && (
            <p className="mt-2 text-xs font-bold text-[#B24C2B]">
              Included {obCount} OB penalty {obCount === 1 ? "stroke" : "strokes"}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onNextHole}
          className="wpa-cta wpa-display mt-5 flex h-12 w-full items-center justify-center gap-2 px-4 text-base font-bold transition focus-visible:ring-2 focus-visible:ring-[#D8A24A] focus-visible:outline-none"
        >
          <Play className="h-4 w-4 fill-current" />
          {isLastHole ? "View Final Scorecard" : `Tee Off Hole ${holeNumber + 1}`}
        </button>
      </div>
    </div>
  );
}

type FinalScorecardModalProps = {
  course: CourseDefinition;
  holeScores: HoleScoreEntry[];
  meta: MetaProgress;
  newlyUnlocked: BadgeDefinition[];
  newlyUnlockedCourses: StandardCourseId[];
  signedIn: boolean;
  displayName: string;
  scoreSubmitted: boolean;
  submittingScore: boolean;
  submitError: string | null;
  onSubmitLeaderboard: (name: string) => void;
  onOpenLeaderboard: () => void;
  onPlayAgain: () => void;
  onOpenCourseSelect: () => void;
  onPlayCourse: (courseId: CourseId) => void;
};

export function FinalScorecardModal({
  course,
  holeScores,
  meta,
  newlyUnlocked,
  newlyUnlockedCourses,
  signedIn,
  displayName,
  scoreSubmitted,
  submittingScore,
  submitError,
  onSubmitLeaderboard,
  onOpenLeaderboard,
  onPlayAgain,
  onOpenCourseSelect,
  onPlayCourse,
}: FinalScorecardModalProps) {
  const [nameInput, setNameInput] = useState(displayName);
  const [copied, setCopied] = useState(false);

  const totalStrokes = holeScores.reduce((s, h) => s + h.strokes, 0);
  const totalPar = holeScores.reduce((s, h) => s + h.par, 0);
  const vsPar = totalStrokes - totalPar;
  const closest = getClosestUpcomingMilestone(meta);

  const handleCopy = async () => {
    const text = buildShareableGrid(course.name, course.dailyDate, holeScores);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Final Round Scorecard"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#1F352B]/80 p-3"
    >
      <div className="animate-notice-in max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-[6px] border-2 border-[#2B2A24] bg-[#F4EFE1] p-5 text-[#2B2A24] shadow-[5px_5px_0_#1F352B]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="wpa-display text-xs font-bold text-[#345641]">
              {course.name} Complete
            </p>
            <h2 className="wpa-display tabular-nums text-2xl font-bold text-[#1F352B]">
              {totalStrokes} Strokes ({formatScoreVsPar(vsPar)})
            </h2>
            <p className="tabular-nums text-xs font-bold text-[#4E7454]">Course Par {totalPar}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="wpa-tag wpa-display flex h-10 items-center gap-1.5 px-3 text-xs font-bold transition hover:bg-[#E6DEC8] active:translate-y-[1px] focus-visible:ring-2 focus-visible:ring-[#C9683A] focus-visible:outline-none"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#345641]" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Share"}
          </button>
        </div>

        {/* 9-Hole Scorecard Table */}
        <div className="mt-4 overflow-x-auto rounded-[5px] border-[1.5px] border-[#2B2A24]">
          <table className="tabular-nums w-full text-center text-xs">
            <thead className="wpa-display bg-[#345641] text-[10px] font-bold text-[#F4EFE1]">
              <tr>
                <th className="px-1.5 py-2 text-left">Hole</th>
                {holeScores.map((h) => (
                  <th key={h.holeNumber} className="px-1 py-2">
                    {h.holeNumber}
                  </th>
                ))}
                <th className="bg-[#1F352B] px-2 py-2">Tot</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2B2A24]/25 bg-[#F4EFE1] font-semibold">
              <tr className="bg-[#E6DEC8]">
                <td className="px-1.5 py-1.5 text-left font-bold text-[#345641]">Par</td>
                {holeScores.map((h) => (
                  <td key={h.holeNumber} className="px-1 py-1.5 text-[#2B2A24]">
                    {h.par}
                  </td>
                ))}
                <td className="bg-[#D5C5A3] px-2 py-1.5 font-extrabold text-[#1F352B]">{totalPar}</td>
              </tr>
              <tr>
                <td className="px-1.5 py-2 text-left font-extrabold text-[#1F352B]">Score</td>
                {holeScores.map((h) => {
                  const d = h.strokes - h.par;
                  const cellTone =
                    d <= -2
                      ? "bg-[#D8A24A] text-[#2B2A24] font-black"
                      : d === -1
                        ? "bg-[#A7B57E] text-[#1F352B] font-extrabold"
                        : d === 0
                          ? "text-[#2B2A24]"
                          : d === 1
                            ? "bg-[#D5C5A3] text-[#B24C2B] font-bold"
                            : "bg-[#B24C2B] text-[#F4EFE1] font-extrabold";
                  return (
                    <td key={h.holeNumber} className={`px-1 py-2 ${cellTone}`}>
                      {h.strokes}
                    </td>
                  );
                })}
                <td className="bg-[#C8C794] px-2 py-2 font-black text-[#1F352B]">
                  {totalStrokes}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Newly Unlocked Courses Celebration */}
        {newlyUnlockedCourses.length > 0 && (
          <div
            role="status"
            aria-live="polite"
            className="mt-4 rounded-[5px] border-2 border-[#2B2A24] bg-[#D8A24A] p-3.5 shadow-[3px_3px_0_#1F352B]"
          >
            <div className="wpa-display flex items-center gap-2 text-xs font-bold text-[#1F352B]">
              <Sparkles className="h-4 w-4 text-[#1F352B]" aria-hidden="true" />
              New {newlyUnlockedCourses.length === 1 ? "Course" : "Courses"} Unlocked!
            </div>
            <p className="mt-1 text-xs font-semibold text-[#2B2A24]">
              Shooting par or better on {course.name} opened{" "}
              <span className="font-extrabold">
                {newlyUnlockedCourses.map((id) => STANDARD_COURSES[id].name).join(" and ")}
              </span>
              .
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {newlyUnlockedCourses.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onPlayCourse(id)}
                  className="wpa-cta wpa-display flex min-h-[36px] items-center gap-1.5 px-3 text-xs font-bold transition focus-visible:ring-2 focus-visible:ring-[#1F352B] focus-visible:outline-none"
                >
                  <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                  Play {STANDARD_COURSES[id].name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Meta Loop: Newly unlocked badge or single closest upcoming milestone */}
        {newlyUnlocked.length > 0 ? (
          <div className="mt-4 flex items-center gap-3 rounded-[5px] border-[1.5px] border-[#2B2A24] bg-[#E6DEC8] p-3">
            <Award className="h-6 w-6 shrink-0 text-[#C68E3F]" />
            <div className="text-xs">
              <div className="wpa-display font-bold text-[#1F352B]">
                Badge Unlocked: {newlyUnlocked[0].title}!
              </div>
              <div className="font-medium text-[#2B2A24]">{newlyUnlocked[0].description}</div>
            </div>
          </div>
        ) : closest ? (
          <div className="mt-4 rounded-[5px] border-[1.5px] border-[#2B2A24] bg-[#E6DEC8] p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="wpa-display font-bold text-[#1F352B]">
                Next Milestone: {closest.badge.title}
              </span>
              <span className="tabular-nums font-extrabold text-[#345641]">{closest.pct}%</span>
            </div>
            <p className="mt-0.5 text-[11px] font-medium text-[#2B2A24]/85">{closest.badge.description}</p>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-[2px] border border-[#2B2A24]/40 bg-[#F4EFE1]">
              <div
                className="h-full bg-[#345641] transition-all duration-300"
                style={{ width: `${Math.max(6, closest.pct)}%` }}
              />
            </div>
          </div>
        ) : null}

        {/* Leaderboard Submission (works for guests without login AND signed-in users) */}
        <div className="mt-4 rounded-[5px] border-[1.5px] border-[#2B2A24] bg-[#E6DEC8] p-3">
          <div className="flex items-center justify-between">
            <span className="wpa-display flex items-center gap-1.5 text-xs font-bold text-[#1F352B]">
              <Trophy className="h-4 w-4 text-[#C68E3F]" />
              {course.name} Leaderboard
            </span>
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="wpa-display text-xs font-bold text-[#B24C2B] hover:underline"
            >
              View Board
            </button>
          </div>

          {scoreSubmitted ? (
            <p className="mt-1.5 text-xs font-bold text-[#345641]">
              Score posted as <span className="font-extrabold">{nameInput || displayName}</span>!
            </p>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSubmitLeaderboard(nameInput);
              }}
              className="mt-2 flex gap-2"
            >
              <input
                type="text"
                maxLength={24}
                required
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder={signedIn ? "Display name" : "Enter display name (no login needed)"}
                aria-label="Leaderboard display name"
                className="h-10 flex-1 rounded-[4px] border-[1.5px] border-[#2B2A24] bg-[#F4EFE1] px-3 text-xs font-semibold text-[#2B2A24] focus:border-[#C9683A] focus:ring-2 focus:ring-[#C9683A]/30 focus:outline-none"
              />
              <button
                type="submit"
                disabled={submittingScore || nameInput.trim().length === 0}
                className="wpa-display h-10 shrink-0 rounded-[4px] border-[1.5px] border-[#2B2A24] bg-[#345641] px-3.5 text-xs font-bold text-[#F4EFE1] shadow-[2px_2px_0_#1F352B] transition hover:bg-[#1F352B] active:translate-y-[1px] disabled:opacity-50"
              >
                {submittingScore ? "Posting…" : "Post Score"}
              </button>
            </form>
          )}
          {submitError && (
            <p role="alert" className="mt-1.5 text-xs font-bold text-[#B24C2B]">
              {submitError}
            </p>
          )}
        </div>

        {/* 1-Tap Play Again & Course Select */}
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={onPlayAgain}
            className="wpa-cta wpa-display flex h-12 flex-1 items-center justify-center gap-2 px-4 text-base font-bold transition focus-visible:ring-2 focus-visible:ring-[#D8A24A] focus-visible:outline-none"
          >
            <RotateCcw className="h-4 w-4" />
            Play Again
          </button>
          <button
            type="button"
            onClick={onOpenCourseSelect}
            className="wpa-tag wpa-display flex h-12 items-center justify-center gap-1.5 px-4 text-xs font-bold transition hover:bg-[#E6DEC8] active:translate-y-[1px] focus-visible:ring-2 focus-visible:ring-[#C9683A] focus-visible:outline-none"
          >
            <Compass className="h-4 w-4 text-[#345641]" aria-hidden="true" />
            Choose Course
          </button>
        </div>
      </div>
    </div>
  );
}
