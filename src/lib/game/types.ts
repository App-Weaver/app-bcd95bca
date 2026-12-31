export type Point = {
  x: number;
  y: number;
};

export type Polygon = Point[];

export type TreeKind = "pine" | "oak" | "birch" | "maple" | "cypress" | "willow";

export type TreeObstacle = {
  x: number;
  y: number;
  trunkRadius: number;
  canopyRadius: number;
  kind: TreeKind;
};

export type WindState = {
  /** Direction the wind is blowing TOWARD, in degrees (0 = East, 90 = South, 270 = North) */
  directionDeg: number;
  /** Wind speed in mph (0–24) */
  speedMph: number;
};

export type ElevationGradient = {
  /** Direction the slope runs DOWNHILL, in degrees (0 = East, 90 = South, 270 = North) */
  downhillDeg: number;
  /** Slope steepness in percent (e.g. 6 to 18) */
  gradePct: number;
  /** Short human label e.g. "12% Uphill", "14% Downhill", "10% Sidehill" */
  label: string;
};

export type FairwayForkLabel = {
  /** Label shown on the map and preview (e.g. "SAFE ROUTE", "RISKY CUT") */
  label: string;
  /** World-space position of the route label pill */
  pos: Point;
  /** Index into hole.fairways for this route */
  fairwayIndex: number;
};

export type HoleDefinition = {
  number: number;
  name: string;
  par: number;
  distanceFt: number;
  width: number;
  height: number;
  tee: Point;
  basket: Point;
  /** Fairway polygons in world coordinates (1 world unit = 1 foot) */
  fairways: Polygon[];
  /** Out-of-bounds water polygons */
  waterOb: Polygon[];
  /** Out-of-bounds gravel/paved path polygons */
  pathOb: Polygon[];
  /** Optional icy fairway zones where landing discs slide along their curve (Snow course) */
  iceZones?: Polygon[];
  /** Optional continuous elevation gradient (Mountain course) */
  elevation?: ElevationGradient;
  /** Optional high shifting wind profile (Prairie course) */
  highWindShift?: boolean;
  /** Optional forked route labels for multi-fairway holes */
  forkLabels?: FairwayForkLabel[];
  /** Tree obstacles */
  trees: TreeObstacle[];
  baseWind: WindState;
  tip: string;
};

export type StandardCourseId =
  | "pinecrest-9"
  | "meadowbrook-9"
  | "whispering-woods-9"
  | "saltwind-bluffs-9"
  | "granite-peak-9"
  | "redwood-canyon-9"
  | "serpent-river-9"
  | "mountain-9"
  | "prairie-9"
  | "snow-9";

export type CourseId = StandardCourseId | "daily-9";

export type CourseDifficulty = "Beginner" | "Easy" | "Standard" | "Hard";

export type CourseDefinition = {
  id: CourseId;
  name: string;
  shortName: string;
  subtitle: string;
  theme: string;
  difficulty: CourseDifficulty;
  description: string;
  dailyDate?: string;
  holes: HoleDefinition[];
};

export type DiscType = "distance_driver" | "fairway_driver" | "mid_range" | "putter";

export type ThrowType = "hyzer" | "anhyzer" | "flat" | "roller";

export type DiscThrowCard = {
  id: string;
  cardType: "disc";
  discType: DiscType;
  throwType: ThrowType;
  name: string;
  shortName: string;
  /** Base flight distance in feet */
  powerFt: number;
  /** Base landing spread radius in feet (lower = more accurate) */
  variabilityFt: number;
  /** Lateral curve in feet (+ = curves left / hyzer, - = curves right / anhyzer) */
  curveFt: number;
  /** Extra ground roll in feet after touchdown */
  rollFt: number;
  /** Whether this card can putt cleanly into the chains */
  canPutt: boolean;
  /** Capture radius bonus multiplier when putting */
  puttBonus: number;
  tooltip: string;
};

export type EffectKind =
  | "long_run_up"
  | "tailwind_surge"
  | "calm_breeze"
  | "crosswind_twist"
  | "ground_roller"
  | "laser_focus"
  | "tree_shield"
  | "chain_magnet"
  | "extra_turn"
  | "hard_hyzer"
  | "hard_anhyzer"
  | "free_redraw"
  | "undo_throw";

export type EffectCard = {
  id: string;
  cardType: "effect";
  kind: EffectKind;
  name: string;
  shortTag: string;
  badge: string;
  tooltip: string;
  /** If true, modifies hole wind immediately or for the shot */
  modifiesWind?: boolean;
};

export type HandCard = DiscThrowCard | EffectCard;

export type SurfaceKind = "tee" | "fairway" | "rough" | "water_ob" | "path_ob" | "chains" | "ice";

export type ThrowOutcomeKind =
  | "fairway"
  | "rough"
  | "tree_hit"
  | "water_ob"
  | "path_ob"
  | "chains";

export type ShotPreview = {
  /** Flight trajectory points from start to expected touchdown */
  flightPoints: Point[];
  /** Optional ground roll trajectory points after touchdown */
  rollPoints: Point[];
  /** Expected final resting position */
  expectedLanding: Point;
  /** Variability ellipse semi-axes (along throw axis and perpendicular) in feet */
  spreadAlongFt: number;
  spreadCrossFt: number;
  /** Angle of the spread ellipse in radians */
  spreadAngleRad: number;
  /** Expected surface at expectedLanding */
  expectedSurface: SurfaceKind;
  /** Effective wind used for this preview */
  effectiveWind: WindState;
  /** Whether this shot is lined up as a putt toward the basket */
  isPuttLine: boolean;
  /** Estimated chains make probability (0-100) when isPuttLine is true */
  puttChancePct: number;
  /** Whether throwing from rough penalty is active */
  fromRough: boolean;
  /** Whether a tree is directly on the nominal flight line */
  treeWarning: boolean;
  /** Optional ice slide extension trajectory after touchdown */
  slidePoints?: Point[];
  /** Net elevation carry adjustment in feet (+ downhill, - uphill) */
  slopeCarryDeltaFt?: number;
  /** Lateral sidehill drift in feet (+ left, - right) */
  slopeDriftFt?: number;
  /** Human-readable slope effect for preview HUD */
  slopeLabel?: string;
  /** Forked fairway route label the aimed throw lands on, if any */
  aimedRouteLabel?: string;
  /** Whether touchdown triggers an ice slide */
  willSlideOnIce?: boolean;
};

export type ResolvedThrow = {
  flightPoints: Point[];
  rollPoints: Point[];
  /** Optional ice slide trajectory after touchdown */
  slidePoints?: Point[];
  /** Total distance slid on ice in feet */
  slideDistanceFt?: number;
  /** Net elevation carry adjustment in feet */
  slopeCarryDeltaFt?: number;
  /** Human-readable slope effect tag */
  slopeNote?: string;
  /** Forked route label landed on, if any */
  routeLabel?: string;
  landingPoint: Point;
  /** Final position of the disc after OB rule (returns to lastInBounds if OB) */
  nextDiscPos: Point;
  outcome: ThrowOutcomeKind;
  penaltyStrokes: number;
  /** Stroke count on the hole AFTER this throw + penalty */
  holeStrokesAfter: number;
  /** Optional OB marker spot where disc went out */
  obSpot?: Point;
  /** Optional tree hit spot */
  treeHitSpot?: Point;
  /** Distance traveled in feet */
  distanceTraveledFt: number;
  /** Distance remaining to basket in feet */
  distanceToBasketFt: number;
  /** Human-readable status summary */
  message: string;
  /** Whether the hole is now finished */
  holedOut: boolean;
};

export type HoleScoreEntry = {
  holeNumber: number;
  par: number;
  strokes: number;
  obCount: number;
  treeHits: number;
};

export type BalanceVersion = 1 | 2;
export const CURRENT_BALANCE_VERSION: BalanceVersion = 2;

export type LastThrowUndoSnapshot = {
  discPos: Point;
  lastInBoundsPos: Point;
  currentSurface: SurfaceKind;
  holeStrokes: number;
  holeObCount: number;
  holeTreeHits: number;
  wind: WindState;
  aimAngleRad: number;
  shotHistory: Point[][];
  obMarkers: Point[];
  playedCards: HandCard[];
};

export type RoundState = {
  /** Rules/course balance version active when this round started (1 = legacy, 2 = global harder rebalance) */
  balanceVersion?: BalanceVersion;
  courseId: CourseId;
  dailyDate?: string;
  holeIndex: number; // 0..8
  discPos: Point;
  lastInBoundsPos: Point;
  currentSurface: SurfaceKind;
  holeStrokes: number;
  holeObCount: number;
  holeTreeHits: number;
  wind: WindState;
  aimAngleRad: number;
  deck: HandCard[];
  hand: HandCard[];
  discard: HandCard[];
  selectedDiscId: string | null;
  selectedEffectId: string | null;
  /** True once the player has redrawn since their last throw so repeat redraws before throwing have no extra +1 penalty */
  hasRedrawnSinceLastThrow?: boolean;
  holeScores: HoleScoreEntry[];
  /** Previous throw trails on this hole for visual memory */
  shotHistory: Point[][];
  /** Marked OB spots on this hole */
  obMarkers: Point[];
  status: "playing" | "hole_complete" | "round_complete";
  lastThrow: ResolvedThrow | null;
  /** Pre-throw snapshot on the current hole for the Mulligan / Undo effect card */
  lastThrowUndo?: LastThrowUndoSnapshot | null;
  /** Consecutive birdies or better for audio pitch escalation */
  birdieStreak: number;
  startedAt: string;
};

export type SavedRoundSummary = {
  id: string;
  balanceVersion?: BalanceVersion;
  courseId: CourseId;
  dailyDate?: string | null;
  totalStrokes: number;
  totalPar: number;
  scoreVsPar: number;
  holeScores: HoleScoreEntry[];
  completedAt: string;
};

export type MetaBadgeId =
  | "first_round"
  | "first_birdie"
  | "clean_sheet"
  | "under_par"
  | "pinecrest_master"
  | "daily_challenger"
  | "ace_club";

export type MetaProgress = {
  balanceVersion?: BalanceVersion;
  roundsCompleted: number;
  birdiesOrBetter: number;
  aces: number;
  cleanRounds: number;
  dailyRoundsCompleted: number;
  bestPinecrestVsPar: number | null;
  bestDailyVsPar: number | null;
  bestCourseVsPar?: Partial<Record<CourseId, number>>;
  bestCourseStrokes?: Partial<Record<CourseId, number>>;
  unlockedCourses?: StandardCourseId[];
  unlockedBadges: MetaBadgeId[];
};

export type LeaderboardEntry = {
  id: string;
  displayName: string;
  totalStrokes: number;
  totalPar: number;
  scoreVsPar: number;
  courseId: CourseId;
  dailyDate: string | null;
  completedAt: string;
  isCurrentPlayer?: boolean;
};
