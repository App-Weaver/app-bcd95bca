"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Layers, RefreshCw, Target, Undo2 } from "lucide-react";
import {
  FullDiscCardFace,
  FullEffectCardFace,
  PhoneFanRestFace,
} from "@/components/card-faces";
import { DISC_LABELS, sortHandCards, THROW_LABELS } from "@/lib/game/cards";
import type { DiscThrowCard, EffectCard, HandCard } from "@/lib/game/types";

type ControlDeckProps = {
  hand: HandCard[];
  deckCount: number;
  discardCount: number;
  selectedDiscId: string | null;
  selectedEffectId: string | null;
  dealKey: number;
  disabled: boolean;
  alreadyRedrawnBeforeThrow?: boolean;
  canUndoThrow?: boolean;
  tutorialHighlight?: "disc" | "effect_and_throw" | "throw" | null;
  onSelectDisc: (id: string) => void;
  onSelectEffect: (id: string) => void;
  onThrow: () => void;
  onUndoThrow: (undoCardId: string) => void;
  onDiscardHand: () => void;
};

// Gentle fan-arc geometry for 7 cards on phones
const PHONE_FAN_ROTATIONS = [-12, -8, -4, 0, 4, 8, 12];
const PHONE_FAN_Y_OFFSETS = [18, 10, 3, 0, 3, 10, 18];
// Hold duration before showing the enlarged readable card on phones (quick tap selects without popup)
const HOLD_INSPECT_MS = 220;

function getCardAriaLabel(card: HandCard, idx: number, isSelected: boolean, isArmed: boolean): string {
  if (card.cardType === "effect") {
    return `Card ${idx + 1}, Effect: ${card.name} (${card.badge}), ${card.shortTag}. ${card.tooltip}${isArmed ? " Currently armed." : ""}`;
  }
  const discMeta = DISC_LABELS[card.discType];
  const throwMeta = THROW_LABELS[card.throwType];
  return `Card ${idx + 1}, Disc Throw: ${card.shortName}, ${discMeta.label}, ${throwMeta.label}. Power ${card.powerFt} feet, accuracy plus or minus ${card.variabilityFt} feet.${card.canPutt ? " Can putt into chains." : ""}${isSelected ? " Selected." : ""}`;
}

export function ControlDeck({
  hand: rawHand,
  deckCount,
  discardCount,
  selectedDiscId,
  selectedEffectId,
  dealKey,
  disabled,
  alreadyRedrawnBeforeThrow = false,
  canUndoThrow = false,
  tutorialHighlight = null,
  onSelectDisc,
  onSelectEffect,
  onThrow,
  onUndoThrow,
  onDiscardHand,
}: ControlDeckProps) {
  const hand = useMemo(() => sortHandCards(rawHand), [rawHand]);
  // Phone picker: which card is currently risen into the full-size readable card above the fan
  const [inspectedCardId, setInspectedCardId] = useState<string | null>(null);

  const phoneCardRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const desktopCardRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const isPointerDownOnFanRef = useRef(false);
  const isHoldInspectingRef = useRef(false);
  const suppressNextClickRef = useRef(false);
  const holdStartCardIdRef = useRef<string | null>(null);
  const holdTimerRef = useRef<number | null>(null);

  const clearHoldTimer = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, []);

  const selectedDisc: DiscThrowCard | null =
    (hand.find((c) => c.id === selectedDiscId && c.cardType === "disc") as DiscThrowCard | undefined) ?? null;
  const selectedEffect: EffectCard | null =
    (hand.find((c) => c.id === selectedEffectId && c.cardType === "effect") as EffectCard | undefined) ?? null;
  const inspectedCard: HandCard | null = hand.find((c) => c.id === inspectedCardId) ?? null;

  const isOnlyEffects = hand.length > 0 && hand.every((card) => card.cardType === "effect");
  const hasFreeRedrawCard = hand.some(
    (card) => card.cardType === "effect" && card.kind === "free_redraw",
  );
  const isFreeRedrawArmed = selectedEffect?.kind === "free_redraw";
  const isUndoArmed = selectedEffect?.kind === "undo_throw";
  const isFreeRedraw = isOnlyEffects || alreadyRedrawnBeforeThrow || hasFreeRedrawCard;

  // Dismiss any held phone inspection card if the hand changes or interaction becomes disabled
  useEffect(() => {
    clearHoldTimer();
    isPointerDownOnFanRef.current = false;
    isHoldInspectingRef.current = false;
    holdStartCardIdRef.current = null;
    if (disabled) {
      const t = window.setTimeout(() => setInspectedCardId(null), 0);
      return () => window.clearTimeout(t);
    }
  }, [disabled, hand, clearHoldTimer]);

  useEffect(() => () => clearHoldTimer(), [clearHoldTimer]);

  // Quick tap/click on a phone fan card selects/deselects directly without showing the details popup.
  // Holding down for HOLD_INSPECT_MS reveals the enlarged full-detail card; releasing closes it.
  const handlePhoneCardPointerDown = useCallback(
    (card: HandCard) => {
      if (disabled) return;
      clearHoldTimer();
      isPointerDownOnFanRef.current = true;
      isHoldInspectingRef.current = false;
      suppressNextClickRef.current = false;
      holdStartCardIdRef.current = card.id;
      holdTimerRef.current = window.setTimeout(() => {
        if (!isPointerDownOnFanRef.current) return;
        isHoldInspectingRef.current = true;
        suppressNextClickRef.current = true;
        setInspectedCardId(holdStartCardIdRef.current);
      }, HOLD_INSPECT_MS);
    },
    [disabled, clearHoldTimer],
  );

  const endPhoneHold = useCallback(() => {
    clearHoldTimer();
    const wasHolding = isHoldInspectingRef.current;
    isPointerDownOnFanRef.current = false;
    isHoldInspectingRef.current = false;
    holdStartCardIdRef.current = null;
    if (wasHolding) {
      setInspectedCardId(null);
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 60);
    }
  }, [clearHoldTimer]);

  const handleActivateCard = useCallback(
    (card: HandCard) => {
      if (disabled) return;
      if (card.cardType === "disc") {
        onSelectDisc(card.id);
      } else {
        onSelectEffect(card.id);
      }
    },
    [disabled, onSelectDisc, onSelectEffect],
  );

  const handlePhoneFanCardClick = useCallback(
    (card: HandCard) => {
      if (disabled) return;
      if (suppressNextClickRef.current) {
        suppressNextClickRef.current = false;
        return;
      }
      clearHoldTimer();
      setInspectedCardId(null);
      handleActivateCard(card);
    },
    [disabled, clearHoldTimer, handleActivateCard],
  );

  // Smooth thumb slide across the phone fan arc while holding down to inspect neighboring cards
  const handlePhoneFanPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isPointerDownOnFanRef.current || disabled) return;
      const hit = document.elementFromPoint(e.clientX, e.clientY);
      const cardEl = hit?.closest("[data-fan-card-id]") as HTMLElement | null;
      const cardId = cardEl?.dataset.fanCardId;
      if (cardId && cardId !== holdStartCardIdRef.current) {
        holdStartCardIdRef.current = cardId;
        if (!isHoldInspectingRef.current) {
          clearHoldTimer();
          isHoldInspectingRef.current = true;
          suppressNextClickRef.current = true;
        }
        setInspectedCardId(cardId);
      }
    },
    [disabled, clearHoldTimer],
  );

  // Close held inspection card if pointer is released outside the fan
  useEffect(() => {
    const onGlobalPointerUp = () => {
      if (isPointerDownOnFanRef.current || isHoldInspectingRef.current) {
        endPhoneHold();
      }
    };
    window.addEventListener("pointerup", onGlobalPointerUp);
    window.addEventListener("pointercancel", onGlobalPointerUp);
    return () => {
      window.removeEventListener("pointerup", onGlobalPointerUp);
      window.removeEventListener("pointercancel", onGlobalPointerUp);
    };
  }, [endPhoneHold]);

  // Arrow-key navigation card-to-card along the fan or desktop dock
  const handleCardKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number,
    mode: "phone" | "desktop",
  ) => {
    const refs = mode === "phone" ? phoneCardRefs.current : desktopCardRefs.current;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      e.stopPropagation();
      const next = (idx + 1) % hand.length;
      refs[next]?.focus();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      e.stopPropagation();
      const prev = (idx - 1 + hand.length) % hand.length;
      refs[prev]?.focus();
    } else if (e.key === "Escape") {
      e.preventDefault();
      setInspectedCardId(null);
    }
  };

  return (
    <section
      aria-label="7-card hand and throw controls"
      className="pointer-events-none relative flex w-full flex-col justify-end bg-gradient-to-t from-[#1F352B]/90 via-[#1F352B]/45 to-transparent px-2 pt-2 pb-[max(0.45rem,env(safe-area-inset-bottom))] md:px-4"
    >
      {/* PHONE ONLY: Risen Full-Size Readable Card while holding down on a card in the fan */}
      {inspectedCard && (
        <div className="pointer-events-none card-no-select mx-auto mb-2 flex w-full max-w-[286px] flex-col items-center select-none md:hidden">
          <div
            role="region"
            aria-label={`Inspecting ${inspectedCard.cardType === "disc" ? inspectedCard.shortName : inspectedCard.name}`}
            className="animate-card-rise w-full overflow-hidden rounded-[6px] border-2 border-[#D8A24A] bg-[#1F352B] shadow-[4px_4px_0_#1F352B]"
          >
            <div className="h-[246px] w-full">
              {inspectedCard.cardType === "disc" ? (
                <FullDiscCardFace
                  card={inspectedCard}
                  selected={selectedDiscId === inspectedCard.id}
                />
              ) : (
                <FullEffectCardFace
                  card={inspectedCard}
                  armed={selectedEffectId === inspectedCard.id}
                />
              )}
            </div>

            <div className="wpa-display bg-[#1F352B] px-3 py-1.5 text-center text-[10px] font-bold text-[#F4EFE1]">
              Release to close · Tap card to pick
            </div>
          </div>
        </div>
      )}

      <div className="pointer-events-auto mx-auto flex w-full max-w-[1268px] flex-col gap-2">
        {/* PHONE FAN-ARC PICKER (< md): tap to pick, hold down to read enlarged card details */}
        <div
          role="group"
          aria-label="7-card fan hand: tap a card to select, hold down to inspect details, arrow keys to browse, Enter or Space to pick"
          onPointerMove={handlePhoneFanPointerMove}
          onPointerUp={endPhoneHold}
          onPointerCancel={endPhoneHold}
          onContextMenu={(e) => e.preventDefault()}
          className="card-no-select relative mb-3 flex h-[148px] w-full touch-none items-end justify-center overflow-visible pt-1 select-none md:hidden"
        >
          <div className="flex w-full items-end justify-center px-1">
            {hand.map((card, idx) => {
              const isSelected = card.cardType === "disc" && selectedDiscId === card.id;
              const isArmed = card.cardType === "effect" && selectedEffectId === card.id;
              const isActive = isSelected || isArmed;
              const isInspected = inspectedCardId === card.id;
              const activeCount =
                (selectedDisc ? 1 : 0) + (selectedEffect ? 1 : 0);
              const extraCardMargin = hand.length > 7 ? -3 : 0;
              const marginX =
                (activeCount === 0
                  ? -17
                  : isActive
                    ? activeCount === 2
                      ? -5
                      : -3
                    : activeCount === 2
                      ? -21
                      : -20) + extraCardMargin;
              const mid = (hand.length - 1) / 2;
              const rot =
                hand.length <= PHONE_FAN_ROTATIONS.length
                  ? (PHONE_FAN_ROTATIONS[idx] ?? 0)
                  : Math.round((idx - mid) * 3.5);
              const yOff =
                hand.length <= PHONE_FAN_Y_OFFSETS.length
                  ? (PHONE_FAN_Y_OFFSETS[idx] ?? 0)
                  : Math.round(Math.pow((idx - mid) / Math.max(1, mid), 2) * 18);
              const fanAnimStyle = {
                "--fan-from-x": `${(3 - idx) * 28}px`,
                "--fan-from-rot": `${-rot}deg`,
                animationDelay: `${idx * 38}ms`,
                marginLeft: `${marginX}px`,
                marginRight: `${marginX}px`,
                zIndex: isInspected ? 30 : isActive ? 20 : 10 + idx,
              } as CSSProperties;

              return (
                <div
                  key={`${dealKey}-${card.id}`}
                  style={fanAnimStyle}
                  className="animate-card-fan-in relative shrink-0 transition-[margin] duration-200 ease-out"
                >
                  <button
                    ref={(el) => {
                      phoneCardRefs.current[idx] = el;
                    }}
                    type="button"
                    draggable={false}
                    data-fan-card-id={card.id}
                    onPointerDown={() => handlePhoneCardPointerDown(card)}
                    onClick={() => handlePhoneFanCardClick(card)}
                    onContextMenu={(e) => e.preventDefault()}
                    onKeyDown={(e) => handleCardKeyDown(e, idx, "phone")}
                    disabled={disabled}
                    aria-pressed={isActive}
                    aria-label={getCardAriaLabel(card, idx, isSelected, isArmed)}
                    style={{
                      transform: `translateY(${isInspected ? -12 : isActive ? yOff - 10 : yOff}px) rotate(${isActive ? rot * 0.45 : rot}deg)`,
                    }}
                    className={`card-no-select relative block h-[134px] w-[81px] select-none transition-transform duration-150 ease-out active:scale-95 disabled:opacity-55 focus-visible:z-40 focus-visible:ring-2 focus-visible:ring-[#D8A24A] focus-visible:outline-none ${
                      card.cardType === "effect"
                        ? isArmed
                          ? "card-effect-selected"
                          : tutorialHighlight === "effect_and_throw"
                            ? "tutorial-highlight-effect"
                            : "drop-shadow-[2px_2px_0_#1F352B]"
                        : "rounded-[6px]"
                    } ${
                      card.cardType === "disc"
                        ? isSelected
                          ? "ring-2 ring-[#D8A24A] shadow-[3px_3px_0_#C9683A]"
                          : tutorialHighlight === "disc"
                            ? "tutorial-highlight"
                            : isInspected
                              ? "ring-2 ring-[#F4EFE1] shadow-[3px_3px_0_#1F352B]"
                              : "shadow-[2px_2px_0_#1F352B]"
                        : ""
                    }`}
                  >
                    <PhoneFanRestFace card={card} selected={isSelected} armed={isArmed} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* DESKTOP DOCKED ROW (>= md): large full-face cards at rest with fan-in deal animation */}
        <div
          role="group"
          aria-label="7-card docked hand: press Left and Right arrow keys to browse cards, Enter or Space to select"
          onContextMenu={(e) => e.preventDefault()}
          className="card-no-select hidden h-[234px] w-full overflow-hidden select-none md:block"
        >
          <div className="grid w-full grid-cols-7 gap-2 pt-1">
            {hand.map((card, idx) => {
              const isSelected = card.cardType === "disc" && selectedDiscId === card.id;
              const isArmed = card.cardType === "effect" && selectedEffectId === card.id;
              const desktopFanStyle = {
                "--fan-from-x": `${(3 - idx) * 32}px`,
                "--fan-from-rot": `${(idx - 3) * 4}deg`,
                animationDelay: `${idx * 35}ms`,
              } as CSSProperties;

              return (
                <div
                  key={`${dealKey}-${card.id}`}
                  style={desktopFanStyle}
                  className="animate-card-fan-in w-full"
                >
                  <button
                    ref={(el) => {
                      desktopCardRefs.current[idx] = el;
                    }}
                    type="button"
                    draggable={false}
                    onClick={() => handleActivateCard(card)}
                    onContextMenu={(e) => e.preventDefault()}
                    onKeyDown={(e) => handleCardKeyDown(e, idx, "desktop")}
                    disabled={disabled}
                    aria-pressed={isSelected || isArmed}
                    aria-label={getCardAriaLabel(card, idx, isSelected, isArmed)}
                    className={`card-no-select group relative h-[224px] w-full text-left select-none transition duration-150 ease-out active:translate-y-0 disabled:opacity-55 focus-visible:ring-2 focus-visible:ring-[#D8A24A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1F352B] focus-visible:outline-none ${
                      card.cardType === "effect"
                        ? isArmed
                          ? "card-effect-selected -translate-y-1.5"
                          : tutorialHighlight === "effect_and_throw"
                            ? "tutorial-highlight-effect -translate-y-1"
                            : "drop-shadow-[2px_3px_0_#1F352B] hover:-translate-y-1"
                        : "rounded-[6px]"
                    } ${
                      card.cardType === "disc"
                        ? isSelected
                          ? "-translate-y-1.5 ring-2 ring-[#D8A24A] shadow-[3px_4px_0_#C9683A]"
                          : tutorialHighlight === "disc"
                            ? "tutorial-highlight -translate-y-1"
                            : "shadow-[2px_3px_0_#1F352B] hover:-translate-y-1 hover:ring-2 hover:ring-[#D8A24A]/80"
                        : ""
                    }`}
                  >
                    {card.cardType === "disc" ? (
                      <FullDiscCardFace
                        card={card}
                        selected={isSelected}
                        shortcutLabel={String(idx + 1)}
                      />
                    ) : (
                      <FullEffectCardFace
                        card={card}
                        armed={isArmed}
                        shortcutLabel={String(idx + 1)}
                      />
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Action Row BELOW the cards: Throw CTA + Redraw + Deck count */}
        <div
          role="group"
          aria-label="Throw and redraw controls"
          className="flex w-full items-center gap-1.5"
        >
          <button
            type="button"
            onClick={() => {
              setInspectedCardId(null);
              if (isFreeRedrawArmed) {
                onDiscardHand();
              } else if (isUndoArmed && selectedEffect) {
                if (canUndoThrow) onUndoThrow(selectedEffect.id);
              } else {
                onThrow();
              }
            }}
            disabled={
              disabled ||
              (isUndoArmed ? !canUndoThrow : !isFreeRedrawArmed && !selectedDisc)
            }
            className={`wpa-cta wpa-display flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 px-3 text-base font-bold transition duration-150 disabled:cursor-not-allowed disabled:bg-[#D5C5A3] disabled:text-[#2B2A24]/60 focus-visible:ring-2 focus-visible:ring-[#D8A24A] focus-visible:outline-none ${
              selectedDisc && (tutorialHighlight === "throw" || tutorialHighlight === "effect_and_throw")
                ? "tutorial-highlight"
                : ""
            }`}
          >
            {isFreeRedrawArmed ? (
              <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : isUndoArmed ? (
              <Undo2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Target className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">
              {isFreeRedrawArmed
                ? "PLAY FREE REDRAW · 0 PENALTY"
                : isUndoArmed
                  ? canUndoThrow
                    ? "PLAY MULLIGAN · UNDO LAST THROW"
                    : "NO THROW TO UNDO ON THIS HOLE"
                  : selectedDisc
                    ? selectedEffect
                      ? `THROW · ${selectedDisc.shortName} (${selectedEffect.shortTag})`
                      : `THROW · ${selectedDisc.shortName}`
                    : "SELECT A DISC CARD"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setInspectedCardId(null);
              onDiscardHand();
            }}
            disabled={disabled}
            title={
              isOnlyEffects
                ? "Only effect cards in hand — discard hand and draw 7 new cards for free"
                : alreadyRedrawnBeforeThrow
                  ? "Already redrawn before throwing — discard hand and draw 7 new cards with no extra penalty"
                  : hasFreeRedrawCard
                    ? "Free Redraw card in hand — discard hand and draw 7 new cards with no +1 penalty"
                    : "Discard current hand and draw 7 new cards (+1 stroke penalty)"
            }
            aria-label={
              isOnlyEffects
                ? "Redraw hand for free (only effect cards in hand)"
                : alreadyRedrawnBeforeThrow
                  ? "Redraw hand for free (already redrawn before throwing)"
                  : hasFreeRedrawCard
                    ? "Redraw hand for free (using Free Redraw card)"
                    : "Redraw hand (+1 stroke penalty)"
            }
            className="wpa-tag flex h-11 shrink-0 items-center justify-center gap-1 px-3 text-xs font-extrabold transition hover:bg-[#E6DEC8] active:translate-x-[1px] active:translate-y-[1px] disabled:opacity-45 focus-visible:ring-2 focus-visible:ring-[#D8A24A] focus-visible:outline-none"
          >
            <RefreshCw className="h-3.5 w-3.5 shrink-0 text-[#345641]" aria-hidden="true" />
            <span className="wpa-display text-xs">Redraw</span>
            <span
              className={`rounded-[3px] border border-[#2B2A24] px-1 py-0.5 text-[10px] leading-none font-black ${
                isFreeRedraw
                  ? "bg-[#A7B57E] text-[#1F352B]"
                  : "bg-[#D8A24A] text-[#2B2A24]"
              }`}
            >
              {isFreeRedraw ? "Free" : "+1"}
            </span>
          </button>

          <div
            className="wpa-tag hidden h-11 shrink-0 items-center gap-1 px-2.5 text-xs font-bold text-[#2B2A24] sm:flex"
            title="Shared deck / discard pile (reshuffles automatically)"
          >
            <Layers className="h-3.5 w-3.5 text-[#345641]" aria-hidden="true" />
            <span className="tabular-nums">
              {deckCount}/{discardCount}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
