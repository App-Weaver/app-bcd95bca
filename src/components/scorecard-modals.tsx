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
    gold: "bg-amber-100 text-amber-900 border-amber-300",
    emerald: "bg-emerald-100 text-emerald-900 border-emerald-300",
    slate: "bg-stone-100 text-slate-800 border-stone-300",
    amber: "bg-orange-100 text-orange-900 border-orange-300",
    rose: "bg-rose-100 text-rose-900 border-rose-300",
  }[tone];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Hole ${holeNumber} complete`}
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-5 shadow-2xl animate-notice-in">
        <div className="text-center">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
            {courseName}
          </p>
          <p className="mt-0.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            Hole {holeNumber} · {holeName}
          </p>
          <div
            className={`mt-2 inline-flex items-center rounded-full border px-4 py-1 text-lg font-black ${toneClasses}`}
          >
            {label}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-stone-50 p-3 text-center">
            <div>
              <div className="text-[10px] font-bold uppercase text-slate-400">Par</div>
              <div className="text-lg font-extrabold text-slate-800">{par}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-slate-400">Strokes</div>
              <div className="text-lg font-extrabold text-slate-900">{strokes}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-slate-400">Round</div>
              <div className="text-lg font-extrabold text-emerald-700">
                {formatScoreVsPar(cumulativeVsPar)}
              </div>
            </div>
          </div>
          {obCount > 0 && (
            <p className="mt-2 text-xs font-medium text-rose-600">
              Included {obCount} OB penalty {obCount === 1 ? "stroke" : "strokes"}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onNextHole}
          className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-extrabold text-white shadow-md transition hover:bg-emerald-800 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          <Play className="h-4 w-4" />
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
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/70 p-3 backdrop-blur-xs"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-stone-200 bg-white p-5 shadow-2xl animate-notice-in">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              {course.name} Complete
            </p>
            <h2 className="text-2xl font-black text-slate-900">
              {totalStrokes} Strokes ({formatScoreVsPar(vsPar)})
            </h2>
            <p className="text-xs text-slate-500">Course Par {totalPar}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="flex h-10 items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-bold text-slate-700 transition hover:bg-stone-100 active:scale-95 focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:outline-none"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Share"}
          </button>
        </div>

        {/* 9-Hole Scorecard Table */}
        <div className="mt-4 overflow-x-auto rounded-xl border border-stone-200">
          <table className="w-full text-center text-xs">
            <thead className="bg-stone-100 text-[10px] font-bold uppercase text-slate-500">
              <tr>
                <th className="px-1.5 py-2 text-left">Hole</th>
                {holeScores.map((h) => (
                  <th key={h.holeNumber} className="px-1 py-2">
                    {h.holeNumber}
                  </th>
                ))}
                <th className="bg-stone-200/70 px-2 py-2">Tot</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200 font-semibold">
              <tr>
                <td className="px-1.5 py-1.5 text-left text-slate-500">Par</td>
                {holeScores.map((h) => (
                  <td key={h.holeNumber} className="px-1 py-1.5 text-slate-600">
                    {h.par}
                  </td>
                ))}
                <td className="bg-stone-50 px-2 py-1.5 font-bold text-slate-700">{totalPar}</td>
              </tr>
              <tr>
                <td className="px-1.5 py-2 text-left text-slate-900">Score</td>
                {holeScores.map((h) => {
                  const d = h.strokes - h.par;
                  const cellTone =
                    d <= -2
                      ? "bg-amber-100 text-amber-900 font-black"
                      : d === -1
                        ? "bg-emerald-100 text-emerald-900 font-extrabold"
                        : d === 0
                          ? "text-slate-800"
                          : d === 1
                            ? "bg-orange-50 text-orange-800"
                            : "bg-rose-100 text-rose-800";
                  return (
                    <td key={h.holeNumber} className={`px-1 py-2 ${cellTone}`}>
                      {h.strokes}
                    </td>
                  );
                })}
                <td className="bg-emerald-50 px-2 py-2 font-black text-emerald-900">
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
            className="mt-4 rounded-xl border-2 border-emerald-500 bg-emerald-50 p-3.5"
          >
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-900">
              <Sparkles className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              New {newlyUnlockedCourses.length === 1 ? "Course" : "Courses"} Unlocked!
            </div>
            <p className="mt-1 text-xs font-medium text-emerald-900">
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
                  className="flex min-h-[36px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-xs font-extrabold text-white transition hover:bg-emerald-800 active:scale-95 focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:outline-none"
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
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3">
            <Award className="h-6 w-6 shrink-0 text-amber-600" />
            <div className="text-xs">
              <div className="font-extrabold text-amber-900">
                Badge Unlocked: {newlyUnlocked[0].title}!
              </div>
              <div className="text-amber-800">{newlyUnlocked[0].description}</div>
            </div>
          </div>
        ) : closest ? (
          <div className="mt-4 rounded-xl border border-stone-200 bg-stone-50 p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-800">
                Next Milestone: {closest.badge.title}
              </span>
              <span className="font-extrabold text-emerald-700">{closest.pct}%</span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">{closest.badge.description}</p>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-stone-200">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                style={{ width: `${Math.max(6, closest.pct)}%` }}
              />
            </div>
          </div>
        ) : null}

        {/* Leaderboard Submission (works for guests without login AND signed-in users) */}
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-950">
              <Trophy className="h-4 w-4 text-emerald-700" />
              {course.name} Leaderboard
            </span>
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="text-xs font-bold text-emerald-700 hover:underline"
            >
              View Board
            </button>
          </div>

          {scoreSubmitted ? (
            <p className="mt-1.5 text-xs font-semibold text-emerald-800">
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
                className="h-10 flex-1 rounded-lg border border-emerald-300 bg-white px-3 text-xs font-medium text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
              />
              <button
                type="submit"
                disabled={submittingScore || nameInput.trim().length === 0}
                className="h-10 shrink-0 rounded-lg bg-emerald-700 px-3.5 text-xs font-extrabold text-white transition hover:bg-emerald-800 active:scale-95 disabled:opacity-50"
              >
                {submittingScore ? "Posting…" : "Post Score"}
              </button>
            </form>
          )}
          {submitError && (
            <p role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
              {submitError}
            </p>
          )}
        </div>

        {/* 1-Tap Play Again & Course Select */}
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-extrabold text-white shadow-md transition hover:bg-emerald-800 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            <RotateCcw className="h-4 w-4" />
            Play Again
          </button>
          <button
            type="button"
            onClick={onOpenCourseSelect}
            className="flex h-12 items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 text-xs font-extrabold text-slate-700 transition hover:bg-stone-50 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:outline-none"
          >
            <Compass className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            Choose Course
          </button>
        </div>
      </div>
    </div>
  );
}
