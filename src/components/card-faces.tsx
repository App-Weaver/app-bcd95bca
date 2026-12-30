"use client";

import { memo } from "react";
import { Check, Info, Sparkles, X } from "lucide-react";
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
 * Compact resting card tab for the 5-slot docked hand strip.
 * Fits 5 equally sized tabs with zero horizontal scrolling on every viewport width.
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
        className={`group flex min-h-[62px] w-full flex-col justify-between gap-1 rounded-xl border-2 px-1.5 py-1.5 text-left transition duration-150 ease-out active:scale-[0.97] disabled:opacity-55 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-1 focus-visible:ring-offset-slate-950 focus-visible:outline-none sm:min-h-[68px] sm:px-2 ${
          selected
            ? "border-emerald-400 bg-[#fdfcf8] shadow-[0_0_0_2px_rgba(252,211,77,0.9),0_8px_18px_rgba(6,78,59,0.55)]"
            : "border-white/20 bg-slate-900/90 text-slate-100 hover:border-emerald-300/70 hover:bg-slate-800/95"
        }`}
      >
        {/* Disc-type glyph + Throw-type glyph row */}
        <div className="flex items-center justify-between gap-0.5 pr-4">
          <span
            className="flex min-w-0 items-center gap-0.5 text-[9px] font-black uppercase tracking-tight sm:text-[10px]"
            style={{ color: selected ? discMeta.color : "#f8fafc" }}
          >
            <DiscShapeBadge type={card.discType} color={discMeta.color} className="h-3 w-3 shrink-0" />
            <span className="truncate">{DISC_TINY_LABEL[card.discType]}</span>
          </span>
        </div>

        <div
          className={`flex items-center justify-between gap-0.5 text-[9px] font-extrabold leading-none sm:text-[10px] ${
            selected ? "text-slate-800" : "text-emerald-200"
          }`}
        >
          <span className="truncate">
            <span aria-hidden="true">{throwMeta.glyph}</span> {THROW_TINY_LABEL[card.throwType]}
          </span>
          {card.canPutt && (
            <span
              className={`shrink-0 rounded px-0.5 text-[7px] font-black uppercase ${
                selected ? "bg-amber-100 text-amber-800" : "bg-amber-400/20 text-amber-200"
              }`}
            >
              P
            </span>
          )}
        </div>

        {/* Compact Power & Accuracy meters */}
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-1" aria-hidden="true">
            <span
              className={`w-3 shrink-0 text-[7px] font-black ${
                selected ? "text-slate-500" : "text-slate-400"
              }`}
            >
              P
            </span>
            <div
              className={`h-1.5 flex-1 overflow-hidden rounded-full ${
                selected ? "bg-stone-200" : "bg-white/15"
              }`}
            >
              <div
                className="h-full rounded-full"
                style={{ width: `${powerPct}%`, backgroundColor: discMeta.color }}
              />
            </div>
          </div>
          <div className="flex items-center gap-1" aria-hidden="true">
            <span
              className={`w-3 shrink-0 text-[7px] font-black ${
                selected ? "text-slate-500" : "text-slate-400"
              }`}
            >
              A
            </span>
            <div
              className={`h-1.5 flex-1 overflow-hidden rounded-full ${
                selected ? "bg-stone-200" : "bg-white/15"
              }`}
            >
              <div
                className="h-full rounded-full bg-emerald-400"
                style={{ width: `${accPct}%` }}
              />
            </div>
          </div>
        </div>
      </button>

      {/* Info tooltip button reachable even on unselected tabs */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onShowInfo(`${card.shortName} (${card.name})`, card.tooltip);
        }}
        aria-label={`Read rules for ${card.shortName}`}
        title={`Rules: ${card.shortName}`}
        className={`absolute top-0.5 right-0.5 flex h-5 w-5 items-center justify-center rounded-full transition focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none ${
          selected
            ? "text-slate-500 hover:bg-black/5 hover:text-slate-900"
            : "text-slate-300/80 hover:bg-white/10 hover:text-white"
        }`}
      >
        <Info className="h-3 w-3" />
      </button>
    </div>
  );
});

export type ExpandedDiscCardPanelProps = {
  card: DiscThrowCard;
  attachedEffect: EffectCard | null;
  onCollapse: () => void;
  onDetachEffect: () => void;
};

/**
 * Single expanded, fully readable card panel anchored above the docked controls & strip.
 * Scrolls internally on short/landscape screens and respects safe-area insets.
 */
export const ExpandedDiscCardPanel = memo(function ExpandedDiscCardPanel({
  card,
  attachedEffect,
  onCollapse,
  onDetachEffect,
}: ExpandedDiscCardPanelProps) {
  const discMeta = DISC_LABELS[card.discType];
  const throwMeta = THROW_LABELS[card.throwType];
  const shapeText = getShortShapeText(card);
  const powerPct = getPowerMeterPct(card);
  const accPct = getAccuracyMeterPct(card);
  const fxAccent = attachedEffect ? getEffectAccent(attachedEffect.kind) : null;

  return (
    <div
      role="region"
      aria-label={`Expanded card details for ${card.shortName}`}
      className="animate-panel-in pointer-events-auto mx-auto mb-2 w-full max-w-lg overflow-y-auto overscroll-contain rounded-2xl border-2 border-emerald-400/90 bg-[#fdfcf8]/98 text-slate-900 shadow-[0_18px_42px_rgba(2,6,23,0.62)] backdrop-blur-md"
      style={{ maxHeight: "min(46dvh, 320px)" }}
    >
      {/* Header ribbon */}
      <div
        className="flex items-center justify-between gap-2 px-3 py-2"
        style={{ backgroundColor: discMeta.bg, borderBottom: `1px solid ${discMeta.border}` }}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <DiscShapeBadge type={card.discType} color={discMeta.color} className="h-3.5 w-3.5 shrink-0" />
            <h2 className="truncate text-sm font-black text-slate-900 sm:text-base">
              {card.shortName}
            </h2>
            {card.canPutt && (
              <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-black uppercase text-amber-800">
                Can Putt
              </span>
            )}
          </div>
          <p className="text-[11px] font-bold text-slate-600">
            {discMeta.label} ·{" "}
            <span aria-hidden="true">{throwMeta.glyph} </span>
            {throwMeta.label} ({shapeText})
          </p>
        </div>

        <button
          type="button"
          onClick={onCollapse}
          aria-label="Collapse card panel"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-300/80 bg-white/85 text-slate-700 transition hover:bg-white hover:text-slate-950 active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body: flight diagram + full stats & rules */}
      <div className="flex items-stretch gap-3 p-3">
        <FlightDiagram
          throwType={card.throwType}
          curveFt={card.curveFt}
          rollFt={card.rollFt}
          variabilityFt={card.variabilityFt}
          canPutt={card.canPutt}
          accentColor={discMeta.color}
          className="h-28 w-24 shrink-0 rounded-xl border border-emerald-900/20 bg-gradient-to-b from-emerald-900 to-emerald-950 sm:h-32 sm:w-28"
        />

        <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg bg-stone-100 px-2 py-1.5">
              <div className="flex items-baseline justify-between gap-1 text-[10px] font-bold uppercase text-slate-500">
                <span>Power</span>
                <span className="text-xs font-black text-slate-900">{card.powerFt} ft</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${powerPct}%`, backgroundColor: discMeta.color }}
                />
              </div>
            </div>

            <div className="rounded-lg bg-stone-100 px-2 py-1.5">
              <div className="flex items-baseline justify-between gap-1 text-[10px] font-bold uppercase text-slate-500">
                <span>Accuracy</span>
                <span className="text-xs font-black text-slate-900">±{card.variabilityFt} ft</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
                <div className="h-full rounded-full bg-emerald-500" style={{ width: `${accPct}%` }} />
              </div>
            </div>
          </div>

          <p className="text-xs leading-snug font-medium text-slate-700">{card.tooltip}</p>
        </div>
      </div>

      {/* Attached Effect summary row */}
      {attachedEffect && fxAccent && (
        <div
          className="mx-3 mb-3 flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2"
          style={{ backgroundColor: fxAccent.bg, borderColor: fxAccent.border }}
        >
          <div className="flex min-w-0 items-center gap-2">
            <EffectIllustration kind={attachedEffect.kind} color={fxAccent.text} className="h-6 w-6 shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-black" style={{ color: fxAccent.text }}>
                <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="truncate">Attached: {attachedEffect.name}</span>
                <span className="rounded bg-white/80 px-1.5 py-px text-[10px] font-extrabold">
                  {attachedEffect.shortTag}
                </span>
              </div>
              <p className="truncate text-[11px] font-medium text-slate-700">{attachedEffect.tooltip}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDetachEffect}
            aria-label={`Remove attached effect ${attachedEffect.name}`}
            className="flex h-7 shrink-0 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 text-[11px] font-extrabold text-slate-700 transition hover:bg-slate-50 active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
          >
            <X className="h-3 w-3" />
            Remove
          </button>
        </div>
      )}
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
