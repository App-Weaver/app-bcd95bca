"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Crosshair, Info, Minus, Plus, X } from "lucide-react";
import { getCourseMapTheme, WPA_SWATCHES, type CourseMapTheme } from "@/lib/game/course-themes";
import type {
  CourseId,
  HoleDefinition,
  Point,
  ResolvedThrow,
  ShotPreview,
  SurfaceKind,
} from "@/lib/game/types";

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
};

type HoleMapProps = {
  courseId: CourseId;
  hole: HoleDefinition;
  discPos: Point;
  currentSurface: SurfaceKind;
  aimAngleRad: number;
  preview: ShotPreview | null;
  shotHistory: Point[][];
  obMarkers: Point[];
  animatingThrow: ResolvedThrow | null;
  reducedMotion: boolean;
  ambienceEnabled: boolean;
  topInsetPx: number;
  bottomInsetPx: number;
  onAimChange: (newAngleRad: number) => void;
  onThrowAnimationComplete: () => void;
  showFirstThrowHint?: boolean;
};

const ZOOM_IN_NOTCH = 1.22;
const MIN_ZOOM = 0.45;
const MAX_ZOOM = 4.2;
const AIM_DRAG_DEADZONE_PX = 6;
const AIM_DRAG_SENSITIVITY_PX = 240;

function samplePathByArcLength(
  path: Point[],
  t: number,
): { pos: Point; trail: Point[] } {
  if (path.length === 0) return { pos: { x: 0, y: 0 }, trail: [] };
  if (path.length === 1 || t <= 0) return { pos: path[0], trail: [path[0]] };
  if (t >= 1) return { pos: path[path.length - 1], trail: path };

  const cumLen: number[] = [0];
  let total = 0;
  for (let i = 1; i < path.length; i += 1) {
    total += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
    cumLen.push(total);
  }
  if (total <= 0.001) return { pos: path[path.length - 1], trail: path };

  const targetLen = t * total;
  let segIdx = 0;
  while (segIdx < cumLen.length - 2 && cumLen[segIdx + 1] < targetLen) {
    segIdx += 1;
  }
  const segStart = cumLen[segIdx];
  const segEnd = cumLen[segIdx + 1];
  const segLen = Math.max(0.0001, segEnd - segStart);
  const frac = Math.max(0, Math.min(1, (targetLen - segStart) / segLen));
  const p0 = path[segIdx];
  const p1 = path[segIdx + 1];
  const pos: Point = {
    x: p0.x + (p1.x - p0.x) * frac,
    y: p0.y + (p1.y - p0.y) * frac,
  };
  return { pos, trail: [...path.slice(0, segIdx + 1), pos] };
}

const SURFACE_BADGE: Record<SurfaceKind, { label: string; color: string; bg: string }> = {
  tee: { label: "TEE", color: WPA_SWATCHES.warmInk, bg: WPA_SWATCHES.cream },
  fairway: { label: "FAIRWAY", color: WPA_SWATCHES.deepPine, bg: WPA_SWATCHES.cream },
  rough: { label: "ROUGH (-12%)", color: WPA_SWATCHES.warmInk, bg: WPA_SWATCHES.ochre },
  water_ob: { label: "WATER OB (+1)", color: WPA_SWATCHES.cream, bg: WPA_SWATCHES.slateBlue },
  path_ob: { label: "PATH OB (+1)", color: WPA_SWATCHES.cream, bg: WPA_SWATCHES.burntOrange },
  chains: { label: "CHAINS!", color: WPA_SWATCHES.warmInk, bg: WPA_SWATCHES.ochre },
  ice: { label: "ICE", color: "#153644", bg: "#CFEAF4" },
};

function tracePoly(ctx: CanvasRenderingContext2D, pts: Point[]) {
  if (pts.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.closePath();
}

function polyCentroid(pts: Point[]): Point {
  let sx = 0;
  let sy = 0;
  for (const p of pts) {
    sx += p.x;
    sy += p.y;
  }
  return { x: sx / Math.max(1, pts.length), y: sy / Math.max(1, pts.length) };
}

function pointInPoly(p: Point, poly: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > p.y !== yj > p.y && p.x < ((xj - xi) * (p.y - yi)) / (yj - yi + 0.00001) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

// Pre-rendered small tiled procedural matte paper grain offscreen canvas (composited at 5.5% multiply)
function createPaperGrainPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  const tile = document.createElement("canvas");
  tile.width = 96;
  tile.height = 96;
  const tctx = tile.getContext("2d");
  if (!tctx) return null;
  const img = tctx.createImageData(96, 96);
  const data = img.data;
  let seed = 1938;
  for (let i = 0; i < data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const v = 185 + (seed % 65);
    data[i] = v;
    data[i + 1] = Math.max(0, v - 4);
    data[i + 2] = Math.max(0, v - 14);
    data[i + 3] = 255;
  }
  tctx.putImageData(img, 0, 0);
  return ctx.createPattern(tile, "repeat");
}

// Draw flat WPA parchment badge with crisp #2B2A24 border & solid offset shadow (no blur)
function drawWpaTag(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  bgColor: string = WPA_SWATCHES.cream,
  textColor: string = WPA_SWATCHES.warmInk,
  font = "700 9px 'Barlow Condensed', 'Work Sans', ui-sans-serif, system-ui, sans-serif",
) {
  ctx.font = font;
  const tw = ctx.measureText(text).width + 12;
  const th = 15;
  const rx = x - tw / 2;
  const ry = y - th / 2;

  // Solid bottom-right offset shadow
  ctx.fillStyle = WPA_SWATCHES.deepPine;
  ctx.beginPath();
  ctx.roundRect(rx + 2, ry + 2, tw, th, 4);
  ctx.fill();

  // Flat parchment fill + crisp warm ink border
  ctx.fillStyle = bgColor;
  ctx.strokeStyle = WPA_SWATCHES.warmInk;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(rx, ry, tw, th, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.textAlign = "center";
  ctx.fillText(text, x, y + 3.2);
}

function polysOverlap(a: Point[], b: Point[]): boolean {
  if (a.length === 0 || b.length === 0) return false;
  if (pointInPoly(polyCentroid(a), b) || pointInPoly(polyCentroid(b), a)) return true;
  for (const pt of a) {
    if (pointInPoly(pt, b)) return true;
  }
  for (const pt of b) {
    if (pointInPoly(pt, a)) return true;
  }
  return false;
}

// Draw a stacked rounded-triangle pine silhouette (two-tone sunlit left / shadowed right)
function drawWpaPine(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  sunlit: string,
  shadow: string,
  withShadow = true,
) {
  const traceStackedPine = (ox: number, oy: number, pad = 0) => {
    const tiers = [
      { ty: oy - r * 0.96 - pad * 1.1, by: oy - r * 0.12 + pad * 0.7, hw: r * 0.56 + pad },
      { ty: oy - r * 0.52 - pad * 1.1, by: oy + r * 0.36 + pad * 0.7, hw: r * 0.78 + pad },
      { ty: oy - r * 0.08 - pad * 1.1, by: oy + r * 0.88 + pad * 0.7, hw: r * 0.96 + pad },
    ];
    ctx.beginPath();
    for (const t of tiers) {
      ctx.moveTo(ox, t.ty);
      ctx.lineTo(ox + t.hw, t.by);
      ctx.quadraticCurveTo(ox, t.by + r * 0.14 + pad * 0.5, ox - t.hw, t.by);
      ctx.closePath();
    }
  };

  if (withShadow) {
    ctx.save();
    ctx.globalAlpha = 0.22;
    traceStackedPine(x + r * 0.22, y + r * 0.24);
    ctx.fillStyle = WPA_SWATCHES.deepPine;
    ctx.fill();
    ctx.restore();

    // Thin outer border so trees never blend into matching rough or contour tones
    traceStackedPine(x, y, 1.5);
    ctx.fillStyle = WPA_SWATCHES.warmInk;
    ctx.fill();
  }

  // Sunlit left base fill
  traceStackedPine(x, y);
  ctx.fillStyle = sunlit;
  ctx.fill();

  // Shadowed right half (hard flat split, no soft gradients)
  ctx.save();
  traceStackedPine(x, y);
  ctx.clip();
  ctx.fillStyle = shadow;
  ctx.fillRect(x, y - r * 1.2, r * 1.3, r * 2.4);
  ctx.restore();
}

// Draw a scalloped-oval deciduous tree (two-tone sunlit left / shadowed right)
function drawWpaDeciduous(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  sunlit: string,
  shadow: string,
  seed: number,
) {
  const traceScalloped = (ox: number, oy: number, pad = 0) => {
    const lobes = 6;
    ctx.beginPath();
    for (let i = 0; i < lobes; i += 1) {
      const a = (i / lobes) * Math.PI * 2 + (seed % 3) * 0.25;
      const lx = ox + Math.cos(a) * (r * 0.36);
      const ly = oy + Math.sin(a) * (r * 0.32);
      const rx = r * 0.62 + pad;
      const ry = r * 0.56 + pad;
      ctx.moveTo(lx + rx, ly);
      ctx.ellipse(lx, ly, rx, ry, 0, 0, Math.PI * 2);
    }
  };

  // Flat offset shadow at ~20% opacity
  ctx.save();
  ctx.globalAlpha = 0.2;
  traceScalloped(x + r * 0.22, y + r * 0.25);
  ctx.fillStyle = WPA_SWATCHES.deepPine;
  ctx.fill();
  ctx.restore();

  // Thin outer border so canopies always separate cleanly from similar background greens
  traceScalloped(x, y, 1.5);
  ctx.fillStyle = WPA_SWATCHES.warmInk;
  ctx.fill();

  // Sunlit left half
  traceScalloped(x, y);
  ctx.fillStyle = sunlit;
  ctx.fill();

  // Shadowed right half
  ctx.save();
  traceScalloped(x, y);
  ctx.clip();
  ctx.fillStyle = shadow;
  ctx.fillRect(x + r * 0.04, y - r * 1.2, r * 1.3, r * 2.4);
  ctx.restore();
}

// Draw a bright birch cluster (3 overlapping oval puffs, golden-cream foliage, pale bark core)
function drawWpaBirch(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  seed: number,
) {
  const puffs = [
    { dx: -r * 0.34, dy: -r * 0.24, rx: r * 0.56, ry: r * 0.52 },
    { dx: r * 0.34, dy: -r * 0.16, rx: r * 0.54, ry: r * 0.5 },
    { dx: (seed % 2 === 0 ? -1 : 1) * r * 0.06, dy: r * 0.3, rx: r * 0.58, ry: r * 0.48 },
  ];
  const traceBirch = (ox: number, oy: number, pad = 0) => {
    ctx.beginPath();
    for (const p of puffs) {
      ctx.moveTo(ox + p.dx + p.rx + pad, oy + p.dy);
      ctx.ellipse(ox + p.dx, oy + p.dy, p.rx + pad, p.ry + pad, 0, 0, Math.PI * 2);
    }
  };

  ctx.save();
  ctx.globalAlpha = 0.2;
  traceBirch(x + r * 0.2, y + r * 0.24);
  ctx.fillStyle = WPA_SWATCHES.deepPine;
  ctx.fill();
  ctx.restore();

  traceBirch(x, y, 1.5);
  ctx.fillStyle = WPA_SWATCHES.warmInk;
  ctx.fill();

  traceBirch(x, y);
  ctx.fillStyle = WPA_SWATCHES.meadowGold;
  ctx.fill();

  ctx.save();
  traceBirch(x, y);
  ctx.clip();
  ctx.fillStyle = WPA_SWATCHES.fairwayGreen;
  ctx.fillRect(x + r * 0.06, y - r * 1.2, r * 1.3, r * 2.4);
  ctx.restore();
}

// Draw a lush autumn maple canopy (organic multi-lobed foliage crown in terracotta, burnt orange, and golden ochre)
function drawWpaMaple(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  seed: number,
) {
  const rot = ((seed % 7) - 3) * 0.18;
  const lobes = [
    { a: rot + 0.0, d: 0.44, rad: 0.54 },
    { a: rot + 0.92, d: 0.48, rad: 0.5 },
    { a: rot + 1.84, d: 0.42, rad: 0.52 },
    { a: rot + 2.74, d: 0.48, rad: 0.48 },
    { a: rot + 3.66, d: 0.44, rad: 0.54 },
    { a: rot + 4.58, d: 0.48, rad: 0.48 },
    { a: rot + 5.46, d: 0.42, rad: 0.5 },
  ];

  const traceMapleCrown = (ox: number, oy: number, pad = 0) => {
    ctx.beginPath();
    ctx.moveTo(ox + r * 0.68 + pad, oy);
    ctx.arc(ox, oy, r * 0.68 + pad, 0, Math.PI * 2);
    for (const l of lobes) {
      const lx = ox + Math.cos(l.a) * r * l.d;
      const ly = oy + Math.sin(l.a) * r * l.d;
      const lr = r * l.rad + pad;
      ctx.moveTo(lx + lr, ly);
      ctx.arc(lx, ly, lr, 0, Math.PI * 2);
    }
  };

  // Flat offset shadow
  ctx.save();
  ctx.globalAlpha = 0.22;
  traceMapleCrown(x + r * 0.22, y + r * 0.25);
  ctx.fillStyle = WPA_SWATCHES.deepPine;
  ctx.fill();
  ctx.restore();

  // Crisp thin outer silhouette border
  traceMapleCrown(x, y, 1.5);
  ctx.fillStyle = WPA_SWATCHES.warmInk;
  ctx.fill();

  // Sunlit terracotta base crown
  traceMapleCrown(x, y);
  ctx.fillStyle = WPA_SWATCHES.terracotta;
  ctx.fill();

  // Shadowed right half in deeper burnt orange
  ctx.save();
  traceMapleCrown(x, y);
  ctx.clip();
  ctx.fillStyle = WPA_SWATCHES.burntOrange;
  ctx.fillRect(x + r * 0.04, y - r * 1.25, r * 1.3, r * 2.5);

  // Sunlit upper-left golden-ochre autumn leaf clusters
  ctx.fillStyle = WPA_SWATCHES.ochre;
  ctx.beginPath();
  ctx.arc(x - r * 0.28, y - r * 0.26, r * 0.32, 0, Math.PI * 2);
  ctx.arc(x - r * 0.44, y + r * 0.04, r * 0.24, 0, Math.PI * 2);
  ctx.arc(x - r * 0.04, y - r * 0.44, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Draw a tall slender cypress spire (narrow pointed silhouette)
function drawWpaCypress(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
) {
  const traceCypress = (ox: number, oy: number, pad = 0) => {
    const topY = oy - r * 1.18 - pad * 1.2;
    const botY = oy + r * 0.84 + pad * 0.8;
    const hw = r * 0.54 + pad;
    ctx.beginPath();
    ctx.moveTo(ox, topY);
    ctx.quadraticCurveTo(ox + hw * 1.15, oy + r * 0.08, ox + hw * 0.72, botY);
    ctx.quadraticCurveTo(ox, botY + r * 0.2 + pad * 0.5, ox - hw * 0.72, botY);
    ctx.quadraticCurveTo(ox - hw * 1.15, oy + r * 0.08, ox, topY);
    ctx.closePath();
  };

  ctx.save();
  ctx.globalAlpha = 0.22;
  traceCypress(x + r * 0.24, y + r * 0.24);
  ctx.fillStyle = WPA_SWATCHES.deepPine;
  ctx.fill();
  ctx.restore();

  traceCypress(x, y, 1.5);
  ctx.fillStyle = WPA_SWATCHES.warmInk;
  ctx.fill();

  traceCypress(x, y);
  ctx.fillStyle = WPA_SWATCHES.sageGreen;
  ctx.fill();

  ctx.save();
  traceCypress(x, y);
  ctx.clip();
  ctx.fillStyle = WPA_SWATCHES.deepPine;
  ctx.fillRect(x, y - r * 1.4, r * 1.2, r * 2.8);
  ctx.restore();
}

// Draw a sweeping weeping willow (8-frond drooping rosette in moss/ochre)
function drawWpaWillow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  seed: number,
) {
  const traceWillow = (ox: number, oy: number, pad = 0) => {
    const fronds = 8;
    const rot = (seed % 4) * 0.2;
    ctx.beginPath();
    for (let i = 0; i < fronds; i += 1) {
      const a0 = rot + (i / fronds) * Math.PI * 2;
      const aMid = rot + ((i + 0.5) / fronds) * Math.PI * 2;
      const outer = r * 1.04 + pad;
      const inner = r * 0.74 + pad * 0.7;
      const px = ox + Math.cos(a0) * inner;
      const py = oy + Math.sin(a0) * inner;
      const cx = ox + Math.cos(aMid) * outer;
      const cy = oy + Math.sin(aMid) * outer;
      if (i === 0) ctx.moveTo(px, py);
      ctx.quadraticCurveTo(cx, cy, ox + Math.cos(rot + ((i + 1) / fronds) * Math.PI * 2) * inner, oy + Math.sin(rot + ((i + 1) / fronds) * Math.PI * 2) * inner);
    }
    ctx.closePath();
  };

  ctx.save();
  ctx.globalAlpha = 0.2;
  traceWillow(x + r * 0.22, y + r * 0.24);
  ctx.fillStyle = WPA_SWATCHES.deepPine;
  ctx.fill();
  ctx.restore();

  traceWillow(x, y, 1.5);
  ctx.fillStyle = WPA_SWATCHES.warmInk;
  ctx.fill();

  traceWillow(x, y);
  ctx.fillStyle = WPA_SWATCHES.mossGreen;
  ctx.fill();

  ctx.save();
  traceWillow(x, y);
  ctx.clip();
  ctx.fillStyle = WPA_SWATCHES.forestGreen;
  ctx.fillRect(x + r * 0.04, y - r * 1.2, r * 1.3, r * 2.4);
  ctx.restore();

  // Subtle sunlit crown dot
  ctx.beginPath();
  ctx.arc(x - r * 0.14, y - r * 0.14, r * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = WPA_SWATCHES.fairwayGreen;
  ctx.fill();
}

// Pre-render static National Park silkscreen terrain layers once per hole/theme for 60fps
function buildStaticTerrainCanvas(hole: HoleDefinition, theme: CourseMapTheme): HTMLCanvasElement {
  const scale = 2;
  const off = document.createElement("canvas");
  off.width = Math.ceil(hole.width * scale);
  off.height = Math.ceil(hole.height * scale);
  const ctx = off.getContext("2d");
  if (!ctx) return off;

  ctx.scale(scale, scale);

  // Layer 1: Base meadow/rough in warm flat green
  ctx.fillStyle = theme.roughBase;
  ctx.fillRect(0, 0, hole.width, hole.height);

  // Layer 2: Stepping curved contour bands (sweeping bezier elevation ribbons, no strokes)
  ctx.fillStyle = theme.contourBandA;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(hole.width, 0);
  ctx.lineTo(hole.width, hole.height * 0.34);
  ctx.bezierCurveTo(
    hole.width * 0.68,
    hole.height * 0.24,
    hole.width * 0.32,
    hole.height * 0.42,
    0,
    hole.height * 0.28,
  );
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = theme.contourBandB;
  ctx.beginPath();
  ctx.moveTo(0, hole.height * 0.68);
  ctx.bezierCurveTo(
    hole.width * 0.35,
    hole.height * 0.58,
    hole.width * 0.66,
    hole.height * 0.78,
    hole.width,
    hole.height * 0.64,
  );
  ctx.lineTo(hole.width, hole.height);
  ctx.lineTo(0, hole.height);
  ctx.closePath();
  ctx.fill();

  // Layer 3: Winding water ribbons bordered by flat #D5C5A3 sand banks (drawn before fairways so island greens sit above water)
  for (const poly of hole.waterOb) {
    tracePoly(ctx, poly);
    ctx.strokeStyle = theme.waterBank;
    ctx.lineWidth = 8;
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.fillStyle = theme.waterFill;
    ctx.fill();
  }

  // Layer 3a: Playable high-contrast fairway bands & island greens (island greens over water receive a sand shoreline bank)
  for (const poly of hole.fairways) {
    const isIsland = hole.waterOb.some((water) => polysOverlap(poly, water));
    if (isIsland) {
      tracePoly(ctx, poly);
      ctx.strokeStyle = theme.waterBank;
      ctx.lineWidth = 9;
      ctx.lineJoin = "round";
      ctx.stroke();
    }

    ctx.save();
    tracePoly(ctx, poly);
    ctx.fillStyle = theme.fairway;
    ctx.fill();
    ctx.clip();

    // Sweeping silkscreen fairway contour stripes
    ctx.fillStyle = theme.fairwayStripe;
    if (theme.fairwayPattern === "diagonal") {
      ctx.save();
      ctx.translate(hole.width / 2, hole.height / 2);
      ctx.rotate(-Math.PI / 6);
      const span = Math.hypot(hole.width, hole.height);
      for (let sy = -span; sy < span; sy += 34) {
        ctx.fillRect(-span, sy, span * 2, 16);
      }
      ctx.restore();
    } else if (theme.fairwayPattern === "tight") {
      for (let sy = 0; sy < hole.height; sy += 22) {
        ctx.fillRect(0, sy, hole.width, 10);
      }
    } else {
      for (let sy = 0; sy < hole.height; sy += 30) {
        ctx.fillRect(0, sy, hole.width, 14);
      }
    }
    ctx.restore();
  }

  // Layer 3b: Walking paths in Ochre bordered by flat #D5C5A3 banks
  for (const poly of hole.pathOb) {
    tracePoly(ctx, poly);
    ctx.strokeStyle = theme.pathBank;
    ctx.lineWidth = 7;
    ctx.lineJoin = "round";
    ctx.stroke();

    ctx.save();
    tracePoly(ctx, poly);
    ctx.fillStyle = theme.pathFill;
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = theme.pathStripe;
    for (let d = -hole.height; d < hole.width + hole.height; d += 18) {
      ctx.beginPath();
      ctx.moveTo(d, 0);
      ctx.lineTo(d + 7, 0);
      ctx.lineTo(d + 7 - hole.height * 0.3, hole.height);
      ctx.lineTo(d - hole.height * 0.3, hole.height);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Layer 4: Mid-ground props (faceted two-tone boulders & a National Park timber cabin in the rough margin)
  const isClearMarginSpot = (pt: Point, minDist: number) => {
    if (Math.hypot(pt.x - hole.tee.x, pt.y - hole.tee.y) < minDist + 24) return false;
    if (Math.hypot(pt.x - hole.basket.x, pt.y - hole.basket.y) < minDist + 32) return false;
    for (const poly of hole.fairways) {
      if (pointInPoly(pt, poly)) return false;
    }
    for (const poly of hole.waterOb) {
      if (pointInPoly(pt, poly)) return false;
    }
    for (const poly of hole.pathOb) {
      if (pointInPoly(pt, poly)) return false;
    }
    for (const t of hole.trees) {
      if (Math.hypot(pt.x - t.x, pt.y - t.y) < t.canopyRadius + minDist) return false;
    }
    return true;
  };

  // Faceted two-tone boulders
  const boulderCandidates: Point[] = [
    { x: 34, y: hole.height * 0.24 },
    { x: hole.width - 36, y: hole.height * 0.3 },
    { x: 38, y: hole.height * 0.72 },
    { x: hole.width - 34, y: hole.height * 0.68 },
    { x: hole.width * 0.18, y: hole.height * 0.5 },
    { x: hole.width * 0.84, y: hole.height * 0.48 },
  ];
  for (let i = 0; i < boulderCandidates.length; i += 1) {
    const bp = boulderCandidates[i];
    if (!isClearMarginSpot(bp, 14)) continue;
    const br = 8 + (i % 3) * 3;
    // Flat offset shadow
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = WPA_SWATCHES.deepPine;
    ctx.beginPath();
    ctx.moveTo(bp.x - br + 3, bp.y + 3);
    ctx.lineTo(bp.x - br * 0.3 + 3, bp.y - br * 0.75 + 3);
    ctx.lineTo(bp.x + br * 0.7 + 3, bp.y - br * 0.45 + 3);
    ctx.lineTo(bp.x + br + 3, bp.y + br * 0.35 + 3);
    ctx.lineTo(bp.x + 3, bp.y + br * 0.7 + 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Sunlit left facet
    ctx.fillStyle = theme.boulderLight;
    ctx.beginPath();
    ctx.moveTo(bp.x - br, bp.y + 1);
    ctx.lineTo(bp.x - br * 0.3, bp.y - br * 0.75);
    ctx.lineTo(bp.x + br * 0.15, bp.y + br * 0.65);
    ctx.closePath();
    ctx.fill();

    // Shadowed right facet
    ctx.fillStyle = theme.boulderDark;
    ctx.beginPath();
    ctx.moveTo(bp.x - br * 0.3, bp.y - br * 0.75);
    ctx.lineTo(bp.x + br * 0.75, bp.y - br * 0.4);
    ctx.lineTo(bp.x + br, bp.y + br * 0.35);
    ctx.lineTo(bp.x + br * 0.15, bp.y + br * 0.65);
    ctx.closePath();
    ctx.fill();
  }

  // Park shelter / timber cabin in clear rough corner (foreground prop with crisp #2B2A24 linework)
  const cabinCandidates: Point[] = [
    { x: hole.width - 36, y: hole.height - 42 },
    { x: 36, y: hole.height - 42 },
    { x: hole.width - 36, y: 42 },
    { x: 36, y: 42 },
  ];
  for (const cp of cabinCandidates) {
    if (!isClearMarginSpot(cp, 18)) continue;
    // Flat offset shadow
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = WPA_SWATCHES.deepPine;
    ctx.fillRect(cp.x - 11 + 3, cp.y - 7 + 3, 22, 16);
    ctx.restore();

    // Cabin roof (two-tone terracotta gable)
    ctx.fillStyle = theme.cabinRoof;
    ctx.fillRect(cp.x - 12, cp.y - 8, 12, 16);
    ctx.fillStyle = WPA_SWATCHES.burntOrange;
    ctx.fillRect(cp.x, cp.y - 8, 12, 16);

    // Ridge line & crisp warm ink outline
    ctx.strokeStyle = WPA_SWATCHES.warmInk;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(cp.x - 12, cp.y - 8, 24, 16);
    ctx.beginPath();
    ctx.moveTo(cp.x, cp.y - 8);
    ctx.lineTo(cp.x, cp.y + 8);
    ctx.stroke();
    break;
  }

  // Layer 6: Simple warm brown border framing the hole map
  const borderWidth = 10;
  ctx.save();
  ctx.strokeStyle = "#6B4A30";
  ctx.lineWidth = borderWidth;
  ctx.strokeRect(borderWidth / 2, borderWidth / 2, hole.width - borderWidth, hole.height - borderWidth);
  ctx.strokeStyle = WPA_SWATCHES.warmInk;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(borderWidth, borderWidth, hole.width - borderWidth * 2, hole.height - borderWidth * 2);
  ctx.restore();

  return off;
}

// Draw outer WPA National Park double-line poster frame with notched/bracketed corners
function drawWpaPosterFrame(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const m = 6;
  const notch = 12;

  ctx.save();
  // Cream outer margin frame
  ctx.strokeStyle = WPA_SWATCHES.cream;
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);

  // Inner dark warm-ink line with notched mid-century corners
  ctx.strokeStyle = WPA_SWATCHES.warmInk;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(m + notch, m);
  ctx.lineTo(w - m - notch, m);
  ctx.lineTo(w - m, m + notch);
  ctx.lineTo(w - m, h - m - notch);
  ctx.lineTo(w - m - notch, h - m);
  ctx.lineTo(m + notch, h - m);
  ctx.lineTo(m, h - m - notch);
  ctx.lineTo(m, m + notch);
  ctx.closePath();
  ctx.stroke();

  // Corner bracket ticks
  const b = 10;
  ctx.strokeStyle = WPA_SWATCHES.cream;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  // Top-left
  ctx.moveTo(m + 2, m + notch + b);
  ctx.lineTo(m + 2, m + notch);
  ctx.lineTo(m + notch, m + 2);
  ctx.lineTo(m + notch + b, m + 2);
  // Top-right
  ctx.moveTo(w - m - notch - b, m + 2);
  ctx.lineTo(w - m - notch, m + 2);
  ctx.lineTo(w - m - 2, m + notch);
  ctx.lineTo(w - m - 2, m + notch + b);
  // Bottom-right
  ctx.moveTo(w - m - 2, h - m - notch - b);
  ctx.lineTo(w - m - 2, h - m - notch);
  ctx.lineTo(w - m - notch, h - m - 2);
  ctx.lineTo(w - m - notch - b, h - m - 2);
  // Bottom-left
  ctx.moveTo(m + notch + b, h - m - 2);
  ctx.lineTo(m + notch, h - m - 2);
  ctx.lineTo(m + 2, h - m - notch);
  ctx.lineTo(m + 2, h - m - notch - b);
  ctx.stroke();
  ctx.restore();
}

export function HoleMap({
  courseId,
  hole,
  discPos,
  currentSurface,
  aimAngleRad,
  preview,
  shotHistory,
  obMarkers,
  animatingThrow,
  reducedMotion,
  ambienceEnabled,
  topInsetPx,
  bottomInsetPx,
  onAimChange,
  onThrowAnimationComplete,
  showFirstThrowHint = false,
}: HoleMapProps) {
  const [legendOpen, setLegendOpen] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const cameraRef = useRef({
    cx: hole.tee.x,
    cy: hole.tee.y - 80,
    targetCx: hole.tee.x,
    targetCy: hole.tee.y - 80,
    zoom: ZOOM_IN_NOTCH,
    targetZoom: ZOOM_IN_NOTCH,
  });

  const [size, setSize] = useState({ w: 800, h: 640 });

  const particlesRef = useRef<Particle[]>([]);
  const shakeRef = useRef({ mag: 0, decay: 0.88 });
  const animStateRef = useRef<{
    active: boolean;
    startedAt: number;
    startedWallAt: number;
    hitStopUntil: number;
    impactTriggered: boolean;
    throwData: ResolvedThrow | null;
  }>({
    active: false,
    startedAt: 0,
    startedWallAt: 0,
    hitStopUntil: 0,
    impactTriggered: false,
    throwData: null,
  });
  const finishTimeoutRef = useRef<number | null>(null);

  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ lastDist: number; lastMidX: number; lastMidY: number } | null>(null);

  const pointerRef = useRef<{
    mode: "none" | "pan" | "aim" | "pinch";
    pointerId: number | null;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    hasDragged: boolean;
    aimRad: number;
  }>({
    mode: "none",
    pointerId: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    hasDragged: false,
    aimRad: aimAngleRad,
  });

  // Vertical center of the unobstructed map area (between floating top HUD and docked bottom cards)
  const safeCenterY = useCallback(
    (h: number) => {
      const safeTop = Math.min(h * 0.25, topInsetPx);
      const safeBottom = Math.min(h * 0.45, bottomInsetPx);
      return safeTop + (h - safeTop - safeBottom) / 2;
    },
    [topInsetPx, bottomInsetPx],
  );

  // Default zoom renders one zoom notch larger than full-hole fit for crisp detail while staying navigable
  const fitZoomForHole = useCallback(
    (w: number, h: number) => {
      const safeW = Math.max(200, w - 48);
      const safeH = Math.max(180, h - topInsetPx - bottomInsetPx - 28);
      const fitW = safeW / Math.max(200, hole.width + 32);
      const fitH = safeH / Math.max(240, hole.height + 36);
      return Math.max(0.5, Math.min(1.85, Math.min(fitW, fitH) * ZOOM_IN_NOTCH));
    },
    [hole.width, hole.height, topInsetPx, bottomInsetPx],
  );

  // Clamp camera so the hole fills the screen cleanly while allowing full vertical scroll from tee to pin
  const clampCamera = useCallback(
    (cx: number, cy: number, zoom: number, w: number) => {
      const halfViewW = w / (2 * zoom);
      const minCx = halfViewW >= hole.width / 2 ? hole.width / 2 : halfViewW - 24;
      const maxCx = halfViewW >= hole.width / 2 ? hole.width / 2 : hole.width - halfViewW + 24;
      const clampedCx = Math.max(minCx, Math.min(maxCx, cx));
      const clampedCy = Math.max(-24, Math.min(hole.height + 24, cy));
      return { cx: clampedCx, cy: clampedCy };
    },
    [hole.width, hole.height],
  );

  // Observe full-screen container resize
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(240, Math.floor(entry.contentRect.width));
        const h = Math.max(240, Math.floor(entry.contentRect.height));
        setSize({ w, h });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const previewSignature = preview
    ? `${Math.round(preview.spreadAlongFt)}:${Math.round(preview.spreadCrossFt)}:${preview.flightPoints.length}:${preview.rollPoints.length}:${preview.isPuttLine ? 1 : 0}:${Math.round(Math.hypot(preview.expectedLanding.x - discPos.x, preview.expectedLanding.y - discPos.y))}`
    : "none";

  const frameShotOrHole = useCallback(
    (w: number, h: number, currentPreview: ShotPreview | null) => {
      const safeW = Math.max(200, w - 56);
      const safeH = Math.max(180, h - topInsetPx - bottomInsetPx - 32);
      const holeZoom = fitZoomForHole(w, h);

      if (currentPreview && currentPreview.flightPoints.length > 0) {
        const pad = Math.max(36, Math.max(currentPreview.spreadAlongFt, currentPreview.spreadCrossFt) + 20);
        let minX = discPos.x - 24;
        let maxX = discPos.x + 24;
        let minY = discPos.y - 24;
        let maxY = discPos.y + 24;

        for (const p of currentPreview.flightPoints) {
          if (p.x - pad < minX) minX = p.x - pad;
          if (p.x + pad > maxX) maxX = p.x + pad;
          if (p.y - pad < minY) minY = p.y - pad;
          if (p.y + pad > maxY) maxY = p.y + pad;
        }
        for (const p of currentPreview.rollPoints) {
          if (p.x - pad < minX) minX = p.x - pad;
          if (p.x + pad > maxX) maxX = p.x + pad;
          if (p.y - pad < minY) minY = p.y - pad;
          if (p.y + pad > maxY) maxY = p.y + pad;
        }
        if (currentPreview.slidePoints) {
          for (const p of currentPreview.slidePoints) {
            if (p.x - pad < minX) minX = p.x - pad;
            if (p.x + pad > maxX) maxX = p.x + pad;
            if (p.y - pad < minY) minY = p.y - pad;
            if (p.y + pad > maxY) maxY = p.y + pad;
          }
        }

        const spanX = Math.max(140, maxX - minX);
        const spanY = Math.max(160, maxY - minY);
        const throwZoom = Math.min(safeW / spanX, safeH / spanY) * ZOOM_IN_NOTCH;
        // Frame the throw one zoom notch larger by default while keeping comfortable overview bounds
        const targetZoom = Math.max(0.55, Math.min(Math.max(holeZoom, 1.05 * ZOOM_IN_NOTCH), throwZoom));
        const desiredCx = (minX + maxX) / 2;
        const desiredCy = (minY + maxY) / 2;
        const clamped = clampCamera(desiredCx, desiredCy, targetZoom, w);
        return { cx: clamped.cx, cy: clamped.cy, zoom: targetZoom };
      }

      const desiredCx = hole.width / 2;
      const desiredCy = hole.height / 2;
      const clamped = clampCamera(desiredCx, desiredCy, holeZoom, w);
      return { cx: clamped.cx, cy: clamped.cy, zoom: holeZoom };
    },
    [discPos.x, discPos.y, fitZoomForHole, clampCamera, hole.width, hole.height, topInsetPx, bottomInsetPx],
  );

  // Auto-frame camera on the hole or the full throw when hole/disc/selected card changes
  const previewRef = useRef<ShotPreview | null>(preview);
  useEffect(() => {
    previewRef.current = preview;
  }, [preview]);

  useEffect(() => {
    const cam = cameraRef.current;
    const framed = frameShotOrHole(size.w, size.h, previewRef.current);
    cam.targetCx = framed.cx;
    cam.targetCy = framed.cy;
    cam.targetZoom = framed.zoom;
    if (reducedMotion) {
      cam.cx = cam.targetCx;
      cam.cy = cam.targetCy;
      cam.zoom = cam.targetZoom;
    }
  }, [
    hole.number,
    currentSurface,
    discPos.x,
    discPos.y,
    previewSignature,
    frameShotOrHole,
    size.w,
    size.h,
    reducedMotion,
  ]);

  const spawnBurst = useCallback((pt: Point, color: string, count: number, speed = 2.6) => {
    const list = particlesRef.current;
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const sp = speed * (0.45 + Math.random() * 0.85);
      list.push({
        x: pt.x,
        y: pt.y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0,
        maxLife: 24 + Math.random() * 18,
        size: 2.5 + Math.random() * 3,
        color,
      });
    }
  }, []);

  const skipFlight = useCallback(() => {
    const anim = animStateRef.current;
    if (!anim.active || !anim.throwData) return;
    if (performance.now() - anim.startedWallAt < 80) return;

    if (finishTimeoutRef.current !== null) {
      window.clearTimeout(finishTimeoutRef.current);
      finishTimeoutRef.current = null;
    }
    const landing = anim.throwData.nextDiscPos;
    anim.active = false;
    anim.impactTriggered = true;
    anim.throwData = null;
    const cam = cameraRef.current;
    const clamped = clampCamera(landing.x, landing.y, cam.targetZoom, size.w);
    cam.targetCx = clamped.cx;
    cam.targetCy = clamped.cy;
    onThrowAnimationComplete();
  }, [clampCamera, onThrowAnimationComplete, size.w]);

  // Allow any keypress during an active disc flight to skip directly to the resolved landing
  useEffect(() => {
    if (!animatingThrow) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (!animStateRef.current.active) return;
      if (performance.now() - animStateRef.current.startedWallAt < 80) return;
      e.preventDefault();
      skipFlight();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [animatingThrow, skipFlight]);

  useEffect(() => {
    if (finishTimeoutRef.current !== null) {
      window.clearTimeout(finishTimeoutRef.current);
      finishTimeoutRef.current = null;
    }
    if (!animatingThrow) {
      animStateRef.current.active = false;
      animStateRef.current.throwData = null;
      return;
    }
    if (reducedMotion) {
      onThrowAnimationComplete();
      return;
    }
    animStateRef.current = {
      active: true,
      startedAt: 0,
      startedWallAt: performance.now(),
      hitStopUntil: 0,
      impactTriggered: false,
      throwData: animatingThrow,
    };
  }, [animatingThrow, reducedMotion, onThrowAnimationComplete]);

  const worldToScreen = useCallback(
    (wx: number, wy: number): Point => {
      const cam = cameraRef.current;
      const cyScreen = safeCenterY(size.h);
      return {
        x: (wx - cam.cx) * cam.zoom + size.w / 2,
        y: (wy - cam.cy) * cam.zoom + cyScreen,
      };
    },
    [size.w, size.h, safeCenterY],
  );

  const getAimHandleWorld = useCallback((): Point => {
    const handleDist = 66;
    return {
      x: discPos.x + Math.cos(aimAngleRad) * handleDist,
      y: discPos.y + Math.sin(aimAngleRad) * handleDist,
    };
  }, [discPos.x, discPos.y, aimAngleRad]);

  // Main render loop
  useEffect(() => {
    let rafId = 0;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(size.w * dpr);
    canvas.height = Math.floor(size.h * dpr);

    // Offscreen-cached static terrain & tiled matte paper grain (pre-rendered once per hole/theme/resize for 60fps)
    const theme = getCourseMapTheme(courseId);
    const staticTerrainCanvas = buildStaticTerrainCanvas(hole, theme);
    const paperGrainPattern = createPaperGrainPattern(ctx);

    const render = (now: number) => {
      const cam = cameraRef.current;
      const cyScreen = safeCenterY(size.h);

      const lerpFactor = reducedMotion ? 1 : 0.14;
      cam.cx += (cam.targetCx - cam.cx) * lerpFactor;
      cam.cy += (cam.targetCy - cam.cy) * lerpFactor;
      cam.zoom += (cam.targetZoom - cam.zoom) * lerpFactor;

      let liveDiscPos: Point = discPos;
      let liveTrail: Point[] = [];
      let discLift = 0;
      const anim = animStateRef.current;

      if (anim.active && anim.throwData) {
        const td = anim.throwData;
        const slidePts = td.slidePoints ?? [];
        const fullPath = [...td.flightPoints, ...td.rollPoints, ...slidePts];
        const durationMs = Math.min(
          1500,
          Math.max(520, 420 + td.distanceTraveledFt * 2.5 + slidePts.length * 14),
        );

        if (anim.startedAt === 0) {
          anim.startedAt = now;
        }
        if (now < anim.hitStopUntil) {
          const endIdx = fullPath.length - 1;
          liveDiscPos = fullPath[endIdx];
          liveTrail = fullPath;
          discLift = 0;
        } else {
          const elapsed = Math.max(0, now - anim.startedAt);
          const rawT = Math.max(0, Math.min(1, elapsed / durationMs));
          const easedT = Math.max(0, Math.min(1, 1 - Math.pow(1 - rawT, 2.5)));
          const sampled = samplePathByArcLength(fullPath, easedT);
          liveDiscPos = sampled.pos;
          liveTrail = sampled.trail;

          // Subtle mid-air elevation arc during flight (settles to 0 on landing/roll/ice slide)
          const flightShare =
            td.rollPoints.length > 0 || slidePts.length > 0
              ? td.flightPoints.length / Math.max(1, fullPath.length)
              : 1;
          if (easedT < flightShare && flightShare > 0) {
            const airT = easedT / flightShare;
            discLift = Math.sin(airT * Math.PI);
          }

          cam.targetCx = liveDiscPos.x;
          cam.targetCy = liveDiscPos.y;

          if (rawT >= 1 && !anim.impactTriggered) {
            anim.impactTriggered = true;
            if (td.outcome === "chains") {
              shakeRef.current.mag = 5.5;
              anim.hitStopUntil = now + 50;
              spawnBurst(td.landingPoint, "#facc15", 22, 3.4);
              spawnBurst(td.landingPoint, "#22c55e", 10, 2.2);
            } else if (td.outcome === "tree_hit") {
              shakeRef.current.mag = 6;
              anim.hitStopUntil = now + 45;
              spawnBurst(td.treeHitSpot ?? td.landingPoint, "#65a30d", 14, 2.8);
              spawnBurst(td.treeHitSpot ?? td.landingPoint, "#78350f", 8, 2.2);
            } else if (td.outcome === "water_ob") {
              shakeRef.current.mag = 4.5;
              spawnBurst(td.landingPoint, "#38bdf8", 18, 3.0);
              spawnBurst(td.landingPoint, "#ffffff", 8, 2.0);
            } else if (td.outcome === "path_ob") {
              shakeRef.current.mag = 3.5;
              spawnBurst(td.landingPoint, "#f43f5e", 12, 2.4);
            } else {
              spawnBurst(td.landingPoint, td.outcome === "fairway" ? "#86efac" : "#fde047", 8, 1.8);
            }
            finishTimeoutRef.current = window.setTimeout(() => {
              finishTimeoutRef.current = null;
              animStateRef.current.active = false;
              onThrowAnimationComplete();
            }, td.outcome === "chains" || td.outcome === "tree_hit" ? 180 : 100);
          }
        }
      }

      let shakeX = 0;
      let shakeY = 0;
      if (!reducedMotion && shakeRef.current.mag > 0.2) {
        shakeX = (Math.random() * 2 - 1) * shakeRef.current.mag;
        shakeY = (Math.random() * 2 - 1) * shakeRef.current.mag;
        shakeRef.current.mag *= shakeRef.current.decay;
      } else {
        shakeRef.current.mag = 0;
      }

      // Purely decorative background ambience: disabled whenever reduced-motion or in-app ambience is off
      const animateAmbience = !reducedMotion && ambienceEnabled;
      const ambTime = animateAmbience ? now * 0.001 : 0;
      const dashCrawl = reducedMotion ? 0 : -(now * 0.022);

      ctx.save();
      ctx.scale(dpr, dpr);

      // Edge-to-edge Deep Pine silkscreen backdrop
      ctx.fillStyle = theme.backdrop;
      ctx.fillRect(0, 0, size.w, size.h);

      // Apply camera transform centered in safe unobstructed region
      ctx.translate(size.w / 2 + shakeX, cyScreen + shakeY);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.cx, -cam.cy);

      // 1-4. Blit pre-rendered static terrain offscreen cache (meadow, contours, fairways, sand-banked water/paths, boulders, cabin, outer pine vignette)
      ctx.drawImage(staticTerrainCanvas, 0, 0, hole.width, hole.height);

      // Animated seamless silkscreen water highlights & parchment OB badges
      for (const poly of hole.waterOb) {
        const c = polyCentroid(poly);
        const overlappingFairways = hole.fairways.filter((fw) => polysOverlap(fw, poly));
        ctx.save();
        tracePoly(ctx, poly);
        ctx.clip();
        // Exclude any island fairways from water highlight strokes so land around the basket stays dry
        if (overlappingFairways.length > 0) {
          ctx.beginPath();
          ctx.rect(0, 0, hole.width, hole.height);
          for (const fw of overlappingFairways) {
            if (fw.length === 0) continue;
            ctx.moveTo(fw[0].x, fw[0].y);
            for (let i = 1; i < fw.length; i += 1) ctx.lineTo(fw[i].x, fw[i].y);
            ctx.closePath();
          }
          ctx.clip("evenodd");
        }
        ctx.strokeStyle = theme.waterHighlight;

        if (theme.waterPattern === "ripples") {
          const ringStep = 22;
          const ringOffset = animateAmbience ? (ambTime * 8) % ringStep : 0;
          ctx.lineWidth = 1.6;
          for (let r = ringOffset; r <= 210; r += ringStep) {
            if (r < 2) continue;
            ctx.globalAlpha = Math.min(0.85, r / ringStep);
            ctx.beginPath();
            ctx.ellipse(c.x, c.y, r, r * 0.65, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        } else if (theme.waterPattern === "current") {
          ctx.lineWidth = 1.8;
          for (let wy = 8; wy < hole.height; wy += 16) {
            ctx.beginPath();
            for (let wx = -16; wx <= hole.width + 16; wx += 14) {
              const offset = Math.sin(wx * 0.052 - ambTime * 1.65 + wy * 0.07) * 3.0;
              if (wx === -16) ctx.moveTo(wx, wy + offset);
              else ctx.lineTo(wx, wy + offset);
            }
            ctx.stroke();
          }
        } else if (theme.waterPattern === "waves") {
          const waveStep = 32;
          const waveShift = animateAmbience ? (ambTime * 11) % waveStep : 0;
          ctx.lineWidth = 2;
          for (let wy = 10; wy < hole.height; wy += 20) {
            const rowStagger = (wy % 40) * 0.4;
            const bobY = animateAmbience ? Math.sin(ambTime * 1.5 + wy * 0.12) * 1.1 : 0;
            for (let wx = -waveStep * 2; wx < hole.width + waveStep * 2; wx += waveStep) {
              const sx = wx + rowStagger + waveShift;
              ctx.beginPath();
              ctx.arc(sx, wy + bobY, 7, Math.PI * 1.15, Math.PI * 1.85);
              ctx.stroke();
            }
          }
        } else if (theme.waterPattern === "glacial") {
          const glacialStep = 26;
          const glacialShift = animateAmbience ? (ambTime * 5.5) % glacialStep : 0;
          ctx.lineWidth = 1.5;
          for (let d = -hole.height - glacialStep; d < hole.width + hole.height + glacialStep; d += glacialStep) {
            ctx.beginPath();
            ctx.moveTo(d + glacialShift, 0);
            ctx.lineTo(d + glacialShift + hole.height * 0.55, hole.height);
            ctx.stroke();
          }
        } else if (theme.waterPattern === "shimmer") {
          const shimmerStep = 30;
          const shimmerShift = animateAmbience ? (ambTime * 9.5) % shimmerStep : 0;
          ctx.lineWidth = 2;
          for (let wy = 10; wy < hole.height; wy += 18) {
            const rowOffset = wy % 14;
            for (let wx = -shimmerStep; wx < hole.width + shimmerStep; wx += shimmerStep) {
              const sx = wx + rowOffset + shimmerShift;
              ctx.beginPath();
              ctx.moveTo(sx, wy);
              ctx.lineTo(sx + 12, wy);
              ctx.stroke();
            }
          }
        } else {
          const diagStep = 18;
          const diagShift = animateAmbience ? (ambTime * 8.5) % diagStep : 0;
          ctx.lineWidth = 1.8;
          for (let d = -hole.height - diagStep; d < hole.width + hole.height + diagStep; d += diagStep) {
            ctx.beginPath();
            ctx.moveTo(d + diagShift, 0);
            ctx.lineTo(d + diagShift + hole.height, hole.height);
            ctx.stroke();
          }
        }
        ctx.restore();

        // Keep the water OB badge in open water if an island green occupies the water centroid
        let labelPos = c;
        const collidesWithLand = (pt: Point) =>
          overlappingFairways.some((fw) => pointInPoly(pt, fw)) ||
          Math.hypot(pt.x - hole.basket.x, pt.y - hole.basket.y) < 46;
        if (collidesWithLand(labelPos)) {
          const xs = poly.map((p) => p.x);
          const ys = poly.map((p) => p.y);
          const minX = Math.min(...xs);
          const maxX = Math.max(...xs);
          const minY = Math.min(...ys);
          const maxY = Math.max(...ys);
          const candidates: Point[] = [
            { x: c.x, y: maxY - 26 },
            { x: minX + 54, y: c.y },
            { x: maxX - 54, y: c.y },
            { x: c.x, y: minY + 26 },
          ];
          const openSpot = candidates.find((pt) => pointInPoly(pt, poly) && !collidesWithLand(pt));
          if (openSpot) labelPos = openSpot;
        }
        drawWpaTag(ctx, theme.waterLabel, labelPos.x, labelPos.y, WPA_SWATCHES.cream, WPA_SWATCHES.warmInk);
      }

      // Path OB parchment badges
      for (const poly of hole.pathOb) {
        const c = polyCentroid(poly);
        drawWpaTag(ctx, "PATH · OB", c.x, c.y, WPA_SWATCHES.cream, WPA_SWATCHES.burntOrange);
      }

      // 4c. Snow Course Hatched Ice Zones (distinguished by diagonal hatch pattern, crisp border & label)
      if (hole.iceZones && hole.iceZones.length > 0) {
        for (const ice of hole.iceZones) {
          ctx.save();
          tracePoly(ctx, ice);
          ctx.fillStyle = "rgba(186, 229, 245, 0.82)";
          ctx.fill();
          ctx.clip();

          // Distinct diagonal hatch lines so ice is clear by shape & pattern as well as color
          ctx.strokeStyle = "rgba(38, 102, 128, 0.36)";
          ctx.lineWidth = 1.4;
          for (let d = -hole.height; d < hole.width + hole.height; d += 12) {
            ctx.beginPath();
            ctx.moveTo(d, 0);
            ctx.lineTo(d + hole.height, hole.height);
            ctx.stroke();
          }
          ctx.strokeStyle = "rgba(255, 255, 255, 0.6)";
          ctx.lineWidth = 1.1;
          for (let d = -hole.height; d < hole.width + hole.height; d += 22) {
            ctx.beginPath();
            ctx.moveTo(d + hole.height, 0);
            ctx.lineTo(d, hole.height);
            ctx.stroke();
          }
          ctx.restore();

          // Crisp frosted border
          ctx.save();
          tracePoly(ctx, ice);
          ctx.strokeStyle = "#2A6B84";
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.restore();

          const c = polyCentroid(ice);
          drawWpaTag(ctx, "ICE · SLIDE", c.x, c.y, "#E6F6FC", "#153644");
        }
      }

      // 4d. Mountain Continuous Elevation Gradient Arrows & Slope Reading
      if (hole.elevation && hole.elevation.gradePct > 0) {
        const downRad = (hole.elevation.downhillDeg * Math.PI) / 180;
        const dx = Math.cos(downRad);
        const dy = Math.sin(downRad);
        const arrowSpacing = 128;

        ctx.save();
        for (let gx = 84; gx <= hole.width - 84; gx += arrowSpacing) {
          for (let gy = 90; gy <= hole.height - 90; gy += arrowSpacing) {
            // Draw crisp downhill chevron pair
            ctx.save();
            ctx.translate(gx, gy);
            ctx.rotate(downRad);

            ctx.strokeStyle = "rgba(244, 239, 225, 0.85)";
            ctx.lineWidth = 3.6;
            ctx.lineCap = "round";
            ctx.lineJoin = "round";
            for (const offset of [-6, 5]) {
              ctx.beginPath();
              ctx.moveTo(offset - 6, -7);
              ctx.lineTo(offset + 2, 0);
              ctx.lineTo(offset - 6, 7);
              ctx.stroke();
            }

            ctx.strokeStyle = WPA_SWATCHES.burntOrange;
            ctx.lineWidth = 2;
            for (const offset of [-6, 5]) {
              ctx.beginPath();
              ctx.moveTo(offset - 6, -7);
              ctx.lineTo(offset + 2, 0);
              ctx.lineTo(offset - 6, 7);
              ctx.stroke();
            }
            ctx.restore();
          }
        }
        ctx.restore();

        // Slope banner near tee/mid-hole so gradient is immediately readable
        const slopeBadgeX = Math.max(88, Math.min(hole.width - 88, hole.tee.x + dx * 44));
        const slopeBadgeY = Math.max(60, Math.min(hole.height - 40, hole.tee.y - 36 + dy * 12));
        drawWpaTag(
          ctx,
          `SLOPE: ${hole.elevation.label.toUpperCase()}`,
          slopeBadgeX,
          slopeBadgeY,
          "#F6E9BE",
          WPA_SWATCHES.warmInk,
        );
      }

      // 4e. Forked Fairway Route Labels (highlighted when current aim targets that route)
      if (hole.forkLabels && hole.forkLabels.length > 0) {
        for (const fork of hole.forkLabels) {
          const isAimed = preview?.aimedRouteLabel === fork.label;
          drawWpaTag(
            ctx,
            isAimed ? `▸ ${fork.label}` : fork.label,
            fork.pos.x,
            fork.pos.y,
            isAimed ? WPA_SWATCHES.ochre : WPA_SWATCHES.cream,
            WPA_SWATCHES.warmInk,
          );
        }
      }

      // 5. Mid-ground Trees (stacked rounded-triangle pines & scalloped-oval deciduous trees,
      //    two-tone sunlit left / shadowed right, flat ~20% offset shadows, slow low-amplitude sine-wave sway)
      for (const tree of hole.trees) {
        const treeSeed = tree.x * 0.071 + tree.y * 0.053;
        const swayX = animateAmbience ? Math.sin(ambTime * 0.95 + treeSeed) * 1.5 : 0;
        const swayRot = animateAmbience ? Math.sin(ambTime * 0.8 + treeSeed * 1.2) * 0.035 : 0;

        ctx.save();
        ctx.translate(tree.x + swayX, tree.y);
        ctx.rotate(swayRot);

        const treeSeedInt = Math.round(tree.x + tree.y);
        if (tree.kind === "pine") {
          drawWpaPine(ctx, 0, 0, tree.canopyRadius, theme.pineSunlit, theme.pineShadow, true);
        } else if (tree.kind === "birch") {
          drawWpaBirch(ctx, 0, 0, tree.canopyRadius, treeSeedInt);
        } else if (tree.kind === "maple") {
          drawWpaMaple(ctx, 0, 0, tree.canopyRadius, treeSeedInt);
        } else if (tree.kind === "cypress") {
          drawWpaCypress(ctx, 0, 0, tree.canopyRadius);
        } else if (tree.kind === "willow") {
          drawWpaWillow(ctx, 0, 0, tree.canopyRadius, treeSeedInt);
        } else {
          drawWpaDeciduous(
            ctx,
            0,
            0,
            tree.canopyRadius,
            theme.oakSunlit,
            theme.oakShadow,
            treeSeedInt,
          );
        }
        ctx.restore();

        // Subtle anchored trunk dot (pale bark ring for birch)
        ctx.beginPath();
        ctx.arc(tree.x, tree.y, tree.trunkRadius * 0.6, 0, Math.PI * 2);
        ctx.fillStyle = tree.kind === "birch" ? WPA_SWATCHES.cream : theme.trunkFill;
        ctx.fill();
        if (tree.kind === "birch") {
          ctx.strokeStyle = WPA_SWATCHES.warmInk;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      // 6. Interactive Layer (Highest contrast, crisp 1.5px-2.5px #2B2A24 linework)
      // 6a. Terracotta Tee Pad with flat offset shadow
      ctx.fillStyle = WPA_SWATCHES.deepPine;
      ctx.beginPath();
      ctx.roundRect(hole.tee.x - 14 + 2, hole.tee.y - 7 + 2, 28, 14, 3);
      ctx.fill();

      ctx.fillStyle = WPA_SWATCHES.terracotta;
      ctx.strokeStyle = WPA_SWATCHES.warmInk;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(hole.tee.x - 14, hole.tee.y - 7, 28, 14, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = WPA_SWATCHES.cream;
      ctx.font = "700 8px 'Barlow Condensed', 'Work Sans', ui-sans-serif, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("TEE", hole.tee.x, hole.tee.y + 3);

      // 6b. Previous shot history trails (parchment dashed)
      for (const trail of shotHistory) {
        if (trail.length < 2) continue;
        ctx.beginPath();
        ctx.moveTo(trail[0].x, trail[0].y);
        for (let i = 1; i < trail.length; i += 1) {
          ctx.lineTo(trail[i].x, trail[i].y);
        }
        ctx.strokeStyle = "rgba(244, 239, 225, 0.55)";
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 6c. OB penalty markers (terracotta diamond with crisp #2B2A24 stroke)
      for (const ob of obMarkers) {
        ctx.save();
        ctx.translate(ob.x, ob.y);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = WPA_SWATCHES.deepPine;
        ctx.fillRect(-7 + 2, -7 + 2, 14, 14);
        ctx.fillStyle = WPA_SWATCHES.burntOrange;
        ctx.strokeStyle = WPA_SWATCHES.warmInk;
        ctx.lineWidth = 2;
        ctx.fillRect(-7, -7, 14, 14);
        ctx.strokeRect(-7, -7, 14, 14);
        ctx.restore();

        ctx.fillStyle = WPA_SWATCHES.cream;
        ctx.font = "800 8px 'Work Sans', ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("OB", ob.x, ob.y + 3);
      }

      // 6d. Crisp Basket with flat drop shadow & subtle 1.5px silkscreen misregistration accent
      ctx.beginPath();
      ctx.arc(hole.basket.x, hole.basket.y, 33, 0, Math.PI * 2);
      ctx.strokeStyle = preview?.isPuttLine
        ? WPA_SWATCHES.ochre
        : "rgba(244, 239, 225, 0.52)";
      ctx.lineWidth = preview?.isPuttLine ? 2.4 : 1.4;
      ctx.setLineDash([6, 5]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Flat offset drop shadow
      ctx.beginPath();
      ctx.arc(hole.basket.x + 2.5, hole.basket.y + 2.5, 9.5, 0, Math.PI * 2);
      ctx.fillStyle = WPA_SWATCHES.deepPine;
      ctx.fill();

      // Subtle 1.5px vintage screen-print highlight misregistration
      ctx.beginPath();
      ctx.arc(hole.basket.x - 1.5, hole.basket.y - 1.5, 8.5, 0, Math.PI * 2);
      ctx.fillStyle = WPA_SWATCHES.ochre;
      ctx.fill();

      // Foreground crisp basket
      ctx.beginPath();
      ctx.arc(hole.basket.x, hole.basket.y, 9, 0, Math.PI * 2);
      ctx.fillStyle = WPA_SWATCHES.terracotta;
      ctx.fill();
      ctx.strokeStyle = WPA_SWATCHES.warmInk;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(hole.basket.x, hole.basket.y, 3.8, 0, Math.PI * 2);
      ctx.fillStyle = WPA_SWATCHES.cream;
      ctx.fill();

      drawWpaTag(ctx, "PIN", hole.basket.x, hole.basket.y - 19, WPA_SWATCHES.cream, WPA_SWATCHES.warmInk);

      // 6e. Live Shot Preview (cream/gold dashed flight path with animated lineDashOffset crawling)
      if (preview && !anim.active) {
        const isObPreview =
          preview.expectedSurface === "water_ob" || preview.expectedSurface === "path_ob";
        const envFill = preview.isPuttLine
          ? "rgba(216, 162, 74, 0.28)"
          : isObPreview
            ? "rgba(178, 76, 43, 0.28)"
            : "rgba(244, 239, 225, 0.24)";
        const envStroke = preview.isPuttLine
          ? WPA_SWATCHES.ochre
          : isObPreview
            ? WPA_SWATCHES.burntOrange
            : WPA_SWATCHES.cream;

        ctx.save();
        ctx.translate(preview.expectedLanding.x, preview.expectedLanding.y);
        ctx.rotate(preview.spreadAngleRad);
        ctx.beginPath();
        ctx.ellipse(0, 0, preview.spreadAlongFt, preview.spreadCrossFt, 0, 0, Math.PI * 2);
        ctx.fillStyle = envFill;
        ctx.fill();
        ctx.strokeStyle = envStroke;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        if (preview.flightPoints.length > 1) {
          ctx.beginPath();
          ctx.moveTo(preview.flightPoints[0].x, preview.flightPoints[0].y);
          for (let i = 1; i < preview.flightPoints.length; i += 1) {
            ctx.lineTo(preview.flightPoints[i].x, preview.flightPoints[i].y);
          }
          // Solid ink under-stroke for high contrast + crawling cream/ochre dashed flight path
          ctx.strokeStyle = WPA_SWATCHES.warmInk;
          ctx.lineWidth = 4.5;
          ctx.setLineDash([8, 6]);
          ctx.lineDashOffset = dashCrawl;
          ctx.stroke();

          ctx.strokeStyle = preview.treeWarning
            ? WPA_SWATCHES.terracotta
            : preview.isPuttLine
              ? WPA_SWATCHES.ochre
              : WPA_SWATCHES.cream;
          ctx.lineWidth = 2.6;
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.lineDashOffset = 0;
        }

        if (preview.rollPoints.length > 0) {
          const td = preview.flightPoints[preview.flightPoints.length - 1];
          ctx.beginPath();
          ctx.moveTo(td.x, td.y);
          for (const rp of preview.rollPoints) {
            ctx.lineTo(rp.x, rp.y);
          }
          ctx.strokeStyle = WPA_SWATCHES.ochre;
          ctx.lineWidth = 2.4;
          ctx.setLineDash([3, 3]);
          ctx.lineDashOffset = dashCrawl * 0.7;
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.lineDashOffset = 0;
        }

        // Projected Snow ice-slide extension curving beyond touchdown
        if (preview.slidePoints && preview.slidePoints.length > 0) {
          const slideStart =
            preview.rollPoints.length > 0
              ? preview.rollPoints[preview.rollPoints.length - 1]
              : preview.flightPoints[preview.flightPoints.length - 1];
          // Mark touchdown spot before slide begins
          ctx.beginPath();
          ctx.arc(slideStart.x, slideStart.y, 3.8, 0, Math.PI * 2);
          ctx.fillStyle = "#E6F6FC";
          ctx.fill();
          ctx.strokeStyle = "#153644";
          ctx.lineWidth = 1.6;
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(slideStart.x, slideStart.y);
          for (const sp of preview.slidePoints) {
            ctx.lineTo(sp.x, sp.y);
          }
          ctx.strokeStyle = "#153644";
          ctx.lineWidth = 4.6;
          ctx.setLineDash([6, 5]);
          ctx.lineDashOffset = dashCrawl * 1.1;
          ctx.stroke();

          ctx.strokeStyle = "#7CE3FF";
          ctx.lineWidth = 2.6;
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.lineDashOffset = 0;
        }

        ctx.beginPath();
        ctx.arc(preview.expectedLanding.x, preview.expectedLanding.y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = envStroke;
        ctx.fill();
        ctx.strokeStyle = WPA_SWATCHES.warmInk;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        const baseTag = preview.isPuttLine
          ? `PUTT ~${preview.puttChancePct}%`
          : preview.treeWarning
            ? "TREE RISK"
            : preview.willSlideOnIce
              ? `ICE SLIDE · ${SURFACE_BADGE[preview.expectedSurface].label}`
              : SURFACE_BADGE[preview.expectedSurface].label;
        const tagText = preview.aimedRouteLabel ? `${baseTag} · ${preview.aimedRouteLabel}` : baseTag;
        drawWpaTag(
          ctx,
          tagText,
          preview.expectedLanding.x,
          preview.expectedLanding.y - preview.spreadCrossFt - 14,
          preview.isPuttLine
            ? WPA_SWATCHES.ochre
            : isObPreview || preview.treeWarning
              ? WPA_SWATCHES.burntOrange
              : preview.willSlideOnIce
                ? "#CFEAF4"
                : WPA_SWATCHES.cream,
          isObPreview || preview.treeWarning ? WPA_SWATCHES.cream : WPA_SWATCHES.warmInk,
        );
        if (preview.slopeLabel) {
          drawWpaTag(
            ctx,
            preview.slopeLabel.toUpperCase(),
            preview.expectedLanding.x,
            preview.expectedLanding.y - preview.spreadCrossFt - 32,
            "#F6E9BE",
            WPA_SWATCHES.warmInk,
          );
        }
      }

      // 6f. Draggable Aim Handle (flat offset shadow + crisp #2B2A24 border)
      if (!anim.active) {
        const handle = getAimHandleWorld();
        ctx.beginPath();
        ctx.moveTo(discPos.x, discPos.y);
        ctx.lineTo(handle.x, handle.y);
        ctx.strokeStyle = WPA_SWATCHES.warmInk;
        ctx.lineWidth = 3.5;
        ctx.stroke();
        ctx.strokeStyle = WPA_SWATCHES.cream;
        ctx.lineWidth = 1.8;
        ctx.stroke();

        ctx.save();
        ctx.translate(handle.x, handle.y);
        ctx.rotate(aimAngleRad);

        // Flat offset shadow
        ctx.beginPath();
        ctx.arc(2, 2, 12, 0, Math.PI * 2);
        ctx.fillStyle = WPA_SWATCHES.deepPine;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fillStyle = showFirstThrowHint ? WPA_SWATCHES.terracotta : WPA_SWATCHES.ochre;
        ctx.fill();
        ctx.strokeStyle = WPA_SWATCHES.warmInk;
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(-3, -4);
        ctx.lineTo(4, 0);
        ctx.lineTo(-3, 4);
        ctx.strokeStyle = showFirstThrowHint ? WPA_SWATCHES.cream : WPA_SWATCHES.warmInk;
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.restore();
      }

      // 6g. Active flight trail (crawling ochre/cream silkscreen ribbon)
      if (liveTrail.length > 1) {
        ctx.beginPath();
        ctx.moveTo(liveTrail[0].x, liveTrail[0].y);
        for (let i = 1; i < liveTrail.length; i += 1) {
          ctx.lineTo(liveTrail[i].x, liveTrail[i].y);
        }
        ctx.strokeStyle = WPA_SWATCHES.warmInk;
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.strokeStyle = WPA_SWATCHES.ochre;
        ctx.lineWidth = 3;
        ctx.setLineDash([7, 4]);
        ctx.lineDashOffset = dashCrawl * 1.4;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineDashOffset = 0;
      }

      // 6h. Player's Disc (terracotta with crisp #2B2A24 border & flat offset shadow)
      if (discLift > 0.04) {
        ctx.beginPath();
        ctx.ellipse(
          liveDiscPos.x + discLift * 4,
          liveDiscPos.y + discLift * 9,
          6.5 + discLift * 1.5,
          4.5 + discLift * 0.8,
          0,
          0,
          Math.PI * 2,
        );
        ctx.fillStyle = "rgba(31, 53, 43, 0.25)";
        ctx.fill();
      }

      const discVisualY = liveDiscPos.y - discLift * 7;
      const discScale = 1 + discLift * 0.22;

      ctx.beginPath();
      ctx.arc(liveDiscPos.x + 2, discVisualY + 2, 6.8 * discScale, 0, Math.PI * 2);
      ctx.fillStyle = WPA_SWATCHES.deepPine;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(liveDiscPos.x, discVisualY, 6.8 * discScale, 0, Math.PI * 2);
      ctx.fillStyle = WPA_SWATCHES.terracotta;
      ctx.fill();
      ctx.strokeStyle = WPA_SWATCHES.warmInk;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(liveDiscPos.x, discVisualY, 2.5 * discScale, 0, Math.PI * 2);
      ctx.fillStyle = WPA_SWATCHES.cream;
      ctx.fill();

      // 13. Particles
      const particles = particlesRef.current;
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.life += 1;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        const alpha = 1 - p.life / p.maxLife;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      ctx.restore();

      // Screen-space matte poster paper grain (5.5% multiply) & double-line WPA National Park poster frame
      ctx.save();
      ctx.scale(dpr, dpr);
      if (paperGrainPattern) {
        ctx.save();
        ctx.globalCompositeOperation = "multiply";
        ctx.globalAlpha = 0.055;
        ctx.fillStyle = paperGrainPattern;
        ctx.fillRect(0, 0, size.w, size.h);
        ctx.restore();
      }
      drawWpaPosterFrame(ctx, size.w, size.h);
      ctx.restore();

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [
    courseId,
    size,
    hole,
    discPos,
    aimAngleRad,
    preview,
    shotHistory,
    obMarkers,
    reducedMotion,
    ambienceEnabled,
    safeCenterY,
    getAimHandleWorld,
    spawnBurst,
    onThrowAnimationComplete,
    showFirstThrowHint,
  ]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    // Tap/click during an active disc flight skips immediately to the resolved landing
    if (animStateRef.current.active && activePointersRef.current.size === 0) {
      skipFlight();
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    e.currentTarget.setPointerCapture(e.pointerId);
    activePointersRef.current.set(e.pointerId, { x: sx, y: sy });

    // Two-finger gesture -> enter pinch-to-zoom without rotating aim or shifting pan
    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist0 = Math.max(1, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      pinchRef.current = {
        lastDist: dist0,
        lastMidX: (pts[0].x + pts[1].x) / 2,
        lastMidY: (pts[0].y + pts[1].y) / 2,
      };
      pointerRef.current.mode = "pinch";
      pointerRef.current.pointerId = null;
      return;
    }

    if (activePointersRef.current.size > 2) return;

    const handleScreen = worldToScreen(getAimHandleWorld().x, getAimHandleWorld().y);
    const nearAimHandle = Math.hypot(sx - handleScreen.x, sy - handleScreen.y) <= 34;

    pointerRef.current = {
      mode: nearAimHandle && !animatingThrow ? "aim" : "pan",
      pointerId: e.pointerId,
      startX: sx,
      startY: sy,
      lastX: sx,
      lastY: sy,
      hasDragged: false,
      aimRad: aimAngleRad,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: sx, y: sy });
    }

    const ptr = pointerRef.current;
    if (ptr.mode === "pinch" && activePointersRef.current.size >= 2 && pinchRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const newDist = Math.max(1, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const newMidX = (pts[0].x + pts[1].x) / 2;
      const newMidY = (pts[0].y + pts[1].y) / 2;
      const prev = pinchRef.current;

      const cam = cameraRef.current;
      const cyScreen = safeCenterY(size.h);
      const scale = newDist / Math.max(1, prev.lastDist);
      const oldZoom = cam.targetZoom;
      const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, oldZoom * scale));

      // Zoom around the midpoint between the two fingers
      const worldMidX = (prev.lastMidX - size.w / 2) / oldZoom + cam.targetCx;
      const worldMidY = (prev.lastMidY - cyScreen) / oldZoom + cam.targetCy;
      const desiredCx = worldMidX - (newMidX - size.w / 2) / nextZoom;
      const desiredCy = worldMidY - (newMidY - cyScreen) / nextZoom;
      const clamped = clampCamera(desiredCx, desiredCy, nextZoom, size.w);

      cam.targetZoom = nextZoom;
      cam.targetCx = clamped.cx;
      cam.targetCy = clamped.cy;
      cam.zoom = nextZoom;
      cam.cx = clamped.cx;
      cam.cy = clamped.cy;

      pinchRef.current = { lastDist: newDist, lastMidX: newMidX, lastMidY: newMidY };
      return;
    }

    if (ptr.mode === "none" || ptr.pointerId !== e.pointerId) return;

    if (ptr.mode === "aim") {
      if (!ptr.hasDragged) {
        if (Math.hypot(sx - ptr.startX, sy - ptr.startY) < AIM_DRAG_DEADZONE_PX) {
          return;
        }
        ptr.hasDragged = true;
        ptr.lastX = sx;
        ptr.lastY = sy;
        return;
      }

      const dx = sx - ptr.lastX;
      const dy = sy - ptr.lastY;
      // Project drag delta onto the tangent perpendicular to current aim so aim rotates smoothly without snapping
      const tangentX = -Math.sin(ptr.aimRad);
      const tangentY = Math.cos(ptr.aimRad);
      const tangentDelta = dx * tangentX + dy * tangentY;
      if (tangentDelta !== 0) {
        ptr.aimRad += tangentDelta / AIM_DRAG_SENSITIVITY_PX;
        onAimChange(ptr.aimRad);
      }
    } else if (ptr.mode === "pan") {
      const dx = sx - ptr.lastX;
      const dy = sy - ptr.lastY;
      const cam = cameraRef.current;
      const next = clampCamera(
        cam.targetCx - dx / cam.zoom,
        cam.targetCy - dy / cam.zoom,
        cam.targetZoom,
        size.w,
      );
      cam.targetCx = next.cx;
      cam.targetCy = next.cy;
    }

    ptr.lastX = sx;
    ptr.lastY = sy;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activePointersRef.current.delete(e.pointerId);

    if (pointerRef.current.mode === "pinch") {
      if (activePointersRef.current.size < 2) {
        pinchRef.current = null;
        pointerRef.current.mode = "none";
        pointerRef.current.pointerId = null;
      }
      return;
    }

    if (pointerRef.current.pointerId === e.pointerId) {
      pointerRef.current.mode = "none";
      pointerRef.current.pointerId = null;
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const cam = cameraRef.current;
    if (e.ctrlKey || e.metaKey) {
      // Trackpad pinch-to-zoom around cursor position, clamped to the same zoom limits
      const rect = e.currentTarget.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const cyScreen = safeCenterY(size.h);
      const oldZoom = cam.targetZoom;
      const factor = Math.exp(-e.deltaY * 0.008);
      const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, oldZoom * factor));
      const worldX = (sx - size.w / 2) / oldZoom + cam.targetCx;
      const worldY = (sy - cyScreen) / oldZoom + cam.targetCy;
      const next = clampCamera(
        worldX - (sx - size.w / 2) / nextZoom,
        worldY - (sy - cyScreen) / nextZoom,
        nextZoom,
        size.w,
      );
      cam.targetZoom = nextZoom;
      cam.targetCx = next.cx;
      cam.targetCy = next.cy;
    } else {
      // Natural vertical/horizontal scrolling along the full-width hole map
      const next = clampCamera(
        cam.targetCx + e.deltaX / cam.zoom,
        cam.targetCy + e.deltaY / cam.zoom,
        cam.targetZoom,
        size.w,
      );
      cam.targetCx = next.cx;
      cam.targetCy = next.cy;
    }
  };

  const adjustZoom = (mult: number) => {
    const cam = cameraRef.current;
    cam.targetZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, cam.targetZoom * mult));
    const next = clampCamera(cam.targetCx, cam.targetCy, cam.targetZoom, size.w);
    cam.targetCx = next.cx;
    cam.targetCy = next.cy;
  };

  const recenterOnDisc = () => {
    const cam = cameraRef.current;
    const framed = frameShotOrHole(size.w, size.h, previewRef.current);
    cam.targetCx = framed.cx;
    cam.targetCy = framed.cy;
    cam.targetZoom = framed.zoom;
  };

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 h-full w-full overflow-hidden bg-[#1F352B] select-none"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        aria-label={`Full-screen top-down map of Hole ${hole.number} ${hole.name}. Drag the ochre aim handle to rotate throw direction, or drag the map to pan.`}
        className="block h-full w-full touch-none cursor-grab active:cursor-grabbing"
      />

      {/* Right-side floating Zoom & Recenter Controls — always seated cleanly above the aim & throw dock */}
      <div
        style={{ bottom: `${Math.max(240, bottomInsetPx + 14)}px` }}
        className="pointer-events-auto absolute right-3.5 z-20 flex flex-col gap-1.5"
      >
        <button
          type="button"
          onClick={() => adjustZoom(ZOOM_IN_NOTCH)}
          aria-label="Zoom in map"
          title="Zoom in"
          className="wpa-tag flex h-10 w-10 items-center justify-center transition hover:bg-[#E6DEC8] active:translate-x-[1px] active:translate-y-[1px] focus-visible:ring-2 focus-visible:ring-[#D8A24A] focus-visible:outline-none"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => adjustZoom(0.82)}
          aria-label="Zoom out map"
          title="Zoom out"
          className="wpa-tag flex h-10 w-10 items-center justify-center transition hover:bg-[#E6DEC8] active:translate-x-[1px] active:translate-y-[1px] focus-visible:ring-2 focus-visible:ring-[#D8A24A] focus-visible:outline-none"
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={recenterOnDisc}
          aria-label="Center map on disc"
          title="Center on disc"
          className="wpa-tag flex h-10 w-10 items-center justify-center transition hover:bg-[#E6DEC8] active:translate-x-[1px] active:translate-y-[1px] focus-visible:ring-2 focus-visible:ring-[#D8A24A] focus-visible:outline-none"
        >
          <Crosshair className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setLegendOpen((open) => !open)}
          aria-label={legendOpen ? "Hide map legend" : "Show map legend"}
          aria-expanded={legendOpen}
          title="Map legend (Slope, Ice, Wind, Forks)"
          className={`wpa-tag flex h-10 w-10 items-center justify-center transition hover:bg-[#E6DEC8] active:translate-x-[1px] active:translate-y-[1px] focus-visible:ring-2 focus-visible:ring-[#D8A24A] focus-visible:outline-none ${
            legendOpen ? "bg-[#D8A24A] text-[#2B2A24]" : ""
          }`}
        >
          <Info className="h-4 w-4" />
        </button>
      </div>

      {/* Collapsible In-App Map Legend explaining slope arrows, ice zones, high winds & forked routes */}
      {legendOpen && (
        <div
          role="region"
          aria-label="Map hazard legend"
          style={{ bottom: `${Math.max(240, bottomInsetPx + 14)}px` }}
          className="pointer-events-auto absolute right-16 z-30 w-64 max-w-[calc(100vw-5.5rem)] rounded-[6px] border-2 border-[#2B2A24] bg-[#F4EFE1] p-3 text-[#2B2A24] shadow-[4px_4px_0_#2B2A24]"
        >
          <div className="mb-2 flex items-center justify-between border-b border-[#2B2A24]/25 pb-1.5">
            <span className="wpa-display text-xs font-bold tracking-wider text-[#1F352B]">
              MAP HAZARD LEGEND
            </span>
            <button
              type="button"
              onClick={() => setLegendOpen(false)}
              aria-label="Close map legend"
              className="rounded p-0.5 text-[#2B2A24] hover:bg-[#E6DEC8] focus-visible:ring-2 focus-visible:ring-[#D8A24A] focus-visible:outline-none"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <ul className="space-y-2 text-[11px] leading-snug">
            <li className="flex items-start gap-2" title="Mountain continuous elevation slope">
              <span className="mt-0.5 inline-flex h-5 w-6 shrink-0 items-center justify-center rounded border border-[#2B2A24] bg-[#F6E9BE] font-extrabold text-[#B24C2B]">
                »
              </span>
              <span>
                <strong>Slope Arrows:</strong> Point downhill. Uphill throws carry shorter, downhill bombs go farther, and sidehills drift laterally.
              </span>
            </li>
            <li className="flex items-start gap-2" title="Snow hatched ice zone">
              <span
                className="mt-0.5 inline-block h-5 w-6 shrink-0 rounded border border-[#2A6B84]"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(45deg, #CFEAF4, #CFEAF4 3px, #7BBCD4 3px, #7BBCD4 5px)",
                }}
              />
              <span>
                <strong>Hatched Ice:</strong> Landing on ice slides your disc onward along its throw curve—watch the dashed cyan slide preview.
              </span>
            </li>
            <li className="flex items-start gap-2" title="Prairie shifting high winds">
              <span className="mt-0.5 inline-flex h-5 w-6 shrink-0 items-center justify-center rounded border border-[#2B2A24] bg-[#D8E9EE] text-[10px] font-extrabold text-[#244D5A]">
                16+
              </span>
              <span>
                <strong>High Wind:</strong> Prairie gales blow 13–19 mph and shift direction and speed between throws.
              </span>
            </li>
            <li className="flex items-start gap-2" title="Forked multi-fairway routes">
              <span className="mt-0.5 inline-flex h-5 w-6 shrink-0 items-center justify-center rounded border border-[#2B2A24] bg-[#D8A24A] text-[10px] font-extrabold text-[#2B2A24]">
                ▸
              </span>
              <span>
                <strong>Forked Routes:</strong> Aim directly at a labeled fairway to pick your route—the aimed route highlights in gold.
              </span>
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}
