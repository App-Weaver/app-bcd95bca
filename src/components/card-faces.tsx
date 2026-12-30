"use client";

import { memo } from "react";
import { Check, Info } from "lucide-react";
import { DISC_LABELS, getEffectAccent, THROW_LABELS } from "@/lib/game/cards";
import type { DiscThrowCard, DiscType, EffectCard, EffectKind, ThrowType } from "@/lib/game/types";

const DISC_TINY_LABEL: Record<DiscType, string> = {
  distance_driver: "DRV",
  fairway_driver: "FWY",
  mid_range: "MID",
  putter: "PUT",
};

const THROW_TINY_LABEL: Record<ThrowType, string> = {
  hyzer: "Hyz",
  anhyzer: "Anh",
  flat: "Flt",
  roller: "Rol",
};

export function getPowerMeterPct(card: DiscThrowCard): number {
  const effectiveReach = card.powerFt + card.rollFt * 0.65;
  return Math.max(18, Math.min(100, Math.round((effectiveReach / 300) * 100)));
}

export function getAccuracyMeterPct(card: DiscThrowCard): number {
  // Lower variabilityFt = higher accuracy (5ft -> ~96%, 42ft -> ~22%)
  const pct = 106 - card.variabilityFt * 2;
  return Math.max(18, Math.min(98, Math.round(pct)));
}

export function DiscShapeBadge({
  type,
  color,
  className = "h-3 w-3 shrink-0",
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
          <rect x="2.5" y="2.5" width="11" height="11" rx="2" fill={color} />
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

/**
 * Static SVG flight-path illustration derived strictly from the card's own
 * characteristic throw shape, curve, roll, and variability. Never re-renders on aim change.
 */
export const FlightDiagram = memo(function FlightDiagram({
  throwType,
  curveFt,
  rollFt,
  variabilityFt,
  canPutt,
  accentColor,
  className = "h-28 w-24 shrink-0 rounded-xl border border-emerald-900/20 bg-gradient-to-b from-emerald-900 to-emerald-950",
}: {
  throwType: ThrowType;
  curveFt: number;
  rollFt: number;
  variabilityFt: number;
  canPutt: boolean;
  accentColor: string;
  className?: string;
}) {
  const startX = 44;
  const startY = 55;
  const clampedCurve = Math.max(-22, Math.min(22, -curveFt * 0.36));
  const airEndY = rollFt > 20 ? 30 : 15;
  const airEndX = startX + clampedCurve;
  const ctrlX = startX + clampedCurve * 0.22;
  const ctrlY = (startY + airEndY) * 0.52;

  const finalX = rollFt > 20 ? airEndX + clampedCurve * 0.15 : airEndX;
  const finalY = rollFt > 20 ? 11 : airEndY;

  const spreadRx = Math.max(5, Math.min(13.5, variabilityFt * 0.28));
  const spreadRy = Math.max(3.6, Math.min(9, variabilityFt * 0.18));

  return (
    <svg viewBox="0 0 88 64" className={className} aria-hidden="true">
      <rect x="25" y="0" width="38" height="64" fill="rgba(74, 222, 128, 0.15)" />
      <line
        x1="44"
        y1="4"
        x2="44"
        y2="60"
        stroke="rgba(255,255,255,0.14)"
        strokeWidth="1"
        strokeDasharray="2 3"
      />
      <ellipse
        cx={finalX}
        cy={finalY}
        rx={spreadRx}
        ry={spreadRy}
        fill={canPutt ? "rgba(250, 204, 21, 0.26)" : "rgba(255, 255, 255, 0.2)"}
        stroke={canPutt ? "#fde047" : "#e2e8f0"}
        strokeWidth="1.2"
        strokeDasharray="2 2"
      />
      <path
        d={`M ${startX} ${startY} Q ${ctrlX} ${ctrlY} ${airEndX} ${airEndY}`}
        fill="none"
        stroke={accentColor}
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d={`M ${startX} ${startY} Q ${ctrlX} ${ctrlY} ${airEndX} ${airEndY}`}
        fill="none"
        stroke="#ffffff"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeDasharray={throwType === "flat" ? undefined : "3 2"}
        opacity="0.92"
      />
      {rollFt > 20 && (
        <>
          <line
            x1={airEndX}
            y1={airEndY}
            x2={finalX}
            y2={finalY}
            stroke="#fdba74"
            strokeWidth="2.2"
            strokeDasharray="2.5 2"
            strokeLinecap="round"
          />
          <circle cx={airEndX} cy={airEndY} r="2.4" fill="#fdba74" />
        </>
      )}
      <circle cx={startX} cy={startY} r="3" fill="#f97316" stroke="#ffffff" strokeWidth="1.1" />
      <circle cx={finalX} cy={finalY} r="2.6" fill={canPutt ? "#facc15" : "#ffffff"} />
    </svg>
  );
});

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
  }
});

function getShortShapeText(card: DiscThrowCard): string {
  if (card.rollFt >= 50) return `+${card.rollFt}ft roll`;
  if (card.canPutt && card.discType === "putter") return "Chains putt";
  return THROW_LABELS[card.throwType].hint;
}

export type DiscCardTabProps = {
  card: DiscThrowCard;
  handIndex: number;
  shortcutLabel: string;
  selected: boolean;
  disabled: boolean;
  onSelect: (id: string) => void;
  onShowInfo: (title: string, body: string) => void;
  onCardKeyDown: (e: React.KeyboardEvent<HTMLButtonElement>, handIndex: number) => void;
  buttonRef?: (el: HTMLButtonElement | null) => void;
};

/**
 * Enlarged full-info card slot for the 5-card docked hand strip.
 * Displays title, disc + throw type, static flight diagram, power/accuracy values + meters,
 * flight shape, and rule info trigger directly on the card with no popup needed.
 */
export const DiscCardTab = memo(function DiscCardTab({
  card,
  handIndex,
  shortcutLabel,
  selected,
  disabled,
  onSelect,
  onShowInfo,
  onCardKeyDown,
  buttonRef,
}: DiscCardTabProps) {
  const discMeta = DISC_LABELS[card.discType];
  const throwMeta = THROW_LABELS[card.throwType];
  const shapeText = getShortShapeText(card);
  const powerPct = getPowerMeterPct(card);
  const accPct = getAccuracyMeterPct(card);

  return (
    <div className="relative min-w-0">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => onSelect(card.id)}
        onKeyDown={(e) => onCardKeyDown(e, handIndex)}
        disabled={disabled}
        aria-pressed={selected}
        aria-label={`Card ${shortcutLabel}: ${card.shortName}, ${discMeta.label}, ${throwMeta.label}. Power ${card.powerFt} feet, spread plus or minus ${card.variabilityFt} feet. ${shapeText}. ${card.canPutt ? "Can putt into chains." : ""}`}
        title={`${card.shortName} (${card.name}): ${card.tooltip}`}
        className={`group flex h-[138px] w-full flex-col justify-between overflow-hidden rounded-xl border-2 text-left transition duration-150 ease-out active:scale-[0.97] disabled:opacity-55 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-1 focus-visible:ring-offset-slate-950 focus-visible:outline-none sm:h-[164px] ${
          selected
            ? "border-emerald-400 bg-[#fdfcf8] text-slate-900 shadow-[0_0_0_2px_rgba(252,211,77,0.95),0_10px_24px_rgba(6,78,59,0.58)]"
            : "border-stone-300/90 bg-[#fdfcf8]/95 text-slate-900 shadow-lg hover:border-emerald-400 hover:bg-[#fdfcf8]"
        }`}
      >
        {/* Card Title Header */}
        <div
          className="flex shrink-0 items-center justify-between gap-0.5 px-1.5 py-1 pr-5 sm:px-2 sm:pr-6"
          style={{ backgroundColor: discMeta.bg, borderBottom: `1px solid ${discMeta.border}` }}
        >
          <span className="truncate text-[9px] font-black leading-tight text-slate-900 sm:text-[11px]">
            {card.shortName}
          </span>
        </div>

        {/* Body: Static Flight Diagram + Full Card Details */}
        <div className="flex min-h-0 flex-1 flex-col justify-between gap-1 p-1 sm:p-1.5">
          <FlightDiagram
            throwType={card.throwType}
            curveFt={card.curveFt}
            rollFt={card.rollFt}
            variabilityFt={card.variabilityFt}
            canPutt={card.canPutt}
            accentColor={discMeta.color}
            className="min-h-0 w-full flex-1 rounded-md border border-emerald-900/20 bg-gradient-to-b from-emerald-900 to-emerald-950"
          />

          <div className="flex shrink-0 flex-col gap-0.5 rounded-md bg-stone-100/95 px-1 py-1 sm:px-1.5">
            {/* Disc + Throw Type */}
            <div className="flex items-center justify-between gap-0.5">
              <span
                className="flex min-w-0 items-center gap-0.5 text-[7px] font-black uppercase tracking-tight sm:text-[9px]"
                style={{ color: discMeta.color }}
              >
                <DiscShapeBadge type={card.discType} color={discMeta.color} className="h-2.5 w-2.5 shrink-0 sm:h-3 sm:w-3" />
                <span className="truncate sm:hidden">{DISC_TINY_LABEL[card.discType]}</span>
                <span className="hidden truncate sm:inline">{discMeta.short}</span>
              </span>
              {card.canPutt && (
                <span className="shrink-0 rounded bg-amber-100 px-1 py-px text-[7px] font-black uppercase text-amber-800 sm:text-[8px]">
                  Putt
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-0.5 text-[8px] font-bold leading-none text-slate-700 sm:text-[9px]">
              <span className="truncate">
                <span aria-hidden="true">{throwMeta.glyph} </span>
                <span className="sm:hidden">{THROW_TINY_LABEL[card.throwType]}</span>
                <span className="hidden sm:inline">{throwMeta.label}</span>
              </span>
              <span className="hidden shrink-0 truncate text-[8px] font-semibold text-emerald-800 md:inline">
                {shapeText}
              </span>
            </div>

            {/* Power & Accuracy Values + Meters */}
            <div className="flex items-center justify-between text-[8px] font-black leading-none text-slate-900 sm:text-[10px]">
              <span>{card.powerFt}ft</span>
              <span className="text-slate-500">±{card.variabilityFt}</span>
            </div>

            <div className="grid grid-cols-2 gap-1" aria-hidden="true">
              <div className="h-1 overflow-hidden rounded-full bg-stone-200">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${powerPct}%`, backgroundColor: discMeta.color }}
                />
              </div>
              <div className="h-1 overflow-hidden rounded-full bg-stone-200">
                <div
                  className="h-full rounded-full bg-emerald-500"
                  style={{ width: `${accPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </button>

      {/* Rule info tooltip button */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onShowInfo(`${card.shortName} (${card.name})`, card.tooltip);
        }}
        aria-label={`Read rules for ${card.shortName}`}
        title={`Rules: ${card.shortName}`}
        className="absolute top-0.5 right-0.5 flex h-5 w-5 items-center justify-center rounded-full text-slate-500 transition hover:bg-black/5 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
      >
        <Info className="h-3 w-3" />
      </button>
    </div>
  );
});

export type EffectDrawerCardProps = {
  card: EffectCard;
  shortcutLabel: string;
  selected: boolean;
  disabled: boolean;
  onSelect: (id: string) => void;
};

/**
 * Compact effect card rendered inside the collapsible Effect drawer.
 */
export const EffectDrawerCard = memo(function EffectDrawerCard({
  card,
  shortcutLabel,
  selected,
  disabled,
  onSelect,
}: EffectDrawerCardProps) {
  const accent = getEffectAccent(card.kind);

  return (
    <button
      type="button"
      onClick={() => onSelect(card.id)}
      disabled={disabled}
      aria-pressed={selected}
      aria-label={`Effect ${card.name} (${card.badge}): ${card.shortTag}. ${card.tooltip}${selected ? " Currently attached." : ""}`}
      style={{
        borderColor: selected ? accent.text : accent.border,
        backgroundColor: selected ? accent.bg : "#fdfcf8",
      }}
      className={`flex min-h-[56px] w-full items-center gap-2.5 rounded-xl border-2 px-2.5 py-2 text-left transition duration-150 ease-out active:scale-[0.98] disabled:opacity-55 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none ${
        selected ? "shadow-md ring-2 ring-amber-300" : "hover:shadow-sm"
      }`}
    >
      <div
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border"
        style={{ backgroundColor: accent.bg, borderColor: accent.border }}
      >
        <EffectIllustration kind={card.kind} color={accent.text} className="h-6 w-6" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-1">
          <span className="truncate text-xs font-black text-slate-900">{card.name}</span>
          <div className="flex shrink-0 items-center gap-1">
            <span
              className="rounded px-1.5 py-0.5 text-[10px] font-black"
              style={{ backgroundColor: accent.bg, color: accent.text }}
            >
              {card.shortTag}
            </span>
            <span className="rounded bg-slate-200/80 px-1 py-0.5 font-mono text-[9px] font-bold text-slate-600">
              {shortcutLabel}
            </span>
          </div>
        </div>
        <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug font-medium text-slate-600">
          {card.tooltip}
        </p>
      </div>

      {selected && (
        <span
          className="flex shrink-0 items-center gap-0.5 rounded-lg px-1.5 py-1 text-[10px] font-black text-white"
          style={{ backgroundColor: accent.text }}
        >
          <Check className="h-3 w-3" aria-hidden="true" />
          On
        </span>
      )}
    </button>
  );
});
