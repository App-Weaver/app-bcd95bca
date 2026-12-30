"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Info, Layers, Sparkles, Target, X } from "lucide-react";
import { DISC_LABELS, getEffectAccent, THROW_LABELS } from "@/lib/game/cards";
import { radToCompassDeg } from "@/lib/game/physics";
import type { DiscThrowCard, DiscType, EffectCard, ShotPreview } from "@/lib/game/types";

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

function DiscShapeIcon({ type, color }: { type: DiscType; color: string }) {
  switch (type) {
    case "distance_driver":
      return (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
          <polygon points="8,1 15,8 8,15 1,8" fill={color} />
        </svg>
      );
    case "fairway_driver":
      return (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
          <polygon points="8,1 14,4.5 14,11.5 8,15 2,11.5 2,4.5" fill={color} />
        </svg>
      );
    case "mid_range":
      return (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
          <rect x="2.5" y="2.5" width="11" height="11" rx="2" fill={color} />
        </svg>
      );
    case "putter":
      return (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
          <circle cx="8" cy="8" r="6" fill={color} />
        </svg>
      );
  }
}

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
    : "Select card";

  return (
    <section
      aria-label="Shot controls and card hand"
      className="relative z-20 shrink-0 border-t border-emerald-900/15 bg-stone-50/98 px-2.5 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(15,23,42,0.12)]"
    >
      {/* Inline card tooltip or AI Caddy tip banner */}
      {(tooltipItem || caddyMessage) && (
        <div
          role="status"
          className="mb-2 flex items-start justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/95 px-3 py-1.5 text-xs text-emerald-950 shadow-sm animate-notice-in"
        >
          <div className="leading-snug">
            {tooltipItem ? (
              <>
                <span className="font-bold">{tooltipItem.title}: </span>
                <span>{tooltipItem.body}</span>
              </>
            ) : (
              <>
                <span className="font-bold">AI Caddy: </span>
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
            className="shrink-0 rounded-md p-0.5 text-emerald-700 hover:bg-emerald-100 focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:outline-none"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Row 1: Aim Controls + Prominent Throw CTA */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-1" role="group" aria-label="Rotate throw aim">
          <button
            type="button"
            onClick={() => onRotateAim(-10)}
            disabled={disabled}
            aria-label="Rotate aim 10 degrees left"
            className="flex h-11 min-w-[40px] items-center justify-center rounded-xl border border-stone-300 bg-white px-2 text-xs font-bold text-slate-700 shadow-xs transition hover:bg-stone-100 active:scale-95 disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:outline-none"
          >
            -10°
          </button>
          <button
            type="button"
            onClick={() => onRotateAim(-2)}
            disabled={disabled}
            aria-label="Rotate aim 2 degrees left"
            className="flex h-11 w-10 items-center justify-center rounded-xl border border-stone-300 bg-white text-slate-700 shadow-xs transition hover:bg-stone-100 active:scale-95 disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:outline-none"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="flex h-11 min-w-[82px] flex-col items-center justify-center rounded-xl border border-stone-200 bg-stone-100/90 px-2 leading-tight">
            <span className="text-[11px] font-extrabold text-slate-900">{compassDeg}°</span>
            <span
              className={`text-[10px] font-bold ${
                expectedLabel.includes("OB")
                  ? "text-rose-600"
                  : expectedLabel.includes("Putt")
                    ? "text-amber-700"
                    : "text-emerald-700"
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
            className="flex h-11 w-10 items-center justify-center rounded-xl border border-stone-300 bg-white text-slate-700 shadow-xs transition hover:bg-stone-100 active:scale-95 disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:outline-none"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onRotateAim(10)}
            disabled={disabled}
            aria-label="Rotate aim 10 degrees right"
            className="flex h-11 min-w-[40px] items-center justify-center rounded-xl border border-stone-300 bg-white px-2 text-xs font-bold text-slate-700 shadow-xs transition hover:bg-stone-100 active:scale-95 disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:outline-none"
          >
            +10°
          </button>
        </div>

        <div className="flex flex-1 items-center justify-end gap-1.5 sm:flex-none">
          <button
            type="button"
            onClick={onAskCaddy}
            disabled={disabled || caddyLoading}
            title="Ask AI Caddy for shot advice"
            aria-label="Ask AI Caddy"
            className="flex h-11 items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100 active:scale-95 disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:outline-none"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{caddyLoading ? "Reading…" : "Caddy"}</span>
          </button>

          <button
            type="button"
            onClick={onThrow}
            disabled={disabled || !selectedDiscId}
            className="flex h-11 min-w-[108px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 text-sm font-extrabold tracking-wide text-white shadow-md shadow-emerald-900/20 transition duration-150 hover:bg-emerald-800 active:scale-[0.96] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none sm:flex-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-1 focus-visible:outline-none"
          >
            <Target className="h-4 w-4" />
            THROW
          </button>
        </div>
      </div>

      {/* Row 2: Effect Cards (max 1 active) + Deck/Discard counter */}
      <div className="mt-2 flex items-center justify-between gap-2">
        <div
          className="flex flex-1 items-center gap-1.5 overflow-x-auto pb-0.5"
          role="group"
          aria-label="Effect cards (optional, max 1 per throw)"
        >
          <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Effects
          </span>
          {effectHand.length === 0 ? (
            <span className="text-[11px] italic text-slate-400">All used on this hole</span>
          ) : (
            effectHand.map((fx, idx) => {
              const selected = selectedEffectId === fx.id;
              const accent = getEffectAccent(fx.kind);
              const shortcut = ["Q", "W", "E"][idx] ?? "";
              return (
                <div key={fx.id} className="flex shrink-0 items-center">
                  <button
                    type="button"
                    onClick={() => onSelectEffect(fx.id)}
                    disabled={disabled}
                    aria-pressed={selected}
                    title={`${fx.name}: ${fx.tooltip}`}
                    style={{
                      backgroundColor: selected ? accent.text : accent.bg,
                      borderColor: selected ? accent.text : accent.border,
                      color: selected ? "#ffffff" : accent.text,
                    }}
                    className={`flex h-9 items-center gap-1.5 rounded-l-lg border px-2.5 text-xs font-bold transition duration-150 active:scale-95 disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:outline-none ${
                      selected ? "shadow-sm" : "hover:brightness-95"
                    }`}
                  >
                    <span className="hidden rounded bg-black/10 px-1 text-[9px] font-mono sm:inline">
                      {shortcut}
                    </span>
                    <span>{fx.name}</span>
                    <span className="text-[10px] opacity-85">{fx.shortTag}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTooltipItem({ title: fx.name, body: fx.tooltip })}
                    aria-label={`Info for ${fx.name}`}
                    style={{
                      backgroundColor: accent.bg,
                      borderColor: accent.border,
                      color: accent.text,
                    }}
                    className="flex h-9 w-7 items-center justify-center rounded-r-lg border border-l-0 transition hover:brightness-95 focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:outline-none"
                  >
                    <Info className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div
          className="hidden shrink-0 items-center gap-1 rounded-lg border border-stone-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 sm:flex"
          title="Remaining cards in deck and discard pile (reshuffles automatically)"
        >
          <Layers className="h-3.5 w-3.5 text-emerald-700" />
          <span>Deck {deckCount}</span>
          <span className="text-stone-300">·</span>
          <span>Disc {discardCount}</span>
        </div>
      </div>

      {/* Row 3: 5-Card Disc + Throw Hand */}
      <div
        className="mt-2 grid grid-cols-5 gap-1.5"
        role="group"
        aria-label="Disc and throw hand"
      >
        {hand.map((card, idx) => {
          const selected = selectedDiscId === card.id;
          const discMeta = DISC_LABELS[card.discType];
          const throwMeta = THROW_LABELS[card.throwType];

          return (
            <div
              key={card.id}
              className={`relative flex flex-col rounded-xl border-2 transition duration-150 ${
                selected
                  ? "-translate-y-1 border-emerald-700 bg-white shadow-md shadow-emerald-900/15"
                  : "border-stone-200 bg-white/95 hover:border-stone-300"
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectDisc(card.id)}
                disabled={disabled}
                aria-pressed={selected}
                title={`${card.name} (${card.powerFt} ft, ±${card.variabilityFt} ft): ${card.tooltip}`}
                className="flex min-h-[78px] w-full flex-col justify-between p-1.5 text-left disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:outline-none sm:p-2"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-tight" style={{ color: discMeta.color }}>
                    <DiscShapeIcon type={card.discType} color={discMeta.color} />
                    <span className="truncate">{discMeta.short}</span>
                  </span>
                  <span className="hidden rounded bg-stone-100 px-1 text-[9px] font-mono font-bold text-slate-500 sm:inline">
                    {idx + 1}
                  </span>
                </div>

                <div className="my-0.5 flex items-center gap-1 text-xs font-extrabold text-slate-900">
                  <span className="text-sm leading-none" aria-hidden="true">
                    {throwMeta.glyph}
                  </span>
                  <span className="truncate">{throwMeta.label}</span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-0.5 text-[10px] font-semibold text-slate-600">
                  <span>{card.powerFt}ft</span>
                  <span className="text-slate-400">±{card.variabilityFt}</span>
                  {card.canPutt && (
                    <span className="rounded bg-amber-100 px-1 text-[9px] font-extrabold text-amber-800">
                      PUTT
                    </span>
                  )}
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  setTooltipItem({
                    title: `${card.shortName} (${card.name})`,
                    body: card.tooltip,
                  })
                }
                aria-label={`Explain ${card.name}`}
                className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full text-slate-400 hover:bg-stone-100 hover:text-slate-700 focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:outline-none sm:hidden"
              >
                <Info className="h-3 w-3" />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
