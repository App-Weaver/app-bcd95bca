"use client";

import { memo } from "react";
import { Check, Sparkles, X } from "lucide-react";
import { DISC_LABELS, getEffectAccent, THROW_LABELS } from "@/lib/game/cards";
import type { DiscThrowCard, DiscType, EffectCard, EffectKind, HandCard, ThrowType } from "@/lib/game/types";

export function getPowerMeterPct(card: DiscThrowCard): number {
  const effectiveReach = card.powerFt + card.rollFt * 0.65;
  return Math.max(18, Math.min(100, Math.round((effectiveReach / 300) * 100)));
}

export function getAccuracyMeterPct(card: DiscThrowCard): number {
  // Lower variabilityFt = higher accuracy (5ft -> ~96%, 42ft -> ~22%)
  const pct = 106 - card.variabilityFt * 2;
  return Math.max(18, Math.min(98, Math.round(pct)));
}

export function getFlightShapeLabel(card: DiscThrowCard): string {
  if (card.rollFt >= 50) return `+${card.rollFt}ft Roll`;
  if (card.canPutt && card.discType === "putter") return "Chains Putt";
  if (card.throwType === "hyzer") return "Curves Left";
  if (card.throwType === "anhyzer") return "Curves Right";
  return "Straight";
}

export function DiscShapeBadge({
  type,
  color,
  className = "h-4 w-4 shrink-0",
}: {
  type: DiscType;
  color: string;
  className?: string;
}) {
  switch (type) {
    case "distance_driver":
      return (
        <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
          <polygon points="8,1 15,8 8,15 1,8" fill={color} />
        </svg>
      );
    case "fairway_driver":
      return (
        <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
          <polygon points="8,1 14,4.5 14,11.5 8,15 2,11.5 2,4.5" fill={color} />
        </svg>
      );
    case "mid_range":
      return (
        <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
          <rect x="2.5" y="2.5" width="11" height="11" rx="2.5" fill={color} />
        </svg>
      );
    case "putter":
      return (
        <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
          <circle cx="8" cy="8" r="6" fill={color} />
        </svg>
      );
  }
}

export function ThrowShapeIcon({
  throwType,
  className = "h-4 w-4 shrink-0",
}: {
  throwType: ThrowType;
  className?: string;
}) {
  switch (throwType) {
    case "hyzer":
      return (
        <svg viewBox="0 0 20 20" className={className} aria-hidden="true" fill="none">
          <path
            d="M13 17C13 11 11 7 5 5"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M8.5 3.5L4.5 5L7.5 8.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "anhyzer":
      return (
        <svg viewBox="0 0 20 20" className={className} aria-hidden="true" fill="none">
          <path
            d="M7 17C7 11 9 7 15 5"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M11.5 3.5L15.5 5L12.5 8.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "flat":
      return (
        <svg viewBox="0 0 20 20" className={className} aria-hidden="true" fill="none">
          <path d="M10 17V4" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          <path
            d="M6.5 7.5L10 3.5L13.5 7.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "roller":
      return (
        <svg viewBox="0 0 20 20" className={className} aria-hidden="true" fill="none">
          <circle cx="7" cy="10" r="4" stroke="currentColor" strokeWidth="2.2" />
          <path
            d="M11 10H17M14.5 7.5L17.5 10L14.5 12.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M3 16H17" stroke="currentColor" strokeWidth="1.8" strokeDasharray="2.5 2" strokeLinecap="round" />
        </svg>
      );
  }
}

export const EffectIllustration = memo(function EffectIllustration({
  kind,
  color,
  className = "h-6 w-6 shrink-0",
}: {
  kind: EffectKind;
  color: string;
  className?: string;
}) {
  switch (kind) {
    case "long_run_up":
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path d="M6 25L15 16L11 12L29 7L24 25L20 21L11 30Z" fill={color} opacity="0.22" />
          <path
            d="M8 27L18 17M14 13L27 9L23 22"
            stroke={color}
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
      );
    case "tailwind_surge":
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path
            d="M5 14H23C25.8 14 27.5 12.2 27.5 10C27.5 7.8 25.8 6.2 23.5 6.2"
            stroke={color}
            strokeWidth="2.4"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M5 20H28M23 15.5L29 20L23 24.5"
            stroke={color}
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <path d="M8 27H18" stroke={color} strokeWidth="2.2" strokeLinecap="round" opacity="0.6" />
        </svg>
      );
    case "calm_breeze":
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path
            d="M6 15C10 11.5 14 11.5 18 15C22 18.5 26 18.5 30 15"
            stroke={color}
            strokeWidth="2.5"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M6 23C10 19.5 14 19.5 18 23C22 26.5 26 26.5 30 23"
            stroke={color}
            strokeWidth="2.5"
            strokeLinecap="round"
            fill="none"
            opacity="0.65"
          />
        </svg>
      );
    case "crosswind_twist":
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path
            d="M18 6A12 12 0 1 1 8.5 24.5"
            stroke={color}
            strokeWidth="2.6"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M14 3L20 6L15 11"
            stroke={color}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
      );
    case "ground_roller":
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <circle cx="18" cy="17" r="9" fill={color} opacity="0.18" stroke={color} strokeWidth="2.5" />
          <circle cx="18" cy="17" r="3" fill={color} />
          <path d="M6 29H30" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeDasharray="3.5 3" />
        </svg>
      );
    case "laser_focus":
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <circle cx="18" cy="18" r="10" stroke={color} strokeWidth="2.2" fill="none" />
          <circle cx="18" cy="18" r="4" fill={color} />
          <path
            d="M18 4V9M18 27V32M4 18H9M27 18H32"
            stroke={color}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      );
    case "tree_shield":
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path
            d="M18 5L28 9.5V18C28 24.8 23.8 29.4 18 31.5C12.2 29.4 8 24.8 8 18V9.5L18 5Z"
            fill={color}
            opacity="0.2"
            stroke={color}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M18 11.5L22.5 20.5H13.5L18 11.5Z" fill={color} />
        </svg>
      );
    case "chain_magnet":
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="9" y="6" width="18" height="3.8" rx="1.8" fill={color} />
          <path d="M13 10V20M18 10V21.5M23 10V20" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
          <path
            d="M10 20H26L23.5 27H12.5L10 20Z"
            fill={color}
            opacity="0.24"
            stroke={color}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M18 27V32" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case "extra_turn":
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path
            d="M18 30C27 25 27 17 18 13C11 10 11 7 18 6"
            stroke={color}
            strokeWidth="2.8"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M14 4L20 6L15 11"
            stroke={color}
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <circle cx="18" cy="30" r="2.2" fill={color} />
        </svg>
      );
    case "hard_hyzer":
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path
            d="M24 30C26 19 20 11 9 9"
            stroke={color}
            strokeWidth="2.8"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M14 5L8 9L13 14"
            stroke={color}
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <circle cx="24" cy="30" r="2.2" fill={color} />
        </svg>
      );
    case "hard_anhyzer":
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path
            d="M12 30C10 19 16 11 27 9"
            stroke={color}
            strokeWidth="2.8"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M22 5L28 9L23 14"
            stroke={color}
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <circle cx="12" cy="30" r="2.2" fill={color} />
        </svg>
      );
    case "free_redraw":
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path
            d="M27.5 14.5A10 10 0 0 0 10 11.5L7.5 14"
            stroke={color}
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <path
            d="M7.5 8.5V14H13"
            stroke={color}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <path
            d="M8.5 21.5A10 10 0 0 0 26 24.5L28.5 22"
            stroke={color}
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <path
            d="M28.5 27.5V22H23"
            stroke={color}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
      );
    case "undo_throw":
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path
            d="M12 13H22.5C26.4 13 29.5 16.1 29.5 20C29.5 23.9 26.4 27 22.5 27H14"
            stroke={color}
            strokeWidth="2.7"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M16 8L10.5 13L16 18"
            stroke={color}
            strokeWidth="2.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
      );
  }
});

/**
 * Compact visual bar showing flight shape (left curve, right curve, straight, or ground roll).
 */
function FlightShapeBar({ card, accentColor }: { card: DiscThrowCard; accentColor: string }) {
  const curveNorm = Math.max(-1, Math.min(1, card.curveFt / 55)); // +1 = strong left, -1 = strong right
  const rollPct = Math.min(100, Math.round((card.rollFt / 95) * 100));

  if (card.rollFt >= 50) {
    return (
      <div className="relative h-2 w-full overflow-hidden rounded-[2px] border border-[#2B2A24]/30 bg-[#E6DEC8]" aria-hidden="true">
        <div
          className="h-full bg-[#C9683A]"
          style={{ width: `${Math.max(35, rollPct)}%` }}
        />
      </div>
    );
  }

  // Center-anchored bar: left of center for hyzer (+curveFt), right of center for anhyzer (-curveFt), centered pill for flat
  const isStraight = Math.abs(curveNorm) < 0.16;
  const barWidthPct = isStraight ? 22 : Math.max(16, Math.round(Math.abs(curveNorm) * 46));
  const leftPct = isStraight
    ? 39
    : curveNorm > 0
      ? 50 - barWidthPct
      : 50;

  return (
    <div className="relative h-2 w-full overflow-hidden rounded-[2px] border border-[#2B2A24]/30 bg-[#E6DEC8]" aria-hidden="true">
      <div className="absolute inset-y-0 left-1/2 w-px bg-[#2B2A24]/40" />
      <div
        className="absolute inset-y-0"
        style={{
          left: `${leftPct}%`,
          width: `${barWidthPct}%`,
          backgroundColor: accentColor,
        }}
      />
    </div>
  );
}

/**
 * Full readable Disc+Throw card face in Mid-Century National Park WPA field-guide style.
 */
export const FullDiscCardFace = memo(function FullDiscCardFace({
  card,
  selected,
  shortcutLabel,
}: {
  card: DiscThrowCard;
  selected: boolean;
  shortcutLabel?: string;
}) {
  const discMeta = DISC_LABELS[card.discType];
  const throwMeta = THROW_LABELS[card.throwType];
  const powerPct = getPowerMeterPct(card);
  const accPct = getAccuracyMeterPct(card);
  const shapeLabel = getFlightShapeLabel(card);

  return (
    <div
      className="flex h-full w-full flex-col justify-between overflow-hidden rounded-[6px] border-[2.5px] text-[#2B2A24]"
      style={{ backgroundColor: discMeta.cardBg, borderColor: discMeta.border }}
    >
      {/* Header Strip */}
      <div
        className="flex items-center justify-between gap-1.5 border-b px-2.5 py-1.5"
        style={{ backgroundColor: discMeta.bg, borderBottomColor: discMeta.border }}
      >
        <span className="wpa-display truncate text-xs font-bold" style={{ color: discMeta.color }}>
          {card.shortName}
        </span>
        <div className="flex shrink-0 items-center gap-1">
          {card.canPutt && (
            <span className="wpa-display rounded-[3px] border border-[#2B2A24] bg-[#D8A24A] px-1.5 py-0.5 text-[9px] font-bold text-[#2B2A24]">
              Putt
            </span>
          )}
          {selected && (
            <span
              className="flex h-4 w-4 items-center justify-center rounded-[3px] border border-[#2B2A24] text-[#F4EFE1]"
              style={{ backgroundColor: discMeta.color }}
            >
              <Check className="h-3 w-3" aria-hidden="true" />
            </span>
          )}
          {!selected && shortcutLabel && (
            <span
              className="tabular-nums hidden rounded-[3px] border bg-[#F4EFE1] px-1 py-0.5 text-[10px] font-bold text-[#2B2A24] md:inline"
              style={{ borderColor: discMeta.border }}
            >
              {shortcutLabel}
            </span>
          )}
        </div>
      </div>

      {/* Split Disc Half | Throw Half */}
      <div
        className="grid grid-cols-2 divide-x border-b"
        style={{
          backgroundColor: discMeta.cardBg,
          borderBottomColor: discMeta.border,
        }}
      >
        <div
          className="flex flex-col items-center justify-center gap-1 px-1.5 py-2"
          style={{ borderRightColor: discMeta.border }}
        >
          <div
            className="flex h-8 w-8 items-center justify-center rounded-[4px] border-[1.5px]"
            style={{ backgroundColor: discMeta.bg, borderColor: discMeta.border }}
          >
            <DiscShapeBadge type={card.discType} color={discMeta.color} className="h-4 w-4" />
          </div>
          <span
            className="wpa-display truncate text-[11px] font-bold"
            style={{ color: discMeta.color }}
          >
            {discMeta.short}
          </span>
        </div>

        <div className="flex flex-col items-center justify-center gap-1 px-1.5 py-2 text-[#1F352B]">
          <div
            className="flex h-8 w-8 items-center justify-center rounded-[4px] border-[1.5px] bg-[#F4EFE1] text-[#1F352B]"
            style={{ borderColor: discMeta.border }}
          >
            <ThrowShapeIcon throwType={card.throwType} className="h-4 w-4" />
          </div>
          <span className="wpa-display truncate text-[11px] font-bold text-[#1F352B]">
            {throwMeta.label}
          </span>
        </div>
      </div>

      {/* Compact Stat Bars: Power, Accuracy, Flight Shape */}
      <div className="flex flex-1 flex-col justify-center gap-1.5 px-2.5 py-2">
        <div>
          <div className="mb-0.5 flex items-baseline justify-between text-[11px] leading-none">
            <span className="font-bold text-[#345641]">Power</span>
            <span className="tabular-nums font-extrabold text-[#2B2A24]">{card.powerFt} ft</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-[2px] border border-[#2B2A24]/30 bg-[#E6DEC8]" aria-hidden="true">
            <div
              className="h-full"
              style={{ width: `${powerPct}%`, backgroundColor: discMeta.color }}
            />
          </div>
        </div>

        <div>
          <div className="mb-0.5 flex items-baseline justify-between text-[11px] leading-none">
            <span className="font-bold text-[#345641]">Accuracy</span>
            <span className="tabular-nums font-extrabold text-[#2B2A24]">±{card.variabilityFt} ft</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-[2px] border border-[#2B2A24]/30 bg-[#E6DEC8]" aria-hidden="true">
            <div
              className="h-full bg-[#4E7454]"
              style={{ width: `${accPct}%` }}
            />
          </div>
        </div>

        <div>
          <div className="mb-0.5 flex items-baseline justify-between text-[11px] leading-none">
            <span className="font-bold text-[#345641]">Shape</span>
            <span className="truncate font-extrabold text-[#1F352B]">{shapeLabel}</span>
          </div>
          <FlightShapeBar card={card} accentColor={discMeta.color} />
        </div>
      </div>
    </div>
  );
});

/**
 * Full readable Effect card face in WPA field-guide style (distinct chamfered silhouette preserved).
 */
export const FullEffectCardFace = memo(function FullEffectCardFace({
  card,
  armed,
  shortcutLabel,
}: {
  card: EffectCard;
  armed: boolean;
  shortcutLabel?: string;
}) {
  const accent = getEffectAccent(card.kind);

  return (
    <div
      className={`card-effect-shape relative h-full w-full ${armed ? "p-[3px]" : "p-[2.5px]"}`}
      style={{ backgroundColor: armed ? "#D8A24A" : accent.border }}
    >
      <div
        className="card-effect-shape flex h-full w-full flex-col justify-between overflow-hidden text-[#2B2A24]"
        style={{ backgroundColor: accent.bg }}
      >
        {/* Distinct Effect Ribbon */}
        <div
          className="flex items-center justify-between gap-1 px-3 py-1.5 text-[#F4EFE1]"
          style={{ backgroundColor: armed ? "#1F352B" : accent.border }}
        >
          <span className="wpa-display flex items-center gap-1 text-[10px] font-bold">
            <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
            Effect · {card.badge}
          </span>
          {armed ? (
            <span className="wpa-display flex items-center gap-0.5 rounded-[3px] border border-[#2B2A24] bg-[#D8A24A] px-1.5 py-0.5 text-[9px] font-bold text-[#2B2A24]">
              <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
              Armed
            </span>
          ) : shortcutLabel ? (
            <span className="tabular-nums hidden rounded-[3px] bg-[#F4EFE1]/20 px-1 py-0.5 text-[10px] font-bold text-[#F4EFE1] md:inline">
              {shortcutLabel}
            </span>
          ) : null}
        </div>

        {/* Icon + Title + Modifier Tag */}
        <div className="flex flex-col items-center gap-1 px-2.5 pt-2 text-center">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-[5px] border-[2px] bg-[#F4EFE1]"
            style={{ borderColor: accent.border }}
          >
            <EffectIllustration kind={card.kind} color={accent.text} className="h-6 w-6" />
          </div>
          <div className="wpa-display truncate text-xs font-bold" style={{ color: accent.text }}>
            {card.name}
          </div>
          <span
            className="rounded-[3px] border-[1.5px] bg-[#F4EFE1] px-2 py-0.5 text-[10px] font-extrabold"
            style={{ borderColor: accent.border, color: accent.text }}
          >
            {card.shortTag}
          </span>
        </div>

        {/* Legible Effect Explanation */}
        <div className="flex flex-1 flex-col justify-between gap-1.5 px-2.5 pt-1.5 pb-2">
          <p className="line-clamp-3 text-center text-[11px] leading-snug font-semibold text-[#2B2A24]">
            {card.tooltip}
          </p>
          {armed && (
            <div
              className="wpa-display flex items-center justify-center gap-1 rounded-[4px] border-[1.5px] bg-[#F4EFE1] py-1 text-[10px] font-bold"
              style={{ borderColor: accent.border, color: accent.text }}
            >
              <X className="h-3 w-3" aria-hidden="true" />
              Tap to Drop
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

/**
 * Compact resting card inside the Phone Fan Arc.
 * Strictly shows ONLY icon and short names — no stat bars, no flight shape bar, no effect prose.
 */
export const PhoneFanRestFace = memo(function PhoneFanRestFace({
  card,
  selected,
  armed,
}: {
  card: HandCard;
  selected: boolean;
  armed: boolean;
}) {
  if (card.cardType === "effect") {
    const accent = getEffectAccent(card.kind);
    return (
      <div
        className={`card-effect-shape h-full w-full ${armed ? "p-[3px]" : "p-[2.5px]"}`}
        style={{ backgroundColor: armed ? "#D8A24A" : accent.border }}
      >
        <div
          className="card-effect-shape flex h-full w-full flex-col items-center justify-between overflow-hidden px-1.5 py-1.5 text-center"
          style={{ backgroundColor: accent.bg }}
        >
          <span
            className="wpa-display flex items-center gap-0.5 rounded-[3px] px-1.5 py-0.5 text-[10px] font-bold text-[#F4EFE1]"
            style={{ backgroundColor: armed ? "#1F352B" : accent.border }}
          >
            {armed ? (
              <>
                <Check className="h-3 w-3 shrink-0 stroke-[3] text-[#D8A24A]" aria-hidden="true" />
                <span className="text-[#D8A24A]">Armed</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                FX
              </>
            )}
          </span>

          <div
            className="flex h-9 w-9 items-center justify-center rounded-[4px] border-[1.5px] bg-[#F4EFE1]"
            style={{ borderColor: accent.border }}
          >
            <EffectIllustration kind={card.kind} color={accent.text} className="h-6 w-6" />
          </div>

          <div className="w-full">
            <div
              className="wpa-display truncate text-[11px] font-bold leading-tight"
              style={{ color: accent.text }}
            >
              {card.name}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const discMeta = DISC_LABELS[card.discType];
  const throwMeta = THROW_LABELS[card.throwType];

  return (
    <div
      className="flex h-full w-full flex-col justify-between overflow-hidden rounded-[6px] border-[2.5px] text-[#2B2A24]"
      style={{ backgroundColor: discMeta.cardBg, borderColor: discMeta.border }}
    >
      {/* Disc half */}
      <div
        className="flex flex-1 flex-col items-center justify-center gap-1 border-b px-1 pt-1.5 pb-1"
        style={{ backgroundColor: discMeta.bg, borderBottomColor: discMeta.border }}
      >
        <DiscShapeBadge type={card.discType} color={discMeta.color} className="h-5 w-5" />
        <span
          className="wpa-display w-full truncate text-center text-[11px] font-bold leading-tight"
          style={{ color: discMeta.color }}
        >
          {discMeta.short}
        </span>
      </div>

      {/* Throw half */}
      <div
        className="flex flex-1 flex-col items-center justify-center gap-1 px-1 py-1 text-[#1F352B]"
        style={{ backgroundColor: discMeta.cardBg }}
      >
        <ThrowShapeIcon throwType={card.throwType} className="h-5 w-5 text-[#1F352B]" />
        <span className="wpa-display w-full truncate text-center text-[11px] font-bold leading-tight">
          {throwMeta.label}
        </span>
      </div>

      {selected && (
        <div
          className="wpa-display py-0.5 text-center text-[9px] font-bold text-[#F4EFE1]"
          style={{ backgroundColor: discMeta.color }}
        >
          Picked
        </div>
      )}
    </div>
  );
});
