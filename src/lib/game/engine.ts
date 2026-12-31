import { createInitialDeck, drawUpToHandSize, HAND_SIZE, sortHandCards } from "./cards";
import { getCourse, isValidCourseId } from "./courses";
import { createSeededRng, getLocalDateKey } from "./daily";
import { angleBetween } from "./physics";
import {
  CURRENT_BALANCE_VERSION,
  type CourseId,
  type HandCard,
  type HoleScoreEntry,
  type MetaProgress,
  type RoundState,
  type SavedRoundSummary,
} from "./types";
import { createEmptyMeta, normalizeMeta } from "./meta";

export function createNewRound(courseId: CourseId, dailyDate?: string): RoundState {
  const dateKey = courseId === "daily-9" ? dailyDate || getLocalDateKey() : undefined;
  const course = getCourse(courseId, dateKey);
  const firstHole = course.holes[0];

  const rng =
    courseId === "daily-9" && dateKey
      ? createSeededRng(`discards-deck:${dateKey}`)
      : Math.random;

  const fullDeck = createInitialDeck(rng);
  const { hand, deck, discard } = drawUpToHandSize([], fullDeck, [], HAND_SIZE, rng);

  const initialAim = angleBetween(firstHole.tee, firstHole.basket);

  return {
    balanceVersion: CURRENT_BALANCE_VERSION,
    courseId,
    dailyDate: dateKey,
    holeIndex: 0,
    discPos: { ...firstHole.tee },
    lastInBoundsPos: { ...firstHole.tee },
    currentSurface: "tee",
    holeStrokes: 0,
    holeObCount: 0,
    holeTreeHits: 0,
    wind: { ...firstHole.baseWind },
    aimAngleRad: initialAim,
    deck,
    hand,
    discard,
    selectedDiscId: null,
    selectedEffectId: null,
    hasRedrawnSinceLastThrow: false,
    holeScores: [],
    shotHistory: [],
    obMarkers: [],
    status: "playing",
    lastThrow: null,
    lastThrowUndo: null,
    birdieStreak: 0,
    startedAt: new Date().toISOString(),
  };
}

export function advanceToHole(state: RoundState, nextHoleIndex: number): RoundState {
  const course = getCourse(state.courseId, state.dailyDate, state.balanceVersion ?? 1);
  const hole = course.holes[nextHoleIndex];
  if (!hole) {
    return { ...state, status: "round_complete" };
  }

  const drawn = drawUpToHandSize(state.hand, state.deck, state.discard, HAND_SIZE, Math.random);

  return {
    ...state,
    holeIndex: nextHoleIndex,
    discPos: { ...hole.tee },
    lastInBoundsPos: { ...hole.tee },
    currentSurface: "tee",
    holeStrokes: 0,
    holeObCount: 0,
    holeTreeHits: 0,
    wind: { ...hole.baseWind },
    aimAngleRad: angleBetween(hole.tee, hole.basket),
    hand: drawn.hand,
    deck: drawn.deck,
    discard: drawn.discard,
    selectedDiscId: null,
    selectedEffectId: null,
    hasRedrawnSinceLastThrow: false,
    shotHistory: [],
    obMarkers: [],
    status: "playing",
    lastThrow: null,
    lastThrowUndo: null,
  };
}

export function hasOnlyEffectCards(hand: HandCard[]): boolean {
  return hand.length > 0 && hand.every((card) => card.cardType === "effect");
}

export function hasFreeRedrawCard(hand: HandCard[]): boolean {
  return hand.some((card) => card.cardType === "effect" && card.kind === "free_redraw");
}

export function discardHandAndRedraw(
  state: RoundState,
  rng: () => number = Math.random,
): {
  nextState: RoundState;
  reshuffled: boolean;
  penaltyStrokes: number;
  usedFreeRedrawCard: boolean;
} {
  const onlyEffects = hasOnlyEffectCards(state.hand);
  const usedFreeRedrawCard =
    !onlyEffects && !state.hasRedrawnSinceLastThrow && hasFreeRedrawCard(state.hand);
  const penaltyStrokes =
    onlyEffects || state.hasRedrawnSinceLastThrow || usedFreeRedrawCard ? 0 : 1;
  const nextDiscard = [...state.discard, ...state.hand];
  const drawn = drawUpToHandSize([], state.deck, nextDiscard, HAND_SIZE, rng);

  return {
    reshuffled: drawn.reshuffled,
    penaltyStrokes,
    usedFreeRedrawCard,
    nextState: {
      ...state,
      holeStrokes: state.holeStrokes + penaltyStrokes,
      hand: drawn.hand,
      deck: drawn.deck,
      discard: drawn.discard,
      selectedDiscId: null,
      selectedEffectId: null,
      hasRedrawnSinceLastThrow: true,
    },
  };
}

export function restartCurrentHole(state: RoundState): RoundState {
  const course = getCourse(state.courseId, state.dailyDate, state.balanceVersion ?? 1);
  const hole = course.holes[state.holeIndex];
  if (!hole) return state;

  const filteredScores = state.holeScores.filter((h) => h.holeNumber !== hole.number);
  const drawn = drawUpToHandSize(state.hand, state.deck, state.discard, HAND_SIZE, Math.random);

  return {
    ...state,
    discPos: { ...hole.tee },
    lastInBoundsPos: { ...hole.tee },
    currentSurface: "tee",
    holeStrokes: 0,
    holeObCount: 0,
    holeTreeHits: 0,
    wind: { ...hole.baseWind },
    aimAngleRad: angleBetween(hole.tee, hole.basket),
    hand: drawn.hand,
    deck: drawn.deck,
    discard: drawn.discard,
    selectedDiscId: null,
    selectedEffectId: null,
    hasRedrawnSinceLastThrow: false,
    holeScores: filteredScores,
    shotHistory: [],
    obMarkers: [],
    status: "playing",
    lastThrow: null,
    lastThrowUndo: null,
  };
}

export function undoLastThrowWithCard(
  state: RoundState,
  undoCardId: string,
): { nextState: RoundState; restoredCount: number } | null {
  const snapshot = state.lastThrowUndo;
  if (!snapshot) return null;
  const undoCard = state.hand.find(
    (c) => c.id === undoCardId && c.cardType === "effect" && c.kind === "undo_throw",
  );
  if (!undoCard) return null;

  const handWithoutUndo = state.hand.filter((c) => c.id !== undoCardId);
  const existingHandIds = new Set(handWithoutUndo.map((c) => c.id));
  const cardsToRestore = snapshot.playedCards.filter((c) => !existingHandIds.has(c.id));
  const restoredIds = new Set(cardsToRestore.map((c) => c.id));

  const nextDiscard = [
    ...state.discard.filter((c) => !restoredIds.has(c.id)),
    undoCard,
  ];
  const nextDeck = state.deck.filter((c) => !restoredIds.has(c.id));
  const nextHand = sortHandCards([...handWithoutUndo, ...cardsToRestore]);

  return {
    restoredCount: cardsToRestore.length,
    nextState: {
      ...state,
      discPos: { ...snapshot.discPos },
      lastInBoundsPos: { ...snapshot.lastInBoundsPos },
      currentSurface: snapshot.currentSurface,
      holeStrokes: snapshot.holeStrokes,
      holeObCount: snapshot.holeObCount,
      holeTreeHits: snapshot.holeTreeHits,
      wind: { ...snapshot.wind },
      aimAngleRad: snapshot.aimAngleRad,
      shotHistory: snapshot.shotHistory.map((pts) => pts.map((p) => ({ ...p }))),
      obMarkers: snapshot.obMarkers.map((p) => ({ ...p })),
      hand: nextHand,
      deck: nextDeck,
      discard: nextDiscard,
      selectedDiscId: null,
      selectedEffectId: null,
      lastThrow: null,
      lastThrowUndo: null,
    },
  };
}

// Local storage helpers for guest persistence
const GUEST_ID_KEY = "discards_guest_id_v1";
const GUEST_NAME_KEY = "discards_guest_name_v1";
const LOCAL_ACTIVE_KEY = "discards_active_round_v1";
const LOCAL_HISTORY_KEY = "discards_history_v1";
const LOCAL_META_KEY = "discards_meta_v1";

export function getOrCreateGuestId(): string {
  if (typeof window === "undefined") return "guest-ssr";
  try {
    const existing = window.localStorage.getItem(GUEST_ID_KEY);
    if (existing && existing.length >= 6) return existing;
    const next =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? `guest-${crypto.randomUUID()}`
        : `guest-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(GUEST_ID_KEY, next);
    return next;
  } catch {
    return `guest-${Date.now().toString(36)}`;
  }
}

export function loadGuestDisplayName(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(GUEST_NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveGuestDisplayName(name: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(GUEST_NAME_KEY, name.trim().slice(0, 24));
  } catch {
    // ignore
  }
}

export function isValidSharedDeckRound(raw: unknown): raw is RoundState {
  if (!raw || typeof raw !== "object") return false;
  const candidate = raw as Partial<RoundState>;
  if (
    !isValidCourseId(candidate.courseId) ||
    !Array.isArray(candidate.hand) ||
    !Array.isArray(candidate.deck) ||
    !Array.isArray(candidate.discard)
  ) {
    return false;
  }
  const allCards = [...candidate.hand, ...candidate.deck, ...candidate.discard];
  return allCards.every(
    (c) =>
      Boolean(c) &&
      typeof c === "object" &&
      ("cardType" in c) &&
      (c.cardType === "disc" || c.cardType === "effect"),
  );
}

export function loadLocalActiveRound(): RoundState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_ACTIVE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isValidSharedDeckRound(parsed)) return null;
    return { ...parsed, balanceVersion: parsed.balanceVersion ?? 1 };
  } catch {
    return null;
  }
}

export function saveLocalActiveRound(state: RoundState | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!state) {
      window.localStorage.removeItem(LOCAL_ACTIVE_KEY);
    } else {
      window.localStorage.setItem(LOCAL_ACTIVE_KEY, JSON.stringify(state));
    }
  } catch {
    // ignore
  }
}

export function loadLocalHistory(): SavedRoundSummary[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const fresh = (parsed as SavedRoundSummary[]).filter(
      (item) => item && item.balanceVersion === CURRENT_BALANCE_VERSION,
    );
    if (fresh.length !== parsed.length) {
      window.localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(fresh));
    }
    return fresh;
  } catch {
    return [];
  }
}

export function saveLocalHistory(items: SavedRoundSummary[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(items.slice(0, 40)));
  } catch {
    // ignore
  }
}

export function loadLocalMeta(): MetaProgress {
  if (typeof window === "undefined") return createEmptyMeta();
  try {
    const raw = window.localStorage.getItem(LOCAL_META_KEY);
    if (!raw) return createEmptyMeta();
    const parsed = JSON.parse(raw) as Partial<MetaProgress>;
    const normalized = normalizeMeta(parsed);
    if (parsed.balanceVersion !== CURRENT_BALANCE_VERSION) {
      window.localStorage.setItem(LOCAL_META_KEY, JSON.stringify(normalized));
    }
    return normalized;
  } catch {
    return createEmptyMeta();
  }
}

export function saveLocalMeta(meta: MetaProgress): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      LOCAL_META_KEY,
      JSON.stringify({ ...meta, balanceVersion: CURRENT_BALANCE_VERSION }),
    );
  } catch {
    // ignore
  }
}

export function summarizeRound(state: RoundState, id?: string): SavedRoundSummary {
  const totalStrokes = state.holeScores.reduce((s, h) => s + h.strokes, 0);
  const totalPar = state.holeScores.reduce((s, h) => s + h.par, 0);
  return {
    id:
      id ??
      (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `round-${Date.now()}`),
    balanceVersion: state.balanceVersion ?? 1,
    courseId: state.courseId,
    dailyDate: state.dailyDate ?? null,
    totalStrokes,
    totalPar,
    scoreVsPar: totalStrokes - totalPar,
    holeScores: state.holeScores as HoleScoreEntry[],
    completedAt: new Date().toISOString(),
  };
}
