"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Layers, Sparkles, Target, X } from "lucide-react";
import { DiscCardFace, EffectCardFace } from "@/components/card-faces";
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
  const [frontCardId, setFrontCardId] = useState<string | null>(selectedDiscId);
  const cardButtonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const handStripRef = useRef<HTMLDivElement | null>(null);
  const selectedDiscIdRef = useRef(selectedDiscId);
  const selectedEffectIdRef = useRef(selectedEffectId);
  const suppressClickRef = useRef(false);
  const slideStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    isSliding: boolean;
  } | null>(null);

  useEffect(() => {
    selectedDiscIdRef.current = selectedDiscId;
  }, [selectedDiscId]);

  useEffect(() => {
    selectedEffectIdRef.current = selectedEffectId;
  }, [selectedEffectId]);

  const totalCards = hand.length + effectHand.length;
  const compassDeg = radToCompassDeg(aimAngleRad);

  const selectCardAtPoint = useCallback(
    (clientX: number, clientY: number) => {
      const strip = handStripRef.current;
      if (!strip) return;

      let cardEl: HTMLElement | null = null;
      const directEl = document.elementFromPoint(clientX, clientY);
      if (directEl) {
        const candidate = directEl.closest<HTMLElement>("[data-card-id]");
        if (candidate && strip.contains(candidate)) {
          cardEl = candidate;
        }
      }

      if (!cardEl) {
        const stripRect = strip.getBoundingClientRect();
        if (clientX < stripRect.left - 24 || clientX > stripRect.right + 24) return;
        const cards = strip.querySelectorAll<HTMLElement>("[data-card-id]");
        let bestDist = Infinity;
        for (const el of cards) {
          const rect = el.getBoundingClientRect();
          const centerX = rect.left + rect.width / 2;
          const dist = Math.abs(clientX - centerX);
          if (dist < bestDist) {
            bestDist = dist;
            cardEl = el;
          }
        }
      }

      if (!cardEl) return;
      const kind = cardEl.dataset.cardKind;
      const id = cardEl.dataset.cardId;
      if (!id) return;

      if (kind === "disc" && id !== selectedDiscIdRef.current) {
        selectedDiscIdRef.current = id;
        setFrontCardId(id);
        onSelectDisc(id);
        cardEl.querySelector<HTMLButtonElement>("button[aria-pressed]")?.focus({ preventScroll: true });
      } else if (kind === "effect" && id !== selectedEffectIdRef.current) {
        selectedEffectIdRef.current = id;
        setFrontCardId(id);
        onSelectEffect(id);
        cardEl.querySelector<HTMLButtonElement>("button[aria-pressed]")?.focus({ preventScroll: true });
      }
    },
    [onSelectDisc, onSelectEffect],
  );

  const handleHandPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (disabled) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if ((e.target as HTMLElement | null)?.closest("[data-card-info='true']")) return;

      slideStateRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        isSliding: false,
      };
    },
    [disabled],
  );

  const handleHandPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const state = slideStateRef.current;
      if (!state || state.pointerId !== e.pointerId) return;

      const dx = Math.abs(e.clientX - state.startX);
      const dy = Math.abs(e.clientY - state.startY);
      if (!state.isSliding && (dx >= 6 || dy >= 6)) {
        state.isSliding = true;
        suppressClickRef.current = true;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore if capture is unsupported
        }
      }

      if (state.isSliding) {
        selectCardAtPoint(e.clientX, e.clientY);
      }
    },
    [selectCardAtPoint],
  );

  const handleHandPointerEnd = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const state = slideStateRef.current;
    if (!state || state.pointerId !== e.pointerId) return;

    if (state.isSliding) {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 80);
    }
    slideStateRef.current = null;
  }, []);

  const handleHandClickCapture = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
      suppressClickRef.current = false;
    }
  }, []);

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
    : "Select card";

  const handleClickDisc = useCallback(
    (id: string) => {
      setFrontCardId(id);
      onSelectDisc(id);
    },
    [onSelectDisc],
  );

  const handleClickEffect = useCallback(
    (id: string) => {
      setFrontCardId(id);
      onSelectEffect(id);
    },
    [onSelectEffect],
  );

  const handleShowInfo = useCallback((title: string, body: string) => {
    setTooltipItem({ title, body });
  }, []);

  // Arrow-key navigation across all disc + effect cards in the unified TCG hand
  const handleCardKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
      if (totalCards <= 1) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        e.stopPropagation();
        const nextIdx = (index + 1) % totalCards;
        cardButtonRefs.current[nextIdx]?.focus();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        e.stopPropagation();
        const prevIdx = (index - 1 + totalCards) % totalCards;
        cardButtonRefs.current[prevIdx]?.focus();
      }
    },
    [totalCards],
  );

  return (
    <section
      aria-label="Floating shot controls and docked TCG card hand"
      className="pointer-events-none relative flex w-full flex-col justify-end bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent px-2 pt-5 pb-[max(0.45rem,env(safe-area-inset-bottom))] sm:px-3"
    >
      {/* Inline card tooltip or AI Caddy tip banner */}
      {(tooltipItem || caddyMessage) && (
        <div className="pointer-events-auto mx-auto mb-2 w-full max-w-xl">
          <div
            role="status"
            className="flex items-start justify-between gap-2 rounded-xl border border-emerald-300/60 bg-slate-950/90 px-3 py-2 text-xs text-emerald-50 shadow-xl backdrop-blur-md animate-notice-in"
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
              className="shrink-0 rounded-md p-0.5 text-emerald-200 hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Floating Aim Controls + Deck Counter + Pinned Throw & Caddy Row */}
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-1 px-0.5 sm:gap-1.5">
        <div
          role="group"
          aria-label="Rotate throw aim"
          className="pointer-events-auto flex items-center gap-0.5 rounded-2xl border border-white/20 bg-slate-950/75 p-1 shadow-lg backdrop-blur-md sm:gap-1"
        >
          <button
            type="button"
            onClick={() => onRotateAim(-10)}
            disabled={disabled}
            aria-label="Rotate aim 10 degrees left"
            className="flex h-9 min-w-[30px] items-center justify-center rounded-xl bg-white/10 px-1.5 text-[11px] font-extrabold text-white transition hover:bg-white/20 active:scale-95 disabled:opacity-45 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none sm:h-10 sm:min-w-[38px] sm:px-2 sm:text-xs"
          >
            -10°
          </button>
          <button
            type="button"
            onClick={() => onRotateAim(-2)}
            disabled={disabled}
            aria-label="Rotate aim 2 degrees left"
            className="flex h-9 w-7 items-center justify-center rounded-xl bg-white/10 text-white transition hover:bg-white/20 active:scale-95 disabled:opacity-45 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none sm:h-10 sm:w-9"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="flex h-9 min-w-[60px] flex-col items-center justify-center rounded-xl bg-white/10 px-1.5 leading-tight sm:h-10 sm:min-w-[78px] sm:px-2">
            <span className="text-[10px] font-black text-white sm:text-[11px]">{compassDeg}°</span>
            <span
              className={`text-[9px] font-extrabold sm:text-[10px] ${
                expectedLabel.includes("OB")
                  ? "text-rose-300"
                  : expectedLabel.includes("Putt")
                    ? "text-amber-300"
                    : "text-emerald-300"
              }`}
            >
              {expectedLabel}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onRotateAim(2)}
            disabled={disabled}
            aria-label="Rotate aim 2 degrees right"
            className="flex h-9 w-7 items-center justify-center rounded-xl bg-white/10 text-white transition hover:bg-white/20 active:scale-95 disabled:opacity-45 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none sm:h-10 sm:w-9"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onRotateAim(10)}
            disabled={disabled}
            aria-label="Rotate aim 10 degrees right"
            className="flex h-9 min-w-[30px] items-center justify-center rounded-xl bg-white/10 px-1.5 text-[11px] font-extrabold text-white transition hover:bg-white/20 active:scale-95 disabled:opacity-45 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none sm:h-10 sm:min-w-[38px] sm:px-2 sm:text-xs"
          >
            +10°
          </button>
        </div>

        <div
          className="pointer-events-auto hidden shrink-0 items-center gap-1.5 rounded-xl border border-white/15 bg-slate-950/75 px-2.5 py-2 text-[11px] font-bold text-slate-200 backdrop-blur-md md:flex"
          title="Remaining cards in deck and discard pile (reshuffles automatically)"
        >
          <Layers className="h-3.5 w-3.5 text-emerald-400" />
          <span>Deck {deckCount}</span>
          <span className="text-white/30">·</span>
          <span>Disc {discardCount}</span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-white/20 bg-slate-950/75 p-1 shadow-lg backdrop-blur-md sm:gap-1.5">
          <button
            type="button"
            onClick={onAskCaddy}
            disabled={disabled || caddyLoading}
            title="Ask AI Caddy for shot advice"
            aria-label="Ask AI Caddy"
            className="flex h-9 w-9 items-center justify-center gap-1 rounded-xl border border-emerald-400/40 bg-emerald-950/80 text-xs font-bold text-emerald-200 transition hover:bg-emerald-900 active:scale-95 disabled:opacity-45 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none sm:h-10 sm:w-auto sm:px-2.5"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{caddyLoading ? "Reading…" : "Caddy"}</span>
          </button>

          <button
            type="button"
            onClick={onThrow}
            disabled={disabled || !selectedDiscId}
            className="flex h-9 min-w-[82px] items-center justify-center gap-1 rounded-xl bg-emerald-500 px-3 text-xs font-black tracking-wide text-slate-950 shadow-md shadow-emerald-950/40 transition duration-150 hover:bg-emerald-400 active:scale-[0.96] disabled:cursor-not-allowed disabled:bg-slate-600 disabled:text-slate-300 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-1 focus-visible:outline-none sm:h-10 sm:min-w-[104px] sm:gap-1.5 sm:px-4 sm:text-sm"
          >
            <Target className="h-4 w-4" />
            THROW
          </button>
        </div>
      </div>

      {/* Unified Permanently Docked TCG Hand (equal-height cards tucked partially behind each other) */}
      <div
        ref={handStripRef}
        role="group"
        aria-label="Player card hand: click or slide across cards to bring one to the front, or use Left and Right arrow keys"
        onPointerDown={handleHandPointerDown}
        onPointerMove={handleHandPointerMove}
        onPointerUp={handleHandPointerEnd}
        onPointerCancel={handleHandPointerEnd}
        onClickCapture={handleHandClickCapture}
        className="tcg-hand-strip pointer-events-auto mx-auto mt-2.5 flex w-full max-w-5xl cursor-grab touch-none select-none items-end justify-center px-1"
      >
        {hand.map((card, idx) => (
          <DiscCardFace
            key={card.id}
            card={card}
            handIndex={idx}
            shortcutLabel={String(idx + 1)}
            selected={selectedDiscId === card.id}
            isFront={frontCardId === card.id}
            disabled={disabled}
            onSelect={handleClickDisc}
            onShowInfo={handleShowInfo}
            onCardKeyDown={handleCardKeyDown}
            buttonRef={(el) => {
              cardButtonRefs.current[idx] = el;
            }}
          />
        ))}

        {effectHand.map((fx, fxIdx) => {
          const unifiedIdx = hand.length + fxIdx;
          return (
            <EffectCardFace
              key={fx.id}
              card={fx}
              handIndex={unifiedIdx}
              shortcutLabel={["Q", "W", "E"][fxIdx] ?? "FX"}
              selected={selectedEffectId === fx.id}
              isFront={frontCardId === fx.id}
              disabled={disabled}
              onSelect={handleClickEffect}
              onShowInfo={handleShowInfo}
              onCardKeyDown={handleCardKeyDown}
              buttonRef={(el) => {
                cardButtonRefs.current[unifiedIdx] = el;
              }}
            />
          );
        })}
      </div>
    </section>
  );
}
