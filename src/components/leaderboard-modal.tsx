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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F352B]/80 p-3"
    >
      <div className="animate-notice-in flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-[6px] border-2 border-[#2B2A24] bg-[#F4EFE1] text-[#2B2A24] shadow-[5px_5px_0_#1F352B]">
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-[#2B2A24] bg-[#345641] px-5 py-3.5 text-[#F4EFE1]">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-[#D8A24A]" />
            <h2 className="wpa-display text-lg font-bold">Clubhouse & Leaderboards</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close clubhouse"
            className="flex h-9 w-9 items-center justify-center rounded-[4px] border border-[#2B2A24] bg-[#F4EFE1] text-[#2B2A24] hover:bg-[#E6DEC8] focus-visible:ring-2 focus-visible:ring-[#D8A24A] focus-visible:outline-none"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Display Name & Account Strip */}
        <div className="border-b border-[#2B2A24]/30 bg-[#E6DEC8] px-5 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2B2A24]">
              <User className="h-3.5 w-3.5 text-[#345641]" />
              {signedIn ? (
                <span>
                  Signed in as <strong className="text-[#1F352B]">{userEmail}</strong>
                </span>
              ) : (
                <span>Playing as Guest (scores post without login)</span>
              )}
            </div>
            {signedIn ? (
              <SignOutButton className="wpa-display rounded-[4px] border border-[#2B2A24] bg-[#F4EFE1] px-2.5 py-1 text-[11px] font-bold text-[#2B2A24] hover:bg-[#D5C5A3]" />
            ) : (
              <Link
                href="/auth"
                className="wpa-cta wpa-display inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold"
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
              className="h-9 flex-1 rounded-[4px] border-[1.5px] border-[#2B2A24] bg-[#F4EFE1] px-3 text-xs font-semibold text-[#2B2A24] focus:border-[#C9683A] focus:ring-2 focus:ring-[#C9683A]/30 focus:outline-none"
            />
            <button
              type="submit"
              disabled={savingName || nameDraft.trim().length === 0}
              className="wpa-display flex h-9 items-center gap-1 rounded-[4px] border-[1.5px] border-[#2B2A24] bg-[#345641] px-3 text-xs font-bold text-[#F4EFE1] shadow-[2px_2px_0_#1F352B] transition hover:bg-[#1F352B] active:translate-y-[1px] disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" />
              {savingName ? "Saving…" : "Save Name"}
            </button>
          </form>
          {nameStatus && <p className="mt-1 text-[11px] font-bold text-[#345641]">{nameStatus}</p>}
        </div>

        {/* Tabs */}
        <div className="wpa-display grid grid-cols-3 border-b-2 border-[#2B2A24] bg-[#F4EFE1] px-3 pt-2 text-xs font-bold">
          <button
            type="button"
            onClick={() => setTab("daily")}
            className={`flex items-center justify-center gap-1.5 border-b-[3px] pb-2.5 transition ${
              tab === "daily"
                ? "border-[#C9683A] text-[#1F352B]"
                : "border-transparent text-[#4E7454] hover:text-[#1F352B]"
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            Daily 9
          </button>
          <button
            type="button"
            onClick={() => setTab("all-time")}
            className={`flex items-center justify-center gap-1.5 border-b-[3px] pb-2.5 transition ${
              tab === "all-time"
                ? "border-[#C9683A] text-[#1F352B]"
                : "border-transparent text-[#4E7454] hover:text-[#1F352B]"
            }`}
          >
            <Trophy className="h-3.5 w-3.5" />
            Courses
          </button>
          <button
            type="button"
            onClick={() => setTab("history")}
            className={`flex items-center justify-center gap-1.5 border-b-[3px] pb-2.5 transition ${
              tab === "history"
                ? "border-[#C9683A] text-[#1F352B]"
                : "border-transparent text-[#4E7454] hover:text-[#1F352B]"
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
                <p className="mb-2.5 text-xs font-medium text-[#345641]">
                  Local Daily Challenge for <strong className="text-[#1F352B]">{localDateKey}</strong> (resets at 12:00 AM local time).
                </p>
              ) : (
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {STANDARD_COURSE_IDS.map((cid) => (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => setSelectedCourseId(cid)}
                      className={`wpa-display rounded-[4px] border border-[#2B2A24] px-2.5 py-1 text-[11px] font-bold transition focus-visible:ring-2 focus-visible:ring-[#C9683A] focus-visible:outline-none ${
                        selectedCourseId === cid
                          ? "bg-[#C9683A] text-[#F4EFE1] shadow-[2px_2px_0_#1F352B]"
                          : "bg-[#E6DEC8] text-[#2B2A24] hover:bg-[#D5C5A3]"
                      }`}
                    >
                      {STANDARD_COURSES[cid].shortName}
                    </button>
                  ))}
                </div>
              )}
              {!dbConfigured ? (
                <p className="rounded-[5px] border border-[#2B2A24]/30 bg-[#E6DEC8] p-4 text-center text-xs font-semibold text-[#2B2A24]">
                  Leaderboard database isn&apos;t connected yet. Configure DATABASE_URL to enable live rankings.
                </p>
              ) : loading ? (
                <p className="py-8 text-center text-xs font-bold text-[#4E7454]">Loading rankings…</p>
              ) : error ? (
                <p className="py-6 text-center text-xs font-bold text-[#B24C2B]">{error}</p>
              ) : entries.length === 0 ? (
                <p className="rounded-[5px] border border-[#2B2A24]/30 bg-[#E6DEC8] p-6 text-center text-xs font-semibold text-[#2B2A24]">
                  No rounds posted yet. Finish a 9-hole round to claim the #1 spot!
                </p>
              ) : (
                <ol className="space-y-1.5">
                  {entries.map((entry, index) => (
                    <li
                      key={entry.id}
                      className={`flex items-center justify-between rounded-[5px] border-[1.5px] border-[#2B2A24] px-3 py-2 text-xs ${
                        entry.isCurrentPlayer
                          ? "bg-[#C8C794] font-bold shadow-[2px_2px_0_#1F352B]"
                          : "bg-[#E6DEC8]"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`tabular-nums flex h-6 w-6 items-center justify-center rounded-[4px] border border-[#2B2A24] text-[11px] font-black ${
                            index === 0
                              ? "bg-[#D8A24A] text-[#2B2A24]"
                              : index === 1
                                ? "bg-[#F4EFE1] text-[#2B2A24]"
                                : index === 2
                                  ? "bg-[#C9683A] text-[#F4EFE1]"
                                  : "bg-[#D5C5A3] text-[#2B2A24]"
                          }`}
                        >
                          {index + 1}
                        </span>
                        <span className="font-bold text-[#1F352B]">{entry.displayName}</span>
                        {entry.isCurrentPlayer && (
                          <span className="wpa-display rounded-[3px] border border-[#2B2A24] bg-[#345641] px-1.5 py-0.5 text-[9px] font-bold text-[#F4EFE1]">
                            YOU
                          </span>
                        )}
                      </div>
                      <div className="tabular-nums flex items-center gap-2">
                        <span className="font-semibold text-[#345641]">{entry.totalStrokes}</span>
                        <span
                          className={`min-w-[36px] rounded-[4px] border border-[#2B2A24] px-1.5 py-0.5 text-center font-extrabold ${
                            entry.scoreVsPar < 0
                              ? "bg-[#A7B57E] text-[#1F352B]"
                              : entry.scoreVsPar === 0
                                ? "bg-[#F4EFE1] text-[#2B2A24]"
                                : "bg-[#C9683A] text-[#F4EFE1]"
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
                <h3 className="wpa-display mb-2 text-xs font-bold text-[#345641]">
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
                        className={`rounded-[5px] border-[1.5px] border-[#2B2A24] p-2.5 ${
                          parMet ? "bg-[#C8C794]" : "bg-[#E6DEC8]"
                        }`}
                      >
                        <div className="wpa-display flex items-center justify-between gap-1 text-[10px] font-bold text-[#345641]">
                          <span className="truncate">{STANDARD_COURSES[cid].name}</span>
                          {parMet && (
                            <CheckCircle2
                              className="h-3.5 w-3.5 shrink-0 text-[#1F352B]"
                              aria-label="Par or better met"
                            />
                          )}
                        </div>
                        <div className="tabular-nums mt-0.5 text-sm font-black text-[#1F352B]">
                          {vsPar !== null && strokes !== null
                            ? `${strokes} (${formatScoreVsPar(vsPar)})`
                            : "—"}
                        </div>
                      </div>
                    );
                  })}
                  <div className="rounded-[5px] border-[1.5px] border-[#2B2A24] bg-[#E6DEC8] p-2.5">
                    <div className="wpa-display text-[10px] font-bold text-[#345641]">Daily 9</div>
                    <div className="tabular-nums mt-0.5 text-sm font-black text-[#1F352B]">
                      {dailyBestVsPar !== null && dailyBestStrokes !== null
                        ? `${dailyBestStrokes} (${formatScoreVsPar(dailyBestVsPar)})`
                        : "—"}
                    </div>
                  </div>
                </div>
              </div>

              {/* Mastery Badges */}
              <div>
                <h3 className="wpa-display mb-2 flex items-center gap-1.5 text-xs font-bold text-[#345641]">
                  <Award className="h-3.5 w-3.5 text-[#C68E3F]" />
                  Mastery Badges ({meta.unlockedBadges.length}/{BADGE_DEFINITIONS.length})
                </h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {BADGE_DEFINITIONS.map((badge) => {
                    const unlocked = meta.unlockedBadges.includes(badge.id);
                    const goal = badge.goalLabel(meta);
                    return (
                      <div
                        key={badge.id}
                        className={`rounded-[5px] border-[1.5px] border-[#2B2A24] p-2.5 text-xs ${
                          unlocked ? "bg-[#D8A24A]/45" : "bg-[#E6DEC8]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="wpa-display font-bold text-[#1F352B]">{badge.title}</span>
                          <span
                            className={`tabular-nums text-[10px] font-extrabold ${
                              unlocked ? "text-[#B24C2B]" : "text-[#4E7454]"
                            }`}
                          >
                            {unlocked ? "UNLOCKED" : `${goal.pct}%`}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] font-medium text-[#2B2A24]/85">{badge.description}</p>
                        {!unlocked && (
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-[2px] border border-[#2B2A24]/30 bg-[#F4EFE1]">
                            <div
                              className="h-full bg-[#345641]"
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
                <h3 className="wpa-display mb-2 text-xs font-bold text-[#345641]">
                  Recent Rounds
                </h3>
                {history.length === 0 ? (
                  <p className="rounded-[5px] border border-[#2B2A24]/30 bg-[#E6DEC8] p-4 text-center text-xs font-semibold text-[#2B2A24]">
                    Complete a 9-hole round to record your history.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {history.slice(0, 10).map((r) => (
                      <li
                        key={r.id}
                        className="flex items-center justify-between rounded-[5px] border border-[#2B2A24] bg-[#E6DEC8] px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-bold text-[#1F352B]">
                            {getCourseName(r.courseId, r.dailyDate)}
                          </span>
                          <span className="tabular-nums ml-2 text-[11px] font-semibold text-[#4E7454]">
                            {new Date(r.completedAt).toLocaleDateString()}
                          </span>
                        </div>
                        <span className="tabular-nums font-extrabold text-[#B24C2B]">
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
