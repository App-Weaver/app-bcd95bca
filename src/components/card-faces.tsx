"use client";

import { memo } from "react";
import { Info, Sparkles } from "lucide-react";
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
    <svg
      viewBox="0 0 88 64"
      className="w-full flex-1 rounded-lg border border-emerald-900/20 bg-gradient-to-b from-emerald-900 to-emerald-950"
      aria-hidden="true"
    >
      {/* Fairway corridor & centerline */}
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

      {/* Variability landing ellipse */}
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

      {/* Characteristic air flight curve */}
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

      {/* Ground roll extension for Roller cards */}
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

      {/* Launch tee dot & landing point */}
      <circle cx={startX} cy={startY} r="3" fill="#f97316" stroke="#ffffff" strokeWidth="1.1" />
      <circle cx={finalX} cy={finalY} r="2.6" fill={canPutt ? "#facc15" : "#ffffff"} />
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
        <svg viewBox="0 0 36 36" className="h-9 w-9 sm:h-11 sm:w-11" aria-hidden="true">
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
        <svg viewBox="0 0 36 36" className="h-9 w-9 sm:h-11 sm:w-11" aria-hidden="true">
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
        <svg viewBox="0 0 36 36" className="h-9 w-9 sm:h-11 sm:w-11" aria-hidden="true">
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
        <svg viewBox="0 0 36 36" className="h-9 w-9 sm:h-11 sm:w-11" aria-hidden="true">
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
        <svg viewBox="0 0 36 36" className="h-9 w-9 sm:h-11 sm:w-11" aria-hidden="true">
          <circle cx="18" cy="17" r="9" fill={color} opacity="0.18" stroke={color} strokeWidth="2.5" />
          <circle cx="18" cy="17" r="3" fill={color} />
          <path d="M6 29H30" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeDasharray="3.5 3" />
        </svg>
      );
    case "laser_focus":
      return (
        <svg viewBox="0 0 36 36" className="h-9 w-9 sm:h-11 sm:w-11" aria-hidden="true">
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
        <svg viewBox="0 0 36 36" className="h-9 w-9 sm:h-11 sm:w-11" aria-hidden="true">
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
        <svg viewBox="0 0 36 36" className="h-9 w-9 sm:h-11 sm:w-11" aria-hidden="true">
          <rect x="9" y="6" width="18" height="3.8" rx="1.8" fill={color} />
          <path d="M13 10V20M18 10V21.5M23 10V20" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M10 20H26L23.5 27H12.5L10 20Z" fill={color} opacity="0.24" stroke={color} strokeWidth="2.2" strokeLinejoin="round" />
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

export type DiscCardFaceProps = {
  card: DiscThrowCard;
  handIndex: number;
  shortcutLabel: string;
  selected: boolean;
  disabled: boolean;
  fanAngleDeg: number;
  onSelect: (id: string) => void;
  onShowInfo: (title: string, body: string) => void;
  onCardKeyDown: (e: React.KeyboardEvent<HTMLButtonElement>, handIndex: number) => void;
  buttonRef?: (el: HTMLButtonElement | null) => void;
};

export const DiscCardFace = memo(function DiscCardFace({
  card,
  handIndex,
  shortcutLabel,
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
      data-card-kind="disc"
      data-card-id={card.id}
      data-selected={selected ? "true" : "false"}
      style={{ "--fan-angle": `${fanAngleDeg}deg` } as React.CSSProperties}
      className={`tcg-hand-card group relative flex aspect-[5/7] w-[86px] shrink-0 flex-col rounded-xl border-2 bg-[#fdfcf8] shadow-xl transition-all duration-200 ease-out sm:w-[116px] md:w-[126px] ${
        selected
          ? "z-30 -translate-y-4 scale-[1.06] border-emerald-500 shadow-[0_16px_30px_rgba(6,78,59,0.5)] ring-2 ring-amber-300"
          : "z-10 border-stone-300/95 hover:z-30 hover:-translate-y-3 hover:scale-[1.04] hover:border-emerald-400 focus-within:z-35 focus-within:-translate-y-4 focus-within:scale-[1.06]"
      }`}
    >
      {/* Card Title Bar — only the card title sits above the image */}
      <div
        className="flex items-center justify-between gap-1 rounded-t-[10px] px-1.5 py-1 pr-6 sm:px-2 sm:pr-7"
        style={{ backgroundColor: discMeta.bg, borderBottom: `1px solid ${discMeta.border}` }}
      >
        <span className="truncate text-[10px] font-black leading-tight text-slate-900 sm:text-[11px]">
          {card.shortName}
        </span>
      </div>

      {/* Selectable TCG Card Body: Image directly under title, all other text below image */}
      <button
        ref={buttonRef}
        type="button"
        onClick={() => onSelect(card.id)}
        onKeyDown={(e) => onCardKeyDown(e, handIndex)}
        disabled={disabled}
        aria-pressed={selected}
        aria-label={`${card.shortName}, ${discMeta.label}, ${throwMeta.label}. ${card.powerFt} feet power, plus or minus ${card.variabilityFt} feet spread. ${shapeText}. ${card.canPutt ? "Can putt into chains." : ""}`}
        title={`${card.shortName} (${card.name}): ${card.tooltip}`}
        className="flex flex-1 flex-col justify-between gap-1 rounded-b-[10px] p-1.5 text-left disabled:opacity-55 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-1 focus-visible:outline-none sm:p-2"
      >
        {/* Static characteristic flight path art box directly under the card title */}
        <FlightDiagram
          throwType={card.throwType}
          curveFt={card.curveFt}
          rollFt={card.rollFt}
          variabilityFt={card.variabilityFt}
          canPutt={card.canPutt}
          accentColor={discMeta.color}
        />

        {/* All other card text below the image */}
        <div className="flex flex-col gap-0.5 rounded-md bg-stone-100/90 px-1.5 py-1">
          <div className="flex items-center justify-between gap-0.5">
            <span
              className="flex min-w-0 items-center gap-0.5 text-[8px] font-black uppercase tracking-tight sm:text-[9px]"
              style={{ color: discMeta.color }}
            >
              <DiscShapeBadge type={card.discType} color={discMeta.color} />
              <span className="truncate">{discMeta.short}</span>
            </span>
            <span className="shrink-0 rounded bg-white/90 px-1 text-[7px] font-mono font-bold text-slate-500 sm:text-[8px]">
              {shortcutLabel}
            </span>
          </div>

          <div className="flex items-center justify-between gap-0.5 text-[8px] font-bold text-slate-700 sm:text-[9px]">
            <span className="truncate">
              <span aria-hidden="true">{throwMeta.glyph} </span>
              {throwMeta.label}
            </span>
            {card.canPutt && (
              <span className="shrink-0 rounded bg-amber-100 px-1 py-px text-[7px] font-black uppercase text-amber-800 sm:text-[8px]">
                Putt
              </span>
            )}
          </div>

          <div className="flex items-center justify-between text-[9px] font-extrabold text-slate-900 sm:text-[10px]">
            <span>{card.powerFt} ft</span>
            <span className="text-slate-500">±{card.variabilityFt}</span>
          </div>

          <div className="truncate text-[8px] font-semibold text-emerald-800 sm:text-[9px]">
            {shapeText}
          </div>
        </div>
      </button>

      {/* Card tooltip info button */}
      <button
        type="button"
        data-card-info="true"
        onClick={(e) => {
          e.stopPropagation();
          onShowInfo(`${card.shortName} (${card.name})`, card.tooltip);
        }}
        aria-label={`Read full rules for ${card.shortName}`}
        className="absolute top-0.5 right-1 flex h-5 w-5 items-center justify-center rounded-full text-slate-500 transition hover:bg-black/5 hover:text-slate-800 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
      >
        <Info className="h-3 w-3" />
      </button>
    </div>
  );
});

export type EffectCardFaceProps = {
  card: EffectCard;
  handIndex: number;
  shortcutLabel: string;
  selected: boolean;
  disabled: boolean;
  fanAngleDeg: number;
  onSelect: (id: string) => void;
  onShowInfo: (title: string, body: string) => void;
  onCardKeyDown: (e: React.KeyboardEvent<HTMLButtonElement>, handIndex: number) => void;
  buttonRef?: (el: HTMLButtonElement | null) => void;
};

export const EffectCardFace = memo(function EffectCardFace({
  card,
  handIndex,
  shortcutLabel,
  selected,
  disabled,
  fanAngleDeg,
  onSelect,
  onShowInfo,
  onCardKeyDown,
  buttonRef,
}: EffectCardFaceProps) {
  const accent = getEffectAccent(card.kind);

  return (
    <div
      data-card-kind="effect"
      data-card-id={card.id}
      data-selected={selected ? "true" : "false"}
      style={
        {
          "--fan-angle": `${fanAngleDeg}deg`,
          borderColor: selected ? accent.text : accent.border,
          backgroundColor: selected ? accent.bg : "#fdfcf8",
        } as React.CSSProperties
      }
      className={`tcg-hand-card group relative flex aspect-[5/7] w-[86px] shrink-0 flex-col rounded-xl border-2 shadow-xl transition-all duration-200 ease-out sm:w-[116px] md:w-[126px] ${
        selected
          ? "z-30 -translate-y-4 scale-[1.06] shadow-[0_16px_30px_rgba(30,27,75,0.45)] ring-2 ring-amber-300"
          : "z-10 hover:z-30 hover:-translate-y-3 hover:scale-[1.04] focus-within:z-35 focus-within:-translate-y-4 focus-within:scale-[1.06]"
      }`}
    >
      {/* Card Title Bar — only the card title sits above the image */}
      <div
        className="flex items-center justify-between gap-1 rounded-t-[10px] px-1.5 py-1 pr-6 sm:px-2 sm:pr-7"
        style={{ backgroundColor: accent.bg, borderBottom: `1px solid ${accent.border}` }}
      >
        <span className="truncate text-[10px] font-black leading-tight text-slate-900 sm:text-[11px]">
          {card.name}
        </span>
      </div>

      {/* Selectable Effect TCG Body: Image directly under title, all other text below image */}
      <button
        ref={buttonRef}
        type="button"
        onClick={() => onSelect(card.id)}
        onKeyDown={(e) => onCardKeyDown(e, handIndex)}
        disabled={disabled}
        aria-pressed={selected}
        aria-label={`Effect card: ${card.name}, ${card.badge}. ${card.shortTag}. ${card.tooltip}`}
        title={`${card.name}: ${card.tooltip}`}
        className="flex flex-1 flex-col justify-between gap-1 rounded-b-[10px] p-1.5 text-left disabled:opacity-55 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-1 focus-visible:outline-none sm:p-2"
      >
        {/* TCG Effect Art Box directly under the card title */}
        <div
          className="flex flex-1 items-center justify-center rounded-lg border"
          style={{ backgroundColor: accent.bg, borderColor: accent.border }}
        >
          <EffectIllustration kind={card.kind} color={accent.text} />
        </div>

        {/* All other effect card text below the image */}
        <div className="flex flex-col gap-0.5 rounded-md bg-white/85 px-1.5 py-1">
          <div className="flex items-center justify-between gap-0.5">
            <span
              className="flex min-w-0 items-center gap-0.5 text-[8px] font-black uppercase tracking-tight sm:text-[9px]"
              style={{ color: accent.text }}
            >
              <Sparkles className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{card.badge}</span>
            </span>
            <span className="shrink-0 rounded bg-slate-100 px-1 text-[7px] font-mono font-bold text-slate-500 sm:text-[8px]">
              {shortcutLabel}
            </span>
          </div>
          <div className="truncate text-[9px] font-black sm:text-[10px]" style={{ color: accent.text }}>
            {card.shortTag}
          </div>
          <div className="truncate text-[8px] font-semibold text-slate-500 sm:text-[9px]">
            Effect · Pair w/ disc
          </div>
        </div>
      </button>

      {/* Info tooltip button */}
      <button
        type="button"
        data-card-info="true"
        onClick={(e) => {
          e.stopPropagation();
          onShowInfo(`${card.name} (${card.badge} Effect)`, card.tooltip);
        }}
        aria-label={`Read full rules for ${card.name}`}
        style={{ color: accent.text }}
        className="absolute top-0.5 right-1 flex h-5 w-5 items-center justify-center rounded-full transition hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
      >
        <Info className="h-3 w-3" />
      </button>
    </div>
  );
});
