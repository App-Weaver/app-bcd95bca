import type { HoleDefinition, Point, Polygon } from "./types";

function rectPoly(x: number, y: number, w: number, h: number): Polygon {
  return [
    { x, y },
    { x: x + w, y },
    { x: x + w, y: y + h },
    { x, y: y + h },
  ];
}

function circlePoly(cx: number, cy: number, rx: number, ry: number, segments = 16): Polygon {
  const pts: Point[] = [];
  for (let i = 0; i < segments; i += 1) {
    const a = (i / segments) * Math.PI * 2;
    pts.push({ x: Math.round(cx + Math.cos(a) * rx), y: Math.round(cy + Math.sin(a) * ry) });
  }
  return pts;
}

function curvedRibbon(waypoints: Array<{ x: number; y: number; halfW: number }>): Polygon {
  const left: Point[] = [];
  const right: Point[] = [];

  for (let i = 0; i < waypoints.length; i += 1) {
    const prev = waypoints[Math.max(0, i - 1)];
    const next = waypoints[Math.min(waypoints.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const cur = waypoints[i];
    left.push({ x: Math.round(cur.x + nx * cur.halfW), y: Math.round(cur.y + ny * cur.halfW) });
    right.push({ x: Math.round(cur.x - nx * cur.halfW), y: Math.round(cur.y - ny * cur.halfW) });
  }

  return [...left, ...right.reverse()];
}

/**
 * Course 8: Mountain — Continuous Elevation Gradients (Challenging · Par 37)
 * Every hole has a continuous slope that shortens uphill carries, boosts downhill bombs,
 * and drifts sidehill throws laterally in proportion to grade and throw power.
 */
export const MOUNTAIN_HOLES: HoleDefinition[] = [
  // Hole 1: Foothill Ascent — Uphill S-curve (Par 4, 510 ft)
  {
    number: 1,
    name: "Foothill Ascent",
    par: 4,
    distanceFt: 510,
    width: 480,
    height: 620,
    tee: { x: 185, y: 565 },
    basket: { x: 295, y: 65 },
    fairways: [
      curvedRibbon([
        { x: 185, y: 585, halfW: 54 },
        { x: 165, y: 485, halfW: 56 },
        { x: 225, y: 375, halfW: 56 },
        { x: 315, y: 265, halfW: 54 },
        { x: 310, y: 155, halfW: 52 },
        { x: 295, y: 48, halfW: 48 },
      ]),
    ],
    waterOb: [],
    pathOb: [rectPoly(410, 110, 26, 430)],
    elevation: { downhillDeg: 90, gradePct: 12, label: "12% Uphill" },
    trees: [
      { x: 188, y: 430, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 278, y: 325, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 295, y: 215, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 335, y: 140, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
      { x: 255, y: 115, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
    ],
    baseWind: { directionDeg: 210, speedMph: 7 },
    tip: "12% uphill gradient shortens every throw—club up to a Distance Driver or arm Long Run Up.",
  },

  // Hole 2: Split Switchback — FORKED FAIRWAY + Sidehill Left (Par 4, 545 ft)
  {
    number: 2,
    name: "Split Switchback",
    par: 4,
    distanceFt: 545,
    width: 520,
    height: 640,
    tee: { x: 260, y: 585 },
    basket: { x: 270, y: 60 },
    fairways: [
      // Fork 0: Left Safe Switchback (wide, sheltered)
      curvedRibbon([
        { x: 260, y: 605, halfW: 54 },
        { x: 175, y: 490, halfW: 54 },
        { x: 115, y: 365, halfW: 56 },
        { x: 145, y: 230, halfW: 54 },
        { x: 230, y: 125, halfW: 52 },
        { x: 270, y: 45, halfW: 50 },
      ]),
      // Fork 1: Right Risky Ridge (shorter, tighter, guarded by gorge water)
      curvedRibbon([
        { x: 260, y: 605, halfW: 48 },
        { x: 345, y: 480, halfW: 42 },
        { x: 375, y: 335, halfW: 38 },
        { x: 345, y: 195, halfW: 42 },
        { x: 270, y: 45, halfW: 48 },
      ]),
    ],
    forkLabels: [
      { label: "SAFE SWITCHBACK", pos: { x: 118, y: 350 }, fairwayIndex: 0 },
      { label: "RISKY RIDGE", pos: { x: 378, y: 335 }, fairwayIndex: 1 },
    ],
    waterOb: [circlePoly(468, 325, 58, 120)],
    pathOb: [],
    elevation: { downhillDeg: 180, gradePct: 11, label: "11% Sidehill Left" },
    trees: [
      { x: 255, y: 410, trunkRadius: 9, canopyRadius: 24, kind: "pine" },
      { x: 255, y: 320, trunkRadius: 9, canopyRadius: 25, kind: "pine" },
      { x: 255, y: 235, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 140, y: 280, trunkRadius: 7, canopyRadius: 21, kind: "pine" },
      { x: 352, y: 265, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
      { x: 225, y: 118, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
    ],
    baseWind: { directionDeg: 330, speedMph: 8 },
    tip: "Slope falls to the left—aim right of your target line. Pick the wide Safe Switchback or tight Risky Ridge.",
  },

  // Hole 3: Talus Plunge — Steep Downhill Bomb (Par 4, 620 ft)
  {
    number: 3,
    name: "Talus Plunge",
    par: 4,
    distanceFt: 620,
    width: 480,
    height: 700,
    tee: { x: 250, y: 645 },
    basket: { x: 225, y: 62 },
    fairways: [
      curvedRibbon([
        { x: 250, y: 665, halfW: 54 },
        { x: 310, y: 545, halfW: 54 },
        { x: 320, y: 415, halfW: 56 },
        { x: 240, y: 295, halfW: 54 },
        { x: 190, y: 175, halfW: 52 },
        { x: 225, y: 45, halfW: 48 },
      ]),
    ],
    waterOb: [circlePoly(390, 145, 72, 65)],
    pathOb: [rectPoly(56, 220, 26, 360)],
    elevation: { downhillDeg: 270, gradePct: 16, label: "16% Downhill" },
    trees: [
      { x: 285, y: 475, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 268, y: 350, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 215, y: 235, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 265, y: 120, trunkRadius: 7, canopyRadius: 21, kind: "pine" },
    ],
    baseWind: { directionDeg: 290, speedMph: 9 },
    tip: "16% downhill drop adds huge carry—watch the alpine tarn behind the right bend!",
  },

  // Hole 4: Twin Pass — FORKED FAIRWAY + Uphill Right Drift (Par 5, 680 ft)
  {
    number: 4,
    name: "Twin Pass",
    par: 5,
    distanceFt: 680,
    width: 540,
    height: 740,
    tee: { x: 270, y: 685 },
    basket: { x: 270, y: 58 },
    fairways: [
      // Fork 0: West Meadow Arc (longer, safer)
      curvedRibbon([
        { x: 270, y: 705, halfW: 54 },
        { x: 170, y: 580, halfW: 54 },
        { x: 112, y: 430, halfW: 56 },
        { x: 130, y: 265, halfW: 54 },
        { x: 205, y: 135, halfW: 52 },
        { x: 270, y: 42, halfW: 50 },
      ]),
      // Fork 1: East Gorge Cut (shorter, guarded by stream)
      curvedRibbon([
        { x: 270, y: 705, halfW: 46 },
        { x: 370, y: 565, halfW: 42 },
        { x: 405, y: 410, halfW: 38 },
        { x: 365, y: 255, halfW: 42 },
        { x: 315, y: 135, halfW: 46 },
        { x: 270, y: 42, halfW: 50 },
      ]),
    ],
    forkLabels: [
      { label: "SAFE WEST PASS", pos: { x: 115, y: 415 }, fairwayIndex: 0 },
      { label: "RISKY EAST CUT", pos: { x: 402, y: 400 }, fairwayIndex: 1 },
    ],
    waterOb: [circlePoly(270, 390, 58, 92)],
    pathOb: [rectPoly(478, 180, 24, 380)],
    elevation: { downhillDeg: 45, gradePct: 10, label: "10% Uphill-Right" },
    trees: [
      { x: 240, y: 530, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 145, y: 335, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 388, y: 315, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 265, y: 215, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 228, y: 110, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
    ],
    baseWind: { directionDeg: 140, speedMph: 8 },
    tip: "Diagonal slope pushes throws slightly uphill and to the right. Aim left of center to hold the pass.",
  },

  // Hole 5: Timberline Hook — Sharp Crescent + Sidehill Right (Par 4, 530 ft)
  {
    number: 5,
    name: "Timberline Hook",
    par: 4,
    distanceFt: 530,
    width: 500,
    height: 620,
    tee: { x: 140, y: 560 },
    basket: { x: 375, y: 72 },
    fairways: [
      curvedRibbon([
        { x: 140, y: 580, halfW: 54 },
        { x: 135, y: 465, halfW: 56 },
        { x: 175, y: 345, halfW: 56 },
        { x: 265, y: 235, halfW: 54 },
        { x: 345, y: 150, halfW: 52 },
        { x: 375, y: 55, halfW: 48 },
      ]),
    ],
    waterOb: [circlePoly(355, 395, 76, 85)],
    pathOb: [],
    elevation: { downhillDeg: 0, gradePct: 14, label: "14% Sidehill Right" },
    trees: [
      { x: 155, y: 400, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 220, y: 290, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 300, y: 195, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 332, y: 112, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
    ],
    baseWind: { directionDeg: 25, speedMph: 9 },
    tip: "Strong 14% sidehill pulls every disc right toward the tarn—lean hyzers left to ride the ridge.",
  },

  // Hole 6: Glacier Saddle — FORKED FAIRWAY + Steep Downhill (Par 4, 590 ft)
  {
    number: 6,
    name: "Glacier Saddle",
    par: 4,
    distanceFt: 590,
    width: 520,
    height: 660,
    tee: { x: 260, y: 605 },
    basket: { x: 260, y: 60 },
    fairways: [
      // Fork 0: High Ledge (safe left curve)
      curvedRibbon([
        { x: 260, y: 625, halfW: 52 },
        { x: 165, y: 500, halfW: 52 },
        { x: 120, y: 350, halfW: 54 },
        { x: 165, y: 200, halfW: 52 },
        { x: 260, y: 45, halfW: 50 },
      ]),
      // Fork 1: Direct Chute (fast risky center-right line)
      curvedRibbon([
        { x: 260, y: 625, halfW: 46 },
        { x: 340, y: 485, halfW: 40 },
        { x: 365, y: 335, halfW: 38 },
        { x: 330, y: 190, halfW: 42 },
        { x: 260, y: 45, halfW: 50 },
      ]),
    ],
    forkLabels: [
      { label: "HIGH LEDGE", pos: { x: 122, y: 345 }, fairwayIndex: 0 },
      { label: "FAST CHUTE", pos: { x: 362, y: 335 }, fairwayIndex: 1 },
    ],
    waterOb: [circlePoly(252, 345, 50, 78)],
    pathOb: [],
    elevation: { downhillDeg: 270, gradePct: 14, label: "14% Downhill" },
    trees: [
      { x: 170, y: 430, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 330, y: 410, trunkRadius: 8, canopyRadius: 21, kind: "pine" },
      { x: 165, y: 255, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 332, y: 245, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
    ],
    baseWind: { directionDeg: 240, speedMph: 8 },
    tip: "14% downhill gradient sends drivers way past normal distance—pick a Fairway or Mid to stick the saddle.",
  },

  // Hole 7: Switchback Spire — Steep Uphill S-Bend (Par 4, 495 ft)
  {
    number: 7,
    name: "Switchback Spire",
    par: 4,
    distanceFt: 495,
    width: 480,
    height: 600,
    tee: { x: 325, y: 545 },
    basket: { x: 165, y: 62 },
    fairways: [
      curvedRibbon([
        { x: 325, y: 565, halfW: 54 },
        { x: 340, y: 455, halfW: 54 },
        { x: 265, y: 345, halfW: 56 },
        { x: 165, y: 245, halfW: 54 },
        { x: 155, y: 145, halfW: 52 },
        { x: 165, y: 45, halfW: 48 },
      ]),
    ],
    waterOb: [],
    pathOb: [rectPoly(48, 180, 26, 330)],
    elevation: { downhillDeg: 105, gradePct: 16, label: "16% Uphill" },
    trees: [
      { x: 305, y: 415, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 220, y: 305, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 185, y: 195, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 132, y: 120, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
    ],
    baseWind: { directionDeg: 85, speedMph: 9 },
    tip: "Steep 16% uphill climb into a mild headwind—take maximum power off the tee to clear the bend.",
  },

  // Hole 8: Eagle Rim — FORKED FAIRWAY + Downhill-Left Drift (Par 4, 575 ft)
  {
    number: 8,
    name: "Eagle Rim",
    par: 4,
    distanceFt: 575,
    width: 520,
    height: 660,
    tee: { x: 255, y: 605 },
    basket: { x: 245, y: 60 },
    fairways: [
      // Fork 0: Lower Basin (wide right arc)
      curvedRibbon([
        { x: 255, y: 625, halfW: 54 },
        { x: 350, y: 495, halfW: 54 },
        { x: 390, y: 345, halfW: 54 },
        { x: 350, y: 205, halfW: 52 },
        { x: 245, y: 45, halfW: 50 },
      ]),
      // Fork 1: Cliffside Shortcut (tight left line above water)
      curvedRibbon([
        { x: 255, y: 625, halfW: 46 },
        { x: 175, y: 485, halfW: 40 },
        { x: 145, y: 335, halfW: 38 },
        { x: 170, y: 195, halfW: 42 },
        { x: 245, y: 45, halfW: 50 },
      ]),
    ],
    forkLabels: [
      { label: "SAFE BASIN", pos: { x: 385, y: 340 }, fairwayIndex: 0 },
      { label: "CLIFF SHORTCUT", pos: { x: 145, y: 335 }, fairwayIndex: 1 },
    ],
    waterOb: [circlePoly(58, 330, 56, 150)],
    pathOb: [],
    elevation: { downhillDeg: 225, gradePct: 12, label: "12% Downhill-Left" },
    trees: [
      { x: 265, y: 430, trunkRadius: 9, canopyRadius: 24, kind: "pine" },
      { x: 268, y: 330, trunkRadius: 9, canopyRadius: 24, kind: "pine" },
      { x: 265, y: 235, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 360, y: 270, trunkRadius: 7, canopyRadius: 21, kind: "pine" },
      { x: 165, y: 265, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
    ],
    baseWind: { directionDeg: 200, speedMph: 8 },
    tip: "Downhill-left slope adds distance while drifting left toward the cliff lake—Safe Basin gives wide margin.",
  },

  // Hole 9: Summit Finale — Marathon S-Curve Downhill (Par 5, 710 ft)
  {
    number: 9,
    name: "Summit Finale",
    par: 5,
    distanceFt: 710,
    width: 520,
    height: 760,
    tee: { x: 175, y: 705 },
    basket: { x: 335, y: 58 },
    fairways: [
      curvedRibbon([
        { x: 175, y: 725, halfW: 56 },
        { x: 150, y: 590, halfW: 56 },
        { x: 245, y: 455, halfW: 58 },
        { x: 360, y: 330, halfW: 56 },
        { x: 315, y: 200, halfW: 54 },
        { x: 335, y: 42, halfW: 50 },
      ]),
    ],
    waterOb: [circlePoly(135, 250, 74, 88)],
    pathOb: [rectPoly(452, 170, 26, 420)],
    elevation: { downhillDeg: 285, gradePct: 13, label: "13% Downhill" },
    trees: [
      { x: 190, y: 530, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 295, y: 395, trunkRadius: 8, canopyRadius: 24, kind: "pine" },
      { x: 330, y: 270, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 295, y: 155, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 365, y: 112, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
    ],
    baseWind: { directionDeg: 310, speedMph: 10 },
    tip: "13% downhill alpine finale—ride the gradient down the S-bend for an eagle look on 9.",
  },
];

/**
 * Course 9: Prairie — Persistent High Shifting Winds (Challenging · Par 36)
 * Stronger baseline winds (13–19 mph) that shift speed and direction between holes
 * and after every throw during play.
 */
export const PRAIRIE_HOLES: HoleDefinition[] = [
  // Hole 1: Tallgrass Sweep — Wide Curving Opener (Par 4, 505 ft)
  {
    number: 1,
    name: "Tallgrass Sweep",
    par: 4,
    distanceFt: 505,
    width: 480,
    height: 620,
    tee: { x: 180, y: 565 },
    basket: { x: 310, y: 65 },
    fairways: [
      curvedRibbon([
        { x: 180, y: 585, halfW: 58 },
        { x: 170, y: 470, halfW: 58 },
        { x: 235, y: 350, halfW: 58 },
        { x: 315, y: 235, halfW: 56 },
        { x: 310, y: 48, halfW: 52 },
      ]),
    ],
    waterOb: [circlePoly(110, 220, 62, 74)],
    pathOb: [],
    highWindShift: true,
    trees: [
      { x: 205, y: 410, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 280, y: 295, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 295, y: 165, trunkRadius: 7, canopyRadius: 21, kind: "oak" },
    ],
    baseWind: { directionDeg: 10, speedMph: 15 },
    tip: "Prairie gales blow 13–19 mph and shift between throws! Watch the wind dial before every shot.",
  },

  // Hole 2: Windmill Fork — FORKED FAIRWAY (Par 4, 540 ft)
  {
    number: 2,
    name: "Windmill Fork",
    par: 4,
    distanceFt: 540,
    width: 520,
    height: 640,
    tee: { x: 260, y: 585 },
    basket: { x: 260, y: 60 },
    fairways: [
      // Fork 0: Sheltered West Arc
      curvedRibbon([
        { x: 260, y: 605, halfW: 54 },
        { x: 165, y: 485, halfW: 56 },
        { x: 120, y: 345, halfW: 56 },
        { x: 165, y: 200, halfW: 54 },
        { x: 260, y: 45, halfW: 52 },
      ]),
      // Fork 1: Exposed East Direct
      curvedRibbon([
        { x: 260, y: 605, halfW: 48 },
        { x: 345, y: 475, halfW: 42 },
        { x: 372, y: 330, halfW: 40 },
        { x: 335, y: 190, halfW: 44 },
        { x: 260, y: 45, halfW: 50 },
      ]),
    ],
    forkLabels: [
      { label: "SHELTERED ARC", pos: { x: 122, y: 340 }, fairwayIndex: 0 },
      { label: "WINDY DIRECT", pos: { x: 372, y: 330 }, fairwayIndex: 1 },
    ],
    waterOb: [circlePoly(456, 330, 56, 115)],
    pathOb: [],
    highWindShift: true,
    trees: [
      { x: 258, y: 420, trunkRadius: 9, canopyRadius: 25, kind: "oak" },
      { x: 258, y: 330, trunkRadius: 9, canopyRadius: 25, kind: "oak" },
      { x: 258, y: 240, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 155, y: 270, trunkRadius: 7, canopyRadius: 21, kind: "oak" },
      { x: 348, y: 255, trunkRadius: 7, canopyRadius: 20, kind: "oak" },
    ],
    baseWind: { directionDeg: 350, speedMph: 16 },
    tip: "Crosswind pushes toward the eastern pond—take Sheltered Arc to play safe, or fight the wind on Windy Direct.",
  },

  // Hole 3: Dust Devil Bend — Long Dogleg Left (Par 4, 520 ft)
  {
    number: 3,
    name: "Dust Devil Bend",
    par: 4,
    distanceFt: 520,
    width: 500,
    height: 620,
    tee: { x: 350, y: 560 },
    basket: { x: 145, y: 65 },
    fairways: [
      curvedRibbon([
        { x: 350, y: 580, halfW: 56 },
        { x: 365, y: 455, halfW: 56 },
        { x: 300, y: 330, halfW: 58 },
        { x: 195, y: 215, halfW: 56 },
        { x: 145, y: 48, halfW: 50 },
      ]),
    ],
    waterOb: [],
    pathOb: [rectPoly(424, 140, 26, 390)],
    highWindShift: true,
    trees: [
      { x: 325, y: 405, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 250, y: 275, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 175, y: 155, trunkRadius: 7, canopyRadius: 21, kind: "oak" },
    ],
    baseWind: { directionDeg: 95, speedMph: 17 },
    tip: "Brutal 17 mph headwind—pair Calm Breeze or Wind Shift with a Driver to beat the gusts.",
  },

  // Hole 4: Creek Crossing — S-Bend Over Prairie Creek (Par 4, 545 ft)
  {
    number: 4,
    name: "Creek Crossing",
    par: 4,
    distanceFt: 545,
    width: 500,
    height: 640,
    tee: { x: 175, y: 580 },
    basket: { x: 325, y: 65 },
    fairways: [
      curvedRibbon([
        { x: 175, y: 600, halfW: 56 },
        { x: 195, y: 475, halfW: 56 },
        { x: 255, y: 350, halfW: 56 },
        { x: 335, y: 225, halfW: 54 },
        { x: 325, y: 48, halfW: 50 },
      ]),
    ],
    waterOb: [
      rectPoly(40, 322, 165, 58),
      rectPoly(300, 322, 165, 58),
    ],
    pathOb: [],
    highWindShift: true,
    trees: [
      { x: 210, y: 425, trunkRadius: 8, canopyRadius: 22, kind: "oak" },
      { x: 295, y: 270, trunkRadius: 8, canopyRadius: 22, kind: "oak" },
      { x: 345, y: 145, trunkRadius: 7, canopyRadius: 21, kind: "oak" },
    ],
    baseWind: { directionDeg: 185, speedMph: 16 },
    tip: "Thread the prairie bridge between the creek wings while compensating for heavy east-to-west drift.",
  },

  // Hole 5: Buffalo Split — FORKED FAIRWAY (Par 5, 675 ft)
  {
    number: 5,
    name: "Buffalo Split",
    par: 5,
    distanceFt: 675,
    width: 540,
    height: 740,
    tee: { x: 270, y: 685 },
    basket: { x: 270, y: 58 },
    fairways: [
      // Fork 0: Safe Meadow (wide left loop)
      curvedRibbon([
        { x: 270, y: 705, halfW: 56 },
        { x: 160, y: 575, halfW: 56 },
        { x: 108, y: 425, halfW: 56 },
        { x: 138, y: 265, halfW: 54 },
        { x: 215, y: 135, halfW: 52 },
        { x: 270, y: 42, halfW: 50 },
      ]),
      // Fork 1: Creek Shortcut (tight right line)
      curvedRibbon([
        { x: 270, y: 705, halfW: 46 },
        { x: 375, y: 560, halfW: 42 },
        { x: 405, y: 405, halfW: 40 },
        { x: 365, y: 255, halfW: 42 },
        { x: 270, y: 42, halfW: 50 },
      ]),
    ],
    forkLabels: [
      { label: "SAFE MEADOW", pos: { x: 112, y: 420 }, fairwayIndex: 0 },
      { label: "CREEK SHORTCUT", pos: { x: 402, y: 405 }, fairwayIndex: 1 },
    ],
    waterOb: [circlePoly(270, 395, 62, 95)],
    pathOb: [],
    highWindShift: true,
    trees: [
      { x: 155, y: 495, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 375, y: 480, trunkRadius: 8, canopyRadius: 22, kind: "oak" },
      { x: 145, y: 315, trunkRadius: 8, canopyRadius: 22, kind: "oak" },
      { x: 378, y: 310, trunkRadius: 8, canopyRadius: 22, kind: "oak" },
      { x: 268, y: 210, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
    ],
    baseWind: { directionDeg: 275, speedMph: 18 },
    tip: "18 mph tailwind launches massive bombs—pick Creek Shortcut for an eagle chance or Safe Meadow to stay dry.",
  },

  // Hole 6: Gale Corridor — Winding Grasslands (Par 4, 535 ft)
  {
    number: 6,
    name: "Gale Corridor",
    par: 4,
    distanceFt: 535,
    width: 480,
    height: 640,
    tee: { x: 240, y: 580 },
    basket: { x: 240, y: 62 },
    fairways: [
      curvedRibbon([
        { x: 240, y: 600, halfW: 56 },
        { x: 165, y: 465, halfW: 56 },
        { x: 295, y: 335, halfW: 56 },
        { x: 185, y: 200, halfW: 54 },
        { x: 240, y: 45, halfW: 50 },
      ]),
    ],
    waterOb: [],
    pathOb: [rectPoly(46, 150, 26, 380), rectPoly(408, 150, 26, 380)],
    highWindShift: true,
    trees: [
      { x: 195, y: 415, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 265, y: 295, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 210, y: 170, trunkRadius: 7, canopyRadius: 21, kind: "oak" },
    ],
    baseWind: { directionDeg: 35, speedMph: 15 },
    tip: "Twin OB trails flank this S-curve—keep throws inside the grass as gusts shift direction each throw.",
  },

  // Hole 7: Homestead Fork — FORKED FAIRWAY (Par 4, 555 ft)
  {
    number: 7,
    name: "Homestead Fork",
    par: 4,
    distanceFt: 555,
    width: 520,
    height: 650,
    tee: { x: 260, y: 595 },
    basket: { x: 260, y: 60 },
    fairways: [
      // Fork 0: North-West Trail (safe wider curve)
      curvedRibbon([
        { x: 260, y: 615, halfW: 54 },
        { x: 165, y: 490, halfW: 54 },
        { x: 135, y: 335, halfW: 54 },
        { x: 175, y: 195, halfW: 52 },
        { x: 260, y: 45, halfW: 50 },
      ]),
      // Fork 1: Barn Gap (tight direct cut)
      curvedRibbon([
        { x: 260, y: 615, halfW: 46 },
        { x: 345, y: 480, halfW: 40 },
        { x: 365, y: 330, halfW: 38 },
        { x: 330, y: 190, halfW: 42 },
        { x: 260, y: 45, halfW: 50 },
      ]),
    ],
    forkLabels: [
      { label: "WIDE TRAIL", pos: { x: 135, y: 330 }, fairwayIndex: 0 },
      { label: "BARN GAP", pos: { x: 365, y: 330 }, fairwayIndex: 1 },
    ],
    waterOb: [circlePoly(255, 330, 52, 74)],
    pathOb: [],
    highWindShift: true,
    trees: [
      { x: 175, y: 420, trunkRadius: 8, canopyRadius: 22, kind: "oak" },
      { x: 335, y: 410, trunkRadius: 8, canopyRadius: 21, kind: "oak" },
      { x: 175, y: 245, trunkRadius: 8, canopyRadius: 22, kind: "oak" },
      { x: 335, y: 245, trunkRadius: 7, canopyRadius: 20, kind: "oak" },
    ],
    baseWind: { directionDeg: 165, speedMph: 16 },
    tip: "Choose Wide Trail or Barn Gap purely by aiming—watch the central stock pond!",
  },

  // Hole 8: Cyclone Crescent — Sweeping Right Bend (Par 4, 515 ft)
  {
    number: 8,
    name: "Cyclone Crescent",
    par: 4,
    distanceFt: 515,
    width: 500,
    height: 620,
    tee: { x: 150, y: 560 },
    basket: { x: 360, y: 68 },
    fairways: [
      curvedRibbon([
        { x: 150, y: 580, halfW: 56 },
        { x: 150, y: 455, halfW: 56 },
        { x: 205, y: 330, halfW: 58 },
        { x: 300, y: 215, halfW: 56 },
        { x: 360, y: 50, halfW: 50 },
      ]),
    ],
    waterOb: [circlePoly(360, 385, 76, 86)],
    pathOb: [],
    highWindShift: true,
    trees: [
      { x: 175, y: 395, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 250, y: 270, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 325, y: 150, trunkRadius: 7, canopyRadius: 21, kind: "oak" },
    ],
    baseWind: { directionDeg: 195, speedMph: 19 },
    tip: "Peak 19 mph prairie gale! Use Laser Focus or Calm Breeze to tame landing spread on the green.",
  },

  // Hole 9: Great Plains Finale — FORKED FAIRWAY (Par 5, 695 ft)
  {
    number: 9,
    name: "Great Plains Finale",
    par: 5,
    distanceFt: 695,
    width: 540,
    height: 750,
    tee: { x: 270, y: 695 },
    basket: { x: 270, y: 58 },
    fairways: [
      // Fork 0: West Prairie Loop (safe)
      curvedRibbon([
        { x: 270, y: 715, halfW: 56 },
        { x: 165, y: 585, halfW: 56 },
        { x: 115, y: 430, halfW: 56 },
        { x: 145, y: 265, halfW: 54 },
        { x: 270, y: 42, halfW: 52 },
      ]),
      // Fork 1: East Wind Alley (shorter risky)
      curvedRibbon([
        { x: 270, y: 715, halfW: 48 },
        { x: 375, y: 575, halfW: 42 },
        { x: 405, y: 415, halfW: 40 },
        { x: 365, y: 255, halfW: 44 },
        { x: 270, y: 42, halfW: 52 },
      ]),
    ],
    forkLabels: [
      { label: "SAFE WEST LOOP", pos: { x: 118, y: 420 }, fairwayIndex: 0 },
      { label: "WIND ALLEY", pos: { x: 402, y: 410 }, fairwayIndex: 1 },
    ],
    waterOb: [circlePoly(270, 410, 62, 96)],
    pathOb: [rectPoly(478, 180, 24, 380)],
    highWindShift: true,
    trees: [
      { x: 165, y: 500, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 372, y: 495, trunkRadius: 8, canopyRadius: 22, kind: "oak" },
      { x: 155, y: 315, trunkRadius: 8, canopyRadius: 22, kind: "oak" },
      { x: 372, y: 310, trunkRadius: 8, canopyRadius: 22, kind: "oak" },
      { x: 270, y: 205, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
    ],
    baseWind: { directionDeg: 320, speedMph: 17 },
    tip: "Choose Safe West Loop or Wind Alley as prairie gusts shift after every throw!",
  },
];

/**
 * Course 10: Snow — Icy Curving Slide Zones (Challenging · Par 37)
 * Fairways feature hatched ice zones where a landing disc keeps sliding while curving
 * along its throw's natural flight shape until it stops, leaves ice, hits a tree,
 * drops into the basket, or slides OB.
 */
export const SNOW_HOLES: HoleDefinition[] = [
  // Hole 1: Frostbite Bend — S-Curve with Mid-Fairway Ice Sheet (Par 4, 515 ft)
  {
    number: 1,
    name: "Frostbite Bend",
    par: 4,
    distanceFt: 515,
    width: 480,
    height: 620,
    tee: { x: 185, y: 565 },
    basket: { x: 300, y: 65 },
    fairways: [
      curvedRibbon([
        { x: 185, y: 585, halfW: 56 },
        { x: 175, y: 470, halfW: 56 },
        { x: 245, y: 355, halfW: 58 },
        { x: 315, y: 235, halfW: 56 },
        { x: 300, y: 48, halfW: 50 },
      ]),
    ],
    iceZones: [
      curvedRibbon([
        { x: 205, y: 430, halfW: 44 },
        { x: 255, y: 345, halfW: 46 },
        { x: 305, y: 255, halfW: 44 },
      ]),
    ],
    waterOb: [],
    pathOb: [rectPoly(412, 130, 26, 400)],
    trees: [
      { x: 175, y: 405, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 295, y: 305, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 270, y: 175, trunkRadius: 7, canopyRadius: 21, kind: "pine" },
    ],
    baseWind: { directionDeg: 250, speedMph: 7 },
    tip: "Land on the hatched ice sheet to slide extra yardage along your throw's curve—watch the slide preview!",
  },

  // Hole 2: Black Ice Corner — Dogleg Left with Corner Ice (Par 4, 530 ft)
  {
    number: 2,
    name: "Black Ice Corner",
    par: 4,
    distanceFt: 530,
    width: 500,
    height: 620,
    tee: { x: 345, y: 560 },
    basket: { x: 155, y: 65 },
    fairways: [
      curvedRibbon([
        { x: 345, y: 580, halfW: 56 },
        { x: 355, y: 455, halfW: 56 },
        { x: 285, y: 335, halfW: 58 },
        { x: 185, y: 215, halfW: 56 },
        { x: 155, y: 48, halfW: 50 },
      ]),
    ],
    iceZones: [
      curvedRibbon([
        { x: 325, y: 395, halfW: 45 },
        { x: 265, y: 315, halfW: 46 },
        { x: 200, y: 235, halfW: 44 },
      ]),
      circlePoly(155, 110, 44, 48),
    ],
    waterOb: [circlePoly(135, 395, 70, 78)],
    pathOb: [],
    trees: [
      { x: 315, y: 445, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 245, y: 265, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 198, y: 145, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
    ],
    baseWind: { directionDeg: 145, speedMph: 8 },
    tip: "A hyzer onto the corner ice whips left around the bend—beware sliding through the iced green!",
  },

  // Hole 3: Glacier Fork — FORKED FAIRWAY (Par 4, 565 ft)
  {
    number: 3,
    name: "Glacier Fork",
    par: 4,
    distanceFt: 565,
    width: 520,
    height: 650,
    tee: { x: 260, y: 595 },
    basket: { x: 260, y: 60 },
    fairways: [
      // Fork 0: Safe Snow (wide left arc, no ice)
      curvedRibbon([
        { x: 260, y: 615, halfW: 54 },
        { x: 165, y: 490, halfW: 54 },
        { x: 120, y: 340, halfW: 56 },
        { x: 165, y: 195, halfW: 54 },
        { x: 260, y: 45, halfW: 50 },
      ]),
      // Fork 1: Ice Chute (shorter right line, full ice highway)
      curvedRibbon([
        { x: 260, y: 615, halfW: 46 },
        { x: 350, y: 480, halfW: 42 },
        { x: 375, y: 330, halfW: 40 },
        { x: 340, y: 190, halfW: 42 },
        { x: 260, y: 45, halfW: 50 },
      ]),
    ],
    forkLabels: [
      { label: "SAFE SNOW", pos: { x: 122, y: 335 }, fairwayIndex: 0 },
      { label: "ICE CHUTE", pos: { x: 375, y: 330 }, fairwayIndex: 1 },
    ],
    iceZones: [
      curvedRibbon([
        { x: 345, y: 465, halfW: 36 },
        { x: 372, y: 330, halfW: 36 },
        { x: 340, y: 195, halfW: 36 },
      ]),
    ],
    waterOb: [circlePoly(468, 330, 56, 130)],
    pathOb: [],
    trees: [
      { x: 258, y: 425, trunkRadius: 9, canopyRadius: 24, kind: "pine" },
      { x: 258, y: 330, trunkRadius: 9, canopyRadius: 25, kind: "pine" },
      { x: 258, y: 235, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 155, y: 265, trunkRadius: 7, canopyRadius: 21, kind: "pine" },
    ],
    baseWind: { directionDeg: 290, speedMph: 8 },
    tip: "Ride the Ice Chute for huge extra slide distance, or take Safe Snow to avoid sliding into the frozen pond.",
  },

  // Hole 4: Frozen Creek — Ice Approach Across Creek (Par 4, 540 ft)
  {
    number: 4,
    name: "Frozen Creek",
    par: 4,
    distanceFt: 540,
    width: 500,
    height: 640,
    tee: { x: 170, y: 580 },
    basket: { x: 330, y: 65 },
    fairways: [
      curvedRibbon([
        { x: 170, y: 600, halfW: 56 },
        { x: 185, y: 470, halfW: 56 },
        { x: 255, y: 345, halfW: 56 },
        { x: 335, y: 220, halfW: 54 },
        { x: 330, y: 48, halfW: 50 },
      ]),
    ],
    iceZones: [
      circlePoly(255, 345, 48, 65),
      circlePoly(330, 125, 48, 62),
    ],
    waterOb: [
      rectPoly(40, 315, 155, 60),
      rectPoly(315, 315, 155, 60),
    ],
    pathOb: [],
    trees: [
      { x: 205, y: 430, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 300, y: 255, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 365, y: 155, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
    ],
    baseWind: { directionDeg: 215, speedMph: 9 },
    tip: "Both the creek bridge and the green are iced—shape your throw curve so the slide stops near the pin!",
  },

  // Hole 5: Avalanche Split — FORKED FAIRWAY (Par 5, 690 ft)
  {
    number: 5,
    name: "Avalanche Split",
    par: 5,
    distanceFt: 690,
    width: 540,
    height: 750,
    tee: { x: 270, y: 695 },
    basket: { x: 270, y: 58 },
    fairways: [
      // Fork 0: West Drift (safe curving snow)
      curvedRibbon([
        { x: 270, y: 715, halfW: 54 },
        { x: 160, y: 585, halfW: 54 },
        { x: 112, y: 430, halfW: 56 },
        { x: 145, y: 265, halfW: 54 },
        { x: 270, y: 42, halfW: 50 },
      ]),
      // Fork 1: Glacier Express (fast icy right lane)
      curvedRibbon([
        { x: 270, y: 715, halfW: 46 },
        { x: 375, y: 575, halfW: 42 },
        { x: 405, y: 415, halfW: 40 },
        { x: 365, y: 255, halfW: 42 },
        { x: 270, y: 42, halfW: 50 },
      ]),
    ],
    forkLabels: [
      { label: "WEST DRIFT", pos: { x: 115, y: 425 }, fairwayIndex: 0 },
      { label: "GLACIER EXPRESS", pos: { x: 402, y: 415 }, fairwayIndex: 1 },
    ],
    iceZones: [
      curvedRibbon([
        { x: 375, y: 545, halfW: 36 },
        { x: 402, y: 415, halfW: 36 },
        { x: 365, y: 280, halfW: 36 },
      ]),
      circlePoly(135, 290, 42, 52),
    ],
    waterOb: [circlePoly(270, 415, 62, 95)],
    pathOb: [],
    trees: [
      { x: 165, y: 505, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 372, y: 505, trunkRadius: 8, canopyRadius: 21, kind: "pine" },
      { x: 145, y: 345, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 270, y: 215, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
    ],
    baseWind: { directionDeg: 30, speedMph: 8 },
    tip: "Glacier Express can add 100+ ft of curving slide—aim an anhyzer or hyzer to stay on the ice ribbon.",
  },

  // Hole 6: Skating Rink S — Twin Ice Sheets (Par 4, 545 ft)
  {
    number: 6,
    name: "Skating Rink S",
    par: 4,
    distanceFt: 545,
    width: 480,
    height: 640,
    tee: { x: 240, y: 585 },
    basket: { x: 240, y: 62 },
    fairways: [
      curvedRibbon([
        { x: 240, y: 605, halfW: 56 },
        { x: 155, y: 470, halfW: 56 },
        { x: 305, y: 340, halfW: 56 },
        { x: 185, y: 205, halfW: 54 },
        { x: 240, y: 45, halfW: 50 },
      ]),
    ],
    iceZones: [
      circlePoly(165, 455, 48, 56),
      circlePoly(295, 335, 50, 58),
      circlePoly(195, 200, 46, 52),
    ],
    waterOb: [],
    pathOb: [rectPoly(44, 155, 24, 370), rectPoly(412, 155, 24, 370)],
    trees: [
      { x: 215, y: 410, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 248, y: 270, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 215, y: 145, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
    ],
    baseWind: { directionDeg: 170, speedMph: 8 },
    tip: "Three skating-rink pads line the S-curve—skip from pad to pad without sliding onto the OB paths.",
  },

  // Hole 7: Tundra Fork — FORKED FAIRWAY (Par 4, 560 ft)
  {
    number: 7,
    name: "Tundra Fork",
    par: 4,
    distanceFt: 560,
    width: 520,
    height: 650,
    tee: { x: 260, y: 595 },
    basket: { x: 260, y: 60 },
    fairways: [
      // Fork 0: Powder Trail (safe right)
      curvedRibbon([
        { x: 260, y: 615, halfW: 54 },
        { x: 355, y: 490, halfW: 54 },
        { x: 385, y: 335, halfW: 54 },
        { x: 345, y: 195, halfW: 52 },
        { x: 260, y: 45, halfW: 50 },
      ]),
      // Fork 1: Frozen Channel (icy left shortcut)
      curvedRibbon([
        { x: 260, y: 615, halfW: 46 },
        { x: 175, y: 480, halfW: 40 },
        { x: 148, y: 330, halfW: 38 },
        { x: 175, y: 190, halfW: 42 },
        { x: 260, y: 45, halfW: 50 },
      ]),
    ],
    forkLabels: [
      { label: "POWDER TRAIL", pos: { x: 382, y: 335 }, fairwayIndex: 0 },
      { label: "FROZEN CHANNEL", pos: { x: 148, y: 330 }, fairwayIndex: 1 },
    ],
    iceZones: [
      curvedRibbon([
        { x: 172, y: 460, halfW: 34 },
        { x: 148, y: 330, halfW: 34 },
        { x: 175, y: 205, halfW: 34 },
      ]),
    ],
    waterOb: [circlePoly(52, 330, 52, 140)],
    pathOb: [],
    trees: [
      { x: 265, y: 430, trunkRadius: 9, canopyRadius: 24, kind: "pine" },
      { x: 265, y: 330, trunkRadius: 9, canopyRadius: 24, kind: "pine" },
      { x: 265, y: 235, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 365, y: 270, trunkRadius: 7, canopyRadius: 21, kind: "pine" },
    ],
    baseWind: { directionDeg: 350, speedMph: 9 },
    tip: "Frozen Channel rewards a controlled right-curving slide; Powder Trail gives soft landings.",
  },

  // Hole 8: Icicle Hook — Right Crescent with Iced Green (Par 4, 520 ft)
  {
    number: 8,
    name: "Icicle Hook",
    par: 4,
    distanceFt: 520,
    width: 500,
    height: 620,
    tee: { x: 150, y: 560 },
    basket: { x: 355, y: 70 },
    fairways: [
      curvedRibbon([
        { x: 150, y: 580, halfW: 56 },
        { x: 150, y: 455, halfW: 56 },
        { x: 210, y: 330, halfW: 58 },
        { x: 305, y: 215, halfW: 56 },
        { x: 355, y: 52, halfW: 50 },
      ]),
    ],
    iceZones: [
      curvedRibbon([
        { x: 195, y: 360, halfW: 44 },
        { x: 265, y: 265, halfW: 44 },
        { x: 335, y: 165, halfW: 44 },
      ]),
      circlePoly(355, 95, 48, 48),
    ],
    waterOb: [circlePoly(360, 385, 76, 86)],
    pathOb: [],
    trees: [
      { x: 170, y: 405, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 255, y: 270, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 310, y: 135, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
    ],
    baseWind: { directionDeg: 65, speedMph: 8 },
    tip: "An anhyzer slide can curl straight into the iced green—or slide right into the chains for an eagle!",
  },

  // Hole 9: Polar Summit — FORKED FAIRWAY Marathon (Par 5, 705 ft)
  {
    number: 9,
    name: "Polar Summit",
    par: 5,
    distanceFt: 705,
    width: 540,
    height: 760,
    tee: { x: 270, y: 705 },
    basket: { x: 270, y: 58 },
    fairways: [
      // Fork 0: Safe Snowfield (left)
      curvedRibbon([
        { x: 270, y: 725, halfW: 56 },
        { x: 160, y: 590, halfW: 56 },
        { x: 112, y: 430, halfW: 56 },
        { x: 145, y: 265, halfW: 54 },
        { x: 270, y: 42, halfW: 52 },
      ]),
      // Fork 1: Glacier Highway (right, double ice)
      curvedRibbon([
        { x: 270, y: 725, halfW: 48 },
        { x: 375, y: 580, halfW: 42 },
        { x: 405, y: 420, halfW: 40 },
        { x: 365, y: 255, halfW: 44 },
        { x: 270, y: 42, halfW: 52 },
      ]),
    ],
    forkLabels: [
      { label: "SAFE SNOWFIELD", pos: { x: 115, y: 425 }, fairwayIndex: 0 },
      { label: "GLACIER HIGHWAY", pos: { x: 402, y: 415 }, fairwayIndex: 1 },
    ],
    iceZones: [
      curvedRibbon([
        { x: 375, y: 560, halfW: 36 },
        { x: 405, y: 420, halfW: 36 },
        { x: 365, y: 270, halfW: 36 },
      ]),
      circlePoly(270, 115, 52, 54),
    ],
    waterOb: [circlePoly(270, 420, 62, 98)],
    pathOb: [rectPoly(478, 175, 24, 400)],
    trees: [
      { x: 165, y: 510, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 372, y: 505, trunkRadius: 8, canopyRadius: 21, kind: "pine" },
      { x: 150, y: 315, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 270, y: 210, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
    ],
    baseWind: { directionDeg: 260, speedMph: 9 },
    tip: "Glacier Highway slides deep toward the iced green—finish strong on the polar finale!",
  },
];
