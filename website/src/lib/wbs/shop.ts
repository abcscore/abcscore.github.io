/**
 * The shop of the game: what the saved coins buy.
 *
 * @module
 */
import type { Perks, Trouble } from "./evening";
import { COOLDOWN_SECONDS, TROUBLES, WARNING_SECONDS } from "./evening";

/** Something to buy, in steps that each cost more. */
export type Upgrade = {
  id: string;
  label: string;
  /** What every step does. */
  effect: string;
  /** Price of the first step, in coins. */
  cost: number;
  /** How many steps there are. */
  steps: number;
};

/** Each further step costs this much more than the one before. */
const PRICE_RISE = 2.5;
/** What a step does: seconds less pause, more coins, patience, warning. */
const STEP = { pause: 2.5, coins: 0.3, loyalty: 0.4, warning: 2 };

/** Everything on offer. */
export const UPGRADES: readonly Upgrade[] = [
  {
    id: "wind",
    label: "Bessere Wäscheklammern",
    effect: "kürzere Pause",
    cost: 30,
    steps: 2,
  },
  {
    id: "snow",
    label: "Stabilerer Pavillon",
    effect: "kürzere Pause",
    cost: 30,
    steps: 2,
  },
  {
    id: "cold",
    label: "Stärkerer Heizpilz",
    effect: "kürzere Pause",
    cost: 30,
    steps: 2,
  },
  {
    id: "wine",
    label: "Stärkerer Kaffee",
    effect: "kürzere Pause",
    cost: 30,
    steps: 2,
  },
  {
    id: "hat",
    label: "Größerer Hut",
    effect: "mehr Münzen",
    cost: 40,
    steps: 3,
  },
  {
    id: "fans",
    label: "Treue Fans",
    effect: "das Publikum geht langsamer",
    cost: 50,
    steps: 2,
  },
  {
    id: "lookout",
    label: "Wetterfrosch",
    effect: "frühere Warnung",
    cost: 60,
    steps: 1,
  },
];

/**
 * How many steps of an upgrade are bought.
 *
 * @param levels - the bought steps by upgrade id
 * @param upgrade - the upgrade
 * @returns from 0 to the number of its steps
 */
export function levelOf(
  levels: Readonly<Record<string, number>>,
  upgrade: Upgrade,
): number {
  return Math.min(upgrade.steps, Math.max(0, levels[upgrade.id] ?? 0));
}

/**
 * What the next step of an upgrade costs.
 *
 * @param levels - the bought steps by upgrade id
 * @param upgrade - the upgrade
 * @returns the price in coins - null if all steps are bought
 */
export function priceOf(
  levels: Readonly<Record<string, number>>,
  upgrade: Upgrade,
): number | null {
  const level = levelOf(levels, upgrade);
  return level < upgrade.steps
    ? Math.round(upgrade.cost * PRICE_RISE ** level)
    : null;
}

/**
 * What the bought upgrades do for an evening.
 *
 * @param levels - the bought steps by upgrade id
 * @returns the perks to play the evening with
 */
export function perksFor(levels: Readonly<Record<string, number>>): Perks {
  const level = (id: string): number => {
    const upgrade = UPGRADES.find((candidate) => candidate.id === id);
    return upgrade ? levelOf(levels, upgrade) : 0;
  };
  const pause = Object.fromEntries(
    TROUBLES.map((trouble) => [
      trouble,
      COOLDOWN_SECONDS - level(trouble) * STEP.pause,
    ]),
  ) as Record<Trouble, number>;
  return {
    pause,
    coins: 1 + level("hat") * STEP.coins,
    loyalty: 1 + level("fans") * STEP.loyalty,
    warning: WARNING_SECONDS + level("lookout") * STEP.warning,
  };
}
