import type { DiscThrowCard, DiscType, EffectCard, EffectKind, HandCard, ThrowType } from "./types";

export const DISC_LABELS: Record<
  DiscType,
  { label: string; short: string; color: string; bg: string; cardBg: string; border: string; shape: string }
> = {
  distance_driver: {
    label: "Distance Driver",
    short: "Driver",
    color: "#A63D22",
    bg: "#F3D3C2",
    cardBg: "#FBF1EB",
    border: "#C9683A",
    shape: "diamond",
  },
  fairway_driver: {
    label: "Fairway Driver",
    short: "Fairway",
    color: "#9A6518",
    bg: "#F4E0B2",
    cardBg: "#FCF6E6",
    border: "#C68E3F",
    shape: "hex",
  },
  mid_range: {
    label: "Mid-Range",
    short: "Mid",
    color: "#2E5A69",
    bg: "#CFE1E7",
    cardBg: "#EEF5F7",
    border: "#4F7B8A",
    shape: "square",
  },
  putter: {
    label: "Putter",
    short: "Putter",
    color: "#244A34",
    bg: "#CFE0C8",
    cardBg: "#EEF5EB",
    border: "#4E7454",
    shape: "circle",
  },
};

export const THROW_LABELS: Record<ThrowType, { label: string; glyph: string; hint: string }> = {
  hyzer: { label: "Hyzer", glyph: "↰", hint: "Curves left" },
  anhyzer: { label: "Anhyzer", glyph: "↱", hint: "Curves right" },
  flat: { label: "Flat", glyph: "↑", hint: "Straight line" },
  roller: { label: "Roller", glyph: "⇢", hint: "Touchdown + roll" },
};

type CardSpec = Omit<DiscThrowCard, "id" | "cardType">;

const DECK_SPECS: CardSpec[] = [
  // Distance Drivers (4)
  {
    discType: "distance_driver",
    throwType: "hyzer",
    name: "Driver · Hyzer",
    shortName: "Max Hyzer",
    powerFt: 285,
    variabilityFt: 38,
    curveFt: 54,
    rollFt: 8,
    canPutt: false,
    puttBonus: 0,
    tooltip: "Huge 285 ft drive that sweeps hard left. High spread; best on open fairways.",
  },
  {
    discType: "distance_driver",
    throwType: "anhyzer",
    name: "Driver · Anhyzer",
    shortName: "Flex Bomb",
    powerFt: 275,
    variabilityFt: 40,
    curveFt: -50,
    rollFt: 8,
    canPutt: false,
    puttBonus: 0,
    tooltip: "Long 275 ft turnover drive bending right around doglegs. Sensitive to crosswind.",
  },
  {
    discType: "distance_driver",
    throwType: "flat",
    name: "Driver · Flat",
    shortName: "Power Drive",
    powerFt: 295,
    variabilityFt: 42,
    curveFt: 12,
    rollFt: 10,
    canPutt: false,
    puttBonus: 0,
    tooltip: "Maximum 295 ft straight distance with slight late left fade and wide landing zone.",
  },
  {
    discType: "distance_driver",
    throwType: "roller",
    name: "Driver · Roller",
    shortName: "Sky Roller",
    powerFt: 185,
    variabilityFt: 34,
    curveFt: -14,
    rollFt: 95,
    canPutt: false,
    puttBonus: 0,
    tooltip: "Lands at 185 ft then rolls +95 ft low under tree canopies. Watch for OB paths!",
  },

  // Fairway Drivers (5)
  {
    discType: "fairway_driver",
    throwType: "hyzer",
    name: "Fairway · Hyzer",
    shortName: "Control Hyzer",
    powerFt: 230,
    variabilityFt: 26,
    curveFt: 40,
    rollFt: 6,
    canPutt: false,
    puttBonus: 0,
    tooltip: "Reliable 230 ft left-curving fairway shot with solid accuracy.",
  },
  {
    discType: "fairway_driver",
    throwType: "anhyzer",
    name: "Fairway · Anhyzer",
    shortName: "Carve Right",
    powerFt: 225,
    variabilityFt: 28,
    curveFt: -38,
    rollFt: 6,
    canPutt: false,
    puttBonus: 0,
    tooltip: "Controlled 225 ft right-bending line for sweeping right doglegs.",
  },
  {
    discType: "fairway_driver",
    throwType: "flat",
    name: "Fairway · Flat",
    shortName: "Laser Fairway",
    powerFt: 235,
    variabilityFt: 24,
    curveFt: 6,
    rollFt: 6,
    canPutt: false,
    puttBonus: 0,
    tooltip: "Dead-straight 235 ft fairway driver for tight wooded gaps.",
  },
  {
    discType: "fairway_driver",
    throwType: "flat",
    name: "Fairway · Flat",
    shortName: "Tunnel Drive",
    powerFt: 215,
    variabilityFt: 21,
    curveFt: 4,
    rollFt: 4,
    canPutt: false,
    puttBonus: 0,
    tooltip: "Precision 215 ft straight fairway shot with tight variability.",
  },
  {
    discType: "fairway_driver",
    throwType: "roller",
    name: "Fairway · Roller",
    shortName: "Low Roller",
    powerFt: 145,
    variabilityFt: 24,
    curveFt: -8,
    rollFt: 75,
    canPutt: false,
    puttBonus: 0,
    tooltip: "Touches down at 145 ft and rolls +75 ft straight along the ground.",
  },

  // Mid-Range (6) — Approach discs only (cannot putt in the rebalanced rules)
  {
    discType: "mid_range",
    throwType: "hyzer",
    name: "Mid-Range · Hyzer",
    shortName: "Spike Hyzer",
    powerFt: 165,
    variabilityFt: 17,
    curveFt: 28,
    rollFt: 0,
    canPutt: false,
    puttBonus: 0,
    tooltip: "Accurate 165 ft left-curving approach that sticks on landing. Approach only—use a Putter to hole out.",
  },
  {
    discType: "mid_range",
    throwType: "anhyzer",
    name: "Mid-Range · Anhyzer",
    shortName: "Glide Right",
    powerFt: 160,
    variabilityFt: 18,
    curveFt: -26,
    rollFt: 0,
    canPutt: false,
    puttBonus: 0,
    tooltip: "Smooth 160 ft right-gliding mid-range to bend around guardian trees.",
  },
  {
    discType: "mid_range",
    throwType: "flat",
    name: "Mid-Range · Flat",
    shortName: "Point & Shoot",
    powerFt: 170,
    variabilityFt: 15,
    curveFt: 2,
    rollFt: 2,
    canPutt: false,
    puttBonus: 0,
    tooltip: "Straight 170 ft mid-range approach with tight spread for setting up short putts.",
  },
  {
    discType: "mid_range",
    throwType: "flat",
    name: "Mid-Range · Flat",
    shortName: "Island Mid",
    powerFt: 145,
    variabilityFt: 13,
    curveFt: 0,
    rollFt: 0,
    canPutt: false,
    puttBonus: 0,
    tooltip: "Pinpoint 145 ft flat approach that sits where it lands. Sets up putts on island greens.",
  },
  {
    discType: "mid_range",
    throwType: "hyzer",
    name: "Mid-Range · Hyzer",
    shortName: "Chip Hyzer",
    powerFt: 125,
    variabilityFt: 12,
    curveFt: 18,
    rollFt: 0,
    canPutt: false,
    puttBonus: 0,
    tooltip: "Short 125 ft left-fading pitch into the green to park your disc close for a Putter.",
  },
  {
    discType: "mid_range",
    throwType: "roller",
    name: "Mid-Range · Roller",
    shortName: "Scramble Roll",
    powerFt: 90,
    variabilityFt: 16,
    curveFt: 0,
    rollFt: 55,
    canPutt: false,
    puttBonus: 0,
    tooltip: "Compact 90 ft air shot plus +55 ft roll to escape tight rough or low branches.",
  },

  // Putters (8 puttable cards + 1 approach-only driving putter)
  {
    discType: "putter",
    throwType: "flat",
    name: "Putter · Flat",
    shortName: "Tap-In Putt",
    powerFt: 40,
    variabilityFt: 7,
    curveFt: 0,
    rollFt: 0,
    canPutt: true,
    puttBonus: 1.24,
    tooltip: "Dead-steady 40 ft short putt with the tightest spread for confident close-range finishes.",
  },
  {
    discType: "putter",
    throwType: "flat",
    name: "Putter · Flat",
    shortName: "Circle Putt",
    powerFt: 50,
    variabilityFt: 9,
    curveFt: 0,
    rollFt: 0,
    canPutt: true,
    puttBonus: 1.18,
    tooltip: "Precision 50 ft inside-the-circle putt. Tight spread with strong chain capture.",
  },
  {
    discType: "putter",
    throwType: "hyzer",
    name: "Putter · Hyzer",
    shortName: "Wind Putt",
    powerFt: 60,
    variabilityFt: 10,
    curveFt: 9,
    rollFt: 0,
    canPutt: true,
    puttBonus: 1.12,
    tooltip: "Stable 60 ft hyzer putt that holds its line through gusts and crosswinds.",
  },
  {
    discType: "putter",
    throwType: "flat",
    name: "Putter · Flat",
    shortName: "Spin Putt",
    powerFt: 65,
    variabilityFt: 10,
    curveFt: 0,
    rollFt: 0,
    canPutt: true,
    puttBonus: 1.14,
    tooltip: "Crisp 65 ft straight spin putt built for mid-range birdie runs.",
  },
  {
    discType: "putter",
    throwType: "flat",
    name: "Putter · Flat",
    shortName: "Chain Seeker",
    powerFt: 70,
    variabilityFt: 11,
    curveFt: 0,
    rollFt: 0,
    canPutt: true,
    puttBonus: 1.12,
    tooltip: "70 ft straight putt with reliable chain capture—requires clean placement and wind reads.",
  },
  {
    discType: "putter",
    throwType: "anhyzer",
    name: "Putter · Anhyzer",
    shortName: "Float Putt",
    powerFt: 80,
    variabilityFt: 14,
    curveFt: -12,
    rollFt: 0,
    canPutt: true,
    puttBonus: 1.05,
    tooltip: "80 ft anhyzer float around guardian trees with gentle right drift.",
  },
  {
    discType: "putter",
    throwType: "hyzer",
    name: "Putter · Hyzer",
    shortName: "Hyzer Putt",
    powerFt: 85,
    variabilityFt: 13,
    curveFt: 12,
    rollFt: 0,
    canPutt: true,
    puttBonus: 1.06,
    tooltip: "85 ft hyzer putt that fights crosswind for longer approaches to the chains.",
  },
  {
    discType: "putter",
    throwType: "flat",
    name: "Putter · Flat",
    shortName: "Jump Putt",
    powerFt: 95,
    variabilityFt: 13,
    curveFt: 2,
    rollFt: 0,
    canPutt: true,
    puttBonus: 1.06,
    tooltip: "Extended 95 ft Circle 2 jump putt for attacking the basket from long range.",
  },
  {
    discType: "putter",
    throwType: "flat",
    name: "Putter · Flat",
    shortName: "Approach Upshot",
    powerFt: 115,
    variabilityFt: 12,
    curveFt: 2,
    rollFt: 0,
    canPutt: false,
    puttBonus: 0,
    tooltip: "115 ft driving putter for controlled layups into the circle. Cannot putt—use a Putt card to finish.",
  },
];

type EffectSpec = Omit<EffectCard, "id" | "cardType">;

const EFFECT_SPECS: EffectSpec[] = [
  {
    kind: "long_run_up",
    name: "Long Run Up",
    shortTag: "+10% PWR",
    badge: "Power",
    tooltip: "Adds +10% throw power to reach across water or attack long par 4s and 5s.",
  },
  {
    kind: "tailwind_surge",
    name: "Tailwind Surge",
    shortTag: "Tailwind",
    badge: "Wind",
    tooltip: "Shifts wind into a 6 mph tailwind aligned with your aim for extra carry.",
    modifiesWind: true,
  },
  {
    kind: "calm_breeze",
    name: "Calm Breeze",
    shortTag: "-75% Wind",
    badge: "Wind",
    tooltip: "Calms the current wind speed by 75% for this throw—ideal for island greens.",
    modifiesWind: true,
  },
  {
    kind: "crosswind_twist",
    name: "Wind Shift",
    shortTag: "Rotate 90°",
    badge: "Wind",
    tooltip: "Rotates the current wind direction 90° clockwise to turn headwinds into cross-drift.",
    modifiesWind: true,
  },
  {
    kind: "ground_roller",
    name: "Roller",
    shortTag: "+50ft Roll",
    badge: "Roll",
    tooltip: "Your disc keeps rolling +50 ft forward after landing to squeeze extra fairway yardage.",
  },
  {
    kind: "laser_focus",
    name: "Laser Focus",
    shortTag: "-35% Spread",
    badge: "Accuracy",
    tooltip: "Tightens landing variability by 35% to thread tight trees or stick island greens.",
  },
  {
    kind: "tree_shield",
    name: "Lucky Kick",
    shortTag: "Tree Glance",
    badge: "Safety",
    tooltip: "Glances past the first tree hit, keeping 70% of your flight instead of dropping short.",
  },
  {
    kind: "chain_magnet",
    name: "Chain Magnet",
    shortTag: "+30% Putt",
    badge: "Putt",
    tooltip: "Expands basket chain-capture radius by 30% on puttable cards.",
  },
  {
    kind: "extra_turn",
    name: "Extra Turn",
    shortTag: "+180% Curve",
    badge: "Curve",
    tooltip: "Nearly triples your disc's natural turn and fade (+180%) to whip deeply around curving fairways.",
  },
  {
    kind: "hard_hyzer",
    name: "Sharp Hyzer",
    shortTag: "+95ft Left",
    badge: "Curve",
    tooltip: "Adds +95 ft of dramatic left-curving hyzer hook to any throw to bend hard around corners and trees.",
  },
  {
    kind: "hard_anhyzer",
    name: "Deep Anhyzer",
    shortTag: "+95ft Right",
    badge: "Curve",
    tooltip: "Adds +95 ft of sweeping right-curving anhyzer turn to any throw to carve wide around doglegs.",
  },
];

export function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createInitialDeck(rng: () => number = Math.random): HandCard[] {
  const discCards: DiscThrowCard[] = DECK_SPECS.map((spec, idx) => ({
    ...spec,
    cardType: "disc",
    id: `disc-${idx + 1}-${spec.discType}-${spec.throwType}`,
  }));
  const effectCards: EffectCard[] = EFFECT_SPECS.map((spec, idx) => ({
    ...spec,
    cardType: "effect",
    id: `fx-${idx + 1}-${spec.kind}`,
  }));
  return shuffleWithRng<HandCard>([...discCards, ...effectCards], rng);
}

export const HAND_SIZE = 7;

const HAND_TYPE_ORDER: Record<DiscType, number> = {
  distance_driver: 0,
  fairway_driver: 1,
  mid_range: 2,
  putter: 3,
};

function getHandSortRank(card: HandCard): number {
  if (card.cardType === "effect") return 4;
  return HAND_TYPE_ORDER[card.discType] ?? 3;
}

export function sortHandCards(cards: HandCard[]): HandCard[] {
  return [...cards].sort((a, b) => {
    const rankDiff = getHandSortRank(a) - getHandSortRank(b);
    if (rankDiff !== 0) return rankDiff;
    if (a.cardType === "disc" && b.cardType === "disc") {
      if (b.powerFt !== a.powerFt) return b.powerFt - a.powerFt;
    }
    return a.name.localeCompare(b.name);
  });
}

export function drawUpToHandSize(
  hand: HandCard[],
  deck: HandCard[],
  discard: HandCard[],
  targetSize = HAND_SIZE,
  rng: () => number = Math.random,
): { hand: HandCard[]; deck: HandCard[]; discard: HandCard[]; reshuffled: boolean } {
  const nextHand = [...hand];
  let nextDeck = [...deck];
  let nextDiscard = [...discard];
  let reshuffled = false;

  while (nextHand.length < targetSize) {
    if (nextDeck.length === 0) {
      if (nextDiscard.length === 0) break;
      nextDeck = shuffleWithRng(nextDiscard, rng);
      nextDiscard = [];
      reshuffled = true;
    }
    const card = nextDeck.shift();
    if (card) nextHand.push(card);
  }

  // Guarantee at least one playable disc+throw card in hand so the player is never soft-locked
  if (nextHand.length > 0 && !nextHand.some((c) => c.cardType === "disc")) {
    let discIdx = nextDeck.findIndex((c) => c.cardType === "disc");
    if (discIdx === -1 && nextDiscard.length > 0) {
      nextDeck = [...nextDeck, ...shuffleWithRng(nextDiscard, rng)];
      nextDiscard = [];
      reshuffled = true;
      discIdx = nextDeck.findIndex((c) => c.cardType === "disc");
    }
    if (discIdx !== -1) {
      const [guaranteedDisc] = nextDeck.splice(discIdx, 1);
      const displaced = nextHand.pop();
      if (displaced) nextDeck.push(displaced);
      nextHand.push(guaranteedDisc);
    }
  }

  return { hand: sortHandCards(nextHand), deck: nextDeck, discard: nextDiscard, reshuffled };
}

export function getEffectAccent(kind: EffectKind): { bg: string; border: string; text: string } {
  switch (kind) {
    case "long_run_up":
      return { bg: "#F7DFD3", border: "#B24C2B", text: "#8F3519" };
    case "tailwind_surge":
    case "calm_breeze":
    case "crosswind_twist":
      return { bg: "#D8E9EE", border: "#3E6E7D", text: "#244D5A" };
    case "ground_roller":
      return { bg: "#F8E5C8", border: "#C9683A", text: "#9E461F" };
    case "laser_focus":
      return { bg: "#DCE2EC", border: "#3C5170", text: "#27374F" };
    case "tree_shield":
      return { bg: "#D8E8D2", border: "#345641", text: "#1F3D2B" };
    case "chain_magnet":
      return { bg: "#F6E9BE", border: "#B8822A", text: "#7F5512" };
    case "extra_turn":
    case "hard_hyzer":
    case "hard_anhyzer":
      return { bg: "#EDE0EA", border: "#6E4068", text: "#4B2647" };
  }
}
