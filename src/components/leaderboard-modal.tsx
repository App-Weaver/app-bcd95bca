"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Award, Calendar, Check, CheckCircle2, History, LogIn, Trophy, User, X } from "lucide-react";
import { SignOutButton } from "@/components/sign-out-button";
import {
  getBestCourseStrokes,
  getBestCourseVsPar,
  getCourseName,
  STANDARD_COURSE_IDS,
  STANDARD_COURSES,
} from "@/lib/game/courses";
import { BADGE_DEFINITIONS } from "@/lib/game/meta";
import { formatScoreVsPar } from "@/lib/game/physics";
import type {
  LeaderboardEntry,
  MetaProgress,
  SavedRoundSummary,
  StandardCourseId,
} from "@/lib/game/types";

type LeaderboardModalProps = {
  open: boolean;
  initialTab?: "daily" | "all-time" | "history";
  initialCourseId?: StandardCourseId;
  localDateKey: string;
  guestId: string;
  signedIn: boolean;
  userEmail: string | null;
  displayName: string;
  history: SavedRoundSummary[];
  meta: MetaProgress;
  onDisplayNameSaved: (newName: string) => void;
  onClose: () => void;
};

export function LeaderboardModal({
  open,
  initialTab = "daily",
  initialCourseId = "pinecrest-9",
  localDateKey,
  guestId,
  signedIn,
  userEmail,
  displayName,
  history,
  meta,
  onDisplayNameSaved,
  onClose,
}: LeaderboardModalProps) {
  const [tab, setTab] = useState<"daily" | "all-time" | "history">(initialTab);
  const [selectedCourseId, setSelectedCourseId] = useState<StandardCourseId>(initialCourseId);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [fetchedKey, setFetchedKey] = useState<string>("");
  const [dbConfigured, setDbConfigured] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [nameDraft, setNameDraft] = useState(displayName);
  const [savingName, setSavingName] = useState(false);
  const [nameStatus, setNameStatus] = useState<string | null>(null);

  const requestKey =
    open && tab !== "history"
      ? `${tab}:${tab === "daily" ? localDateKey : selectedCourseId}:${guestId}`
      : "";
  const loading = Boolean(requestKey) && fetchedKey !== requestKey;

  useEffect(() => {
    if (!requestKey) return;
    let cancelled = false;

    const qs = new URLSearchParams({
      mode: tab,
      guestId,
    });
    if (tab === "daily") {
      qs.set("date", localDateKey);
    } else {
      qs.set("courseId", selectedCourseId);
    }

    fetch(`/api/leaderboard?${qs.toString()}`)
      .then((res) => res.json())
      .then((data: { entries?: LeaderboardEntry[]; dbConfigured?: boolean; error?: string }) => {
        if (cancelled) return;
        setEntries(Array.isArray(data.entries) ? data.entries : []);
        setDbConfigured(data.dbConfigured !== false);
        setError(data.error ?? null);
        setFetchedKey(requestKey);
      })
      .catch(() => {
        if (!cancelled) {
          setError("Could not load leaderboard.");
          setFetchedKey(requestKey);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [requestKey, tab, localDateKey, selectedCourseId, guestId]);

  if (!open) return null;

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameDraft.trim();
    if (!trimmed) return;
    setSavingName(true);
    setNameStatus(null);

    try {
      if (signedIn) {
        const res = await fetch("/api/profile", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ displayName: trimmed }),
        });
        const data = (await res.json().catch(() => ({}))) as { displayName?: string; error?: string };
        if (!res.ok) {
          setNameStatus(data.error || "Could not update name.");
        } else {
          onDisplayNameSaved(data.displayName || trimmed);
          setNameStatus("Saved! Updated on leaderboard.");
          // Refresh current leaderboard tab
          if (tab !== "history") {
            setEntries((prev) =>
              prev.map((row) =>
                row.isCurrentPlayer ? { ...row, displayName: data.displayName || trimmed } : row,
              ),
            );
          }
        }
      } else {
        onDisplayNameSaved(trimmed);
        await fetch("/api/leaderboard", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ guestId, displayName: trimmed }),
        }).catch(() => {});
        setNameStatus("Guest name updated.");
        setEntries((prev) =>
          prev.map((row) => (row.isCurrentPlayer ? { ...row, displayName: trimmed } : row)),
        );
      }
    } finally {
      setSavingName(false);
    }
  };

  const dailyBestVsPar = getBestCourseVsPar(meta, "daily-9");
  const dailyBestStrokes = getBestCourseStrokes(meta, "daily-9");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Leaderboards, History, and Player Profile"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 backdrop-blur-xs"
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-2xl border border-stone-200 bg-white shadow-2xl animate-notice-in">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-emerald-700" />
            <h2 className="text-base font-black text-slate-900">Clubhouse & Leaderboards</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close clubhouse"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-stone-100 focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:outline-none"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Display Name & Account Strip */}
        <div className="border-b border-stone-200 bg-stone-50 px-5 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs text-slate-600">
              <User className="h-3.5 w-3.5 text-emerald-700" />
              {signedIn ? (
                <span>
                  Signed in as <strong className="text-slate-900">{userEmail}</strong>
                </span>
              ) : (
                <span>Playing as Guest (scores post without login)</span>
              )}
            </div>
            {signedIn ? (
              <SignOutButton className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-stone-100" />
            ) : (
              <Link
                href="/auth"
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-xs font-bold text-white hover:bg-emerald-800"
              >
                <LogIn className="h-3 w-3" />
                Sign in to Sync
              </Link>
            )}
          </div>

          <form onSubmit={(e) => void handleSaveName(e)} className="mt-2 flex gap-2">
            <input
              type="text"
              maxLength={24}
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              placeholder="Set your leaderboard display name"
              aria-label="Display name"
              className="h-9 flex-1 rounded-lg border border-stone-300 bg-white px-3 text-xs font-medium text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
            />
            <button
              type="submit"
              disabled={savingName || nameDraft.trim().length === 0}
              className="flex h-9 items-center gap-1 rounded-lg border border-emerald-700 bg-emerald-700 px-3 text-xs font-bold text-white transition hover:bg-emerald-800 active:scale-95 disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" />
              {savingName ? "Saving…" : "Save Name"}
            </button>
          </form>
          {nameStatus && <p className="mt-1 text-[11px] font-semibold text-emerald-700">{nameStatus}</p>}
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 border-b border-stone-200 bg-white px-3 pt-2 text-xs font-bold">
          <button
            type="button"
            onClick={() => setTab("daily")}
            className={`flex items-center justify-center gap-1.5 border-b-2 pb-2.5 transition ${
              tab === "daily"
                ? "border-emerald-700 text-emerald-800"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            Daily 9
          </button>
          <button
            type="button"
            onClick={() => setTab("all-time")}
            className={`flex items-center justify-center gap-1.5 border-b-2 pb-2.5 transition ${
              tab === "all-time"
                ? "border-emerald-700 text-emerald-800"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <Trophy className="h-3.5 w-3.5" />
            Courses
          </button>
          <button
            type="button"
            onClick={() => setTab("history")}
            className={`flex items-center justify-center gap-1.5 border-b-2 pb-2.5 transition ${
              tab === "history"
                ? "border-emerald-700 text-emerald-800"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Stats & Badges
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {tab !== "history" ? (
            <div>
              {tab === "daily" ? (
                <p className="mb-2.5 text-xs text-slate-500">
                  Local Daily Challenge for <strong className="text-slate-800">{localDateKey}</strong> (resets at 12:00 AM local time).
                </p>
              ) : (
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {STANDARD_COURSE_IDS.map((cid) => (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => setSelectedCourseId(cid)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:outline-none ${
                        selectedCourseId === cid
                          ? "border-emerald-700 bg-emerald-700 text-white"
                          : "border-stone-200 bg-stone-50 text-slate-700 hover:bg-stone-100"
                      }`}
                    >
                      {STANDARD_COURSES[cid].shortName}
                    </button>
                  ))}
                </div>
              )}
              {!dbConfigured ? (
                <p className="rounded-xl bg-stone-50 p-4 text-center text-xs text-slate-500">
                  Leaderboard database isn&apos;t connected yet. Configure DATABASE_URL to enable live rankings.
                </p>
              ) : loading ? (
                <p className="py-8 text-center text-xs text-slate-400">Loading rankings…</p>
              ) : error ? (
                <p className="py-6 text-center text-xs text-rose-600">{error}</p>
              ) : entries.length === 0 ? (
                <p className="rounded-xl bg-stone-50 p-6 text-center text-xs text-slate-500">
                  No rounds posted yet. Finish a 9-hole round to claim the #1 spot!
                </p>
              ) : (
                <ol className="space-y-1.5">
                  {entries.map((entry, index) => (
                    <li
                      key={entry.id}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                        entry.isCurrentPlayer
                          ? "border-emerald-300 bg-emerald-50 font-bold"
                          : "border-stone-200 bg-white"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-black ${
                            index === 0
                              ? "bg-amber-200 text-amber-900"
                              : index === 1
                                ? "bg-slate-200 text-slate-800"
                                : index === 2
                                  ? "bg-orange-200 text-orange-900"
                                  : "bg-stone-100 text-slate-600"
                          }`}
                        >
                          {index + 1}
                        </span>
                        <span className="font-bold text-slate-900">{entry.displayName}</span>
                        {entry.isCurrentPlayer && (
                          <span className="rounded bg-emerald-200/80 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-900">
                            YOU
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-slate-500">{entry.totalStrokes}</span>
                        <span
                          className={`min-w-[34px] rounded-md px-1.5 py-0.5 text-center font-extrabold ${
                            entry.scoreVsPar < 0
                              ? "bg-emerald-100 text-emerald-800"
                              : entry.scoreVsPar === 0
                                ? "bg-stone-100 text-slate-700"
                                : "bg-orange-100 text-orange-800"
                          }`}
                        >
                          {formatScoreVsPar(entry.scoreVsPar)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Per-Course Best Scores */}
              <div>
                <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-600">
                  Best Scores by Course
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {STANDARD_COURSE_IDS.map((cid) => {
                    const vsPar = getBestCourseVsPar(meta, cid);
                    const strokes = getBestCourseStrokes(meta, cid);
                    const parMet = vsPar !== null && vsPar <= 0;
                    return (
                      <div
                        key={cid}
                        className={`rounded-xl border p-2.5 ${
                          parMet
                            ? "border-emerald-200 bg-emerald-50/50"
                            : "border-stone-200 bg-stone-50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 text-[10px] font-bold uppercase text-slate-500">
                          <span className="truncate">{STANDARD_COURSES[cid].name}</span>
                          {parMet && (
                            <CheckCircle2
                              className="h-3.5 w-3.5 shrink-0 text-emerald-600"
                              aria-label="Par or better met"
                            />
                          )}
                        </div>
                        <div className="mt-0.5 text-sm font-black text-emerald-800">
                          {vsPar !== null && strokes !== null
                            ? `${strokes} (${formatScoreVsPar(vsPar)})`
                            : "—"}
                        </div>
                      </div>
                    );
                  })}
                  <div className="rounded-xl border border-stone-200 bg-stone-50 p-2.5">
                    <div className="text-[10px] font-bold uppercase text-slate-500">Daily 9</div>
                    <div className="mt-0.5 text-sm font-black text-emerald-800">
                      {dailyBestVsPar !== null && dailyBestStrokes !== null
                        ? `${dailyBestStrokes} (${formatScoreVsPar(dailyBestVsPar)})`
                        : "—"}
                    </div>
                  </div>
                </div>
              </div>

              {/* Mastery Badges */}
              <div>
                <h3 className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-600">
                  <Award className="h-3.5 w-3.5 text-amber-600" />
                  Mastery Badges ({meta.unlockedBadges.length}/{BADGE_DEFINITIONS.length})
                </h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {BADGE_DEFINITIONS.map((badge) => {
                    const unlocked = meta.unlockedBadges.includes(badge.id);
                    const goal = badge.goalLabel(meta);
                    return (
                      <div
                        key={badge.id}
                        className={`rounded-xl border p-2.5 text-xs ${
                          unlocked
                            ? "border-amber-300 bg-amber-50/70"
                            : "border-stone-200 bg-white"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-extrabold text-slate-900">{badge.title}</span>
                          <span
                            className={`text-[10px] font-bold ${
                              unlocked ? "text-amber-700" : "text-slate-400"
                            }`}
                          >
                            {unlocked ? "UNLOCKED" : `${goal.pct}%`}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500">{badge.description}</p>
                        {!unlocked && (
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
                            <div
                              className="h-full rounded-full bg-emerald-600"
                              style={{ width: `${Math.max(4, goal.pct)}%` }}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Recent Rounds */}
              <div>
                <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-600">
                  Recent Rounds
                </h3>
                {history.length === 0 ? (
                  <p className="rounded-xl bg-stone-50 p-4 text-center text-xs text-slate-500">
                    Complete a 9-hole round to record your history.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {history.slice(0, 10).map((r) => (
                      <li
                        key={r.id}
                        className="flex items-center justify-between rounded-xl border border-stone-200 px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-bold text-slate-900">
                            {getCourseName(r.courseId, r.dailyDate)}
                          </span>
                          <span className="ml-2 text-[11px] text-slate-400">
                            {new Date(r.completedAt).toLocaleDateString()}
                          </span>
                        </div>
                        <span className="font-extrabold text-emerald-800">
                          {r.totalStrokes} ({formatScoreVsPar(r.scoreVsPar)})
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
