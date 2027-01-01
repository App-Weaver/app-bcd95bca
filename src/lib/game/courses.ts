import {
  GRANITE_PEAK_HOLES,
  MEADOWBROOK_HOLES,
  SALTWIND_BLUFFS_HOLES,
  WHISPERING_WOODS_HOLES,
} from "./courses-extra";
import { REDWOOD_CANYON_HOLES, SERPENT_RIVER_HOLES } from "./courses-master";
import { MOUNTAIN_HOLES, PRAIRIE_HOLES, SNOW_HOLES } from "./courses-hazards";
import { createSeededRng, getLocalDateKey } from "./daily";
import {
  CURRENT_BALANCE_VERSION,
  type BalanceVersion,
  type CourseDefinition,
  type CourseId,
  type HoleDefinition,
  type MetaProgress,
  type Point,
  type Polygon,
  type StandardCourseId,
  type TreeKind,
  type TreeObstacle,
} from "./types";

function rectPoly(x: number, y: number, w: number, h: number): Polygon {
  return [
    { x, y },
    { x: x + w, y },
    { x: x + w, y: y + h },
    { x, y: y + h },
  ];
}

function circlePoly(cx: number, cy: number, rx: number, ry: number, segments = 18): Polygon {
  const pts: Point[] = [];
  for (let i = 0; i < segments; i += 1) {
    const a = (i / segments) * Math.PI * 2;
    pts.push({ x: Math.round(cx + Math.cos(a) * rx), y: Math.round(cy + Math.sin(a) * ry) });
  }
  return pts;
}

const PINECREST_HOLES: HoleDefinition[] = [
  // Hole 1: Meadow Opener — Par 3, 285 ft
  {
    number: 1,
    name: "Meadow Opener",
    par: 3,
    distanceFt: 285,
    width: 360,
    height: 440,
    tee: { x: 180, y: 380 },
    basket: { x: 180, y: 95 },
    fairways: [
      [
        { x: 135, y: 405 },
        { x: 225, y: 405 },
        { x: 245, y: 245 },
        { x: 235, y: 70 },
        { x: 125, y: 70 },
        { x: 115, y: 245 },
      ],
    ],
    waterOb: [],
    pathOb: [rectPoly(18, 40, 26, 370)],
    trees: [
      { x: 95, y: 280, trunkRadius: 7, canopyRadius: 22, kind: "pine" },
      { x: 102, y: 175, trunkRadius: 8, canopyRadius: 24, kind: "oak" },
      { x: 268, y: 300, trunkRadius: 7, canopyRadius: 22, kind: "pine" },
      { x: 258, y: 195, trunkRadius: 8, canopyRadius: 25, kind: "oak" },
      { x: 245, y: 115, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
      { x: 115, y: 95, trunkRadius: 7, canopyRadius: 21, kind: "pine" },
    ],
    baseWind: { directionDeg: 35, speedMph: 4 },
    tip: "Open starter fairway—watch the OB walking path down the left.",
  },

  // Hole 2: Dogleg Right — Par 3, 310 ft
  {
    number: 2,
    name: "Dogleg Pines",
    par: 3,
    distanceFt: 310,
    width: 420,
    height: 440,
    tee: { x: 125, y: 385 },
    basket: { x: 300, y: 120 },
    fairways: [
      [
        { x: 85, y: 405 },
        { x: 165, y: 405 },
        { x: 195, y: 240 },
        { x: 345, y: 165 },
        { x: 335, y: 80 },
        { x: 240, y: 90 },
        { x: 115, y: 200 },
      ],
    ],
    waterOb: [],
    pathOb: [
      [
        { x: 28, y: 390 },
        { x: 54, y: 390 },
        { x: 64, y: 165 },
        { x: 240, y: 34 },
        { x: 224, y: 14 },
        { x: 38, y: 150 },
      ],
    ],
    trees: [
      { x: 225, y: 290, trunkRadius: 8, canopyRadius: 24, kind: "pine" },
      { x: 250, y: 240, trunkRadius: 8, canopyRadius: 25, kind: "pine" },
      { x: 210, y: 235, trunkRadius: 7, canopyRadius: 21, kind: "pine" },
      { x: 285, y: 225, trunkRadius: 7, canopyRadius: 22, kind: "oak" },
      { x: 95, y: 250, trunkRadius: 7, canopyRadius: 22, kind: "oak" },
      { x: 155, y: 120, trunkRadius: 8, canopyRadius: 24, kind: "oak" },
      { x: 355, y: 110, trunkRadius: 7, canopyRadius: 21, kind: "pine" },
    ],
    baseWind: { directionDeg: 145, speedMph: 6 },
    tip: "An Anhyzer driver bends right around the pine corner; avoid the outer OB path.",
  },

  // Hole 3: Creek Crossing — Par 4, 440 ft
  {
    number: 3,
    name: "Creek Crossing",
    par: 4,
    distanceFt: 440,
    width: 400,
    height: 560,
    tee: { x: 195, y: 510 },
    basket: { x: 215, y: 72 },
    fairways: [
      [
        { x: 145, y: 530 },
        { x: 245, y: 530 },
        { x: 265, y: 315 },
        { x: 125, y: 325 },
      ],
      [
        { x: 130, y: 245 },
        { x: 275, y: 235 },
        { x: 275, y: 50 },
        { x: 145, y: 50 },
      ],
    ],
    waterOb: [
      [
        { x: 0, y: 315 },
        { x: 135, y: 322 },
        { x: 270, y: 300 },
        { x: 400, y: 312 },
        { x: 400, y: 248 },
        { x: 265, y: 236 },
        { x: 130, y: 256 },
        { x: 0, y: 245 },
      ],
    ],
    pathOb: [],
    trees: [
      { x: 105, y: 425, trunkRadius: 8, canopyRadius: 24, kind: "oak" },
      { x: 295, y: 410, trunkRadius: 8, canopyRadius: 24, kind: "pine" },
      { x: 110, y: 175, trunkRadius: 8, canopyRadius: 24, kind: "pine" },
      { x: 295, y: 165, trunkRadius: 8, canopyRadius: 24, kind: "oak" },
      { x: 165, y: 115, trunkRadius: 6, canopyRadius: 19, kind: "pine" },
      { x: 268, y: 95, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
    ],
    baseWind: { directionDeg: 270, speedMph: 7 },
    tip: "Lay up short of the creek or combine Long Run Up to carry the 265 ft water hazard!",
  },

  // Hole 4: Timber Alley — Par 3, 270 ft
  {
    number: 4,
    name: "Timber Alley",
    par: 3,
    distanceFt: 270,
    width: 340,
    height: 410,
    tee: { x: 170, y: 355 },
    basket: { x: 170, y: 85 },
    fairways: [
      [
        { x: 140, y: 375 },
        { x: 200, y: 375 },
        { x: 202, y: 65 },
        { x: 138, y: 65 },
      ],
    ],
    waterOb: [],
    pathOb: [rectPoly(296, 35, 26, 345)],
    trees: [
      { x: 120, y: 295, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 220, y: 295, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 122, y: 225, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 218, y: 220, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 124, y: 150, trunkRadius: 7, canopyRadius: 22, kind: "oak" },
      { x: 216, y: 155, trunkRadius: 7, canopyRadius: 22, kind: "oak" },
      { x: 90, y: 185, trunkRadius: 8, canopyRadius: 24, kind: "pine" },
      { x: 255, y: 185, trunkRadius: 8, canopyRadius: 24, kind: "pine" },
    ],
    baseWind: { directionDeg: 0, speedMph: 3 },
    tip: "Tight wooded tunnel—Flat Fairway, Mid-Range, or a low Roller thread the gap cleanly.",
  },

  // Hole 5: Lakeside Hyzer — Par 3, 325 ft
  {
    number: 5,
    name: "Lakeside Hyzer",
    par: 3,
    distanceFt: 325,
    width: 440,
    height: 450,
    tee: { x: 300, y: 390 },
    basket: { x: 135, y: 110 },
    fairways: [
      [
        { x: 260, y: 410 },
        { x: 345, y: 410 },
        { x: 355, y: 235 },
        { x: 250, y: 115 },
        { x: 105, y: 75 },
        { x: 95, y: 165 },
        { x: 240, y: 265 },
      ],
    ],
    waterOb: [
      [
        { x: 0, y: 450 },
        { x: 220, y: 450 },
        { x: 215, y: 280 },
        { x: 80, y: 195 },
        { x: 0, y: 200 },
      ],
    ],
    pathOb: [],
    trees: [
      { x: 365, y: 315, trunkRadius: 8, canopyRadius: 24, kind: "oak" },
      { x: 360, y: 215, trunkRadius: 8, canopyRadius: 25, kind: "pine" },
      { x: 295, y: 145, trunkRadius: 7, canopyRadius: 22, kind: "pine" },
      { x: 185, y: 80, trunkRadius: 7, canopyRadius: 21, kind: "oak" },
      { x: 80, y: 110, trunkRadius: 7, canopyRadius: 22, kind: "pine" },
    ],
    baseWind: { directionDeg: 210, speedMph: 8 },
    tip: "Play a wide Hyzer over the right bank, or gamble straight over the lake edge.",
  },

  // Hole 6: Switchback Ridge — Par 4, 475 ft
  {
    number: 6,
    name: "Switchback Ridge",
    par: 4,
    distanceFt: 475,
    width: 440,
    height: 580,
    tee: { x: 145, y: 525 },
    basket: { x: 175, y: 68 },
    fairways: [
      [
        { x: 105, y: 545 },
        { x: 195, y: 545 },
        { x: 335, y: 350 },
        { x: 325, y: 250 },
        { x: 235, y: 110 },
        { x: 225, y: 45 },
        { x: 125, y: 45 },
        { x: 130, y: 135 },
        { x: 235, y: 295 },
        { x: 110, y: 430 },
      ],
    ],
    waterOb: [],
    pathOb: [
      [
        { x: 375, y: 555 },
        { x: 405, y: 555 },
        { x: 395, y: 250 },
        { x: 365, y: 250 },
      ],
      [
        { x: 28, y: 300 },
        { x: 56, y: 300 },
        { x: 56, y: 45 },
        { x: 28, y: 45 },
      ],
    ],
    trees: [
      { x: 150, y: 335, trunkRadius: 8, canopyRadius: 24, kind: "oak" },
      { x: 125, y: 270, trunkRadius: 9, canopyRadius: 26, kind: "oak" },
      { x: 170, y: 240, trunkRadius: 7, canopyRadius: 21, kind: "pine" },
      { x: 315, y: 170, trunkRadius: 8, canopyRadius: 24, kind: "pine" },
      { x: 265, y: 445, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 255, y: 90, trunkRadius: 7, canopyRadius: 20, kind: "oak" },
    ],
    baseWind: { directionDeg: 85, speedMph: 7 },
    tip: "Classic S-curve par 4: bend right to the landing zone, then Hyzer home.",
  },

  // Hole 7: Island Green — Par 3, 245 ft
  {
    number: 7,
    name: "Island Green",
    par: 3,
    distanceFt: 245,
    width: 380,
    height: 400,
    tee: { x: 190, y: 345 },
    basket: { x: 190, y: 100 },
    fairways: [
      rectPoly(140, 295, 100, 75),
      circlePoly(190, 105, 62, 54, 20),
    ],
    waterOb: [
      [
        { x: 35, y: 278 },
        { x: 345, y: 278 },
        { x: 345, y: 28 },
        { x: 35, y: 28 },
      ],
    ],
    pathOb: [],
    trees: [
      { x: 112, y: 318, trunkRadius: 7, canopyRadius: 21, kind: "pine" },
      { x: 268, y: 318, trunkRadius: 7, canopyRadius: 21, kind: "pine" },
    ],
    baseWind: { directionDeg: 320, speedMph: 9 },
    tip: "Land on the island fairway (fairway overrides surrounding water!). Laser Focus or Calm Breeze shine here.",
  },

  // Hole 8: Windy Valley — Par 4, 490 ft
  {
    number: 8,
    name: "Windy Valley",
    par: 4,
    distanceFt: 490,
    width: 420,
    height: 600,
    tee: { x: 210, y: 545 },
    basket: { x: 210, y: 55 },
    fairways: [
      [
        { x: 155, y: 565 },
        { x: 265, y: 565 },
        { x: 295, y: 340 },
        { x: 265, y: 40 },
        { x: 155, y: 40 },
        { x: 125, y: 340 },
      ],
    ],
    waterOb: [
      [
        { x: 0, y: 430 },
        { x: 88, y: 420 },
        { x: 84, y: 155 },
        { x: 0, y: 140 },
      ],
    ],
    pathOb: [rectPoly(334, 45, 30, 515)],
    trees: [
      { x: 145, y: 410, trunkRadius: 7, canopyRadius: 22, kind: "oak" },
      { x: 280, y: 390, trunkRadius: 7, canopyRadius: 22, kind: "pine" },
      { x: 165, y: 235, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 268, y: 210, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 155, y: 95, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
    ],
    baseWind: { directionDeg: 10, speedMph: 14 },
    tip: "Heavy 14 mph crosswind! Compensate your aim or deploy a Wind effect card.",
  },

  // Hole 9: Championship Finale — Par 5, 620 ft
  {
    number: 9,
    name: "Championship Finale",
    par: 5,
    distanceFt: 620,
    width: 480,
    height: 700,
    tee: { x: 140, y: 650 },
    basket: { x: 325, y: 68 },
    fairways: [
      [
        { x: 95, y: 670 },
        { x: 190, y: 670 },
        { x: 260, y: 460 },
        { x: 210, y: 310 },
        { x: 380, y: 160 },
        { x: 375, y: 42 },
        { x: 265, y: 42 },
        { x: 270, y: 140 },
        { x: 120, y: 295 },
        { x: 155, y: 465 },
      ],
    ],
    waterOb: [
      [
        { x: 275, y: 510 },
        { x: 480, y: 510 },
        { x: 480, y: 255 },
        { x: 290, y: 275 },
      ],
    ],
    pathOb: [
      [
        { x: 26, y: 660 },
        { x: 54, y: 660 },
        { x: 58, y: 160 },
        { x: 215, y: 35 },
        { x: 195, y: 18 },
        { x: 32, y: 145 },
      ],
    ],
    trees: [
      { x: 105, y: 515, trunkRadius: 8, canopyRadius: 24, kind: "pine" },
      { x: 240, y: 375, trunkRadius: 8, canopyRadius: 24, kind: "oak" },
      { x: 125, y: 225, trunkRadius: 8, canopyRadius: 24, kind: "oak" },
      { x: 245, y: 195, trunkRadius: 7, canopyRadius: 22, kind: "pine" },
      { x: 395, y: 125, trunkRadius: 8, canopyRadius: 24, kind: "pine" },
      { x: 272, y: 95, trunkRadius: 6, canopyRadius: 19, kind: "pine" },
      { x: 365, y: 62, trunkRadius: 7, canopyRadius: 20, kind: "oak" },
    ],
    baseWind: { directionDeg: 295, speedMph: 10 },
    tip: "Signature Par 5: navigate past the lake and outer OB path to finish strong!",
  },
];

function mirrorPolygon(poly: Polygon, width: number): Polygon {
  return poly.map((p) => ({ x: width - p.x, y: p.y }));
}

function mirrorTree(tree: TreeObstacle, width: number): TreeObstacle {
  return { ...tree, x: width - tree.x };
}

function buildDailyHoles(
  dateKey: string,
  balanceVersion: BalanceVersion = CURRENT_BALANCE_VERSION,
): HoleDefinition[] {
  const rng = createSeededRng(`discards-daily-9:${dateKey}`);
  // Deterministic order: keep a smooth flow (mix of par 3/4, always finish with a par 4/5)
  const indices = [0, 1, 2, 3, 4, 5, 6, 7];
  for (let i = indices.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  indices.push(8); // Championship Finale stays Hole 9

  const baseCourse =
    balanceVersion === 1
      ? LEGACY_STANDARD_COURSES["pinecrest-9"]
      : STANDARD_COURSES["pinecrest-9"];

  return indices.map((baseIdx, slot) => {
    const base = baseCourse.holes[baseIdx];
    const shouldMirror = rng() > 0.5;
    const windShiftDeg = Math.round(rng() * 360);
    const windSpeedMph = Math.min(16, Math.max(3, Math.round(base.baseWind.speedMph + (rng() * 6 - 3))));

    const mirrored: HoleDefinition = shouldMirror
      ? {
          ...base,
          number: slot + 1,
          tee: { x: base.width - base.tee.x, y: base.tee.y },
          basket: { x: base.width - base.basket.x, y: base.basket.y },
          fairways: base.fairways.map((p) => mirrorPolygon(p, base.width)),
          waterOb: base.waterOb.map((p) => mirrorPolygon(p, base.width)),
          pathOb: base.pathOb.map((p) => mirrorPolygon(p, base.width)),
          trees: base.trees.map((t) => mirrorTree(t, base.width)),
          baseWind: { directionDeg: windShiftDeg, speedMph: windSpeedMph },
        }
      : {
          ...base,
          number: slot + 1,
          baseWind: { directionDeg: windShiftDeg, speedMph: windSpeedMph },
        };

    return mirrored;
  });
}

export const STANDARD_COURSE_IDS: StandardCourseId[] = [
  "pinecrest-9",
  "meadowbrook-9",
  "whispering-woods-9",
  "saltwind-bluffs-9",
  "granite-peak-9",
  "redwood-canyon-9",
  "serpent-river-9",
  "mountain-9",
  "prairie-9",
  "snow-9",
];

export const ALL_COURSE_IDS: CourseId[] = [...STANDARD_COURSE_IDS, "daily-9"];

export function isStandardCourseId(value: unknown): value is StandardCourseId {
  return typeof value === "string" && (STANDARD_COURSE_IDS as string[]).includes(value);
}

export function isValidCourseId(value: unknown): value is CourseId {
  return typeof value === "string" && (ALL_COURSE_IDS as string[]).includes(value);
}

function pointInPolyLocal(pt: Point, poly: Polygon): boolean {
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

function nearAnyPoly(pt: Point, polys: Polygon[], pad: number): boolean {
  if (polys.length === 0) return false;
  const probes: Point[] =
    pad > 0
      ? [
          pt,
          { x: pt.x + pad, y: pt.y },
          { x: pt.x - pad, y: pt.y },
          { x: pt.x, y: pt.y + pad },
          { x: pt.x, y: pt.y - pad },
          { x: pt.x + pad * 0.7, y: pt.y + pad * 0.7 },
          { x: pt.x - pad * 0.7, y: pt.y - pad * 0.7 },
          { x: pt.x + pad * 0.7, y: pt.y - pad * 0.7 },
          { x: pt.x - pad * 0.7, y: pt.y + pad * 0.7 },
        ]
      : [pt];
  for (const poly of polys) {
    for (const p of probes) {
      if (pointInPolyLocal(p, poly)) return true;
    }
  }
  return false;
}

const ALL_TREE_KINDS: TreeKind[] = ["pine", "oak", "birch", "maple", "cypress", "willow"];

const COURSE_TREE_KIND: Record<StandardCourseId, TreeKind> = {
  "pinecrest-9": "pine",
  "meadowbrook-9": "oak",
  "whispering-woods-9": "birch",
  "saltwind-bluffs-9": "cypress",
  "granite-peak-9": "pine",
  "redwood-canyon-9": "maple",
  "serpent-river-9": "willow",
  "mountain-9": "pine",
  "prairie-9": "oak",
  "snow-9": "cypress",
};

/**
 * Deterministically populates abundant woodland trees strictly outside fairways,
 * water OB, path OB, tee pads, and baskets. Uses the course's signature tree variety
 * for ~90% of trees and mixes in ~10% accent trees of other varieties.
 */
function populateRoughWoodlands(
  holes: HoleDefinition[],
  courseId: StandardCourseId,
): HoleDefinition[] {
  const courseTreeKind = COURSE_TREE_KIND[courseId];
  const otherKinds = ALL_TREE_KINDS.filter((k) => k !== courseTreeKind);

  return holes.map((hole) => {
    const rng = createSeededRng(`${courseId}-rough-woods-h${hole.number}`);
    const pickKind = (): TreeKind =>
      rng() < 0.1 ? otherKinds[Math.floor(rng() * otherKinds.length)] : courseTreeKind;

    // Unify hand-placed trees to the course's 90/10 species mix
    const trees: TreeObstacle[] = hole.trees.map((t) => ({
      ...t,
      kind: pickKind(),
    }));

    const stepX = 32;
    const stepY = 32;
    const margin = 22;

    for (let gy = margin; gy <= hole.height - margin; gy += stepY) {
      for (let gx = margin; gx <= hole.width - margin; gx += stepX) {
        // High density (~82% fill) so the rough feels like a lush forest
        if (rng() > 0.82) continue;

        const cx = Math.round(gx + (rng() - 0.5) * 20);
        const cy = Math.round(gy + (rng() - 0.5) * 20);
        if (cx < margin || cx > hole.width - margin || cy < margin || cy > hole.height - margin) {
          continue;
        }
        const pt: Point = { x: cx, y: cy };

        // Keep clear of tee and basket
        if (Math.hypot(cx - hole.tee.x, cy - hole.tee.y) < 46) continue;
        if (Math.hypot(cx - hole.basket.x, cy - hole.basket.y) < 44) continue;

        // Strictly outside fairways, water OB, and path OB
        if (nearAnyPoly(pt, hole.fairways, 16)) continue;
        if (nearAnyPoly(pt, hole.waterOb, 12)) continue;
        if (nearAnyPoly(pt, hole.pathOb, 12)) continue;

        const kind = pickKind();
        const canopyRadius =
          kind === "cypress"
            ? Math.round(16 + rng() * 6)
            : kind === "birch"
              ? Math.round(15 + rng() * 6)
              : Math.round(17 + rng() * 8);
        const trunkRadius = Math.max(6, Math.round(canopyRadius * 0.32));

        // Avoid stacking directly on top of another tree
        let tooClose = false;
        for (const existing of trees) {
          const minDist = (existing.canopyRadius + canopyRadius) * 0.68;
          if (Math.hypot(cx - existing.x, cy - existing.y) < minDist) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;

        trees.push({ x: cx, y: cy, trunkRadius, canopyRadius, kind });
      }
    }

    return { ...hole, trees };
  });
}

function polygonCentroid(poly: Polygon): Point {
  let sx = 0;
  let sy = 0;
  for (const p of poly) {
    sx += p.x;
    sy += p.y;
  }
  return { x: sx / Math.max(1, poly.length), y: sy / Math.max(1, poly.length) };
}

function tightenFairwayPoly(poly: Polygon, tee: Point, basket: Point): Polygon {
  const c = polygonCentroid(poly);
  const shrunk = poly.map((p) => {
    const nearKeySpot =
      Math.hypot(p.x - tee.x, p.y - tee.y) < 52 ||
      Math.hypot(p.x - basket.x, p.y - basket.y) < 46;
    const factor = nearKeySpot ? 0.96 : 0.87;
    return {
      x: Math.round(c.x + (p.x - c.x) * factor),
      y: Math.round(c.y + (p.y - c.y) * factor),
    };
  });
  const teeWasIn = pointInPolyLocal(tee, poly);
  const basketWasIn = pointInPolyLocal(basket, poly);
  if ((teeWasIn && !pointInPolyLocal(tee, shrunk)) || (basketWasIn && !pointInPolyLocal(basket, shrunk))) {
    return poly;
  }
  return shrunk;
}

function expandHazardPoly(poly: Polygon, hole: HoleDefinition, scale = 1.18): Polygon {
  const c = polygonCentroid(poly);
  const teeWasIn = pointInPolyLocal(hole.tee, poly);
  const basketWasIn = pointInPolyLocal(hole.basket, poly);
  const expanded = poly.map((p) => ({
    x: Math.max(4, Math.min(hole.width - 4, Math.round(c.x + (p.x - c.x) * scale))),
    y: Math.max(4, Math.min(hole.height - 4, Math.round(c.y + (p.y - c.y) * scale))),
  }));
  // Never expand an OB polygon onto a tee or basket that wasn't already inside it (e.g. island lakes)
  if ((!teeWasIn && pointInPolyLocal(hole.tee, expanded)) || (!basketWasIn && pointInPolyLocal(hole.basket, expanded))) {
    return poly;
  }
  return expanded;
}

/**
 * Global difficulty rebalance (Balance v2):
 * - Lowers par by 1 stroke on 6 of 9 holes per course (6 strokes tougher per round)
 * - Tightens fairway corridors (~13% narrower)
 * - Expands water OB and path OB bands (~18% wider)
 * - Adds 5-7 extra guardian / fairway-edge trees per hole (with safe tee & basket clearances)
 */
function applyHarderBalance(
  holes: HoleDefinition[],
  courseId: StandardCourseId,
): HoleDefinition[] {
  const courseTreeKind = COURSE_TREE_KIND[courseId];
  const otherKinds = ALL_TREE_KINDS.filter((k) => k !== courseTreeKind);

  // Pick 6 of 9 holes to lower par by 1: prioritize all par >= 4 holes first, then shortest par 3s
  const ranked = holes
    .map((h, idx) => ({
      idx,
      par: h.par,
      score: (h.par >= 5 ? 0 : h.par === 4 ? 1000 : 2000) + h.distanceFt,
    }))
    .sort((a, b) => a.score - b.score);
  const dropParIndices = new Set(ranked.slice(0, 6).map((r) => r.idx));

  return holes.map((hole, idx) => {
    const rng = createSeededRng(`${courseId}-harder-v2-h${hole.number}`);
    const newPar = dropParIndices.has(idx) ? Math.max(2, hole.par - 1) : hole.par;
    const tightFairways = hole.fairways.map((fw) => tightenFairwayPoly(fw, hole.tee, hole.basket));
    const widerWaterOb = hole.waterOb.map((w) => expandHazardPoly(w, hole, 1.18));
    const widerPathOb = hole.pathOb.map((p) => expandHazardPoly(p, hole, 1.18));

    const trees: TreeObstacle[] = [...hole.trees];
    // Add 5-7 extra fairway-edge & approach guardian trees along the hole
    const targetExtra = 6;
    let added = 0;
    for (let attempt = 0; attempt < 90 && added < targetExtra; attempt += 1) {
      const t = 0.18 + rng() * 0.68;
      const baseX = hole.tee.x + (hole.basket.x - hole.tee.x) * t;
      const baseY = hole.tee.y + (hole.basket.y - hole.tee.y) * t;
      const side = rng() > 0.5 ? 1 : -1;
      const lateral = 28 + rng() * 68;
      const angle = Math.atan2(hole.basket.y - hole.tee.y, hole.basket.x - hole.tee.x) + Math.PI / 2;
      const cx = Math.max(22, Math.min(hole.width - 22, Math.round(baseX + Math.cos(angle) * side * lateral)));
      const cy = Math.max(22, Math.min(hole.height - 22, Math.round(baseY + Math.sin(angle) * side * lateral)));
      const pt: Point = { x: cx, y: cy };

      if (Math.hypot(cx - hole.tee.x, cy - hole.tee.y) < 42) continue;
      if (Math.hypot(cx - hole.basket.x, cy - hole.basket.y) < 30) continue;
      if (nearAnyPoly(pt, widerWaterOb, 10)) continue;
      if (nearAnyPoly(pt, widerPathOb, 8)) continue;

      const canopyRadius = Math.round(18 + rng() * 7);
      const trunkRadius = Math.max(6, Math.round(canopyRadius * 0.34));
      let overlaps = false;
      for (const existing of trees) {
        if (Math.hypot(cx - existing.x, cy - existing.y) < (existing.canopyRadius + canopyRadius) * 0.85) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) continue;

      const kind: TreeKind =
        rng() < 0.9 ? courseTreeKind : otherKinds[Math.floor(rng() * otherKinds.length)];
      trees.push({ x: cx, y: cy, trunkRadius, canopyRadius, kind });
      added += 1;
    }

    return {
      ...hole,
      par: newPar,
      fairways: tightFairways,
      waterOb: widerWaterOb,
      pathOb: widerPathOb,
      trees,
    };
  });
}

/**
 * Deterministically removes `reductionFraction` (e.g. 0.2 = 20%) of trees located
 * inside the fairway polygons across a course's 9 holes, spacing removals evenly
 * from tee to green on each hole while leaving off-fairway woodland trees intact.
 */
function thinFairwayTrees(
  holes: HoleDefinition[],
  reductionFraction: number,
): HoleDefinition[] {
  let cumulativeExact = 0;
  let cumulativeRemoved = 0;

  return holes.map((hole) => {
    const fairwayIndices: number[] = [];
    hole.trees.forEach((tree, idx) => {
      if (hole.fairways.some((fw) => pointInPolyLocal({ x: tree.x, y: tree.y }, fw))) {
        fairwayIndices.push(idx);
      }
    });

    cumulativeExact += fairwayIndices.length * reductionFraction;
    const toRemove = Math.min(
      fairwayIndices.length,
      Math.max(0, Math.round(cumulativeExact) - cumulativeRemoved),
    );
    cumulativeRemoved += toRemove;

    if (toRemove === 0) return hole;

    // Sort fairway trees by distance from tee so removals are evenly distributed along the hole
    const sortedByDist = [...fairwayIndices].sort((a, b) => {
      const ta = hole.trees[a];
      const tb = hole.trees[b];
      const da = Math.hypot(ta.x - hole.tee.x, ta.y - hole.tee.y);
      const db = Math.hypot(tb.x - hole.tee.x, tb.y - hole.tee.y);
      return da - db;
    });

    const removeSet = new Set<number>();
    for (let k = 0; k < toRemove; k += 1) {
      const pick = Math.floor(((k + 0.5) * sortedByDist.length) / toRemove);
      removeSet.add(sortedByDist[Math.min(sortedByDist.length - 1, pick)]);
    }

    return {
      ...hole,
      trees: hole.trees.filter((_, idx) => !removeSet.has(idx)),
    };
  });
}

function buildStandardCourseMap(
  applyRebalance: boolean,
): Record<StandardCourseId, CourseDefinition> {
  const prep = (holes: HoleDefinition[], id: StandardCourseId): HoleDefinition[] => {
    const base = applyRebalance ? applyHarderBalance(holes, id) : holes;
    const thinned =
      id === "redwood-canyon-9" || id === "serpent-river-9"
        ? thinFairwayTrees(base, 0.2)
        : base;
    return populateRoughWoodlands(thinned, id);
  };

  const withParSubtitle = (themeLabel: string, holes: HoleDefinition[]): string => {
    const totalPar = holes.reduce((sum, h) => sum + h.par, 0);
    return `${themeLabel} · Par ${totalPar}`;
  };

  const pinecrestHoles = prep(PINECREST_HOLES, "pinecrest-9");
  const meadowbrookHoles = prep(MEADOWBROOK_HOLES, "meadowbrook-9");
  const woodsHoles = prep(WHISPERING_WOODS_HOLES, "whispering-woods-9");
  const saltwindHoles = prep(SALTWIND_BLUFFS_HOLES, "saltwind-bluffs-9");
  const graniteHoles = prep(GRANITE_PEAK_HOLES, "granite-peak-9");
  const redwoodHoles = prep(REDWOOD_CANYON_HOLES, "redwood-canyon-9");
  const serpentHoles = prep(SERPENT_RIVER_HOLES, "serpent-river-9");
  const mountainHoles = prep(MOUNTAIN_HOLES, "mountain-9");
  const prairieHoles = prep(PRAIRIE_HOLES, "prairie-9");
  const snowHoles = prep(SNOW_HOLES, "snow-9");

  return {
    "pinecrest-9": {
      id: "pinecrest-9",
      name: "Pinecrest 9",
      shortName: "Pinecrest",
      subtitle: withParSubtitle("Classic Woodland", pinecrestHoles),
      theme: "Classic Woodland",
      difficulty: "Beginner",
      description: "Balanced woodland opener with doglegs, a creek crossing, an island green, and a tough finishing gauntlet.",
      holes: pinecrestHoles,
    },
    "meadowbrook-9": {
      id: "meadowbrook-9",
      name: "Meadowbrook Park",
      shortName: "Meadowbrook",
      subtitle: withParSubtitle("Open Parkland", meadowbrookHoles),
      theme: "Open Parkland",
      difficulty: "Easy",
      description: "Sweeping park fairways, breezes, oak groves, and punishing duck ponds.",
      holes: meadowbrookHoles,
    },
    "whispering-woods-9": {
      id: "whispering-woods-9",
      name: "Whispering Woods",
      shortName: "Woods",
      subtitle: withParSubtitle("Technical Woods", woodsHoles),
      theme: "Technical Woods",
      difficulty: "Easy",
      description: "Tight cedar tunnels, split timber lanes, and sharp doglegs where shot shape rules.",
      holes: woodsHoles,
    },
    "saltwind-bluffs-9": {
      id: "saltwind-bluffs-9",
      name: "Saltwind Bluffs",
      shortName: "Saltwind",
      subtitle: withParSubtitle("Coastal Bluffs", saltwindHoles),
      theme: "Coastal Bluffs",
      difficulty: "Easy",
      description: "Stiff 11–16 mph sea winds, ocean cliff water OB, tidal cove carries, and a jetty island.",
      holes: saltwindHoles,
    },
    "granite-peak-9": {
      id: "granite-peak-9",
      name: "Granite Peak",
      shortName: "Granite Peak",
      subtitle: withParSubtitle("Alpine Ridge", graniteHoles),
      theme: "Alpine Ridge",
      difficulty: "Standard",
      description: "Long alpine gauntlets with twin water carries, narrow landing zones, and mountain gusts.",
      holes: graniteHoles,
    },
    "redwood-canyon-9": {
      id: "redwood-canyon-9",
      name: "Redwood Canyon",
      shortName: "Redwood Canyon",
      subtitle: withParSubtitle("Long Canyon", redwoodHoles),
      theme: "Long Canyon",
      difficulty: "Standard",
      description: "Long curving canyon fairways with sweeping S-bends and mid-fairway redwood obstacles.",
      holes: redwoodHoles,
    },
    "serpent-river-9": {
      id: "serpent-river-9",
      name: "Serpent River",
      shortName: "Serpent River",
      subtitle: withParSubtitle("Winding River", serpentHoles),
      theme: "Winding River",
      difficulty: "Standard",
      description: "Marathon winding river-valley fairways with dramatic curves, water crossings, and dense fairway guardians.",
      holes: serpentHoles,
    },
    "mountain-9": {
      id: "mountain-9",
      name: "Timberline Ridge",
      shortName: "Timberline",
      subtitle: withParSubtitle("Elevation Gradients", mountainHoles),
      theme: "Elevation Slopes",
      difficulty: "Hard",
      description: "Continuous mountain slopes shorten uphill throws, launch downhill bombs, and drift sidehill shots laterally across forked alpine fairways.",
      holes: mountainHoles,
    },
    "prairie-9": {
      id: "prairie-9",
      name: "Windbreak Prairie",
      shortName: "Windbreak",
      subtitle: withParSubtitle("Persistent High Winds", prairieHoles),
      theme: "Shifting Gales",
      difficulty: "Hard",
      description: "Relentless 13–19 mph prairie gales that shift speed and direction between holes and throws across long, forked grasslands.",
      holes: prairieHoles,
    },
    "snow-9": {
      id: "snow-9",
      name: "Glacier Hollow",
      shortName: "Glacier Hollow",
      subtitle: withParSubtitle("Icy Curving Slides", snowHoles),
      theme: "Glacier Ice",
      difficulty: "Hard",
      description: "Hatched fairway ice zones send landing discs sliding onward along their natural flight curve through forked winter corridors.",
      holes: snowHoles,
    },
  };
}

export const LEGACY_STANDARD_COURSES: Record<StandardCourseId, CourseDefinition> =
  buildStandardCourseMap(false);

export const STANDARD_COURSES: Record<StandardCourseId, CourseDefinition> =
  buildStandardCourseMap(true);

export function getCourse(
  courseId: CourseId,
  dailyDate?: string,
  balanceVersion: BalanceVersion = CURRENT_BALANCE_VERSION,
): CourseDefinition {
  if (courseId === "daily-9") {
    const dateKey = dailyDate || getLocalDateKey();
    return {
      id: "daily-9",
      name: "Daily 9",
      shortName: "Daily",
      subtitle: `Seeded Challenge · ${dateKey}`,
      theme: "Daily Challenge",
      difficulty: "Beginner",
      description: "Today's seeded 9-hole layout with mirrored fairways and fresh wind conditions.",
      dailyDate: dateKey,
      holes: buildDailyHoles(dateKey, balanceVersion),
    };
  }
  const map = balanceVersion === 1 ? LEGACY_STANDARD_COURSES : STANDARD_COURSES;
  return map[courseId] ?? map["pinecrest-9"];
}

export function getCourseName(courseId: CourseId, dailyDate?: string | null): string {
  if (courseId === "daily-9") {
    return dailyDate ? `Daily 9 (${dailyDate})` : "Daily 9";
  }
  return STANDARD_COURSES[courseId]?.name ?? "Pinecrest 9";
}

export function getCourseTotalPar(course: CourseDefinition): number {
  return course.holes.reduce((sum, h) => sum + h.par, 0);
}

export function getBestCourseVsPar(meta: MetaProgress, courseId: CourseId): number | null {
  const fromMap = meta.bestCourseVsPar?.[courseId];
  if (typeof fromMap === "number") return fromMap;
  if (courseId === "pinecrest-9") return meta.bestPinecrestVsPar ?? null;
  if (courseId === "daily-9") return meta.bestDailyVsPar ?? null;
  return null;
}

export function getBestCourseStrokes(meta: MetaProgress, courseId: CourseId): number | null {
  const fromMap = meta.bestCourseStrokes?.[courseId];
  if (typeof fromMap === "number") return fromMap;
  const vsPar = getBestCourseVsPar(meta, courseId);
  if (vsPar === null) return null;
  return getCourseTotalPar(getCourse(courseId)) + vsPar;
}

export function hasMetParOnCourse(meta: MetaProgress, courseId: StandardCourseId): boolean {
  const best = getBestCourseVsPar(meta, courseId);
  return best !== null && best <= 0;
}

const EASY_CATEGORY_COURSES: StandardCourseId[] = [
  "meadowbrook-9",
  "whispering-woods-9",
  "saltwind-bluffs-9",
];

const STANDARD_CATEGORY_COURSES: StandardCourseId[] = [
  "granite-peak-9",
  "redwood-canyon-9",
  "serpent-river-9",
];

const HARD_CATEGORY_COURSES: StandardCourseId[] = [
  "mountain-9",
  "prairie-9",
  "snow-9",
];

export type CourseUnlockStatus = {
  unlocked: boolean;
  parMet: boolean;
  bestVsPar: number | null;
  bestStrokes: number | null;
  requirementText: string;
  progressText?: string;
};

export function getCourseUnlockStatus(
  courseId: StandardCourseId,
  meta: MetaProgress,
): CourseUnlockStatus {
  const bestVsPar = getBestCourseVsPar(meta, courseId);
  const bestStrokes = getBestCourseStrokes(meta, courseId);
  const parMet = bestVsPar !== null && bestVsPar <= 0;

  if (courseId === "pinecrest-9") {
    return {
      unlocked: true,
      parMet,
      bestVsPar,
      bestStrokes,
      requirementText: "Always available",
    };
  }

  const pinecrestParMet = hasMetParOnCourse(meta, "pinecrest-9");
  if (EASY_CATEGORY_COURSES.includes(courseId)) {
    return {
      unlocked: pinecrestParMet,
      parMet,
      bestVsPar,
      bestStrokes,
      requirementText: "Shoot par or better (E) on Pinecrest 9 to unlock Easy courses",
    };
  }

  const easyParMetCount = EASY_CATEGORY_COURSES.filter((id) =>
    hasMetParOnCourse(meta, id),
  ).length;
  if (STANDARD_CATEGORY_COURSES.includes(courseId)) {
    return {
      unlocked: easyParMetCount >= 2,
      parMet,
      bestVsPar,
      bestStrokes,
      requirementText:
        "Shoot par or better (E) on 2 of 3 Easy courses (Meadowbrook Park, Whispering Woods, Saltwind Bluffs)",
      progressText: `${Math.min(2, easyParMetCount)}/2 Easy`,
    };
  }

  const standardParMetCount = STANDARD_CATEGORY_COURSES.filter((id) =>
    hasMetParOnCourse(meta, id),
  ).length;
  if (HARD_CATEGORY_COURSES.includes(courseId)) {
    return {
      unlocked: standardParMetCount >= 2,
      parMet,
      bestVsPar,
      bestStrokes,
      requirementText:
        "Shoot par or better (E) on 2 of 3 Standard courses (Granite Peak, Redwood Canyon, Serpent River)",
      progressText: `${Math.min(2, standardParMetCount)}/2 Standard`,
    };
  }

  return {
    unlocked: false,
    parMet,
    bestVsPar,
    bestStrokes,
    requirementText: "Complete prior courses at par or better (E)",
  };
}

export function computeUnlockedCourses(meta: MetaProgress): StandardCourseId[] {
  return STANDARD_COURSE_IDS.filter((id) => getCourseUnlockStatus(id, meta).unlocked);
}
