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

export type CourseMapTheme = {
  id: CourseId;
  backdrop: string;
  rough: string;
  roughGrid: string;
  roughDotColor: string | null;
  fairway: string;
  fairwayStripe: string;
  fairwayBorder: string;
  fairwayPattern: FairwayPatternStyle;
  waterFill: string;
  waterAccent: string;
  waterBorder: string;
  waterPattern: WaterPatternStyle;
  waterLabel: string;
  waterLabelColor: string;
  pathFill: string;
  pathHatch: string;
  pathBorder: string;
  pathLabelColor: string;
  teeFill: string;
  teeBorder: string;
  teeText: string;
  treeStyle: TreeVisualStyle;
  pineFill: string;
  pineStroke: string;
  pineInner: string;
  oakFill: string;
  oakAltFill: string;
  oakStroke: string;
  oakAltStroke: string;
  trunkFill: string;
  trunkStroke: string;
  borderFrame: string;
};

export const COURSE_MAP_THEMES: Record<CourseId, CourseMapTheme> = {
  "pinecrest-9": {
    id: "pinecrest-9",
    backdrop: "#114225",
    rough: "#166534",
    roughGrid: "rgba(255,255,255,0.035)",
    roughDotColor: null,
    fairway: "#4ade80",
    fairwayStripe: "rgba(255,255,255,0.14)",
    fairwayBorder: "#bbf7d0",
    fairwayPattern: "horizontal",
    waterFill: "#0284c7",
    waterAccent: "rgba(224, 242, 254, 0.28)",
    waterBorder: "#bae6fd",
    waterPattern: "diagonal",
    waterLabel: "WATER · OB",
    waterLabelColor: "rgba(255,255,255,0.92)",
    pathFill: "#e7e5e4",
    pathHatch: "rgba(120, 113, 108, 0.25)",
    pathBorder: "#e11d48",
    pathLabelColor: "#881337",
    teeFill: "#d6d3d1",
    teeBorder: "#57534e",
    teeText: "#292524",
    treeStyle: "classic",
    pineFill: "#064e3b",
    pineStroke: "#10b981",
    pineInner: "#047857",
    oakFill: "#14532d",
    oakAltFill: "#14532d",
    oakStroke: "#22c55e",
    oakAltStroke: "#22c55e",
    trunkFill: "#78350f",
    trunkStroke: "#fde68a",
    borderFrame: "rgba(255,255,255,0.22)",
  },
  "meadowbrook-9": {
    id: "meadowbrook-9",
    backdrop: "#25491c",
    rough: "#3f7a2a",
    roughGrid: "rgba(254, 249, 195, 0.055)",
    roughDotColor: "rgba(254, 240, 138, 0.22)",
    fairway: "#86efac",
    fairwayStripe: "rgba(217, 249, 157, 0.32)",
    fairwayBorder: "#ecfccb",
    fairwayPattern: "diagonal",
    waterFill: "#0ea5e9",
    waterAccent: "rgba(224, 242, 254, 0.42)",
    waterBorder: "#e0f2fe",
    waterPattern: "ripples",
    waterLabel: "POND · OB",
    waterLabelColor: "#f0f9ff",
    pathFill: "#f5e6c8",
    pathHatch: "rgba(180, 130, 70, 0.24)",
    pathBorder: "#d97706",
    pathLabelColor: "#78350f",
    teeFill: "#fef3c7",
    teeBorder: "#92400e",
    teeText: "#451a03",
    treeStyle: "parkland",
    pineFill: "#365314",
    pineStroke: "#a3e635",
    pineInner: "#4d7c0f",
    oakFill: "#4d7c0f",
    oakAltFill: "#65a30d",
    oakStroke: "#bef264",
    oakAltStroke: "#fde047",
    trunkFill: "#854d0e",
    trunkStroke: "#fef08a",
    borderFrame: "rgba(236, 252, 203, 0.3)",
  },
  "whispering-woods-9": {
    id: "whispering-woods-9",
    backdrop: "#0b2419",
    rough: "#143d2b",
    roughGrid: "rgba(167, 243, 208, 0.035)",
    roughDotColor: "rgba(217, 119, 6, 0.2)",
    fairway: "#52a868",
    fairwayStripe: "rgba(20, 83, 45, 0.16)",
    fairwayBorder: "#a7f3d0",
    fairwayPattern: "horizontal",
    waterFill: "#0f766e",
    waterAccent: "rgba(153, 246, 228, 0.34)",
    waterBorder: "#5eead4",
    waterPattern: "current",
    waterLabel: "CREEK · OB",
    waterLabelColor: "#ccfbf1",
    pathFill: "#b89f82",
    pathHatch: "rgba(68, 44, 24, 0.28)",
    pathBorder: "#be123c",
    pathLabelColor: "#4c0519",
    teeFill: "#a8a29e",
    teeBorder: "#44403c",
    teeText: "#1c1917",
    treeStyle: "woodland",
    pineFill: "#052e16",
    pineStroke: "#059669",
    pineInner: "#065f46",
    oakFill: "#7c2d12",
    oakAltFill: "#9a3412",
    oakStroke: "#fb923c",
    oakAltStroke: "#facc15",
    trunkFill: "#451a03",
    trunkStroke: "#fdba74",
    borderFrame: "rgba(167, 243, 208, 0.2)",
  },
  "saltwind-bluffs-9": {
    id: "saltwind-bluffs-9",
    backdrop: "#173245",
    rough: "#647a56",
    roughGrid: "rgba(254, 243, 199, 0.05)",
    roughDotColor: "rgba(243, 217, 164, 0.28)",
    fairway: "#7dd386",
    fairwayStripe: "rgba(254, 249, 195, 0.18)",
    fairwayBorder: "#fef08a",
    fairwayPattern: "diagonal",
    waterFill: "#0369a1",
    waterAccent: "rgba(240, 249, 255, 0.55)",
    waterBorder: "#f8fafc",
    waterPattern: "waves",
    waterLabel: "COAST · OB",
    waterLabelColor: "#ffffff",
    pathFill: "#f3d9a4",
    pathHatch: "rgba(146, 108, 56, 0.26)",
    pathBorder: "#e11d48",
    pathLabelColor: "#881337",
    teeFill: "#e2e8f0",
    teeBorder: "#0369a1",
    teeText: "#0f172a",
    treeStyle: "coastal",
    pineFill: "#134e4a",
    pineStroke: "#2dd4bf",
    pineInner: "#0f766e",
    oakFill: "#3f6212",
    oakAltFill: "#4d7c0f",
    oakStroke: "#a3e635",
    oakAltStroke: "#5eead4",
    trunkFill: "#78573a",
    trunkStroke: "#fef3c7",
    borderFrame: "rgba(224, 242, 254, 0.28)",
  },
  "granite-peak-9": {
    id: "granite-peak-9",
    backdrop: "#1e293b",
    rough: "#2f4a43",
    roughGrid: "rgba(203, 213, 225, 0.06)",
    roughDotColor: "rgba(203, 213, 225, 0.22)",
    fairway: "#34d399",
    fairwayStripe: "rgba(15, 23, 42, 0.14)",
    fairwayBorder: "#cbd5e1",
    fairwayPattern: "tight",
    waterFill: "#1d4ed8",
    waterAccent: "rgba(191, 219, 254, 0.45)",
    waterBorder: "#93c5fd",
    waterPattern: "glacial",
    waterLabel: "TARN · OB",
    waterLabelColor: "#eff6ff",
    pathFill: "#cbd5e1",
    pathHatch: "rgba(51, 65, 85, 0.28)",
    pathBorder: "#e11d48",
    pathLabelColor: "#881337",
    teeFill: "#94a3b8",
    teeBorder: "#1e293b",
    teeText: "#0f172a",
    treeStyle: "alpine",
    pineFill: "#0f3a36",
    pineStroke: "#5eead4",
    pineInner: "#99f6e4",
    oakFill: "#1e3a3a",
    oakAltFill: "#334155",
    oakStroke: "#94a3b8",
    oakAltStroke: "#cbd5e1",
    trunkFill: "#475569",
    trunkStroke: "#e2e8f0",
    borderFrame: "rgba(203, 213, 225, 0.3)",
  },
  "daily-9": {
    id: "daily-9",
    backdrop: "#1a2f23",
    rough: "#1e5638",
    roughGrid: "rgba(253, 224, 71, 0.045)",
    roughDotColor: "rgba(253, 224, 71, 0.14)",
    fairway: "#4ade80",
    fairwayStripe: "rgba(254, 240, 138, 0.2)",
    fairwayBorder: "#fde047",
    fairwayPattern: "diagonal",
    waterFill: "#0369a1",
    waterAccent: "rgba(254, 240, 138, 0.36)",
    waterBorder: "#fde68a",
    waterPattern: "shimmer",
    waterLabel: "WATER · OB",
    waterLabelColor: "#fef9c3",
    pathFill: "#ebe5d8",
    pathHatch: "rgba(120, 113, 108, 0.25)",
    pathBorder: "#e11d48",
    pathLabelColor: "#881337",
    teeFill: "#fde68a",
    teeBorder: "#92400e",
    teeText: "#451a03",
    treeStyle: "tournament",
    pineFill: "#064e3b",
    pineStroke: "#fbbf24",
    pineInner: "#047857",
    oakFill: "#14532d",
    oakAltFill: "#166534",
    oakStroke: "#fde047",
    oakAltStroke: "#4ade80",
    trunkFill: "#78350f",
    trunkStroke: "#fef08a",
    borderFrame: "rgba(253, 224, 71, 0.28)",
  },
};

export function getCourseMapTheme(courseId: CourseId): CourseMapTheme {
  return COURSE_MAP_THEMES[courseId] ?? COURSE_MAP_THEMES["pinecrest-9"];
}
