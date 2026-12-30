"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Crosshair, Minus, Plus, Wind } from "lucide-react";
import { dist, windLabel } from "@/lib/game/physics";
import type {
  HoleDefinition,
  Point,
  ResolvedThrow,
  ShotPreview,
  SurfaceKind,
  WindState,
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
  hole: HoleDefinition;
  discPos: Point;
  currentSurface: SurfaceKind;
  aimAngleRad: number;
  wind: WindState;
  preview: ShotPreview | null;
  shotHistory: Point[][];
  obMarkers: Point[];
  animatingThrow: ResolvedThrow | null;
  reducedMotion: boolean;
  onAimChange: (newAngleRad: number) => void;
  onThrowAnimationComplete: () => void;
  showFirstThrowHint?: boolean;
};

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
  hole,
  discPos,
  currentSurface,
  aimAngleRad,
  wind,
  preview,
  shotHistory,
  obMarkers,
  animatingThrow,
  reducedMotion,
  onAimChange,
  onThrowAnimationComplete,
  showFirstThrowHint = false,
}: HoleMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Camera state (world center & zoom scale in px per foot)
  const cameraRef = useRef({
    cx: hole.tee.x,
    cy: hole.tee.y - 80,
    targetCx: hole.tee.x,
    targetCy: hole.tee.y - 80,
    zoom: 1.15,
    targetZoom: 1.15,
  });

  const [zoomDisplay, setZoomDisplay] = useState(100);
  const [size, setSize] = useState({ w: 600, h: 420 });

  // Animation & juice refs
  const particlesRef = useRef<Particle[]>([]);
  const shakeRef = useRef({ mag: 0, decay: 0.88 });
  const animStateRef = useRef<{
    active: boolean;
    startedAt: number;
    hitStopUntil: number;
    impactTriggered: boolean;
    throwData: ResolvedThrow | null;
  }>({
    active: false,
    startedAt: 0,
    hitStopUntil: 0,
    impactTriggered: false,
    throwData: null,
  });

  // Pointer interaction state
  const pointerRef = useRef<{
    mode: "none" | "pan" | "aim";
    pointerId: number | null;
    lastX: number;
    lastY: number;
  }>({ mode: "none", pointerId: null, lastX: 0, lastY: 0 });

  const fitZoomForHole = useCallback(
    (w: number, h: number) => {
      const zX = (w - 32) / hole.width;
      const zY = (h - 32) / hole.height;
      return Math.max(0.68, Math.min(1.5, Math.min(zX, zY) * 0.94));
    },
    [hole.width, hole.height],
  );

  // Observe container resize
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(240, Math.floor(entry.contentRect.width));
        const h = Math.max(200, Math.floor(entry.contentRect.height));
        setSize({ w, h });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Auto-center camera on disc (biased toward basket so target stays framed) when hole or discPos changes
  useEffect(() => {
    const baseZoom = fitZoomForHole(size.w, size.h);
    const cam = cameraRef.current;
    const isTee = currentSurface === "tee";
    const discWeight = isTee ? 0.52 : 0.72;
    const biasX = discPos.x * discWeight + hole.basket.x * (1 - discWeight);
    const biasY = discPos.y * discWeight + hole.basket.y * (1 - discWeight);
    cam.targetCx = biasX;
    cam.targetCy = biasY;
    cam.targetZoom = Math.max(cam.targetZoom, baseZoom);
    if (reducedMotion) {
      cam.cx = cam.targetCx;
      cam.cy = cam.targetCy;
      cam.zoom = cam.targetZoom;
    }
  }, [hole.number, currentSurface, discPos.x, discPos.y, hole.basket.x, hole.basket.y, fitZoomForHole, size.w, size.h, reducedMotion]);

  // Reset zoom neatly on new hole
  useEffect(() => {
    const z = fitZoomForHole(size.w, size.h);
    cameraRef.current.targetZoom = z;
  }, [hole.number, fitZoomForHole, size.w, size.h]);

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

  // Trigger throw animation when animatingThrow prop becomes non-null
  useEffect(() => {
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
      hitStopUntil: 0,
      impactTriggered: false,
      throwData: animatingThrow,
    };
  }, [animatingThrow, reducedMotion, onThrowAnimationComplete]);

  // Helper: convert screen (canvas-local) coords <-> world coords
  const screenToWorld = useCallback(
    (sx: number, sy: number): Point => {
      const cam = cameraRef.current;
      return {
        x: (sx - size.w / 2) / cam.zoom + cam.cx,
        y: (sy - size.h / 2) / cam.zoom + cam.cy,
      };
    },
    [size.w, size.h],
  );

  const worldToScreen = useCallback(
    (wx: number, wy: number): Point => {
      const cam = cameraRef.current;
      return {
        x: (wx - cam.cx) * cam.zoom + size.w / 2,
        y: (wy - cam.cy) * cam.zoom + size.h / 2,
      };
    },
    [size.w, size.h],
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

      // Smooth camera lerp
      const lerpFactor = reducedMotion ? 1 : 0.14;
      cam.cx += (cam.targetCx - cam.cx) * lerpFactor;
      cam.cy += (cam.targetCy - cam.cy) * lerpFactor;
      cam.zoom += (cam.targetZoom - cam.zoom) * lerpFactor;

      // Flight animation progression
      let liveDiscPos: Point = discPos;
      let liveTrail: Point[] = [];
      const anim = animStateRef.current;

      if (anim.active && anim.throwData) {
        const td = anim.throwData;
        const fullPath = [...td.flightPoints, ...td.rollPoints];
        const durationMs = Math.min(920, Math.max(460, td.distanceTraveledFt * 2.4));

        if (anim.startedAt === 0) {
          anim.startedAt = now;
        }
        if (now < anim.hitStopUntil) {
          // Freeze-frame hit-stop!
          const endIdx = fullPath.length - 1;
          liveDiscPos = fullPath[endIdx];
          liveTrail = fullPath;
        } else {
          const elapsed = Math.max(0, now - anim.startedAt);
          const rawT = Math.max(0, Math.min(1, elapsed / durationMs));
          // Cubic ease-out
          const easedT = Math.max(0, Math.min(1, 1 - Math.pow(1 - rawT, 2.4)));
          const floatIdx = easedT * (fullPath.length - 1);
          const idx0 = Math.max(0, Math.min(fullPath.length - 1, Math.floor(floatIdx)));
          const idx1 = Math.min(fullPath.length - 1, idx0 + 1);
          const frac = Math.max(0, Math.min(1, floatIdx - idx0));
          liveDiscPos = {
            x: fullPath[idx0].x + (fullPath[idx1].x - fullPath[idx0].x) * frac,
            y: fullPath[idx0].y + (fullPath[idx1].y - fullPath[idx0].y) * frac,
          };
          liveTrail = [...fullPath.slice(0, idx0 + 1), liveDiscPos];

          // Gently track flying disc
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
            window.setTimeout(() => {
              animStateRef.current.active = false;
              onThrowAnimationComplete();
            }, td.outcome === "chains" || td.outcome === "tree_hit" ? 200 : 120);
          }
        }
      }

      // Micro screen-shake offset
      let shakeX = 0;
      let shakeY = 0;
      if (!reducedMotion && shakeRef.current.mag > 0.2) {
        shakeX = (Math.random() * 2 - 1) * shakeRef.current.mag;
        shakeY = (Math.random() * 2 - 1) * shakeRef.current.mag;
        shakeRef.current.mag *= shakeRef.current.decay;
      } else {
        shakeRef.current.mag = 0;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Clear background (deep forest rough)
      ctx.fillStyle = "#14532d";
      ctx.fillRect(0, 0, size.w, size.h);

      // Apply camera transform
      ctx.translate(size.w / 2 + shakeX, size.h / 2 + shakeY);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.cx, -cam.cy);

      // Outer course boundary card
      ctx.fillStyle = "#166534";
      ctx.fillRect(0, 0, hole.width, hole.height);

      // Subtle rough texture grid
      ctx.strokeStyle = "rgba(255,255,255,0.035)";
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

      // 1. Water OB (drawn beneath fairways so Island Green fairway overrides lake)
      for (const poly of hole.waterOb) {
        ctx.save();
        tracePoly(ctx, poly);
        ctx.fillStyle = "#0284c7";
        ctx.fill();
        ctx.clip();
        // Diagonal wave hatching (colorblind-safe visual pattern)
        ctx.strokeStyle = "rgba(224, 242, 254, 0.28)";
        ctx.lineWidth = 2;
        for (let d = -hole.height; d < hole.width + hole.height; d += 18) {
          ctx.beginPath();
          ctx.moveTo(d, 0);
          ctx.lineTo(d + hole.height, hole.height);
          ctx.stroke();
        }
        ctx.restore();

        tracePoly(ctx, poly);
        ctx.strokeStyle = "#bae6fd";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        const c = polyCentroid(poly);
        ctx.fillStyle = "rgba(255,255,255,0.92)";
        ctx.font = "700 10px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("WATER · OB", c.x, c.y + 3);
      }

      // 2. Fairways
      for (const poly of hole.fairways) {
        ctx.save();
        tracePoly(ctx, poly);
        ctx.fillStyle = "#4ade80";
        ctx.fill();
        ctx.clip();
        // Sunlit mowing stripes
        ctx.fillStyle = "rgba(255,255,255,0.14)";
        for (let sy = 0; sy < hole.height; sy += 28) {
          ctx.fillRect(0, sy, hole.width, 14);
        }
        ctx.restore();

        tracePoly(ctx, poly);
        ctx.strokeStyle = "#bbf7d0";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // 3. Path OB
      for (const poly of hole.pathOb) {
        ctx.save();
        tracePoly(ctx, poly);
        ctx.fillStyle = "#e7e5e4";
        ctx.fill();
        ctx.clip();
        // Cross-hatch gravel pattern
        ctx.strokeStyle = "rgba(120, 113, 108, 0.25)";
        ctx.lineWidth = 1.5;
        for (let d = -hole.height; d < hole.width + hole.height; d += 12) {
          ctx.beginPath();
          ctx.moveTo(d, 0);
          ctx.lineTo(d - hole.height * 0.4, hole.height);
          ctx.stroke();
        }
        ctx.restore();

        tracePoly(ctx, poly);
        ctx.strokeStyle = "#e11d48";
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        const c = polyCentroid(poly);
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.fillStyle = "#881337";
        ctx.font = "700 9px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("PATH OB", 0, 3);
        ctx.restore();
      }

      // Course perimeter border
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = 2;
      ctx.strokeRect(2, 2, hole.width - 4, hole.height - 4);

      // 4. Tee Pad
      ctx.fillStyle = "#d6d3d1";
      ctx.strokeStyle = "#57534e";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(hole.tee.x - 14, hole.tee.y - 7, 28, 14, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#292524";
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

      // 7. Basket & Circle-1 putting ring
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

      // Basket glow when in putt range
      if (preview?.isPuttLine) {
        ctx.beginPath();
        ctx.arc(hole.basket.x, hole.basket.y, 16 + pulse, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(250, 204, 21, 0.28)";
        ctx.fill();
      }

      // Basket outer rim & chains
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

      // 8. Trees (drawn before preview so player can read flight lines cleanly over canopy)
      for (const tree of hole.trees) {
        // Soft ground shadow
        ctx.beginPath();
        ctx.arc(tree.x + 4, tree.y + 5, tree.canopyRadius, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
        ctx.fill();

        // Canopy silhouette
        ctx.beginPath();
        if (tree.kind === "pine") {
          const spikes = 9;
          for (let i = 0; i < spikes * 2; i += 1) {
            const r = i % 2 === 0 ? tree.canopyRadius : tree.canopyRadius * 0.68;
            const a = (i / (spikes * 2)) * Math.PI * 2;
            const px = tree.x + Math.cos(a) * r;
            const py = tree.y + Math.sin(a) * r;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fillStyle = "#064e3b";
          ctx.fill();
          ctx.strokeStyle = "#10b981";
          ctx.lineWidth = 1.2;
          ctx.stroke();
        } else {
          ctx.arc(tree.x, tree.y, tree.canopyRadius, 0, Math.PI * 2);
          ctx.fillStyle = "#14532d";
          ctx.fill();
          ctx.strokeStyle = "#22c55e";
          ctx.lineWidth = 1.3;
          ctx.stroke();
        }

        // Trunk hitbox center (clear dark brown dot)
        ctx.beginPath();
        ctx.arc(tree.x, tree.y, tree.trunkRadius * 0.72, 0, Math.PI * 2);
        ctx.fillStyle = "#78350f";
        ctx.fill();
        ctx.strokeStyle = "#fde68a";
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // 9. Live Shot Preview (when not mid-throw)
      if (preview && !anim.active) {
        // Variability envelope ellipse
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

        // Projected air flight curve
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

        // Projected ground roll curve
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

        // Expected landing crosshair dot
        ctx.beginPath();
        ctx.arc(preview.expectedLanding.x, preview.expectedLanding.y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = envStroke;
        ctx.fill();

        // Floating expected landing tag
        const tagText = preview.isPuttLine
          ? `PUTT ~${preview.puttChancePct}%`
          : preview.treeWarning
            ? "TREE RISK"
            : SURFACE_BADGE[preview.expectedSurface].label;
        ctx.font = "800 9px ui-sans-serif, system-ui, sans-serif";
        const tw = ctx.measureText(tagText).width + 10;
        const tx = preview.expectedLanding.x - tw / 2;
        const ty = preview.expectedLanding.y - preview.spreadCrossFt - 18;
        ctx.fillStyle = "rgba(15, 23, 42, 0.84)";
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

      // 10. Draggable Aim Handle (when not mid-throw)
      if (!anim.active) {
        const handle = getAimHandleWorld();
        ctx.beginPath();
        ctx.moveTo(discPos.x, discPos.y);
        ctx.lineTo(handle.x, handle.y);
        ctx.strokeStyle = "rgba(255,255,255,0.65)";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Aim arrow head
        ctx.save();
        ctx.translate(handle.x, handle.y);
        ctx.rotate(aimAngleRad);
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fillStyle = showFirstThrowHint ? "#facc15" : "rgba(15, 23, 42, 0.82)";
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Forward chevron inside handle
        ctx.beginPath();
        ctx.moveTo(-3, -4);
        ctx.lineTo(4, 0);
        ctx.lineTo(-3, 4);
        ctx.strokeStyle = showFirstThrowHint ? "#0f172a" : "#fde047";
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.restore();
      }

      // 11. Active flight trail during animation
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

      // 12. Player's Disc
      ctx.beginPath();
      ctx.arc(liveDiscPos.x, liveDiscPos.y, 10, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.28)";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(liveDiscPos.x, liveDiscPos.y, 6.5, 0, Math.PI * 2);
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
    size,
    hole,
    discPos,
    aimAngleRad,
    preview,
    shotHistory,
    obMarkers,
    reducedMotion,
    getAimHandleWorld,
    spawnBurst,
    onThrowAnimationComplete,
    showFirstThrowHint,
  ]);

  // Pointer handlers: drag aim handle -> rotate aim; drag elsewhere -> pan map
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    const handleScreen = worldToScreen(getAimHandleWorld().x, getAimHandleWorld().y);
    const nearAimHandle = Math.hypot(sx - handleScreen.x, sy - handleScreen.y) <= 28;

    e.currentTarget.setPointerCapture(e.pointerId);
    pointerRef.current = {
      mode: nearAimHandle && !animatingThrow ? "aim" : "pan",
      pointerId: e.pointerId,
      lastX: sx,
      lastY: sy,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ptr = pointerRef.current;
    if (ptr.mode === "none" || ptr.pointerId !== e.pointerId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    if (ptr.mode === "aim") {
      const worldPt = screenToWorld(sx, sy);
      const nextAngle = Math.atan2(worldPt.y - discPos.y, worldPt.x - discPos.x);
      onAimChange(nextAngle);
    } else if (ptr.mode === "pan") {
      const dx = sx - ptr.lastX;
      const dy = sy - ptr.lastY;
      const cam = cameraRef.current;
      cam.targetCx = Math.max(-40, Math.min(hole.width + 40, cam.targetCx - dx / cam.zoom));
      cam.targetCy = Math.max(-40, Math.min(hole.height + 40, cam.targetCy - dy / cam.zoom));
    }

    ptr.lastX = sx;
    ptr.lastY = sy;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pointerRef.current.pointerId === e.pointerId) {
      pointerRef.current.mode = "none";
      pointerRef.current.pointerId = null;
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    const cam = cameraRef.current;
    cam.targetZoom = Math.max(0.62, Math.min(2.4, cam.targetZoom * factor));
    setZoomDisplay(Math.round((cam.targetZoom / 1.1) * 100));
  };

  const adjustZoom = (mult: number) => {
    const cam = cameraRef.current;
    cam.targetZoom = Math.max(0.62, Math.min(2.4, cam.targetZoom * mult));
    setZoomDisplay(Math.round((cam.targetZoom / 1.1) * 100));
  };

  const recenterOnDisc = () => {
    const cam = cameraRef.current;
    cam.targetCx = discPos.x * 0.72 + hole.basket.x * 0.28;
    cam.targetCy = discPos.y * 0.72 + hole.basket.y * 0.28;
    cam.targetZoom = fitZoomForHole(size.w, size.h);
    setZoomDisplay(Math.round((cam.targetZoom / 1.1) * 100));
  };

  const distToPin = Math.round(dist(discPos, hole.basket));
  const activeWind = preview?.effectiveWind ?? wind;
  const windModified =
    activeWind.speedMph !== wind.speedMph || activeWind.directionDeg !== wind.directionDeg;
  const surfaceMeta = SURFACE_BADGE[currentSurface];

  return (
    <div
      ref={containerRef}
      className="relative flex-1 min-h-0 w-full overflow-hidden bg-emerald-950 select-none"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        aria-label={`Top-down map of Hole ${hole.number} ${hole.name}. Drag the yellow aim handle to rotate throw direction, or drag the map to pan.`}
        className="block h-full w-full touch-none cursor-grab active:cursor-grabbing"
      />

      {/* Top-left floating Wind Compass */}
      <div
        className={`pointer-events-none absolute top-2.5 left-2.5 flex items-center gap-2 rounded-xl border px-2.5 py-1.5 shadow-md backdrop-blur-md transition ${
          windModified
            ? "border-cyan-300 bg-cyan-950/90 text-cyan-100"
            : "border-white/15 bg-slate-950/75 text-white"
        }`}
      >
        <div className="relative flex h-7 w-7 items-center justify-center rounded-full border border-white/20 bg-white/10">
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4 transition-transform duration-200"
            style={{ transform: `rotate(${activeWind.directionDeg + 90}deg)` }}
            aria-hidden="true"
          >
            <path
              d="M12 3l4.5 9h-3v9h-3v-9h-3L12 3z"
              fill={windModified ? "#67e8f9" : "#fde047"}
            />
          </svg>
        </div>
        <div className="leading-tight">
          <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
            <Wind className="h-3 w-3" />
            Wind {windModified ? "(Mod)" : ""}
          </div>
          <div className="text-xs font-bold">
            {activeWind.speedMph} mph {windLabel(activeWind.directionDeg)}
          </div>
        </div>
      </div>

      {/* Top-right floating Lie & Distance pill */}
      <div className="pointer-events-none absolute top-2.5 right-2.5 flex flex-col items-end gap-1">
        <div className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-950/75 px-2.5 py-1.5 text-xs font-bold text-white shadow-md backdrop-blur-md">
          <span>{distToPin} ft to pin</span>
          <span
            className="rounded-md px-1.5 py-0.5 text-[10px] font-extrabold tracking-wide"
            style={{ backgroundColor: surfaceMeta.bg, color: surfaceMeta.color }}
          >
            {surfaceMeta.label}
          </span>
        </div>
        {showFirstThrowHint && (
          <div className="rounded-lg border border-amber-300/60 bg-amber-950/90 px-2.5 py-1 text-[11px] font-medium text-amber-100 shadow-md">
            Drag the yellow aim handle or tap Throw
          </div>
        )}
      </div>

      {/* Bottom-right Map Zoom & Recenter Controls */}
      <div className="absolute right-2.5 bottom-2.5 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => adjustZoom(1.22)}
          aria-label="Zoom in map"
          title={`Zoom in (${zoomDisplay}%)`}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-slate-950/80 text-white shadow-md backdrop-blur-md transition hover:bg-slate-900 active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => adjustZoom(0.82)}
          aria-label="Zoom out map"
          title={`Zoom out (${zoomDisplay}%)`}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-slate-950/80 text-white shadow-md backdrop-blur-md transition hover:bg-slate-900 active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={recenterOnDisc}
          aria-label="Center map on disc"
          title="Center on disc"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-slate-950/80 text-white shadow-md backdrop-blur-md transition hover:bg-slate-900 active:scale-95 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
        >
          <Crosshair className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
