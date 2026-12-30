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
  DiscCardTab,
  EffectDrawerCard,
  EffectIllustration,
  ExpandedDiscCardPanel,
} from "@/components/card-faces";
import { getEffectAccent } from "@/lib/game/cards";
import { radToCompassDeg } from "@/lib/game/physics";
import type { DiscThrowCard, EffectCard, ShotPreview } from "@/lib/game/types";

type ControlDeckProps = {
  hand: DiscThrowCard[];
  effectHand: EffectCard[];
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

export function ControlDeck({
  hand,
  effectHand,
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
  const [tooltipItem, setTooltipItem] = useState<{ title: string; body: string } | null>(null);
  const [effectDrawerOpen, setEffectDrawerOpen] = useState(false);
  const tabButtonRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const selectedDisc = hand.find((c) => c.id === selectedDiscId) ?? null;
  const selectedEffect = effectHand.find((fx) => fx.id === selectedEffectId) ?? null;
  const selectedEffectAccent = selectedEffect ? getEffectAccent(selectedEffect.kind) : null;
  const compassDeg = radToCompassDeg(aimAngleRad);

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

  const handleShowInfo = useCallback((title: string, body: string) => {
    setTooltipItem({ title, body });
  }, []);

  const handleTabSelect = useCallback(
    (id: string) => {
      setEffectDrawerOpen(false);
      onSelectDisc(id);
    },
    [onSelectDisc],
  );

  const handleEffectPick = useCallback(
    (id: string) => {
      onSelectEffect(id);
      setEffectDrawerOpen(false);
    },
    [onSelectEffect],
  );

  const handleCollapseCard = useCallback(() => {
    if (selectedDiscId) {
      onSelectDisc(selectedDiscId);
    }
  }, [selectedDiscId, onSelectDisc]);

  const handleDetachEffect = useCallback(() => {
    if (selectedEffectId) {
      onSelectEffect(selectedEffectId);
    }
  }, [selectedEffectId, onSelectEffect]);

  // Escape collapses the expanded card panel, closes the effect drawer, and dismisses tooltips
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (effectDrawerOpen) {
        e.preventDefault();
        setEffectDrawerOpen(false);
      } else if (tooltipItem) {
        e.preventDefault();
        setTooltipItem(null);
      } else if (selectedDiscId) {
        e.preventDefault();
        onSelectDisc(selectedDiscId);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [effectDrawerOpen, tooltipItem, selectedDiscId, onSelectDisc]);

  // Arrow-key navigation between the 5 card tabs
  const handleTabKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
      if (hand.length <= 1) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        e.stopPropagation();
        const nextIdx = (index + 1) % hand.length;
        tabButtonRefs.current[nextIdx]?.focus();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        e.stopPropagation();
        const prevIdx = (index - 1 + hand.length) % hand.length;
        tabButtonRefs.current[prevIdx]?.focus();
      }
    },
    [hand.length],
  );

  return (
    <section
      aria-label="Shot controls, effects drawer, and card hand"
      className="pointer-events-none relative flex w-full flex-col justify-end bg-gradient-to-t from-slate-950/92 via-slate-950/55 to-transparent px-2 pt-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-3"
    >
      {/* Inline card tooltip (reachable even from unselected tabs) or AI Caddy tip */}
      {(tooltipItem || caddyMessage) && (
        <div className="pointer-events-auto mx-auto mb-2 w-full max-w-lg">
          <div
            role="status"
            className="animate-notice-in flex items-start justify-between gap-2 rounded-xl border border-emerald-300/60 bg-slate-950/95 px-3 py-2 text-xs text-emerald-50 shadow-xl backdrop-blur-md"
          >
            <div className="leading-snug">
              {tooltipItem ? (
                <>
                  <span className="font-extrabold text-amber-300">{tooltipItem.title}: </span>
                  <span>{tooltipItem.body}</span>
                </>
              ) : (
                <>
                  <span className="font-extrabold text-emerald-300">AI Caddy: </span>
                  <span>{caddyMessage}</span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setTooltipItem(null);
                onClearCaddy();
              }}
              aria-label="Dismiss tip"
              className="shrink-0 rounded-md p-1 text-emerald-200 hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Effect Cards Drawer */}
      {effectDrawerOpen && (
        <div
          role="dialog"
          aria-label="Available effect cards"
          className="animate-panel-in pointer-events-auto mx-auto mb-2 w-full max-w-lg overflow-y-auto overscroll-contain rounded-2xl border-2 border-indigo-300/80 bg-slate-950/95 p-3 text-slate-100 shadow-[0_18px_42px_rgba(2,6,23,0.7)] backdrop-blur-md"
          style={{ maxHeight: "min(48dvh, 330px)" }}
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-amber-300" aria-hidden="true" />
              <h2 className="text-xs font-black tracking-wide uppercase text-white">
                Effect Cards ({effectHand.length})
              </h2>
              <span className="text-[11px] font-medium text-slate-400">Attach up to 1</span>
            </div>
            <button
              type="button"
              onClick={() => setEffectDrawerOpen(false)}
              aria-label="Close effect cards drawer"
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-slate-200 transition hover:bg-white/20 active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {effectHand.length === 0 ? (
            <p className="rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-center text-xs font-medium text-slate-300">
              All effect cards for this hole have been used. Fresh effects deal on the next hole.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {effectHand.map((fx, idx) => (
                <EffectDrawerCard
                  key={fx.id}
                  card={fx}
                  shortcutLabel={["Q", "W", "E"][idx] ?? "FX"}
                  selected={selectedEffectId === fx.id}
                  disabled={disabled}
                  onSelect={handleEffectPick}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Single Expanded Card Reading Panel (shown when a disc tab is selected & drawer is closed) */}
      {selectedDisc && !effectDrawerOpen && (
        <ExpandedDiscCardPanel
          card={selectedDisc}
          attachedEffect={selectedEffect}
          onCollapse={handleCollapseCard}
          onDetachEffect={handleDetachEffect}
        />
      )}

      {/* Docked Controls Container (safe-area aware, always reachable at every width) */}
      <div className="pointer-events-auto mx-auto flex w-full max-w-lg flex-col gap-1.5">
        {/* Row 1: Effect Toggle Pill + Attached Removable Chip + Aim Readout & Caddy */}
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setEffectDrawerOpen((open) => !open)}
              disabled={disabled}
              aria-expanded={effectDrawerOpen}
              aria-label={`Toggle effect cards drawer (${effectHand.length} available)`}
              className={`flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-extrabold transition active:scale-[0.97] disabled:opacity-45 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none ${
                effectDrawerOpen
                  ? "border-amber-300 bg-indigo-900/95 text-white shadow-md"
                  : selectedEffect
                    ? "border-indigo-300/80 bg-indigo-950/90 text-indigo-100 hover:bg-indigo-900/90"
                    : "border-white/20 bg-slate-900/90 text-slate-100 hover:border-indigo-300/60 hover:bg-slate-800/95"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              <span>Effects ({effectHand.length})</span>
              {effectDrawerOpen ? (
                <ChevronDown className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
              ) : (
                <ChevronUp className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
              )}
            </button>

            {/* Removable attached effect chip (at most one at a time) */}
            {selectedEffect && selectedEffectAccent && (
              <div
                className="flex min-h-[44px] min-w-0 items-center gap-1.5 rounded-xl border-2 pr-1 pl-2 text-xs font-black shadow-md"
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
                <span className="truncate">{selectedEffect.name}</span>
                <span className="hidden rounded bg-white/80 px-1 py-0.5 text-[10px] sm:inline">
                  {selectedEffect.shortTag}
                </span>
                <button
                  type="button"
                  onClick={handleDetachEffect}
                  disabled={disabled}
                  aria-label={`Remove attached effect ${selectedEffect.name}`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/75 text-slate-800 transition hover:bg-white active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <div
              className="flex min-h-[44px] flex-col items-center justify-center rounded-xl border border-white/15 bg-slate-900/90 px-2.5 leading-tight"
              title="Current aim angle and expected landing lie"
            >
              <span className="text-[10px] font-black text-white">{compassDeg}°</span>
              <span
                className={`text-[9px] font-extrabold ${
                  expectedLabel.includes("OB")
                    ? "text-rose-300"
                    : expectedLabel.includes("Putt")
                      ? "text-amber-300"
                      : expectedLabel === "No card"
                        ? "text-slate-400"
                        : "text-emerald-300"
                }`}
              >
                {expectedLabel}
              </span>
            </div>

            <div
              className="hidden min-h-[44px] items-center gap-1 rounded-xl border border-white/15 bg-slate-900/90 px-2 text-[10px] font-bold text-slate-300 sm:flex"
              title="Remaining cards in deck and discard pile (reshuffles automatically)"
            >
              <Layers className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <span>{deckCount}/{discardCount}</span>
            </div>

            <button
              type="button"
              onClick={onAskCaddy}
              disabled={disabled || caddyLoading}
              title="Ask AI Caddy for shot advice"
              aria-label="Ask AI Caddy"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-xl border border-emerald-400/40 bg-emerald-950/90 px-2.5 text-xs font-bold text-emerald-200 transition hover:bg-emerald-900 active:scale-95 disabled:opacity-45 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{caddyLoading ? "Reading…" : "Caddy"}</span>
            </button>
          </div>
        </div>

        {/* Row 2: Prominent Throw Action Flanked by Aim Adjustment Buttons */}
        <div
          role="group"
          aria-label="Throw action and aim adjustment controls"
          className="flex w-full items-center gap-1"
        >
          <button
            type="button"
            onClick={() => onRotateAim(-10)}
            disabled={disabled}
            aria-label="Rotate aim 10 degrees left"
            className="flex h-11 min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-white/15 bg-slate-900/95 px-2 text-xs font-extrabold text-white transition hover:bg-slate-800 active:scale-95 disabled:opacity-45 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
          >
            -10°
          </button>
          <button
            type="button"
            onClick={() => onRotateAim(-2)}
            disabled={disabled}
            aria-label="Rotate aim 2 degrees left"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-slate-900/95 text-white transition hover:bg-slate-800 active:scale-95 disabled:opacity-45 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onThrow}
            disabled={disabled || !selectedDiscId}
            className="flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 text-sm font-black tracking-wide text-slate-950 shadow-lg shadow-emerald-950/50 transition duration-150 hover:bg-emerald-400 active:scale-[0.97] disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-300 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-1 focus-visible:ring-offset-slate-950 focus-visible:outline-none"
          >
            <Target className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{selectedDisc ? `THROW · ${selectedDisc.shortName}` : "PICK A CARD"}</span>
          </button>

          <button
            type="button"
            onClick={() => onRotateAim(2)}
            disabled={disabled}
            aria-label="Rotate aim 2 degrees right"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-slate-900/95 text-white transition hover:bg-slate-800 active:scale-95 disabled:opacity-45 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onRotateAim(10)}
            disabled={disabled}
            aria-label="Rotate aim 10 degrees right"
            className="flex h-11 min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-white/15 bg-slate-900/95 px-2 text-xs font-extrabold text-white transition hover:bg-slate-800 active:scale-95 disabled:opacity-45 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
          >
            +10°
          </button>
        </div>

        {/* Row 3: Compact 5-Tab Card Hand Strip (equal widths, zero horizontal scroll/overflow) */}
        <div
          role="group"
          aria-label="5-card hand strip: press Left and Right arrow keys to browse cards, Enter or Space to select, Escape to collapse"
          className="grid w-full grid-cols-5 gap-1.5"
        >
          {hand.map((card, idx) => (
            <DiscCardTab
              key={card.id}
              card={card}
              handIndex={idx}
              shortcutLabel={String(idx + 1)}
              selected={selectedDiscId === card.id}
              disabled={disabled}
              onSelect={handleTabSelect}
              onShowInfo={handleShowInfo}
              onCardKeyDown={handleTabKeyDown}
              buttonRef={(el) => {
                tabButtonRefs.current[idx] = el;
              }}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
