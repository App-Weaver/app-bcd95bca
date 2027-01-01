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
  Sparkles,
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
  hasFreeRedrawCard,
  hasOnlyEffectCards,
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
  undoLastThrowWithCard,
} from "@/lib/game/engine";
import {
  applyCompletedRoundToMeta,
  createEmptyMeta,
  mergeMetaProgress,
  mergeRoundHistory,
  reconcileMetaWithHistory,
  type BadgeDefinition,
} from "@/lib/game/meta";
import {
  angleBetween,
  classifySurface,
  computeShotPreview,
  dist,
  formatScoreVsPar,
  resolveThrow,
  shiftPrairieWind,
  windLabel,
} from "@/lib/game/physics";
import {
  CURRENT_BALANCE_VERSION,
  type CourseId,
  type MetaProgress,
  type ResolvedThrow,
  type RoundState,
  type SavedRoundSummary,
  type StandardCourseId,
} from "@/lib/game/types";
import { createHubBridge } from "@/lib/hub-bridge";

type TutorialStep = "pick_disc" | "aim_and_wind" | "effect_or_throw" | "throw_done" | null;
const TUTORIAL_STORAGE_KEY = "discards_first_throw_tutorial_v1";

type ConfirmAction =
  | { kind: "restart_hole" }
  | { kind: "restart_round" }
  | { kind: "forfeit_round" }
  | { kind: "open_course_select" }
  | { kind: "switch_course"; target: CourseId }
  | { kind: "redraw_hand" }
  | { kind: "undo_throw"; undoCardId: string };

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

  // Card fan-in animation generation (incremented when starting a round or redrawing hand)
  const [dealKey, setDealKey] = useState(1);
  const [dockHeight, setDockHeight] = useState(184);
  const [tutorialStep, setTutorialStep] = useState<TutorialStep>(null);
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
      const localMeta = reconcileMetaWithHistory(loadLocalMeta(), localHistory);
      setHistory(localHistory);
      setMeta(localMeta);
      saveLocalMeta(localMeta);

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

        const mergedMeta = reconcileMetaWithHistory(
          mergeMetaProgress(localMeta, prog.meta),
          mergedHistory,
        );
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
          setResumableRound({
            ...prog.activeRound,
            balanceVersion: prog.activeRound.balanceVersion ?? 1,
          });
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

  const roundBalanceVersion = round.balanceVersion ?? 1;

  const course = useMemo(
    () => getCourse(round.courseId, round.dailyDate, roundBalanceVersion),
    [round.courseId, round.dailyDate, roundBalanceVersion],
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
      roundBalanceVersion,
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
    roundBalanceVersion,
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

  const dismissTutorial = useCallback(() => {
    setTutorialStep(null);
    try {
      window.localStorage.setItem(TUTORIAL_STORAGE_KEY, "done");
    } catch {
      // ignore
    }
  }, []);

  const handleSelectDisc = useCallback((id: string) => {
    playCardSelect(false);
    setRound((prev) => {
      const nextSelected = prev.selectedDiscId === id ? null : id;
      setTutorialStep((step) => {
        if (step === "pick_disc" && nextSelected) return "aim_and_wind";
        if (step === "throw_done") {
          try {
            window.localStorage.setItem(TUTORIAL_STORAGE_KEY, "done");
          } catch {
            // ignore
          }
          return null;
        }
        return step;
      });
      return {
        ...prev,
        selectedDiscId: nextSelected,
      };
    });
  }, []);

  const handleSelectEffect = useCallback((id: string) => {
    playCardSelect(true);
    setTutorialStep((step) => (step === "aim_and_wind" ? "effect_or_throw" : step));
    setRound((prev) => ({
      ...prev,
      selectedEffectId: prev.selectedEffectId === id ? null : id,
    }));
  }, []);

  const handleDiscardHand = useCallback(() => {
    if (round.status !== "playing" || animatingThrow) return;
    playCardSelect(false);
    setResumableRound(null);
    const { nextState, reshuffled, penaltyStrokes, usedFreeRedrawCard } =
      discardHandAndRedraw(round);
    setRound(nextState);
    setDealKey((k) => k + 1);
    persistActiveRound(nextState);
    if (penaltyStrokes > 0) {
      setStatusBanner({
        text: reshuffled
          ? "Redrew 7 cards (+1 stroke penalty; deck reshuffled)."
          : "Redrew 7 cards (+1 stroke penalty).",
        tone: "warn",
      });
    } else if (usedFreeRedrawCard) {
      setStatusBanner({
        text: reshuffled
          ? "Played Free Redraw — drew 7 fresh cards with no penalty (deck reshuffled)."
          : "Played Free Redraw — drew 7 fresh cards with no penalty.",
        tone: "good",
      });
    } else if (round.hasRedrawnSinceLastThrow) {
      setStatusBanner({
        text: reshuffled
          ? "Redrew 7 cards (free — no extra penalty before throwing; deck reshuffled)."
          : "Redrew 7 cards (free — no extra penalty before throwing).",
        tone: "good",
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

  const handleUndoThrow = useCallback(
    (undoCardId: string) => {
      if (round.status !== "playing" || animatingThrow) return;
      const result = undoLastThrowWithCard(round, undoCardId);
      if (!result) return;
      playCardSelect(true);
      setResumableRound(null);
      setRound(result.nextState);
      persistActiveRound(result.nextState);
      setStatusBanner({
        text: `Mulligan! Undid your last throw and returned ${result.restoredCount} card${result.restoredCount === 1 ? "" : "s"} to your hand.`,
        tone: "good",
      });
    },
    [round, animatingThrow, persistActiveRound],
  );

  const requestDiscardHand = useCallback(() => {
    if (round.status !== "playing" || animatingThrow) return;
    setConfirmAction({ kind: "redraw_hand" });
  }, [round.status, animatingThrow]);

  const requestUndoThrow = useCallback(
    (undoCardId: string) => {
      if (round.status !== "playing" || animatingThrow || !round.lastThrowUndo) return;
      setConfirmAction({ kind: "undo_throw", undoCardId });
    },
    [round.status, animatingThrow, round.lastThrowUndo],
  );

  const handleAimChange = useCallback((newAngleRad: number) => {
    setTutorialStep((step) => (step === "aim_and_wind" ? "effect_or_throw" : step));
    setRound((prev) => ({ ...prev, aimAngleRad: newAngleRad }));
  }, []);

  const handleRotateAim = useCallback((deltaDeg: number) => {
    playAimTick();
    setTutorialStep((step) => (step === "aim_and_wind" ? "effect_or_throw" : step));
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
      Math.random,
      roundBalanceVersion,
    );

    const effectiveWind = preview?.effectiveWind ?? round.wind;
    pendingPostThrowRef.current = {
      resolved,
      usedDiscId: selectedDisc.id,
      usedEffectId: selectedEffect?.id ?? null,
      effectiveWind,
    };

    setAnimatingThrow(resolved);
    setTutorialStep((step) => {
      if (step === "pick_disc" || step === "aim_and_wind" || step === "effect_or_throw") {
        try {
          window.localStorage.setItem(TUTORIAL_STORAGE_KEY, "done");
        } catch {
          // ignore
        }
        return "throw_done";
      }
      return step;
    });
  }, [selectedDisc, selectedEffect, round, animatingThrow, currentHole, preview, roundBalanceVersion]);

  const handleThrowAnimationComplete = useCallback(() => {
    const pending = pendingPostThrowRef.current;
    if (!pending) {
      setAnimatingThrow(null);
      return;
    }
    pendingPostThrowRef.current = null;
    const { resolved, usedDiscId, usedEffectId, effectiveWind } = pending;

    setRound((prev) => {
      const hole = getCourse(prev.courseId, prev.dailyDate, prev.balanceVersion ?? 1).holes[prev.holeIndex];
      const playedIds = new Set<string>([usedDiscId]);
      if (usedEffectId) playedIds.add(usedEffectId);

      const remainingHand = prev.hand.filter((c) => !playedIds.has(c.id));
      const playedCards = prev.hand.filter((c) => playedIds.has(c.id));
      const nextDiscard = [...prev.discard, ...playedCards];

      const drawn = drawUpToHandSize(remainingHand, prev.deck, nextDiscard, HAND_SIZE);

      const nextShotHistory = [
        ...prev.shotHistory,
        [...resolved.flightPoints, ...resolved.rollPoints, ...(resolved.slidePoints ?? [])],
      ];
      const nextObMarkers = resolved.obSpot
        ? [...prev.obMarkers, resolved.obSpot]
        : prev.obMarkers;

      const isOb = resolved.outcome === "water_ob" || resolved.outcome === "path_ob";
      const landedSurface = classifySurface(resolved.nextDiscPos, hole);
      const nextSurface = isOb
        ? landedSurface === "ice"
          ? "ice"
          : landedSurface === "fairway"
            ? "fairway"
            : "rough"
        : resolved.outcome === "chains"
          ? "chains"
          : landedSurface === "ice"
            ? "ice"
            : resolved.outcome === "fairway"
              ? "fairway"
              : "rough";

      const nextWind =
        hole.highWindShift && !resolved.holedOut
          ? shiftPrairieWind(effectiveWind, hole.baseWind)
          : effectiveWind;
      const windShiftNote =
        hole.highWindShift && !resolved.holedOut
          ? ` · Gale shifted to ${nextWind.speedMph} mph ${windLabel(nextWind.directionDeg)}`
          : "";

      const nextLastInBounds = resolved.nextDiscPos;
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
        wind: nextWind,
        aimAngleRad: nextAim,
        hand: drawn.hand,
        deck: drawn.deck,
        discard: drawn.discard,
        selectedDiscId: null,
        selectedEffectId: null,
        hasRedrawnSinceLastThrow: false,
        holeScores: nextHoleScores,
        shotHistory: nextShotHistory,
        obMarkers: nextObMarkers,
        status: resolved.holedOut ? "hole_complete" : "playing",
        lastThrow: resolved,
        lastThrowUndo: resolved.holedOut
          ? null
          : {
              discPos: { ...prev.discPos },
              lastInBoundsPos: { ...prev.lastInBoundsPos },
              currentSurface: prev.currentSurface,
              holeStrokes: prev.holeStrokes,
              holeObCount: prev.holeObCount,
              holeTreeHits: prev.holeTreeHits,
              wind: { ...prev.wind },
              aimAngleRad: prev.aimAngleRad,
              shotHistory: prev.shotHistory.map((pts) => pts.map((p) => ({ ...p }))),
              obMarkers: prev.obMarkers.map((p) => ({ ...p })),
              playedCards: playedCards.map((c) => ({ ...c })),
            },
        birdieStreak: nextBirdieStreak,
      };

      const shuffleNote = drawn.reshuffled ? " (Deck reshuffled!)" : "";
      setStatusBanner({
        text: `${resolved.message}${windShiftNote}${shuffleNote}`,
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

      persistActiveRound(null);

      // Only post-rebalance rounds record into the fresh best scores, history, and leaderboard
      if ((finalState.balanceVersion ?? 1) !== CURRENT_BALANCE_VERSION) {
        return;
      }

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

      // Auto-submit for signed-in users (server falls back to profile/session name if displayName is empty)
      if (signedIn) {
        void fetch("/api/leaderboard", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            roundId: summary.id,
            balanceVersion: CURRENT_BALANCE_VERSION,
            courseId: summary.courseId,
            dailyDate: summary.dailyDate,
            totalStrokes: summary.totalStrokes,
            totalPar: summary.totalPar,
            holeScores: summary.holeScores,
            displayName: displayName.trim() || undefined,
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
      setDealKey((k) => k + 1);
      setScreen("play");
      try {
        if (window.localStorage.getItem(TUTORIAL_STORAGE_KEY) !== "done") {
          setTutorialStep("pick_disc");
        } else {
          setTutorialStep(null);
        }
      } catch {
        setTutorialStep("pick_disc");
      }
      setAnimatingThrow(null);
      setStatusBanner(null);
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
    } else if (confirmAction.kind === "redraw_hand") {
      handleDiscardHand();
    } else if (confirmAction.kind === "undo_throw") {
      handleUndoThrow(confirmAction.undoCardId);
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
          balanceVersion: summary.balanceVersion ?? CURRENT_BALANCE_VERSION,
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

  // Measure docked bottom controls height whenever on the play screen so HoleMap keeps
  // zoom/recenter controls, status toasts, and hole framing cleanly above the aim & throw menu
  useEffect(() => {
    if (screen !== "play") return;
    const el = dockRef.current;
    if (!el) return;
    const measure = () => {
      const h = Math.ceil(el.getBoundingClientRect().height);
      if (h > 60) setDockHeight(Math.min(480, h));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [screen]);

  // Keyboard controls for aim, card selection, and throw
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (confirmAction) {
        if (e.key === "Escape") {
          e.preventDefault();
          setConfirmAction(null);
        }
        return;
      }
      if (
        screen !== "play" ||
        e.defaultPrevented ||
        clubhouseOpen ||
        scorecardDrawerOpen ||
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
      ? { label: "TEE", cls: "bg-[#C9683A] text-[#F4EFE1] border-[#2B2A24]" }
      : round.currentSurface === "ice"
        ? { label: "ICE", cls: "bg-[#CFEAF4] text-[#153644] border-[#2A6B84]" }
        : round.currentSurface === "fairway"
          ? { label: "FAIRWAY", cls: "bg-[#A7B57E] text-[#1F352B] border-[#2B2A24]" }
          : round.currentSurface === "rough"
            ? { label: "ROUGH (-12%)", cls: "bg-[#D8A24A] text-[#2B2A24] border-[#2B2A24]" }
            : { label: "CHAINS", cls: "bg-[#D8A24A] text-[#2B2A24] border-[#2B2A24]" };
  const windStrengthTag =
    effectiveWind.speedMph >= 16
      ? "Gale"
      : effectiveWind.speedMph >= 12
        ? "High"
        : effectiveWind.speedMph >= 6
          ? "Breezy"
          : "Light";

  if (screen === "select") {
    return (
      <>
        <CourseSelectScreen
          meta={meta}
          history={history}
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
      className="relative h-[100dvh] w-full overflow-hidden text-[#2B2A24]"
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

      {/* Floating WPA Parchment Top HUD (flat #F4EFE1 tags with #2B2A24 border & solid offset shadow, zero blur) */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex flex-col gap-1.5 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 sm:px-5">
        <div className="flex items-center justify-between gap-1.5">
          {/* Left: Brand + Course Switcher */}
          <div className="wpa-tag pointer-events-auto flex items-center gap-1 p-1 sm:gap-1.5">
            <div className="hidden items-center gap-1.5 pl-1 sm:flex">
              <span className="wpa-display flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] border border-[#2B2A24] bg-[#C9683A] text-xs font-bold text-[#F4EFE1]">
                D
              </span>
              <span className="wpa-display text-sm font-bold text-[#1F352B]">Discards</span>
            </div>

            <div className="flex rounded-[4px] border border-[#2B2A24]/30 bg-[#E6DEC8] p-0.5 text-[10px] font-bold sm:text-[11px]">
              <button
                type="button"
                onClick={requestOpenCourseSelect}
                title={`Current course: ${course.name} — tap to choose another course`}
                className="wpa-display flex items-center gap-1 rounded-[3px] border border-[#2B2A24] bg-[#345641] px-1.5 py-1 text-[#F4EFE1] transition hover:bg-[#1F352B] focus-visible:ring-2 focus-visible:ring-[#D8A24A] focus-visible:outline-none sm:px-2"
              >
                <Compass className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="max-w-[74px] truncate sm:max-w-[120px]">{course.shortName}</span>
              </button>
              {round.courseId !== "daily-9" && (
                <button
                  type="button"
                  onClick={() => requestCourseSwitch("daily-9")}
                  aria-label="Play Daily 9"
                  title="Play Daily 9"
                  className="wpa-display flex items-center gap-0.5 rounded-[3px] px-1.5 py-1 text-[#2B2A24] transition hover:bg-[#D5C5A3] focus-visible:ring-2 focus-visible:ring-[#D8A24A] focus-visible:outline-none sm:gap-1 sm:px-2"
                >
                  <Calendar className="h-3 w-3" />
                  <span className="hidden sm:inline">Daily</span>
                </button>
              )}
            </div>
          </div>

          {/* Center: Hole / Par / Shot / Scorecard Pill */}
          <div className="wpa-tag pointer-events-auto flex items-center gap-1.5 px-2 py-1 text-xs sm:gap-2 sm:px-2.5">
            <div className="leading-tight">
              <div className="wpa-display whitespace-nowrap text-xs font-bold text-[#1F352B] sm:text-sm">
                H{currentHole.number}
                <span className="hidden text-[#345641] md:inline"> · {currentHole.name}</span>
              </div>
              <div className="tabular-nums whitespace-nowrap text-[10px] font-semibold text-[#345641]">
                Par {currentHole.par} · Shot {round.holeStrokes + (round.status === "playing" ? 1 : 0)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setScorecardDrawerOpen(true)}
              aria-label="Open scorecard"
              className="tabular-nums flex h-7 items-center gap-1 rounded-[4px] border border-[#2B2A24] bg-[#D8A24A] px-2 text-[11px] font-extrabold text-[#2B2A24] transition hover:bg-[#C68E3F] focus-visible:ring-2 focus-visible:ring-[#C9683A] focus-visible:outline-none sm:h-8 sm:text-xs"
            >
              <ClipboardList className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              <span>{formatScoreVsPar(cumulativeVsPar)}</span>
            </button>
          </div>

          {/* Right: Clubhouse, Ambience, Mute, Restart Menu */}
          <div className="wpa-tag pointer-events-auto flex items-center gap-0.5 p-0.5 sm:p-1">
            <button
              type="button"
              onClick={() => {
                setClubhouseTab(round.courseId === "daily-9" ? "daily" : "all-time");
                setClubhouseOpen(true);
              }}
              aria-label="Open leaderboards and profile"
              title="Leaderboards & Profile"
              className="flex h-7 w-7 items-center justify-center rounded-[4px] text-[#2B2A24] transition hover:bg-[#E6DEC8] focus-visible:ring-2 focus-visible:ring-[#D8A24A] focus-visible:outline-none sm:h-8 sm:w-8"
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
              className={`flex h-7 w-7 items-center justify-center rounded-[4px] transition hover:bg-[#E6DEC8] focus-visible:ring-2 focus-visible:ring-[#D8A24A] focus-visible:outline-none sm:h-8 sm:w-8 ${
                !reducedMotion && ambienceEnabled ? "text-[#345641]" : "text-[#75966B]"
              }`}
            >
              <Leaf className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? "Unmute sound effects" : "Mute sound effects"}
              title={muted ? "Unmute" : "Mute"}
              className="flex h-7 w-7 items-center justify-center rounded-[4px] text-[#2B2A24] transition hover:bg-[#E6DEC8] focus-visible:ring-2 focus-visible:ring-[#D8A24A] focus-visible:outline-none sm:h-8 sm:w-8"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5 text-[#B24C2B] sm:h-4 sm:w-4" /> : <Volume2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-label="Round options"
                title="Restart or forfeit"
                className="flex h-7 w-7 items-center justify-center rounded-[4px] text-[#2B2A24] transition hover:bg-[#E6DEC8] focus-visible:ring-2 focus-visible:ring-[#D8A24A] focus-visible:outline-none sm:h-8 sm:w-8"
              >
                <RotateCcw className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>
              {menuOpen && (
                <div className="wpa-tag absolute top-10 right-0 z-50 w-52 p-1.5 text-xs font-bold text-[#2B2A24] animate-notice-in">
                  <button
                    type="button"
                    onClick={handleToggleAmbience}
                    className="flex w-full items-center justify-between gap-2 rounded-[4px] px-3 py-2 text-left hover:bg-[#E6DEC8]"
                  >
                    <span className="flex items-center gap-2">
                      <Leaf
                        className={`h-3.5 w-3.5 ${
                          !reducedMotion && ambienceEnabled ? "text-[#345641]" : "text-[#75966B]"
                        }`}
                      />
                      Map Ambience
                    </span>
                    <span
                      className={`rounded-[3px] border border-[#2B2A24]/40 px-1.5 py-0.5 text-[10px] font-extrabold ${
                        reducedMotion
                          ? "bg-[#E6DEC8] text-[#2B2A24]"
                          : ambienceEnabled
                            ? "bg-[#A7B57E] text-[#1F352B]"
                            : "bg-[#E6DEC8] text-[#2B2A24]"
                      }`}
                    >
                      {reducedMotion ? "Reduced" : ambienceEnabled ? "On" : "Off"}
                    </span>
                  </button>
                  <div className="my-1 border-t border-[#2B2A24]/25" />
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setTutorialStep(selectedDisc ? "aim_and_wind" : "pick_disc");
                    }}
                    className="flex w-full items-center gap-2 rounded-[4px] px-3 py-2 text-left hover:bg-[#E6DEC8]"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#C9683A]" />
                    First-Throw Tutorial
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmAction({ kind: "restart_hole" })}
                    className="flex w-full items-center gap-2 rounded-[4px] px-3 py-2 text-left hover:bg-[#E6DEC8]"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-[#345641]" />
                    Restart Hole {currentHole.number}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmAction({ kind: "restart_round" })}
                    className="flex w-full items-center gap-2 rounded-[4px] px-3 py-2 text-left hover:bg-[#E6DEC8]"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-[#C68E3F]" />
                    Restart Full Round
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmAction({ kind: "forfeit_round" })}
                    className="flex w-full items-center gap-2 rounded-[4px] px-3 py-2 text-left text-[#B24C2B] hover:bg-[#E6DEC8]"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    Forfeit Round
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Floating Wind Compass & Lie/Distance Readout Parchment Tags */}
        <div className="flex items-start justify-between gap-2">
          <div
            className={`wpa-tag pointer-events-auto flex items-center gap-2 px-2.5 py-1 ${
              tutorialStep === "aim_and_wind" ? "tutorial-highlight" : ""
            }`}
            title="Current wind direction and speed (affects disc flight)"
          >
            <div className="flex h-6 w-6 items-center justify-center rounded-[4px] border border-[#2B2A24] bg-[#4F7B8A]">
              <Navigation
                className="h-3.5 w-3.5 text-[#F4EFE1] transition-transform duration-300"
                style={{ transform: `rotate(${effectiveWind.directionDeg}deg)` }}
                aria-hidden="true"
              />
            </div>
            <div
              className="leading-tight"
              title={
                currentHole.highWindShift
                  ? "Prairie persistent high winds shift speed and direction after every throw."
                  : "Current hole wind speed and direction."
              }
            >
              <div className="wpa-display text-[9px] font-bold text-[#345641]">
                {windStrengthTag} Wind {windModified ? "(FX)" : currentHole.highWindShift ? "· Shifting" : ""}
              </div>
              <div className="tabular-nums text-[11px] font-extrabold text-[#2B2A24]">
                {effectiveWind.speedMph === 0
                  ? "Calm"
                  : `${effectiveWind.speedMph} mph ${windLabel(effectiveWind.directionDeg)}`}
              </div>
            </div>
          </div>

          {currentHole.elevation && (
            <div
              className="wpa-tag pointer-events-auto flex items-center gap-1.5 bg-[#F6E9BE] px-2 py-1 text-[10px] font-extrabold text-[#2B2A24]"
              title="Continuous Mountain slope: uphill throws carry shorter, downhill throws carry farther, and sidehills drift laterally."
            >
              <span className="wpa-display text-[#B24C2B]">SLOPE</span>
              <span>{currentHole.elevation.label}</span>
            </div>
          )}

          {currentHole.iceZones && currentHole.iceZones.length > 0 && (
            <div
              className="wpa-tag pointer-events-auto flex items-center gap-1.5 bg-[#CFEAF4] px-2 py-1 text-[10px] font-extrabold text-[#153644]"
              title="Snow hatched ice zones: landing discs slide onward along their natural flight curve."
            >
              <span className="wpa-display">ICE ZONES</span>
            </div>
          )}

          <div
            className={`wpa-tag pointer-events-auto flex items-center gap-1.5 px-2.5 py-1 ${
              tutorialStep === "aim_and_wind" || tutorialStep === "throw_done"
                ? "tutorial-highlight"
                : ""
            }`}
          >
            <span className="tabular-nums text-xs font-extrabold text-[#1F352B]">{distToPinFt} ft</span>
            <span className="text-[10px] font-semibold text-[#345641]">to pin</span>
            <span
              className={`wpa-display rounded-[3px] border px-1.5 py-0.5 text-[9px] font-bold ${lieBadge.cls}`}
            >
              {lieBadge.label}
            </span>
          </div>
        </div>

        {/* Non-blocking Floating Resume Saved Round or Midnight Rollover Notices */}
        {resumableRound && (
          <div className="wpa-tag pointer-events-auto mx-auto flex w-full max-w-lg items-center justify-between gap-2 bg-[#D8A24A] px-3 py-1.5 text-xs font-bold text-[#2B2A24]">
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
                className="wpa-display rounded-[4px] border border-[#2B2A24] bg-[#C9683A] px-2.5 py-1 text-[11px] font-bold text-[#F4EFE1] hover:bg-[#B24C2B]"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={() => {
                  setResumableRound(null);
                  persistActiveRound(null);
                }}
                className="wpa-display rounded-[4px] border border-[#2B2A24]/40 bg-[#F4EFE1] px-2 py-1 text-[11px] font-bold text-[#2B2A24] hover:bg-[#E6DEC8]"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {dailyRolloverNotice && (
          <div className="wpa-tag pointer-events-auto mx-auto flex w-full max-w-lg items-center justify-between gap-2 bg-[#7AA1AD] px-3 py-1.5 text-xs font-bold text-[#1F352B]">
            <span>New local day ({localDateKey})! Today&apos;s Daily 9 challenge is live.</span>
            <button
              type="button"
              onClick={() => startFreshRound("daily-9")}
              className="wpa-display rounded-[4px] border border-[#2B2A24] bg-[#1F352B] px-2.5 py-1 text-[11px] font-bold text-[#F4EFE1] hover:bg-[#345641]"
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
          className={`animate-notice-in pointer-events-auto absolute left-2.5 right-14 z-20 flex items-center justify-between gap-2 rounded-[5px] border-2 border-[#2B2A24] px-3 py-2 text-xs font-bold shadow-[3px_3px_0_#1F352B] sm:right-auto sm:max-w-md ${
            statusBanner.tone === "ob"
              ? "bg-[#B24C2B] text-[#F4EFE1]"
              : statusBanner.tone === "warn"
                ? "bg-[#D8A24A] text-[#2B2A24]"
                : statusBanner.tone === "good"
                  ? "bg-[#A7B57E] text-[#1F352B]"
                  : "bg-[#F4EFE1] text-[#2B2A24]"
          }`}
        >
          <span>{statusBanner.text}</span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            aria-label="Dismiss status"
            className="shrink-0 rounded-[3px] p-0.5 opacity-80 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Interactive First-Throw Tutorial Callout (non-blocking, guides player live through Throw 1) */}
      {tutorialStep && round.status === "playing" && !animatingThrow && (
        <div
          role="region"
          aria-label="First-throw tutorial"
          style={{ bottom: `${dockHeight + (statusBanner ? 58 : 12)}px` }}
          className="animate-notice-in pointer-events-auto absolute inset-x-3 z-30 mx-auto flex max-w-lg items-center justify-between gap-2.5 rounded-[6px] border-2 border-[#2B2A24] bg-[#F4EFE1] px-3 py-2 text-[#2B2A24] shadow-[4px_4px_0_#1F352B]"
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="wpa-display rounded-[3px] border border-[#2B2A24] bg-[#D8A24A] px-1.5 py-0.5 text-[9px] font-bold text-[#2B2A24]">
                {tutorialStep === "pick_disc"
                  ? "Step 1 / 4 · Pick a Disc"
                  : tutorialStep === "aim_and_wind"
                    ? "Step 2 / 4 · Check Wind & Aim"
                    : tutorialStep === "effect_or_throw"
                      ? "Step 3 / 4 · Pair an Effect & Throw"
                      : "Step 4 / 4 · First Throw Complete"}
              </span>
            </div>
            <p className="mt-1 text-xs leading-snug font-semibold text-[#1F352B]">
              {tutorialStep === "pick_disc"
                ? "Tap any highlighted Disc card below to preview its flight arc and landing zone."
                : tutorialStep === "aim_and_wind"
                  ? "Check the highlighted Wind & Distance tags, then drag the aim handle on the map (or press ← / →)."
                  : tutorialStep === "effect_or_throw"
                    ? "Use an Effect card on every throw so you don't end up with a hand full of Effect cards! Tap a highlighted Effect card, then hit THROW (Space)."
                    : "Nice throw! Your hand refills automatically—keep pairing an Effect card with each throw to keep Discs flowing, and sink it in the chains!"}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {tutorialStep === "aim_and_wind" && (
              <button
                type="button"
                onClick={() => setTutorialStep("effect_or_throw")}
                className="wpa-display rounded-[4px] border border-[#2B2A24] bg-[#C9683A] px-2 py-1 text-[10px] font-bold text-[#F4EFE1] hover:bg-[#B24C2B] focus-visible:ring-2 focus-visible:ring-[#D8A24A] focus-visible:outline-none"
              >
                Next
              </button>
            )}
            <button
              type="button"
              onClick={dismissTutorial}
              className="wpa-display rounded-[4px] border border-[#2B2A24] bg-[#E6DEC8] px-2 py-1 text-[10px] font-bold text-[#2B2A24] hover:bg-[#D5C5A3] focus-visible:ring-2 focus-visible:ring-[#D8A24A] focus-visible:outline-none"
            >
              {tutorialStep === "throw_done" ? "Got it" : "Skip"}
            </button>
          </div>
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
          dealKey={dealKey}
          disabled={round.status !== "playing" || Boolean(animatingThrow)}
          alreadyRedrawnBeforeThrow={Boolean(round.hasRedrawnSinceLastThrow)}
          canUndoThrow={Boolean(round.lastThrowUndo)}
          tutorialHighlight={
            tutorialStep === "pick_disc"
              ? "disc"
              : tutorialStep === "effect_or_throw"
                ? round.hand.some((c) => c.cardType === "effect")
                  ? "effect_and_throw"
                  : "throw"
                : null
          }
          onSelectDisc={handleSelectDisc}
          onSelectEffect={handleSelectEffect}
          onThrow={handleThrow}
          onUndoThrow={requestUndoThrow}
          onDiscardHand={requestDiscardHand}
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F352B]/75 p-4"
        >
          <div className="animate-notice-in w-full max-w-md rounded-[6px] border-2 border-[#2B2A24] bg-[#F4EFE1] p-5 text-[#2B2A24] shadow-[5px_5px_0_#1F352B]">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="wpa-display text-lg font-bold text-[#1F352B]">{course.name} Scorecard</h2>
                <p className="text-xs font-semibold text-[#4E7454]">{course.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setScorecardDrawerOpen(false)}
                aria-label="Close scorecard"
                className="flex h-9 w-9 items-center justify-center rounded-[4px] border border-[#2B2A24] bg-[#E6DEC8] text-[#2B2A24] hover:bg-[#D5C5A3]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 overflow-x-auto rounded-[5px] border-[1.5px] border-[#2B2A24]">
              <table className="tabular-nums w-full text-center text-xs">
                <thead className="wpa-display bg-[#345641] text-[10px] font-bold text-[#F4EFE1]">
                  <tr>
                    <th className="px-2 py-2 text-left">Hole</th>
                    {course.holes.map((h) => (
                      <th key={h.number} className="px-1 py-2">
                        {h.number}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2B2A24]/25 bg-[#F4EFE1] font-semibold">
                  <tr className="bg-[#E6DEC8]">
                    <td className="px-2 py-1.5 text-left font-bold text-[#345641]">Par</td>
                    {course.holes.map((h) => (
                      <td key={h.number} className="px-1 py-1.5 text-[#2B2A24]">
                        {h.par}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-2 py-2 text-left font-extrabold text-[#1F352B]">Score</td>
                    {course.holes.map((h) => {
                      const entry = round.holeScores.find((s) => s.holeNumber === h.number);
                      return (
                        <td key={h.number} className="px-1 py-2 font-bold text-[#1F352B]">
                          {entry ? entry.strokes : h.number === currentHole.number ? "·" : "—"}
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>

            <p className="mt-3 text-xs font-medium text-[#345641]">
              Tip: Use keyboard <kbd className="rounded-[3px] border border-[#2B2A24]/40 bg-[#E6DEC8] px-1 font-mono text-[#2B2A24]">←/→</kbd> to aim
              (hold <kbd className="rounded-[3px] border border-[#2B2A24]/40 bg-[#E6DEC8] px-1 font-mono text-[#2B2A24]">Shift</kbd> for ±10°),{" "}
              <kbd className="rounded-[3px] border border-[#2B2A24]/40 bg-[#E6DEC8] px-1 font-mono text-[#2B2A24]">1–7</kbd> for cards,{" "}
              <kbd className="rounded-[3px] border border-[#2B2A24]/40 bg-[#E6DEC8] px-1 font-mono text-[#2B2A24]">Space</kbd> to throw.
            </p>
          </div>
        </div>
      )}

      {/* Restart / Forfeit / Switch / Redraw / Undo Confirmation Dialog */}
      {confirmAction && (() => {
        const onlyEffects = hasOnlyEffectCards(round.hand);
        const usesFreeRedrawCard =
          !onlyEffects && !round.hasRedrawnSinceLastThrow && hasFreeRedrawCard(round.hand);
        const undoCardCount = round.lastThrowUndo?.playedCards.length ?? 1;

        const title =
          confirmAction.kind === "restart_hole"
            ? `Restart Hole ${currentHole.number} on ${course.name}?`
            : confirmAction.kind === "forfeit_round"
              ? `Forfeit ${course.name} Round?`
              : confirmAction.kind === "open_course_select"
                ? `Leave ${course.name} for Course Select?`
                : confirmAction.kind === "switch_course"
                  ? `Switch from ${course.name} to ${getCourseName(confirmAction.target)}?`
                  : confirmAction.kind === "redraw_hand"
                    ? usesFreeRedrawCard
                      ? "Play Free Redraw?"
                      : "Redraw Your Hand?"
                    : confirmAction.kind === "undo_throw"
                      ? "Play Mulligan & Undo Last Throw?"
                      : `Restart Full Round on ${course.name}?`;

        const body =
          confirmAction.kind === "restart_hole"
            ? `Your strokes on Hole ${currentHole.number} of ${course.name} will reset to 0.`
            : confirmAction.kind === "open_course_select"
              ? `Your unfinished ${course.name} round stays saved so you can resume it from Course Select.`
              : confirmAction.kind === "forfeit_round"
                ? `Your current ${course.name} round progress will be discarded and you will return to Course Select.`
                : confirmAction.kind === "redraw_hand"
                  ? onlyEffects
                    ? "Your current hand will be discarded and you will draw 7 new cards at no stroke penalty."
                    : round.hasRedrawnSinceLastThrow
                      ? "Your current hand will be discarded and you will draw 7 new cards with no extra stroke penalty."
                      : usesFreeRedrawCard
                        ? "Your current hand (including Free Redraw) will be discarded and you will draw 7 fresh cards at 0 stroke penalty."
                        : "Your current hand will be discarded and you will draw 7 new cards for a +1 stroke penalty."
                  : confirmAction.kind === "undo_throw"
                    ? `Your last throw on Hole ${currentHole.number} will be undone, your previous lie and stroke count will be restored, and ${undoCardCount} thrown card${undoCardCount === 1 ? "" : "s"} will return to your hand.`
                    : `Your current ${course.name} round progress will be discarded and a fresh 9-hole round will start.`;

        const confirmLabel =
          confirmAction.kind === "redraw_hand"
            ? usesFreeRedrawCard
              ? "Play Free Redraw"
              : "Redraw"
            : confirmAction.kind === "undo_throw"
              ? "Undo Throw"
              : "Confirm";

        const confirmButtonClass =
          confirmAction.kind === "undo_throw"
            ? "wpa-display h-10 rounded-[5px] border-2 border-[#2B2A24] bg-[#A65A2A] px-4 text-xs font-bold text-[#F4EFE1] shadow-[2px_2px_0_#1F352B] transition hover:bg-[#B86A36] active:translate-x-[1px] active:translate-y-[1px]"
            : confirmAction.kind === "redraw_hand" &&
                (onlyEffects || round.hasRedrawnSinceLastThrow || usesFreeRedrawCard)
              ? "wpa-display h-10 rounded-[5px] border-2 border-[#2B2A24] bg-[#345641] px-4 text-xs font-bold text-[#F4EFE1] shadow-[2px_2px_0_#1F352B] transition hover:bg-[#3F6950] active:translate-x-[1px] active:translate-y-[1px]"
              : "wpa-display h-10 rounded-[5px] border-2 border-[#2B2A24] bg-[#B24C2B] px-4 text-xs font-bold text-[#F4EFE1] shadow-[2px_2px_0_#1F352B] transition hover:bg-[#C9683A] active:translate-x-[1px] active:translate-y-[1px]";

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm action"
            onClick={(e) => {
              if (e.target === e.currentTarget) setConfirmAction(null);
            }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F352B]/80 p-4"
          >
            <div className="animate-notice-in w-full max-w-sm rounded-[6px] border-2 border-[#2B2A24] bg-[#F4EFE1] p-5 text-[#2B2A24] shadow-[5px_5px_0_#1F352B]">
              <h2 className="wpa-display text-lg font-bold text-[#1F352B]">{title}</h2>
              <p className="mt-1.5 text-xs font-medium text-[#2B2A24]/90">{body}</p>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmAction(null)}
                  className="wpa-tag wpa-display h-10 px-4 text-xs font-bold transition hover:bg-[#E6DEC8] active:translate-x-[1px] active:translate-y-[1px]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmAction}
                  className={confirmButtonClass}
                >
                  {confirmLabel}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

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
