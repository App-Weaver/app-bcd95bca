import {
  CURRENT_BALANCE_VERSION,
  type BalanceVersion,
  type DiscThrowCard,
  type EffectCard,
  type HoleDefinition,
  type Point,
  type Polygon,
  type ResolvedThrow,
  type ShotPreview,
  type SurfaceKind,
  type ThrowOutcomeKind,
  type TreeObstacle,
  type WindState,
} from "./types";

export const BASKET_RADIUS_FT = 8;
export const BASE_CHAINS_CAPTURE_FT = 14;
export const PUTT_ENGAGE_DIST_FT = 125;

export function getBasketRadiusFt(balanceVersion: BalanceVersion = CURRENT_BALANCE_VERSION): number {
  return balanceVersion >= 2 ? 6 : BASKET_RADIUS_FT;
}

export function getChainsCaptureBaseFt(balanceVersion: BalanceVersion = CURRENT_BALANCE_VERSION): number {
  return balanceVersion >= 2 ? 10.5 : BASE_CHAINS_CAPTURE_FT;
}

export function getPuttEngageDistFt(balanceVersion: BalanceVersion = CURRENT_BALANCE_VERSION): number {
  return balanceVersion >= 2 ? 85 : PUTT_ENGAGE_DIST_FT;
}

export function dist(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function angleBetween(a: Point, b: Point): number {
  return Math.atan2(b.y - a.y, b.x - a.x);
}

export function normalizeDeg(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

export function radToCompassDeg(rad: number): number {
  // 0° = North (up, -y), 90° = East (+x), 180° = South (+y), 270° = West (-x)
  const mathDeg = (rad * 180) / Math.PI;
  return Math.round(normalizeDeg(mathDeg + 90));
}

export function windLabel(directionDeg: number): string {
  const compass = normalizeDeg(directionDeg + 90);
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return dirs[Math.round(compass / 45) % 8];
}

export function pointInPolygon(pt: Point, poly: Polygon): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function pointInAnyIceZone(pt: Point, hole: HoleDefinition): boolean {
  if (!hole.iceZones || hole.iceZones.length === 0) return false;
  for (const ice of hole.iceZones) {
    if (pointInPolygon(pt, ice)) return true;
  }
  return false;
}

export function classifySurface(pt: Point, hole: HoleDefinition): SurfaceKind {
  if (dist(pt, hole.basket) <= BASKET_RADIUS_FT) {
    return "chains";
  }
  if (pointInAnyIceZone(pt, hole)) {
    return "ice";
  }
  // Fairway takes priority over water OB so island greens (Hole 7) sit cleanly inside lakes!
  for (const fw of hole.fairways) {
    if (pointInPolygon(pt, fw)) return "fairway";
  }
  for (const path of hole.pathOb) {
    if (pointInPolygon(pt, path)) return "path_ob";
  }
  for (const water of hole.waterOb) {
    if (pointInPolygon(pt, water)) return "water_ob";
  }
  // Outside map bounds counts as path/perimeter OB
  if (pt.x < 6 || pt.x > hole.width - 6 || pt.y < 6 || pt.y > hole.height - 6) {
    return "path_ob";
  }
  return "rough";
}

export function isInBoundsSurface(surface: SurfaceKind): boolean {
  return surface !== "water_ob" && surface !== "path_ob";
}

/**
 * Walks backwards along a throw's trajectory to find the last spot where the disc was in bounds.
 * Pulls back slightly (~3 ft) onto safe ground when possible so the new lie doesn't clip the OB edge.
 */
export function findLastInBoundsPointOnPath(
  pts: Point[],
  hole: HoleDefinition,
  fallback: Point,
): Point {
  const clampPt = (p: Point): Point => ({
    x: Math.max(10, Math.min(hole.width - 10, p.x)),
    y: Math.max(10, Math.min(hole.height - 10, p.y)),
  });

  for (let i = pts.length - 1; i >= 1; i -= 1) {
    const a = pts[i - 1];
    const b = pts[i];
    const segLen = dist(a, b);
    const steps = Math.max(4, Math.ceil(segLen / 2));

    for (let s = steps; s >= 0; s -= 1) {
      const t = s / steps;
      const candidate: Point = {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
      };
      if (isInBoundsSurface(classifySurface(candidate, hole))) {
        if (segLen > 0.5) {
          const pullBack = Math.min(3, segLen * t);
          const pulled = clampPt({
            x: candidate.x - ((b.x - a.x) / segLen) * pullBack,
            y: candidate.y - ((b.y - a.y) / segLen) * pullBack,
          });
          if (isInBoundsSurface(classifySurface(pulled, hole))) {
            return pulled;
          }
        }
        const clamped = clampPt(candidate);
        return isInBoundsSurface(classifySurface(clamped, hole)) ? clamped : candidate;
      }
    }
  }

  if (pts.length > 0 && isInBoundsSurface(classifySurface(pts[0], hole))) {
    return clampPt(pts[0]);
  }
  return fallback;
}

export function getEffectiveCurveFt(
  baseCurveFt: number,
  effect: EffectCard | null,
  aimedNearBasket: boolean,
  distToBasketFt?: number,
): number {
  const closePuttCurveScale =
    aimedNearBasket && distToBasketFt !== undefined && distToBasketFt < 35
      ? Math.max(0.15, distToBasketFt / 35)
      : 1;
  let curveFt = aimedNearBasket ? baseCurveFt * 0.35 * closePuttCurveScale : baseCurveFt;
  if (!effect) return curveFt;
  if (effect.kind === "extra_turn") {
    if (Math.abs(curveFt) >= 8) {
      curveFt *= 2.8;
    } else {
      curveFt += curveFt < 0 ? -75 : 75;
    }
  } else if (effect.kind === "hard_hyzer") {
    curveFt += aimedNearBasket ? 38 * closePuttCurveScale : 95;
  } else if (effect.kind === "hard_anhyzer") {
    curveFt -= aimedNearBasket ? 38 * closePuttCurveScale : 95;
  }
  return curveFt;
}

function isSoftTouchNearBasket(
  card: DiscThrowCard,
  distToBasket: number,
  angleDiff: number,
  powerFt: number,
  puttEngageDist: number,
): boolean {
  const isPutterOrCanPutt = card.canPutt || card.discType === "putter";
  if (!isPutterOrCanPutt) return false;
  const engageDist = card.discType === "putter" ? Math.max(puttEngageDist, card.powerFt) : puttEngageDist;
  return (
    distToBasket <= Math.min(engageDist, powerFt * 1.12) &&
    angleDiff < getClosePuttAimToleranceRad(distToBasket)
  );
}

function getClosePuttAimToleranceRad(distToBasket: number): number {
  if (distToBasket <= 25) return 0.9;
  if (distToBasket <= 45) return 0.55;
  return 0.36;
}

function getEffectivePowerForShot(
  powerFt: number,
  elevCarryDeltaFt: number,
  aimedNearBasket: boolean,
  distToBasket: number,
): number {
  if (!aimedNearBasket) {
    return Math.max(26, powerFt + elevCarryDeltaFt);
  }
  const elevAdjusted = powerFt + Math.round(elevCarryDeltaFt * 0.4);
  const minPuttPower = Math.max(4, Math.min(powerFt, distToBasket * 0.75));
  const maxPuttPower = distToBasket + Math.min(8, Math.max(2, distToBasket * 0.2));
  return Math.max(minPuttPower, Math.min(maxPuttPower, elevAdjusted));
}

export function computeElevationEffect(
  hole: HoleDefinition,
  aimAngleRad: number,
  powerFt: number,
): {
  carryDeltaFt: number;
  driftLeftFt: number;
  previewLabel?: string;
  outcomeNote?: string;
} {
  if (!hole.elevation || hole.elevation.gradePct <= 0) {
    return { carryDeltaFt: 0, driftLeftFt: 0 };
  }
  const downRad = (hole.elevation.downhillDeg * Math.PI) / 180;
  const downX = Math.cos(downRad);
  const downY = Math.sin(downRad);

  const fwdX = Math.cos(aimAngleRad);
  const fwdY = Math.sin(aimAngleRad);
  const leftX = fwdY;
  const leftY = -fwdX;

  const alongDot = fwdX * downX + fwdY * downY;
  const leftDot = leftX * downX + leftY * downY;
  const grade = hole.elevation.gradePct / 100;

  const carryDeltaFt = Math.round(powerFt * grade * alongDot * 1.95);
  const driftLeftFt = Math.round(powerFt * grade * leftDot * 1.45);

  const parts: string[] = [];
  if (carryDeltaFt >= 8) {
    parts.push(`Downhill +${carryDeltaFt} ft`);
  } else if (carryDeltaFt <= -8) {
    parts.push(`Uphill ${carryDeltaFt} ft`);
  }
  if (Math.abs(driftLeftFt) >= 8) {
    parts.push(`Slope drift ${Math.abs(driftLeftFt)} ft ${driftLeftFt > 0 ? "L" : "R"}`);
  }

  let outcomeNote: string | undefined;
  if (carryDeltaFt >= 8) {
    outcomeNote = `Slope-assisted (+${carryDeltaFt} ft downhill)`;
  } else if (carryDeltaFt <= -8) {
    outcomeNote = `Slope-hindered (${carryDeltaFt} ft uphill)`;
  } else if (Math.abs(driftLeftFt) >= 8) {
    outcomeNote = `Sidehill drift (${Math.abs(driftLeftFt)} ft ${driftLeftFt > 0 ? "left" : "right"})`;
  }

  return {
    carryDeltaFt,
    driftLeftFt,
    previewLabel: parts.length > 0 ? parts.join(" · ") : undefined,
    outcomeNote,
  };
}

export function detectForkRoute(pt: Point, hole: HoleDefinition): string | undefined {
  if (!hole.forkLabels || hole.forkLabels.length === 0) return undefined;
  const matches = hole.forkLabels.filter((f) => {
    const poly = hole.fairways[f.fairwayIndex];
    return poly ? pointInPolygon(pt, poly) : false;
  });
  if (matches.length === 0) return undefined;
  if (matches.length === 1) return matches[0].label;
  // If both forks overlap near tee or green, pick whichever fork label anchor is closer
  let best = matches[0];
  let bestD = dist(pt, best.pos);
  for (let i = 1; i < matches.length; i += 1) {
    const d = dist(pt, matches[i].pos);
    if (d < bestD) {
      bestD = d;
      best = matches[i];
    }
  }
  // Only report route if closer to fork corridor than tee/basket merge
  return bestD <= 230 ? best.label : undefined;
}

export function computeIceSlide(
  touchdown: Point,
  prevPoint: Point,
  powerFt: number,
  rollFt: number,
  effectiveCurveFt: number,
  hole: HoleDefinition,
  captureRadius: number,
  skipTreeCheck = false,
): {
  slidePoints: Point[];
  slideDistanceFt: number;
  holedOutOnSlide: boolean;
  hitTreeOnSlide: { hitPoint: Point; tree: TreeObstacle } | null;
} {
  if (!pointInAnyIceZone(touchdown, hole)) {
    return { slidePoints: [], slideDistanceFt: 0, holedOutOnSlide: false, hitTreeOnSlide: null };
  }

  let heading = angleBetween(prevPoint, touchdown);
  const maxSlideFt = Math.min(140, Math.max(48, Math.round(powerFt * 0.34 + rollFt * 0.5)));
  // Curvature follows throw's natural curve: +curveFt curves left (decreasing angle in canvas coords)
  const curveRatePerFt = Math.max(
    -0.011,
    Math.min(0.011, (effectiveCurveFt / Math.max(120, powerFt)) * 0.024),
  );

  const stepFt = 4;
  const slidePoints: Point[] = [];
  let cur = touchdown;
  let traveled = 0;
  let offIceCoastRemaining = -1;

  while (traveled < maxSlideFt) {
    const nextHeading = heading - curveRatePerFt * stepFt;
    const next: Point = {
      x: cur.x + Math.cos(nextHeading) * stepFt,
      y: cur.y + Math.sin(nextHeading) * stepFt,
    };

    // Check basket chains capture during slide
    if (
      dist(next, hole.basket) <= captureRadius ||
      segmentCircleHit(cur, next, hole.basket, captureRadius * 0.85)
    ) {
      slidePoints.push(hole.basket);
      traveled += dist(cur, hole.basket);
      return {
        slidePoints,
        slideDistanceFt: Math.round(traveled),
        holedOutOnSlide: true,
        hitTreeOnSlide: null,
      };
    }

    // Check tree trunk collision during slide
    if (!skipTreeCheck) {
      for (const tree of hole.trees) {
        const hit = segmentCircleHit(cur, next, tree, tree.trunkRadius + 2.5);
        if (hit) {
          slidePoints.push(hit);
          traveled += dist(cur, hit);
          return {
            slidePoints,
            slideDistanceFt: Math.round(traveled),
            holedOutOnSlide: false,
            hitTreeOnSlide: { hitPoint: hit, tree },
          };
        }
      }
    }

    slidePoints.push(next);
    traveled += stepFt;
    cur = next;
    heading = nextHeading;

    const surface = classifySurface(next, hole);
    if (surface === "water_ob" || surface === "path_ob") {
      break;
    }

    if (!pointInAnyIceZone(next, hole)) {
      if (offIceCoastRemaining < 0) {
        offIceCoastRemaining = 12;
      } else {
        offIceCoastRemaining -= stepFt;
        if (offIceCoastRemaining <= 0) break;
      }
    }
  }

  return {
    slidePoints,
    slideDistanceFt: Math.round(traveled),
    holedOutOnSlide: false,
    hitTreeOnSlide: null,
  };
}

/**
 * Prairie course persistent high wind shift between throws: shifts both speed and direction
 * while staying in a strong 11–21 mph range.
 */
export function shiftPrairieWind(
  current: WindState,
  baseWind: WindState,
  rng: () => number = Math.random,
): WindState {
  const dirStep = (rng() > 0.5 ? 1 : -1) * (20 + Math.round(rng() * 35));
  const speedDelta = Math.round((rng() - 0.45) * 6);
  const nextSpeed = Math.max(11, Math.min(21, Math.round((current.speedMph + baseWind.speedMph) * 0.5) + speedDelta));
  return {
    directionDeg: normalizeDeg(current.directionDeg + dirStep),
    speedMph: nextSpeed,
  };
}

export function getEffectiveWind(
  baseWind: WindState,
  aimAngleRad: number,
  effect: EffectCard | null,
): WindState {
  if (!effect) return baseWind;
  switch (effect.kind) {
    case "tailwind_surge":
      return {
        directionDeg: normalizeDeg((aimAngleRad * 180) / Math.PI),
        speedMph: Math.max(6, Math.min(12, baseWind.speedMph + 4)),
      };
    case "calm_breeze":
      return {
        directionDeg: baseWind.directionDeg,
        speedMph: Math.max(1, Math.round(baseWind.speedMph * 0.25)),
      };
    case "crosswind_twist":
      return {
        directionDeg: normalizeDeg(baseWind.directionDeg + 90),
        speedMph: baseWind.speedMph,
      };
    default:
      return baseWind;
  }
}

function segmentCircleHit(
  a: Point,
  b: Point,
  center: Point,
  radius: number,
): Point | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return null;
  let t = ((center.x - a.x) * dx + (center.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const closest = { x: a.x + t * dx, y: a.y + t * dy };
  if (dist(closest, center) <= radius) {
    return closest;
  }
  return null;
}

function checkFirstTreeHit(
  points: Point[],
  trees: TreeObstacle[],
  startPos: Point,
): { index: number; hitPoint: Point; tree: TreeObstacle } | null {
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    for (const tree of trees) {
      // Ignore a tree we are already standing right next to at launch
      if (dist(startPos, tree) < tree.trunkRadius + 6) continue;
      const hit = segmentCircleHit(a, b, tree, tree.trunkRadius + 2.5);
      if (hit) {
        return { index: i, hitPoint: hit, tree };
      }
    }
  }
  return null;
}

function computeFlightArc(
  start: Point,
  aimAngleRad: number,
  powerFt: number,
  curveFt: number,
  wind: WindState,
  rollFt: number,
  spreadOffsetAlong = 0,
  spreadOffsetCross = 0,
  isClosePutt = false,
): { flightPoints: Point[]; rollPoints: Point[] } {
  const fwdX = Math.cos(aimAngleRad);
  const fwdY = Math.sin(aimAngleRad);
  // Left perpendicular vector (in canvas coords where +y is down, left of aim is (fwdY, -fwdX))
  const leftX = fwdY;
  const leftY = -fwdX;

  const windRad = (wind.directionDeg * Math.PI) / 180;
  const windVecX = Math.cos(windRad) * wind.speedMph;
  const windVecY = Math.sin(windRad) * wind.speedMph;

  // Wind drift scales with power (longer flights hang in the air longer; tap-in putts barely hang)
  const minHang = isClosePutt ? 0.03 : 0.25;
  const hangFactor = Math.min(1.4, Math.max(minHang, powerFt / 220));
  const windDriftX = windVecX * 2.7 * hangFactor;
  const windDriftY = windVecY * 2.7 * hangFactor;

  const minForward = isClosePutt ? 3 : 24;
  const totalForward = Math.max(minForward, powerFt + spreadOffsetAlong);
  const totalCurve = curveFt + spreadOffsetCross;

  const steps = 28;
  const flightPoints: Point[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    // Cubic ease-out forward progression; curve intensifies in the second half (fade)
    const along = totalForward * t;
    const lateral =
      totalCurve * (0.35 * Math.sin(Math.PI * t) + 0.65 * Math.pow(t, 1.75));
    const wx = windDriftX * Math.pow(t, 1.35);
    const wy = windDriftY * Math.pow(t, 1.35);
    flightPoints.push({
      x: start.x + fwdX * along + leftX * lateral + wx,
      y: start.y + fwdY * along + leftY * lateral + wy,
    });
  }

  const rollPoints: Point[] = [];
  if (rollFt > 1) {
    const touchdown = flightPoints[flightPoints.length - 1];
    const prev = flightPoints[flightPoints.length - 3] ?? start;
    const rollAngle = angleBetween(prev, touchdown);
    const rollSteps = 10;
    for (let i = 1; i <= rollSteps; i += 1) {
      const rt = i / rollSteps;
      rollPoints.push({
        x: touchdown.x + Math.cos(rollAngle) * rollFt * rt,
        y: touchdown.y + Math.sin(rollAngle) * rollFt * rt,
      });
    }
  }

  return { flightPoints, rollPoints };
}

export function computeShotPreview(
  startPos: Point,
  currentSurface: SurfaceKind,
  aimAngleRad: number,
  card: DiscThrowCard,
  effect: EffectCard | null,
  wind: WindState,
  hole: HoleDefinition,
  balanceVersion: BalanceVersion = CURRENT_BALANCE_VERSION,
): ShotPreview {
  const fromRough = currentSurface === "rough";
  const effectiveWind = getEffectiveWind(wind, aimAngleRad, effect);
  const puttEngageDist = getPuttEngageDistFt(balanceVersion);
  const chainsBaseFt = getChainsCaptureBaseFt(balanceVersion);
  const basketRadiusFt = getBasketRadiusFt(balanceVersion);

  let powerFt = card.powerFt;
  if (fromRough) powerFt *= 0.88;
  if (effect?.kind === "long_run_up") powerFt *= 1.1;

  // If throwing any putter (putt or approach putter) near the basket, match power gently to the pin distance
  const distToBasket = dist(startPos, hole.basket);
  const angleToBasket = angleBetween(startPos, hole.basket);
  const angleDiff = Math.abs(Math.atan2(Math.sin(aimAngleRad - angleToBasket), Math.cos(aimAngleRad - angleToBasket)));
  const aimedNearBasket = isSoftTouchNearBasket(
    card,
    distToBasket,
    angleDiff,
    powerFt,
    puttEngageDist,
  );
  if (aimedNearBasket) {
    powerFt = Math.min(powerFt, Math.max(4, distToBasket));
  }

  let rollFt = card.rollFt;
  if (effect?.kind === "ground_roller") {
    rollFt += 50;
  }
  if (fromRough && rollFt > 0) {
    rollFt *= 0.72;
  }

  let spread = card.variabilityFt;
  if (fromRough) spread *= 1.2;
  const putterWindMult = balanceVersion >= 2 ? 0.5 : 0.35;
  spread += effectiveWind.speedMph * (card.discType === "putter" ? putterWindMult : 0.85);
  if (effect?.kind === "laser_focus") spread *= 0.65;
  if (aimedNearBasket) {
    const baseFloor = balanceVersion >= 2 ? 0.56 : 0.45;
    const spreadFloor =
      distToBasket < 30 ? Math.max(0.22, (distToBasket / 30) * baseFloor) : baseFloor;
    spread *= Math.max(spreadFloor, Math.min(1, distToBasket / Math.max(40, card.powerFt)));
    if (balanceVersion >= 2 && distToBasket > 60) {
      spread *= 1.06;
    }
  }

  const rawSpreadAlongFt = Math.max(4, Math.round(spread * 1.12));
  const spreadAlongFt =
    aimedNearBasket && distToBasket < 35
      ? Math.min(rawSpreadAlongFt, Math.max(3, Math.round(distToBasket * 0.45 + 3)))
      : rawSpreadAlongFt;
  const spreadCrossFt = Math.max(3, Math.round(spread * 0.92));

  const elev = computeElevationEffect(hole, aimAngleRad, powerFt);
  const effectivePowerFt = getEffectivePowerForShot(
    powerFt,
    elev.carryDeltaFt,
    aimedNearBasket,
    distToBasket,
  );
  const effectiveCurveFt =
    getEffectiveCurveFt(card.curveFt, effect, aimedNearBasket, distToBasket) +
    (aimedNearBasket ? Math.round(elev.driftLeftFt * 0.35) : elev.driftLeftFt);

  const { flightPoints, rollPoints } = computeFlightArc(
    startPos,
    aimAngleRad,
    effectivePowerFt,
    effectiveCurveFt,
    effectiveWind,
    aimedNearBasket ? 0 : rollFt,
    0,
    0,
    aimedNearBasket,
  );

  const touchdown =
    rollPoints.length > 0
      ? rollPoints[rollPoints.length - 1]
      : flightPoints[flightPoints.length - 1];
  const prevForSlide =
    rollPoints.length > 1
      ? rollPoints[rollPoints.length - 2]
      : flightPoints[Math.max(0, flightPoints.length - 3)] ?? startPos;

  const captureRadius =
    (card.canPutt ? chainsBaseFt * Math.max(1, card.puttBonus || 1) : basketRadiusFt) *
    (effect?.kind === "chain_magnet" ? 1.3 : 1);

  const slidePreview = aimedNearBasket
    ? { slidePoints: [], slideDistanceFt: 0, holedOutOnSlide: false, hitTreeOnSlide: null }
    : computeIceSlide(
        touchdown,
        prevForSlide,
        effectivePowerFt,
        rollFt,
        effectiveCurveFt,
        hole,
        captureRadius,
        false,
      );

  const expectedLanding =
    slidePreview.slidePoints.length > 0
      ? slidePreview.slidePoints[slidePreview.slidePoints.length - 1]
      : touchdown;

  const expectedSurface = classifySurface(expectedLanding, hole);
  const treeHit = checkFirstTreeHit(flightPoints, hole.trees, startPos);

  const landingToBasket = dist(expectedLanding, hole.basket);
  const isPuttLine =
    (card.canPutt && landingToBasket <= captureRadius + spreadCrossFt * (balanceVersion >= 2 ? 0.95 : 1.15)) ||
    slidePreview.holedOutOnSlide;
  let puttChancePct = 0;
  if (isPuttLine) {
    if (balanceVersion >= 2) {
      const ratio = Math.max(0, 1 - landingToBasket / (captureRadius + spreadCrossFt * 1.1));
      const areaRatio = Math.min(1, (captureRadius * captureRadius) / Math.max(captureRadius * captureRadius, spreadAlongFt * spreadCrossFt * 0.55));
      puttChancePct = Math.round(Math.min(95, Math.max(15, (0.28 + 0.72 * ratio) * Math.sqrt(areaRatio) * 100)));
    } else {
      const ratio = Math.max(0, 1 - landingToBasket / (captureRadius + spreadCrossFt * 1.2));
      const spreadBonus = Math.min(1, captureRadius / Math.max(captureRadius, spreadAlongFt));
      puttChancePct = Math.round(Math.min(96, Math.max(15, (0.35 + 0.65 * ratio) * spreadBonus * 100)));
    }
  }

  return {
    flightPoints,
    rollPoints,
    slidePoints: slidePreview.slidePoints.length > 0 ? slidePreview.slidePoints : undefined,
    expectedLanding,
    spreadAlongFt,
    spreadCrossFt,
    spreadAngleRad: aimAngleRad,
    expectedSurface,
    effectiveWind,
    isPuttLine,
    puttChancePct,
    fromRough,
    treeWarning: Boolean(treeHit) || Boolean(slidePreview.hitTreeOnSlide),
    slopeCarryDeltaFt: elev.carryDeltaFt || undefined,
    slopeDriftFt: elev.driftLeftFt || undefined,
    slopeLabel: elev.previewLabel,
    aimedRouteLabel: detectForkRoute(expectedLanding, hole) ?? detectForkRoute(touchdown, hole),
    willSlideOnIce: slidePreview.slidePoints.length > 0,
  };
}

/** Sample a point inside the unit disk with gentle center bias (truncated Gaussian feel) */
function sampleUnitDisk(rng: () => number): { u: number; v: number } {
  const angle = rng() * Math.PI * 2;
  // Average of two uniforms gives natural bell-shaped concentration inside [0, 1]
  const r = (rng() + rng()) * 0.5;
  return { u: Math.cos(angle) * r, v: Math.sin(angle) * r };
}

export function resolveThrow(
  startPos: Point,
  lastInBoundsPos: Point,
  currentSurface: SurfaceKind,
  aimAngleRad: number,
  card: DiscThrowCard,
  effect: EffectCard | null,
  wind: WindState,
  hole: HoleDefinition,
  currentHoleStrokes: number,
  rng: () => number = Math.random,
  balanceVersion: BalanceVersion = CURRENT_BALANCE_VERSION,
): ResolvedThrow {
  const preview = computeShotPreview(
    startPos,
    currentSurface,
    aimAngleRad,
    card,
    effect,
    wind,
    hole,
    balanceVersion,
  );

  const fromRough = currentSurface === "rough";
  const puttEngageDist = getPuttEngageDistFt(balanceVersion);
  const chainsBaseFt = getChainsCaptureBaseFt(balanceVersion);
  const basketRadiusFt = getBasketRadiusFt(balanceVersion);

  let powerFt = card.powerFt;
  if (fromRough) powerFt *= 0.88;
  if (effect?.kind === "long_run_up") powerFt *= 1.1;

  const distToBasket = dist(startPos, hole.basket);
  const angleToBasket = angleBetween(startPos, hole.basket);
  const angleDiff = Math.abs(Math.atan2(Math.sin(aimAngleRad - angleToBasket), Math.cos(aimAngleRad - angleToBasket)));
  const aimedNearBasket = isSoftTouchNearBasket(
    card,
    distToBasket,
    angleDiff,
    powerFt,
    puttEngageDist,
  );
  if (aimedNearBasket) {
    powerFt = Math.min(powerFt, Math.max(4, distToBasket));
  }

  let rollFt = card.rollFt;
  if (effect?.kind === "ground_roller") rollFt += 50;
  if (fromRough && rollFt > 0) rollFt *= 0.72;

  const elev = computeElevationEffect(hole, aimAngleRad, powerFt);
  const effectivePowerFt = getEffectivePowerForShot(
    powerFt,
    elev.carryDeltaFt,
    aimedNearBasket,
    distToBasket,
  );
  const effectiveCurveFt =
    getEffectiveCurveFt(card.curveFt, effect, aimedNearBasket, distToBasket) +
    (aimedNearBasket ? Math.round(elev.driftLeftFt * 0.35) : elev.driftLeftFt);

  const { u, v } = sampleUnitDisk(rng);
  const offsetAlong = u * preview.spreadAlongFt;
  const offsetCross = v * preview.spreadCrossFt;

  const { flightPoints: rawFlight, rollPoints: rawRoll } = computeFlightArc(
    startPos,
    aimAngleRad,
    effectivePowerFt,
    effectiveCurveFt,
    preview.effectiveWind,
    aimedNearBasket ? 0 : rollFt,
    offsetAlong,
    offsetCross,
    aimedNearBasket,
  );

  let flightPoints = rawFlight;
  let rollPoints = rawRoll;
  let slidePoints: Point[] = [];
  let slideDistanceFt = 0;
  let treeHitSpot: Point | undefined;
  let hitTree = false;

  const treeHit = checkFirstTreeHit(flightPoints, hole.trees, startPos);
  if (treeHit) {
    hitTree = true;
    treeHitSpot = treeHit.hitPoint;
    if (effect?.kind === "tree_shield") {
      // Lucky Kick: glance forward with 70% of remaining flight
      const kept = flightPoints.slice(0, treeHit.index);
      const deflectDir = aimAngleRad + (rng() > 0.5 ? 0.25 : -0.25);
      const remDist = dist(treeHit.hitPoint, flightPoints[flightPoints.length - 1]) * 0.65;
      const deflectEnd = {
        x: treeHit.hitPoint.x + Math.cos(deflectDir) * remDist,
        y: treeHit.hitPoint.y + Math.sin(deflectDir) * remDist,
      };
      kept.push(treeHit.hitPoint, deflectEnd);
      flightPoints = kept;
      rollPoints = [];
    } else {
      const kept = flightPoints.slice(0, treeHit.index);
      const kickAngle = angleBetween(treeHit.tree, treeHit.hitPoint) + (rng() - 0.5) * 0.8;
      const dropPt = {
        x: treeHit.hitPoint.x + Math.cos(kickAngle) * (10 + rng() * 14),
        y: treeHit.hitPoint.y + Math.sin(kickAngle) * (10 + rng() * 14),
      };
      kept.push(treeHit.hitPoint, dropPt);
      flightPoints = kept;
      rollPoints = [];
    }
  }

  // Check basket capture along final segment (for puttable cards or lucky direct ace!)
  const captureRadius =
    (card.canPutt ? chainsBaseFt * Math.max(1, card.puttBonus || 1) : basketRadiusFt) *
    (effect?.kind === "chain_magnet" ? 1.3 : 1);

  // Check if disc lands on a Snow ice zone (and didn't already hit a tree mid-air)
  let holedOutOnSlide = false;
  if (!hitTree && !aimedNearBasket) {
    const preSlideEnd =
      rollPoints.length > 0
        ? rollPoints[rollPoints.length - 1]
        : flightPoints[flightPoints.length - 1];
    const preSlidePrev =
      rollPoints.length > 1
        ? rollPoints[rollPoints.length - 2]
        : flightPoints[Math.max(0, flightPoints.length - 3)] ?? startPos;
    const slideResult = computeIceSlide(
      preSlideEnd,
      preSlidePrev,
      effectivePowerFt,
      rollFt,
      effectiveCurveFt,
      hole,
      captureRadius,
      false,
    );
    if (slideResult.slidePoints.length > 0) {
      slidePoints = slideResult.slidePoints;
      slideDistanceFt = slideResult.slideDistanceFt;
      holedOutOnSlide = slideResult.holedOutOnSlide;
      if (slideResult.hitTreeOnSlide) {
        hitTree = true;
        treeHitSpot = slideResult.hitTreeOnSlide.hitPoint;
      }
    }
  }

  const allPts = [...flightPoints, ...rollPoints, ...slidePoints];
  const finalLanding = allPts[allPts.length - 1];

  // Check if the disc finishes or passes closely into chains
  const landedNearChains = holedOutOnSlide || dist(finalLanding, hole.basket) <= captureRadius;
  let passedThroughChains = false;
  const passThroughScale = balanceVersion >= 2 ? 0.78 : 0.82;
  if (card.canPutt && !hitTree) {
    const tailStart = Math.max(1, Math.floor(allPts.length * 0.65));
    for (let i = tailStart; i < allPts.length; i += 1) {
      if (segmentCircleHit(allPts[i - 1], allPts[i], hole.basket, captureRadius * passThroughScale)) {
        passedThroughChains = true;
        break;
      }
    }
  }

  const strokesBase = currentHoleStrokes + 1;
  const routeLabel = detectForkRoute(finalLanding, hole);
  const slopeSuffix = elev.outcomeNote ? ` · ${elev.outcomeNote}` : "";
  const slideSuffix = slideDistanceFt > 0 ? ` · Slid ${slideDistanceFt} ft on ice` : "";

  if (landedNearChains || passedThroughChains) {
    const clippedFlight =
      slidePoints.length > 0
        ? flightPoints
        : [...flightPoints.slice(0, Math.max(2, flightPoints.length - 2)), hole.basket];
    const distMoved = Math.round(dist(startPos, hole.basket));
    const aceText =
      strokesBase === 1
        ? `ACE! Hole-in-one right into the chains!${slideSuffix}${slopeSuffix}`
        : holedOutOnSlide
          ? `Slid ${slideDistanceFt} ft on ice straight into the chains! Hole complete.`
          : `In the chains! Hole complete.${slopeSuffix}`;
    return {
      flightPoints: clippedFlight,
      rollPoints: slidePoints.length > 0 ? rollPoints : [],
      slidePoints: slidePoints.length > 0 ? slidePoints : undefined,
      slideDistanceFt: slideDistanceFt || undefined,
      slopeCarryDeltaFt: elev.carryDeltaFt || undefined,
      slopeNote: elev.outcomeNote,
      routeLabel,
      landingPoint: hole.basket,
      nextDiscPos: hole.basket,
      outcome: "chains",
      penaltyStrokes: 0,
      holeStrokesAfter: strokesBase,
      distanceTraveledFt: distMoved,
      distanceToBasketFt: 0,
      message: aceText,
      holedOut: true,
    };
  }

  const clampedLanding: Point = {
    x: Math.max(10, Math.min(hole.width - 10, finalLanding.x)),
    y: Math.max(10, Math.min(hole.height - 10, finalLanding.y)),
  };

  const surface = classifySurface(finalLanding, hole);
  const distMoved = Math.round(dist(startPos, clampedLanding));

  if (surface === "water_ob" || surface === "path_ob") {
    const label = surface === "water_ob" ? "Water OB" : "Path OB";
    const holeStrokesAfter = strokesBase + 1;
    const obLie = findLastInBoundsPointOnPath(allPts, hole, lastInBoundsPos);
    const remDist = Math.round(dist(obLie, hole.basket));
    const obPrefix =
      slideDistanceFt > 0
        ? `Slid ${slideDistanceFt} ft on ice into ${label}!`
        : `${label}!`;
    return {
      flightPoints,
      rollPoints,
      slidePoints: slidePoints.length > 0 ? slidePoints : undefined,
      slideDistanceFt: slideDistanceFt || undefined,
      slopeCarryDeltaFt: elev.carryDeltaFt || undefined,
      slopeNote: elev.outcomeNote,
      routeLabel,
      landingPoint: clampedLanding,
      nextDiscPos: obLie,
      outcome: surface,
      penaltyStrokes: 1,
      holeStrokesAfter,
      obSpot: clampedLanding,
      treeHitSpot,
      distanceTraveledFt: distMoved,
      distanceToBasketFt: remDist,
      message: `${obPrefix} +1 penalty stroke — playing from last in-bounds spot (${remDist} ft to pin).${slopeSuffix}`,
      holedOut: false,
    };
  }

  const outcome: ThrowOutcomeKind = hitTree
    ? "tree_hit"
    : surface === "fairway" || surface === "ice"
      ? "fairway"
      : "rough";

  const remDist = Math.round(dist(clampedLanding, hole.basket));
  let message = "";
  if (hitTree) {
    message =
      slideDistanceFt > 0
        ? `Slid ${slideDistanceFt} ft on ice into a tree (${distMoved} ft) — ${remDist} ft to pin.${slopeSuffix}`
        : effect?.kind === "tree_shield"
          ? `Lucky Kick! Glanced off a tree (${distMoved} ft) — ${remDist} ft to pin.${slopeSuffix}`
          : `Tree Hit! Deflected after ${distMoved} ft — ${remDist} ft to pin.${slopeSuffix}`;
  } else if (slideDistanceFt > 0) {
    message =
      surface === "ice"
        ? `Slid ${slideDistanceFt} ft on ice (${distMoved} ft total) — stopped on ice, ${remDist} ft to pin.${slopeSuffix}`
        : outcome === "fairway"
          ? `Slid ${slideDistanceFt} ft on ice onto clean fairway (${distMoved} ft) — ${remDist} ft to pin.${slopeSuffix}`
          : `Slid ${slideDistanceFt} ft on ice into rough (${distMoved} ft) — -12% power next throw, ${remDist} ft to pin.${slopeSuffix}`;
  } else if (outcome === "fairway") {
    message = `Clean fairway lie (${distMoved} ft) — ${remDist} ft to pin.${slopeSuffix}`;
  } else {
    message = `Landed in rough (${distMoved} ft) — -12% power next throw, ${remDist} ft to pin.${slopeSuffix}`;
  }

  return {
    flightPoints,
    rollPoints,
    slidePoints: slidePoints.length > 0 ? slidePoints : undefined,
    slideDistanceFt: slideDistanceFt || undefined,
    slopeCarryDeltaFt: elev.carryDeltaFt || undefined,
    slopeNote: elev.outcomeNote,
    routeLabel,
    landingPoint: clampedLanding,
    nextDiscPos: clampedLanding,
    outcome,
    penaltyStrokes: 0,
    holeStrokesAfter: strokesBase,
    treeHitSpot,
    distanceTraveledFt: distMoved,
    distanceToBasketFt: remDist,
    message,
    holedOut: false,
  };
}

export function formatScoreVsPar(diff: number): string {
  if (diff === 0) return "E";
  return diff > 0 ? `+${diff}` : `${diff}`;
}

export function getHoleScoreLabel(strokes: number, par: number): { label: string; tone: "gold" | "emerald" | "slate" | "amber" | "rose" } {
  if (strokes === 1) return { label: "ACE!", tone: "gold" };
  const diff = strokes - par;
  if (diff <= -3) return { label: "Albatross", tone: "gold" };
  if (diff === -2) return { label: "Eagle", tone: "gold" };
  if (diff === -1) return { label: "Birdie", tone: "emerald" };
  if (diff === 0) return { label: "Par", tone: "slate" };
  if (diff === 1) return { label: "Bogey", tone: "amber" };
  if (diff === 2) return { label: "Double Bogey", tone: "rose" };
  return { label: `+${diff}`, tone: "rose" };
}
