"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Calendar,
  ClipboardList,
  Compass,
  Flag,
  Leaf,
  Navigation,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { ControlDeck } from "@/components/control-deck";
import { CourseSelectScreen } from "@/components/course-select-screen";
import { HoleMap } from "@/components/hole-map";
import { LeaderboardModal } from "@/components/leaderboard-modal";
import { BetweenHoleModal, FinalScorecardModal } from "@/components/scorecard-modals";
import {
  isMuted,
  playAimTick,
  playCardSelect,
  playOutcomeSound,
  playThrowWhoosh,
  setMuted,
} from "@/lib/game/audio";
import { drawUpToHandSize, HAND_SIZE } from "@/lib/game/cards";
import { getCourseMapTheme } from "@/lib/game/course-themes";
import { getCourse, getCourseName } from "@/lib/game/courses";
import { getLocalDateKey, msUntilLocalMidnight } from "@/lib/game/daily";
import {
  advanceToHole,
  createNewRound,
  discardHandAndRedraw,
  getOrCreateGuestId,
  isValidSharedDeckRound,
  loadGuestDisplayName,
  loadLocalActiveRound,
  loadLocalHistory,
  loadLocalMeta,
  restartCurrentHole,
  saveGuestDisplayName,
  saveLocalActiveRound,
  saveLocalHistory,
  saveLocalMeta,
  summarizeRound,
} from "@/lib/game/engine";
import {
  applyCompletedRoundToMeta,
  createEmptyMeta,
  mergeMetaProgress,
  mergeRoundHistory,
  type BadgeDefinition,
} from "@/lib/game/meta";
import {
  angleBetween,
  computeShotPreview,
  dist,
  formatScoreVsPar,
  resolveThrow,
  windLabel,
} from "@/lib/game/physics";
import type {
  CourseId,
  MetaProgress,
  ResolvedThrow,
  RoundState,
  SavedRoundSummary,
  StandardCourseId,
} from "@/lib/game/types";
import { createHubBridge } from "@/lib/hub-bridge";

type ConfirmAction =
  | { kind: "restart_hole" }
  | { kind: "restart_round" }
  | { kind: "forfeit_round" }
  | { kind: "open_course_select" }
  | { kind: "switch_course"; target: CourseId };

export function DiscardsGame() {
  const [screen, setScreen] = useState<"select" | "play">("select");
  const [localDateKey, setLocalDateKey] = useState<string>(() => getLocalDateKey());
  const [round, setRound] = useState<RoundState>(() => createNewRound("pinecrest-9"));
  const [animatingThrow, setAnimatingThrow] = useState<ResolvedThrow | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    text: string;
    tone: "neutral" | "good" | "warn" | "ob";
  } | null>(null);

  const [muted, setMutedState] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [ambienceEnabled, setAmbienceEnabled] = useState(true);

  // Player / Auth / Meta state
  const [guestId, setGuestId] = useState("guest-init");
  const [signedIn, setSignedIn] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [history, setHistory] = useState<SavedRoundSummary[]>([]);
  const [meta, setMeta] = useState<MetaProgress>(() => createEmptyMeta());
  const [newlyUnlocked, setNewlyUnlocked] = useState<BadgeDefinition[]>([]);
  const [newlyUnlockedCourses, setNewlyUnlockedCourses] = useState<StandardCourseId[]>([]);
  const [resumableRound, setResumableRound] = useState<RoundState | null>(null);

  // Modals & UI drawers
  const [clubhouseOpen, setClubhouseOpen] = useState(false);
  const [clubhouseTab, setClubhouseTab] = useState<"daily" | "all-time" | "history">("daily");
  const [scorecardDrawerOpen, setScorecardDrawerOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const [dailyRolloverNotice, setDailyRolloverNotice] = useState(false);

  // Leaderboard submission state for completed round
  const [completedRoundId, setCompletedRoundId] = useState<string | null>(null);
  const [scoreSubmitted, setScoreSubmitted] = useState(false);
  const [submittingScore, setSubmittingScore] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // AI Caddy state
  const [caddyLoading, setCaddyLoading] = useState(false);
  const [caddyMessage, setCaddyMessage] = useState<string | null>(null);
  const [dockHeight, setDockHeight] = useState(184);
  const dockRef = useRef<HTMLDivElement | null>(null);

  const hubBridgeRef = useRef<ReturnType<typeof createHubBridge> | null>(null);

  // Init client preferences, local state, hub bridge, and profile/cloud progress
  useEffect(() => {
    let active = true;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMqChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onMqChange);

    const bridge = createHubBridge();
    hubBridgeRef.current = bridge;

    const hydrateClient = async () => {
      await Promise.resolve();
      if (!active) return;

      setMutedState(isMuted());
      setReducedMotion(mq.matches);
      try {
        const storedAmbience = window.localStorage.getItem("discards_ambience_v1");
        if (storedAmbience === "off") setAmbienceEnabled(false);
        else if (storedAmbience === "on") setAmbienceEnabled(true);
      } catch {
        // ignore storage errors
      }
      setGuestId(getOrCreateGuestId());
      const localName = loadGuestDisplayName();
      if (localName) setDisplayName(localName);

      const localHistory = loadLocalHistory();
      const localMeta = loadLocalMeta();
      setHistory(localHistory);
      setMeta(localMeta);

      const localActive = loadLocalActiveRound();
      if (
        localActive &&
        localActive.status !== "round_complete" &&
        (localActive.holeIndex > 0 || localActive.holeStrokes > 0)
      ) {
        setResumableRound(localActive);
      }

      try {
        const profRes = await fetch("/api/profile");
        if (!active || !profRes.ok) return;
        const data = (await profRes.json()) as {
          signedIn?: boolean;
          email?: string;
          displayName?: string;
        };
        if (!active || !data?.signedIn) return;
        setSignedIn(true);
        setUserEmail(data.email ?? null);
        if (data.displayName) setDisplayName(data.displayName);

        const progRes = await fetch("/api/progress");
        if (!active || !progRes.ok) return;
        const prog = (await progRes.json()) as {
          activeRound?: RoundState | null;
          history?: SavedRoundSummary[];
          meta?: MetaProgress | null;
        };
        if (!active || !prog) return;

        // Carry over local browser unlocks, best scores, and round history onto the signed-in account
        const mergedHistory = mergeRoundHistory(
          localHistory,
          Array.isArray(prog.history) ? prog.history : [],
        );
        setHistory(mergedHistory);
        saveLocalHistory(mergedHistory);

        const mergedMeta = mergeMetaProgress(localMeta, prog.meta);
        setMeta(mergedMeta);
        saveLocalMeta(mergedMeta);

        // Sync merged meta back to the server so guest unlocks carry over to the account
        if (JSON.stringify(mergedMeta) !== JSON.stringify(prog.meta ?? null)) {
          void fetch("/api/progress", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ meta: mergedMeta }),
          }).catch(() => {});
        }

        if (
          prog.activeRound &&
          isValidSharedDeckRound(prog.activeRound) &&
          prog.activeRound.status !== "round_complete" &&
          (prog.activeRound.holeIndex > 0 || prog.activeRound.holeStrokes > 0)
        ) {
          setResumableRound(prog.activeRound);
        }
      } catch {
        // ignore network errors during offline/static hub play
      }
    };

    void hydrateClient();

    return () => {
      active = false;
      mq.removeEventListener("change", onMqChange);
      bridge.destroy();
    };
  }, []);

  // Local-midnight rollover detection (on focus, visibilitychange, and local midnight timer)
  useEffect(() => {
    const checkDate = () => {
      const fresh = getLocalDateKey();
      setLocalDateKey((prev) => {
        if (prev !== fresh) {
          setDailyRolloverNotice(true);
          return fresh;
        }
        return prev;
      });
    };

    const timer = window.setTimeout(checkDate, msUntilLocalMidnight());
    const onVisibility = () => {
      if (document.visibilityState === "visible") checkDate();
    };
    window.addEventListener("focus", checkDate);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", checkDate);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [localDateKey]);

  const course = useMemo(
    () => getCourse(round.courseId, round.dailyDate),
    [round.courseId, round.dailyDate],
  );
  const currentHole = course.holes[round.holeIndex] ?? course.holes[0];

  const selectedDisc = useMemo(() => {
    const found = round.hand.find((c) => c.id === round.selectedDiscId);
    return found && found.cardType === "disc" ? found : null;
  }, [round.hand, round.selectedDiscId]);

  const selectedEffect = useMemo(() => {
    const found = round.hand.find((c) => c.id === round.selectedEffectId);
    return found && found.cardType === "effect" ? found : null;
  }, [round.hand, round.selectedEffectId]);

  const preview = useMemo(() => {
    if (!selectedDisc || round.status !== "playing") return null;
    return computeShotPreview(
      round.discPos,
      round.currentSurface,
      round.aimAngleRad,
      selectedDisc,
      selectedEffect,
      round.wind,
      currentHole,
    );
  }, [
    selectedDisc,
    selectedEffect,
    round.discPos,
    round.currentSurface,
    round.aimAngleRad,
    round.wind,
    round.status,
    currentHole,
  ]);

  // Persist active round locally and (when signed in) to Postgres
  const persistActiveRound = useCallback(
    (nextState: RoundState | null) => {
      saveLocalActiveRound(nextState);
      if (signedIn) {
        if (nextState) {
          void fetch("/api/progress", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ activeRound: nextState }),
          }).catch(() => {});
        } else {
          void fetch("/api/progress", { method: "DELETE" }).catch(() => {});
        }
      }
    },
    [signedIn],
  );

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    setMutedState(next);
  };

  const handleToggleAmbience = () => {
    const next = !ambienceEnabled;
    setAmbienceEnabled(next);
    try {
      window.localStorage.setItem("discards_ambience_v1", next ? "on" : "off");
    } catch {
      // ignore storage errors
    }
  };

  const handleSelectDisc = useCallback((id: string) => {
    playCardSelect(false);
    setRound((prev) => ({
      ...prev,
      selectedDiscId: prev.selectedDiscId === id ? null : id,
    }));
  }, []);

  const handleSelectEffect = useCallback((id: string) => {
    playCardSelect(true);
    setRound((prev) => ({
      ...prev,
      selectedEffectId: prev.selectedEffectId === id ? null : id,
    }));
  }, []);

  const handleDiscardHand = useCallback(() => {
    if (round.status !== "playing" || animatingThrow) return;
    playCardSelect(false);
    setResumableRound(null);
    setCaddyMessage(null);
    const { nextState, reshuffled, penaltyStrokes } = discardHandAndRedraw(round);
    setRound(nextState);
    persistActiveRound(nextState);
    if (penaltyStrokes > 0) {
      setStatusBanner({
        text: reshuffled
          ? "Redrew 7 cards (+1 stroke penalty; deck reshuffled)."
          : "Redrew 7 cards (+1 stroke penalty).",
        tone: "warn",
      });
    } else {
      setStatusBanner({
        text: reshuffled
          ? "Free redraw (effects only) — reshuffled deck and drew 7 new cards."
          : "Free redraw (effects only) — drew 7 new cards.",
        tone: "neutral",
      });
    }
  }, [round, animatingThrow, persistActiveRound]);

  const handleAimChange = useCallback((newAngleRad: number) => {
    setRound((prev) => ({ ...prev, aimAngleRad: newAngleRad }));
  }, []);

  const handleRotateAim = useCallback((deltaDeg: number) => {
    playAimTick();
    const deltaRad = (deltaDeg * Math.PI) / 180;
    setRound((prev) => ({ ...prev, aimAngleRad: prev.aimAngleRad + deltaRad }));
  }, []);

  // Pending throw resolution ref so animation callback commits exact state
  const pendingPostThrowRef = useRef<{
    resolved: ResolvedThrow;
    usedDiscId: string;
    usedEffectId: string | null;
    effectiveWind: RoundState["wind"];
  } | null>(null);

  const handleThrow = useCallback(() => {
    if (!selectedDisc || round.status !== "playing" || animatingThrow) return;
    setResumableRound(null);
    setCaddyMessage(null);
    playThrowWhoosh();

    const resolved = resolveThrow(
      round.discPos,
      round.lastInBoundsPos,
      round.currentSurface,
      round.aimAngleRad,
      selectedDisc,
      selectedEffect,
      round.wind,
      currentHole,
      round.holeStrokes,
    );

    const effectiveWind = preview?.effectiveWind ?? round.wind;
    pendingPostThrowRef.current = {
      resolved,
      usedDiscId: selectedDisc.id,
      usedEffectId: selectedEffect?.id ?? null,
      effectiveWind,
    };

    setAnimatingThrow(resolved);
  }, [selectedDisc, selectedEffect, round, animatingThrow, currentHole, preview]);

  const handleThrowAnimationComplete = useCallback(() => {
    const pending = pendingPostThrowRef.current;
    if (!pending) {
      setAnimatingThrow(null);
      return;
    }
    pendingPostThrowRef.current = null;
    const { resolved, usedDiscId, usedEffectId, effectiveWind } = pending;

    setRound((prev) => {
      const hole = getCourse(prev.courseId, prev.dailyDate).holes[prev.holeIndex];
      const playedIds = new Set<string>([usedDiscId]);
      if (usedEffectId) playedIds.add(usedEffectId);

      const remainingHand = prev.hand.filter((c) => !playedIds.has(c.id));
      const playedCards = prev.hand.filter((c) => playedIds.has(c.id));
      const nextDiscard = [...prev.discard, ...playedCards];

      const drawn = drawUpToHandSize(remainingHand, prev.deck, nextDiscard, HAND_SIZE);

      const nextShotHistory = [
        ...prev.shotHistory,
        [...resolved.flightPoints, ...resolved.rollPoints],
      ];
      const nextObMarkers = resolved.obSpot
        ? [...prev.obMarkers, resolved.obSpot]
        : prev.obMarkers;

      const isOb = resolved.outcome === "water_ob" || resolved.outcome === "path_ob";
      const nextSurface = isOb
        ? prev.currentSurface
        : resolved.outcome === "chains"
          ? "chains"
          : resolved.outcome === "fairway"
            ? "fairway"
            : "rough";

      const nextLastInBounds = isOb ? prev.lastInBoundsPos : resolved.nextDiscPos;
      const nextAim = resolved.holedOut
        ? prev.aimAngleRad
        : angleBetween(resolved.nextDiscPos, hole.basket);

      const nextBirdieStreak = resolved.holedOut
        ? resolved.holeStrokesAfter < hole.par
          ? prev.birdieStreak + 1
          : 0
        : prev.birdieStreak;

      playOutcomeSound(resolved.outcome, nextBirdieStreak);

      const nextHoleScores = resolved.holedOut
        ? [
            ...prev.holeScores.filter((h) => h.holeNumber !== hole.number),
            {
              holeNumber: hole.number,
              par: hole.par,
              strokes: resolved.holeStrokesAfter,
              obCount: prev.holeObCount + (isOb ? 1 : 0),
              treeHits: prev.holeTreeHits + (resolved.outcome === "tree_hit" ? 1 : 0),
            },
          ]
        : prev.holeScores;

      const updated: RoundState = {
        ...prev,
        discPos: resolved.nextDiscPos,
        lastInBoundsPos: nextLastInBounds,
        currentSurface: nextSurface,
        holeStrokes: resolved.holeStrokesAfter,
        holeObCount: prev.holeObCount + (isOb ? 1 : 0),
        holeTreeHits: prev.holeTreeHits + (resolved.outcome === "tree_hit" ? 1 : 0),
        wind: effectiveWind,
        aimAngleRad: nextAim,
        hand: drawn.hand,
        deck: drawn.deck,
        discard: drawn.discard,
        selectedDiscId: null,
        selectedEffectId: null,
        holeScores: nextHoleScores,
        shotHistory: nextShotHistory,
        obMarkers: nextObMarkers,
        status: resolved.holedOut ? "hole_complete" : "playing",
        lastThrow: resolved,
        birdieStreak: nextBirdieStreak,
      };

      const shuffleNote = drawn.reshuffled ? " (Deck reshuffled!)" : "";
      setStatusBanner({
        text: `${resolved.message}${shuffleNote}`,
        tone:
          resolved.outcome === "chains"
            ? "good"
            : isOb
              ? "ob"
              : resolved.outcome === "tree_hit" || resolved.outcome === "rough"
                ? "warn"
                : "neutral",
      });

      persistActiveRound(updated);
      return updated;
    });

    setAnimatingThrow(null);
  }, [persistActiveRound]);

  const finalizeCompletedRound = useCallback(
    (finalState: RoundState) => {
      const summary = summarizeRound(finalState);
      setCompletedRoundId(summary.id);
      setScoreSubmitted(false);
      setSubmitError(null);

      // Update history & meta
      setHistory((prev) => {
        const next = [summary, ...prev].slice(0, 40);
        saveLocalHistory(next);
        return next;
      });

      setMeta((prev) => {
        const {
          next,
          newlyUnlocked: unlocked,
          newlyUnlockedCourses: unlockedCourses,
        } = applyCompletedRoundToMeta(prev, finalState.courseId, finalState.holeScores);
        saveLocalMeta(next);
        setNewlyUnlocked(unlocked);
        setNewlyUnlockedCourses(unlockedCourses);

        if (signedIn) {
          void fetch("/api/progress", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ activeRound: null, meta: next }),
          }).catch(() => {});
        }
        return next;
      });

      persistActiveRound(null);

      // Auto-submit for signed-in users with a display name
      if (signedIn && displayName.trim()) {
        void fetch("/api/leaderboard", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            roundId: summary.id,
            courseId: summary.courseId,
            dailyDate: summary.dailyDate,
            totalStrokes: summary.totalStrokes,
            totalPar: summary.totalPar,
            holeScores: summary.holeScores,
            displayName: displayName.trim(),
          }),
        })
          .then((res) => {
            if (res.ok) setScoreSubmitted(true);
          })
          .catch(() => {});
      }

      // Report daily progress to Game Hub bridge if embedded
      if (finalState.courseId === "daily-9" && finalState.dailyDate) {
        const vsPar = summary.scoreVsPar;
        void hubBridgeRef.current?.reportProgress({
          date: finalState.dailyDate,
          status: "solved",
          summaryNote: `Daily 9: ${summary.totalStrokes} (${formatScoreVsPar(vsPar)})`,
          metrics: {
            score: summary.totalStrokes,
            moves: summary.totalStrokes,
            medal: vsPar <= -2 ? "gold" : vsPar <= 0 ? "silver" : "bronze",
          },
          updatedAt: new Date().toISOString(),
        });
        void hubBridgeRef.current?.notifyBreakPoint("round_complete");
      }
    },
    [signedIn, displayName, persistActiveRound],
  );

  const handleNextHole = useCallback(() => {
    setStatusBanner(null);
    setCaddyMessage(null);
    if (round.holeIndex >= course.holes.length - 1) {
      const doneState: RoundState = { ...round, status: "round_complete" };
      setRound(doneState);
      finalizeCompletedRound(doneState);
    } else {
      const nextState = advanceToHole(round, round.holeIndex + 1);
      setRound(nextState);
      persistActiveRound(nextState);
    }
  }, [round, course.holes.length, finalizeCompletedRound, persistActiveRound]);

  const startFreshRound = useCallback(
    (courseId: CourseId) => {
      const fresh = createNewRound(courseId, courseId === "daily-9" ? localDateKey : undefined);
      setRound(fresh);
      setScreen("play");
      setAnimatingThrow(null);
      setStatusBanner(null);
      setCaddyMessage(null);
      setNewlyUnlocked([]);
      setNewlyUnlockedCourses([]);
      setScoreSubmitted(false);
      setSubmitError(null);
      setDailyRolloverNotice(false);
      setResumableRound(null);
      persistActiveRound(null);
    },
    [localDateKey, persistActiveRound],
  );

  const handleResumeSavedRound = useCallback(() => {
    if (!resumableRound) return;
    setRound(resumableRound);
    setScreen("play");
    setResumableRound(null);
    setStatusBanner({
      text: `Resumed ${getCourseName(resumableRound.courseId, resumableRound.dailyDate)} on Hole ${resumableRound.holeIndex + 1}.`,
      tone: "neutral",
    });
  }, [resumableRound]);

  const handleConfirmAction = () => {
    if (!confirmAction) return;
    if (confirmAction.kind === "restart_hole") {
      const reset = restartCurrentHole(round);
      setRound(reset);
      setStatusBanner({
        text: `Restarted Hole ${currentHole.number} on ${course.name}.`,
        tone: "neutral",
      });
      persistActiveRound(reset);
    } else if (confirmAction.kind === "restart_round") {
      startFreshRound(round.courseId);
    } else if (confirmAction.kind === "forfeit_round") {
      persistActiveRound(null);
      setResumableRound(null);
      setAnimatingThrow(null);
      setStatusBanner(null);
      setScreen("select");
    } else if (confirmAction.kind === "open_course_select") {
      setScreen("select");
    } else if (confirmAction.kind === "switch_course") {
      startFreshRound(confirmAction.target);
    }
    setConfirmAction(null);
    setMenuOpen(false);
  };

  const requestOpenCourseSelect = () => {
    const hasProgress = round.holeIndex > 0 || round.holeStrokes > 0;
    if (hasProgress && round.status !== "round_complete") {
      setConfirmAction({ kind: "open_course_select" });
    } else {
      setScreen("select");
    }
  };

  const requestCourseSwitch = (target: CourseId) => {
    if (target === round.courseId && !dailyRolloverNotice) return;
    const hasProgress = round.holeIndex > 0 || round.holeStrokes > 0;
    if (hasProgress && round.status !== "round_complete") {
      setConfirmAction({ kind: "switch_course", target });
    } else {
      startFreshRound(target);
    }
  };

  const handleSubmitLeaderboard = async (nameRaw: string) => {
    const trimmed = nameRaw.trim();
    if (!trimmed) return;
    setSubmittingScore(true);
    setSubmitError(null);

    if (!signedIn) {
      saveGuestDisplayName(trimmed);
    }
    setDisplayName(trimmed);

    const summary = summarizeRound(round, completedRoundId ?? undefined);
    try {
      const res = await fetch("/api/leaderboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roundId: summary.id,
          courseId: summary.courseId,
          dailyDate: summary.dailyDate,
          totalStrokes: summary.totalStrokes,
          totalPar: summary.totalPar,
          holeScores: summary.holeScores,
          displayName: trimmed,
          guestId: signedIn ? undefined : guestId,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setSubmitError(data.error || "Could not post score right now.");
      } else {
        setScoreSubmitted(true);
      }
    } catch {
      setSubmitError("Network error while posting score.");
    } finally {
      setSubmittingScore(false);
    }
  };

  const handleAskCaddy = async () => {
    setCaddyLoading(true);
    setCaddyMessage(null);
    try {
      const res = await fetch("/api/caddy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          holeNumber: currentHole.number,
          holeName: currentHole.name,
          par: currentHole.par,
          distanceToBasketFt: Math.round(dist(round.discPos, currentHole.basket)),
          surface: round.currentSurface,
          windMph: round.wind.speedMph,
          windDir: windLabel(round.wind.directionDeg),
          hand: round.hand
            .filter((c) => c.cardType === "disc")
            .map((c) => `${c.shortName} (${c.name}, ${c.powerFt}ft, ±${c.variabilityFt}ft)`),
          effects: round.hand
            .filter((c) => c.cardType === "effect")
            .map((e) => `${e.name} (${e.shortTag})`),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; tip?: string; message?: string };
      if (data.ok && data.tip) {
        setCaddyMessage(data.tip);
      } else {
        setCaddyMessage(data.message || "AI Caddy is unavailable right now.");
      }
    } catch {
      setCaddyMessage("Could not reach AI Caddy right now.");
    } finally {
      setCaddyLoading(false);
    }
  };

  // Measure docked bottom controls height so HoleMap centers the hole & disc in the unobstructed region
  useEffect(() => {
    const el = dockRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const h = Math.round(entry.contentRect.height);
        if (h > 60) setDockHeight(Math.min(360, h));
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Keyboard controls for aim, card selection, and throw
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        screen !== "play" ||
        e.defaultPrevented ||
        clubhouseOpen ||
        scorecardDrawerOpen ||
        confirmAction ||
        round.status !== "playing" ||
        animatingThrow
      ) {
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        handleRotateAim(e.shiftKey ? -10 : -2);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleRotateAim(e.shiftKey ? 10 : 2);
      } else if (e.key >= "1" && e.key <= "7") {
        const card = round.hand[Number(e.key) - 1];
        if (card) {
          if (card.cardType === "disc") {
            handleSelectDisc(card.id);
          } else {
            handleSelectEffect(card.id);
          }
        }
      } else if (e.key === "Enter" || e.key === " ") {
        if (tag === "BUTTON") return;
        e.preventDefault();
        handleThrow();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    screen,
    clubhouseOpen,
    scorecardDrawerOpen,
    confirmAction,
    round.status,
    round.hand,
    animatingThrow,
    handleRotateAim,
    handleSelectDisc,
    handleSelectEffect,
    handleThrow,
  ]);

  const completedStrokes = round.holeScores.reduce((s, h) => s + h.strokes, 0);
  const completedPar = round.holeScores.reduce((s, h) => s + h.par, 0);
  const cumulativeVsPar = completedStrokes - completedPar;
  const showFirstThrowHint = round.holeIndex === 0 && round.holeStrokes === 0 && round.status === "playing";
  const effectiveWind = preview?.effectiveWind ?? round.wind;
  const windModified =
    effectiveWind.speedMph !== round.wind.speedMph ||
    effectiveWind.directionDeg !== round.wind.directionDeg;
  const distToPinFt = Math.round(dist(round.discPos, currentHole.basket));

  const lieBadge =
    round.currentSurface === "tee"
      ? { label: "TEE", cls: "bg-emerald-500/25 text-emerald-200 border-emerald-400/35" }
      : round.currentSurface === "fairway"
        ? { label: "FAIRWAY", cls: "bg-emerald-500/25 text-emerald-200 border-emerald-400/35" }
        : round.currentSurface === "rough"
          ? { label: "ROUGH (-12%)", cls: "bg-amber-500/25 text-amber-200 border-amber-400/40" }
          : { label: "CHAINS", cls: "bg-amber-400/30 text-amber-200 border-amber-300/50" };

  if (screen === "select") {
    return (
      <>
        <CourseSelectScreen
          meta={meta}
          localDateKey={localDateKey}
          resumableRound={resumableRound}
          newlyUnlockedCourses={newlyUnlockedCourses}
          signedIn={signedIn}
          userEmail={userEmail}
          onStartCourse={(cid) => startFreshRound(cid)}
          onResumeRound={handleResumeSavedRound}
          onDismissResumable={() => {
            setResumableRound(null);
            persistActiveRound(null);
          }}
          onOpenClubhouse={() => {
            setClubhouseTab("all-time");
            setClubhouseOpen(true);
          }}
        />
        {clubhouseOpen && (
          <LeaderboardModal
            open={clubhouseOpen}
            initialTab={clubhouseTab}
            initialCourseId={round.courseId === "daily-9" ? "pinecrest-9" : round.courseId}
            localDateKey={localDateKey}
            guestId={guestId}
            signedIn={signedIn}
            userEmail={userEmail}
            displayName={displayName}
            history={history}
            meta={meta}
            onDisplayNameSaved={(newName) => {
              setDisplayName(newName);
              if (!signedIn) saveGuestDisplayName(newName);
            }}
            onClose={() => setClubhouseOpen(false)}
          />
        )}
      </>
    );
  }

  const mapTheme = getCourseMapTheme(round.courseId);

  return (
    <div
      style={{ backgroundColor: mapTheme.backdrop }}
      className="relative h-[100dvh] w-full overflow-hidden text-slate-900"
    >
      {/* Full-Screen Edge-to-Edge Interactive Top-Down Hole Map */}
      <HoleMap
        courseId={round.courseId}
        hole={currentHole}
        discPos={round.discPos}
        currentSurface={round.currentSurface}
        aimAngleRad={round.aimAngleRad}
        preview={preview}
        shotHistory={round.shotHistory}
        obMarkers={round.obMarkers}
        animatingThrow={animatingThrow}
        reducedMotion={reducedMotion}
        ambienceEnabled={ambienceEnabled}
        topInsetPx={84}
        bottomInsetPx={dockHeight}
        onAimChange={handleAimChange}
        onThrowAnimationComplete={handleThrowAnimationComplete}
        showFirstThrowHint={showFirstThrowHint}
      />

      {/* Floating Translucent Top HUD (pointer-events-none outside pills so map stays draggable) */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex flex-col gap-1.5 bg-gradient-to-b from-slate-950/70 via-slate-950/25 to-transparent px-2.5 pt-[max(0.5rem,env(safe-area-inset-top))] pb-3 text-white sm:px-4">
        <div className="flex items-center justify-between gap-1 sm:gap-1.5">
          {/* Left: Brand + Course Switcher */}
          <div className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-white/15 bg-slate-950/72 p-1 shadow-lg backdrop-blur-md sm:gap-1.5">
            <div className="hidden items-center gap-1.5 pl-1 sm:flex">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-amber-400 text-xs font-black text-emerald-950 shadow-xs">
                D
              </span>
              <span className="text-xs font-black tracking-tight">Discards</span>
            </div>

            <div className="flex rounded-xl bg-white/10 p-0.5 text-[10px] font-bold sm:text-[11px]">
              <button
                type="button"
                onClick={requestOpenCourseSelect}
                title={`Current course: ${course.name} — tap to choose another course`}
                className="flex items-center gap-1 rounded-lg bg-emerald-500 px-1.5 py-1 text-slate-950 shadow-xs transition hover:bg-emerald-400 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none sm:px-2"
              >
                <Compass className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="max-w-[82px] truncate sm:max-w-[120px]">{course.shortName}</span>
              </button>
              {round.courseId !== "daily-9" && (
                <button
                  type="button"
                  onClick={() => requestCourseSwitch("daily-9")}
                  className="flex items-center gap-0.5 rounded-lg px-1.5 py-1 text-emerald-100 transition hover:text-white focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none sm:gap-1 sm:px-2"
                >
                  <Calendar className="h-3 w-3" />
                  Daily
                </button>
              )}
            </div>
          </div>

          {/* Center: Hole / Par / Shot / Scorecard Pill */}
          <div className="pointer-events-auto flex items-center gap-1.5 rounded-2xl border border-white/15 bg-slate-950/72 px-2 py-1 text-xs shadow-lg backdrop-blur-md sm:gap-2 sm:px-2.5">
            <div className="leading-tight">
              <div className="text-[11px] font-extrabold sm:text-xs">
                H{currentHole.number}
                <span className="hidden text-emerald-200 md:inline"> · {currentHole.name}</span>
              </div>
              <div className="text-[9px] font-semibold text-emerald-200 sm:text-[10px]">
                Par {currentHole.par} · Shot {round.holeStrokes + (round.status === "playing" ? 1 : 0)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setScorecardDrawerOpen(true)}
              aria-label="Open scorecard"
              className="flex h-7 items-center gap-1 rounded-xl border border-amber-300/35 bg-amber-400/15 px-1.5 text-[11px] font-extrabold text-amber-300 transition hover:bg-amber-400/25 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none sm:h-8 sm:px-2 sm:text-xs"
            >
              <ClipboardList className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              <span>{formatScoreVsPar(cumulativeVsPar)}</span>
            </button>
          </div>

          {/* Right: Clubhouse, Mute, Restart Menu */}
          <div className="pointer-events-auto flex items-center gap-0.5 rounded-2xl border border-white/15 bg-slate-950/72 p-0.5 shadow-lg backdrop-blur-md sm:p-1">
            <button
              type="button"
              onClick={() => {
                setClubhouseTab(round.courseId === "daily-9" ? "daily" : "all-time");
                setClubhouseOpen(true);
              }}
              aria-label="Open leaderboards and profile"
              title="Leaderboards & Profile"
              className="flex h-7 w-7 items-center justify-center rounded-xl text-emerald-100 transition hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none sm:h-8 sm:w-8"
            >
              <Trophy className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
            <button
              type="button"
              onClick={handleToggleAmbience}
              aria-pressed={!reducedMotion && ambienceEnabled}
              aria-label={
                reducedMotion
                  ? "Map ambience disabled by system reduced-motion setting"
                  : ambienceEnabled
                    ? "Turn map ambience off"
                    : "Turn map ambience on"
              }
              title={
                reducedMotion
                  ? "Map ambience: Off (system Reduced Motion)"
                  : ambienceEnabled
                    ? "Map ambience: On — tap to pause foliage & water motion"
                    : "Map ambience: Off — tap to enable foliage & water motion"
              }
              className={`flex h-7 w-7 items-center justify-center rounded-xl transition hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none sm:h-8 sm:w-8 ${
                !reducedMotion && ambienceEnabled ? "text-emerald-300" : "text-slate-400"
              }`}
            >
              <Leaf className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? "Unmute sound effects" : "Mute sound effects"}
              title={muted ? "Unmute" : "Mute"}
              className="flex h-7 w-7 items-center justify-center rounded-xl text-emerald-100 transition hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none sm:h-8 sm:w-8"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5 text-rose-300 sm:h-4 sm:w-4" /> : <Volume2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-label="Round options"
                title="Restart or forfeit"
                className="flex h-7 w-7 items-center justify-center rounded-xl text-emerald-100 transition hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none sm:h-8 sm:w-8"
              >
                <RotateCcw className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>
              {menuOpen && (
                <div className="absolute top-10 right-0 z-50 w-52 rounded-xl border border-stone-200 bg-white p-1.5 text-xs font-bold text-slate-800 shadow-xl animate-notice-in">
                  <button
                    type="button"
                    onClick={handleToggleAmbience}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left hover:bg-stone-100"
                  >
                    <span className="flex items-center gap-2">
                      <Leaf
                        className={`h-3.5 w-3.5 ${
                          !reducedMotion && ambienceEnabled ? "text-emerald-600" : "text-slate-400"
                        }`}
                      />
                      Map Ambience
                    </span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
                        reducedMotion
                          ? "bg-slate-100 text-slate-500"
                          : ambienceEnabled
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {reducedMotion ? "Reduced" : ambienceEnabled ? "On" : "Off"}
                    </span>
                  </button>
                  <div className="my-1 border-t border-stone-200" />
                  <button
                    type="button"
                    onClick={() => setConfirmAction({ kind: "restart_hole" })}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left hover:bg-stone-100"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-emerald-700" />
                    Restart Hole {currentHole.number}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmAction({ kind: "restart_round" })}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left hover:bg-stone-100"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-amber-600" />
                    Restart Full Round
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmAction({ kind: "forfeit_round" })}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-rose-600 hover:bg-rose-50"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    Forfeit Round
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Floating Wind Compass & Lie/Distance Readout Pills */}
        <div className="flex items-start justify-between gap-2">
          <div
            className="pointer-events-auto flex items-center gap-2 rounded-xl border border-white/15 bg-slate-950/72 px-2.5 py-1 text-white shadow-md backdrop-blur-md"
            title="Current wind direction and speed (affects disc flight)"
          >
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10">
              <Navigation
                className="h-3.5 w-3.5 text-sky-300 transition-transform duration-300"
                style={{ transform: `rotate(${effectiveWind.directionDeg}deg)` }}
                aria-hidden="true"
              />
            </div>
            <div className="leading-tight">
              <div className="text-[9px] font-bold tracking-wider uppercase text-slate-300">
                Wind {windModified ? "(FX)" : ""}
              </div>
              <div className="text-[11px] font-extrabold">
                {effectiveWind.speedMph === 0
                  ? "Calm"
                  : `${effectiveWind.speedMph} mph ${windLabel(effectiveWind.directionDeg)}`}
              </div>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-950/72 px-2.5 py-1 text-white shadow-md backdrop-blur-md">
            <span className="text-[11px] font-extrabold">{distToPinFt} ft</span>
            <span className="text-[10px] text-slate-300">to pin</span>
            <span
              className={`rounded-md border px-1.5 py-0.5 text-[9px] font-black tracking-wide ${lieBadge.cls}`}
            >
              {lieBadge.label}
            </span>
          </div>
        </div>

        {/* Non-blocking Floating Resume Saved Round or Midnight Rollover Notices */}
        {resumableRound && (
          <div className="pointer-events-auto mx-auto flex w-full max-w-lg items-center justify-between gap-2 rounded-xl border border-amber-300/60 bg-amber-100/95 px-3 py-1.5 text-xs font-semibold text-amber-950 shadow-lg backdrop-blur-md">
            <span>
              Unfinished {getCourseName(resumableRound.courseId, resumableRound.dailyDate)} round on
              Hole {resumableRound.holeIndex + 1}.
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setRound(resumableRound);
                  setResumableRound(null);
                }}
                className="rounded-lg bg-amber-800 px-2.5 py-1 text-[11px] font-extrabold text-white hover:bg-amber-900"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={() => {
                  setResumableRound(null);
                  persistActiveRound(null);
                }}
                className="rounded-lg px-1.5 py-1 text-[11px] text-amber-800 hover:bg-amber-200"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {dailyRolloverNotice && (
          <div className="pointer-events-auto mx-auto flex w-full max-w-lg items-center justify-between gap-2 rounded-xl border border-cyan-300/60 bg-cyan-100/95 px-3 py-1.5 text-xs font-semibold text-cyan-950 shadow-lg backdrop-blur-md">
            <span>New local day ({localDateKey})! Today&apos;s Daily 9 challenge is live.</span>
            <button
              type="button"
              onClick={() => startFreshRound("daily-9")}
              className="rounded-lg bg-cyan-800 px-2.5 py-1 text-[11px] font-extrabold text-white hover:bg-cyan-900"
            >
              Play Today&apos;s Daily 9
            </button>
          </div>
        )}
      </header>

      {/* Floating Throw Result Toast positioned cleanly above the docked card strip */}
      {statusBanner && round.status === "playing" && (
        <div
          role="status"
          aria-live="polite"
          style={{ bottom: `${dockHeight + 10}px` }}
          className={`pointer-events-auto absolute left-2.5 right-14 z-20 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-bold shadow-lg backdrop-blur-md animate-notice-in sm:right-auto sm:max-w-md ${
            statusBanner.tone === "ob"
              ? "border-rose-300 bg-rose-950/90 text-rose-100"
              : statusBanner.tone === "warn"
                ? "border-amber-300 bg-amber-950/90 text-amber-100"
                : statusBanner.tone === "good"
                  ? "border-emerald-300 bg-emerald-950/90 text-emerald-100"
                  : "border-white/20 bg-slate-950/85 text-white"
          }`}
        >
          <span>{statusBanner.text}</span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            aria-label="Dismiss status"
            className="shrink-0 rounded p-0.5 opacity-75 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Permanently Docked Bottom Controls & Physical Card Hand Overlay */}
      <div ref={dockRef} className="pointer-events-none absolute inset-x-0 bottom-0 z-20">
        <ControlDeck
          hand={round.hand}
          deckCount={round.deck.length}
          discardCount={round.discard.length}
          selectedDiscId={round.selectedDiscId}
          selectedEffectId={round.selectedEffectId}
          aimAngleRad={round.aimAngleRad}
          preview={preview}
          disabled={round.status !== "playing" || Boolean(animatingThrow)}
          onSelectDisc={handleSelectDisc}
          onSelectEffect={handleSelectEffect}
          onRotateAim={handleRotateAim}
          onThrow={handleThrow}
          onDiscardHand={handleDiscardHand}
          onAskCaddy={() => void handleAskCaddy()}
          caddyLoading={caddyLoading}
          caddyMessage={caddyMessage}
          onClearCaddy={() => setCaddyMessage(null)}
        />
      </div>

      {/* Between-Hole Summary */}
      {round.status === "hole_complete" && (
        <BetweenHoleModal
          courseName={course.name}
          holeNumber={currentHole.number}
          holeName={currentHole.name}
          par={currentHole.par}
          strokes={round.holeStrokes}
          obCount={round.holeObCount}
          cumulativeVsPar={cumulativeVsPar}
          isLastHole={round.holeIndex >= course.holes.length - 1}
          onNextHole={handleNextHole}
        />
      )}

      {/* Final Scorecard Modal */}
      {round.status === "round_complete" && (
        <FinalScorecardModal
          course={course}
          holeScores={round.holeScores}
          meta={meta}
          newlyUnlocked={newlyUnlocked}
          newlyUnlockedCourses={newlyUnlockedCourses}
          signedIn={signedIn}
          displayName={displayName}
          scoreSubmitted={scoreSubmitted}
          submittingScore={submittingScore}
          submitError={submitError}
          onSubmitLeaderboard={(name) => void handleSubmitLeaderboard(name)}
          onOpenLeaderboard={() => {
            setClubhouseTab(round.courseId === "daily-9" ? "daily" : "all-time");
            setClubhouseOpen(true);
          }}
          onPlayAgain={() => startFreshRound(round.courseId)}
          onOpenCourseSelect={() => setScreen("select")}
          onPlayCourse={(cid) => startFreshRound(cid)}
        />
      )}

      {/* In-Progress Scorecard Drawer */}
      {scorecardDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Current Scorecard"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-2xl animate-notice-in">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-black text-slate-900">{course.name} Scorecard</h2>
                <p className="text-xs text-slate-500">{course.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setScorecardDrawerOpen(false)}
                aria-label="Close scorecard"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 overflow-x-auto rounded-xl border border-stone-200">
              <table className="w-full text-center text-xs">
                <thead className="bg-stone-100 text-[10px] font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-2 py-2 text-left">Hole</th>
                    {course.holes.map((h) => (
                      <th key={h.number} className="px-1 py-2">
                        {h.number}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200 font-semibold">
                  <tr>
                    <td className="px-2 py-1.5 text-left text-slate-500">Par</td>
                    {course.holes.map((h) => (
                      <td key={h.number} className="px-1 py-1.5 text-slate-600">
                        {h.par}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-2 py-2 text-left text-slate-900">Score</td>
                    {course.holes.map((h) => {
                      const entry = round.holeScores.find((s) => s.holeNumber === h.number);
                      return (
                        <td key={h.number} className="px-1 py-2 font-bold text-slate-900">
                          {entry ? entry.strokes : h.number === currentHole.number ? "·" : "—"}
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>

            <p className="mt-3 text-xs text-slate-500">
              Tip: Use keyboard <kbd className="rounded bg-stone-100 px-1 font-mono">←/→</kbd> to aim
              (hold <kbd className="rounded bg-stone-100 px-1 font-mono">Shift</kbd> for ±10°),{" "}
              <kbd className="rounded bg-stone-100 px-1 font-mono">1–5</kbd> for cards,{" "}
              <kbd className="rounded bg-stone-100 px-1 font-mono">Q/W/E</kbd> for effects, and{" "}
              <kbd className="rounded bg-stone-100 px-1 font-mono">Space</kbd> to throw.
            </p>
          </div>
        </div>
      )}

      {/* Restart / Forfeit / Switch Confirmation Dialog */}
      {confirmAction && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm action"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-5 shadow-2xl animate-notice-in">
            <h2 className="text-base font-black text-slate-900">
              {confirmAction.kind === "restart_hole"
                ? `Restart Hole ${currentHole.number} on ${course.name}?`
                : confirmAction.kind === "forfeit_round"
                  ? `Forfeit ${course.name} Round?`
                  : confirmAction.kind === "open_course_select"
                    ? `Leave ${course.name} for Course Select?`
                    : confirmAction.kind === "switch_course"
                      ? `Switch from ${course.name} to ${getCourseName(confirmAction.target)}?`
                      : `Restart Full Round on ${course.name}?`}
            </h2>
            <p className="mt-1.5 text-xs text-slate-600">
              {confirmAction.kind === "restart_hole"
                ? `Your strokes on Hole ${currentHole.number} of ${course.name} will reset to 0.`
                : confirmAction.kind === "open_course_select"
                  ? `Your unfinished ${course.name} round stays saved so you can resume it from Course Select.`
                  : confirmAction.kind === "forfeit_round"
                    ? `Your current ${course.name} round progress will be discarded and you will return to Course Select.`
                    : `Your current ${course.name} round progress will be discarded and a fresh 9-hole round will start.`}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="h-10 rounded-xl border border-stone-300 px-4 text-xs font-bold text-slate-700 hover:bg-stone-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmAction}
                className="h-10 rounded-xl bg-rose-600 px-4 text-xs font-extrabold text-white hover:bg-rose-700"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clubhouse / Leaderboard / History / Profile Modal */}
      {clubhouseOpen && (
        <LeaderboardModal
          open={clubhouseOpen}
          initialTab={clubhouseTab}
          initialCourseId={round.courseId === "daily-9" ? "pinecrest-9" : round.courseId}
          localDateKey={localDateKey}
          guestId={guestId}
          signedIn={signedIn}
          userEmail={userEmail}
          displayName={displayName}
          history={history}
          meta={meta}
          onDisplayNameSaved={(newName) => {
            setDisplayName(newName);
            if (!signedIn) saveGuestDisplayName(newName);
          }}
          onClose={() => setClubhouseOpen(false)}
        />
      )}
    </div>
  );
}
