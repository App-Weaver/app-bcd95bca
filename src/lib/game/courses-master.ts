import type { HoleDefinition, Point, Polygon } from "./types";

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

/**
 * Builds a smooth curving ribbon polygon from a sequence of centerline waypoints.
 */
function curvedRibbon(waypoints: Array<{ x: number; y: number; halfW: number }>): Polygon {
  const left: Point[] = [];
  const right: Point[] = [];

  for (let i = 0; i < waypoints.length; i += 1) {
    const prev = waypoints[Math.max(0, i - 1)];
    const next = waypoints[Math.min(waypoints.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    // Perpendicular unit normal
    const nx = -dy / len;
    const ny = dx / len;
    const cur = waypoints[i];
    left.push({ x: Math.round(cur.x + nx * cur.halfW), y: Math.round(cur.y + ny * cur.halfW) });
    right.push({ x: Math.round(cur.x - nx * cur.halfW), y: Math.round(cur.y - ny * cur.halfW) });
  }

  return [...left, ...right.reverse()];
}

/**
 * Course 6: Redwood Canyon — Long Canyon (Pro · Par 37)
 * Longer holes (375–720 ft), sweeping S-curving canyon fairways, and dense mid-fairway tree obstacles.
 */
export const REDWOOD_CANYON_HOLES: HoleDefinition[] = [
  // Hole 1: Canyon S-Bend — Par 4, 520 ft
  {
    number: 1,
    name: "Canyon S-Bend",
    par: 4,
    distanceFt: 520,
    width: 480,
    height: 620,
    tee: { x: 170, y: 565 },
    basket: { x: 310, y: 62 },
    fairways: [
      curvedRibbon([
        { x: 170, y: 585, halfW: 54 },
        { x: 150, y: 495, halfW: 56 },
        { x: 185, y: 400, halfW: 58 },
        { x: 280, y: 310, halfW: 58 },
        { x: 345, y: 220, halfW: 56 },
        { x: 325, y: 130, halfW: 54 },
        { x: 310, y: 45, halfW: 50 },
      ]),
    ],
    waterOb: [],
    pathOb: [rectPoly(412, 130, 26, 420)],
    trees: [
      { x: 175, y: 440, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 235, y: 350, trunkRadius: 8, canopyRadius: 24, kind: "oak" },
      { x: 312, y: 270, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 300, y: 185, trunkRadius: 8, canopyRadius: 22, kind: "oak" },
      { x: 355, y: 135, trunkRadius: 7, canopyRadius: 21, kind: "pine" },
      { x: 268, y: 105, trunkRadius: 7, canopyRadius: 21, kind: "pine" },
      { x: 112, y: 360, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 220, y: 225, trunkRadius: 8, canopyRadius: 24, kind: "oak" },
    ],
    baseWind: { directionDeg: 295, speedMph: 9 },
    tip: "Shape an anhyzer around the mid-fairway redwoods to reach the upper canyon bend.",
  },
  // Hole 2: Grizzly Switchback — Par 5, 680 ft
  {
    number: 2,
    name: "Grizzly Switchback",
    par: 5,
    distanceFt: 680,
    width: 520,
    height: 740,
    tee: { x: 135, y: 690 },
    basket: { x: 375, y: 65 },
    fairways: [
      curvedRibbon([
        { x: 135, y: 710, halfW: 54 },
        { x: 195, y: 615, halfW: 58 },
        { x: 335, y: 515, halfW: 58 },
        { x: 375, y: 410, halfW: 56 },
        { x: 255, y: 315, halfW: 58 },
        { x: 165, y: 220, halfW: 56 },
        { x: 245, y: 130, halfW: 56 },
        { x: 375, y: 55, halfW: 52 },
      ]),
    ],
    waterOb: [],
    pathOb: [rectPoly(24, 150, 26, 480)],
    trees: [
      { x: 255, y: 565, trunkRadius: 8, canopyRadius: 24, kind: "pine" },
      { x: 350, y: 455, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 300, y: 365, trunkRadius: 8, canopyRadius: 24, kind: "pine" },
      { x: 205, y: 270, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 215, y: 175, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 315, y: 110, trunkRadius: 7, canopyRadius: 21, kind: "oak" },
      { x: 380, y: 210, trunkRadius: 8, canopyRadius: 24, kind: "pine" },
      { x: 140, y: 455, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 435, y: 355, trunkRadius: 8, canopyRadius: 24, kind: "pine" },
    ],
    baseWind: { directionDeg: 40, speedMph: 10 },
    tip: "Three-shot canyon switchback—thread each mid-fairway guardian to stay in the short grass.",
  },
  // Hole 3: Sequoia Slalom — Par 4, 495 ft
  {
    number: 3,
    name: "Sequoia Slalom",
    par: 4,
    distanceFt: 495,
    width: 460,
    height: 600,
    tee: { x: 230, y: 545 },
    basket: { x: 230, y: 60 },
    fairways: [
      curvedRibbon([
        { x: 230, y: 565, halfW: 54 },
        { x: 155, y: 465, halfW: 56 },
        { x: 150, y: 360, halfW: 56 },
        { x: 255, y: 265, halfW: 58 },
        { x: 320, y: 170, halfW: 54 },
        { x: 230, y: 55, halfW: 52 },
      ]),
    ],
    waterOb: [],
    pathOb: [],
    trees: [
      { x: 185, y: 460, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 135, y: 390, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 205, y: 320, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 270, y: 250, trunkRadius: 8, canopyRadius: 22, kind: "oak" },
      { x: 310, y: 185, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 255, y: 135, trunkRadius: 7, canopyRadius: 21, kind: "oak" },
      { x: 190, y: 105, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
      { x: 345, y: 360, trunkRadius: 8, canopyRadius: 24, kind: "pine" },
    ],
    baseWind: { directionDeg: 180, speedMph: 8 },
    tip: "Staggered fairway sequoias demand crisp hyzer-to-anhyzer sequencing.",
  },
  // Hole 4: Redwood Chasm — Par 4, 510 ft
  {
    number: 4,
    name: "Redwood Chasm",
    par: 4,
    distanceFt: 510,
    width: 480,
    height: 620,
    tee: { x: 340, y: 565 },
    basket: { x: 145, y: 65 },
    fairways: [
      curvedRibbon([
        { x: 340, y: 585, halfW: 52 },
        { x: 335, y: 485, halfW: 56 },
        { x: 265, y: 390, halfW: 56 },
        { x: 165, y: 300, halfW: 58 },
        { x: 130, y: 205, halfW: 54 },
        { x: 145, y: 55, halfW: 52 },
      ]),
    ],
    waterOb: [
      curvedRibbon([
        { x: 40, y: 455, halfW: 36 },
        { x: 145, y: 430, halfW: 38 },
        { x: 270, y: 305, halfW: 36 },
        { x: 410, y: 265, halfW: 40 },
      ]),
    ],
    pathOb: [],
    trees: [
      { x: 300, y: 470, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 230, y: 375, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 160, y: 275, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 115, y: 185, trunkRadius: 8, canopyRadius: 22, kind: "oak" },
      { x: 185, y: 130, trunkRadius: 7, canopyRadius: 21, kind: "pine" },
      { x: 110, y: 95, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
    ],
    baseWind: { directionDeg: 250, speedMph: 11 },
    tip: "Carry the canyon creek cleanly or hug the left bank around the mid-fairway pines.",
  },
  // Hole 5: Twin Boulders Bend — Par 3, 375 ft
  {
    number: 5,
    name: "Twin Boulders Bend",
    par: 3,
    distanceFt: 375,
    width: 440,
    height: 490,
    tee: { x: 130, y: 435 },
    basket: { x: 315, y: 75 },
    fairways: [
      curvedRibbon([
        { x: 130, y: 455, halfW: 52 },
        { x: 120, y: 350, halfW: 56 },
        { x: 175, y: 245, halfW: 58 },
        { x: 265, y: 160, halfW: 56 },
        { x: 315, y: 65, halfW: 50 },
      ]),
    ],
    waterOb: [],
    pathOb: [rectPoly(382, 95, 24, 330)],
    trees: [
      { x: 155, y: 335, trunkRadius: 8, canopyRadius: 22, kind: "oak" },
      { x: 205, y: 245, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 255, y: 185, trunkRadius: 8, canopyRadius: 22, kind: "oak" },
      { x: 295, y: 125, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
      { x: 350, y: 105, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
    ],
    baseWind: { directionDeg: 110, speedMph: 9 },
    tip: "Long sweeping Par 3 bending right—an anhyzer driver rides the crescent to the green.",
  },
  // Hole 6: Old Growth Horseshoe — Par 5, 705 ft
  {
    number: 6,
    name: "Old Growth Horseshoe",
    par: 5,
    distanceFt: 705,
    width: 540,
    height: 750,
    tee: { x: 390, y: 695 },
    basket: { x: 145, y: 65 },
    fairways: [
      curvedRibbon([
        { x: 390, y: 715, halfW: 54 },
        { x: 405, y: 605, halfW: 56 },
        { x: 330, y: 505, halfW: 58 },
        { x: 175, y: 425, halfW: 58 },
        { x: 135, y: 325, halfW: 56 },
        { x: 230, y: 225, halfW: 58 },
        { x: 210, y: 135, halfW: 54 },
        { x: 145, y: 55, halfW: 52 },
      ]),
    ],
    waterOb: [circlePoly(375, 305, 86, 68, 20)],
    pathOb: [],
    trees: [
      { x: 375, y: 565, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 280, y: 475, trunkRadius: 8, canopyRadius: 24, kind: "oak" },
      { x: 180, y: 395, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 155, y: 300, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 235, y: 225, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 185, y: 140, trunkRadius: 7, canopyRadius: 21, kind: "oak" },
      { x: 115, y: 105, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
      { x: 255, y: 590, trunkRadius: 8, canopyRadius: 24, kind: "pine" },
    ],
    baseWind: { directionDeg: 325, speedMph: 10 },
    tip: "Wrap left around the deep canyon pond—every landing zone has a mid-fairway redwood to navigate.",
  },
  // Hole 7: Fallen Timber Curve — Par 4, 535 ft
  {
    number: 7,
    name: "Fallen Timber Curve",
    par: 4,
    distanceFt: 535,
    width: 480,
    height: 640,
    tee: { x: 165, y: 585 },
    basket: { x: 330, y: 65 },
    fairways: [
      curvedRibbon([
        { x: 165, y: 605, halfW: 52 },
        { x: 235, y: 505, halfW: 56 },
        { x: 330, y: 405, halfW: 56 },
        { x: 350, y: 300, halfW: 56 },
        { x: 280, y: 200, halfW: 56 },
        { x: 330, y: 55, halfW: 52 },
      ]),
    ],
    waterOb: [],
    pathOb: [rectPoly(32, 120, 26, 440)],
    trees: [
      { x: 225, y: 505, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 315, y: 425, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 355, y: 330, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 310, y: 245, trunkRadius: 8, canopyRadius: 22, kind: "oak" },
      { x: 285, y: 165, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 365, y: 120, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
      { x: 280, y: 85, trunkRadius: 7, canopyRadius: 20, kind: "oak" },
    ],
    baseWind: { directionDeg: 215, speedMph: 11 },
    tip: "Tight curving timber corridor—keep shots clean of the staggered center trunks.",
  },
  // Hole 8: Canyon Overlook — Par 3, 390 ft
  {
    number: 8,
    name: "Canyon Overlook",
    par: 3,
    distanceFt: 390,
    width: 460,
    height: 500,
    tee: { x: 330, y: 445 },
    basket: { x: 125, y: 70 },
    fairways: [
      curvedRibbon([
        { x: 330, y: 465, halfW: 50 },
        { x: 315, y: 365, halfW: 54 },
        { x: 230, y: 270, halfW: 56 },
        { x: 145, y: 175, halfW: 54 },
        { x: 125, y: 65, halfW: 52 },
      ]),
    ],
    waterOb: [rectPoly(20, 260, 150, 165)],
    pathOb: [],
    trees: [
      { x: 285, y: 350, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 225, y: 260, trunkRadius: 8, canopyRadius: 22, kind: "oak" },
      { x: 165, y: 170, trunkRadius: 8, canopyRadius: 21, kind: "pine" },
      { x: 92, y: 110, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
      { x: 175, y: 85, trunkRadius: 7, canopyRadius: 20, kind: "oak" },
    ],
    baseWind: { directionDeg: 70, speedMph: 12 },
    tip: "Demanding 390 ft curving Par 3—hyzer around the mid-fairway oaks above the chasm pond.",
  },
  // Hole 9: Cathedral Finale — Par 5, 720 ft
  {
    number: 9,
    name: "Cathedral Finale",
    par: 5,
    distanceFt: 720,
    width: 540,
    height: 760,
    tee: { x: 270, y: 705 },
    basket: { x: 270, y: 60 },
    fairways: [
      curvedRibbon([
        { x: 270, y: 725, halfW: 54 },
        { x: 160, y: 625, halfW: 58 },
        { x: 130, y: 515, halfW: 58 },
        { x: 245, y: 415, halfW: 58 },
        { x: 390, y: 315, halfW: 58 },
        { x: 395, y: 210, halfW: 56 },
        { x: 315, y: 125, halfW: 54 },
        { x: 270, y: 50, halfW: 52 },
      ]),
    ],
    waterOb: [
      circlePoly(395, 535, 75, 65, 18),
      circlePoly(135, 255, 75, 68, 18),
    ],
    pathOb: [rectPoly(482, 95, 24, 570)],
    trees: [
      { x: 185, y: 610, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 145, y: 505, trunkRadius: 8, canopyRadius: 24, kind: "oak" },
      { x: 235, y: 420, trunkRadius: 8, canopyRadius: 24, kind: "pine" },
      { x: 345, y: 340, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 395, y: 245, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 335, y: 155, trunkRadius: 8, canopyRadius: 22, kind: "oak" },
      { x: 235, y: 100, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
      { x: 310, y: 88, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
    ],
    baseWind: { directionDeg: 340, speedMph: 12 },
    tip: "720 ft double-S redwood cathedral—weave through twin ponds and fairway giants to finish!",
  },
];

/**
 * Course 7: Serpent River — Master River (Pro · Par 38)
 * Sweeping river-valley par-4s and par-5s (385–740 ft), dramatic S-curves, water crossings, and fairway obstacles.
 */
export const SERPENT_RIVER_HOLES: HoleDefinition[] = [
  // Hole 1: Oxbow Opener — Par 4, 530 ft
  {
    number: 1,
    name: "Oxbow Opener",
    par: 4,
    distanceFt: 530,
    width: 500,
    height: 640,
    tee: { x: 140, y: 585 },
    basket: { x: 345, y: 65 },
    fairways: [
      curvedRibbon([
        { x: 140, y: 605, halfW: 54 },
        { x: 135, y: 500, halfW: 56 },
        { x: 210, y: 395, halfW: 58 },
        { x: 335, y: 295, halfW: 58 },
        { x: 370, y: 185, halfW: 54 },
        { x: 345, y: 55, halfW: 52 },
      ]),
    ],
    waterOb: [
      curvedRibbon([
        { x: 25, y: 350, halfW: 48 },
        { x: 105, y: 245, halfW: 52 },
        { x: 175, y: 125, halfW: 52 },
        { x: 145, y: 15, halfW: 50 },
      ]),
    ],
    pathOb: [],
    trees: [
      { x: 165, y: 475, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 245, y: 375, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 325, y: 285, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 360, y: 195, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 305, y: 115, trunkRadius: 7, canopyRadius: 21, kind: "oak" },
      { x: 390, y: 105, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
    ],
    baseWind: { directionDeg: 85, speedMph: 10 },
    tip: "Follow the oxbow bend right while avoiding the river channel and mid-fairway willows.",
  },
  // Hole 2: Serpent's Tail — Par 5, 710 ft
  {
    number: 2,
    name: "Serpent's Tail",
    par: 5,
    distanceFt: 710,
    width: 540,
    height: 750,
    tee: { x: 390, y: 695 },
    basket: { x: 150, y: 65 },
    fairways: [
      curvedRibbon([
        { x: 390, y: 715, halfW: 54 },
        { x: 350, y: 605, halfW: 58 },
        { x: 200, y: 515, halfW: 58 },
        { x: 155, y: 405, halfW: 58 },
        { x: 295, y: 305, halfW: 58 },
        { x: 365, y: 205, halfW: 56 },
        { x: 255, y: 120, halfW: 54 },
        { x: 150, y: 55, halfW: 52 },
      ]),
    ],
    waterOb: [
      circlePoly(415, 445, 72, 72, 18),
      circlePoly(120, 235, 68, 66, 18),
    ],
    pathOb: [],
    trees: [
      { x: 315, y: 580, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 205, y: 490, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 175, y: 385, trunkRadius: 8, canopyRadius: 24, kind: "pine" },
      { x: 285, y: 305, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 350, y: 215, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 265, y: 135, trunkRadius: 8, canopyRadius: 22, kind: "oak" },
      { x: 195, y: 95, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
      { x: 108, y: 95, trunkRadius: 7, canopyRadius: 20, kind: "oak" },
    ],
    baseWind: { directionDeg: 265, speedMph: 11 },
    tip: "Winding 710 ft double-S river fairway—every bend is guarded by water and fairway trees.",
  },
  // Hole 3: Rapids Crescent — Par 4, 505 ft
  {
    number: 3,
    name: "Rapids Crescent",
    par: 4,
    distanceFt: 505,
    width: 480,
    height: 610,
    tee: { x: 120, y: 555 },
    basket: { x: 135, y: 65 },
    fairways: [
      curvedRibbon([
        { x: 120, y: 575, halfW: 52 },
        { x: 240, y: 495, halfW: 56 },
        { x: 350, y: 390, halfW: 58 },
        { x: 365, y: 280, halfW: 58 },
        { x: 270, y: 175, halfW: 56 },
        { x: 135, y: 60, halfW: 54 },
      ]),
    ],
    waterOb: [circlePoly(135, 310, 96, 118, 22)],
    pathOb: [],
    trees: [
      { x: 255, y: 485, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 345, y: 390, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 365, y: 290, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 295, y: 195, trunkRadius: 8, canopyRadius: 22, kind: "oak" },
      { x: 205, y: 120, trunkRadius: 7, canopyRadius: 21, kind: "pine" },
      { x: 95, y: 105, trunkRadius: 7, canopyRadius: 20, kind: "oak" },
    ],
    baseWind: { directionDeg: 130, speedMph: 11 },
    tip: "Big C-curve wrapping clockwise around the central rapids—play safe around or cut the corner.",
  },
  // Hole 4: Driftwood Chute — Par 4, 540 ft
  {
    number: 4,
    name: "Driftwood Chute",
    par: 4,
    distanceFt: 540,
    width: 480,
    height: 640,
    tee: { x: 250, y: 585 },
    basket: { x: 230, y: 60 },
    fairways: [
      curvedRibbon([
        { x: 250, y: 605, halfW: 54 },
        { x: 330, y: 505, halfW: 56 },
        { x: 335, y: 395, halfW: 56 },
        { x: 220, y: 300, halfW: 56 },
        { x: 150, y: 200, halfW: 56 },
        { x: 230, y: 55, halfW: 52 },
      ]),
    ],
    waterOb: [
      rectPoly(18, 355, 118, 235),
      rectPoly(355, 45, 108, 235),
    ],
    pathOb: [],
    trees: [
      { x: 315, y: 495, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 330, y: 395, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 245, y: 310, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 175, y: 220, trunkRadius: 8, canopyRadius: 22, kind: "oak" },
      { x: 195, y: 130, trunkRadius: 7, canopyRadius: 21, kind: "pine" },
      { x: 270, y: 95, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
    ],
    baseWind: { directionDeg: 35, speedMph: 12 },
    tip: "Water guards both flanks of the S-curve—split the fairway trees with controlled fairway drivers.",
  },
  // Hole 5: Eddy Island Bend — Par 3, 385 ft
  {
    number: 5,
    name: "Eddy Island Bend",
    par: 3,
    distanceFt: 385,
    width: 460,
    height: 490,
    tee: { x: 145, y: 435 },
    basket: { x: 300, y: 105 },
    fairways: [
      curvedRibbon([
        { x: 145, y: 455, halfW: 54 },
        { x: 155, y: 365, halfW: 56 },
        { x: 215, y: 295, halfW: 54 },
      ]),
      circlePoly(300, 110, 68, 58, 22),
    ],
    waterOb: [rectPoly(24, 24, 412, 235)],
    pathOb: [],
    trees: [
      { x: 185, y: 340, trunkRadius: 8, canopyRadius: 22, kind: "oak" },
      { x: 255, y: 142, trunkRadius: 7, canopyRadius: 19, kind: "pine" },
      { x: 342, y: 138, trunkRadius: 7, canopyRadius: 19, kind: "oak" },
      { x: 298, y: 62, trunkRadius: 7, canopyRadius: 18, kind: "pine" },
    ],
    baseWind: { directionDeg: 210, speedMph: 12 },
    tip: "Long 385 ft approach into a tree-ringed river island—lay up to the peninsula or fire straight for the island!",
  },
  // Hole 6: Meander Marathon — Par 5, 735 ft
  {
    number: 6,
    name: "Meander Marathon",
    par: 5,
    distanceFt: 735,
    width: 540,
    height: 760,
    tee: { x: 140, y: 705 },
    basket: { x: 395, y: 65 },
    fairways: [
      curvedRibbon([
        { x: 140, y: 725, halfW: 54 },
        { x: 255, y: 635, halfW: 58 },
        { x: 395, y: 545, halfW: 58 },
        { x: 385, y: 435, halfW: 56 },
        { x: 215, y: 350, halfW: 58 },
        { x: 145, y: 250, halfW: 56 },
        { x: 270, y: 155, halfW: 58 },
        { x: 395, y: 55, halfW: 52 },
      ]),
    ],
    waterOb: [
      curvedRibbon([
        { x: 20, y: 485, halfW: 38 },
        { x: 145, y: 470, halfW: 40 },
        { x: 245, y: 485, halfW: 38 },
      ]),
      curvedRibbon([
        { x: 315, y: 265, halfW: 38 },
        { x: 425, y: 255, halfW: 40 },
        { x: 520, y: 270, halfW: 38 },
      ]),
    ],
    pathOb: [],
    trees: [
      { x: 270, y: 620, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 385, y: 525, trunkRadius: 8, canopyRadius: 24, kind: "pine" },
      { x: 340, y: 420, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 205, y: 335, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 165, y: 240, trunkRadius: 8, canopyRadius: 22, kind: "oak" },
      { x: 280, y: 155, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 350, y: 95, trunkRadius: 7, canopyRadius: 20, kind: "oak" },
      { x: 435, y: 95, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
    ],
    baseWind: { directionDeg: 300, speedMph: 11 },
    tip: "Triple-bend 735 ft river marathon—plan three clean landing zones around the fairway obstacles.",
  },
  // Hole 7: Willow Weir — Par 4, 520 ft
  {
    number: 7,
    name: "Willow Weir",
    par: 4,
    distanceFt: 520,
    width: 480,
    height: 620,
    tee: { x: 345, y: 565 },
    basket: { x: 135, y: 65 },
    fairways: [
      curvedRibbon([
        { x: 345, y: 585, halfW: 54 },
        { x: 355, y: 475, halfW: 56 },
        { x: 265, y: 375, halfW: 58 },
        { x: 155, y: 275, halfW: 58 },
        { x: 120, y: 175, halfW: 56 },
        { x: 135, y: 55, halfW: 52 },
      ]),
    ],
    waterOb: [
      curvedRibbon([
        { x: 20, y: 390, halfW: 32 },
        { x: 175, y: 355, halfW: 34 },
        { x: 335, y: 315, halfW: 34 },
        { x: 465, y: 280, halfW: 34 },
      ]),
    ],
    pathOb: [rectPoly(418, 340, 24, 240)],
    trees: [
      { x: 330, y: 465, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 265, y: 395, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 175, y: 270, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 130, y: 180, trunkRadius: 8, canopyRadius: 22, kind: "pine" },
      { x: 180, y: 115, trunkRadius: 7, canopyRadius: 21, kind: "oak" },
      { x: 95, y: 95, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
    ],
    baseWind: { directionDeg: 160, speedMph: 12 },
    tip: "Cross the diagonal weir creek cleanly and curve around the left-side willow grove.",
  },
  // Hole 8: Heron Hook — Par 4, 550 ft
  {
    number: 8,
    name: "Heron Hook",
    par: 4,
    distanceFt: 550,
    width: 500,
    height: 650,
    tee: { x: 145, y: 595 },
    basket: { x: 345, y: 65 },
    fairways: [
      curvedRibbon([
        { x: 145, y: 615, halfW: 54 },
        { x: 120, y: 505, halfW: 56 },
        { x: 145, y: 385, halfW: 58 },
        { x: 245, y: 275, halfW: 58 },
        { x: 355, y: 180, halfW: 56 },
        { x: 345, y: 55, halfW: 52 },
      ]),
    ],
    waterOb: [circlePoly(345, 425, 95, 110, 22)],
    pathOb: [],
    trees: [
      { x: 140, y: 495, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 155, y: 375, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 230, y: 285, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 315, y: 205, trunkRadius: 8, canopyRadius: 22, kind: "oak" },
      { x: 385, y: 130, trunkRadius: 7, canopyRadius: 21, kind: "pine" },
      { x: 300, y: 95, trunkRadius: 7, canopyRadius: 20, kind: "oak" },
    ],
    baseWind: { directionDeg: 25, speedMph: 13 },
    tip: "Sweep wide left around Heron Bayou, then hook sharply right into the guarded pocket green.",
  },
  // Hole 9: Delta Crown — Par 5, 740 ft
  {
    number: 9,
    name: "Delta Crown",
    par: 5,
    distanceFt: 740,
    width: 540,
    height: 760,
    tee: { x: 270, y: 705 },
    basket: { x: 270, y: 60 },
    fairways: [
      curvedRibbon([
        { x: 270, y: 725, halfW: 54 },
        { x: 385, y: 625, halfW: 58 },
        { x: 405, y: 515, halfW: 58 },
        { x: 275, y: 415, halfW: 58 },
        { x: 140, y: 315, halfW: 58 },
        { x: 145, y: 205, halfW: 56 },
        { x: 235, y: 120, halfW: 54 },
        { x: 270, y: 50, halfW: 52 },
      ]),
    ],
    waterOb: [
      circlePoly(135, 535, 82, 72, 20),
      circlePoly(405, 255, 82, 72, 20),
    ],
    pathOb: [rectPoly(26, 95, 24, 570)],
    trees: [
      { x: 355, y: 615, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 405, y: 510, trunkRadius: 8, canopyRadius: 24, kind: "oak" },
      { x: 285, y: 420, trunkRadius: 8, canopyRadius: 24, kind: "pine" },
      { x: 175, y: 330, trunkRadius: 8, canopyRadius: 23, kind: "oak" },
      { x: 145, y: 225, trunkRadius: 8, canopyRadius: 23, kind: "pine" },
      { x: 220, y: 135, trunkRadius: 8, canopyRadius: 22, kind: "oak" },
      { x: 315, y: 95, trunkRadius: 7, canopyRadius: 20, kind: "pine" },
      { x: 225, y: 85, trunkRadius: 7, canopyRadius: 20, kind: "oak" },
    ],
    baseWind: { directionDeg: 285, speedMph: 13 },
    tip: "740 ft master river finale—navigate dual bayous, path OB, and eight fairway guardians!",
  },
];
