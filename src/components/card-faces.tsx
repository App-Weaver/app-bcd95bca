"use client";

import { memo } from "react";
import { Info } from "lucide-react";
import { DISC_LABELS, getEffectAccent, THROW_LABELS } from "@/lib/game/cards";
import type { DiscThrowCard, DiscType, EffectCard, EffectKind, ThrowType } from "@/lib/game/types";

function DiscShapeBadge({ type, color }: { type: DiscType; color: string }) {
  switch (type) {
    case "distance_driver":
      return (
        <svg viewBox="0 0 16 16" className="h-3 w-3 shrink-0" aria-hidden="true">
          <polygon points="8,1 15,8 8,15 1,8" fill={color} />
        </svg>
      );
    case "fairway_driver":
      return (
        <svg viewBox="0 0 16 16" className="h-3 w-3 shrink-0" aria-hidden="true">
          <polygon points="8,1 14,4.5 14,11.5 8,15 2,11.5 2,4.5" fill={color} />
        </svg>
      );
    case "mid_range":
      return (
        <svg viewBox="0 0 16 16" className="h-3 w-3 shrink-0" aria-hidden="true">
          <rect x="2.5" y="2.5" width="11" height="11" rx="2" fill={color} />
        </svg>
      );
    case "putter":
      return (
        <svg viewBox="0 0 16 16" className="h-3 w-3 shrink-0" aria-hidden="true">
          <circle cx="8" cy="8" r="6" fill={color} />
        </svg>
      );
  }
}

/**
 * Static SVG flight-path illustration derived strictly from the card's own
 * characteristic throw shape, curve, roll, and variability. Never re-renders on aim change.
 */
const FlightDiagram = memo(function FlightDiagram({
  throwType,
  curveFt,
  rollFt,
  variabilityFt,
  canPutt,
  accentColor,
}: {
  throwType: ThrowType;
  curveFt: number;
  rollFt: number;
  variabilityFt: number;
  canPutt: boolean;
  accentColor: string;
}) {
  // Normalized vertical reach inside 88x46 viewBox
  const startX = 44;
  const startY = 40;
  // Curve offset: positive curveFt = left (-x), negative = right (+x)
  const clampedCurve = Math.max(-22, Math.min(22, -curveFt * 0.36));
  const airEndY = rollFt > 20 ? 22 : 12;
  const airEndX = startX + clampedCurve;
  const ctrlX = startX + clampedCurve * 0.22;
  const ctrlY = (startY + airEndY) * 0.52;

  const finalX = rollFt > 20 ? airEndX + clampedCurve * 0.15 : airEndX;
  const finalY = rollFt > 20 ? 9 : airEndY;

  const spreadRx = Math.max(4.5, Math.min(13, variabilityFt * 0.27));
  const spreadRy = Math.max(3.2, Math.min(8, variabilityFt * 0.17));

  return (
    <svg
      viewBox="0 0 88 46"
      className="h-9 w-full rounded-lg border border-emerald-900/15 bg-gradient-to-b from-emerald-900 to-emerald-950 sm:h-11"
      aria-hidden="true"
    >
      {/* Subtle fairway strip & centerline */}
      <rect x="26" y="0" width="36" height="46" fill="rgba(74, 222, 128, 0.14)" />
      <line
        x1="44"
        y1="4"
        x2="44"
        y2="42"
        stroke="rgba(255,255,255,0.14)"
        strokeWidth="1"
        strokeDasharray="2 3"
      />

      {/* Variability landing ellipse */}
      <ellipse
        cx={finalX}
        cy={finalY}
        rx={spreadRx}
        ry={spreadRy}
        fill={canPutt ? "rgba(250, 204, 21, 0.26)" : "rgba(255, 255, 255, 0.2)"}
        stroke={canPutt ? "#fde047" : "#e2e8f0"}
        strokeWidth="1.1"
        strokeDasharray="2 2"
      />

      {/* Characteristic air flight curve */}
      <path
        d={`M ${startX} ${startY} Q ${ctrlX} ${ctrlY} ${airEndX} ${airEndY}`}
        fill="none"
        stroke={accentColor}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d={`M ${startX} ${startY} Q ${ctrlX} ${ctrlY} ${airEndX} ${airEndY}`}
        fill="none"
        stroke="#ffffff"
        strokeWidth="1.1"
        strokeLinecap="round"
        strokeDasharray={throwType === "flat" ? undefined : "3 2"}
        opacity="0.9"
      />

      {/* Ground roll extension for Roller cards */}
      {rollFt > 20 && (
        <>
          <line
            x1={airEndX}
            y1={airEndY}
            x2={finalX}
            y2={finalY}
            stroke="#fdba74"
            strokeWidth="2"
            strokeDasharray="2.5 2"
            strokeLinecap="round"
          />
          <circle cx={airEndX} cy={airEndY} r="2.2" fill="#fdba74" />
        </>
      )}

      {/* Launch tee dot & landing point */}
      <circle cx={startX} cy={startY} r="2.6" fill="#f97316" stroke="#ffffff" strokeWidth="1" />
      <circle
        cx={finalX}
        cy={finalY}
        r="2.4"
        fill={canPutt ? "#facc15" : "#ffffff"}
      />
    </svg>
  );
});

const EffectIllustration = memo(function EffectIllustration({
  kind,
  color,
}: {
  kind: EffectKind;
  color: string;
}) {
  switch (kind) {
    case "long_run_up":
      return (
        <svg viewBox="0 0 28 28" className="h-6 w-6 shrink-0" aria-hidden="true">
          <path d="M5 19L12 12L9 9L22 6L19 19L16 16L9 23Z" fill={color} opacity="0.2" />
          <path
            d="M6 21L14 13M11 10L21 7L18 17"
            stroke={color}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
      );
    case "tailwind_surge":
      return (
        <svg viewBox="0 0 28 28" className="h-6 w-6 shrink-0" aria-hidden="true">
          <path
            d="M4 11H18C20.2 11 21.5 9.6 21.5 8C21.5 6.4 20.2 5.2 18.5 5.2"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M4 16H22M18 12.5L22.5 16L18 19.5"
            stroke={color}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <path d="M6 21H14" stroke={color} strokeWidth="1.8" strokeLinecap="round" opacity="0.6" />
        </svg>
      );
    case "calm_breeze":
      return (
        <svg viewBox="0 0 28 28" className="h-6 w-6 shrink-0" aria-hidden="true">
          <path
            d="M5 12C8 9.5 11 9.5 14 12C17 14.5 20 14.5 23 12"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M5 18C8 15.5 11 15.5 14 18C17 20.5 20 20.5 23 18"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
            fill="none"
            opacity="0.65"
          />
        </svg>
      );
    case "crosswind_twist":
      return (
        <svg viewBox="0 0 28 28" className="h-6 w-6 shrink-0" aria-hidden="true">
          <path
            d="M14 5A9 9 0 1 1 6.5 19"
            stroke={color}
            strokeWidth="2.2"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M11 2.5L15.5 5L11.5 8.5"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
      );
    case "ground_roller":
      return (
        <svg viewBox="0 0 28 28" className="h-6 w-6 shrink-0" aria-hidden="true">
          <circle cx="14" cy="14" r="7" fill={color} opacity="0.16" stroke={color} strokeWidth="2.1" />
          <circle cx="14" cy="14" r="2.2" fill={color} />
          <path d="M5 23H23" stroke={color} strokeWidth="2" strokeLinecap="round" strokeDasharray="3 2.5" />
        </svg>
      );
    case "laser_focus":
      return (
        <svg viewBox="0 0 28 28" className="h-6 w-6 shrink-0" aria-hidden="true">
          <circle cx="14" cy="14" r="8" stroke={color} strokeWidth="1.8" fill="none" />
          <circle cx="14" cy="14" r="3.2" fill={color} />
          <path
            d="M14 3V7M14 21V25M3 14H7M21 14H25"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case "tree_shield":
      return (
        <svg viewBox="0 0 28 28" className="h-6 w-6 shrink-0" aria-hidden="true">
          <path
            d="M14 4L22 7.5V14C22 19.2 18.6 22.8 14 24.5C9.4 22.8 6 19.2 6 14V7.5L14 4Z"
            fill={color}
            opacity="0.18"
            stroke={color}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M14 9L17.5 15.5H10.5L14 9Z" fill={color} />
        </svg>
      );
    case "chain_magnet":
      return (
        <svg viewBox="0 0 28 28" className="h-6 w-6 shrink-0" aria-hidden="true">
          <rect x="7" y="5" width="14" height="3" rx="1.5" fill={color} />
          <path d="M10 8V16M14 8V17M18 8V16" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M8 16H20L18 21H10L8 16Z" fill={color} opacity="0.25" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M14 21V25" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
  }
});

function getShortShapeText(card: DiscThrowCard): string {
  if (card.rollFt >= 50) return `+${card.rollFt}ft roll`;
  if (card.canPutt && card.discType === "putter") return "Chains putt";
  return THROW_LABELS[card.throwType].hint;
}

export type DiscCardFaceProps = {
  card: DiscThrowCard;
  index: number;
  selected: boolean;
  disabled: boolean;
  fanAngleDeg: number;
  onSelect: (id: string) => void;
  onShowInfo: (title: string, body: string) => void;
  onCardKeyDown: (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => void;
  buttonRef?: (el: HTMLButtonElement | null) => void;
};

export const DiscCardFace = memo(function DiscCardFace({
  card,
  index,
  selected,
  disabled,
  fanAngleDeg,
  onSelect,
  onShowInfo,
  onCardKeyDown,
  buttonRef,
}: DiscCardFaceProps) {
  const discMeta = DISC_LABELS[card.discType];
  const throwMeta = THROW_LABELS[card.throwType];
  const shapeText = getShortShapeText(card);

  return (
    <div
      data-selected={selected ? "true" : "false"}
      style={{ "--fan-angle": `${fanAngleDeg}deg` } as React.CSSProperties}
      className={`disc-fan-card group relative flex w-[112px] shrink-0 flex-col rounded-2xl border-2 bg-[#fdfcf8] shadow-lg transition-all duration-200 ease-out sm:w-[138px] md:w-[148px] ${
        selected
          ? "z-30 -translate-y-3.5 scale-[1.04] border-emerald-500 shadow-[0_14px_28px_rgba(6,78,59,0.45)] ring-2 ring-amber-300"
          : "z-10 border-stone-300/95 hover:z-20 hover:-translate-y-2 hover:border-emerald-400 focus-within:z-30 focus-within:-translate-y-3 focus-within:scale-[1.03]"
      }`}
    >
      {/* Top physical card color ribbon */}
      <div
        className="flex items-center justify-between gap-1 rounded-t-[13px] px-2 py-1"
        style={{ backgroundColor: discMeta.bg, borderBottom: `1px solid ${discMeta.border}` }}
      >
        <span
          className="flex items-center gap-1 text-[9px] font-black uppercase tracking-tight sm:text-[10px]"
          style={{ color: discMeta.color }}
        >
          <DiscShapeBadge type={card.discType} color={discMeta.color} />
          <span className="truncate">{discMeta.short}</span>
        </span>
        <span className="rounded bg-white/80 px-1 text-[9px] font-mono font-bold text-slate-500">
          {index + 1}
        </span>
      </div>

      {/* Main selectable card face */}
      <button
        ref={buttonRef}
        type="button"
        onClick={() => onSelect(card.id)}
        onKeyDown={(e) => onCardKeyDown(e, index)}
        disabled={disabled}
        aria-pressed={selected}
        aria-label={`${card.shortName}, ${discMeta.label}, ${throwMeta.label}. ${card.powerFt} feet power, plus or minus ${card.variabilityFt} feet spread. ${shapeText}. ${card.canPutt ? "Can putt into chains." : ""}`}
        title={`${card.shortName} (${card.name}): ${card.tooltip}`}
        className="flex flex-1 flex-col justify-between gap-1 rounded-b-[14px] p-1.5 text-left disabled:opacity-55 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-1 focus-visible:outline-none sm:p-2"
      >
        <div>
          <div className="truncate text-[11px] font-black leading-tight text-slate-900 sm:text-xs">
            {card.shortName}
          </div>
          <div className="mt-0.5 flex items-center justify-between gap-1 text-[10px] font-bold text-slate-600">
            <span className="truncate">
              <span aria-hidden="true">{throwMeta.glyph} </span>
              {throwMeta.label}
            </span>
            {card.canPutt && (
              <span className="shrink-0 rounded bg-amber-100 px-1 py-px text-[8px] font-black uppercase text-amber-800">
                Putt
              </span>
            )}
          </div>
        </div>

        {/* Static characteristic flight diagram */}
        <FlightDiagram
          throwType={card.throwType}
          curveFt={card.curveFt}
          rollFt={card.rollFt}
          variabilityFt={card.variabilityFt}
          canPutt={card.canPutt}
          accentColor={discMeta.color}
        />

        {/* Brief stats & flight shape summary */}
        <div className="space-y-0.5">
          <div className="flex items-center justify-between text-[10px] font-extrabold text-slate-800">
            <span>{card.powerFt} ft</span>
            <span className="text-slate-500">±{card.variabilityFt} ft</span>
          </div>
          <div className="truncate text-[9px] font-semibold text-emerald-800 sm:text-[10px]">
            {shapeText}
          </div>
        </div>
      </button>

      {/* Info tooltip button */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onShowInfo(`${card.shortName} (${card.name})`, card.tooltip);
        }}
        aria-label={`Read full rules for ${card.shortName}`}
        className="absolute top-0.5 right-6 flex h-5 w-5 items-center justify-center rounded-full text-slate-500 transition hover:bg-black/5 hover:text-slate-800 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
      >
        <Info className="h-3 w-3" />
      </button>
    </div>
  );
});

export type EffectCardFaceProps = {
  card: EffectCard;
  shortcut: string;
  selected: boolean;
  disabled: boolean;
  onSelect: (id: string) => void;
  onShowInfo: (title: string, body: string) => void;
};

export const EffectCardFace = memo(function EffectCardFace({
  card,
  shortcut,
  selected,
  disabled,
  onSelect,
  onShowInfo,
}: EffectCardFaceProps) {
  const accent = getEffectAccent(card.kind);

  return (
    <div
      style={{
        borderColor: selected ? accent.text : accent.border,
        backgroundColor: selected ? accent.bg : "#fdfcf8",
      }}
      className={`relative flex shrink-0 items-center rounded-xl border-2 shadow-md transition-all duration-150 ${
        selected
          ? "-translate-y-1 ring-2 ring-amber-300"
          : "hover:-translate-y-0.5 hover:brightness-[0.99]"
      }`}
    >
      <button
        type="button"
        onClick={() => onSelect(card.id)}
        disabled={disabled}
        aria-pressed={selected}
        aria-label={`Effect card: ${card.name}, ${card.shortTag}. ${card.tooltip}`}
        title={`${card.name}: ${card.tooltip}`}
        className="flex min-h-[44px] items-center gap-1.5 rounded-l-[10px] py-1 pr-1.5 pl-2 text-left disabled:opacity-55 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
      >
        <EffectIllustration kind={card.kind} color={accent.text} />
        <div className="leading-tight">
          <div className="flex items-center gap-1">
            <span className="text-[11px] font-black text-slate-900">{card.name}</span>
            <span className="hidden rounded bg-black/5 px-1 text-[8px] font-mono font-bold text-slate-500 sm:inline">
              {shortcut}
            </span>
          </div>
          <div className="text-[10px] font-bold" style={{ color: accent.text }}>
            {card.shortTag}
          </div>
        </div>
      </button>
      <button
        type="button"
        onClick={() => onShowInfo(`${card.name} (${card.badge} Effect)`, card.tooltip)}
        aria-label={`Read full rules for ${card.name}`}
        style={{ color: accent.text }}
        className="flex min-h-[44px] w-7 items-center justify-center rounded-r-[10px] border-l border-black/10 transition hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
      >
        <Info className="h-3.5 w-3.5" />
      </button>
    </div>
  );
});
