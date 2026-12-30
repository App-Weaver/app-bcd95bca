"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Layers,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import {
  DiscShapeBadge,
  EffectIllustration,
  FullDiscCardFace,
  FullEffectCardFace,
  PhoneFanRestFace,
} from "@/components/card-faces";
import { DISC_LABELS, getEffectAccent, THROW_LABELS } from "@/lib/game/cards";
import { radToCompassDeg } from "@/lib/game/physics";
import type { DiscThrowCard, EffectCard, HandCard, ShotPreview } from "@/lib/game/types";

type ControlDeckProps = {
  hand: HandCard[];
  deckCount: number;
  discardCount: number;
  selectedDiscId: string | null;
  selectedEffectId: string | null;
  aimAngleRad: number;
  preview: ShotPreview | null;
  disabled: boolean;
  onSelectDisc: (id: string) => void;
  onSelectEffect: (id: string) => void;
  onRotateAim: (deltaDeg: number) => void;
  onThrow: () => void;
  onAskCaddy: () => void;
  caddyLoading: boolean;
  caddyMessage: string | null;
  onClearCaddy: () => void;
};

// Gentle fan-arc geometry for 5 cards on phones
const PHONE_FAN_ROTATIONS = [-10, -5, 0, 5, 10];
const PHONE_FAN_Y_OFFSETS = [14, 4, 0, 4, 14];

function getCardAriaLabel(card: HandCard, idx: number, isSelected: boolean, isArmed: boolean): string {
  if (card.cardType === "effect") {
    return `Card ${idx + 1}, Effect: ${card.name} (${card.badge}), ${card.shortTag}. ${card.tooltip}${isArmed ? " Currently armed." : ""}`;
  }
  const discMeta = DISC_LABELS[card.discType];
  const throwMeta = THROW_LABELS[card.throwType];
  return `Card ${idx + 1}, Disc Throw: ${card.shortName}, ${discMeta.label}, ${throwMeta.label}. Power ${card.powerFt} feet, accuracy plus or minus ${card.variabilityFt} feet.${card.canPutt ? " Can putt into chains." : ""}${isSelected ? " Selected." : ""}`;
}

export function ControlDeck({
  hand,
  deckCount,
  discardCount,
  selectedDiscId,
  selectedEffectId,
  aimAngleRad,
  preview,
  disabled,
  onSelectDisc,
  onSelectEffect,
  onRotateAim,
  onThrow,
  onAskCaddy,
  caddyLoading,
  caddyMessage,
  onClearCaddy,
}: ControlDeckProps) {
  // Phone picker: which card is currently risen into the full-size readable card above the fan
  const [inspectedCardId, setInspectedCardId] = useState<string | null>(null);
  // Allow user to temporarily expand the compacted hand while a disc is selected
  const [forceExpandHand, setForceExpandHand] = useState(false);

  const phoneCardRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const desktopCardRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const isSlidingFanRef = useRef(false);

  const selectedDisc: DiscThrowCard | null =
    (hand.find((c) => c.id === selectedDiscId && c.cardType === "disc") as DiscThrowCard | undefined) ?? null;
  const selectedEffect: EffectCard | null =
    (hand.find((c) => c.id === selectedEffectId && c.cardType === "effect") as EffectCard | undefined) ?? null;
  const inspectedCard: HandCard | null = hand.find((c) => c.id === inspectedCardId) ?? null;

  const selectedDiscMeta = selectedDisc ? DISC_LABELS[selectedDisc.discType] : null;
  const selectedEffectAccent = selectedEffect ? getEffectAccent(selectedEffect.kind) : null;
  const compassDeg = radToCompassDeg(aimAngleRad);

  // When a disc is selected (and user isn't actively inspecting/expanding), compact the hand so map stays wide open while aiming
  const isHandCompacted = Boolean(selectedDisc) && !forceExpandHand && !inspectedCard;

  const expectedLabel = preview
    ? preview.isPuttLine
      ? `Putt ${preview.puttChancePct}%`
      : preview.expectedSurface === "water_ob"
        ? "Water OB"
        : preview.expectedSurface === "path_ob"
          ? "Path OB"
          : preview.expectedSurface === "rough"
            ? "Rough"
            : "Fairway"
    : "No card";

  const handleActivateCard = useCallback(
    (card: HandCard) => {
      if (disabled) return;
      if (card.cardType === "disc") {
        const isAlreadySelected = selectedDiscId === card.id;
        onSelectDisc(card.id);
        setForceExpandHand(false);
        if (isAlreadySelected) {
          setInspectedCardId(null);
        }
      } else {
        onSelectEffect(card.id);
      }
    },
    [disabled, selectedDiscId, onSelectDisc, onSelectEffect],
  );

  // Phone fan tap: first touch rises & enlarges the card (and previews disc immediately);
  // tapping the already-risen card or pressing Done tucks the fan away for aiming.
  const handlePhoneFanCardClick = useCallback(
    (card: HandCard) => {
      if (disabled) return;
      if (card.cardType === "disc") {
        if (inspectedCardId === card.id) {
          // Already reading this card -> tuck fan to aim cleanly on the map
          setInspectedCardId(null);
          setForceExpandHand(false);
          if (selectedDiscId !== card.id) {
            onSelectDisc(card.id);
          }
        } else {
          // Rise & enlarge this card and immediately preview its flight on the map
          setInspectedCardId(card.id);
          setForceExpandHand(false);
          if (selectedDiscId !== card.id) {
            onSelectDisc(card.id);
          }
        }
      } else {
        if (inspectedCardId === card.id) {
          onSelectEffect(card.id);
          setInspectedCardId(null);
        } else {
          setInspectedCardId(card.id);
          if (selectedEffectId !== card.id) {
            onSelectEffect(card.id);
          }
        }
      }
    },
    [disabled, inspectedCardId, selectedDiscId, selectedEffectId, onSelectDisc, onSelectEffect],
  );

  // Smooth thumb slide across the phone fan arc to inspect & preview cards one-handed
  const handlePhoneFanPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isSlidingFanRef.current || disabled) return;
      const hit = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
      const cardEl = hit?.closest("[data-fan-card-id]") as HTMLElement | null;
      const cardId = cardEl?.dataset.fanCardId;
      if (!cardId || cardId === inspectedCardId) return;
      const card = hand.find((c) => c.id === cardId);
      if (!card) return;
      setInspectedCardId(card.id);
      if (card.cardType === "disc" && selectedDiscId !== card.id) {
        onSelectDisc(card.id);
      }
    },
    [disabled, hand, inspectedCardId, selectedDiscId, onSelectDisc],
  );

  const handleAimButton = useCallback(
    (deltaDeg: number) => {
      setInspectedCardId(null);
      setForceExpandHand(false);
      onRotateAim(deltaDeg);
    },
    [onRotateAim],
  );

  const handleDropEffect = useCallback(() => {
    if (selectedEffectId) {
      onSelectEffect(selectedEffectId);
    }
  }, [selectedEffectId, onSelectEffect]);

  const handleDeselectDisc = useCallback(() => {
    if (selectedDiscId) {
      onSelectDisc(selectedDiscId);
      setInspectedCardId(null);
      setForceExpandHand(false);
    }
  }, [selectedDiscId, onSelectDisc]);

  // Escape dismisses risen phone card first, then deselects active disc
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (inspectedCardId) {
        e.preventDefault();
        setInspectedCardId(null);
      } else if (forceExpandHand) {
        e.preventDefault();
        setForceExpandHand(false);
      } else if (selectedDiscId) {
        e.preventDefault();
        onSelectDisc(selectedDiscId);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [inspectedCardId, forceExpandHand, selectedDiscId, onSelectDisc]);

  // Arrow-key navigation card-to-card along the fan or desktop dock
  const handleCardKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>, index: number, mode: "phone" | "desktop") => {
      if (hand.length <= 1) return;
      const refs = mode === "phone" ? phoneCardRefs : desktopCardRefs;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        e.stopPropagation();
        const nextIdx = (index + 1) % hand.length;
        refs.current[nextIdx]?.focus();
        if (mode === "phone" && inspectedCardId) {
          setInspectedCardId(hand[nextIdx]?.id ?? null);
        }
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        e.stopPropagation();
        const prevIdx = (index - 1 + hand.length) % hand.length;
        refs.current[prevIdx]?.focus();
        if (mode === "phone" && inspectedCardId) {
          setInspectedCardId(hand[prevIdx]?.id ?? null);
        }
      }
    },
    [hand, inspectedCardId],
  );

  return (
    <section
      aria-label="Shot aim controls and 5-card hand"
      className="pointer-events-none relative flex w-full flex-col justify-end bg-gradient-to-t from-slate-950/92 via-slate-950/55 to-transparent px-2 pt-2 pb-[max(0.45rem,env(safe-area-inset-bottom))] md:px-4"
    >
      {/* Optional AI Caddy tip */}
      {caddyMessage && (
        <div className="pointer-events-auto mx-auto mb-2 w-full max-w-xl">
          <div
            role="status"
            className="animate-notice-in flex items-start justify-between gap-2 rounded-xl border border-emerald-300/60 bg-slate-950/95 px-3 py-2 text-xs text-emerald-50 shadow-xl backdrop-blur-md"
          >
            <div className="leading-snug">
              <span className="font-extrabold text-emerald-300">AI Caddy: </span>
              <span>{caddyMessage}</span>
            </div>
            <button
              type="button"
              onClick={onClearCaddy}
              aria-label="Dismiss AI Caddy tip"
              className="shrink-0 rounded-md p-1 text-emerald-200 hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* PHONE ONLY: Risen Full-Size Readable Card above the fan arc when touching/inspecting a card */}
      {inspectedCard && (
        <div className="pointer-events-auto mx-auto mb-2 flex w-full max-w-[260px] flex-col items-center md:hidden">
          <div
            role="region"
            aria-label={`Inspecting ${inspectedCard.cardType === "disc" ? inspectedCard.shortName : inspectedCard.name}`}
            className="animate-card-rise w-full rounded-2xl border-2 border-amber-300 shadow-[0_18px_40px_rgba(2,6,23,0.75)]"
          >
            <div className="h-[224px] w-full">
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

            <div className="flex items-center gap-1.5 rounded-b-2xl bg-slate-950/95 p-1.5">
              {inspectedCard.cardType === "disc" ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedDiscId !== inspectedCard.id) {
                        onSelectDisc(inspectedCard.id);
                      }
                      setInspectedCardId(null);
                      setForceExpandHand(false);
                    }}
                    className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 text-xs font-black text-slate-950 transition active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
                  >
                    <Target className="h-3.5 w-3.5" aria-hidden="true" />
                    Aim This Disc
                  </button>
                  {selectedDiscId === inspectedCard.id && (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectDisc(inspectedCard.id);
                        setInspectedCardId(null);
                      }}
                      className="flex min-h-[40px] items-center justify-center rounded-xl border border-white/20 bg-slate-800 px-2.5 text-xs font-bold text-slate-200 transition active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
                    >
                      Deselect
                    </button>
                  )}
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectEffect(inspectedCard.id);
                      setInspectedCardId(null);
                    }}
                    className={`flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-black transition active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none ${
                      selectedEffectId === inspectedCard.id
                        ? "border border-rose-300/60 bg-rose-950 text-rose-100"
                        : "bg-amber-400 text-slate-950"
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    {selectedEffectId === inspectedCard.id ? "Drop Effect" : "Arm Effect"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectedCardId(null)}
                    aria-label="Close card preview"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-slate-800 text-slate-200 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Aim & Throw Bar — visually tied to the selected card, always reachable with a thumb */}
      <div className="pointer-events-auto mx-auto flex w-full max-w-4xl flex-col gap-1.5">
        {/* Status / Armed-Effect / Selected-Card Tie-In Row */}
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
            {/* Selected Disc Pill (visually tied to aim control) */}
            {selectedDisc && selectedDiscMeta ? (
              <div
                className="flex min-h-[40px] items-center gap-1.5 rounded-xl border-2 bg-slate-950/92 pr-1 pl-2.5 text-xs font-black text-white shadow-md"
                style={{ borderColor: selectedDiscMeta.color }}
              >
                <DiscShapeBadge
                  type={selectedDisc.discType}
                  color={selectedDiscMeta.color}
                  className="h-3.5 w-3.5 shrink-0"
                />
                <span className="truncate">{selectedDisc.shortName}</span>
                <span className="rounded bg-white/10 px-1.5 py-0.5 text-[11px] font-extrabold text-emerald-200">
                  {compassDeg}° · {expectedLabel}
                </span>
                <button
                  type="button"
                  onClick={handleDeselectDisc}
                  disabled={disabled}
                  aria-label={`Deselect ${selectedDisc.shortName}`}
                  title="Deselect card (no penalty)"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-slate-200 transition hover:bg-white/20 active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900/90 px-2.5 text-xs font-bold text-slate-200">
                <span>{compassDeg}°</span>
                <span className="text-slate-400">·</span>
                <span className="text-emerald-200">Pick a disc card to aim</span>
              </div>
            )}

            {/* Armed Effect Pill with obvious Drop button (at most 1 armed at a time) */}
            {selectedEffect && selectedEffectAccent && (
              <div
                className="flex min-h-[40px] min-w-0 items-center gap-1.5 rounded-xl border-2 pr-1 pl-2 text-xs font-black shadow-md"
                style={{
                  backgroundColor: selectedEffectAccent.bg,
                  borderColor: selectedEffectAccent.text,
                  color: selectedEffectAccent.text,
                }}
              >
                <EffectIllustration
                  kind={selectedEffect.kind}
                  color={selectedEffectAccent.text}
                  className="h-4 w-4 shrink-0"
                />
                <span className="truncate">
                  {selectedEffect.name} ({selectedEffect.shortTag})
                </span>
                <button
                  type="button"
                  onClick={handleDropEffect}
                  disabled={disabled}
                  aria-label={`Drop armed effect ${selectedEffect.name}`}
                  className="flex h-7 shrink-0 items-center gap-0.5 rounded-lg bg-white/85 px-1.5 text-[11px] font-black text-slate-900 transition hover:bg-white active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                  Drop
                </button>
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {/* Compact/Expand hand toggle when a disc is selected */}
            {selectedDisc && (
              <button
                type="button"
                onClick={() => {
                  setInspectedCardId(null);
                  setForceExpandHand((v) => !v);
                }}
                aria-expanded={!isHandCompacted}
                className="flex min-h-[40px] items-center gap-1 rounded-xl border border-white/20 bg-slate-900/92 px-2.5 text-xs font-extrabold text-emerald-100 transition hover:bg-slate-800 active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
              >
                {isHandCompacted ? (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Cards</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Hide</span>
                  </>
                )}
              </button>
            )}

            <div
              className="hidden min-h-[40px] items-center gap-1 rounded-xl border border-white/15 bg-slate-900/90 px-2.5 text-xs font-bold text-slate-300 sm:flex"
              title="Shared deck / discard pile (reshuffles automatically)"
            >
              <Layers className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <span>
                {deckCount}/{discardCount}
              </span>
            </div>

            <button
              type="button"
              onClick={onAskCaddy}
              disabled={disabled || caddyLoading}
              title="Ask AI Caddy for shot advice"
              aria-label="Ask AI Caddy"
              className="flex min-h-[40px] min-w-[40px] items-center justify-center gap-1 rounded-xl border border-emerald-400/40 bg-emerald-950/90 px-2.5 text-xs font-bold text-emerald-200 transition hover:bg-emerald-900 active:scale-95 disabled:opacity-45 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{caddyLoading ? "Reading…" : "Caddy"}</span>
            </button>
          </div>
        </div>

        {/* Primary Throw Action Flanked by Aim Controls (visually accented by selected disc) */}
        <div
          role="group"
          aria-label="Throw action and aim adjustment controls"
          style={selectedDiscMeta ? { borderColor: selectedDiscMeta.color } : undefined}
          className={`flex w-full items-center gap-1 rounded-2xl border p-1 transition-colors ${
            selectedDiscMeta
              ? "bg-slate-950/90 shadow-lg"
              : "border-white/10 bg-slate-950/75"
          }`}
        >
          <button
            type="button"
            onClick={() => handleAimButton(-10)}
            disabled={disabled}
            aria-label="Rotate aim 10 degrees left"
            className="flex h-11 min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-white/15 bg-slate-900/95 px-2 text-xs font-extrabold text-white transition hover:bg-slate-800 active:scale-95 disabled:opacity-45 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
          >
            -10°
          </button>
          <button
            type="button"
            onClick={() => handleAimButton(-2)}
            disabled={disabled}
            aria-label="Rotate aim 2 degrees left"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-slate-900/95 text-white transition hover:bg-slate-800 active:scale-95 disabled:opacity-45 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              setInspectedCardId(null);
              setForceExpandHand(false);
              onThrow();
            }}
            disabled={disabled || !selectedDisc}
            className="flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 text-sm font-black tracking-wide text-slate-950 shadow-lg shadow-emerald-950/50 transition duration-150 hover:bg-emerald-400 active:scale-[0.97] disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-300 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-1 focus-visible:ring-offset-slate-950 focus-visible:outline-none"
          >
            <Target className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {selectedDisc
                ? selectedEffect
                  ? `THROW · ${selectedDisc.shortName} (${selectedEffect.shortTag})`
                  : `THROW · ${selectedDisc.shortName}`
                : "SELECT A DISC CARD"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleAimButton(2)}
            disabled={disabled}
            aria-label="Rotate aim 2 degrees right"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-slate-900/95 text-white transition hover:bg-slate-800 active:scale-95 disabled:opacity-45 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => handleAimButton(10)}
            disabled={disabled}
            aria-label="Rotate aim 10 degrees right"
            className="flex h-11 min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-white/15 bg-slate-900/95 px-2 text-xs font-extrabold text-white transition hover:bg-slate-800 active:scale-95 disabled:opacity-45 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
          >
            +10°
          </button>
        </div>

        {/* PHONE FAN-ARC PICKER (< md): anchored to bottom edge, resting cards show icon + short names only */}
        <div
          role="group"
          aria-label="5-card fan hand: touch or tap a card to enlarge and read, arrow keys to browse, Enter or Space to pick"
          onPointerDown={() => {
            isSlidingFanRef.current = true;
          }}
          onPointerMove={handlePhoneFanPointerMove}
          onPointerUp={() => {
            isSlidingFanRef.current = false;
          }}
          onPointerCancel={() => {
            isSlidingFanRef.current = false;
          }}
          className={`relative flex w-full items-end justify-center overflow-visible pt-1 transition-all duration-200 ease-out md:hidden ${
            isHandCompacted ? "h-[60px]" : "h-[118px]"
          }`}
        >
          <div className="flex w-full items-end justify-center px-1">
            {hand.map((card, idx) => {
              const isSelected = card.cardType === "disc" && selectedDiscId === card.id;
              const isArmed = card.cardType === "effect" && selectedEffectId === card.id;
              const isInspected = inspectedCardId === card.id;
              const rot = PHONE_FAN_ROTATIONS[idx] ?? 0;
              const yOff = isHandCompacted ? 34 : PHONE_FAN_Y_OFFSETS[idx] ?? 0;

              return (
                <button
                  key={card.id}
                  ref={(el) => {
                    phoneCardRefs.current[idx] = el;
                  }}
                  type="button"
                  data-fan-card-id={card.id}
                  onClick={() => handlePhoneFanCardClick(card)}
                  onKeyDown={(e) => handleCardKeyDown(e, idx, "phone")}
                  disabled={disabled}
                  aria-pressed={isSelected || isArmed}
                  aria-label={getCardAriaLabel(card, idx, isSelected, isArmed)}
                  style={{
                    transform: `translateY(${isInspected ? -8 : yOff}px) rotate(${rot}deg)`,
                    zIndex: isInspected ? 30 : isSelected || isArmed ? 20 : 10 + idx,
                  }}
                  className={`relative -mx-1.5 h-[106px] w-[76px] shrink-0 transition-transform duration-150 ease-out active:scale-95 disabled:opacity-55 focus-visible:z-40 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none ${
                    card.cardType === "effect" ? "card-effect-shape" : "rounded-xl"
                  } ${
                    isSelected || isArmed
                      ? "ring-2 ring-amber-300 shadow-[0_8px_22px_rgba(16,185,129,0.55)]"
                      : isInspected
                        ? "ring-2 ring-white shadow-xl"
                        : "shadow-lg ring-1 ring-black/35"
                  }`}
                >
                  <PhoneFanRestFace card={card} selected={isSelected} armed={isArmed} />
                </button>
              );
            })}
          </div>
        </div>

        {/* DESKTOP DOCKED ROW (>= md): large full-face cards at rest with no arc; slides partly down while aiming */}
        <div
          role="group"
          aria-label="5-card docked hand: press Left and Right arrow keys to browse cards, Enter or Space to select"
          className={`hidden w-full overflow-hidden transition-all duration-200 ease-out md:block ${
            isHandCompacted ? "h-[92px]" : "h-[212px]"
          }`}
        >
          <div className="grid w-full grid-cols-5 gap-2.5 pt-1">
            {hand.map((card, idx) => {
              const isSelected = card.cardType === "disc" && selectedDiscId === card.id;
              const isArmed = card.cardType === "effect" && selectedEffectId === card.id;

              return (
                <button
                  key={card.id}
                  ref={(el) => {
                    desktopCardRefs.current[idx] = el;
                  }}
                  type="button"
                  onClick={() => handleActivateCard(card)}
                  onKeyDown={(e) => handleCardKeyDown(e, idx, "desktop")}
                  disabled={disabled}
                  aria-pressed={isSelected || isArmed}
                  aria-label={getCardAriaLabel(card, idx, isSelected, isArmed)}
                  className={`group relative h-[204px] w-full text-left transition duration-150 ease-out active:scale-[0.98] disabled:opacity-55 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus-visible:outline-none ${
                    card.cardType === "effect" ? "card-effect-shape" : "rounded-2xl"
                  } ${
                    isSelected
                      ? "ring-2 ring-amber-300 shadow-[0_0_0_2px_rgba(16,185,129,0.9),0_12px_28px_rgba(6,78,59,0.65)]"
                      : isArmed
                        ? "ring-2 ring-amber-300 shadow-[0_10px_24px_rgba(99,102,241,0.55)]"
                        : "shadow-lg ring-1 ring-white/25 hover:-translate-y-1 hover:ring-emerald-300"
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
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
