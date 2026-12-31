import type { CourseId } from "./types";

export type WaterPatternStyle =
  | "diagonal"
  | "ripples"
  | "current"
  | "waves"
  | "glacial"
  | "shimmer";

export type TreeVisualStyle =
  | "classic"
  | "parkland"
  | "woodland"
  | "coastal"
  | "alpine"
  | "tournament";

export type FairwayPatternStyle = "horizontal" | "diagonal" | "tight";

// Strict Mid-Century National Park / WPA Silkscreen Poster Palette
export const WPA_SWATCHES = {
  cream: "#F4EFE1",
  parchment: "#E6DEC8",
  deepPine: "#1F352B",
  forestGreen: "#345641",
  sageGreen: "#4E7454",
  mossGreen: "#75966B",
  fairwayGreen: "#A7B57E",
  meadowGold: "#C8C794",
  terracotta: "#C9683A",
  burntOrange: "#B24C2B",
  ochre: "#D8A24A",
  harvestGold: "#C68E3F",
  slateBlue: "#4F7B8A",
  mistBlue: "#7AA1AD",
  sandTan: "#D5C5A3",
  warmInk: "#2B2A24",
} as const;

export type CourseMapTheme = {
  id: CourseId;
  // Outer surround & base meadow/rough
  backdrop: string;
  roughBase: string;
  contourBandA: string;
  contourBandB: string;
  // Fairway (playable high-contrast silkscreen area)
  fairway: string;
  fairwayStripe: string;
  fairwayPattern: FairwayPatternStyle;
  // Water hazards bordered by flat #D5C5A3 banks
  waterFill: string;
  waterHighlight: string;
  waterBank: string;
  waterPattern: WaterPatternStyle;
  waterLabel: string;
  // Walking paths (Ochre / Harvest Gold bordered by #D5C5A3 banks)
  pathFill: string;
  pathBank: string;
  pathStripe: string;
  // Trees (two-tone sunlit left / shadowed right silkscreen silhouettes)
  treeStyle: TreeVisualStyle;
  pineSunlit: string;
  pineShadow: string;
  oakSunlit: string;
  oakShadow: string;
  trunkFill: string;
  // Props (boulders, cabins)
  boulderLight: string;
  boulderDark: string;
  cabinRoof: string;
  cabinWall: string;
  // Vignette pine silhouette
  vignettePine: string;
};

export const COURSE_MAP_THEMES: Record<CourseId, CourseMapTheme> = {
  "pinecrest-9": {
    id: "pinecrest-9",
    backdrop: WPA_SWATCHES.deepPine,
    roughBase: WPA_SWATCHES.sageGreen,
    contourBandA: WPA_SWATCHES.forestGreen,
    contourBandB: WPA_SWATCHES.mossGreen,
    fairway: WPA_SWATCHES.fairwayGreen,
    fairwayStripe: WPA_SWATCHES.meadowGold,
    fairwayPattern: "horizontal",
    waterFill: WPA_SWATCHES.slateBlue,
    waterHighlight: WPA_SWATCHES.mistBlue,
    waterBank: WPA_SWATCHES.sandTan,
    waterPattern: "diagonal",
    waterLabel: "WATER · OB",
    pathFill: WPA_SWATCHES.ochre,
    pathBank: WPA_SWATCHES.sandTan,
    pathStripe: WPA_SWATCHES.harvestGold,
    treeStyle: "classic",
    pineSunlit: WPA_SWATCHES.forestGreen,
    pineShadow: WPA_SWATCHES.deepPine,
    oakSunlit: WPA_SWATCHES.mossGreen,
    oakShadow: WPA_SWATCHES.forestGreen,
    trunkFill: WPA_SWATCHES.warmInk,
    boulderLight: WPA_SWATCHES.parchment,
    boulderDark: WPA_SWATCHES.sandTan,
    cabinRoof: WPA_SWATCHES.terracotta,
    cabinWall: WPA_SWATCHES.parchment,
    vignettePine: WPA_SWATCHES.deepPine,
  },
  "meadowbrook-9": {
    id: "meadowbrook-9",
    backdrop: WPA_SWATCHES.deepPine,
    roughBase: WPA_SWATCHES.mossGreen,
    contourBandA: WPA_SWATCHES.sageGreen,
    contourBandB: WPA_SWATCHES.fairwayGreen,
    fairway: WPA_SWATCHES.meadowGold,
    fairwayStripe: WPA_SWATCHES.fairwayGreen,
    fairwayPattern: "diagonal",
    waterFill: WPA_SWATCHES.slateBlue,
    waterHighlight: WPA_SWATCHES.mistBlue,
    waterBank: WPA_SWATCHES.sandTan,
    waterPattern: "ripples",
    waterLabel: "POND · OB",
    pathFill: WPA_SWATCHES.ochre,
    pathBank: WPA_SWATCHES.sandTan,
    pathStripe: WPA_SWATCHES.harvestGold,
    treeStyle: "parkland",
    pineSunlit: WPA_SWATCHES.sageGreen,
    pineShadow: WPA_SWATCHES.forestGreen,
    oakSunlit: WPA_SWATCHES.mossGreen,
    oakShadow: WPA_SWATCHES.sageGreen,
    trunkFill: WPA_SWATCHES.warmInk,
    boulderLight: WPA_SWATCHES.cream,
    boulderDark: WPA_SWATCHES.sandTan,
    cabinRoof: WPA_SWATCHES.terracotta,
    cabinWall: WPA_SWATCHES.cream,
    vignettePine: WPA_SWATCHES.deepPine,
  },
  "whispering-woods-9": {
    id: "whispering-woods-9",
    backdrop: WPA_SWATCHES.deepPine,
    roughBase: WPA_SWATCHES.forestGreen,
    contourBandA: WPA_SWATCHES.deepPine,
    contourBandB: WPA_SWATCHES.sageGreen,
    fairway: WPA_SWATCHES.fairwayGreen,
    fairwayStripe: WPA_SWATCHES.mossGreen,
    fairwayPattern: "horizontal",
    waterFill: WPA_SWATCHES.slateBlue,
    waterHighlight: WPA_SWATCHES.mistBlue,
    waterBank: WPA_SWATCHES.sandTan,
    waterPattern: "current",
    waterLabel: "CREEK · OB",
    pathFill: WPA_SWATCHES.harvestGold,
    pathBank: WPA_SWATCHES.sandTan,
    pathStripe: WPA_SWATCHES.ochre,
    treeStyle: "woodland",
    pineSunlit: WPA_SWATCHES.forestGreen,
    pineShadow: WPA_SWATCHES.deepPine,
    oakSunlit: WPA_SWATCHES.terracotta,
    oakShadow: WPA_SWATCHES.burntOrange,
    trunkFill: WPA_SWATCHES.warmInk,
    boulderLight: WPA_SWATCHES.sandTan,
    boulderDark: WPA_SWATCHES.warmInk,
    cabinRoof: WPA_SWATCHES.burntOrange,
    cabinWall: WPA_SWATCHES.parchment,
    vignettePine: WPA_SWATCHES.deepPine,
  },
  "saltwind-bluffs-9": {
    id: "saltwind-bluffs-9",
    backdrop: WPA_SWATCHES.deepPine,
    roughBase: WPA_SWATCHES.mossGreen,
    contourBandA: WPA_SWATCHES.sageGreen,
    contourBandB: WPA_SWATCHES.sandTan,
    fairway: WPA_SWATCHES.meadowGold,
    fairwayStripe: WPA_SWATCHES.fairwayGreen,
    fairwayPattern: "diagonal",
    waterFill: WPA_SWATCHES.slateBlue,
    waterHighlight: WPA_SWATCHES.mistBlue,
    waterBank: WPA_SWATCHES.sandTan,
    waterPattern: "waves",
    waterLabel: "COAST · OB",
    pathFill: WPA_SWATCHES.ochre,
    pathBank: WPA_SWATCHES.sandTan,
    pathStripe: WPA_SWATCHES.harvestGold,
    treeStyle: "coastal",
    pineSunlit: WPA_SWATCHES.sageGreen,
    pineShadow: WPA_SWATCHES.deepPine,
    oakSunlit: WPA_SWATCHES.mossGreen,
    oakShadow: WPA_SWATCHES.forestGreen,
    trunkFill: WPA_SWATCHES.warmInk,
    boulderLight: WPA_SWATCHES.parchment,
    boulderDark: WPA_SWATCHES.slateBlue,
    cabinRoof: WPA_SWATCHES.terracotta,
    cabinWall: WPA_SWATCHES.cream,
    vignettePine: WPA_SWATCHES.deepPine,
  },
  "granite-peak-9": {
    id: "granite-peak-9",
    backdrop: WPA_SWATCHES.deepPine,
    roughBase: WPA_SWATCHES.forestGreen,
    contourBandA: WPA_SWATCHES.sageGreen,
    contourBandB: WPA_SWATCHES.slateBlue,
    fairway: WPA_SWATCHES.fairwayGreen,
    fairwayStripe: WPA_SWATCHES.meadowGold,
    fairwayPattern: "tight",
    waterFill: WPA_SWATCHES.slateBlue,
    waterHighlight: WPA_SWATCHES.mistBlue,
    waterBank: WPA_SWATCHES.sandTan,
    waterPattern: "glacial",
    waterLabel: "TARN · OB",
    pathFill: WPA_SWATCHES.ochre,
    pathBank: WPA_SWATCHES.sandTan,
    pathStripe: WPA_SWATCHES.harvestGold,
    treeStyle: "alpine",
    pineSunlit: WPA_SWATCHES.forestGreen,
    pineShadow: WPA_SWATCHES.deepPine,
    oakSunlit: WPA_SWATCHES.sageGreen,
    oakShadow: WPA_SWATCHES.deepPine,
    trunkFill: WPA_SWATCHES.warmInk,
    boulderLight: WPA_SWATCHES.cream,
    boulderDark: WPA_SWATCHES.slateBlue,
    cabinRoof: WPA_SWATCHES.burntOrange,
    cabinWall: WPA_SWATCHES.parchment,
    vignettePine: WPA_SWATCHES.deepPine,
  },
  "redwood-canyon-9": {
    id: "redwood-canyon-9",
    backdrop: WPA_SWATCHES.deepPine,
    roughBase: WPA_SWATCHES.forestGreen,
    contourBandA: WPA_SWATCHES.sageGreen,
    contourBandB: WPA_SWATCHES.mossGreen,
    fairway: WPA_SWATCHES.fairwayGreen,
    fairwayStripe: WPA_SWATCHES.meadowGold,
    fairwayPattern: "diagonal",
    waterFill: WPA_SWATCHES.slateBlue,
    waterHighlight: WPA_SWATCHES.mistBlue,
    waterBank: WPA_SWATCHES.sandTan,
    waterPattern: "current",
    waterLabel: "CANYON · OB",
    pathFill: WPA_SWATCHES.harvestGold,
    pathBank: WPA_SWATCHES.sandTan,
    pathStripe: WPA_SWATCHES.ochre,
    treeStyle: "woodland",
    pineSunlit: WPA_SWATCHES.sageGreen,
    pineShadow: WPA_SWATCHES.deepPine,
    oakSunlit: WPA_SWATCHES.terracotta,
    oakShadow: WPA_SWATCHES.burntOrange,
    trunkFill: WPA_SWATCHES.warmInk,
    boulderLight: WPA_SWATCHES.sandTan,
    boulderDark: WPA_SWATCHES.warmInk,
    cabinRoof: WPA_SWATCHES.burntOrange,
    cabinWall: WPA_SWATCHES.parchment,
    vignettePine: WPA_SWATCHES.deepPine,
  },
  "serpent-river-9": {
    id: "serpent-river-9",
    backdrop: WPA_SWATCHES.deepPine,
    roughBase: WPA_SWATCHES.sageGreen,
    contourBandA: WPA_SWATCHES.forestGreen,
    contourBandB: WPA_SWATCHES.mossGreen,
    fairway: WPA_SWATCHES.meadowGold,
    fairwayStripe: WPA_SWATCHES.fairwayGreen,
    fairwayPattern: "horizontal",
    waterFill: WPA_SWATCHES.slateBlue,
    waterHighlight: WPA_SWATCHES.mistBlue,
    waterBank: WPA_SWATCHES.sandTan,
    waterPattern: "waves",
    waterLabel: "RIVER · OB",
    pathFill: WPA_SWATCHES.ochre,
    pathBank: WPA_SWATCHES.sandTan,
    pathStripe: WPA_SWATCHES.harvestGold,
    treeStyle: "coastal",
    pineSunlit: WPA_SWATCHES.forestGreen,
    pineShadow: WPA_SWATCHES.deepPine,
    oakSunlit: WPA_SWATCHES.ochre,
    oakShadow: WPA_SWATCHES.harvestGold,
    trunkFill: WPA_SWATCHES.warmInk,
    boulderLight: WPA_SWATCHES.parchment,
    boulderDark: WPA_SWATCHES.slateBlue,
    cabinRoof: WPA_SWATCHES.terracotta,
    cabinWall: WPA_SWATCHES.cream,
    vignettePine: WPA_SWATCHES.deepPine,
  },
  "daily-9": {
    id: "daily-9",
    backdrop: WPA_SWATCHES.deepPine,
    roughBase: WPA_SWATCHES.sageGreen,
    contourBandA: WPA_SWATCHES.forestGreen,
    contourBandB: WPA_SWATCHES.mossGreen,
    fairway: WPA_SWATCHES.meadowGold,
    fairwayStripe: WPA_SWATCHES.fairwayGreen,
    fairwayPattern: "diagonal",
    waterFill: WPA_SWATCHES.slateBlue,
    waterHighlight: WPA_SWATCHES.mistBlue,
    waterBank: WPA_SWATCHES.sandTan,
    waterPattern: "shimmer",
    waterLabel: "WATER · OB",
    pathFill: WPA_SWATCHES.ochre,
    pathBank: WPA_SWATCHES.sandTan,
    pathStripe: WPA_SWATCHES.harvestGold,
    treeStyle: "tournament",
    pineSunlit: WPA_SWATCHES.forestGreen,
    pineShadow: WPA_SWATCHES.deepPine,
    oakSunlit: WPA_SWATCHES.ochre,
    oakShadow: WPA_SWATCHES.harvestGold,
    trunkFill: WPA_SWATCHES.warmInk,
    boulderLight: WPA_SWATCHES.cream,
    boulderDark: WPA_SWATCHES.sandTan,
    cabinRoof: WPA_SWATCHES.terracotta,
    cabinWall: WPA_SWATCHES.cream,
    vignettePine: WPA_SWATCHES.deepPine,
  },
};

export function getCourseMapTheme(courseId: CourseId): CourseMapTheme {
  return COURSE_MAP_THEMES[courseId] ?? COURSE_MAP_THEMES["pinecrest-9"];
}
