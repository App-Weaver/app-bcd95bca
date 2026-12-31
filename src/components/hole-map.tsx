"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Crosshair, Minus, Plus } from "lucide-react";
import { getCourseMapTheme } from "@/lib/game/course-themes";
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
  tee: { label: "TEE", color: "#166534", bg: "#dcfce7" },
  fairway: { label: "FAIRWAY", color: "#15803d", bg: "#dcfce7" },
  rough: { label: "ROUGH (-12%)", color: "#854d0e", bg: "#fef9c3" },
  water_ob: { label: "WATER OB (+1)", color: "#0369a1", bg: "#e0f2fe" },
  path_ob: { label: "PATH OB (+1)", color: "#9f1239", bg: "#ffe4e6" },
  chains: { label: "CHAINS!", color: "#a16207", bg: "#fef08a" },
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
        const fullPath = [...td.flightPoints, ...td.rollPoints];
        const durationMs = Math.min(1150, Math.max(520, 420 + td.distanceTraveledFt * 2.5));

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

          // Subtle mid-air elevation arc during flight (settles to 0 on landing/roll)
          const flightShare =
            td.rollPoints.length > 0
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

      const theme = getCourseMapTheme(courseId);
      // Purely decorative background ambience: disabled whenever reduced-motion or in-app ambience is off
      const animateAmbience = !reducedMotion && ambienceEnabled;
      const ambTime = animateAmbience ? now * 0.001 : 0;
      const grassAlphaScale = Math.max(0.38, Math.min(1, (cam.zoom - 0.35) / 0.7));

      ctx.save();
      ctx.scale(dpr, dpr);

      // Edge-to-edge course backdrop
      ctx.fillStyle = theme.backdrop;
      ctx.fillRect(0, 0, size.w, size.h);

      // Apply camera transform centered in safe unobstructed region
      ctx.translate(size.w / 2 + shakeX, cyScreen + shakeY);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.cx, -cam.cy);

      // Course grounds (rough)
      ctx.fillStyle = theme.rough;
      ctx.fillRect(0, 0, hole.width, hole.height);

      // Subtle rough grid
      ctx.strokeStyle = theme.roughGrid;
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= hole.width; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, hole.height);
        ctx.stroke();
      }
      for (let gy = 0; gy <= hole.height; gy += 40) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(hole.width, gy);
        ctx.stroke();
      }

      // Deterministic rough texture flecks (sand, fallen leaves, wildflowers, granite)
      if (theme.roughDotColor) {
        ctx.fillStyle = theme.roughDotColor;
        for (let ry = 18; ry < hole.height - 10; ry += 34) {
          for (let rx = 18; rx < hole.width - 10; rx += 38) {
            const jx = ((rx * 17 + ry * 31) % 19) - 9;
            const jy = ((rx * 29 + ry * 13) % 17) - 8;
            const dotR = ((rx + ry) % 3) === 0 ? 2.1 : 1.35;
            ctx.beginPath();
            ctx.arc(rx + jx, ry + jy, dotR, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Ambient rough grass tufts (constant calm sway, independent of hole wind)
      ctx.save();
      ctx.strokeStyle = `rgba(255, 255, 255, ${(0.14 * grassAlphaScale).toFixed(3)})`;
      ctx.lineWidth = 1.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let ry = 14; ry < hole.height - 8; ry += 32) {
        for (let rx = 14; rx < hole.width - 8; rx += 34) {
          const jx = ((rx * 23 + ry * 11) % 17) - 8;
          const jy = ((rx * 13 + ry * 29) % 15) - 7;
          const bx = rx + jx;
          const by = ry + jy;
          const seed = bx * 0.043 + by * 0.037;
          const sway = animateAmbience
            ? Math.sin(ambTime * 1.25 + seed) * 2.1 + Math.sin(ambTime * 0.65 + seed * 1.6) * 0.6
            : 0;
          // Two-blade tuft anchored at (bx, by)
          ctx.moveTo(bx - 1.5, by);
          ctx.quadraticCurveTo(bx - 2 + sway * 0.5, by - 3.2, bx - 2.6 + sway, by - 5.6);
          ctx.moveTo(bx + 1.5, by);
          ctx.quadraticCurveTo(bx + 2 + sway * 0.5, by - 2.8, bx + 2.4 + sway * 0.9, by - 5.1);
        }
      }
      ctx.stroke();
      ctx.restore();

      // 1. Water OB (seamlessly looping themed water animation, zero jump/reset)
      for (const poly of hole.waterOb) {
        const c = polyCentroid(poly);
        ctx.save();
        tracePoly(ctx, poly);
        ctx.fillStyle = theme.waterFill;
        ctx.fill();
        ctx.clip();
        ctx.strokeStyle = theme.waterAccent;

        if (theme.waterPattern === "ripples") {
          // Exact 22px radial period with smooth center fade-in so rings expand endlessly
          const ringStep = 22;
          const ringOffset = animateAmbience ? (ambTime * 8) % ringStep : 0;
          ctx.lineWidth = 1.6;
          for (let r = ringOffset; r <= 210; r += ringStep) {
            if (r < 2) continue;
            const fadeIn = Math.min(1, r / ringStep);
            ctx.globalAlpha = fadeIn;
            ctx.beginPath();
            ctx.ellipse(c.x, c.y, r, r * 0.65, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        } else if (theme.waterPattern === "current") {
          // Continuous trigonometric traveling wave — no modulo wrap at all
          ctx.lineWidth = 1.8;
          for (let wy = 8; wy < hole.height; wy += 16) {
            ctx.beginPath();
            for (let wx = -16; wx <= hole.width + 16; wx += 14) {
              const offset = Math.sin(wx * 0.052 - ambTime * 1.65 + wy * 0.07) * 3.1;
              if (wx === -16) ctx.moveTo(wx, wy + offset);
              else ctx.lineTo(wx, wy + offset);
            }
            ctx.stroke();
          }
        } else if (theme.waterPattern === "waves") {
          // Exact 32px horizontal tile period so whitecap arcs glide seamlessly
          const waveStep = 32;
          const waveShift = animateAmbience ? (ambTime * 11) % waveStep : 0;
          ctx.lineWidth = 2.1;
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
          // Exact 26px period + gentle breathing shimmer
          const glacialStep = 26;
          const glacialShift = animateAmbience ? (ambTime * 5.5) % glacialStep : 0;
          ctx.lineWidth = 1.6;
          ctx.globalAlpha = animateAmbience ? 0.84 + 0.16 * Math.sin(ambTime * 1.1) : 1;
          for (let d = -hole.height - glacialStep; d < hole.width + hole.height + glacialStep; d += glacialStep) {
            ctx.beginPath();
            ctx.moveTo(d + glacialShift, 0);
            ctx.lineTo(d + glacialShift + hole.height * 0.55, hole.height);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(d + 13 - glacialShift, 0);
            ctx.lineTo(d + 13 - glacialShift - hole.height * 0.45, hole.height);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        } else if (theme.waterPattern === "shimmer") {
          // Exact 30px period horizontal shimmer dashes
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
          // Classic Pinecrest diagonal water sheen — exact 18px period for seamless loop
          const diagStep = 18;
          const diagShift = animateAmbience ? (ambTime * 8.5) % diagStep : 0;
          ctx.lineWidth = 2;
          for (let d = -hole.height - diagStep; d < hole.width + hole.height + diagStep; d += diagStep) {
            ctx.beginPath();
            ctx.moveTo(d + diagShift, 0);
            ctx.lineTo(d + diagShift + hole.height, hole.height);
            ctx.stroke();
          }
        }
        ctx.restore();

        tracePoly(ctx, poly);
        ctx.strokeStyle = theme.waterBorder;
        ctx.lineWidth = theme.waterPattern === "waves" ? 3 : 2.5;
        ctx.setLineDash(theme.waterPattern === "waves" ? [8, 4] : [6, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = theme.waterLabelColor;
        ctx.font = "700 10px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(theme.waterLabel, c.x, c.y + 3);
      }

      // 2. Fairways (themed turf color, mowing stripes, and calm living grass wisps)
      for (const poly of hole.fairways) {
        ctx.save();
        tracePoly(ctx, poly);
        ctx.fillStyle = theme.fairway;
        ctx.fill();
        ctx.clip();
        ctx.fillStyle = theme.fairwayStripe;
        if (theme.fairwayPattern === "diagonal") {
          ctx.save();
          ctx.translate(hole.width / 2, hole.height / 2);
          ctx.rotate(-Math.PI / 6);
          const diagSpan = Math.hypot(hole.width, hole.height);
          for (let sy = -diagSpan; sy < diagSpan; sy += 32) {
            ctx.fillRect(-diagSpan, sy, diagSpan * 2, 16);
          }
          ctx.restore();
        } else if (theme.fairwayPattern === "tight") {
          for (let sy = 0; sy < hole.height; sy += 20) {
            ctx.fillRect(0, sy, hole.width, 9);
          }
        } else {
          for (let sy = 0; sy < hole.height; sy += 28) {
            ctx.fillRect(0, sy, hole.width, 14);
          }
        }

        // Subtle ambient fairway grass wisps (calm, low-contrast, strictly background)
        ctx.strokeStyle = `rgba(255, 255, 255, ${(0.22 * grassAlphaScale).toFixed(3)})`;
        ctx.lineWidth = 1.05;
        ctx.lineCap = "round";
        ctx.beginPath();
        for (let fy = 16; fy < hole.height - 8; fy += 28) {
          for (let fx = 16; fx < hole.width - 8; fx += 30) {
            const jx = ((fx * 19 + fy * 7) % 13) - 6;
            const jy = ((fx * 11 + fy * 23) % 13) - 6;
            const gx = fx + jx;
            const gy = fy + jy;
            const seed = gx * 0.047 + gy * 0.039;
            const sway = animateAmbience ? Math.sin(ambTime * 1.35 + seed) * 1.75 : 0;
            ctx.moveTo(gx, gy);
            ctx.quadraticCurveTo(gx + sway * 0.5, gy - 2.2, gx + sway, gy - 4.2);
          }
        }
        ctx.stroke();
        ctx.restore();

        tracePoly(ctx, poly);
        ctx.strokeStyle = theme.fairwayBorder;
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // 3. Path OB
      for (const poly of hole.pathOb) {
        ctx.save();
        tracePoly(ctx, poly);
        ctx.fillStyle = theme.pathFill;
        ctx.fill();
        ctx.clip();
        ctx.strokeStyle = theme.pathHatch;
        ctx.lineWidth = 1.5;
        for (let d = -hole.height; d < hole.width + hole.height; d += 12) {
          ctx.beginPath();
          ctx.moveTo(d, 0);
          ctx.lineTo(d - hole.height * 0.4, hole.height);
          ctx.stroke();
        }
        ctx.restore();

        tracePoly(ctx, poly);
        ctx.strokeStyle = theme.pathBorder;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        const c = polyCentroid(poly);
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.fillStyle = theme.pathLabelColor;
        ctx.font = "700 9px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("PATH OB", 0, 3);
        ctx.restore();
      }

      ctx.strokeStyle = theme.borderFrame;
      ctx.lineWidth = 2;
      ctx.strokeRect(2, 2, hole.width - 4, hole.height - 4);

      // 4. Tee Pad
      ctx.fillStyle = theme.teeFill;
      ctx.strokeStyle = theme.teeBorder;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(hole.tee.x - 14, hole.tee.y - 7, 28, 14, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = theme.teeText;
      ctx.font = "700 8px ui-sans-serif, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("TEE", hole.tee.x, hole.tee.y + 3);

      // 5. Previous shot history trails
      for (const trail of shotHistory) {
        if (trail.length < 2) continue;
        ctx.beginPath();
        ctx.moveTo(trail[0].x, trail[0].y);
        for (let i = 1; i < trail.length; i += 1) {
          ctx.lineTo(trail[i].x, trail[i].y);
        }
        ctx.strokeStyle = "rgba(255,255,255,0.35)";
        ctx.lineWidth = 1.8;
        ctx.setLineDash([3, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 6. OB penalty markers
      for (const ob of obMarkers) {
        ctx.save();
        ctx.translate(ob.x, ob.y);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = "#e11d48";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.fillRect(-7, -7, 14, 14);
        ctx.strokeRect(-7, -7, 14, 14);
        ctx.restore();

        ctx.fillStyle = "#ffffff";
        ctx.font = "800 8px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("OB", ob.x, ob.y + 3);
      }

      // 7. Basket & putting ring
      const pulse = reducedMotion ? 0 : Math.sin(now * 0.006) * 2.5;
      ctx.beginPath();
      ctx.arc(hole.basket.x, hole.basket.y, 33, 0, Math.PI * 2);
      ctx.strokeStyle = preview?.isPuttLine
        ? "rgba(250, 204, 21, 0.85)"
        : "rgba(255, 255, 255, 0.35)";
      ctx.lineWidth = preview?.isPuttLine ? 2.2 : 1.2;
      ctx.setLineDash([5, 5]);
      ctx.stroke();
      ctx.setLineDash([]);

      if (preview?.isPuttLine) {
        ctx.beginPath();
        ctx.arc(hole.basket.x, hole.basket.y, 16 + pulse, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(250, 204, 21, 0.28)";
        ctx.fill();
      }

      ctx.beginPath();
      ctx.arc(hole.basket.x, hole.basket.y, 9, 0, Math.PI * 2);
      ctx.fillStyle = "#f59e0b";
      ctx.fill();
      ctx.strokeStyle = "#78350f";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(hole.basket.x, hole.basket.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = "#fef9c3";
      ctx.fill();

      ctx.fillStyle = "#fef08a";
      ctx.font = "800 9px ui-sans-serif, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("PIN", hole.basket.x, hole.basket.y - 13);

      // 8. Trees (course-themed silhouettes & canopies with calm constant ambient sway; trunks anchored)
      for (const tree of hole.trees) {
        const useAlt = (Math.round(tree.x + tree.y) % 2) === 0;
        const treeSeed = tree.x * 0.071 + tree.y * 0.053;
        const swayX = animateAmbience
          ? Math.sin(ambTime * 1.1 + treeSeed) * 2.2 + Math.sin(ambTime * 0.62 + treeSeed * 1.7) * 0.75
          : 0;
        const swayY = animateAmbience ? Math.cos(ambTime * 0.85 + treeSeed * 1.3) * 1.2 : 0;
        const swayRot = animateAmbience ? Math.sin(ambTime * 0.95 + treeSeed * 0.8) * 0.055 : 0;
        const swayScale = animateAmbience ? 1 + Math.sin(ambTime * 1.3 + treeSeed * 2.1) * 0.022 : 1;

        ctx.beginPath();
        ctx.arc(tree.x + 4 + swayX * 0.65, tree.y + 5 + swayY * 0.65, tree.canopyRadius * swayScale, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(0, 0, 0, 0.24)";
        ctx.fill();

        ctx.save();
        ctx.translate(tree.x + swayX, tree.y + swayY);
        ctx.rotate(swayRot);
        ctx.scale(swayScale, swayScale);
        ctx.translate(-tree.x, -tree.y);

        if (tree.kind === "pine") {
          const spikes =
            theme.treeStyle === "alpine"
              ? 12
              : theme.treeStyle === "coastal"
                ? 7
                : theme.treeStyle === "woodland"
                  ? 10
                  : 9;
          const innerRatio =
            theme.treeStyle === "alpine"
              ? 0.56
              : theme.treeStyle === "coastal"
                ? 0.72
                : 0.68;
          ctx.beginPath();
          for (let i = 0; i < spikes * 2; i += 1) {
            const baseR = i % 2 === 0 ? tree.canopyRadius : tree.canopyRadius * innerRatio;
            // Coastal trees lean subtly with the ocean wind
            const a = (i / (spikes * 2)) * Math.PI * 2;
            const leanX = theme.treeStyle === "coastal" ? Math.cos(a) * 1.12 : Math.cos(a);
            const leanY = theme.treeStyle === "coastal" ? Math.sin(a) * 0.88 : Math.sin(a);
            const px = tree.x + leanX * baseR;
            const py = tree.y + leanY * baseR;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fillStyle = theme.pineFill;
          ctx.fill();
          ctx.strokeStyle = theme.pineStroke;
          ctx.lineWidth = theme.treeStyle === "alpine" ? 1.5 : 1.25;
          ctx.stroke();

          // Inner layered boughs for woodland, alpine, and coastal conifers
          if (
            theme.treeStyle === "alpine" ||
            theme.treeStyle === "woodland" ||
            theme.treeStyle === "coastal"
          ) {
            ctx.beginPath();
            for (let i = 0; i < spikes * 2; i += 1) {
              const r =
                i % 2 === 0
                  ? tree.canopyRadius * 0.58
                  : tree.canopyRadius * 0.36;
              const a = (i / (spikes * 2)) * Math.PI * 2 + Math.PI / spikes;
              const px = tree.x + Math.cos(a) * r;
              const py = tree.y + Math.sin(a) * r;
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fillStyle = theme.pineInner;
            ctx.globalAlpha = theme.treeStyle === "alpine" ? 0.55 : 0.7;
            ctx.fill();
            ctx.globalAlpha = 1;
          }
        } else {
          // Broadleaf / oak / coastal-scrub / alpine-krummholz canopy
          const fill = useAlt ? theme.oakAltFill : theme.oakFill;
          const stroke = useAlt ? theme.oakAltStroke : theme.oakStroke;

          if (theme.treeStyle === "parkland" || theme.treeStyle === "woodland") {
            // Scalloped multi-lobe leafy canopy
            const lobes = theme.treeStyle === "parkland" ? 6 : 5;
            ctx.beginPath();
            for (let i = 0; i < lobes; i += 1) {
              const a = (i / lobes) * Math.PI * 2 + (tree.x % 3) * 0.3;
              const lx = tree.x + Math.cos(a) * (tree.canopyRadius * 0.42);
              const ly = tree.y + Math.sin(a) * (tree.canopyRadius * 0.42);
              ctx.moveTo(lx + tree.canopyRadius * 0.62, ly);
              ctx.arc(lx, ly, tree.canopyRadius * 0.62, 0, Math.PI * 2);
            }
            ctx.fillStyle = fill;
            ctx.fill();
            ctx.beginPath();
            ctx.arc(tree.x, tree.y, tree.canopyRadius * 0.92, 0, Math.PI * 2);
            ctx.strokeStyle = stroke;
            ctx.lineWidth = 1.4;
            ctx.stroke();
          } else if (theme.treeStyle === "alpine") {
            // Craggy polygonal granite-and-krummholz canopy
            const sides = 7;
            ctx.beginPath();
            for (let i = 0; i < sides; i += 1) {
              const a = (i / sides) * Math.PI * 2 + 0.25;
              const jitter = i % 2 === 0 ? 1 : 0.82;
              const px = tree.x + Math.cos(a) * tree.canopyRadius * jitter;
              const py = tree.y + Math.sin(a) * tree.canopyRadius * jitter;
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fillStyle = fill;
            ctx.fill();
            ctx.strokeStyle = stroke;
            ctx.lineWidth = 1.5;
            ctx.stroke();
          } else if (theme.treeStyle === "coastal") {
            // Windswept oval coastal canopy
            ctx.beginPath();
            ctx.ellipse(
              tree.x + 1.5,
              tree.y,
              tree.canopyRadius * 1.08,
              tree.canopyRadius * 0.84,
              -0.25,
              0,
              Math.PI * 2,
            );
            ctx.fillStyle = fill;
            ctx.fill();
            ctx.strokeStyle = stroke;
            ctx.lineWidth = 1.4;
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.arc(tree.x, tree.y, tree.canopyRadius, 0, Math.PI * 2);
            ctx.fillStyle = fill;
            ctx.fill();
            ctx.strokeStyle = stroke;
            ctx.lineWidth = 1.3;
            ctx.stroke();
          }
        }
        ctx.restore();

        ctx.beginPath();
        ctx.arc(tree.x, tree.y, tree.trunkRadius * 0.72, 0, Math.PI * 2);
        ctx.fillStyle = theme.trunkFill;
        ctx.fill();
        ctx.strokeStyle = theme.trunkStroke;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // 9. Live Shot Preview
      if (preview && !anim.active) {
        const isObPreview =
          preview.expectedSurface === "water_ob" || preview.expectedSurface === "path_ob";
        const envColor = preview.isPuttLine
          ? "rgba(250, 204, 21, 0.28)"
          : isObPreview
            ? "rgba(244, 63, 94, 0.28)"
            : preview.expectedSurface === "rough"
              ? "rgba(250, 204, 21, 0.22)"
              : "rgba(255, 255, 255, 0.24)";
        const envStroke = preview.isPuttLine
          ? "#facc15"
          : isObPreview
            ? "#fb7185"
            : "#ffffff";

        ctx.save();
        ctx.translate(preview.expectedLanding.x, preview.expectedLanding.y);
        ctx.rotate(preview.spreadAngleRad);
        ctx.beginPath();
        ctx.ellipse(0, 0, preview.spreadAlongFt, preview.spreadCrossFt, 0, 0, Math.PI * 2);
        ctx.fillStyle = envColor;
        ctx.fill();
        ctx.strokeStyle = envStroke;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        if (preview.flightPoints.length > 1) {
          ctx.beginPath();
          ctx.moveTo(preview.flightPoints[0].x, preview.flightPoints[0].y);
          for (let i = 1; i < preview.flightPoints.length; i += 1) {
            ctx.lineTo(preview.flightPoints[i].x, preview.flightPoints[i].y);
          }
          ctx.strokeStyle = preview.treeWarning
            ? "#fb923c"
            : preview.isPuttLine
              ? "#fde047"
              : "#ffffff";
          ctx.lineWidth = 2.8;
          ctx.setLineDash([7, 5]);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        if (preview.rollPoints.length > 0) {
          const td = preview.flightPoints[preview.flightPoints.length - 1];
          ctx.beginPath();
          ctx.moveTo(td.x, td.y);
          for (const rp of preview.rollPoints) {
            ctx.lineTo(rp.x, rp.y);
          }
          ctx.strokeStyle = "#fdba74";
          ctx.lineWidth = 2.4;
          ctx.setLineDash([3, 3]);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        ctx.beginPath();
        ctx.arc(preview.expectedLanding.x, preview.expectedLanding.y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = envStroke;
        ctx.fill();

        const tagText = preview.isPuttLine
          ? `PUTT ~${preview.puttChancePct}%`
          : preview.treeWarning
            ? "TREE RISK"
            : SURFACE_BADGE[preview.expectedSurface].label;
        ctx.font = "800 9px ui-sans-serif, system-ui, sans-serif";
        const tw = ctx.measureText(tagText).width + 10;
        const tx = preview.expectedLanding.x - tw / 2;
        const ty = preview.expectedLanding.y - preview.spreadCrossFt - 18;
        ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
        ctx.beginPath();
        ctx.roundRect(tx, ty, tw, 15, 4);
        ctx.fill();
        ctx.fillStyle = preview.isPuttLine
          ? "#fde047"
          : isObPreview
            ? "#fda4af"
            : preview.treeWarning
              ? "#fdba74"
              : "#f8fafc";
        ctx.textAlign = "center";
        ctx.fillText(tagText, preview.expectedLanding.x, ty + 10.5);
      }

      // 10. Draggable Aim Handle
      if (!anim.active) {
        const handle = getAimHandleWorld();
        ctx.beginPath();
        ctx.moveTo(discPos.x, discPos.y);
        ctx.lineTo(handle.x, handle.y);
        ctx.strokeStyle = "rgba(255,255,255,0.65)";
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.save();
        ctx.translate(handle.x, handle.y);
        ctx.rotate(aimAngleRad);
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fillStyle = showFirstThrowHint ? "#facc15" : "rgba(15, 23, 42, 0.84)";
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(-3, -4);
        ctx.lineTo(4, 0);
        ctx.lineTo(-3, 4);
        ctx.strokeStyle = showFirstThrowHint ? "#0f172a" : "#fde047";
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.restore();
      }

      // 11. Active flight trail
      if (liveTrail.length > 1) {
        ctx.beginPath();
        ctx.moveTo(liveTrail[0].x, liveTrail[0].y);
        for (let i = 1; i < liveTrail.length; i += 1) {
          ctx.lineTo(liveTrail[i].x, liveTrail[i].y);
        }
        ctx.strokeStyle = "#fef08a";
        ctx.lineWidth = 3.2;
        ctx.stroke();
      }

      // 12. Player's Disc (with subtle airborne shadow & scale lift during flight)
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
        ctx.fillStyle = `rgba(2, 6, 23, ${0.28 * (1 - discLift * 0.35)})`;
        ctx.fill();
      }

      const discVisualY = liveDiscPos.y - discLift * 7;
      const discScale = 1 + discLift * 0.22;

      ctx.beginPath();
      ctx.arc(liveDiscPos.x, discVisualY, 10 * discScale, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.28)";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(liveDiscPos.x, discVisualY, 6.5 * discScale, 0, Math.PI * 2);
      ctx.fillStyle = "#f97316";
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.stroke();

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
      className="absolute inset-0 h-full w-full overflow-hidden bg-emerald-950 select-none"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        aria-label={`Full-screen top-down map of Hole ${hole.number} ${hole.name}. Drag the yellow aim handle to rotate throw direction, or drag the map to pan.`}
        className="block h-full w-full touch-none cursor-grab active:cursor-grabbing"
      />

      {/* Right-side floating Zoom & Recenter Controls positioned clear of the docked bottom strip */}
      <div
        style={{ bottom: `${Math.max(210, bottomInsetPx + 14)}px` }}
        className="pointer-events-auto absolute right-2.5 z-20 flex flex-col gap-1.5"
      >
        <button
          type="button"
          onClick={() => adjustZoom(ZOOM_IN_NOTCH)}
          aria-label="Zoom in map"
          title="Zoom in"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-slate-950/75 text-white shadow-md backdrop-blur-md transition hover:bg-slate-900 active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => adjustZoom(0.82)}
          aria-label="Zoom out map"
          title="Zoom out"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-slate-950/75 text-white shadow-md backdrop-blur-md transition hover:bg-slate-900 active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={recenterOnDisc}
          aria-label="Center map on disc"
          title="Center on disc"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-slate-950/75 text-white shadow-md backdrop-blur-md transition hover:bg-slate-900 active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
        >
          <Crosshair className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
